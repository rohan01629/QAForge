import { BadRequestException, Injectable } from '@nestjs/common';
import { ExecutionJobStatus } from '@qaforge/shared';
import { ProjectsService } from '../../projects/projects.service';
import { ExecutionCredentialsService } from '../infrastructure/credentials/execution-credentials.service';
import { ExecutionRepository } from '../infrastructure/repositories/execution.repository';

const CANCELABLE: ExecutionJobStatus[] = [
  ExecutionJobStatus.PENDING,
  ExecutionJobStatus.QUEUED,
  ExecutionJobStatus.ASSIGNED,
  ExecutionJobStatus.PREPARING,
  ExecutionJobStatus.INSTALLING,
  ExecutionJobStatus.RUNNING,
];

@Injectable()
export class CancelExecutionUseCase {
  constructor(
    private readonly projects: ProjectsService,
    private readonly repository: ExecutionRepository,
    private readonly credentials: ExecutionCredentialsService,
  ) {}

  async execute(jobId: string, userId: string) {
    const job = await this.repository.assertExists(jobId);
    await this.projects.assertUserAccess(job.projectId, userId);

    if (!CANCELABLE.includes(job.status as ExecutionJobStatus)) {
      throw new BadRequestException(
        `Cannot cancel execution in status ${job.status}`,
      );
    }

    await this.credentials.clear(jobId);
    await this.repository.updateStatus(jobId, ExecutionJobStatus.CANCELLED, {
      completedAt: new Date(),
      errorMessage: 'Cancelled by user',
    });

    return { success: true, status: ExecutionJobStatus.CANCELLED };
  }
}
