import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { TestDesignService } from './test-design.service';

@ApiTags('Test Design')
@Controller('projects/:projectId/test-cases')
export class TestDesignController {
  constructor(private readonly testDesignService: TestDesignService) {}

  @Get()
  @ApiOperation({ summary: 'List test cases for a project' })
  findByProject(@Param('projectId') projectId: string) {
    return this.testDesignService.findByProject(projectId);
  }
}
