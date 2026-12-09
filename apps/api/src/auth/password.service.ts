import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';

/** Argon2id password hashing (OWASP-recommended parameters). */
@Injectable()
export class PasswordService {
  private readonly options = { memoryCost: 19456, timeCost: 2, parallelism: 1 };
  // A real hash of a random string, used to keep login timing the same whether or not the email exists.
  private dummyHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return hash(password, this.options);
  }

  async verify(passwordHash: string | null | undefined, password: string): Promise<boolean> {
    if (!passwordHash) {
      this.dummyHash ??= hash('timing-safe-dummy-password', this.options);
      await verify(await this.dummyHash, password).catch(() => false);
      return false;
    }
    return verify(passwordHash, password).catch(() => false);
  }
}
