import { Injectable, Logger } from '@nestjs/common';
import { spawn } from 'child_process';

export type LocalRunOptions = {
  workDir: string;
  command: string;
  env?: Record<string, string>;
  timeoutMs: number;
  /** @deprecated Desktop headed mode is disabled; live stream uses headless + CDP */
  headed?: boolean;
  onStdout?: (line: string) => void;
  onStderr?: (line: string) => void;
};

/**
 * Runs tests on the worker host (no Docker).
 * Used as default on Windows when Docker Desktop networking is unreliable.
 */
@Injectable()
export class LocalRunnerService {
  private readonly logger = new Logger(LocalRunnerService.name);

  async run(options: LocalRunOptions): Promise<{ exitCode: number }> {
    const isWin = process.platform === 'win32';
    const shell = isWin ? 'cmd.exe' : 'sh';
    const shellArgs = isWin
      ? ['/d', '/s', '/c', options.command]
      : ['-lc', options.command];

    this.logger.log(`Local run in ${options.workDir}: ${options.command}`);

    return new Promise((resolve, reject) => {
      const env: NodeJS.ProcessEnv = {
        ...process.env,
        ...options.env,
        FORCE_COLOR: '0',
        CI: '1',
        HEADLESS: options.env?.HEADLESS ?? '1',
      };

      const child = spawn(shell, shellArgs, {
        cwd: options.workDir,
        env,
        windowsHide: true,
      });

      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        child.kill();
        reject(new Error(`Local run timed out after ${options.timeoutMs}ms`));
      }, options.timeoutMs);

      const handleChunk = (chunk: Buffer, sink?: (line: string) => void) => {
        const text = chunk.toString('utf8');
        for (const line of text.split(/\r?\n/)) {
          if (line.trim()) sink?.(line);
        }
      };

      child.stdout?.on('data', (c) => handleChunk(c, options.onStdout));
      child.stderr?.on('data', (c) => handleChunk(c, options.onStderr));

      child.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      });

      child.on('close', (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ exitCode: code ?? 1 });
      });
    });
  }

  buildPlaywrightCommand(
    extraArgs = '',
    options?: { headed?: boolean; liveStream?: boolean; slowMoMs?: number },
  ): string {
    void options?.headed;
    void options?.slowMoMs;
    const liveStream = Boolean(options?.liveStream);
    const runFlags = extraArgs.trim();

    if (process.platform === 'win32') {
      return [
        'echo [qaforge] Step 1/3: Installing npm packages...',
        'npm install --no-fund --no-audit',
        'echo [qaforge] Step 2/3: Installing Chromium (first run can take several minutes)...',
        'npx playwright install chromium',
        liveStream
          ? 'echo [qaforge] Step 3/3: Running headless + streaming into QAForge Live browser (no desktop window)...'
          : 'echo [qaforge] Step 3/3: Running Playwright headless (no live stream)...',
        `npx playwright test ${runFlags}`.trim(),
      ].join(' && ');
    }
    return [
      'echo "[qaforge] Step 1/3: Installing npm packages..."',
      'npm ci || npm install',
      'echo "[qaforge] Step 2/3: Installing Chromium (first run can take several minutes)..."',
      'npx playwright install chromium || true',
      liveStream
        ? 'echo "[qaforge] Step 3/3: Running headless + in-app live stream..."'
        : 'echo "[qaforge] Step 3/3: Running Playwright headless..."',
      `npx playwright test ${runFlags}`.trim(),
    ].join(' && ');
  }
}
