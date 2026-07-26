import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { ProjectsModule } from '../projects/projects.module';
import { CancelExecutionUseCase } from './application/cancel-execution.use-case';
import { CreateExecutionUseCase } from './application/create-execution.use-case';
import { GetExecutionUseCase } from './application/get-execution.use-case';
import { ExecutionController } from './execution.controller';
import { JwtOrQueryAuthGuard } from './guards/jwt-or-query-auth.guard';
import { ExecutionBrowserBusService } from './infrastructure/bus/execution-browser-bus.service';
import { ExecutionLogBusService } from './infrastructure/bus/execution-log-bus.service';
import { ExecutionCredentialsService } from './infrastructure/credentials/execution-credentials.service';
import { ExecutionQueueService } from './infrastructure/queue/execution-queue.service';
import { ExecutionRepository } from './infrastructure/repositories/execution.repository';
import { ZipStorageService } from './infrastructure/storage/zip-storage.service';

@Module({
  imports: [ProjectsModule, IdentityModule],
  controllers: [ExecutionController],
  providers: [
    ExecutionRepository,
    ZipStorageService,
    ExecutionQueueService,
    ExecutionLogBusService,
    ExecutionBrowserBusService,
    ExecutionCredentialsService,
    CreateExecutionUseCase,
    GetExecutionUseCase,
    CancelExecutionUseCase,
    JwtOrQueryAuthGuard,
  ],
  exports: [ExecutionRepository, ZipStorageService],
})
export class ExecutionModule {}
