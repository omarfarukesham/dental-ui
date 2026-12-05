'use client';

import { ShieldCheck, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api/client';
import { useAuth } from '@/providers/auth-provider';
import { Role } from '@/types';

type LoginTab = 'patient' | 'admin';

const DEMO_ROLES: Array<{ role: Role; label: string; hint: string }> = [
  { role: Role.ADMIN, label: 'Admin', hint: 'Full clinic & permission control' },
  { role: Role.DENTIST, label: 'Dentist', hint: 'Clinical charting & plans' },
  { role: Role.RECEPTIONIST, label: 'Receptionist', hint: 'Booking & billing' },
  { role: Role.USER, label: 'Patient User', hint: 'Patient portal view' },
];

export default function LoginPage() {
  const { login, demoLogin } = useAuth();
  const router = useRouter();

  const [tab, setTab] = useState<LoginTab>('patient');

  // Patient tab state
  const [patientIdentifier, setPatientIdentifier] = useState('');
  const [patientPassword, setPatientPassword] = useState('');

  // Admin/Staff tab state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePatientSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const identifier = patientIdentifier.trim();
    if (!identifier) {
      setError('Please enter your phone number or email.');
      return;
    }

    setSubmitting(true);
    try {
      // If patient entered an email + password, try real auth first;
      // otherwise fall back cleanly to the Patient Portal preview session until patient API is wired.
      if (identifier.includes('@') && patientPassword) {
        try {
          await login(identifier, patientPassword);
          router.push('/patient-portal');
          return;
        } catch {
          // Fall through to preview session if backend patient account isn't seeded yet
        }
      }

      localStorage.setItem(
        'dental_patient_session',
        JSON.stringify({
          name: identifier.includes('@') ? identifier.split('@')[0] : 'Nabila Rahman',
          contact: identifier,
          signedInAt: new Date().toISOString(),
        }),
      );
      router.push('/patient-portal');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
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
      router.push(role === Role.USER ? '/patient-portal' : '/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Demo login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F8F9] text-slate-900">
      {/* Slim Top Bar matching Public Landing */}
      <header className="border-b border-slate-200/70 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-[#0B2D36]">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0D7377] text-xs font-bold text-white">
              BD
            </span>
            <span className="text-base tracking-tight">Brightwell Dental</span>
          </Link>
          <Link
            href="/"
            className="text-xs font-semibold text-[#0D7377] hover:underline"
          >
            ← Back to home
          </Link>
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCEEEF] px-3 py-1 text-[11px] font-semibold text-[#0D7377]">
              {tab === 'patient' ? 'Patient Portal' : 'Clinic Staff Portal'}
            </span>
            <h1 className="mt-3 font-serif text-3xl font-semibold text-[#0B2D36] sm:text-4xl">
              {tab === 'patient' ? 'Check your quotes & visits' : 'Staff & Admin sign in'}
            </h1>
            <p className="mt-1.5 text-xs text-slate-500 sm:text-sm">
              {tab === 'patient'
                ? 'View your quote estimates, dental status, and upcoming appointments.'
                : 'Access clinic calendar, patient charts, queue, and billing.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-lg sm:p-7">
            {/* Patient / Admin Tab Switcher (Default: Patient) */}
            <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('patient');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                  tab === 'patient'
                    ? 'bg-white text-[#0B2D36] shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <UserRound className="h-3.5 w-3.5" />
                Patient Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('admin');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                  tab === 'admin'
                    ? 'bg-white text-[#0B2D36] shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Login
              </button>
            </div>

            {tab === 'patient' ? (
              <form onSubmit={handlePatientSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label
                    htmlFor="patientIdentifier"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Phone number or Email
                  </label>
                  <input
                    id="patientIdentifier"
                    type="text"
                    required
                    placeholder="+1 555 010 4477 or you@example.com"
                    value={patientIdentifier}
                    onChange={(e) => setPatientIdentifier(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="patientPassword"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password or Access Code
                  </label>
                  <input
                    id="patientPassword"
                    type="password"
                    placeholder="Optional for preview"
                    value={patientPassword}
                    onChange={(e) => setPatientPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-[#0D7377] py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0B6164] disabled:opacity-60 sm:text-sm"
                >
                  {submitting ? 'Opening portal...' : 'View my quotes & appointments'}
                </button>

                <p className="text-center text-xs text-slate-500">
                  Need a new quote or visit?{' '}
                  <Link href="/quote" className="font-semibold text-[#0D7377] hover:underline">
                    Request a quote
                  </Link>
                </p>
              </form>
            ) : (
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label htmlFor="email" className="block text-xs font-semibold text-slate-700">
                    Staff Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    placeholder="admin@dentalclinic.local"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-[#0D7377] py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0B6164] disabled:opacity-60 sm:text-sm"
                >
                  {submitting ? 'Signing in...' : 'Sign in to Dashboard'}
                </button>

                <p className="text-center text-xs text-slate-500">
                  New staff account?{' '}
                  <Link href="/register" className="font-semibold text-[#0D7377] hover:underline">
                    Register here
                  </Link>
                </p>
              </form>
            )}
          </div>

          {tab === 'admin' && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Development Demo Logins
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ROLES.map((item) => (
                  <button
                    key={item.role}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoLogin(item.role)}
                    className="rounded-xl border border-slate-200 p-2.5 text-left transition hover:border-[#0D7377] hover:bg-teal-50/40"
                  >
                    <p className="text-xs font-semibold text-[#0B2D36]">{item.label}</p>
                    <p className="text-[11px] text-slate-500">{item.hint}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
