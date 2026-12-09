import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '../config/app-config.service';
import { JobsService } from './jobs.service';

const config = { get: (key: string) => (key === 'JOBS_WORKER' ? true : undefined) } as AppConfig;

describe('JobsService (in-process mode)', () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('runs enqueued jobs', async () => {
    vi.useFakeTimers();
    const jobs = new JobsService(config);
    const handler = vi.fn().mockResolvedValue(undefined);
    jobs.register('hello', handler);
    await jobs.enqueue('hello', { n: 1 });
    await vi.runAllTimersAsync();
    expect(handler).toHaveBeenCalledWith({ n: 1 });
  });

  it('retries failures up to the attempt limit', async () => {
    vi.useFakeTimers();
    const jobs = new JobsService(config);
    const handler = vi.fn().mockRejectedValue(new Error('boom'));
    jobs.register('flaky', handler, { attempts: 3 });
    await jobs.enqueue('flaky', {});
    await vi.runAllTimersAsync();
    expect(handler).toHaveBeenCalledTimes(3);
  });

  it('rejects unknown and duplicate jobs', async () => {
    const jobs = new JobsService(config);
    jobs.register('a', async () => undefined);
    expect(() => jobs.register('a', async () => undefined)).toThrow();
    await expect(jobs.enqueue('nope', {})).rejects.toThrow();
  });
});
