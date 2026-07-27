import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  executionCredsRedisKey,
  executionExploreRedisKey,
  type ExecutionExploreConfigPayload,
  type ExecutionJobCredentials,
} from '@qaforge/shared';
import IORedis from 'ioredis';

/**
 * Stores per-run login secrets in Redis only (TTL).
 * Never write passwords to Prisma or API response DTOs.
 * Also stores ephemeral explore budgets (non-secret).
 */
@Injectable()
export class ExecutionCredentialsService implements OnModuleDestroy {
  private readonly logger = new Logger(ExecutionCredentialsService.name);
  private readonly redis: IORedis;

  constructor(private readonly config: ConfigService) {
    const redisUrl =
      this.config.get<string>('REDIS_URL') ?? 'redis://localhost:6379';
    this.redis = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  }

  async store(
    jobId: string,
    creds: ExecutionJobCredentials,
    ttlSeconds: number,
  ): Promise<void> {
    const key = executionCredsRedisKey(jobId);
    const ttl = Math.max(120, ttlSeconds + 300);
    await this.redis.set(key, JSON.stringify(creds), 'EX', ttl);
    this.logger.log(
      `Stored ephemeral credentials for job ${jobId} (ttl=${ttl}s)`,
    );
  }

  async storeExploreConfig(
    jobId: string,
    explore: ExecutionExploreConfigPayload,
    ttlSeconds: number,
  ): Promise<void> {
    const key = executionExploreRedisKey(jobId);
    const ttl = Math.max(120, ttlSeconds + 300);
    await this.redis.set(key, JSON.stringify(explore), 'EX', ttl);
    this.logger.log(`Stored explore config for job ${jobId} (ttl=${ttl}s)`);
  }

  async clear(jobId: string): Promise<void> {
    await this.redis.del(executionCredsRedisKey(jobId));
    await this.redis.del(executionExploreRedisKey(jobId));
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }
}
