'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api/client';
import { authApi } from '@/lib/api/endpoints';

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<'register' | 'verify'>('register');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [devToken, setDevToken] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await authApi.register({ email, password, fullName });
      setMessage(res.message);
      if (res.devVerificationToken) {
        setDevToken(res.devVerificationToken);
        setToken(res.devVerificationToken);
      }
      setStep('verify');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await authApi.verifyEmail({ email, token });
      router.push('/login');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {step === 'register' ? 'Create Account' : 'Verify Your Email'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {step === 'register'
              ? 'Register with email and password'
              : `Enter the verification token sent to ${email}`}
          </p>
        </div>

        <Card>
          {step === 'register' ? (
            <form onSubmit={handleRegister} className="space-y-4">
              <Input
                id="fullName"
                label="Full Name"
                required
                placeholder="John Doe"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Input
                id="email"
                label="Email"
                type="email"
                required
                placeholder="john@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                id="password"
                label="Password (min 8 characters)"
                type="password"
                minLength={8}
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
                {submitting ? 'Creating account...' : 'Sign up'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerify} className="space-y-4">
              {message && (
                <div className="rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  {message}
                </div>
              )}
              {devToken && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
                  Dev verification token prefilled: <code className="break-all">{devToken}</code>
                </div>
              )}
              <Input
                id="token"
                label="Verification Token"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
              {error && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                  {error}
                </div>
              )}
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? 'Verifying...' : 'Verify Email & Continue'}
              </Button>
            </form>
          )}

          <p className="mt-4 text-center text-sm text-slate-500">
            Already verified?{' '}
            <Link href="/login" className="font-medium text-teal-600 hover:underline">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
