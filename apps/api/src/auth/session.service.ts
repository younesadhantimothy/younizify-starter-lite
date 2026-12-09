import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppConfig } from '../config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';
import { randomToken, sha256 } from '../common/crypto';
import { AccessTokenPayload } from './guards/jwt-auth.guard';

export interface ClientInfo {
  userAgent?: string;
  ipAddress?: string;
}

export interface IssuedTokens {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  sessionId: string;
  userId: string;
}

/**
 * Sessions and tokens.
 * - Access token: short-lived JWT ({ sub, sid }), sent as a Bearer header.
 * - Refresh token: "<sessionId>.<secret>", kept in an httpOnly cookie, stored
 *   as a SHA-256 hash and rotated on every refresh. Presenting an old secret
 *   for a live session is treated as theft and revokes that session.
 */
@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
  ) {}

  private refreshTtlMs() {
    return this.config.get('REFRESH_TOKEN_TTL_DAYS') * 24 * 60 * 60 * 1000;
  }

  async create(userId: string, client: ClientInfo): Promise<IssuedTokens> {
    const secret = randomToken();
    const expiresAt = new Date(Date.now() + this.refreshTtlMs());
    const session = await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: sha256(secret),
        userAgent: client.userAgent?.slice(0, 500),
        ipAddress: client.ipAddress,
        expiresAt,
      },
    });
    return this.tokens(userId, session.id, secret, expiresAt);
  }

  async rotate(refreshToken: string, client: ClientInfo): Promise<IssuedTokens> {
    const [sessionId, secret] = refreshToken.split('.');
    if (!sessionId || !secret) throw new UnauthorizedException();

    const session = await this.prisma.session
      .findUnique({ where: { id: sessionId } })
      .catch(() => null);
    if (!session || session.revokedAt || session.expiresAt < new Date())
      throw new UnauthorizedException();

    const newSecret = randomToken();
    const expiresAt = new Date(Date.now() + this.refreshTtlMs());
    // Compare-and-swap on the old hash: only one concurrent refresh can win.
    const { count } = await this.prisma.session.updateMany({
      where: { id: session.id, refreshTokenHash: sha256(secret), revokedAt: null },
      data: {
        refreshTokenHash: sha256(newSecret),
        expiresAt,
        lastUsedAt: new Date(),
        userAgent: client.userAgent?.slice(0, 500) ?? session.userAgent,
        ipAddress: client.ipAddress ?? session.ipAddress,
      },
    });
    if (count !== 1) {
      // Old token replayed: assume it was stolen and end the session.
      await this.revoke(session.id);
      throw new UnauthorizedException();
    }
    return this.tokens(session.userId, session.id, newSecret, expiresAt);
  }

  async revoke(sessionId: string, userId?: string) {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null, ...(userId ? { userId } : {}) },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAll(userId: string, exceptSessionId?: string) {
    await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: new Date() },
    });
  }

  list(userId: string) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, userAgent: true, ipAddress: true, createdAt: true, lastUsedAt: true },
      orderBy: { lastUsedAt: 'desc' },
    });
  }

  private async tokens(
    userId: string,
    sessionId: string,
    secret: string,
    refreshExpiresAt: Date,
  ): Promise<IssuedTokens> {
    const payload: AccessTokenPayload = { sub: userId, sid: sessionId };
    const accessToken = await this.jwt.signAsync(payload);
    const decoded = this.jwt.decode<{ exp: number; iat: number }>(accessToken);
    return {
      accessToken,
      expiresIn: decoded.exp - decoded.iat,
      refreshToken: `${sessionId}.${secret}`,
      refreshExpiresAt,
      sessionId,
      userId,
    };
  }
}
