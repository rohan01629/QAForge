import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  MessageEvent,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
  Sse,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  ExecutionJobStatus,
  listFrameworks,
  type ExecutionFrameworkOptionDto,
} from '@qaforge/shared';
import { createReadStream, existsSync } from 'fs';
import type { Response } from 'express';
import { Observable, finalize, map, merge, of } from 'rxjs';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthUser } from '../identity/jwt.strategy';
import { CancelExecutionUseCase } from './application/cancel-execution.use-case';
import { CreateExecutionUseCase } from './application/create-execution.use-case';
import { GetExecutionUseCase } from './application/get-execution.use-case';
import { ExecutionBrowserBusService } from './infrastructure/bus/execution-browser-bus.service';
import { ExecutionLogBusService } from './infrastructure/bus/execution-log-bus.service';
import { ExecutionRepository } from './infrastructure/repositories/execution.repository';
import { JwtOrQueryAuthGuard } from './guards/jwt-or-query-auth.guard';
import { memoryStorage } from 'multer';

@ApiTags('Execution')
@ApiBearerAuth()
@Controller()
export class ExecutionController {
  constructor(
    private readonly createExecution: CreateExecutionUseCase,
    private readonly getExecution: GetExecutionUseCase,
    private readonly cancelExecution: CancelExecutionUseCase,
    private readonly logBus: ExecutionLogBusService,
    private readonly browserBus: ExecutionBrowserBusService,
    private readonly repository: ExecutionRepository,
  ) {}

  @Get('execution/frameworks')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List supported execution frameworks' })
  listFrameworks(): ExecutionFrameworkOptionDto[] {
    return listFrameworks().map((f) => ({
      id: f.id,
      label: f.label,
      family: f.family,
      language: f.language,
      browsers: f.browsers,
      defaultBrowser: f.defaultBrowser,
    }));
  }

  @Post('projects/:projectId/executions')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary:
      'Enqueue execution from ZIP upload OR sourceUrl (GitHub/ZIP URL / sample:playwright / sample:explore)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'framework'],
      properties: {
        file: { type: 'string', format: 'binary' },
        sourceUrl: {
          type: 'string',
          description:
            'ZIP URL, GitHub repo URL, sample:playwright, or sample:explore (alternative to file)',
        },
        mode: {
          type: 'string',
          enum: ['scripted', 'explore'],
          description: 'scripted (default) or AI explore',
        },
        exploreConfig: {
          type: 'string',
          description: 'JSON string of explore budgets (maxSteps, seedGoals, …)',
        },
        name: { type: 'string' },
        framework: { type: 'string' },
        environment: { type: 'string' },
        baseUrl: {
          type: 'string',
          description: 'Application under test URL (e.g. https://liveplus-qa.linqx.io)',
        },
        browser: { type: 'string' },
        headless: { type: 'boolean' },
        extraArgs: { type: 'string' },
        timeoutSeconds: { type: 'number' },
        authUsername: {
          type: 'string',
          description:
            'Optional per-run login username (not stored in DB; Redis TTL only)',
        },
        authPassword: {
          type: 'string',
          format: 'password',
          description:
            'Optional per-run login password (never returned in APIs or logs)',
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 100 * 1024 * 1024 },
    }),
  )
  create(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.createExecution.execute(projectId, user.id, file, body);
  }

  @Get('projects/:projectId/executions')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List execution history for a project' })
  list(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: ExecutionJobStatus,
  ) {
    return this.getExecution.list(
      projectId,
      user.id,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      status,
    );
  }

  @Get('executions/:jobId')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get execution job details' })
  getOne(@CurrentUser() user: AuthUser, @Param('jobId') jobId: string) {
    return this.getExecution.byId(jobId, user.id);
  }

  @Get('executions/:jobId/logs')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get historical execution logs' })
  getLogs(
    @CurrentUser() user: AuthUser,
    @Param('jobId') jobId: string,
    @Query('fromSequence') fromSequence?: string,
    @Query('limit') limit?: string,
  ) {
    return this.getExecution.logs(
      jobId,
      user.id,
      fromSequence ? parseInt(fromSequence, 10) : 0,
      limit ? parseInt(limit, 10) : 500,
    );
  }

  @Sse('executions/:jobId/logs/stream')
  @UseGuards(JwtOrQueryAuthGuard)
  @ApiOperation({ summary: 'SSE live log stream' })
  @Header('Cache-Control', 'no-cache')
  async streamLogs(
    @CurrentUser() user: AuthUser,
    @Param('jobId') jobId: string,
  ): Promise<Observable<MessageEvent>> {
    const job = await this.repository.assertExists(jobId);
    await this.getExecution.byId(jobId, user.id);

    const history = await this.repository.listLogs(jobId, 0, 500);
    const historyEvents = history.map(
      (l) =>
        ({
          type: 'log',
          data: {
            sequence: l.sequence,
            level: l.level,
            source: l.source,
            message: l.message,
            timestamp: l.timestamp.toISOString(),
          },
        }) satisfies MessageEvent,
    );

    const subject = this.logBus.subscribe(jobId);
    const live$ = subject.pipe(
      map(
        (msg) =>
          ({
            type: msg.type,
            data: msg.payload,
          }) satisfies MessageEvent,
      ),
    );

    const terminal = [
      ExecutionJobStatus.PASSED,
      ExecutionJobStatus.COMPLETED,
      ExecutionJobStatus.FAILED,
      ExecutionJobStatus.CANCELLED,
      ExecutionJobStatus.TIMEOUT,
    ];

    if (terminal.includes(job.status as ExecutionJobStatus)) {
      return merge(
        of(...historyEvents),
        of({
          type: 'complete',
          data: { status: job.status },
        } satisfies MessageEvent),
      );
    }

    return merge(of(...historyEvents), live$).pipe(
      finalize(() => this.logBus.unsubscribe(jobId)),
    );
  }

  @Sse('executions/:jobId/browser/stream')
  @UseGuards(JwtOrQueryAuthGuard)
  @ApiOperation({
    summary:
      'SSE live browser screencast (JPEG frames) — trump-card live view',
  })
  @Header('Cache-Control', 'no-cache')
  async streamBrowser(
    @CurrentUser() user: AuthUser,
    @Param('jobId') jobId: string,
  ): Promise<Observable<MessageEvent>> {
    await this.getExecution.byId(jobId, user.id);
    const subject = this.browserBus.subscribe(jobId);
    return subject.pipe(
      map(
        (frame) =>
          ({
            type: frame.type,
            data: frame,
          }) satisfies MessageEvent,
      ),
      finalize(() => this.browserBus.unsubscribe(jobId)),
    );
  }

  @Post('executions/:jobId/cancel')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a queued or running execution' })
  cancel(@CurrentUser() user: AuthUser, @Param('jobId') jobId: string) {
    return this.cancelExecution.execute(jobId, user.id);
  }

  @Get('executions/:jobId/artifacts/:artifactId/download')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Download an execution artifact' })
  async downloadArtifact(
    @CurrentUser() user: AuthUser,
    @Param('jobId') jobId: string,
    @Param('artifactId') artifactId: string,
    @Res() res: Response,
  ) {
    const detail = await this.getExecution.byId(jobId, user.id);
    const artifact = detail.artifacts.find((a) => a.id === artifactId);
    if (!artifact || !existsSync(artifact.path)) {
      throw new NotFoundException('Artifact not found');
    }
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${artifact.fileName ?? 'artifact'}"`,
    );
    createReadStream(artifact.path).pipe(res);
  }

  @Get('executions/:jobId/report/html')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Download HTML report if available' })
  async downloadHtmlReport(
    @CurrentUser() user: AuthUser,
    @Param('jobId') jobId: string,
    @Res() res: Response,
  ) {
    const detail = await this.getExecution.byId(jobId, user.id);
    const path = detail.report?.htmlReportPath;
    if (!path || !existsSync(path)) {
      throw new NotFoundException('HTML report not available');
    }
    res.setHeader('Content-Type', 'text/html');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="report-${jobId}.html"`,
    );
    createReadStream(path).pipe(res);
  }
}
