import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import {
  executionCredsRedisKey,
  type ExecutionJobCredentials,
} from '@qaforge/shared';
import IORedis from 'ioredis';

@Injectable()
export class JobCredentialsService implements OnModuleDestroy {
  private readonly logger = new Logger(JobCredentialsService.name);
  private readonly redis: IORedis;

  constructor() {
    const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
    this.redis = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  }

  async take(jobId: string): Promise<ExecutionJobCredentials | null> {
    const key = executionCredsRedisKey(jobId);
    const raw = await this.redis.get(key);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as ExecutionJobCredentials;
      if (!parsed?.username || !parsed?.password) return null;
      return parsed;
    } catch {
      this.logger.warn(`Invalid credentials payload for job ${jobId}`);
      return null;
    }
  }

  async clear(jobId: string): Promise<void> {
    await this.redis.del(executionCredsRedisKey(jobId));
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }
}
