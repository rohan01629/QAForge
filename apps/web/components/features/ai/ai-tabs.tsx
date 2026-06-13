'use client';

import { cn } from '@/lib/utils';

const tabs = [
  { id: 'generate', label: 'Generate Test Cases' },
  { id: 'playwright', label: 'Playwright Scripts' },
  { id: 'history', label: 'History' },
] as const;

export type AiTab = (typeof tabs)[number]['id'];

interface AiTabsProps {
  active: AiTab;
  onChange: (tab: AiTab) => void;
}

export function AiTabs({ active, onChange }: AiTabsProps) {
  return (
    <div className="flex gap-1 rounded-lg border border-border bg-muted/30 p-1">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={cn(
            'rounded-md px-4 py-2 text-sm font-medium transition-colors',
            active === tab.id
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
