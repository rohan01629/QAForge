import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ArtifactCollectorService } from './artifacts/artifact-collector.service';
import { BrowserScreencastService } from './browser/browser-screencast.service';
import { JobCredentialsService } from './credentials/job-credentials.service';
import { ContainerLifecycleService } from './docker/container-lifecycle.service';
import { DockerService } from './docker/docker.service';
import { LocalRunnerService } from './docker/local-runner.service';
import { LogStreamService } from './logs/log-stream.service';
import { PrismaService } from './prisma/prisma.service';
import { ExecutionProcessor } from './processors/execution.processor';
import { WorkerController } from './worker.controller';
import { WorkerService } from './worker.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
  ],
  controllers: [WorkerController],
  providers: [
    PrismaService,
    WorkerService,
    ExecutionProcessor,
    DockerService,
    LocalRunnerService,
    ContainerLifecycleService,
    LogStreamService,
    ArtifactCollectorService,
    JobCredentialsService,
    BrowserScreencastService,
  ],
})
export class WorkerModule {}
