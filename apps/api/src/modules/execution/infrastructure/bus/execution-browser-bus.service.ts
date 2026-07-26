import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EXECUTION_BROWSER_CHANNEL_PREFIX,
  type BrowserFrameMessage,
} from '@qaforge/shared';
import IORedis from 'ioredis';
import { Subject } from 'rxjs';

@Injectable()
export class ExecutionBrowserBusService implements OnModuleDestroy {
  private readonly logger = new Logger(ExecutionBrowserBusService.name);
  private readonly subscriber: IORedis;
  private readonly streams = new Map<string, Subject<BrowserFrameMessage>>();

  constructor(private readonly config: ConfigService) {
    const redisUrl =
      this.config.get<string>('REDIS_URL') ?? 'redis://localhost:6379';
    this.subscriber = new IORedis(redisUrl, { maxRetriesPerRequest: null });
    this.subscriber.psubscribe(`${EXECUTION_BROWSER_CHANNEL_PREFIX}*`);
    this.subscriber.on('pmessage', (_pattern, channel, message) => {
      const jobId = channel.replace(EXECUTION_BROWSER_CHANNEL_PREFIX, '');
      const subject = this.streams.get(jobId);
      if (!subject) return;
      try {
        subject.next(JSON.parse(message) as BrowserFrameMessage);
      } catch (err) {
        this.logger.warn(`Invalid browser frame for ${jobId}: ${err}`);
      }
    });
  }

  subscribe(jobId: string): Subject<BrowserFrameMessage> {
    let subject = this.streams.get(jobId);
    if (!subject) {
      subject = new Subject<BrowserFrameMessage>();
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
