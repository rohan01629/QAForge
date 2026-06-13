import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AiRequestType } from '@prisma/client';
import type { GeneratePlaywrightInput, GenerateTestCasesInput } from '@qaforge/shared';
import {
  generatePlaywrightInputSchema,
  generateTestCasesInputSchema,
} from '@qaforge/shared';
import { GeneratePlaywrightUseCase } from '../application/use-cases/generate-playwright.use-case';
import { GenerateTestCasesUseCase } from '../application/use-cases/generate-test-cases.use-case';
import {
  GetAiRequestUseCase,
  ListAiHistoryUseCase,
} from '../application/use-cases/get-ai-request.use-case';
import {
  GeneratePlaywrightDto,
  GenerateTestCasesDto,
} from './dto/ai-generation.dto';

@ApiTags('AI Generation')
@Controller()
export class AiGenerationController {
  constructor(
    private readonly generateTestCases: GenerateTestCasesUseCase,
    private readonly generatePlaywright: GeneratePlaywrightUseCase,
    private readonly getAiRequest: GetAiRequestUseCase,
    private readonly listAiHistory: ListAiHistoryUseCase,
  ) {}

  @Post('projects/:projectId/ai/test-cases')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Generate test cases from user story' })
  async createTestCases(
    @Param('projectId') projectId: string,
    @Body() dto: GenerateTestCasesDto,
  ) {
    const input = generateTestCasesInputSchema.parse(dto) as GenerateTestCasesInput;
    const result = await this.generateTestCases.initiate(projectId, input);
    this.generateTestCases.processInBackground(result.aiRequestId, input);
    return result;
  }

  @Post('projects/:projectId/ai/playwright')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Generate Playwright scripts from test cases' })
  async createPlaywright(
    @Param('projectId') projectId: string,
    @Body() dto: GeneratePlaywrightDto,
  ) {
    const input = generatePlaywrightInputSchema.parse(dto) as GeneratePlaywrightInput;
    const result = await this.generatePlaywright.initiate(projectId, input);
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
  getHistory(
    @Param('projectId') projectId: string,
    @Query('type') type?: AiRequestType,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.listAiHistory.execute(
      projectId,
      type,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }
}
