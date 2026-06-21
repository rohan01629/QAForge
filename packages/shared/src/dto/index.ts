import type {
  AiRequestStatus,
  AiRequestType,
  Priority,
  ScriptLanguage,
  TestCaseType,
} from '../enums';
import type { GeneratedTestCase, PlaywrightAiOutput } from '../schemas/kaneai.schema';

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
