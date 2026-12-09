import { Global, Module } from '@nestjs/common';
import { AppConfig } from '../config/app-config.service';
import { MAIL_TRANSPORT } from './mail-transport';
import { MailService } from './mail.service';
import { ConsoleMailTransport, ResendMailTransport } from './transports';

@Global()
@Module({
  providers: [
    {
      provide: MAIL_TRANSPORT,
      inject: [AppConfig],
      useFactory: (config: AppConfig) =>
        config.get('MAIL_TRANSPORT') === 'resend'
          ? new ResendMailTransport(config.get('RESEND_API_KEY') as string)
          : new ConsoleMailTransport(),
    },
    MailService,
  ],
  exports: [MailService],
})
export class MailModule {}
