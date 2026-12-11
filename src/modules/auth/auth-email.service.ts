import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

@Injectable()
export class AuthEmailService {
  private readonly resend?: Resend;
  private readonly from?: string;
  private readonly allowOtpInspection: boolean;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('RESEND_API_KEY');
    this.from = config.get<string>('RESEND_FROM_EMAIL');
    if (apiKey) this.resend = new Resend(apiKey);
    this.allowOtpInspection =
      config.get<boolean>('AUTH_EXPOSE_TEST_OTP') === true &&
      ['development', 'test'].includes(config.getOrThrow<string>('NODE_ENV'));
  }

  async sendOtp(email: string, code: string, subject: string): Promise<void> {
    if (!this.resend || !this.from) {
      if (this.allowOtpInspection) return;
      throw new ServiceUnavailableException('Email delivery is not configured');
    }
    try {
      const { error } = await this.resend.emails.send({
        from: this.from,
        to: email,
        subject,
        text: `Your Perry Dice code is ${code}. It expires in five minutes.`,
      });
      if (error) throw new Error('Provider rejected the email');
    } catch {
      throw new ServiceUnavailableException(
        'Email delivery failed. Please try again later.',
      );
    }
  }
}
