'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { kaneaiApi } from '../api-client/kaneai';
import { sleep } from '@qaforge/shared';
import { AiRequestStatus, GenerationCountMode, TestCaseCoverageDepth } from '@qaforge/shared';

export function useProjects() {
  return useQuery({
    queryKey: ['projects'],
    queryFn: () => kaneaiApi.listProjects(),
  });
}

export function useTestCases(projectId: string | null) {
  return useQuery({
    queryKey: ['test-cases', projectId],
    queryFn: () => kaneaiApi.listTestCases(projectId!),
    enabled: !!projectId,
  });
}

export function useAiHistory(projectId: string | null) {
  return useQuery({
    queryKey: ['ai-history', projectId],
    queryFn: () => kaneaiApi.getHistory(projectId!),
    enabled: !!projectId,
  });
}

const POLL_INTERVAL_MS = 2000;
/** Local llama3 on CPU can take 5–10+ minutes for large prompts. */
const MAX_POLL_ATTEMPTS = 450;

async function pollAiRequest(id: string) {
  for (let i = 0; i < MAX_POLL_ATTEMPTS; i++) {
    const result = await kaneaiApi.getAiRequest(id);
    if (result.status === AiRequestStatus.COMPLETED) {
      return result;
    }
    if (result.status === AiRequestStatus.FAILED) {
      throw new Error(result.errorMessage ?? 'AI generation failed');
    }
    await sleep(POLL_INTERVAL_MS);
  }
  throw new Error(
    'AI generation timed out after 15 minutes. Check the History tab — it may still complete on the server.',
  );
}

export function useGenerateTestCases(projectId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      userStory: string;
      acceptanceCriteria: string[];
      businessRequirements?: string;
      model?: string;
      coverageDepth?: TestCaseCoverageDepth;
      countMode?: GenerationCountMode;
      targetCount?: number;
    }) => {
      if (!projectId) throw new Error('Select a project first');
      const initiated = await kaneaiApi.generateTestCases(projectId, body);
      return pollAiRequest(initiated.aiRequestId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['test-cases', projectId] });
      queryClient.invalidateQueries({ queryKey: ['ai-history', projectId] });
    },
  });
}

export function useGeneratePlaywright(projectId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      testCaseIds: string[];
      baseUrl: string;
      name?: string;
    }) => {
      if (!projectId) throw new Error('Select a project first');
      const initiated = await kaneaiApi.generatePlaywright(projectId, body);
      return pollAiRequest(initiated.aiRequestId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-history', projectId] });
    },
  });
}

export function useGenerateAutomationScript(projectId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      tool: string;
      language: string;
      testCases: Array<{
        testCaseId: string;
        title: string;
        precondition?: string;
        steps: string[];
        expectedResult: string;
        testData?: string;
      }>;
      model?: string;
    }) => {
      if (!projectId) throw new Error('Select a project first');
      const initiated = await kaneaiApi.generateAutomationScript(
        projectId,
        body,
      );
      return pollAiRequest(initiated.aiRequestId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-history', projectId] });
    },
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; description?: string }) =>
      kaneaiApi.createProject(data.name, data.description),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects'] }),
  });
}
