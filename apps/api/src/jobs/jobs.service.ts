import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { Queue, Worker, type ConnectionOptions } from 'bullmq';
import { AppConfig } from '../config/app-config.service';

export type JobHandler<T = unknown> = (data: T) => Promise<void>;

export interface EnqueueOptions {
  /** Run no sooner than this many milliseconds from now. */
  delayMs?: number;
  /** Jobs with the same id are only queued once. */
  jobId?: string;
}

interface Registration {
  handler: JobHandler;
  attempts: number;
}

const QUEUE = 'yz-jobs';
const BACKOFF_MS = 5_000;

/**
 * Background jobs and schedules behind one small API:
 *
 *   jobs.register('mail.send', (data) => ...);   // in onModuleInit
 *   await jobs.enqueue('mail.send', { ... });
 *   jobs.every('maintenance.cleanup', 6 * HOUR);
 *
 * With REDIS_URL set, jobs go through BullMQ: they survive restarts, retry with
 * backoff, and a schedule runs once across all API instances. Without it they
 * run in this process (fine for development and single-instance hosting).
 */
@Injectable()
export class JobsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(JobsService.name);
  private readonly handlers = new Map<string, Registration>();
  private readonly schedules = new Map<string, number>();
  private readonly timers = new Set<NodeJS.Timeout>();
  private queue?: Queue;
  private worker?: Worker;
  private started = false;

  constructor(private readonly config: AppConfig) {}

  get mode(): 'bullmq' | 'inline' {
    return this.config.get('REDIS_URL') ? 'bullmq' : 'inline';
  }

  register<T>(name: string, handler: JobHandler<T>, options: { attempts?: number } = {}) {
    if (this.handlers.has(name)) throw new Error(`Job "${name}" is already registered`);
    this.handlers.set(name, { handler: handler as JobHandler, attempts: options.attempts ?? 3 });
  }

  /** Runs `name` every `everyMs` milliseconds. Call during module init. */
  every(name: string, everyMs: number) {
    this.schedules.set(name, everyMs);
  }

  async enqueue<T>(name: string, data: T, options: EnqueueOptions = {}): Promise<void> {
    const reg = this.handlers.get(name);
    if (!reg) throw new Error(`Unknown job "${name}"`);
    if (this.queue) {
      await this.queue.add(name, data, {
        jobId: options.jobId,
        delay: options.delayMs,
        attempts: reg.attempts,
        backoff: { type: 'exponential', delay: BACKOFF_MS },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      });
      return;
    }
    this.runInline(name, data, reg, 1, options.delayMs ?? 0);
  }

  async onApplicationBootstrap() {
    if (this.started) return;
    this.started = true;
    const redisUrl = this.config.get('REDIS_URL');
    const runWorker = this.config.get('JOBS_WORKER');

    if (!redisUrl) {
      this.logger.log('No REDIS_URL: running background jobs in-process');
      for (const [name, everyMs] of this.schedules) {
        const timer = setInterval(() => void this.enqueue(name, {}), everyMs);
        timer.unref();
        this.timers.add(timer);
      }
      return;
    }

    const connection = redisConnection(redisUrl);
    this.queue = new Queue(QUEUE, { connection });
    for (const [name, everyMs] of this.schedules) {
      await this.queue.upsertJobScheduler(name, { every: everyMs }, { name, data: {} });
    }
    if (runWorker) {
      this.worker = new Worker(
        QUEUE,
        async (job) => {
          const reg = this.handlers.get(job.name);
          if (!reg) throw new Error(`No handler for job "${job.name}"`);
          await reg.handler(job.data);
        },
        { connection, concurrency: 5 },
      );
      this.worker.on('failed', (job, err) =>
        this.logger.error(`Job ${job?.name} (${job?.id}) failed: ${err.message}`),
      );
    }
    this.logger.log(`Background jobs on BullMQ${runWorker ? '' : ' (enqueue only)'}`);
  }

  async onApplicationShutdown() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    await this.worker?.close();
    await this.queue?.close();
  }

  private runInline(
    name: string,
    data: unknown,
    reg: Registration,
    attempt: number,
    delay: number,
  ) {
    const timer = setTimeout(async () => {
      this.timers.delete(timer);
      try {
        await reg.handler(data);
      } catch (err) {
        if (attempt < reg.attempts) {
          this.runInline(name, data, reg, attempt + 1, BACKOFF_MS * 2 ** (attempt - 1));
        } else {
          this.logger.error(`Job ${name} failed after ${attempt} attempts`, err as Error);
        }
      }
    }, delay);
    timer.unref();
    this.timers.add(timer);
  }
}

/** BullMQ needs maxRetriesPerRequest: null on its blocking connection. */
function redisConnection(url: string): ConnectionOptions {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    username: u.username ? decodeURIComponent(u.username) : undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
    db: u.pathname.length > 1 ? Number(u.pathname.slice(1)) : undefined,
    tls: u.protocol === 'rediss:' ? {} : undefined,
    maxRetriesPerRequest: null,
  };
}
