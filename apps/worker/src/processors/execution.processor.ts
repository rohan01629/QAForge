import { Injectable } from '@nestjs/common';

@Injectable()
export class ExecutionProcessor {
  // TODO: BullMQ job consumer — Phase 2 Sprint 6
  //
  // Responsibilities:
  // - Consume jobs from qaforge:execution:jobs queue
  // - Orchestrate Docker container lifecycle
  // - Stream logs via LogStreamService
  // - Collect artifacts via ArtifactCollectorService
  // - Update execution_jobs status in PostgreSQL
}
