import { Controller, Get } from '@nestjs/common';
import { WorkerService } from './worker.service';

@Controller()
export class WorkerController {
  constructor(private readonly workerService: WorkerService) {}

  @Get('health')
  getHealth() {
    return this.workerService.getHealth();
  }

  @Get('ready')
  getReady() {
    return this.workerService.getReady();
  }
}
