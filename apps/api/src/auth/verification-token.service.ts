import { Injectable } from '@nestjs/common';
import { TokenType } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { randomToken, sha256 } from '../common/crypto';

const TTL_MS: Record<TokenType, number> = {
  EMAIL_VERIFICATION: 24 * 60 * 60 * 1000,
  PASSWORD_RESET: 60 * 60 * 1000,
};

/** Single-use, hashed, expiring tokens for email verification and password reset. */
@Injectable()
export class VerificationTokenService {
  constructor(private readonly prisma: PrismaService) {}

  /** Issues a new token and invalidates any earlier unused one of the same type. */
  async issue(userId: string, type: TokenType): Promise<string> {
    const token = randomToken();
    await this.prisma.$transaction([
      this.prisma.verificationToken.deleteMany({ where: { userId, type, usedAt: null } }),
      this.prisma.verificationToken.create({
        data: {
          userId,
          type,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + TTL_MS[type]),
        },
      }),
    ]);
    return token;
  }

  /** Marks the token used and returns its user id, or null if invalid/expired/used. */
  async consume(token: string, type: TokenType): Promise<string | null> {
    const now = new Date();
    const row = await this.prisma.verificationToken.findUnique({
      where: { tokenHash: sha256(token) },
    });
    if (!row || row.type !== type || row.usedAt || row.expiresAt < now) return null;
    // Conditional update so two concurrent requests can't both consume it.
    const { count } = await this.prisma.verificationToken.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: now },
    });
    return count === 1 ? row.userId : null;
  }
}
