import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import type { AuthenticatedRequest } from '../../shared/interfaces/authenticated-request.interface.js';
import { Public } from '../../shared/decorators/public.decorator.js';
import { AuthService, REFRESH_COOKIE } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import {
  ChangePasswordDto,
  EmailDto,
  ResetPasswordDto,
  VerifyOtpDto,
} from './dto/auth-flow.dto.js';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  register(@Body() body: RegisterDto, @Req() req: Request) {
    return this.auth.register(body, this.metadata(req));
  }

  @Public()
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  verifyOtp(@Body() body: VerifyOtpDto, @Req() req: Request) {
    return this.auth.verifyOtp(body.email, body.otp, this.metadata(req));
  }

  @Public()
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  resendOtp(@Body() body: EmailDto) {
    return this.auth.resendOtp(body.email);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(
    @Body() body: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.assertAllowedOrigin(req);
    const result = await this.auth.login(body, this.metadata(req));
    this.setRefreshCookie(res, result.refreshToken);
    return {
      accessToken: result.accessToken,
      tokenType: result.tokenType,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.assertAllowedOrigin(req);
    const token = this.cookieValue(req, REFRESH_COOKIE);
    const result = await this.auth.refresh(token, this.metadata(req));
    this.setRefreshCookie(res, result.refreshToken);
    return {
      accessToken: result.accessToken,
      tokenType: result.tokenType,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.assertAllowedOrigin(req);
    await this.auth.logout(this.cookieValue(req, REFRESH_COOKIE));
    this.clearRefreshCookie(res);
    return { message: 'Signed out.' };
  }

  @Post('logout-all')
  @ApiBearerAuth()
  logoutAll(@CurrentUser() user: NonNullable<AuthenticatedRequest['user']>) {
    return this.auth.logoutAll(user.userId);
  }

  @Get('me')
  @ApiBearerAuth()
  me(@CurrentUser() user: NonNullable<AuthenticatedRequest['user']>) {
    return this.auth.getMe(user.userId);
  }

  @Get('sessions')
  @ApiBearerAuth()
  sessions(@CurrentUser() user: NonNullable<AuthenticatedRequest['user']>) {
    return this.auth.listSessions(user.userId);
  }

  @Delete('sessions/:sessionId')
  @ApiBearerAuth()
  revokeSession(
    @CurrentUser() user: NonNullable<AuthenticatedRequest['user']>,
    @Param('sessionId', ParseUUIDPipe) id: string,
  ) {
    return this.auth.revokeSession(user.userId, id);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  forgotPassword(@Body() body: EmailDto, @Req() req: Request) {
    return this.auth.forgotPassword(body.email, this.metadata(req));
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  resetPassword(@Body() body: ResetPasswordDto, @Req() req: Request) {
    return this.auth.resetPassword(
      body.email,
      body.otp,
      body.newPassword,
      this.metadata(req),
    );
  }

  @Post('change-password')
  @ApiBearerAuth()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  changePassword(
    @Body() body: ChangePasswordDto,
    @CurrentUser() user: NonNullable<AuthenticatedRequest['user']>,
  ) {
    return this.auth.changePassword(
      user,
      body.currentPassword,
      body.newPassword,
    );
  }

  private metadata(req: Request) {
    return { ipAddress: req.ip, userAgent: req.headers['user-agent'] };
  }

  private setRefreshCookie(res: Response, token: string) {
    const days = this.config.getOrThrow<number>('REFRESH_TOKEN_TTL_DAYS');
    const secure =
      this.config.getOrThrow<string>('NODE_ENV') === 'production'
        ? '; Secure'
        : '';
    res.setHeader(
      'Set-Cookie',
      `${REFRESH_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/api/auth; Max-Age=${days * 86400}${secure}`,
    );
  }

  private clearRefreshCookie(res: Response) {
    const secure =
      this.config.getOrThrow<string>('NODE_ENV') === 'production'
        ? '; Secure'
        : '';
    res.setHeader(
      'Set-Cookie',
      `${REFRESH_COOKIE}=; HttpOnly; SameSite=Strict; Path=/api/auth; Max-Age=0${secure}`,
    );
  }

  private cookieValue(req: Request, name: string): string | undefined {
    const header = req.headers.cookie;
    if (!header) return undefined;
    const pair = header
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name}=`));
    if (!pair) return undefined;
    try {
      return decodeURIComponent(pair.slice(name.length + 1));
    } catch {
      return undefined;
    }
  }

  private assertAllowedOrigin(req: Request) {
    const origin = req.headers.origin;
    const allowed = this.config.getOrThrow<string[]>('CORS_ORIGINS');
    if (typeof origin !== 'string' || !allowed.includes(origin))
      throw new UnauthorizedException('Origin is not allowed');
  }
}
