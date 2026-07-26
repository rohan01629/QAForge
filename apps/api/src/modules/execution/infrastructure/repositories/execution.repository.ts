import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ArtifactType,
  ExecutionJobStatus,
  type ExecutionArtifactDto,
  type ExecutionJobDetailDto,
  type ExecutionJobSummaryDto,
  type ExecutionLogDto,
  type ExecutionReportDto,
  type PaginatedResponse,
} from '@qaforge/shared';
import { Prisma, type ExecutionJob } from '@prisma/client';
import { PrismaService } from '../../../../config/prisma/prisma.service';

@Injectable()
export class ExecutionRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: {
    projectId: string;
    userId: string;
    name: string;
    framework: string;
    projectZipPath: string;
    browser: string;
    environment: string;
    baseUrl?: string;
    headless: boolean;
    extraArgs?: string;
    timeoutSeconds: number;
  }) {
    return this.prisma.executionJob.create({
      data: {
        projectId: data.projectId,
        userId: data.userId,
        name: data.name,
        framework: data.framework,
        projectZipPath: data.projectZipPath,
        browser: data.browser,
        environment: data.environment,
        baseUrl: data.baseUrl || null,
        headless: data.headless,
        extraArgs: data.extraArgs,
        timeoutSeconds: data.timeoutSeconds,
        status: ExecutionJobStatus.PENDING,
        playwrightArgs: data.extraArgs,
      },
    });
  }

  setZipPath(id: string, projectZipPath: string) {
    return this.prisma.executionJob.update({
      where: { id },
      data: { projectZipPath },
    });
  }

  updateStatus(
    id: string,
    status: ExecutionJobStatus,
    extra?: Partial<{
      queueJobId: string;
      errorMessage: string;
      startedAt: Date;
      completedAt: Date;
      durationMs: number;
      workerId: string;
      containerId: string;
    }>,
  ) {
    return this.prisma.executionJob.update({
      where: { id },
      data: { status, ...extra },
    });
  }

  findById(id: string) {
    return this.prisma.executionJob.findUnique({
      where: { id },
      include: {
        report: true,
        artifacts: { orderBy: { createdAt: 'asc' } },
        logs: { orderBy: { sequence: 'desc' }, take: 50 },
        project: { select: { id: true, name: true } },
      },
    });
  }

  async listByProject(
    projectId: string,
    page: number,
    limit: number,
    status?: ExecutionJobStatus,
  ): Promise<PaginatedResponse<ExecutionJobSummaryDto>> {
    const where: Prisma.ExecutionJobWhereInput = {
      projectId,
      ...(status ? { status } : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.executionJob.count({ where }),
      this.prisma.executionJob.findMany({
        where,
        include: { report: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: rows.map((r) => this.toSummary(r)),
      meta: { page, limit, total },
    };
  }

  async listLogs(jobId: string, fromSequence = 0, limit = 500) {
    return this.prisma.executionLog.findMany({
      where: { jobId, sequence: { gte: fromSequence } },
      orderBy: { sequence: 'asc' },
      take: limit,
    });
  }

  toSummary(
    job: ExecutionJob & {
      report?: {
        passed: number;
        failed: number;
        skipped: number;
      } | null;
    },
  ): ExecutionJobSummaryDto {
    return {
      id: job.id,
      projectId: job.projectId,
      name: job.name,
      framework: job.framework,
      status: job.status as ExecutionJobStatus,
      browser: job.browser,
      environment: job.environment,
      headless: job.headless,
      startedAt: job.startedAt?.toISOString() ?? null,
      completedAt: job.completedAt?.toISOString() ?? null,
      durationMs: job.durationMs,
      createdAt: job.createdAt.toISOString(),
      passed: job.report?.passed ?? null,
      failed: job.report?.failed ?? null,
      skipped: job.report?.skipped ?? null,
    };
  }

  toDetail(
    job: NonNullable<Awaited<ReturnType<ExecutionRepository['findById']>>>,
  ): ExecutionJobDetailDto {
    const artifacts: ExecutionArtifactDto[] = (job.artifacts ?? []).map((a) => ({
      id: a.id,
      artifactType: a.artifactType as ArtifactType,
      path: a.path,
      fileName: a.fileName,
      sizeBytes: a.sizeBytes,
      downloadUrl: `/v1/executions/${job.id}/artifacts/${a.id}/download`,
    }));

    const report: ExecutionReportDto | null = job.report
      ? {
          id: job.report.id,
          totalTests: job.report.totalTests,
          passed: job.report.passed,
          failed: job.report.failed,
          skipped: job.report.skipped,
          flaky: job.report.flaky,
          durationMs: job.report.durationMs,
          htmlReportPath: job.report.htmlReportPath,
          jsonReportPath: job.report.jsonReportPath,
          tracePath: job.report.tracePath,
          videoPath: job.report.videoPath,
          screenshotFolder: job.report.screenshotFolder,
          summary: (job.report.summary as Record<string, unknown> | null) ?? null,
        }
      : null;

    const recentLogs: ExecutionLogDto[] = [...(job.logs ?? [])]
      .reverse()
      .map((l) => ({
        id: l.id,
        sequence: l.sequence,
        level: l.level,
        source: l.source,
        message: l.message,
        timestamp: l.timestamp.toISOString(),
      }));

    return {
      ...this.toSummary(job),
      workerId: job.workerId,
      containerId: job.containerId,
      errorMessage: job.errorMessage,
      timeoutSeconds: job.timeoutSeconds,
      extraArgs: job.extraArgs ?? job.playwrightArgs,
      streamUrl: `/v1/executions/${job.id}/logs/stream`,
      report,
      artifacts,
      recentLogs,
    };
  }

  async assertExists(id: string) {
    const job = await this.findById(id);
    if (!job) throw new NotFoundException(`Execution ${id} not found`);
    return job;
  }
}
