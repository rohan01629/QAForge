'use client';

import { AiHistoryPanel } from '@/components/features/ai/ai-history';
import { AiTabs, type AiTab } from '@/components/features/ai/ai-tabs';
import { AutomationScriptGenerator } from '@/components/features/ai/automation-script-generator';
import { ProjectSelector } from '@/components/features/ai/project-selector';
import { TestCaseResults } from '@/components/features/ai/test-case-results';
import { UserStoryForm } from '@/components/features/ai/user-story-form';
import type { AiRequestDetailDto } from '@qaforge/shared';
import { useEffect, useState } from 'react';

export default function AiStudioPage() {
  const [tab, setTab] = useState<AiTab>('generate');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<AiRequestDetailDto | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem('qaforge:projectId');
    if (stored) setProjectId(stored);
  }, []);

  useEffect(() => {
    if (projectId) localStorage.setItem('qaforge:projectId', projectId);
  }, [projectId]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">AI Studio</h1>
        <p className="text-muted-foreground">
          KaneAI — generate test cases and multi-tool automation scripts from user stories
        </p>
      </div>

      <ProjectSelector
        value={projectId}
        onChange={setProjectId}
      />

      <AiTabs active={tab} onChange={setTab} />

      {tab === 'generate' && (
        <div className="space-y-8">
          <UserStoryForm
            projectId={projectId}
            onComplete={setLastResult}
          />
          <TestCaseResults testCases={lastResult?.testCases ?? []} />
        </div>
      )}

      {tab === 'scripts' && (
        <AutomationScriptGenerator
          projectId={projectId}
          onComplete={setLastResult}
        />
      )}

      {tab === 'history' && <AiHistoryPanel projectId={projectId} />}
    </div>
  );
}
