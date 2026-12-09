import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { AppConfig } from '../config/app-config.service';
import { tenantScope } from './tenant-scope.extension';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: AppConfig) {
    const url = config.get('DATABASE_URL');
    // The pg adapter ignores ?schema= in the URL, so pass it on explicitly.
    const schema = new URL(url).searchParams.get('schema') ?? undefined;
    super({ adapter: new PrismaPg({ connectionString: url }, { schema }) });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /**
   * A client whose queries on tenant-owned models are automatically limited to
   * one organization. Use it in every org-scoped service so a missing `where`
   * can never leak another tenant's rows.
   *
   *   const db = this.prisma.forOrg(orgId);
   *   await db.invitation.findMany(); // only this org's invitations
   */
  forOrg(organizationId: string) {
    return this.$extends(tenantScope(organizationId));
  }
}
