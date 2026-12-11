import {
  BadRequestException,
  Injectable,
  HttpException,
  HttpStatus,
  UnauthorizedException,
  Inject,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import {
  createHash,
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { createRequire } from 'node:module';
import { Redis } from 'ioredis';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { AuthEmailService } from './auth-email.service.js';
import { REDIS_CLIENT } from '../../core/redis/redis.constants.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

const OTP_TTL_MS = 5 * 60_000;
const OTP_COOLDOWN_MS = 60_000;
const OTP_MAX_ATTEMPTS = 5;
const REFRESH_COOKIE = 'perrydice_refresh';
const GENERIC_AUTH_MESSAGE =
  'If the account is eligible, the requested action will be completed.';
const require = createRequire(import.meta.url);
const parsePhoneNumberFromString = (
  require('libphonenumber-js/max') as typeof import('libphonenumber-js/max')
).parsePhoneNumberFromString;

interface RequestMetadata {
  ipAddress?: string;
  userAgent?: string;
}

interface AuthenticatedIdentity {
  userId: string;
  sessionId: string;
  email: string;
  fullName: string;
  role: string;
}

@Injectable()
export class AuthService {
  private readonly environment: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly emailDelivery: AuthEmailService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {
    this.environment = config.getOrThrow<string>('NODE_ENV');
  }

  async register(input: RegisterDto, metadata: RequestMetadata) {
    const email = this.normalizeEmail(input.email);
    const phone = this.normalizePhone(input.phone);
    await this.limitDestination('register-email', email, 5, 60 * 60);
    await this.limitDestination('register-phone', phone, 3, 60 * 60);
    const passwordHash = await this.hashPassword(input.password);
    const code = this.newOtp();
    const challenge = this.newChallengeHash(code);

    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            fullName: input.fullName.trim(),
            email,
            phone,
            passwordHash,
            status: 'PENDING_VERIFICATION',
          },
        });
        await tx.otpChallenge.create({
          data: {
            userId: created.id,
            destination: email,
            purpose: 'EMAIL_VERIFICATION',
            codeHash: challenge,
            expiresAt: new Date(Date.now() + OTP_TTL_MS),
          },
        });
        await tx.authSecurityEvent.create({
          data: {
            userId: created.id,
            eventType: 'registration_initiated',
            ipAddress: metadata.ipAddress,
          },
        });
        return created;
      });
      try {
        await this.sendOtp(email, code, 'Verify your Perry Dice email');
      } catch (error) {
        await this.prisma.otpChallenge.updateMany({
          where: {
            userId: user.id,
            purpose: 'EMAIL_VERIFICATION',
            consumedAt: null,
          },
          data: { supersededAt: new Date() },
        });
        throw error;
      }
      return {
        message:
          'Registration received. Check your email for a verification code.',
        ...(this.exposeTestOtp() ? { developmentOtp: code } : {}),
        userId: user.id,
      };
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        return { message: GENERIC_AUTH_MESSAGE };
      }
      throw error;
    }
  }

  async verifyOtp(emailInput: string, otp: string, metadata: RequestMetadata) {
    const email = this.normalizeEmail(emailInput);
    await this.limitDestination('otp-verify', email, 8, 15 * 60);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== 'PENDING_VERIFICATION') {
      throw new BadRequestException('Invalid or expired verification code');
    }
    await this.consumeOtp(
      email,
      user.id,
      'EMAIL_VERIFICATION',
      otp,
      async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { status: 'ACTIVE', emailVerifiedAt: new Date() },
        });
        await tx.authSecurityEvent.create({
          data: {
            userId: user.id,
            eventType: 'email_verified',
            ipAddress: metadata.ipAddress,
          },
        });
      },
    );
    return { message: 'Email verified. You can now sign in.' };
  }

  async resendOtp(emailInput: string) {
    const email = this.normalizeEmail(emailInput);
    await this.limitDestination('otp-resend', email, 3, 60 * 60);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== 'PENDING_VERIFICATION')
      return { message: GENERIC_AUTH_MESSAGE };
    const recent = await this.prisma.otpChallenge.findFirst({
      where: {
        userId: user.id,
        purpose: 'EMAIL_VERIFICATION',
        supersededAt: null,
        createdAt: { gt: new Date(Date.now() - OTP_COOLDOWN_MS) },
      },
    });
    if (recent) return { message: GENERIC_AUTH_MESSAGE };
    const code = this.newOtp();
    const issued = await this.issueOtp(
      user.id,
      email,
      'EMAIL_VERIFICATION',
      code,
    );
    if (!issued) return { message: GENERIC_AUTH_MESSAGE };
    try {
      await this.sendOtp(email, code, 'Verify your Perry Dice email');
    } catch (error) {
      await this.prisma.otpChallenge.updateMany({
        where: {
          userId: user.id,
          purpose: 'EMAIL_VERIFICATION',
          consumedAt: null,
        },
        data: { supersededAt: new Date() },
      });
      throw error;
    }
    return {
      message: GENERIC_AUTH_MESSAGE,
      ...(this.exposeTestOtp() ? { developmentOtp: code } : {}),
    };
  }

  async login(input: LoginDto, metadata: RequestMetadata) {
    const email = this.normalizeEmail(input.email);
    await this.limitDestination('login', email, 10, 15 * 60);
    const user = await this.prisma.user.findUnique({ where: { email } });
    const passwordMatches = user
      ? await this.verifyPassword(input.password, user.passwordHash)
      : (await this.hashPassword(input.password), false);
    if (!user || !passwordMatches || user.status !== 'ACTIVE') {
      await this.prisma.authSecurityEvent.create({
        data: {
          userId: user?.id,
          eventType: 'login_failed',
          ipAddress: metadata.ipAddress,
        },
      });
      throw new UnauthorizedException('Invalid email or password');
    }
    const refreshToken = this.newRefreshToken();
    const familyId = randomUUID();
    const session = await this.prisma.$transaction(async (tx) => {
      const created = await tx.authSession.create({
        data: {
          userId: user.id,
          refreshTokenHash: this.hashToken(refreshToken),
          familyId,
          deviceInfo: this.sanitizeUserAgent(metadata.userAgent),
          ipAddress: metadata.ipAddress,
          expiresAt: this.refreshExpiry(),
        },
      });
      await tx.authSecurityEvent.create({
        data: {
          userId: user.id,
          eventType: 'login_succeeded',
          ipAddress: metadata.ipAddress,
        },
      });
      return created;
    });
    return this.authResult(user, session.id, refreshToken);
  }

  async refresh(refreshToken: string | undefined, metadata: RequestMetadata) {
    if (!refreshToken)
      throw new UnauthorizedException('Invalid refresh session');
    const hash = this.hashToken(refreshToken);
    const old = await this.prisma.authSession.findUnique({
      where: { refreshTokenHash: hash },
      include: { user: true },
    });
    if (!old) throw new UnauthorizedException('Invalid refresh session');
    if (old.rotatedAt || old.revokedAt) {
      if (old.rotatedAt) {
        await this.prisma.$transaction([
          this.prisma.authSession.updateMany({
            where: { familyId: old.familyId, revokedAt: null },
            data: { revokedAt: new Date() },
          }),
          this.prisma.authSecurityEvent.create({
            data: {
              userId: old.userId,
              eventType: 'refresh_token_reuse_detected',
              ipAddress: metadata.ipAddress,
            },
          }),
        ]);
      }
      throw new UnauthorizedException('Invalid refresh session');
    }
    if (old.expiresAt <= new Date() || old.user.status !== 'ACTIVE') {
      await this.revokeFamily(old.familyId);
      throw new UnauthorizedException('Invalid refresh session');
    }

    const nextToken = this.newRefreshToken();
    const nextId = randomUUID();
    const now = new Date();
    const rotated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.authSession.updateMany({
        where: {
          id: old.id,
          refreshTokenHash: hash,
          revokedAt: null,
          rotatedAt: null,
          expiresAt: { gt: now },
        },
        data: { rotatedAt: now },
      });
      if (claimed.count !== 1) return false;
      await tx.authSession.create({
        data: {
          id: nextId,
          userId: old.userId,
          refreshTokenHash: this.hashToken(nextToken),
          familyId: old.familyId,
          deviceInfo: old.deviceInfo,
          ipAddress: metadata.ipAddress ?? old.ipAddress,
          expiresAt: this.refreshExpiry(),
        },
      });
      await tx.authSecurityEvent.create({
        data: {
          userId: old.userId,
          eventType: 'refresh_token_rotated',
          ipAddress: metadata.ipAddress,
        },
      });
      return true;
    });
    if (!rotated) {
      await this.revokeFamily(old.familyId);
      await this.recordEvent(
        old.userId,
        'refresh_token_reuse_detected',
        metadata.ipAddress,
      );
      throw new UnauthorizedException('Invalid refresh session');
    }
    return this.authResult(old.user, nextId, nextToken);
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      await this.prisma.$transaction(async (tx) => {
        const session = await tx.authSession.findUnique({
          where: { refreshTokenHash: this.hashToken(refreshToken) },
          select: { userId: true },
        });
        const result = await tx.authSession.updateMany({
          where: {
            refreshTokenHash: this.hashToken(refreshToken),
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });
        if (session && result.count)
          await tx.authSecurityEvent.create({
            data: { userId: session.userId, eventType: 'session_revoked' },
          });
      });
    }
    return { message: 'Signed out.' };
  }

  async logoutAll(userId: string) {
    await this.prisma.$transaction([
      this.prisma.authSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.authSecurityEvent.create({
        data: { userId, eventType: 'logout_all' },
      }),
    ]);
    return { message: 'All sessions have been revoked.' };
  }

  async listSessions(userId: string) {
    return this.prisma.authSession.findMany({
      where: {
        userId,
        revokedAt: null,
        rotatedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        deviceInfo: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.authSession.updateMany({
        where: { id: sessionId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (revoked.count)
        await tx.authSecurityEvent.create({
          data: { userId, eventType: 'session_revoked' },
        });
      return revoked;
    });
    if (result.count === 0) throw new BadRequestException('Session not found');
    return { message: 'Session revoked.' };
  }

  async forgotPassword(emailInput: string, metadata: RequestMetadata) {
    const email = this.normalizeEmail(emailInput);
    await this.limitDestination('forgot-password', email, 3, 60 * 60);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== 'ACTIVE' || !user.emailVerifiedAt)
      return { message: GENERIC_AUTH_MESSAGE };
    const recent = await this.prisma.otpChallenge.findFirst({
      where: {
        userId: user.id,
        purpose: 'PASSWORD_RESET',
        supersededAt: null,
        createdAt: { gt: new Date(Date.now() - OTP_COOLDOWN_MS) },
      },
    });
    if (recent) return { message: GENERIC_AUTH_MESSAGE };
    const code = this.newOtp();
    const issued = await this.issueOtp(user.id, email, 'PASSWORD_RESET', code);
    if (!issued) return { message: GENERIC_AUTH_MESSAGE };
    await this.recordEvent(
      user.id,
      'password_reset_requested',
      metadata.ipAddress,
    );
    try {
      await this.sendOtp(email, code, 'Reset your Perry Dice password');
    } catch (error) {
      await this.prisma.otpChallenge.updateMany({
        where: { userId: user.id, purpose: 'PASSWORD_RESET', consumedAt: null },
        data: { supersededAt: new Date() },
      });
      throw error;
    }
    return {
      message: GENERIC_AUTH_MESSAGE,
      ...(this.exposeTestOtp() ? { developmentOtp: code } : {}),
    };
  }

  async resetPassword(
    emailInput: string,
    otp: string,
    newPassword: string,
    metadata: RequestMetadata,
  ) {
    const email = this.normalizeEmail(emailInput);
    await this.limitDestination('password-reset', email, 5, 15 * 60);
    const passwordHash = await this.hashPassword(newPassword);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== 'ACTIVE')
      throw new BadRequestException('Invalid or expired reset code');
    await this.consumeOtp(email, user.id, 'PASSWORD_RESET', otp, async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await tx.authSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.authSecurityEvent.create({
        data: {
          userId: user.id,
          eventType: 'password_reset_completed',
          ipAddress: metadata.ipAddress,
        },
      });
    });
    return { message: 'Password reset. Sign in with your new password.' };
  }

  async changePassword(
    identity: AuthenticatedIdentity,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: identity.userId },
    });
    if (
      !user ||
      !(await this.verifyPassword(currentPassword, user.passwordHash))
    )
      throw new UnauthorizedException('Current password is incorrect');
    const passwordHash = await this.hashPassword(newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      this.prisma.authSession.updateMany({
        where: {
          userId: user.id,
          id: { not: identity.sessionId },
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      }),
      this.prisma.authSecurityEvent.create({
        data: { userId: user.id, eventType: 'password_changed' },
      }),
    ]);
    return {
      message:
        'Password changed. This session remains active; other sessions were revoked.',
    };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
        role: true,
      },
    });
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException();
    return user;
  }

  async validateAccessIdentity(payload: unknown) {
    if (
      !payload ||
      typeof payload !== 'object' ||
      !('sub' in payload) ||
      !('sid' in payload) ||
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string' ||
      !payload.sub ||
      !payload.sid
    ) {
      throw new UnauthorizedException();
    }
    const [user, session] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          status: true,
        },
      }),
      this.prisma.authSession.findUnique({
        where: { id: payload.sid },
        select: {
          id: true,
          userId: true,
          revokedAt: true,
          rotatedAt: true,
          expiresAt: true,
        },
      }),
    ]);
    if (
      !user ||
      user.status !== 'ACTIVE' ||
      !session ||
      session.userId !== user.id ||
      session.revokedAt ||
      session.rotatedAt ||
      session.expiresAt <= new Date()
    )
      throw new UnauthorizedException();
    return {
      userId: user.id,
      sessionId: session.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    };
  }

  private async consumeOtp(
    email: string,
    userId: string,
    purpose: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET',
    otp: string,
    onSuccess: (tx: Prisma.TransactionClient) => Promise<void>,
  ) {
    const accepted = await this.prisma.$transaction(async (tx) => {
      const challenge = await tx.otpChallenge.findFirst({
        where: {
          destination: email,
          userId,
          purpose,
          consumedAt: null,
          supersededAt: null,
          expiresAt: { gt: new Date() },
          attemptCount: { lt: OTP_MAX_ATTEMPTS },
        },
        orderBy: { createdAt: 'desc' },
      });
      if (!challenge) return false;
      const candidate = Buffer.from(this.newChallengeHash(otp));
      const stored = Buffer.from(challenge.codeHash);
      const matches =
        candidate.length === stored.length &&
        timingSafeEqual(candidate, stored);
      if (!matches) {
        await tx.otpChallenge.updateMany({
          where: {
            id: challenge.id,
            consumedAt: null,
            supersededAt: null,
            attemptCount: { lt: OTP_MAX_ATTEMPTS },
          },
          data: { attemptCount: { increment: 1 } },
        });
        return false;
      }
      const consumed = await tx.otpChallenge.updateMany({
        where: {
          id: challenge.id,
          consumedAt: null,
          supersededAt: null,
          expiresAt: { gt: new Date() },
          attemptCount: { lt: OTP_MAX_ATTEMPTS },
        },
        data: { consumedAt: new Date() },
      });
      if (consumed.count !== 1) return false;
      await onSuccess(tx);
      return true;
    });
    if (!accepted) throw new BadRequestException('Invalid or expired code');
  }

  private async issueOtp(
    userId: string,
    email: string,
    purpose: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET',
    code: string,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
      const recent = await tx.otpChallenge.findFirst({
        where: {
          userId,
          purpose,
          supersededAt: null,
          createdAt: { gt: new Date(Date.now() - OTP_COOLDOWN_MS) },
        },
      });
      if (recent) return false;
      await tx.otpChallenge.updateMany({
        where: { userId, purpose, consumedAt: null, supersededAt: null },
        data: { supersededAt: new Date() },
      });
      await tx.otpChallenge.create({
        data: {
          userId,
          destination: email,
          purpose,
          codeHash: this.newChallengeHash(code),
          expiresAt: new Date(Date.now() + OTP_TTL_MS),
        },
      });
      return true;
    });
  }

  private sendOtp(email: string, code: string, subject: string) {
    return this.emailDelivery.sendOtp(email, code, subject);
  }

  private async limitDestination(
    action: string,
    value: string,
    limit: number,
    windowSeconds: number,
  ) {
    const destinationKey = createHmac(
      'sha256',
      this.config.getOrThrow<string>('JWT_SECRET'),
    )
      .update(value)
      .digest('hex');
    const key = `perrydice:${this.environment}:auth:${action}:${destinationKey}`;
    const count = Number(
      await this.redis.eval(
        "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]); end; return n",
        1,
        key,
        windowSeconds,
      ),
    );
    if (count > limit)
      throw new HttpException(
        'Too many requests. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
  }

  private async authResult(
    user: { id: string; fullName: string; email: string; role: string },
    sessionId: string,
    refreshToken: string,
  ) {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      sid: sessionId,
    });
    return {
      accessToken,
      tokenType: 'Bearer' as const,
      expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '15m'),
      refreshToken,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    };
  }

  private async hashPassword(password: string) {
    if (Buffer.byteLength(password, 'utf8') > 1024)
      throw new BadRequestException('Password is too long');
    return argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  private verifyPassword(password: string, hash: string) {
    return argon2.verify(hash, password).catch(() => false);
  }

  private normalizeEmail(value: string) {
    return value.trim().toLowerCase();
  }
  private normalizePhone(value: string) {
    const parsed = parsePhoneNumberFromString(value.trim());
    if (!parsed?.isValid())
      throw new BadRequestException(
        'Phone number must be valid and include its country code',
      );
    return parsed.number;
  }
  private newOtp() {
    return String(randomInt(0, 1_000_000)).padStart(6, '0');
  }
  private newChallengeHash(code: string) {
    return createHmac('sha256', this.config.getOrThrow<string>('JWT_SECRET'))
      .update(code)
      .digest('hex');
  }
  private newRefreshToken() {
    return (
      randomUUID() +
      randomUUID().replaceAll('-', '') +
      randomUUID().replaceAll('-', '')
    );
  }
  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }
  private refreshExpiry() {
    return new Date(
      Date.now() +
        this.config.getOrThrow<number>('REFRESH_TOKEN_TTL_DAYS') * 86_400_000,
    );
  }
  private exposeTestOtp() {
    return (
      this.config.get<boolean>('AUTH_EXPOSE_TEST_OTP') === true &&
      ['development', 'test'].includes(this.environment)
    );
  }
  private sanitizeUserAgent(value?: string) {
    return value?.replace(/[\r\n\t]/g, ' ').slice(0, 200);
  }
  private isUniqueViolation(error: unknown) {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }
  private async revokeFamily(familyId: string) {
    await this.prisma.authSession.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  private async recordEvent(
    userId: string,
    eventType: string,
    ipAddress?: string,
  ) {
    await this.prisma.authSecurityEvent.create({
      data: { userId, eventType, ipAddress },
    });
  }
}

export { REFRESH_COOKIE };
