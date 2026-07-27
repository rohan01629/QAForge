import { Injectable, NotFoundException } from '@nestjs/common';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { resolveStorageRoot } from '@qaforge/shared';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../config/prisma/prisma.service';
import { ProjectsService } from '../../projects/projects.service';
import { ExecutionRepository } from '../../execution/infrastructure/repositories/execution.repository';

type ExplorePrisma = {
  explorationSession?: {
    findUnique: (args: unknown) => Promise<{
      reportJson?: unknown;
      bugs?: unknown[];
    } | null>;
  };
  executionReport: {
    findUnique: (args: unknown) => Promise<{ summary?: unknown } | null>;
  };
};

@Injectable()
export class GetExploreReportUseCase {
  private readonly storageRoot: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: ExecutionRepository,
    private readonly projects: ProjectsService,
    config: ConfigService,
  ) {
    this.storageRoot = resolveStorageRoot(config.get<string>('STORAGE_PATH'));
  }

  async execute(jobId: string, userId: string) {
    const job = await this.repository.assertExists(jobId);
    await this.projects.assertUserAccess(job.projectId, userId);

    const db = this.prisma as unknown as ExplorePrisma;
    if (db.explorationSession) {
      const session = await db.explorationSession.findUnique({
        where: { jobId },
        include: { bugs: true },
      });
      if (session?.reportJson) {
        return {
          source: 'db' as const,
          report: session.reportJson,
          bugs: session.bugs ?? [],
        };
      }
    }

    const candidates = [
      join(this.storageRoot, 'artifacts', jobId, 'explore-report.json'),
      join(
        this.storageRoot,
        'workspaces',
        jobId,
        'test-results',
        'explore',
        'explore-report.json',
      ),
    ];
    for (const path of candidates) {
      if (!existsSync(path)) continue;
      const report = JSON.parse(readFileSync(path, 'utf8'));
      return { source: 'artifact' as const, report, bugs: report.bugs ?? [] };
    }

    const reportRow = await db.executionReport.findUnique({
      where: { jobId },
    });
    const summary = reportRow?.summary as Record<string, unknown> | null;
    if (summary?.mode === 'explore') {
      return { source: 'summary' as const, report: summary, bugs: [] };
    }

    throw new NotFoundException('Explore report not found for this execution');
  }
}
