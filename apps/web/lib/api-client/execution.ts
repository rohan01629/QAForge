import type {
  CreateExecutionResponseDto,
  ExecutionFrameworkOptionDto,
  ExecutionJobDetailDto,
  ExecutionJobSummaryDto,
  ExecutionLogDto,
  PaginatedResponse,
} from '@qaforge/shared';
import { getAccessToken } from '@/lib/auth/session';
import { apiClient } from './index';

export const executionApi = {
  listFrameworks: () =>
    apiClient.get<ExecutionFrameworkOptionDto[]>('/execution/frameworks'),

  create: async (
    projectId: string,
    input: {
      file?: File | null;
      sourceUrl?: string;
      name: string;
      framework: string;
      environment: string;
      baseUrl?: string;
      browser: string;
      headless: boolean;
      extraArgs?: string;
      mode?: 'scripted' | 'explore';
      exploreConfig?: {
        maxSteps?: number;
        maxDepth?: number;
        seedGoals?: string[];
        allowCheckout?: boolean;
        strategy?: 'happy_path' | 'negative' | 'mixed';
      };
      authUsername?: string;
      authPassword?: string;
    },
  ) => {
    const form = new FormData();
    if (input.file) form.append('file', input.file);
    if (input.sourceUrl) form.append('sourceUrl', input.sourceUrl);
    form.append('name', input.name);
    form.append('framework', input.framework);
    form.append('environment', input.environment);
    if (input.baseUrl) form.append('baseUrl', input.baseUrl);
    form.append('browser', input.browser);
    form.append('headless', String(input.headless));
    if (input.extraArgs) form.append('extraArgs', input.extraArgs);
    if (input.mode) form.append('mode', input.mode);
    if (input.exploreConfig) {
      form.append('exploreConfig', JSON.stringify(input.exploreConfig));
    }
    if (input.authUsername) form.append('authUsername', input.authUsername);
    if (input.authPassword) form.append('authPassword', input.authPassword);

    const base =
      process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/v1';
    const access = getAccessToken();
    const response = await fetch(`${base}/projects/${projectId}/executions`, {
      method: 'POST',
      headers: access ? { Authorization: `Bearer ${access}` } : undefined,
      body: form,
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      const message = (error as { message?: string | string[] }).message;
      throw new Error(
        Array.isArray(message)
          ? message.join(', ')
          : message ?? `API error: ${response.status}`,
      );
    }
    return response.json() as Promise<CreateExecutionResponseDto>;
  },

  list: (projectId: string, page = 1, limit = 20) =>
    apiClient.get<PaginatedResponse<ExecutionJobSummaryDto>>(
      `/projects/${projectId}/executions?page=${page}&limit=${limit}`,
    ),

  get: (jobId: string) =>
    apiClient.get<ExecutionJobDetailDto>(`/executions/${jobId}`),

  logs: (jobId: string, fromSequence = 0) =>
    apiClient.get<ExecutionLogDto[]>(
      `/executions/${jobId}/logs?fromSequence=${fromSequence}`,
    ),

  cancel: (jobId: string) =>
    apiClient.post<{ success: boolean }>(`/executions/${jobId}/cancel`),

  downloadHtmlReport: async (jobId: string) => {
    const base =
      process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/v1';
    const access = getAccessToken();
    const response = await fetch(`${base}/executions/${jobId}/report/html`, {
      headers: access ? { Authorization: `Bearer ${access}` } : undefined,
    });
    if (!response.ok) {
      throw new Error('HTML report not available');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report-${jobId}.html`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
