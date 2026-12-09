import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { JobsService } from '../jobs/jobs.service';
import { PrismaService } from '../prisma/prisma.service';

const DAY = 24 * 60 * 60 * 1000;
export const CLEANUP_JOB = 'maintenance.cleanup';

/** Every 6 hours: deletes expired sessions and tokens so tables stay small. */
@Injectable()
export class MaintenanceService implements OnModuleInit {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
  ) {}

  onModuleInit() {
    this.jobs.register(CLEANUP_JOB, () => this.cleanup().then(() => undefined), { attempts: 1 });
    this.jobs.every(CLEANUP_JOB, 6 * 60 * 60 * 1000);
  }

  async cleanup(now = new Date()) {
    const dayAgo = new Date(now.getTime() - DAY);
    const monthAgo = new Date(now.getTime() - 30 * DAY);
    const [sessions, tokens] = await Promise.all([
      this.prisma.session.deleteMany({
        where: { OR: [{ expiresAt: { lt: dayAgo } }, { revokedAt: { lt: monthAgo } }] },
      }),
      this.prisma.verificationToken.deleteMany({
        where: { OR: [{ expiresAt: { lt: dayAgo } }, { usedAt: { lt: dayAgo } }] },
      }),
    ]);
    const result = { sessions: sessions.count, tokens: tokens.count };
    if (Object.values(result).some(Boolean)) this.logger.log(`Cleanup: ${JSON.stringify(result)}`);
    return result;
  }
}
