import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { AI_PROVIDER } from './domain/ports/ai-provider.port';
import { GenerateAutomationScriptUseCase } from './application/use-cases/generate-automation-script.use-case';
import { GeneratePlaywrightUseCase } from './application/use-cases/generate-playwright.use-case';
import { GenerateTestCasesUseCase } from './application/use-cases/generate-test-cases.use-case';
import {
  GetAiRequestUseCase,
  ListAiHistoryUseCase,
} from './application/use-cases/get-ai-request.use-case';
import { AiProviderResolver } from './infrastructure/ai-provider.resolver';
import { GeminiProvider } from './infrastructure/gemini/gemini.provider';
import { OllamaProvider } from './infrastructure/ollama/ollama.provider';
import { OpenAiCompatibleProvider } from './infrastructure/openai-compatible/openai-compatible.provider';
import { AiRequestRepository } from './infrastructure/repositories/ai-request.repository';
import { ModelRouterService } from './infrastructure/services/model-router.service';
import { PromptBuilderService } from './infrastructure/services/prompt-builder.service';
import { ResponseParserService } from './infrastructure/services/response-parser.service';
import { AiGenerationController } from './presentation/ai-generation.controller';

@Module({
  imports: [ProjectsModule],
  controllers: [AiGenerationController],
  providers: [
    AiRequestRepository,
    OllamaProvider,
    OpenAiCompatibleProvider,
    GeminiProvider,
    AiProviderResolver,
    { provide: AI_PROVIDER, useExisting: AiProviderResolver },
    ModelRouterService,
    PromptBuilderService,
    ResponseParserService,
    GenerateTestCasesUseCase,
    GeneratePlaywrightUseCase,
    GenerateAutomationScriptUseCase,
    GetAiRequestUseCase,
    ListAiHistoryUseCase,
  ],
  exports: [AiRequestRepository, AiProviderResolver],
})
export class AiGenerationModule {}
