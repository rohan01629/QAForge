'use client';

import { RequireAuth } from '@/components/features/auth/require-auth';
import { useAuth } from '@/lib/providers/auth-provider';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const navItems = [
  { href: '/dashboard', label: 'Overview' },
  { href: '/projects', label: 'Projects' },
  { href: '/ai', label: 'AI Studio' },
  { href: '/executions', label: 'Execution Center' },
  { href: '/reports', label: 'Reports' },
] as const;

function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const router = useRouter();

  const onLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-64 flex-col border-r border-border p-6">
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
        <div className="mt-auto space-y-3 border-t border-border pt-4">
          {user && (
            <div className="px-1">
              <p className="truncate text-sm font-medium">
                {user.firstName} {user.lastName}
              </p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="w-full rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-muted"
          >
            Sign out
          </button>
        </div>
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <RequireAuth>
      <DashboardShell>{children}</DashboardShell>
    </RequireAuth>
  );
}
