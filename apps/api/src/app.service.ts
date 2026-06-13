import { Injectable } from '@nestjs/common';
import { AiProviderResolver } from './modules/ai-generation/infrastructure/ai-provider.resolver';
import type { HealthCheckResponse } from '@qaforge/shared';

@Injectable()
export class AppService {
  constructor(private readonly aiProvider: AiProviderResolver) {}

  getHealth(): HealthCheckResponse {
    return {
      status: 'ok',
      service: 'qaforge-api',
      timestamp: new Date().toISOString(),
    };
  }

  async getReady(): Promise<HealthCheckResponse> {
    const aiOk = await this.aiProvider.isHealthy();
    const provider = this.aiProvider.getActiveProviderName();
    return {
      status: aiOk ? 'ok' : 'degraded',
      service: 'qaforge-api',
      timestamp: new Date().toISOString(),
      provider,
    };
  }
}
