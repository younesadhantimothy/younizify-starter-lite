import { createHash, randomBytes } from 'node:crypto';

/** URL-safe random token. 32 bytes = 256 bits. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** Tokens are stored hashed so a database leak can't be replayed. */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
