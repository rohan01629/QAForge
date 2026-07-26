import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthUser } from '../identity/jwt.strategy';
import { ProjectsService } from '../projects/projects.service';
import { TestDesignService } from './test-design.service';

@ApiTags('Test Design')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('projects/:projectId/test-cases')
export class TestDesignController {
  constructor(
    private readonly testDesignService: TestDesignService,
    private readonly projectsService: ProjectsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List test cases for a project' })
  async findByProject(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
  ) {
    await this.projectsService.assertUserAccess(projectId, user.id);
    return this.testDesignService.findByProject(projectId);
  }
}
