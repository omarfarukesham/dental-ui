'use client';

import { CalendarCheck, FileText, LogOut, MessageSquareQuote, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/providers/auth-provider';

interface PatientSession {
  name: string;
  contact: string;
  signedInAt: string;
}

const SAMPLE_QUOTES = [
  {
    id: 'QR-2041',
    service: 'Dental implant & crown consultation',
    submittedAt: '2026-12-03',
    status: 'quoted' as const,
    estimatedAmount: 1950,
    dentistNote: 'Includes 3D scan, implant placement (tooth 16), and porcelain crown.',
  },
  {
    id: 'QR-2038',
    service: 'Simple Tooth Extraction',
    submittedAt: '2026-12-04',
    status: 'in_review' as const,
    estimatedAmount: null,
    dentistNote: 'Dr. Sarah Ahmed is reviewing your attached X-ray.',
  },
];

const SAMPLE_APPOINTMENTS = [
  {
    id: 'APT-1092',
    service: 'Routine Checkup & Cleaning',
    date: '2026-12-06',
    time: '10:00 AM',
    dentist: 'Dr. Sarah Ahmed',
    chair: 'Chair 1 - General',
    status: 'confirmed' as const,
  },
  {
    id: 'APT-1044',
    service: 'Teeth Whitening Consultation',
    date: '2026-11-18',
    time: '02:30 PM',
    dentist: 'Dr. Daniel Moore',
    chair: 'Chair 2 - Hygiene',
    status: 'completed' as const,
  },
];

export default function PatientPortalPage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [session, setSession] = useState<PatientSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem('dental_patient_session');
    if (raw) {
      try {
        setSession(JSON.parse(raw) as PatientSession);
      } catch {
        localStorage.removeItem('dental_patient_session');
      }
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready && !user && !session) {
      router.replace('/login');
    }
  }, [ready, user, session, router]);

  const handleSignOut = async () => {
    localStorage.removeItem('dental_patient_session');
    if (user) {
      await logout();
    }
    router.push('/login');
  };

  if (!ready || (!user && !session)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#F4F8F9] text-sm text-slate-500">
        Loading your patient portal...
      </div>
    );
  }

  const displayName = user?.fullName ?? session?.name ?? 'Patient';
  const displayContact = user?.email ?? session?.contact ?? '';

  return (
    <div className="bg-[#F4F8F9] py-10 sm:py-14">
      <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
        {/* Portal Header */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center rounded-full bg-[#DCEEEF] px-3 py-1 text-[11px] font-semibold text-[#0D7377]">
              Patient Portal
            </span>
            <h1 className="mt-2 font-serif text-2xl font-semibold text-[#0B2D36] sm:text-3xl">
              Welcome, {displayName}
            </h1>
            {displayContact && (
              <p className="mt-0.5 text-xs text-slate-500">Signed in with {displayContact}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/quote"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#0D7377]/40 bg-white px-4 py-2 text-xs font-semibold text-[#0D7377] transition hover:bg-teal-50"
            >
              <Plus className="h-3.5 w-3.5" />
              New quote
            </Link>
            <Link
              href="/book"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0D7377] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0B6164]"
            >
              <CalendarCheck className="h-3.5 w-3.5" />
              Book visit
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>

        {/* Quotes & Appointments Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Quote Requests Status */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquareQuote className="h-4 w-4 text-[#0D7377]" />
                <h2 className="font-serif text-xl font-semibold text-[#0B2D36]">
                  My quote requests
                </h2>
              </div>
              <span className="text-xs text-slate-400">{SAMPLE_QUOTES.length} requests</span>
            </div>

            <div className="space-y-3">
              {SAMPLE_QUOTES.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200/80 bg-[#F9FCFC] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#0D7377]">{q.id}</p>
                      <h3 className="mt-0.5 text-sm font-bold text-[#0B2D36]">{q.service}</h3>
                    </div>
                    <Badge tone={q.status === 'quoted' ? 'teal' : 'blue'}>
                      {q.status === 'quoted' ? 'Quoted' : 'In review'}
                    </Badge>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{q.dentistNote}</p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-xs">
                    <span className="text-slate-400">Submitted {q.submittedAt}</span>
                    {q.estimatedAmount !== null ? (
                      <span className="font-bold text-[#0B2D36]">
                        Estimate: ${q.estimatedAmount.toLocaleString()}
                      </span>
                    ) : (
                      <span className="font-medium text-amber-600">Estimate pending</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Appointments Status */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#0D7377]" />
                <h2 className="font-serif text-xl font-semibold text-[#0B2D36]">
                  My appointments
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                {SAMPLE_APPOINTMENTS.length} appointments
              </span>
            </div>

            <div className="space-y-3">
              {SAMPLE_APPOINTMENTS.map((apt) => (
                <div
                  key={apt.id}
                  className="rounded-xl border border-slate-200/80 bg-[#F9FCFC] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#0D7377]">{apt.id}</p>
                      <h3 className="mt-0.5 text-sm font-bold text-[#0B2D36]">{apt.service}</h3>
                    </div>
                    <Badge tone={apt.status === 'confirmed' ? 'teal' : 'neutral'}>
                      {apt.status}
                    </Badge>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                    <div>
                      <span className="text-slate-400">Date &amp; Time</span>
                      <p className="font-semibold text-[#0B2D36]">
                        {apt.date} · {apt.time}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Dentist &amp; Room</span>
                      <p className="font-semibold text-[#0B2D36]">
                        {apt.dentist} ({apt.chair})
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
