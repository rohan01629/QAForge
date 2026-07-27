import { Injectable, Logger } from '@nestjs/common';
import {
  ExecutionJobStatus,
  cdpPortForJob,
  getFrameworkConfig,
  resolveStorageRoot,
} from '@qaforge/shared';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const AdmZip = require('adm-zip') as typeof import('adm-zip');
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'fs';
import { isAbsolute, join, resolve } from 'path';
import { ArtifactCollectorService } from '../artifacts/artifact-collector.service';
import { BrowserScreencastService } from '../browser/browser-screencast.service';
import { JobCredentialsService } from '../credentials/job-credentials.service';
import { DockerService } from './docker.service';
import { LocalRunnerService } from './local-runner.service';
import { LogStreamService } from '../logs/log-stream.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ContainerLifecycleService {
  private readonly logger = new Logger(ContainerLifecycleService.name);
  private readonly storageRoot: string;
  private readonly workerId: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly docker: DockerService,
    private readonly localRunner: LocalRunnerService,
    private readonly logs: LogStreamService,
    private readonly artifacts: ArtifactCollectorService,
    private readonly jobCredentials: JobCredentialsService,
    private readonly screencast: BrowserScreencastService,
  ) {
    this.storageRoot = resolveStorageRoot(process.env.STORAGE_PATH);
    this.workerId = process.env.WORKER_ID ?? 'worker-01';
    this.logger.log(`Storage root: ${this.storageRoot}`);
  }

  async executeJob(jobId: string): Promise<void> {
    const job = await this.prisma.executionJob.findUnique({
      where: { id: jobId },
    });
    if (!job) {
      this.logger.error(`Job ${jobId} not found`);
      return;
    }

    if (job.status === ExecutionJobStatus.CANCELLED) {
      await this.logs.warn(jobId, 'worker', 'Job already cancelled — skipping');
      return;
    }

    const framework = getFrameworkConfig(job.framework);
    if (!framework) {
      await this.fail(jobId, `Unknown framework: ${job.framework}`);
      return;
    }

    const startedAt = new Date();
    const workspaceDir = join(this.storageRoot, 'workspaces', jobId);
    const artifactsDir = join(this.storageRoot, 'artifacts', jobId);
    const containerName = `qaforge-exec-${jobId.slice(0, 8)}`;

    try {
      await this.setStatus(jobId, ExecutionJobStatus.ASSIGNED, {
        workerId: this.workerId,
        startedAt,
      });
      await this.logs.publishStatus(jobId, ExecutionJobStatus.ASSIGNED);
      await this.logs.info(
        jobId,
        'worker',
        `Job assigned to ${this.workerId}`,
      );

      await this.setStatus(jobId, ExecutionJobStatus.PREPARING);
      await this.logs.publishStatus(jobId, ExecutionJobStatus.PREPARING);
      await this.logs.info(jobId, 'worker', 'Extracting project ZIP…');

      rmSync(workspaceDir, { recursive: true, force: true });
      mkdirSync(workspaceDir, { recursive: true });
      mkdirSync(artifactsDir, { recursive: true });

      const zipPath = this.resolveZipPath(job.projectZipPath);
      if (!existsSync(zipPath)) {
        throw new Error(`ZIP not found at ${zipPath}`);
      }

      const zip = new AdmZip(zipPath);
      zip.extractAllTo(workspaceDir, true);
      this.flattenSingleRoot(workspaceDir);

      await this.setStatus(jobId, ExecutionJobStatus.INSTALLING);
      await this.logs.publishStatus(jobId, ExecutionJobStatus.INSTALLING);

      const extra = job.extraArgs ?? job.playwrightArgs ?? '';
      const browserProject =
        framework.family === 'playwright' && job.browser
          ? `--project=${job.browser}`
          : '';
      const runExtra = [browserProject, extra].filter(Boolean).join(' ').trim();

      const mode = (process.env.EXECUTION_MODE ?? '').toLowerCase();
      const preferLocal =
        mode === 'local' ||
        (mode === '' && process.platform === 'win32');

      await this.setStatus(jobId, ExecutionJobStatus.RUNNING);
      await this.logs.publishStatus(jobId, ExecutionJobStatus.RUNNING);

      const browsersCache = join(this.storageRoot, 'browsers');
      mkdirSync(browsersCache, { recursive: true });

      // headless checked  → silent headless, no in-app stream, no desktop window
      // headless unchecked → headless Chromium + CDP stream in QAForge only (never open a desktop window)
      const wantLiveStream = preferLocal && job.headless === false;
      const cdpPort = cdpPortForJob(jobId);
      const runEnv: Record<string, string> = {
        JOB_ID: jobId,
        BROWSER: job.browser ?? framework.defaultBrowser,
        HEADLESS: '1',
        ENVIRONMENT: job.environment ?? 'local',
        BASE_URL: job.baseUrl ?? 'https://example.com',
        PLAYWRIGHT_BROWSERS_PATH: browsersCache,
      };
      if (wantLiveStream) {
        runEnv.CDP_PORT = String(cdpPort);
      }

      const creds = await this.jobCredentials.take(jobId);
      if (creds) {
        runEnv.TEST_USERNAME = creds.username;
        runEnv.TEST_PASSWORD = creds.password;
        this.logs.setRedactionSecrets(jobId, [
          creds.password,
          creds.username,
        ]);
        await this.logs.info(
          jobId,
          'worker',
          'Login credentials attached for this run (values redacted from logs)',
        );
      }

      const exploreCfg = await this.jobCredentials.takeExploreConfig(jobId);
      if (exploreCfg) {
        if (exploreCfg.maxSteps != null) {
          runEnv.EXPLORE_MAX_STEPS = String(exploreCfg.maxSteps);
        }
        if (exploreCfg.maxDepth != null) {
          runEnv.EXPLORE_MAX_DEPTH = String(exploreCfg.maxDepth);
        }
        if (exploreCfg.seedGoals?.length) {
          runEnv.EXPLORE_GOALS = exploreCfg.seedGoals.join('|');
        }
        runEnv.EXPLORE_ALLOW_CHECKOUT = exploreCfg.allowCheckout ? '1' : '0';
        if (exploreCfg.strategy) {
          runEnv.EXPLORE_STRATEGY = exploreCfg.strategy;
        }
        runEnv.EXPLORE_OUT_DIR = join(workspaceDir, 'test-results', 'explore');
        await this.logs.info(
          jobId,
          'worker',
          `AI Explore mode — maxSteps=${runEnv.EXPLORE_MAX_STEPS ?? '40'} allowCheckout=${runEnv.EXPLORE_ALLOW_CHECKOUT}`,
        );
      }

      let exitCode = 1;

      if (preferLocal && framework.family === 'playwright') {
        if (wantLiveStream) {
          this.ensurePlaywrightCdpConfig(workspaceDir);
          await this.logs.info(
            jobId,
            'worker',
            `Live stream in QAForge UI (no desktop window) — CDP port ${cdpPort}`,
          );
          this.screencast.start(jobId, cdpPort);
        } else {
          await this.logs.info(
            jobId,
            'worker',
            'Headless run — no live browser stream (uncheck Headless to stream in the app)',
          );
        }
        await this.prisma.executionJob.update({
          where: { id: jobId },
          data: {
            containerId: wantLiveStream
              ? 'local-runner-live'
              : 'local-runner-headless',
          },
        });
        const local = await this.localRunner.run({
          workDir: workspaceDir,
          command: this.localRunner.buildPlaywrightCommand(runExtra, {
            headed: false,
            liveStream: wantLiveStream,
          }),
          env: runEnv,
          headed: false,
          timeoutMs: (job.timeoutSeconds || 3600) * 1000,
          onStdout: (line) => void this.logs.info(jobId, 'runner', line),
          onStderr: (line) => void this.logs.warn(jobId, 'runner', line),
        });
        exitCode = local.exitCode;
      } else {
        if (job.headless === false) {
          await this.logs.warn(
            jobId,
            'worker',
            'In-app live stream needs the local Windows worker — Docker runs headless without stream.',
          );
        }
        const image =
          job.framework === 'playwright' && process.env.PLAYWRIGHT_RUNNER_IMAGE
            ? process.env.PLAYWRIGHT_RUNNER_IMAGE
            : framework.dockerImage;
        await this.logs.info(jobId, 'docker', `Using image ${image}`);

        const shellScript = [
          'set -e',
          'echo "[qaforge] Installing dependencies…"',
          ...framework.installCommands,
          'echo "[qaforge] Running tests…"',
          `${[framework.runCommand, runExtra].filter(Boolean).join(' ')}; EXIT_CODE=$?`,
          'echo "[qaforge] Done"',
          'exit $EXIT_CODE',
        ].join('\n');
        writeFileSync(join(workspaceDir, '.qaforge-run.sh'), `${shellScript}\n`);

        await this.logs.info(jobId, 'docker', 'Starting isolated container…');
        await this.prisma.executionJob.update({
          where: { id: jobId },
          data: { containerId: containerName },
        });

        try {
          const result = await this.docker.run({
            image,
            name: containerName,
            workDirHost: this.toDockerPath(workspaceDir),
            command: 'chmod +x .qaforge-run.sh && sh .qaforge-run.sh',
            env: runEnv,
            timeoutMs: (job.timeoutSeconds || 3600) * 1000,
            onStdout: (line) => void this.logs.info(jobId, 'container', line),
            onStderr: (line) => void this.logs.warn(jobId, 'container', line),
          });
          exitCode = result.exitCode;
        } catch (dockerError) {
          const msg =
            dockerError instanceof Error
              ? dockerError.message
              : String(dockerError);
          if (
            /protocol not available|Falling back to local/i.test(msg) &&
            framework.family === 'playwright'
          ) {
            await this.logs.warn(jobId, 'docker', msg);
            await this.logs.info(
              jobId,
              'worker',
              'Falling back to local Playwright runner…',
            );
            const local = await this.localRunner.run({
              workDir: workspaceDir,
              command: this.localRunner.buildPlaywrightCommand(runExtra, {
                headed: false,
                liveStream: wantLiveStream,
              }),
              env: runEnv,
              headed: false,
              timeoutMs: (job.timeoutSeconds || 3600) * 1000,
              onStdout: (line) => void this.logs.info(jobId, 'runner', line),
              onStderr: (line) => void this.logs.warn(jobId, 'runner', line),
            });
            exitCode = local.exitCode;
          } else {
            throw dockerError;
          }
        }
      }

      await this.setStatus(jobId, ExecutionJobStatus.COLLECTING);
      await this.logs.publishStatus(jobId, ExecutionJobStatus.COLLECTING);
      await this.logs.info(jobId, 'worker', 'Collecting reports and artifacts…');

      const completedAt = new Date();
      const durationMs = completedAt.getTime() - startedAt.getTime();
      await this.prisma.executionJob.update({
        where: { id: jobId },
        data: { durationMs, completedAt },
      });

      const report = await this.artifacts.collect(
        jobId,
        workspaceDir,
        artifactsDir,
      );

      const failed = exitCode !== 0 || (report?.failed ?? 0) > 0;
      const finalStatus = failed
        ? ExecutionJobStatus.FAILED
        : ExecutionJobStatus.PASSED;

      await this.setStatus(jobId, finalStatus, {
        completedAt,
        durationMs,
        errorMessage: failed ? `Runner exited with code ${exitCode}` : undefined,
      });
      await this.logs.info(
        jobId,
        'worker',
        failed
          ? `Execution failed (exit ${exitCode})`
          : 'Execution completed successfully',
      );
      await this.logs.publishComplete(jobId, finalStatus);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Job ${jobId} failed: ${message}`);
      await this.fail(jobId, message, startedAt);
      await this.docker.remove(containerName);
    } finally {
      this.screencast.stop(jobId);
      this.logs.clearRedactionSecrets(jobId);
      await this.jobCredentials.clear(jobId);
    }
  }

  /** Ensure playwright config exposes CDP for live UI streaming. */
  private ensurePlaywrightCdpConfig(workspaceDir: string) {
    const configPath = join(workspaceDir, 'playwright.config.ts');
    if (!existsSync(configPath)) return;
    const text = readFileSync(configPath, 'utf8');
    if (
      text.includes('remote-debugging-port') ||
      text.includes('CDP_PORT')
    ) {
      return;
    }
    // Soft inject: append a comment + write companion snippet file used by docs
    writeFileSync(
      join(workspaceDir, '.qaforge-cdp-hint.txt'),
      'Add launchOptions.args: [`--remote-debugging-port=${process.env.CDP_PORT}`] for live stream.\n',
    );
  }

  private resolveZipPath(storedPath: string): string {
    if (isAbsolute(storedPath) && existsSync(storedPath)) {
      return storedPath;
    }
    const fileName = storedPath.split(/[/\\]/).pop() ?? 'project.zip';
    const jobFolder = storedPath.split(/[/\\]/).slice(-2, -1)[0];
    const candidates = [
      resolve(storedPath),
      join(this.storageRoot, storedPath),
      join(this.storageRoot, 'uploads', jobFolder ?? '', fileName),
      // Legacy paths from before shared storage root
      resolve(process.cwd(), storedPath),
      resolve(process.cwd(), '..', 'api', 'storage', 'uploads', jobFolder ?? '', fileName),
      resolve(process.cwd(), '..', '..', 'apps', 'api', 'storage', 'uploads', jobFolder ?? '', fileName),
    ];
    for (const candidate of candidates) {
      if (existsSync(candidate)) return candidate;
    }
    return resolve(this.storageRoot, storedPath);
  }

  private flattenSingleRoot(workspaceDir: string) {
    const entries = readdirSync(workspaceDir).filter(
      (e) => !e.startsWith('.'),
    );
    if (entries.length !== 1) return;
    const only = join(workspaceDir, entries[0]);
    if (!statSync(only).isDirectory()) return;
    for (const child of readdirSync(only)) {
      renameSync(join(only, child), join(workspaceDir, child));
    }
    rmSync(only, { recursive: true, force: true });
  }

  private toDockerPath(hostPath: string): string {
    // Docker Desktop on Windows accepts native paths; normalize separators.
    return hostPath.replace(/\\/g, '/');
  }

  private async setStatus(
    jobId: string,
    status: ExecutionJobStatus,
    extra?: Record<string, unknown>,
  ) {
    await this.prisma.executionJob.update({
      where: { id: jobId },
      data: { status, ...(extra as object) },
    });
  }

  private async fail(jobId: string, message: string, startedAt?: Date) {
    const completedAt = new Date();
    await this.prisma.executionJob.update({
      where: { id: jobId },
      data: {
        status: ExecutionJobStatus.FAILED,
        errorMessage: message,
        completedAt,
        durationMs: startedAt
          ? completedAt.getTime() - startedAt.getTime()
          : undefined,
      },
    });
    await this.logs.error(jobId, 'worker', message);
    await this.logs.publishComplete(jobId, ExecutionJobStatus.FAILED);
  }
}
