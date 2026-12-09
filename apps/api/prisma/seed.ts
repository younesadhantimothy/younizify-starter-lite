/**
 * Seeds a user with an organization so you can sign in right away.
 * Run with `pnpm db:seed`.
 */
import 'dotenv/config';
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL'] }),
});

async function main() {
  const email = (process.env['SEED_ADMIN_EMAIL'] ?? 'admin@example.com').toLowerCase();
  const password = process.env['SEED_ADMIN_PASSWORD'] ?? 'ChangeMe123!';

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Seed user ${email} already exists, skipping.`);
    return;
  }

  await prisma.user.create({
    data: {
      email,
      name: 'Admin',
      passwordHash: await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 }),
      emailVerifiedAt: new Date(),
      memberships: {
        create: {
          role: 'OWNER',
          organization: { create: { name: 'Demo Company', slug: 'demo-company' } },
        },
      },
    },
  });
  console.log(`Created ${email} (password: ${password}) with organization "Demo Company".`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
