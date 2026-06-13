import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AiProviderName } from '../../../config/ai.config';
import {
  AiGenerateOptions,
  AiGenerateResult,
  IAiProvider,
} from '../domain/ports/ai-provider.port';
import { GeminiProvider } from './gemini/gemini.provider';
import { OllamaProvider } from './ollama/ollama.provider';
import { OpenAiCompatibleProvider } from './openai-compatible/openai-compatible.provider';

@Injectable()
export class AiProviderResolver implements IAiProvider {
  private readonly logger = new Logger(AiProviderResolver.name);

  constructor(
    private readonly config: ConfigService,
    private readonly groq: OpenAiCompatibleProvider,
    private readonly gemini: GeminiProvider,
    private readonly ollama: OllamaProvider,
  ) {}

  getActiveProviderName(): AiProviderName {
    const configured = this.config.get<'auto' | AiProviderName>('ai.provider');
    if (configured && configured !== 'auto') {
      return configured;
    }
    if (this.groq.isConfigured()) return 'groq';
    if (this.gemini.isConfigured()) return 'gemini';
    return 'ollama';
  }

  private providerForModel(model: string): IAiProvider {
    if (model.startsWith('gemini-') && this.gemini.isConfigured()) {
      return this.gemini;
    }
    if (
      (model.startsWith('llama-3.') || model.startsWith('mixtral-')) &&
      this.groq.isConfigured()
    ) {
      return this.groq;
    }
    return this.delegateByConfig();
  }

  private delegateByConfig(): IAiProvider {
    const name = this.getActiveProviderName();
    this.logger.debug(`Using AI provider: ${name}`);
    switch (name) {
      case 'groq':
        return this.groq;
      case 'gemini':
        return this.gemini;
      default:
        return this.ollama;
    }
  }

  async isHealthy(): Promise<boolean> {
    const checks = await Promise.all([
      this.groq.isConfigured() ? this.groq.isHealthy() : false,
      this.gemini.isConfigured() ? this.gemini.isHealthy() : false,
      this.ollama.isHealthy(),
    ]);
    return checks.some(Boolean);
  }

  async generate(options: AiGenerateOptions): Promise<AiGenerateResult> {
    return this.providerForModel(options.model).generate(options);
  }
}
