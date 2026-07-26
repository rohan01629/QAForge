import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AiRequestType } from '@prisma/client';
import type {
  GenerateAutomationScriptInput,
  GeneratePlaywrightInput,
  GenerateTestCasesInput,
} from '@qaforge/shared';
import {
  generateAutomationScriptInputSchema,
  generatePlaywrightInputSchema,
  generateTestCasesInputSchema,
} from '@qaforge/shared';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import type { AuthUser } from '../../identity/jwt.strategy';
import { ProjectsService } from '../../projects/projects.service';
import { GenerateAutomationScriptUseCase } from '../application/use-cases/generate-automation-script.use-case';
import { GeneratePlaywrightUseCase } from '../application/use-cases/generate-playwright.use-case';
import { GenerateTestCasesUseCase } from '../application/use-cases/generate-test-cases.use-case';
import {
  GetAiRequestUseCase,
  ListAiHistoryUseCase,
} from '../application/use-cases/get-ai-request.use-case';
import {
  GenerateAutomationScriptDto,
  GeneratePlaywrightDto,
  GenerateTestCasesDto,
} from './dto/ai-generation.dto';

@ApiTags('AI Generation')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class AiGenerationController {
  constructor(
    private readonly generateTestCases: GenerateTestCasesUseCase,
    private readonly generatePlaywright: GeneratePlaywrightUseCase,
    private readonly generateAutomationScript: GenerateAutomationScriptUseCase,
    private readonly getAiRequest: GetAiRequestUseCase,
    private readonly listAiHistory: ListAiHistoryUseCase,
    private readonly projectsService: ProjectsService,
  ) {}

  @Post('projects/:projectId/ai/test-cases')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Generate test cases from user story' })
  async createTestCases(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: GenerateTestCasesDto,
  ) {
    const input = generateTestCasesInputSchema.parse(dto) as GenerateTestCasesInput;
    const result = await this.generateTestCases.initiate(
      projectId,
      user.id,
      input,
    );
    this.generateTestCases.processInBackground(result.aiRequestId, input);
    return result;
  }

  @Post('projects/:projectId/ai/generate-script')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Generate automation script from test cases (Playwright or Selenium)',
  })
  async createAutomationScript(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: GenerateAutomationScriptDto,
  ) {
    const input = generateAutomationScriptInputSchema.parse(
      dto,
    ) as GenerateAutomationScriptInput;
    const result = await this.generateAutomationScript.initiate(
      projectId,
      user.id,
      input,
    );
    this.generateAutomationScript.processInBackground(result.aiRequestId, input);
    return result;
  }

  @Post('projects/:projectId/ai/playwright')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Generate Playwright scripts from test cases' })
  async createPlaywright(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: GeneratePlaywrightDto,
  ) {
    const input = generatePlaywrightInputSchema.parse(dto) as GeneratePlaywrightInput;
    const result = await this.generatePlaywright.initiate(
      projectId,
      user.id,
      input,
    );
    this.generatePlaywright.processInBackground(result.aiRequestId, input);
    return result;
  }

  @Get('ai/requests/:id')
  @ApiOperation({ summary: 'Get AI request status and results' })
  getRequest(@Param('id') id: string) {
    return this.getAiRequest.execute(id);
  }

  @Get('projects/:projectId/ai/history')
  @ApiOperation({ summary: 'List AI generation history for a project' })
  async getHistory(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Query('type') type?: AiRequestType,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    await this.projectsService.assertUserAccess(projectId, user.id);
    return this.listAiHistory.execute(
      projectId,
      type,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }
}
