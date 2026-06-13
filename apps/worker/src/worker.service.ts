import { Injectable } from '@nestjs/common';
import type { HealthCheckResponse } from '@qaforge/shared';

@Injectable()
export class WorkerService {
  getHealth(): HealthCheckResponse {
    return {
      status: 'ok',
      service: 'qaforge-worker',
      timestamp: new Date().toISOString(),
    };
  }

  getReady(): HealthCheckResponse {
    // TODO: Check Docker daemon, Redis, DB connectivity — Phase 2
    return {
      status: 'ok',
      service: 'qaforge-worker',
      timestamp: new Date().toISOString(),
    };
  }
}
