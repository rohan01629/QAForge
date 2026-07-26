import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { EXECUTION_QUEUE_NAME } from '@qaforge/shared';
import { Job, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { ContainerLifecycleService } from '../docker/container-lifecycle.service';

type Payload = { jobId: string; projectId: string; framework: string };

@Injectable()
export class ExecutionProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ExecutionProcessor.name);
  private worker: Worker<Payload> | null = null;
  private connection: IORedis | null = null;

  constructor(private readonly lifecycle: ContainerLifecycleService) {}

  onModuleInit() {
    const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
    this.connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
    const concurrency = parseInt(
      process.env.MAX_CONCURRENT_JOBS ?? '2',
      10,
    );

    this.worker = new Worker<Payload>(
      EXECUTION_QUEUE_NAME,
      async (job: Job<Payload>) => {
        this.logger.log(`Processing BullMQ job ${job.id} → ${job.data.jobId}`);
        await this.lifecycle.executeJob(job.data.jobId);
      },
      {
        connection: this.connection,
        concurrency,
      },
    );

    this.worker.on('failed', (job, err) => {
      this.logger.error(
        `BullMQ job ${job?.id} failed: ${err.message}`,
      );
    });

    this.logger.log(
      `Listening on queue ${EXECUTION_QUEUE_NAME} (concurrency=${concurrency})`,
    );
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.connection?.quit();
  }
}
