import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../identity/jwt.strategy';
import { GetExploreReportUseCase } from './application/get-explore-report.use-case';

@ApiTags('AI Exploration')
@ApiBearerAuth()
@Controller()
export class AiExplorationController {
  constructor(private readonly getExploreReport: GetExploreReportUseCase) {}

  @Get('executions/:id/explore-report')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get AI explore report for an execution (Phase 2)' })
  getReport(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.getExploreReport.execute(id, user.id);
  }
}
