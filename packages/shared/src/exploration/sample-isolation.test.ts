import { describe, expect, it } from 'vitest';
import { existsSync } from 'fs';
import { resolve } from 'path';

/**
 * Isolation guard: smoke sample must remain present and explore must not replace it.
 */
describe('sample packaging isolation', () => {
  const apiRoot = resolve(__dirname, '../../../../apps/api');

  it('keeps playwright-smoke sample intact', () => {
    expect(existsSync(resolve(apiRoot, 'samples/playwright-smoke/package.json'))).toBe(
      true,
    );
    expect(
      existsSync(resolve(apiRoot, 'samples/playwright-smoke/tests/example.spec.ts')),
    ).toBe(true);
  });

  it('ships ai-explore-runner alongside smoke', () => {
    expect(
      existsSync(resolve(apiRoot, 'samples/ai-explore-runner/package.json')),
    ).toBe(true);
    expect(
      existsSync(
        resolve(
          apiRoot,
          'samples/ai-explore-runner/src/orchestration/exploration-orchestrator.ts',
        ),
      ),
    ).toBe(true);
  });

  it('ships explore fixture site for CI', () => {
    expect(
      existsSync(resolve(apiRoot, 'samples/explore-fixture-site/index.html')),
    ).toBe(true);
  });
});
