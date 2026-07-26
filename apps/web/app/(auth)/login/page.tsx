import { LoginForm } from '@/components/features/auth/login-form';
import Link from 'next/link';

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="w-full max-w-md space-y-6 rounded-lg border border-border p-8">
        <div>
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
            ← QAForge
          </Link>
          <h1 className="mt-2 text-2xl font-bold">Sign In</h1>
          <p className="text-sm text-muted-foreground">
            Access your projects and AI Studio
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
