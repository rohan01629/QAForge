import { RegisterForm } from '@/components/features/auth/register-form';
import Link from 'next/link';

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="w-full max-w-md space-y-6 rounded-lg border border-border p-8">
        <div>
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
            ← QAForge
          </Link>
          <h1 className="mt-2 text-2xl font-bold">Create Account</h1>
          <p className="text-sm text-muted-foreground">
            Sign up to get your own projects and workspace
          </p>
        </div>
        <RegisterForm />
      </div>
    </main>
  );
}
