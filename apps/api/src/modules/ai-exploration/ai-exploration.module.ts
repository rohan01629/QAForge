import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { ExecutionModule } from '../execution/execution.module';
import { GetExploreReportUseCase } from './application/get-explore-report.use-case';
import { PersistExploreSessionUseCase } from './application/persist-explore-session.use-case';
import { AiExplorationController } from './ai-exploration.controller';

@Module({
  imports: [ProjectsModule, ExecutionModule],
  controllers: [AiExplorationController],
  providers: [GetExploreReportUseCase, PersistExploreSessionUseCase],
  exports: [PersistExploreSessionUseCase, GetExploreReportUseCase],
})
export class AiExplorationModule {}
