import { sleep } from '@qaforge/shared';
import type {
  AiGenerateOptions,
  AiGenerateResult,
  IAiProvider,
} from '../../domain/ports/ai-provider.port';

const MAX_RATE_LIMIT_RETRIES = 6;

/** Parse "Please try again in 4.575s" from Groq 429 responses. */
export function parseGroqRetryMs(message: string): number {
  const match = message.match(/try again in (\d+(?:\.\d+)?)\s*s/i);
  if (match) {
    return Math.ceil(parseFloat(match[1]) * 1000) + 2000;
  }
  if (message.includes('429') || message.includes('rate_limit')) {
    return 15_000;
  }
  if (message.includes('413')) {
    return 12_000;
  }
  return 10_000;
}

export function isGroqRateLimitError(message: string): boolean {
  return (
    message.includes('429') ||
    message.includes('rate_limit') ||
    message.includes('413') ||
    message.includes('Rate limit')
  );
}

export async function generateWithGroqRetry(
  provider: IAiProvider,
  options: AiGenerateOptions,
  log?: (msg: string) => void,
): Promise<AiGenerateResult> {
  let current = { ...options };

  for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt++) {
    try {
      return await provider.generate(current);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!isGroqRateLimitError(message) || attempt === MAX_RATE_LIMIT_RETRIES) {
        throw error;
      }

      const waitMs = parseGroqRetryMs(message);
      log?.(
        `Groq rate limit hit (attempt ${attempt + 1}/${MAX_RATE_LIMIT_RETRIES + 1}) — waiting ${Math.round(waitMs / 1000)}s`,
      );
      await sleep(waitMs);

      if (current.maxTokens) {
        current = {
          ...current,
          maxTokens: Math.max(2048, Math.floor(current.maxTokens * 0.85)),
        };
      }
    }
  }

  throw new Error('Groq rate limit retries exhausted');
}
