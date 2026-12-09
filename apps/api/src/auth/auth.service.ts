import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthUser } from '@younizify/shared';
import { AppConfig } from '../config/app-config.service';
import { MailService } from '../mail/mail.service';
import { OrgsService } from '../orgs/orgs.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from './dto/auth.dto';
import { PasswordService } from './password.service';
import { ClientInfo, IssuedTokens, SessionService } from './session.service';
import { VerificationTokenService } from './verification-token.service';

export type AuthResult =
  | { kind: 'session'; tokens: IssuedTokens; user: AuthUser }
  | { kind: 'verification-required'; email: string };

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly tokens: VerificationTokenService,
    private readonly mail: MailService,
    private readonly orgs: OrgsService,
    private readonly config: AppConfig,
  ) {}

  async register(dto: RegisterDto, client: ClientInfo): Promise<AuthResult> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    if (existing) throw new ConflictException('An account with this email already exists');

    const passwordHash = await this.passwords.hash(dto.password);
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { email: dto.email, name: dto.name, passwordHash },
      });
      await this.orgs.createWithOwner(
        tx,
        created.id,
        dto.organizationName || `${dto.name}'s workspace`,
      );
      return created;
    });

    await this.sendVerification(user.id, user.email, user.name);

    if (this.config.get('REQUIRE_EMAIL_VERIFICATION')) {
      return { kind: 'verification-required', email: user.email };
    }
    return this.startSession(user.id, client);
  }

  async login(dto: LoginDto, client: ClientInfo): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    const ok = await this.passwords.verify(user?.passwordHash, dto.password);
    if (!user || !ok) throw new UnauthorizedException('Incorrect email or password');

    if (this.config.get('REQUIRE_EMAIL_VERIFICATION') && !user.emailVerifiedAt) {
      throw new ForbiddenException({
        message: 'Verify your email address to sign in',
        code: 'EMAIL_NOT_VERIFIED',
      });
    }
    return this.startSession(user.id, client);
  }

  async refresh(
    refreshToken: string,
    client: ClientInfo,
  ): Promise<AuthResult & { kind: 'session' }> {
    const tokens = await this.sessions.rotate(refreshToken, client);
    return {
      kind: 'session',
      tokens,
      user: await this.getAuthUser(tokens.userId),
    };
  }

  async startSession(
    userId: string,
    client: ClientInfo,
  ): Promise<AuthResult & { kind: 'session' }> {
    const tokens = await this.sessions.create(userId, client);
    return { kind: 'session', tokens, user: await this.getAuthUser(userId) };
  }

  async verifyEmail(token: string) {
    const userId = await this.tokens.consume(token, 'EMAIL_VERIFICATION');
    if (!userId) throw new BadRequestException('This verification link is invalid or has expired');
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { emailVerifiedAt: new Date() },
    });
    await this.mail.sendWelcome(user.email, user.name);
  }

  async resendVerification(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Same response whether or not the account exists, so emails can't be enumerated.
    if (user && !user.emailVerifiedAt) await this.sendVerification(user.id, user.email, user.name);
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;
    const token = await this.tokens.issue(user.id, 'PASSWORD_RESET');
    await this.mail.sendPasswordReset(user.email, token);
  }

  async resetPassword(dto: ResetPasswordDto) {
    const userId = await this.tokens.consume(dto.token, 'PASSWORD_RESET');
    if (!userId) throw new BadRequestException('This reset link is invalid or has expired');
    await this.prisma.user.update({
      where: { id: userId },
      // Receiving the reset email proves ownership of the address.
      data: { passwordHash: await this.passwords.hash(dto.password), emailVerifiedAt: new Date() },
    });
    await this.sessions.revokeAll(userId);
  }

  async changePassword(userId: string, sessionId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await this.passwords.verify(user.passwordHash, dto.currentPassword))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await this.passwords.hash(dto.newPassword) },
    });
    await this.sessions.revokeAll(userId, sessionId);
  }

  async getAuthUser(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { memberships: { include: { organization: true }, orderBy: { createdAt: 'asc' } } },
    });
    if (!user) throw new NotFoundException();
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: !!user.emailVerifiedAt,
      hasPassword: !!user.passwordHash,
      // The fields below are used by the paid editions (super-admin, 2FA, billing, logos).
      isSuperAdmin: false,
      twoFactorEnabled: false,
      impersonator: null,
      memberships: user.memberships.map((m) => ({
        organizationId: m.organizationId,
        organizationName: m.organization.name,
        organizationSlug: m.organization.slug,
        organizationLogoUrl: null,
        role: m.role,
        planId: 'free',
      })),
    };
  }

  private async sendVerification(userId: string, email: string, name: string) {
    const token = await this.tokens.issue(userId, 'EMAIL_VERIFICATION');
    await this.mail.sendEmailVerification(email, name, token);
  }
}
