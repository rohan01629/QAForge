export interface AiGenerateOptions {
  model: string;
  system: string;
  prompt: string;
  /** Max tokens for model output (test case JSON). */
  maxTokens?: number;
  /** When false, skip provider-side JSON validation (better for embedded code). */
  jsonMode?: boolean;
}

export interface AiGenerateResult {
  response: string;
  evalCount?: number;
  totalDurationMs?: number;
}

export interface IAiProvider {
  generate(options: AiGenerateOptions): Promise<AiGenerateResult>;
  isHealthy(): Promise<boolean>;
}

export const AI_PROVIDER = Symbol('AI_PROVIDER');
