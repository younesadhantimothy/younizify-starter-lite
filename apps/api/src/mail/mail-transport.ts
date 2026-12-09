export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * Anything that can deliver an email. Swap or add transports (SMTP, Postmark,
 * SES...) by implementing this and wiring it in MailModule.
 */
export interface MailTransport {
  send(message: MailMessage & { from: string }): Promise<void>;
}

export const MAIL_TRANSPORT = Symbol('MAIL_TRANSPORT');
