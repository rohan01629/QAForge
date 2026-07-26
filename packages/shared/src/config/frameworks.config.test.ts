import { describe, expect, it } from 'vitest';
import {
  detectSeleniumFrameworkId,
  getFrameworkConfig,
  listFrameworks,
} from './frameworks.config';

describe('frameworks.config', () => {
  it('lists playwright and selenium variants', () => {
    const ids = listFrameworks().map((f) => f.id);
    expect(ids).toContain('playwright');
    expect(ids).toContain('selenium-java');
    expect(ids).toContain('selenium-python');
  });

  it('exposes docker image and run command for each framework', () => {
    for (const fw of listFrameworks()) {
      expect(fw.dockerImage.length).toBeGreaterThan(0);
      expect(fw.runCommand.length).toBeGreaterThan(0);
      expect(fw.installCommands.length).toBeGreaterThan(0);
    }
  });

  it('detects selenium language from root files', () => {
    expect(detectSeleniumFrameworkId(['pom.xml'])).toBe('selenium-java');
    expect(detectSeleniumFrameworkId(['requirements.txt'])).toBe(
      'selenium-python',
    );
    expect(detectSeleniumFrameworkId(['package.json', 'tsconfig.json'])).toBe(
      'selenium-typescript',
    );
  });

  it('resolves playwright config', () => {
    const pw = getFrameworkConfig('playwright');
    expect(pw?.family).toBe('playwright');
    expect(pw?.validation.requireAnyFile).toContain('package.json');
  });
});
