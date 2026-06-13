import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ReportingService } from './reporting.service';

@ApiTags('Reporting')
@Controller()
export class ReportingController {
  constructor(private readonly reportingService: ReportingService) {}

  // TODO: Dashboard, execution history, artifact URLs — Phase 2 Sprint 8
}
