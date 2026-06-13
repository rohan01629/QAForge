import { Injectable } from '@nestjs/common';
import { ExecutionJobStatus } from '@qaforge/shared';

@Injectable()
export class ContainerLifecycleService {
  // TODO: Container state machine — Phase 2 Sprint 7
  //
  // State transitions:
  // ASSIGNED → PREPARING → INSTALLING → RUNNING → COLLECTING → COMPLETED

  readonly states = Object.values(ExecutionJobStatus);
}
