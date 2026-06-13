import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as http from 'http';
import * as https from 'https';
import {
  AiGenerateOptions,
  AiGenerateResult,
  IAiProvider,
} from '../../domain/ports/ai-provider.port';

@Injectable()
export class OllamaProvider implements IAiProvider {
  private readonly logger = new Logger(OllamaProvider.name);
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: ConfigService) {
    this.baseUrl =
      this.config.get<string>('ollama.baseUrl') ?? 'http://localhost:11434';
    this.timeoutMs = this.config.get<number>('ollama.timeoutMs') ?? 900_000;
  }

  async isHealthy(): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async generate(options: AiGenerateOptions): Promise<AiGenerateResult> {
    const start = Date.now();
    const body: Record<string, unknown> = {
      model: options.model,
      prompt: options.prompt,
      system: options.system,
      stream: false,
      options: {
        num_predict: options.maxTokens ?? 16384,
      },
    };
    if (options.jsonMode !== false) {
      body.format = 'json';
    }

    const data = await this.postJson<{
      response: string;
      eval_count?: number;
    }>(`${this.baseUrl}/api/generate`, body);

    this.logger.log(
      `Ollama ${options.model} completed in ${Date.now() - start}ms`,
    );

    return {
      response: data.response,
      evalCount: data.eval_count,
      totalDurationMs: Date.now() - start,
    };
  }

  private postJson<T>(url: string, body: object): Promise<T> {
    return new Promise((resolve, reject) => {
      const parsed = new URL(url);
      const payload = JSON.stringify(body);
      const transport = parsed.protocol === 'https:' ? https : http;

      const req = transport.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: `${parsed.pathname}${parsed.search}`,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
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
                new Error(`Ollama error ${res.statusCode ?? 'unknown'}: ${text}`),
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
        reject(
          new Error(`Ollama request timed out after ${this.timeoutMs}ms`),
        );
      });
      req.write(payload);
      req.end();
    });
  }
}
