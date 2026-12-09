import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AppConfig } from '../config/app-config.service';
import { OrgsModule } from '../orgs/orgs.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { OrgMemberGuard } from './guards/org-member.guard';
import { PermissionsGuard } from './guards/permissions.guard';
import { PasswordService } from './password.service';
import { RefreshCookie } from './refresh-cookie.service';
import { SessionService } from './session.service';
import { VerificationTokenService } from './verification-token.service';

@Module({
  imports: [
    OrgsModule,
    JwtModule.registerAsync({
      global: true,
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        secret: config.get('JWT_ACCESS_SECRET'),
        signOptions: {
          // e.g. "15m"; see https://github.com/vercel/ms for the format
          expiresIn: config.get('JWT_ACCESS_TTL') as unknown as number,
          algorithm: 'HS256',
        },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    SessionService,
    VerificationTokenService,
    RefreshCookie,
    OrgMemberGuard,
    PermissionsGuard,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
  exports: [AuthService, SessionService, RefreshCookie],
})
export class AuthModule {}
