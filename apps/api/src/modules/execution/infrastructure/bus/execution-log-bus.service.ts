import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EXECUTION_LOG_CHANNEL_PREFIX } from '@qaforge/shared';
import IORedis from 'ioredis';
import { Subject } from 'rxjs';

export type LiveLogMessage = {
  type: 'log' | 'status' | 'complete';
  payload: Record<string, unknown>;
};

@Injectable()
export class ExecutionLogBusService implements OnModuleDestroy {
  private readonly logger = new Logger(ExecutionLogBusService.name);
  private readonly subscriber: IORedis;
  private readonly streams = new Map<string, Subject<LiveLogMessage>>();

  constructor(private readonly config: ConfigService) {
    const redisUrl =
      this.config.get<string>('REDIS_URL') ?? 'redis://localhost:6379';
    this.subscriber = new IORedis(redisUrl, { maxRetriesPerRequest: null });
    this.subscriber.psubscribe(`${EXECUTION_LOG_CHANNEL_PREFIX}*`);
    this.subscriber.on('pmessage', (_pattern, channel, message) => {
      const jobId = channel.replace(EXECUTION_LOG_CHANNEL_PREFIX, '');
      const subject = this.streams.get(jobId);
      if (!subject) return;
      try {
        subject.next(JSON.parse(message) as LiveLogMessage);
      } catch (err) {
        this.logger.warn(`Invalid live log payload for ${jobId}: ${err}`);
      }
    });
  }

  subscribe(jobId: string): Subject<LiveLogMessage> {
    let subject = this.streams.get(jobId);
    if (!subject) {
      subject = new Subject<LiveLogMessage>();
      this.streams.set(jobId, subject);
    }
    return subject;
  }

  unsubscribe(jobId: string) {
    const subject = this.streams.get(jobId);
    if (subject && subject.observers.length === 0) {
      subject.complete();
      this.streams.delete(jobId);
    }
  }

  async onModuleDestroy() {
    await this.subscriber.punsubscribe();
    await this.subscriber.quit();
    for (const subject of this.streams.values()) subject.complete();
    this.streams.clear();
  }
}
