import type {
  AiRequestStatus,
  AiRequestType,
  ArtifactType,
  ExecutionJobStatus,
  Priority,
  ScriptLanguage,
  TestCaseType,
  UserRole,
} from '../enums';
import type { GeneratedTestCase, PlaywrightAiOutput } from '../schemas/kaneai.schema';

export interface UserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthTokensDto {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface AuthResponseDto {
  user: UserDto;
  tokens: AuthTokensDto;
}

export interface ExecutionFrameworkOptionDto {
  id: string;
  label: string;
  family: string;
  language: string;
  browsers: string[];
  defaultBrowser: string;
}

export interface ExecutionLogDto {
  id: string;
  sequence: number;
  level: string;
  source: string;
  message: string;
  timestamp: string;
}

export interface ExecutionArtifactDto {
  id: string;
  artifactType: ArtifactType;
  path: string;
  fileName: string | null;
  sizeBytes: number | null;
  downloadUrl: string;
}

export interface ExecutionReportDto {
  id: string;
  totalTests: number;
  passed: number;
  failed: number;
  skipped: number;
  flaky: number;
  durationMs: number;
  htmlReportPath: string | null;
  jsonReportPath: string | null;
  tracePath: string | null;
  videoPath: string | null;
  screenshotFolder: string | null;
  summary: Record<string, unknown> | null;
}

export interface ExecutionJobSummaryDto {
  id: string;
  projectId: string;
  name: string;
  framework: string;
  status: ExecutionJobStatus;
  browser: string | null;
  environment: string | null;
  headless: boolean;
  startedAt: string | null;
  completedAt: string | null;
  durationMs: number | null;
  createdAt: string;
  passed: number | null;
  failed: number | null;
  skipped: number | null;
}

export interface ExecutionJobDetailDto extends ExecutionJobSummaryDto {
  workerId: string | null;
  containerId: string | null;
  errorMessage: string | null;
  timeoutSeconds: number;
  extraArgs: string | null;
  streamUrl: string;
  report: ExecutionReportDto | null;
  artifacts: ExecutionArtifactDto[];
  recentLogs: ExecutionLogDto[];
}

export interface CreateExecutionResponseDto {
  jobId: string;
  status: ExecutionJobStatus;
  streamUrl: string;
  statusUrl: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string;
  correlationId?: string;
  details?: Array<{ field: string; message: string }>;
}

export interface HealthCheckResponse {
  status: 'ok' | 'degraded' | 'error';
  service: string;
  timestamp: string;
  provider?: string;
}

export interface ProjectDto {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface TestCaseDto {
  id: string;
  projectId: string;
  aiRequestId: string | null;
  externalId: string;
  title: string;
  type: TestCaseType;
  precondition: string | null;
  /** One-to-one step / expected pairs */
  steps: Array<{ action: string; expected: string }>;
  /** Numbered expected results (derived from steps) */
  expectedResult: string;
  priority: Priority;
  tags: string[];
  createdAt: string;
}

export interface GeneratedScriptDto {
  id: string;
  projectId: string;
  aiRequestId: string | null;
  name: string;
  language: ScriptLanguage;
  framework: string;
  pageObjects: Record<string, string> | null;
  testFiles: Record<string, string>;
  testData: Record<string, unknown> | null;
  configSnippet: string | null;
  scenarioSummary: string | null;
  dependencies: string | null;
  folderStructure: string | null;
  runCommand: string | null;
  notes: string | null;
  version: number;
  createdAt: string;
}

export interface AutomationScriptResponseDto {
  tool: string;
  language: string;
  scenarioSummary: string;
  dependencies: string;
  folderStructure: string;
  script: string;
  pageObjectCode: string | null;
  testData: string | null;
  setupCommands: string | null;
  runCommand: string;
  notes: string;
}

export interface GenerateAutomationScriptResponse {
  aiRequestId: string;
  status: AiRequestStatus;
  pollUrl: string;
}

export interface AiRequestSummaryDto {
  id: string;
  projectId: string;
  type: AiRequestType;
  status: AiRequestStatus;
  model: string;
  createdAt: string;
  completedAt: string | null;
  latencyMs: number | null;
  errorMessage: string | null;
  testCaseCount: number;
  scriptCount: number;
}

export interface AiRequestDetailDto extends AiRequestSummaryDto {
  inputPayload: Record<string, unknown>;
  testCases: TestCaseDto[];
  generatedScript: GeneratedScriptDto | null;
}

export interface GenerateTestCasesResponse {
  aiRequestId: string;
  status: AiRequestStatus;
  pollUrl: string;
}

export interface GeneratePlaywrightResponse {
  aiRequestId: string;
  status: AiRequestStatus;
  pollUrl: string;
}

export interface AiGenerationResultDto {
  aiRequestId: string;
  status: AiRequestStatus;
  testCases?: GeneratedTestCase[];
  generatedScript?: PlaywrightAiOutput & { id: string };
  errorMessage?: string | null;
}
