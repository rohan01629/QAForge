import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ExecutionService } from './execution.service';

@ApiTags('Execution')
@Controller('executions')
export class ExecutionController {
  constructor(private readonly executionService: ExecutionService) {}

  // TODO: POST /projects/:id/executions, GET /executions/:id, SSE logs — Phase 2
}
