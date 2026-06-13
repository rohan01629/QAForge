import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AppService } from './app.service';

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'API root — links to docs and health' })
  getRoot() {
    return {
      service: 'qaforge-api',
      message: 'QAForge API is running. Use the web app or endpoints below.',
      webApp: process.env.CORS_ORIGIN ?? 'http://localhost:3000/ai',
      docs: '/v1/docs',
      health: '/v1/health',
      ready: '/v1/ready',
      projects: '/v1/projects',
    };
  }

  @Get('health')
  @ApiOperation({ summary: 'Health check' })
  getHealth() {
    return this.appService.getHealth();
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness check' })
  getReady() {
    return this.appService.getReady();
  }
}
