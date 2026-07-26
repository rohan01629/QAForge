import { Injectable } from '@nestjs/common';
import { ExecutionJobStatus, type PaginatedResponse, type ExecutionJobSummaryDto } from '@qaforge/shared';
import { ProjectsService } from '../../projects/projects.service';
import { ExecutionRepository } from '../infrastructure/repositories/execution.repository';

@Injectable()
export class GetExecutionUseCase {
  constructor(
    private readonly projects: ProjectsService,
    private readonly repository: ExecutionRepository,
  ) {}

  async byId(jobId: string, userId: string) {
    const job = await this.repository.assertExists(jobId);
    await this.projects.assertUserAccess(job.projectId, userId);
    return this.repository.toDetail(job);
  }

  async list(
    projectId: string,
    userId: string,
    page: number,
    limit: number,
    status?: ExecutionJobStatus,
  ): Promise<PaginatedResponse<ExecutionJobSummaryDto>> {
    await this.projects.assertUserAccess(projectId, userId);
    return this.repository.listByProject(projectId, page, limit, status);
  }

  async logs(jobId: string, userId: string, fromSequence = 0, limit = 500) {
    const job = await this.repository.assertExists(jobId);
    await this.projects.assertUserAccess(job.projectId, userId);
    const rows = await this.repository.listLogs(jobId, fromSequence, limit);
    return rows.map((l) => ({
      id: l.id,
      sequence: l.sequence,
      level: l.level,
      source: l.source,
      message: l.message,
      timestamp: l.timestamp.toISOString(),
    }));
  }
}
