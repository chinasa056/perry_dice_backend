import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { jest } from '@jest/globals';
import { PinoLogger } from 'nestjs-pino';
import { Redis } from 'ioredis';
import { randomInt, randomUUID } from 'node:crypto';
import { PrismaService } from '../../src/core/database/prisma.service.js';
import { AuthService } from '../../src/modules/auth/auth.service.js';
import { AuthEmailService } from '../../src/modules/auth/auth-email.service.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
const redisUrl = process.env.TEST_REDIS_URL;
if (!databaseUrl || !redisUrl) {
  throw new Error(
    'Authentication integration tests require TEST_DATABASE_URL and TEST_REDIS_URL',
  );
}

describe('authentication database concurrency', () => {
  const secret = 'integration-only-secret-change-this-32chars';
  const config = new ConfigService({
    DATABASE_URL: databaseUrl,
    DB_POOL_MAX: 5,
    DB_CONNECT_TIMEOUT_MS: 3000,
    NODE_ENV: 'test',
    JWT_SECRET: secret,
    JWT_EXPIRES_IN: '15m',
    REFRESH_TOKEN_TTL_DAYS: 1,
    AUTH_EXPOSE_TEST_OTP: true,
  });
  const logger = { error: jest.fn() } as unknown as PinoLogger;
  const mail = {
    sendOtp: jest.fn(() => Promise.resolve()),
  } as unknown as AuthEmailService;
  const jwt = {
    signAsync: jest.fn(() => Promise.resolve('integration-access-token')),
  } as unknown as JwtService;
  let prisma: PrismaService;
  let redis: Redis;
  let auth: AuthService;
  const createdEmails: string[] = [];

  beforeAll(async () => {
    prisma = new PrismaService(config, logger);
    redis = new Redis(redisUrl, {
      lazyConnect: true,
      connectTimeout: 3000,
      commandTimeout: 1000,
      maxRetriesPerRequest: 1,
    });
    await prisma.$queryRaw`SELECT 1`;
    await redis.ping();
    auth = new AuthService(prisma, jwt, config, mail, redis);
  });

  afterAll(async () => {
    const users = await prisma?.user.findMany({
      where: { email: { in: createdEmails } },
      select: { id: true },
    });
    if (users?.length) {
      await prisma.authSecurityEvent.deleteMany({
        where: { userId: { in: users.map((user) => user.id) } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: users.map((user) => user.id) } },
      });
    }
    await prisma?.onModuleDestroy();
    if (redis?.status === 'ready') await redis.quit();
    else redis?.disconnect();
  });

  async function registerAndVerify() {
    const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
    const email = `module1-${suffix}@example.com`;
    createdEmails.push(email);
    const phone = `+1415555${String(randomInt(0, 10_000)).padStart(4, '0')}`;
    const registered = await auth.register(
      {
        fullName: 'Integration Player',
        email,
        phone,
        password: 'integration test passphrase 12',
      },
      {},
    );
    const otp = (registered as { developmentOtp: string }).developmentOtp;
    await auth.verifyOtp(email, otp, {});
    return { email, phone };
  }

  it('creates only one account during concurrent duplicate registrations', async () => {
    const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
    const email = `module1-${suffix}@example.com`;
    const phone = `+1415555${String(randomInt(0, 10_000)).padStart(4, '0')}`;
    createdEmails.push(email);
    const input = {
      fullName: 'Concurrent Player',
      email,
      phone,
      password: 'integration test passphrase 12',
    };
    const results = await Promise.all([
      auth.register(input, {}),
      auth.register(input, {}),
    ]);
    expect(results).toHaveLength(2);
    expect(await prisma.user.count({ where: { email } })).toBe(1);
  });

  it('allows an OTP challenge to activate an account only once under concurrent verification', async () => {
    const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
    const email = `module1-${suffix}@example.com`;
    createdEmails.push(email);
    const registered = await auth.register(
      {
        fullName: 'OTP Player',
        email,
        phone: `+1415555${String(randomInt(0, 10_000)).padStart(4, '0')}`,
        password: 'integration test passphrase 12',
      },
      {},
    );
    const code = (registered as { developmentOtp: string }).developmentOtp;
    const challenge = await prisma.otpChallenge.findFirst({
      where: { destination: email, purpose: 'EMAIL_VERIFICATION' },
      orderBy: { createdAt: 'desc' },
    });
    expect(challenge).toBeTruthy();
    const otpRow = await prisma.otpChallenge.findUnique({
      where: { id: challenge!.id },
    });
    const beforeCount = await prisma.authSecurityEvent.count({
      where: { userId: otpRow?.userId, eventType: 'email_verified' },
    });
    const result = await Promise.allSettled([
      auth.verifyOtp(email, code, {}),
      auth.verifyOtp(email, code, {}),
    ]);
    expect(result.filter((entry) => entry.status === 'fulfilled')).toHaveLength(
      1,
    );
    expect(
      await prisma.authSecurityEvent.count({
        where: { userId: otpRow?.userId, eventType: 'email_verified' },
      }),
    ).toBe(beforeCount + 1);
  });

  it('rotates concurrent refreshes at most once and revokes a reused family', async () => {
    const { email } = await registerAndVerify();
    const signedIn = await auth.login(
      { email, password: 'integration test passphrase 12' },
      {},
    );
    const attempts = await Promise.allSettled([
      auth.refresh(signedIn.refreshToken, {}),
      auth.refresh(signedIn.refreshToken, {}),
    ]);
    expect(
      attempts.filter((entry) => entry.status === 'fulfilled').length,
    ).toBeLessThanOrEqual(1);
    const old = await prisma.authSession.findUnique({
      where: {
        refreshTokenHash: (await import('node:crypto'))
          .createHash('sha256')
          .update(signedIn.refreshToken)
          .digest('hex'),
      },
    });
    expect(old).toBeTruthy();
    const family = await prisma.authSession.findMany({
      where: { familyId: old!.familyId },
    });
    expect(family.length).toBeGreaterThanOrEqual(1);
    expect(family.every((session) => session.revokedAt !== null)).toBe(true);
  });
});
