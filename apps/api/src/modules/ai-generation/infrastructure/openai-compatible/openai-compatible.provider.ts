import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as http from 'http';
import * as https from 'https';
import {
  AiGenerateOptions,
  AiGenerateResult,
  IAiProvider,
} from '../../domain/ports/ai-provider.port';

/** OpenAI-compatible chat API — used for Groq (free tier, very fast). */
@Injectable()
export class OpenAiCompatibleProvider implements IAiProvider {
  private readonly logger = new Logger(OpenAiCompatibleProvider.name);
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('ai.groq.apiKey') ?? '';
    this.baseUrl =
      this.config.get<string>('ai.groq.baseUrl') ??
      'https://api.groq.com/openai/v1';
    this.timeoutMs = this.config.get<number>('ai.groq.timeoutMs') ?? 120_000;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async isHealthy(): Promise<boolean> {
    if (!this.isConfigured()) return false;
    try {
      const res = await this.request<{ data?: unknown[] }>(
        'GET',
        `${this.baseUrl}/models`,
      );
      return Array.isArray(res.data);
    } catch {
      return false;
    }
  }

  async generate(options: AiGenerateOptions): Promise<AiGenerateResult> {
    if (!this.isConfigured()) {
      throw new Error('GROQ_API_KEY is not configured');
    }

    const start = Date.now();
    const body: Record<string, unknown> = {
      model: options.model,
      messages: [
        { role: 'system', content: options.system },
        { role: 'user', content: options.prompt },
      ],
      temperature: 0.2,
      max_tokens: options.maxTokens ?? 16384,
    };
    if (options.jsonMode !== false) {
      body.response_format = { type: 'json_object' };
    }

    const data = await this.request<{
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { completion_tokens?: number };
    }>('POST', `${this.baseUrl}/chat/completions`, body);

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('Groq returned an empty response');
    }

    this.logger.log(
      `Groq ${options.model} completed in ${Date.now() - start}ms`,
    );

    return {
      response: content,
      evalCount: data.usage?.completion_tokens,
      totalDurationMs: Date.now() - start,
    };
  }

  private request<T>(
    method: 'GET' | 'POST',
    url: string,
    body?: object,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const parsed = new URL(url);
      const payload = body ? JSON.stringify(body) : undefined;
      const transport = parsed.protocol === 'https:' ? https : http;

      const req = transport.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: `${parsed.pathname}${parsed.search}`,
          method,
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            ...(payload
              ? {
                  'Content-Type': 'application/json',
                  'Content-Length': Buffer.byteLength(payload),
                }
              : {}),
          },
          timeout: this.timeoutMs,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            if (!res.statusCode || res.statusCode >= 400) {
              reject(
                new Error(`Groq error ${res.statusCode ?? 'unknown'}: ${text}`),
              );
              return;
            }
            try {
              resolve(JSON.parse(text) as T);
            } catch (error) {
              reject(error);
            }
          });
        },
      );

      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error(`Groq request timed out after ${this.timeoutMs}ms`));
      });
      if (payload) req.write(payload);
      req.end();
    });
  }
}
