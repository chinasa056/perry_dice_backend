/* eslint-disable @typescript-eslint/require-await */
import { createHmac } from 'node:crypto';
import { jest } from '@jest/globals';
import { AuthService } from '../../src/modules/auth/auth.service.js';
import * as argon2 from 'argon2';

const secret = 'test-only-random-secret-of-at-least-32-characters';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let email: any;
  let config: any;

  beforeEach(() => {
    const user = {
      id: '2dce7656-a53f-4b55-9294-15e822ae37e7',
      fullName: 'Test Player',
      email: 'player@example.com',
      phone: '+14155552671',
      passwordHash: 'argon-hash',
      role: 'USER',
      status: 'PENDING_VERIFICATION',
      emailVerifiedAt: null,
    };
    const tx = {
      user: { create: jest.fn(async ({ data }) => ({ ...user, ...data })) },
      otpChallenge: {
        create: jest.fn(),
        findFirst: jest.fn(),
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
      authSecurityEvent: { create: jest.fn() },
    };
    prisma = {
      $transaction: jest.fn(async (callback) =>
        typeof callback === 'function' ? callback(tx) : Promise.all(callback),
      ),
      user: {
        findUnique: jest.fn(async () => user),
        create: jest.fn(),
        update: jest.fn(),
      },
      authSession: {
        create: jest.fn(async ({ data }) => ({
          id: '15b68d83-b47f-490f-b1ce-6f2fedb82a03',
          ...data,
        })),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      otpChallenge: { findFirst: jest.fn(), updateMany: jest.fn() },
      authSecurityEvent: { create: jest.fn() },
      tx,
    };
    email = { sendOtp: jest.fn() };
    config = {
      get: jest.fn(
        (key: string, fallback?: unknown) =>
          (
            ({
              NODE_ENV: 'test',
              JWT_EXPIRES_IN: '15m',
              AUTH_EXPOSE_TEST_OTP: true,
            }) as Record<string, unknown>
          )[key] ?? fallback,
      ),
      getOrThrow: jest.fn(
        (key: string) =>
          (
            ({
              JWT_SECRET: secret,
              REFRESH_TOKEN_TTL_DAYS: 30,
              NODE_ENV: 'test',
            }) as Record<string, unknown>
          )[key],
      ),
    };
    service = new AuthService(
      prisma,
      { signAsync: jest.fn(async () => 'access-token') } as any,
      config,
      email,
      { eval: jest.fn(async () => 1) } as any,
    );
  });

  it('registers a pending user with normalized contacts, Argon2id password hash, and no session', async () => {
    const result = await service.register(
      {
        fullName: ' Test Player ',
        email: 'Player@Example.com',
        phone: '+1 415 555 2671',
        password: 'a sufficiently long passphrase',
      },
      {},
    );
    const created = prisma.tx.user.create.mock.calls[0][0].data;
    expect(created).toMatchObject({
      fullName: 'Test Player',
      email: 'player@example.com',
      phone: '+14155552671',
      status: 'PENDING_VERIFICATION',
    });
    expect(
      await argon2.verify(
        created.passwordHash,
        'a sufficiently long passphrase',
      ),
    ).toBe(true);
    expect(created.passwordHash).not.toContain(
      'a sufficiently long passphrase',
    );
    expect(prisma.tx.otpChallenge.create).toHaveBeenCalled();
    expect(prisma.authSession.create).not.toHaveBeenCalled();
    expect(email.sendOtp).toHaveBeenCalledWith(
      'player@example.com',
      expect.any(String),
      expect.any(String),
    );
    expect(result).toHaveProperty('developmentOtp');
    expect(JSON.stringify(result)).not.toContain(created.passwordHash);
  });

  it('consumes only a valid email-verification challenge and activates the account', async () => {
    const code = '053912';
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'player@example.com',
      status: 'PENDING_VERIFICATION',
    });
    prisma.$transaction.mockImplementation(
      async (callback: (tx: any) => unknown) =>
        callback({
          otpChallenge: {
            findFirst: jest.fn(async () => ({
              id: 'otp-1',
              codeHash: createHmac('sha256', secret).update(code).digest('hex'),
            })),
            updateMany: jest.fn(async () => ({ count: 1 })),
          },
          user: { update: jest.fn() },
          authSecurityEvent: { create: jest.fn() },
        }),
    );
    await expect(
      service.verifyOtp('PLAYER@example.com', code, {}),
    ).resolves.toMatchObject({ message: expect.stringContaining('verified') });
  });

  it('does not authenticate accounts before email verification', async () => {
    await expect(
      service.login(
        { email: 'player@example.com', password: 'not the password' },
        {},
      ),
    ).rejects.toMatchObject({ status: 401 });
    expect(prisma.authSession.create).not.toHaveBeenCalled();
  });

  it('commits a failed OTP attempt without consuming the challenge', async () => {
    const attemptUpdate = jest.fn(async () => ({ count: 1 }));
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'player@example.com',
      status: 'PENDING_VERIFICATION',
    });
    prisma.$transaction.mockImplementation(
      async (callback: (tx: any) => unknown) =>
        callback({
          otpChallenge: {
            findFirst: jest.fn(async () => ({
              id: 'otp-1',
              codeHash: createHmac('sha256', secret)
                .update('654321')
                .digest('hex'),
            })),
            updateMany: attemptUpdate,
          },
          user: { update: jest.fn() },
          authSecurityEvent: { create: jest.fn() },
        }),
    );
    await expect(
      service.verifyOtp('player@example.com', '000000', {}),
    ).rejects.toMatchObject({ status: 400 });
    expect(attemptUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: { attemptCount: { increment: 1 } } }),
    );
  });

  it('supersedes a verification challenge when email delivery fails', async () => {
    email.sendOtp.mockRejectedValue(new Error('provider unavailable'));
    await expect(
      service.register(
        {
          fullName: 'Test Player',
          email: 'player@example.com',
          phone: '+14155552671',
          password: 'a sufficiently long passphrase',
        },
        {},
      ),
    ).rejects.toThrow('provider unavailable');
    expect(prisma.otpChallenge.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ purpose: 'EMAIL_VERIFICATION' }),
        data: expect.objectContaining({ supersededAt: expect.any(Date) }),
      }),
    );
  });

  it('rejects a refresh-token family after detecting a rotated token reuse', async () => {
    prisma.authSession.findUnique.mockResolvedValue({
      id: 'session-old',
      userId: 'user-1',
      familyId: 'family-1',
      rotatedAt: new Date(),
      revokedAt: null,
    });
    const revokeFamily = jest.fn(async () => ({ count: 2 }));
    prisma.authSession.updateMany = revokeFamily;
    await expect(
      service.refresh('old-refresh-token', {}),
    ).rejects.toMatchObject({ status: 401 });
    expect(revokeFamily).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { familyId: 'family-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      }),
    );
  });
});
