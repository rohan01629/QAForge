import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">QAForge</h1>
        <p className="mt-2 text-muted-foreground">
          Enterprise AI-powered QA platform
        </p>
      </div>

      <div className="flex gap-4">
        <Link
          href="/login"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Sign In
        </Link>
        <Link
          href="/register"
          className="rounded-md border border-border px-4 py-2 text-sm font-medium"
        >
          Create Account
        </Link>
      </div>
    </main>
  );
}
