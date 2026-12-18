import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';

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
 * Jobs run in this process with retries, which is fine for a single server.
 * The Pro edition adds BullMQ on Redis, so jobs survive restarts and each
 * schedule runs once across several API instances.
 */
@Injectable()
export class JobsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(JobsService.name);
  private readonly handlers = new Map<string, Registration>();
  private readonly schedules = new Map<string, number>();
  private readonly timers = new Set<NodeJS.Timeout>();
  private started = false;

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
    this.runInline(name, data, reg, 1, options.delayMs ?? 0);
  }

  async onApplicationBootstrap() {
    if (this.started) return;
    this.started = true;
    for (const [name, everyMs] of this.schedules) {
      const timer = setInterval(() => void this.enqueue(name, {}), everyMs);
      timer.unref();
      this.timers.add(timer);
    }

  }

  async onApplicationShutdown() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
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

