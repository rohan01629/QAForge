import * as fs from 'node:fs';
import * as path from 'node:path';
import type { ExploreReport } from '../types';

export class ExploreReportWriter {
  constructor(private readonly outDir: string) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  write(report: ExploreReport): string {
    const file = path.join(this.outDir, 'explore-report.json');
    fs.writeFileSync(file, JSON.stringify(report, null, 2), 'utf8');
    return file;
  }

  checkpoint(report: ExploreReport): void {
    this.write(report);
  }
}
