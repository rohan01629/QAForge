import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import {
  ExecutionJobStatus,
  createExecutionInputSchema,
  type CreateExecutionResponseDto,
} from '@qaforge/shared';
import { ProjectsService } from '../../projects/projects.service';
import { ExecutionCredentialsService } from '../infrastructure/credentials/execution-credentials.service';
import { ExecutionQueueService } from '../infrastructure/queue/execution-queue.service';
import { ExecutionRepository } from '../infrastructure/repositories/execution.repository';
import { ZipStorageService } from '../infrastructure/storage/zip-storage.service';

@Injectable()
export class CreateExecutionUseCase {
  private readonly logger = new Logger(CreateExecutionUseCase.name);

  constructor(
    private readonly projects: ProjectsService,
    private readonly repository: ExecutionRepository,
    private readonly zipStorage: ZipStorageService,
    private readonly queue: ExecutionQueueService,
    private readonly credentials: ExecutionCredentialsService,
  ) {}

  async execute(
    projectId: string,
    userId: string,
    file: Express.Multer.File | undefined,
    rawBody: Record<string, unknown>,
  ): Promise<CreateExecutionResponseDto> {
    const modeRaw =
      typeof rawBody.mode === 'string' ? rawBody.mode.trim() : 'scripted';
    let sourceUrl =
      typeof rawBody.sourceUrl === 'string' ? rawBody.sourceUrl.trim() : '';

    // AI Explore defaults to built-in explore runner when no ZIP/URL provided
    if (modeRaw === 'explore' && !file && !sourceUrl) {
      sourceUrl = 'sample:explore';
    }
    if (modeRaw === 'explore' && !file && sourceUrl === 'sample:playwright') {
      sourceUrl = 'sample:explore';
    }

    if (!file && !sourceUrl) {
      throw new BadRequestException(
        'Provide a ZIP file upload or a sourceUrl (GitHub/ZIP URL, sample:playwright, or sample:explore)',
      );
    }

    await this.projects.assertUserAccess(projectId, userId);

    let exploreConfig: Record<string, unknown> | undefined;
    if (typeof rawBody.exploreConfig === 'string' && rawBody.exploreConfig) {
      try {
        exploreConfig = JSON.parse(rawBody.exploreConfig) as Record<
          string,
          unknown
        >;
      } catch {
        throw new BadRequestException('exploreConfig must be valid JSON');
      }
    } else if (
      rawBody.exploreConfig &&
      typeof rawBody.exploreConfig === 'object'
    ) {
      exploreConfig = rawBody.exploreConfig as Record<string, unknown>;
    }

    const parsed = createExecutionInputSchema.safeParse({
      name: rawBody.name,
      framework: rawBody.framework,
      environment: rawBody.environment ?? 'local',
      baseUrl: rawBody.baseUrl || undefined,
      browser: rawBody.browser ?? 'chromium',
      headless:
        rawBody.headless === undefined
          ? true
          : rawBody.headless === true ||
            rawBody.headless === 'true' ||
            rawBody.headless === '1',
      extraArgs: rawBody.extraArgs || rawBody.playwrightArgs || undefined,
      timeoutSeconds: rawBody.timeoutSeconds ?? 3600,
      sourceUrl: sourceUrl || undefined,
      mode: modeRaw || 'scripted',
      exploreConfig,
      authUsername: rawBody.authUsername || undefined,
      authPassword: rawBody.authPassword || undefined,
    });

    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const input = parsed.data;
    const resolvedSourceUrl =
      input.mode === 'explore' && !file
        ? input.sourceUrl || 'sample:explore'
        : input.sourceUrl;
    const frameworkId = this.zipStorage.resolveFrameworkId(input.framework);

    const job = await this.repository.create({
      projectId,
      userId,
      name: input.name,
      framework: frameworkId,
      projectZipPath: 'pending',
      browser: input.browser,
      environment: input.environment,
      baseUrl: input.baseUrl || undefined,
      headless: input.headless,
      extraArgs: input.extraArgs,
      timeoutSeconds: input.timeoutSeconds,
    });

    try {
      const zipPath = file
        ? await this.zipStorage.saveUpload(job.id, file)
        : await this.zipStorage.saveFromUrl(job.id, resolvedSourceUrl!);

      this.zipStorage.validateZip(zipPath, frameworkId);
      await this.repository.setZipPath(job.id, zipPath);

      if (input.authUsername && input.authPassword) {
        await this.credentials.store(
          job.id,
          {
            username: input.authUsername,
            password: input.authPassword,
          },
          input.timeoutSeconds,
        );
      }

      if (input.mode === 'explore') {
        await this.credentials.storeExploreConfig(
          job.id,
          {
            maxSteps: input.exploreConfig?.maxSteps,
            maxDepth: input.exploreConfig?.maxDepth,
            seedGoals: input.exploreConfig?.seedGoals,
            allowCheckout: input.exploreConfig?.allowCheckout,
            strategy: input.exploreConfig?.strategy,
          },
          input.timeoutSeconds,
        );
      }

      const queueJobId = await this.queue.enqueue({
        jobId: job.id,
        projectId,
        framework: frameworkId,
      });

      await this.repository.updateStatus(job.id, ExecutionJobStatus.QUEUED, {
        queueJobId,
      });

      this.logger.log(`Execution ${job.id} queued for project ${projectId}`);

      return {
        jobId: job.id,
        status: ExecutionJobStatus.QUEUED,
        streamUrl: `/v1/executions/${job.id}/logs/stream`,
        statusUrl: `/v1/executions/${job.id}`,
      };
    } catch (error) {
      await this.credentials.clear(job.id);
      await this.repository.updateStatus(job.id, ExecutionJobStatus.FAILED, {
        errorMessage: error instanceof Error ? error.message : String(error),
        completedAt: new Date(),
      });
      throw error;
    }
  }
}
