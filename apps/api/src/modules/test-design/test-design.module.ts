import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { TestDesignController } from './test-design.controller';
import { TestDesignService } from './test-design.service';

@Module({
  imports: [ProjectsModule],
  controllers: [TestDesignController],
  providers: [TestDesignService],
  exports: [TestDesignService],
})
export class TestDesignModule {}
