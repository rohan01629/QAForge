'use client';

import { useAiHistory } from '@/lib/hooks/use-kaneai';
import { AiRequestStatus } from '@qaforge/shared';

interface AiHistoryPanelProps {
  projectId: string | null;
}

const statusColor: Record<AiRequestStatus, string> = {
  [AiRequestStatus.PENDING]: 'bg-yellow-100 text-yellow-800',
  [AiRequestStatus.PROCESSING]: 'bg-blue-100 text-blue-800',
  [AiRequestStatus.COMPLETED]: 'bg-green-100 text-green-800',
  [AiRequestStatus.FAILED]: 'bg-red-100 text-red-800',
};

export function AiHistoryPanel({ projectId }: AiHistoryPanelProps) {
  const { data, isLoading } = useAiHistory(projectId);

  if (!projectId) {
    return (
      <p className="text-sm text-muted-foreground">Select a project to view history.</p>
    );
  }

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading history...</p>;
  }

  if (!data?.data.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No AI generation history yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50">
          <tr>
            <th className="px-4 py-2 text-left">Type</th>
            <th className="px-4 py-2 text-left">Status</th>
            <th className="px-4 py-2 text-left">Model</th>
            <th className="px-4 py-2 text-left">Test Cases</th>
            <th className="px-4 py-2 text-left">Scripts</th>
            <th className="px-4 py-2 text-left">Duration</th>
            <th className="px-4 py-2 text-left">Created</th>
          </tr>
        </thead>
        <tbody>
          {data.data.map((item) => (
            <tr key={item.id} className="border-t border-border">
              <td className="px-4 py-2">{item.type.replace(/_/g, ' ')}</td>
              <td className="px-4 py-2">
                <span
                  className={`rounded px-2 py-0.5 text-xs ${statusColor[item.status]}`}
                >
                  {item.status}
                </span>
              </td>
              <td className="px-4 py-2 font-mono text-xs">{item.model}</td>
              <td className="px-4 py-2">{item.testCaseCount}</td>
              <td className="px-4 py-2">{item.scriptCount}</td>
              <td className="px-4 py-2">
                {item.latencyMs ? `${(item.latencyMs / 1000).toFixed(1)}s` : '—'}
              </td>
              <td className="px-4 py-2 text-muted-foreground">
                {new Date(item.createdAt).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
