/**
 * Central execution-framework registry.
 * Add Cypress / Appium / Robot / WebdriverIO here later — no hardcoded runner logic elsewhere.
 */

export type ExecutionFrameworkId =
  | 'playwright'
  | 'selenium-java'
  | 'selenium-python'
  | 'selenium-javascript'
  | 'selenium-typescript';

export type FrameworkLanguage =
  | 'typescript'
  | 'javascript'
  | 'python'
  | 'java';

export interface FrameworkValidationRules {
  /** At least one of these root files must exist (relative paths). */
  requireAnyFile: string[];
  /** At least one of these directories must exist. */
  requireAnyDir: string[];
  /** Optional config markers (at least one if non-empty). */
  configFiles: string[];
}

export interface ExecutionFrameworkConfig {
  id: ExecutionFrameworkId;
  label: string;
  family: 'playwright' | 'selenium';
  language: FrameworkLanguage;
  dockerImage: string;
  /** Shell commands run inside the container (cwd = /workspace). */
  installCommands: string[];
  /** Primary test command (append extraArgs if provided). */
  runCommand: string;
  /** Relative paths collected after the run. */
  reportDirs: string[];
  artifactHints: {
    htmlReport?: string[];
    screenshots?: string[];
    videos?: string[];
    traces?: string[];
  };
  validation: FrameworkValidationRules;
  defaultBrowser: string;
  browsers: string[];
}

export const EXECUTION_FRAMEWORKS: Record<
  ExecutionFrameworkId,
  ExecutionFrameworkConfig
> = {
  playwright: {
    id: 'playwright',
    label: 'Playwright',
    family: 'playwright',
    language: 'typescript',
    dockerImage:
      'mcr.microsoft.com/playwright:v1.49.1-jammy',
    installCommands: [
      'npm ci || npm install',
      'npx playwright install --with-deps chromium || true',
    ],
    runCommand: 'npx playwright test',
    reportDirs: ['playwright-report', 'test-results'],
    artifactHints: {
      htmlReport: ['playwright-report/index.html'],
      screenshots: ['test-results'],
      videos: ['test-results'],
      traces: ['test-results'],
    },
    validation: {
      requireAnyFile: ['package.json'],
      requireAnyDir: ['tests', 'e2e', 'test', 'src'],
      configFiles: [
        'playwright.config.ts',
        'playwright.config.js',
        'playwright.config.mjs',
      ],
    },
    defaultBrowser: 'chromium',
    browsers: ['chromium', 'firefox', 'webkit'],
  },
  'selenium-java': {
    id: 'selenium-java',
    label: 'Selenium (Java)',
    family: 'selenium',
    language: 'java',
    dockerImage: 'maven:3.9.9-eclipse-temurin-17',
    installCommands: ['mvn -B -q -DskipTests dependency:resolve || true'],
    runCommand: 'mvn -B test',
    reportDirs: ['target/surefire-reports', 'target/site'],
    artifactHints: {
      htmlReport: ['target/site/surefire-report.html', 'target/surefire-reports'],
    },
    validation: {
      requireAnyFile: ['pom.xml'],
      requireAnyDir: ['src/test', 'src', 'tests'],
      configFiles: ['pom.xml'],
    },
    defaultBrowser: 'chrome',
    browsers: ['chrome', 'firefox', 'edge'],
  },
  'selenium-python': {
    id: 'selenium-python',
    label: 'Selenium (Python)',
    family: 'selenium',
    language: 'python',
    dockerImage: 'python:3.12-slim',
    installCommands: [
      'pip install --no-cache-dir -r requirements.txt || pip install --no-cache-dir pytest selenium',
    ],
    runCommand: 'pytest -v --junitxml=reports/junit.xml || python -m pytest -v',
    reportDirs: ['reports', 'htmlcov', '.pytest_cache'],
    artifactHints: {
      htmlReport: ['reports/report.html', 'reports'],
    },
    validation: {
      requireAnyFile: ['requirements.txt', 'pyproject.toml', 'setup.py'],
      requireAnyDir: ['tests', 'test', 'src'],
      configFiles: ['pytest.ini', 'pyproject.toml', 'setup.cfg', 'requirements.txt'],
    },
    defaultBrowser: 'chrome',
    browsers: ['chrome', 'firefox'],
  },
  'selenium-javascript': {
    id: 'selenium-javascript',
    label: 'Selenium (JavaScript)',
    family: 'selenium',
    language: 'javascript',
    dockerImage: 'node:20-bookworm',
    installCommands: ['npm ci || npm install'],
    runCommand: 'npm test',
    reportDirs: ['reports', 'coverage', 'test-results'],
    artifactHints: {
      htmlReport: ['reports/index.html', 'coverage/index.html'],
    },
    validation: {
      requireAnyFile: ['package.json'],
      requireAnyDir: ['tests', 'test', 'specs', 'src'],
      configFiles: ['package.json'],
    },
    defaultBrowser: 'chrome',
    browsers: ['chrome', 'firefox'],
  },
  'selenium-typescript': {
    id: 'selenium-typescript',
    label: 'Selenium (TypeScript)',
    family: 'selenium',
    language: 'typescript',
    dockerImage: 'node:20-bookworm',
    installCommands: ['npm ci || npm install'],
    runCommand: 'npm test',
    reportDirs: ['reports', 'coverage', 'test-results'],
    artifactHints: {
      htmlReport: ['reports/index.html', 'coverage/index.html'],
    },
    validation: {
      requireAnyFile: ['package.json'],
      requireAnyDir: ['tests', 'test', 'specs', 'src'],
      configFiles: ['package.json', 'tsconfig.json'],
    },
    defaultBrowser: 'chrome',
    browsers: ['chrome', 'firefox'],
  },
};

export const EXECUTION_FRAMEWORK_IDS = Object.keys(
  EXECUTION_FRAMEWORKS,
) as ExecutionFrameworkId[];

export const EXECUTION_QUEUE_NAME = 'qaforge-execution-jobs';
export const EXECUTION_LOG_CHANNEL_PREFIX = 'qaforge:execution:logs:';
/** Live browser JPEG frames (Redis pub/sub). */
export const EXECUTION_BROWSER_CHANNEL_PREFIX = 'qaforge:execution:browser:';
/** Ephemeral per-job auth secrets (Redis). Never persist to DB. */
export const EXECUTION_CREDS_KEY_PREFIX = 'qaforge:execution:creds:';
/** Ephemeral per-job AI explore budgets (Redis). */
export const EXECUTION_EXPLORE_KEY_PREFIX = 'qaforge:execution:explore:';

export function executionCredsRedisKey(jobId: string): string {
  return `${EXECUTION_CREDS_KEY_PREFIX}${jobId}`;
}

export function executionExploreRedisKey(jobId: string): string {
  return `${EXECUTION_EXPLORE_KEY_PREFIX}${jobId}`;
}

export type ExecutionExploreConfigPayload = {
  maxSteps?: number;
  maxDepth?: number;
  seedGoals?: string[];
  allowCheckout?: boolean;
  strategy?: 'happy_path' | 'negative' | 'mixed';
};

export function executionBrowserRedisChannel(jobId: string): string {
  return `${EXECUTION_BROWSER_CHANNEL_PREFIX}${jobId}`;
}

/** Stable local CDP port in 9300–9899 derived from job id. */
export function cdpPortForJob(jobId: string): number {
  let hash = 0;
  for (let i = 0; i < jobId.length; i++) {
    hash = (hash * 31 + jobId.charCodeAt(i)) >>> 0;
  }
  return 9300 + (hash % 600);
}

export type ExecutionJobCredentials = {
  username: string;
  password: string;
};

export type BrowserFrameMessage = {
  type: 'frame' | 'status' | 'error';
  mimeType?: string;
  /** base64 JPEG (no data: prefix) */
  data?: string;
  sessionId?: number;
  message?: string;
  /** Current page URL from CDP (shown in live browser chrome) */
  pageUrl?: string;
  timestamp: string;
};

export function getFrameworkConfig(
  id: string,
): ExecutionFrameworkConfig | undefined {
  return EXECUTION_FRAMEWORKS[id as ExecutionFrameworkId];
}

export function listFrameworks(): ExecutionFrameworkConfig[] {
  return EXECUTION_FRAMEWORK_IDS.map((id) => EXECUTION_FRAMEWORKS[id]);
}

/** Auto-detect selenium language from ZIP root file markers. */
export function detectSeleniumFrameworkId(
  rootFiles: string[],
): ExecutionFrameworkId | null {
  const lower = rootFiles.map((f) => f.toLowerCase());
  if (lower.includes('pom.xml')) return 'selenium-java';
  if (
    lower.includes('requirements.txt') ||
    lower.includes('pyproject.toml') ||
    lower.includes('setup.py')
  ) {
    return 'selenium-python';
  }
  if (lower.includes('package.json')) {
    if (lower.includes('tsconfig.json')) return 'selenium-typescript';
    return 'selenium-javascript';
  }
  return null;
}
