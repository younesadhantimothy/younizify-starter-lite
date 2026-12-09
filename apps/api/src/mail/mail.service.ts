import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { AppConfig } from '../config/app-config.service';
import { JobsService } from '../jobs/jobs.service';
import { MAIL_TRANSPORT, MailMessage, MailTransport } from './mail-transport';
import { EmailContent, layout } from './templates';

const SEND_JOB = 'mail.send';

/**
 * Every transactional email lives here. Emails are queued as background jobs,
 * so a slow or failing provider never blocks a request and failures retry.
 */
@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @Inject(MAIL_TRANSPORT) private readonly transport: MailTransport,
    private readonly config: AppConfig,
    private readonly jobs: JobsService,
  ) {}

  onModuleInit() {
    this.jobs.register<MailMessage>(
      SEND_JOB,
      (message) => this.transport.send({ ...message, from: this.config.get('MAIL_FROM') }),
      { attempts: 5 },
    );
  }

  private url(path: string, token?: string) {
    const base = `${this.config.get('APP_URL')}${path}`;
    return token ? `${base}?token=${encodeURIComponent(token)}` : base;
  }

  private get appName() {
    return this.config.get('APP_NAME');
  }

  // ─── Account ─────────────────────────────────────────────────────────────

  sendWelcome(to: string, name: string) {
    return this.send(to, `Welcome to ${this.appName}`, {
      heading: `Welcome, ${name}!`,
      paragraphs: [
        `Thanks for signing up for ${this.appName}. Your workspace is ready.`,
        'Invite your team from the Members page, and reply to this email if you get stuck. We read every reply.',
      ],
      cta: { label: 'Open your dashboard', url: this.url('/') },
    });
  }

  sendEmailVerification(to: string, name: string, token: string) {
    return this.send(to, 'Verify your email address', {
      heading: `Confirm your email, ${name}`,
      paragraphs: ['Confirm your email address to finish setting up your account.'],
      cta: { label: 'Verify email', url: this.url('/auth/verify-email', token) },
      footer: 'This link expires in 24 hours.',
    });
  }

  sendPasswordReset(to: string, token: string) {
    return this.send(to, 'Reset your password', {
      heading: 'Reset your password',
      paragraphs: [
        'Someone asked to reset the password for this account. If it was you, use the button below.',
      ],
      cta: { label: 'Choose a new password', url: this.url('/auth/reset-password', token) },
      footer: 'This link expires in 1 hour. If you did not ask for it, you can ignore this email.',
    });
  }

  private async send(to: string, subject: string, content: EmailContent) {
    const { html, text } = layout(content, {
      appName: this.appName,
      appUrl: this.config.get('APP_URL'),
    });
    try {
      await this.jobs.enqueue<MailMessage>(SEND_JOB, { to, subject, html, text });
    } catch (err) {
      // Never let an email failure reach the caller; log it instead.
      this.logger.error(`Could not queue "${subject}" to ${to}`, err as Error);
    }
  }
}
