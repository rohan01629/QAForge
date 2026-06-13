import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker.module';

async function bootstrap() {
  const app = await NestFactory.create(WorkerModule);

  const port = process.env.WORKER_PORT ?? 3002;
  await app.listen(port, '0.0.0.0');

  console.log(`QAForge Worker running on http://localhost:${port}`);
  console.log(`Worker ID: ${process.env.WORKER_ID ?? 'worker-01'}`);
}

bootstrap();
