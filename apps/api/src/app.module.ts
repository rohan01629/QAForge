import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import configuration from './config/configuration';
import { IdentityModule } from './modules/identity/identity.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { AiGenerationModule } from './modules/ai-generation/ai-generation.module';
import { TestDesignModule } from './modules/test-design/test-design.module';
import { ExecutionModule } from './modules/execution/execution.module';
import { AiExplorationModule } from './modules/ai-exploration/ai-exploration.module';
import { ReportingModule } from './modules/reporting/reporting.module';
import { StorageModule } from './modules/storage/storage.module';
import { PrismaModule } from './config/prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
      load: configuration,
    }),
    PrismaModule,
    IdentityModule,
    ProjectsModule,
    AiGenerationModule,
    TestDesignModule,
    ExecutionModule,
    AiExplorationModule,
    ReportingModule,
    StorageModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
