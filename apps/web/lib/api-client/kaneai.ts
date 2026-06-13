import type {
  AiRequestDetailDto,
  GeneratePlaywrightResponse,
  GenerateTestCasesResponse,
  PaginatedResponse,
  AiRequestSummaryDto,
  ProjectDto,
  TestCaseDto,
} from '@qaforge/shared';
import { apiClient } from './index';

export const kaneaiApi = {
  listProjects: () => apiClient.get<ProjectDto[]>('/projects'),

  createProject: (name: string, description?: string) =>
    apiClient.post<ProjectDto>('/projects', { name, description }),

  listTestCases: (projectId: string) =>
    apiClient.get<TestCaseDto[]>(`/projects/${projectId}/test-cases`),

  generateTestCases: (
    projectId: string,
    body: {
      userStory: string;
      acceptanceCriteria: string[];
      businessRequirements?: string;
      model?: string;
    },
  ) =>
    apiClient.post<GenerateTestCasesResponse>(
      `/projects/${projectId}/ai/test-cases`,
      body,
    ),

  generatePlaywright: (
    projectId: string,
    body: {
      testCaseIds: string[];
      baseUrl: string;
      name?: string;
      model?: string;
      options?: {
        usePageObjectModel?: boolean;
        includeTestData?: boolean;
        browser?: string;
      };
    },
  ) =>
    apiClient.post<GeneratePlaywrightResponse>(
      `/projects/${projectId}/ai/playwright`,
      body,
    ),

  getAiRequest: (id: string) =>
    apiClient.get<AiRequestDetailDto>(`/ai/requests/${id}`),

  getHistory: (projectId: string, page = 1, limit = 20) =>
    apiClient.get<PaginatedResponse<AiRequestSummaryDto>>(
      `/projects/${projectId}/ai/history?page=${page}&limit=${limit}`,
    ),
};
