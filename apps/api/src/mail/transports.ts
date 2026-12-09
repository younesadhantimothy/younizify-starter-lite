import { Logger } from '@nestjs/common';
import { MailMessage, MailTransport } from './mail-transport';

/** Prints emails to the log. Default in development. */
export class ConsoleMailTransport implements MailTransport {
  private readonly logger = new Logger('Mail');

  async send(message: MailMessage & { from: string }): Promise<void> {
    this.logger.log(
      `\n──── email to ${message.to} ────\nSubject: ${message.subject}\n\n${message.text}\n────────────────────────────`,
    );
  }
}

/** Sends through the Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendMailTransport implements MailTransport {
  constructor(private readonly apiKey: string) {}

  async send(message: MailMessage & { from: string }): Promise<void> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: message.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });
    if (!res.ok) {
      throw new Error(`Resend rejected the email (${res.status}): ${await res.text()}`);
    }
  }
}
