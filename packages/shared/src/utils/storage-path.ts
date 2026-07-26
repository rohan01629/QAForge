import { existsSync } from 'fs';
import { join, resolve } from 'path';

/**
 * Resolve monorepo `storage/` regardless of whether the process
 * was started from repo root, apps/api, or apps/worker.
 */
export function resolveStorageRoot(configured?: string | null): string {
  if (configured && configured.trim()) {
    const configuredPath = resolve(configured.trim());
    return configuredPath;
  }

  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) {
      return join(dir, 'storage');
    }
    const parent = resolve(dir, '..');
    if (parent === dir) break;
    dir = parent;
  }

  return resolve(process.cwd(), 'storage');
}
