import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import {
  EXECUTION_LOG_CHANNEL_PREFIX,
  ExecutionJobStatus,
  LogLevel,
} from '@qaforge/shared';
import IORedis from 'ioredis';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LogStreamService implements OnModuleDestroy {
  private readonly logger = new Logger(LogStreamService.name);
  private readonly redis: IORedis;
  private sequences = new Map<string, number>();
  /** Secrets to scrub from published/persisted log lines (passwords, etc.) */
  private secretsByJob = new Map<string, string[]>();

  constructor(private readonly prisma: PrismaService) {
    const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
    this.redis = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  }

  setRedactionSecrets(jobId: string, secrets: string[]) {
    const cleaned = secrets.filter((s) => s && s.length > 0);
    if (cleaned.length === 0) {
      this.secretsByJob.delete(jobId);
      return;
    }
    this.secretsByJob.set(jobId, cleaned);
  }

  clearRedactionSecrets(jobId: string) {
    this.secretsByJob.delete(jobId);
  }

  private redact(jobId: string, message: string): string {
    const secrets = this.secretsByJob.get(jobId);
    if (!secrets?.length) return message;
    let out = message;
    for (const secret of secrets) {
      if (secret.length < 2) continue;
      out = out.split(secret).join('***');
    }
    return out;
  }

  async info(jobId: string, source: string, message: string) {
    return this.append(jobId, LogLevel.INFO, source, message);
  }

  async warn(jobId: string, source: string, message: string) {
    return this.append(jobId, LogLevel.WARN, source, message);
  }

  async error(jobId: string, source: string, message: string) {
    return this.append(jobId, LogLevel.ERROR, source, message);
  }

  async append(
    jobId: string,
    level: LogLevel,
    source: string,
    message: string,
  ) {
    const sequence = (this.sequences.get(jobId) ?? 0) + 1;
    this.sequences.set(jobId, sequence);
    const timestamp = new Date();
    const safeMessage = this.redact(jobId, message).slice(0, 8000);

    await this.prisma.executionLog.create({
      data: {
        jobId,
        sequence,
        level,
        source,
        message: safeMessage,
        timestamp,
      },
    });

    const payload = {
      type: 'log' as const,
      payload: {
        sequence,
        level,
        source,
        message: safeMessage,
        timestamp: timestamp.toISOString(),
      },
    };

    await this.redis.publish(
      `${EXECUTION_LOG_CHANNEL_PREFIX}${jobId}`,
      JSON.stringify(payload),
    );
  }

  async publishStatus(jobId: string, status: ExecutionJobStatus) {
    await this.redis.publish(
      `${EXECUTION_LOG_CHANNEL_PREFIX}${jobId}`,
      JSON.stringify({ type: 'status', payload: { status } }),
    );
  }

  async publishComplete(jobId: string, status: ExecutionJobStatus) {
    await this.redis.publish(
      `${EXECUTION_LOG_CHANNEL_PREFIX}${jobId}`,
      JSON.stringify({ type: 'complete', payload: { status } }),
    );
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }
}
