import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EXECUTION_QUEUE_NAME } from '@qaforge/shared';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';

export type ExecutionQueuePayload = {
  jobId: string;
  projectId: string;
  framework: string;
};

@Injectable()
export class ExecutionQueueService implements OnModuleDestroy {
  private readonly logger = new Logger(ExecutionQueueService.name);
  private readonly connection: IORedis;
  private readonly queue: Queue<ExecutionQueuePayload>;

  constructor(private readonly config: ConfigService) {
    const redisUrl =
      this.config.get<string>('REDIS_URL') ?? 'redis://localhost:6379';
    this.connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
    this.queue = new Queue<ExecutionQueuePayload>(EXECUTION_QUEUE_NAME, {
      connection: this.connection,
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    });
  }

  async enqueue(payload: ExecutionQueuePayload): Promise<string> {
    const job = await this.queue.add('execute', payload, {
      jobId: payload.jobId,
    });
    this.logger.log(`Enqueued execution ${payload.jobId} as BullMQ ${job.id}`);
    return String(job.id);
  }

  async onModuleDestroy() {
    await this.queue.close();
    await this.connection.quit();
  }
}
