import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as http from 'http';
import * as https from 'https';
import {
  AiGenerateOptions,
  AiGenerateResult,
  IAiProvider,
} from '../../domain/ports/ai-provider.port';

/** Google Gemini API — free tier via AI Studio (aistudio.google.com/apikey). */
@Injectable()
export class GeminiProvider implements IAiProvider {
  private readonly logger = new Logger(GeminiProvider.name);
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('ai.gemini.apiKey') ?? '';
    this.baseUrl =
      this.config.get<string>('ai.gemini.baseUrl') ??
      'https://generativelanguage.googleapis.com/v1beta';
    this.timeoutMs = this.config.get<number>('ai.gemini.timeoutMs') ?? 120_000;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async isHealthy(): Promise<boolean> {
    if (!this.isConfigured()) return false;
    try {
      const res = await this.request<{ models?: unknown[] }>(
        'GET',
        `${this.baseUrl}/models?key=${encodeURIComponent(this.apiKey)}`,
      );
      return Array.isArray(res.models);
    } catch {
      return false;
    }
  }

  async generate(options: AiGenerateOptions): Promise<AiGenerateResult> {
    if (!this.isConfigured()) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    const start = Date.now();
    const url =
      `${this.baseUrl}/models/${encodeURIComponent(options.model)}` +
      `:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const generationConfig: Record<string, unknown> = {
      temperature: 0.2,
      maxOutputTokens: options.maxTokens ?? 16384,
    };
    if (options.jsonMode !== false) {
      generationConfig.responseMimeType = 'application/json';
    }

    const data = await this.request<{
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      usageMetadata?: { candidatesTokenCount?: number };
    }>('POST', url, {
      systemInstruction: { parts: [{ text: options.system }] },
      contents: [{ role: 'user', parts: [{ text: options.prompt }] }],
      generationConfig,
    });

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Gemini returned an empty response');
    }

    this.logger.log(
      `Gemini ${options.model} completed in ${Date.now() - start}ms`,
    );

    return {
      response: text,
      evalCount: data.usageMetadata?.candidatesTokenCount,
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
          headers: payload
            ? {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
              }
            : {},
          timeout: this.timeoutMs,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            if (!res.statusCode || res.statusCode >= 400) {
              reject(
                new Error(
                  `Gemini error ${res.statusCode ?? 'unknown'}: ${text}`,
                ),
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
        reject(new Error(`Gemini request timed out after ${this.timeoutMs}ms`));
      });
      if (payload) req.write(payload);
      req.end();
    });
  }
}
