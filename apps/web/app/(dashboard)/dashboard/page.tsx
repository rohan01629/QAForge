export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Overview — metrics and recent activity (Phase 2)
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {['Projects', 'AI Requests', 'Executions'].map((card) => (
          <div
            key={card}
            className="rounded-lg border border-border p-6"
          >
            <p className="text-sm text-muted-foreground">{card}</p>
            <p className="mt-2 text-2xl font-bold">—</p>
          </div>
        ))}
      </div>
    </div>
  );
}
