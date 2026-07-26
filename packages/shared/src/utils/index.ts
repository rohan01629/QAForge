export function generateCorrelationId(): string {
  return crypto.randomUUID();
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export * from './test-case-steps';
export * from './automation-language';
export * from './manual-test-cases';
export * from './storage-path';
