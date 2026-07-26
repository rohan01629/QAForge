import { Injectable, Logger } from '@nestjs/common';
import { spawn } from 'child_process';

export type DockerRunOptions = {
  image: string;
  name: string;
  workDirHost: string;
  workDirContainer?: string;
  command: string;
  env?: Record<string, string>;
  timeoutMs: number;
  onStdout?: (line: string) => void;
  onStderr?: (line: string) => void;
};

@Injectable()
export class DockerService {
  private readonly logger = new Logger(DockerService.name);

  async run(options: DockerRunOptions): Promise<{
    exitCode: number;
    containerName: string;
  }> {
    const containerWork = options.workDirContainer ?? '/workspace';
    // Avoid `--network bridge` — on Docker Desktop Windows it often fails with
    // "Failed to initialize: protocol not available".
    const args = [
      'run',
      '--rm',
      '--name',
      options.name,
      '-v',
      `${options.workDirHost}:${containerWork}`,
      '-w',
      containerWork,
      '-e',
      'CI=1',
    ];

    for (const [key, value] of Object.entries(options.env ?? {})) {
      args.push('-e', `${key}=${value}`);
    }

    args.push(options.image, 'sh', '-lc', options.command);

    this.logger.log(`docker ${args.join(' ')}`);

    return new Promise((resolve, reject) => {
      const child = spawn('docker', args, {
        shell: false,
        windowsHide: true,
      });

      let settled = false;
      let stderrBuf = '';
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        spawn('docker', ['rm', '-f', options.name], { shell: false });
        reject(new Error(`Docker run timed out after ${options.timeoutMs}ms`));
      }, options.timeoutMs);

      const handleChunk = (chunk: Buffer, sink?: (line: string) => void) => {
        const text = chunk.toString('utf8');
        stderrBuf += text;
        for (const line of text.split(/\r?\n/)) {
          if (line.trim()) sink?.(line);
        }
      };

      child.stdout.on('data', (c) => handleChunk(c, options.onStdout));
      child.stderr.on('data', (c) => handleChunk(c, options.onStderr));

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
        if (
          (code ?? 1) !== 0 &&
          /protocol not available/i.test(stderrBuf)
        ) {
          reject(
            new Error(
              'Docker failed: protocol not available (Docker Desktop networking). Falling back to local runner.',
            ),
          );
          return;
        }
        resolve({
          exitCode: code ?? 1,
          containerName: options.name,
        });
      });
    });
  }

  async remove(containerName: string) {
    return new Promise<void>((resolve) => {
      const child = spawn('docker', ['rm', '-f', containerName], {
        shell: false,
        windowsHide: true,
      });
      child.on('close', () => resolve());
      child.on('error', () => resolve());
    });
  }
}
