'use client';

import { useCreateProject, useProjects } from '@/lib/hooks/use-kaneai';
import { useState } from 'react';

interface ProjectSelectorProps {
  value: string | null;
  onChange: (projectId: string) => void;
}

export function ProjectSelector({ value, onChange }: ProjectSelectorProps) {
  const { data: projects, isLoading } = useProjects();
  const createProject = useCreateProject();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');

  const handleCreate = async () => {
    if (!name.trim()) return;
    const project = await createProject.mutateAsync({ name: name.trim() });
    onChange(project.id);
    setName('');
    setShowCreate(false);
  };

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-[240px] flex-1">
        <label className="mb-1 block text-sm font-medium">Project</label>
        <select
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={isLoading}
        >
          <option value="">Select project...</option>
          {projects?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {!showCreate ? (
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted"
        >
          + New Project
        </button>
      ) : (
        <div className="flex gap-2">
          <input
            className="rounded-md border border-border px-3 py-2 text-sm"
            placeholder="Project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            type="button"
            onClick={handleCreate}
            disabled={createProject.isPending}
            className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(false)}
            className="rounded-md border border-border px-3 py-2 text-sm"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
