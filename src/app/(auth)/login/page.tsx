'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api/client';
import { useAuth } from '@/providers/auth-provider';
import { Role } from '@/types';

const DEMO_ROLES: Array<{ role: Role; label: string; hint: string }> = [
  { role: Role.ADMIN, label: 'Admin', hint: 'Full clinic & permission control' },
  { role: Role.DENTIST, label: 'Dentist', hint: 'Clinical charting & plans' },
  { role: Role.RECEPTIONIST, label: 'Receptionist', hint: 'Booking & billing' },
  { role: Role.USER, label: 'User', hint: 'Standard user role' },
];

export default function LoginPage() {
  const { login, demoLogin } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: Role) => {
    setError(null);
    setSubmitting(true);
    try {
      await demoLogin(role);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Demo login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Sign in to Dental Clinic
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Access appointments, patient records, and clinic settings
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="email"
              label="Email"
              type="email"
              required
              placeholder="admin@dentalclinic.local"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              id="password"
              label="Password"
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {error && (
              <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                {error}
              </div>
            )}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-slate-500">
            New user?{' '}
            <Link href="/register" className="font-medium text-teal-600 hover:underline">
              Create an account
            </Link>
          </p>
        </Card>

        <Card>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Development Demo Logins
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ROLES.map((item) => (
              <button
                key={item.role}
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin(item.role)}
                className="rounded-lg border border-slate-200 p-2.5 text-left transition hover:border-teal-500 hover:bg-teal-50/40 dark:border-slate-800 dark:hover:bg-teal-950/30"
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.label}
                </p>
                <p className="text-xs text-slate-500">{item.hint}</p>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
