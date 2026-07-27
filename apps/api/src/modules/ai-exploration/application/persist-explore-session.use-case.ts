import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../config/prisma/prisma.service';

/** Persist explore-report into optional ExplorationSession tables (Phase 2). */
@Injectable()
export class PersistExploreSessionUseCase {
  private readonly logger = new Logger(PersistExploreSessionUseCase.name);

  constructor(private readonly prisma: PrismaService) {}

  async execute(
    jobId: string,
    report: {
      baseUrl: string;
      siteProfile?: { category?: string };
      stopReason?: string;
      goals?: string[];
      bugs?: Array<{
        title: string;
        severity: string;
        module?: string;
        steps?: string[];
        expected?: string;
        actual?: string;
        screenshotPaths?: string[];
      }>;
      coverage?: { actionsPerformed?: number };
    },
  ) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const prismaAny = this.prisma as any;
    if (!prismaAny.explorationSession) {
      this.logger.warn(
        'explorationSession model missing — run prisma generate / migrate',
      );
      return null;
    }

    const bugCount = report.bugs?.length ?? 0;
    const session = await prismaAny.explorationSession.upsert({
      where: { jobId },
      create: {
        jobId,
        baseUrl: report.baseUrl,
        category: report.siteProfile?.category,
        stopReason: report.stopReason,
        goals: report.goals ?? [],
        reportJson: report,
        bugCount,
        actionsCount: report.coverage?.actionsPerformed ?? 0,
      },
      update: {
        category: report.siteProfile?.category,
        stopReason: report.stopReason,
        goals: report.goals ?? [],
        reportJson: report,
        bugCount,
        actionsCount: report.coverage?.actionsPerformed ?? 0,
      },
    });

    await prismaAny.explorationBug.deleteMany({
      where: { sessionId: session.id },
    });
    if (report.bugs?.length) {
      await prismaAny.explorationBug.createMany({
        data: report.bugs.slice(0, 100).map((b) => ({
          sessionId: session.id,
          title: b.title,
          severity: b.severity,
          module: b.module,
          steps: b.steps ?? [],
          expected: b.expected,
          actual: b.actual,
          evidence: b.screenshotPaths ?? [],
        })),
      });
    }

    return session;
  }
}
