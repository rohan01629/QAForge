import type { CandidateAction } from '../types';

export class StateManager {
  readonly visitedUrls = new Map<string, number>();
  readonly actionFingerprints = new Set<string>();
  readonly pageGraph: Array<{ from: string; to: string; via: string }> = [];
  depth = 0;

  normalizeUrl(url: string): string {
    try {
      const u = new URL(url);
      u.hash = '';
      ['utm_source', 'utm_medium', 'utm_campaign', 'gclid', 'fbclid'].forEach((k) =>
        u.searchParams.delete(k),
      );
      // Ignore volatile B2C query noise for visit counting, keep path
      return `${u.origin}${u.pathname}`;
    } catch {
      return url;
    }
  }

  recordVisit(url: string): number {
    const key = this.normalizeUrl(url);
    const next = (this.visitedUrls.get(key) ?? 0) + 1;
    this.visitedUrls.set(key, next);
    return next;
  }

  shouldSkipRevisit(url: string, maxVisits = 2): boolean {
    return (this.visitedUrls.get(this.normalizeUrl(url)) ?? 0) >= maxVisits;
  }

  /** Fingerprints are page-scoped so the same control can be used again after navigation */
  fingerprint(action: CandidateAction, pageUrl: string): string {
    return `${this.normalizeUrl(pageUrl)}|${action.kind}|${action.locatorHint.strategy}|${
      action.locatorHint.name ||
      action.locatorHint.testId ||
      action.locatorHint.text ||
      action.locatorHint.css
    }|${action.value || ''}`;
  }

  alreadyDid(action: CandidateAction, pageUrl: string): boolean {
    return this.actionFingerprints.has(this.fingerprint(action, pageUrl));
  }

  markDone(action: CandidateAction, pageUrl: string): void {
    this.actionFingerprints.add(this.fingerprint(action, pageUrl));
  }

  clearCurrentPage(pageUrl: string): void {
    const prefix = `${this.normalizeUrl(pageUrl)}|`;
    for (const key of [...this.actionFingerprints]) {
      if (key.startsWith(prefix)) this.actionFingerprints.delete(key);
    }
  }

  recordEdge(from: string, to: string, via: string): void {
    if (this.normalizeUrl(from) !== this.normalizeUrl(to)) {
      this.pageGraph.push({ from, to, via });
      this.depth += 1;
    }
  }

  visitedList(): string[] {
    return [...this.visitedUrls.keys()];
  }
}

export function isLoginUrl(url: string): boolean {
  return /b2clogin|login\.microsoftonline|\/login|sign-?in|\/auth\/|oauth|signin/i.test(
    url,
  );
}
