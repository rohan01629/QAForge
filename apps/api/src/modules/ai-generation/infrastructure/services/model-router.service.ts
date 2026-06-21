import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiRequestType } from '@prisma/client';
import type { AiProviderName } from '../../../../config/ai.config';
import { AiProviderResolver } from '../ai-provider.resolver';

const CLOUD_MODEL_PREFIXES = ['llama-3.', 'gemini-', 'mixtral-', 'qwen-'];

@Injectable()
export class ModelRouterService {
  constructor(
    private readonly config: ConfigService,
    private readonly aiProviderResolver: AiProviderResolver,
  ) {}

  resolveModel(type: AiRequestType, requestedModel?: string): string {
    const provider = this.aiProviderResolver.getActiveProviderName();

    if (requestedModel && this.isPassthroughModel(requestedModel)) {
      return requestedModel;
    }

    if (requestedModel) {
      return this.mapLegacyAlias(requestedModel, provider);
    }

    return this.defaultForType(type, provider);
  }

  fallbackModel(type: AiRequestType): string {
    const provider = this.aiProviderResolver.getActiveProviderName();

    if (
      type === AiRequestType.PLAYWRIGHT_GENERATION ||
      type === AiRequestType.AUTOMATION_SCRIPT_GENERATION
    ) {
      return this.config.get<string>(`ai.${provider}.fallbackModel`) ??
        this.config.get<string>('ollama.fallbackModel') ??
        'deepseek-coder';
    }

    return (
      this.config.get<string>(`ai.${provider}.codeModel`) ??
      this.config.get<string>('ollama.codeModel') ??
      'qwen2.5-coder'
    );
  }

  private isPassthroughModel(model: string): boolean {
    if (CLOUD_MODEL_PREFIXES.some((p) => model.startsWith(p))) return true;
    if (model.includes(':')) return true; // ollama tags like llama3:latest
    return false;
  }

  private mapLegacyAlias(alias: string, provider: AiProviderName): string {
    const maps: Record<AiProviderName, Record<string, string>> = {
      groq: {
        llama3: this.config.get<string>('ai.groq.defaultModel') ?? 'llama-3.3-70b-versatile',
        'qwen2.5-coder':
          this.config.get<string>('ai.groq.codeModel') ?? 'llama-3.3-70b-versatile',
        'deepseek-coder':
          this.config.get<string>('ai.groq.fallbackModel') ?? 'llama-3.1-8b-instant',
      },
      gemini: {
        llama3:
          this.config.get<string>('ai.gemini.defaultModel') ?? 'gemini-2.0-flash',
        'qwen2.5-coder':
          this.config.get<string>('ai.gemini.codeModel') ?? 'gemini-2.0-flash',
        'deepseek-coder':
          this.config.get<string>('ai.gemini.fallbackModel') ??
          'gemini-2.0-flash-lite',
      },
      ollama: {
        llama3: this.config.get<string>('ollama.defaultModel') ?? 'llama3',
        'qwen2.5-coder':
          this.config.get<string>('ollama.codeModel') ?? 'qwen2.5-coder',
        'deepseek-coder':
          this.config.get<string>('ollama.fallbackModel') ?? 'deepseek-coder',
      },
    };

    return maps[provider][alias] ?? alias;
  }

  private defaultForType(type: AiRequestType, provider: AiProviderName): string {
    if (
      type === AiRequestType.PLAYWRIGHT_GENERATION ||
      type === AiRequestType.AUTOMATION_SCRIPT_GENERATION
    ) {
      return (
        this.config.get<string>(`ai.${provider}.codeModel`) ??
        this.config.get<string>('ollama.codeModel') ??
        'qwen2.5-coder'
      );
    }
    return (
      this.config.get<string>(`ai.${provider}.defaultModel`) ??
      this.config.get<string>('ollama.defaultModel') ??
      'llama3'
    );
  }
}
