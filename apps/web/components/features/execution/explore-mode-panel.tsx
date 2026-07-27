'use client';

export type ExploreModeOptions = {
  maxSteps: number;
  maxDepth: number;
  seedGoalsText: string;
  allowCheckout: boolean;
  strategy: 'happy_path' | 'negative' | 'mixed';
};

type Props = {
  value: ExploreModeOptions;
  onChange: (next: ExploreModeOptions) => void;
};

export function ExploreModePanel({ value, onChange }: Props) {
  return (
    <div className="lg:col-span-2 space-y-3 rounded-md border border-border bg-muted/20 p-4">
      <div>
        <p className="text-sm font-medium">AI Explore options</p>
        <p className="text-xs text-muted-foreground">
          Works on any authorized App URL: sign in (if needed), then browse
          nav/forms/search. Not tied to one product. Bot-walled sites may block
          automation; staging URLs work best.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">Max steps</label>
          <input
            type="number"
            min={5}
            max={200}
            value={value.maxSteps}
            onChange={(e) =>
              onChange({ ...value, maxSteps: Number(e.target.value) || 40 })
            }
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Max depth</label>
          <input
            type="number"
            min={1}
            max={20}
            value={value.maxDepth}
            onChange={(e) =>
              onChange({ ...value, maxDepth: Number(e.target.value) || 5 })
            }
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Strategy</label>
          <select
            value={value.strategy}
            onChange={(e) =>
              onChange({
                ...value,
                strategy: e.target.value as ExploreModeOptions['strategy'],
              })
            }
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="happy_path">Happy path</option>
            <option value="negative">Negative / empty</option>
            <option value="mixed">Mixed</option>
          </select>
        </div>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input
            type="checkbox"
            checked={value.allowCheckout}
            onChange={(e) =>
              onChange({ ...value, allowCheckout: e.target.checked })
            }
          />
          Allow checkout / payment actions
        </label>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium">
            Goals (optional, one per line)
          </label>
          <textarea
            value={value.seedGoalsText}
            onChange={(e) =>
              onChange({ ...value, seedGoalsText: e.target.value })
            }
            rows={3}
            placeholder={'Book a hotel in Agra\nOpen search results'}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
      </div>
    </div>
  );
}
