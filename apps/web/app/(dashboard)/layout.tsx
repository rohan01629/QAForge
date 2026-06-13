import Link from 'next/link';

const navItems = [
  { href: '/dashboard', label: 'Overview' },
  { href: '/projects', label: 'Projects' },
  { href: '/ai', label: 'AI Studio' },
  { href: '/executions', label: 'Executions' },
  { href: '/reports', label: 'Reports' },
] as const;

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen">
      <aside className="w-64 border-r border-border p-6">
        <div className="mb-8">
          <h2 className="text-lg font-bold">QAForge</h2>
          <p className="text-xs text-muted-foreground">Internal QA Platform</p>
        </div>
        <nav className="space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-md px-3 py-2 text-sm hover:bg-muted"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
