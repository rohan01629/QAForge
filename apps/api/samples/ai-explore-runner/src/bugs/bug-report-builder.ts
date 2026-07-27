import * as fs from 'node:fs';
import * as path from 'node:path';
import type { BugReport } from '../types';

export class BugReportBuilder {
  constructor(private readonly outDir: string) {
    fs.mkdirSync(path.join(outDir, 'bugs'), { recursive: true });
  }

  writeAll(bugs: BugReport[]): string {
    const file = path.join(this.outDir, 'bugs', 'bugs.json');
    fs.writeFileSync(file, JSON.stringify(bugs, null, 2), 'utf8');
    return file;
  }
}
