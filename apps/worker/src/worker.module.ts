import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { WorkerController } from './worker.controller';
import { WorkerService } from './worker.service';
import { ExecutionProcessor } from './processors/execution.processor';
import { DockerService } from './docker/docker.service';
import { ContainerLifecycleService } from './docker/container-lifecycle.service';
import { LogStreamService } from './logs/log-stream.service';
import { ArtifactCollectorService } from './artifacts/artifact-collector.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
  ],
  controllers: [WorkerController],
  providers: [
    WorkerService,
    ExecutionProcessor,
    DockerService,
    ContainerLifecycleService,
    LogStreamService,
    ArtifactCollectorService,
  ],
})
export class WorkerModule {}
