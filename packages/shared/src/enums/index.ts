export enum UserRole {
  ADMIN = 'ADMIN',
  QA_LEAD = 'QA_LEAD',
  QA_ENGINEER = 'QA_ENGINEER',
  VIEWER = 'VIEWER',
}

export enum AiRequestType {
  TEST_CASE_GENERATION = 'TEST_CASE_GENERATION',
  PLAYWRIGHT_GENERATION = 'PLAYWRIGHT_GENERATION',
  AUTOMATION_SCRIPT_GENERATION = 'AUTOMATION_SCRIPT_GENERATION',
  BUG_REPORT_GENERATION = 'BUG_REPORT_GENERATION',
}

export enum AiRequestStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum TestCaseType {
  POSITIVE = 'POSITIVE',
  NEGATIVE = 'NEGATIVE',
  BOUNDARY = 'BOUNDARY',
  EDGE = 'EDGE',
  SECURITY = 'SECURITY',
  PERFORMANCE = 'PERFORMANCE',
}

export enum Priority {
  CRITICAL = 'CRITICAL',
  HIGH = 'HIGH',
  MEDIUM = 'MEDIUM',
  LOW = 'LOW',
}

export enum Severity {
  BLOCKER = 'BLOCKER',
  CRITICAL = 'CRITICAL',
  MAJOR = 'MAJOR',
  MINOR = 'MINOR',
  TRIVIAL = 'TRIVIAL',
}

export enum ExecutionJobStatus {
  PENDING = 'PENDING',
  QUEUED = 'QUEUED',
  ASSIGNED = 'ASSIGNED',
  PREPARING = 'PREPARING',
  INSTALLING = 'INSTALLING',
  RUNNING = 'RUNNING',
  COLLECTING = 'COLLECTING',
  /** Successful run (preferred terminal success state). */
  PASSED = 'PASSED',
  /** Legacy success alias — treat same as PASSED in UI. */
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  TIMEOUT = 'TIMEOUT',
}

export enum ArtifactType {
  HTML_REPORT = 'HTML_REPORT',
  JSON_REPORT = 'JSON_REPORT',
  SCREENSHOT = 'SCREENSHOT',
  VIDEO = 'VIDEO',
  TRACE = 'TRACE',
  LOG = 'LOG',
  OTHER = 'OTHER',
}

export enum LogLevel {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
}

export enum ScriptLanguage {
  TYPESCRIPT = 'TYPESCRIPT',
  JAVASCRIPT = 'JAVASCRIPT',
  PYTHON = 'PYTHON',
  JAVA = 'JAVA',
  CSHARP = 'CSHARP',
  RUBY = 'RUBY',
  PHP = 'PHP',
}

/** Slug used in API requests (lowercase). */
export enum AutomationLanguageSlug {
  TYPESCRIPT = 'typescript',
  JAVASCRIPT = 'javascript',
  PYTHON = 'python',
  JAVA = 'java',
  CSHARP = 'csharp',
  RUBY = 'ruby',
  PHP = 'php',
}

export enum AutomationToolSlug {
  PLAYWRIGHT = 'playwright',
  SELENIUM = 'selenium',
}

export enum StorageBackend {
  LOCAL = 'LOCAL',
  MINIO = 'MINIO',
  S3 = 'S3',
}

/** How thoroughly the AI should expand scenarios into test cases. */
export enum TestCaseCoverageDepth {
  STANDARD = 'STANDARD',
  COMPREHENSIVE = 'COMPREHENSIVE',
}

/** Auto = use coverage presets; Custom = user-defined target count. */
export enum GenerationCountMode {
  AUTO = 'AUTO',
  CUSTOM = 'CUSTOM',
}
