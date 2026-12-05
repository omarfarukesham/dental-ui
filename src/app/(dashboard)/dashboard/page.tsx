'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Clock,
  DollarSign,
  MessageSquare,
  Plus,
  Search,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import { NewAppointmentModal } from '@/components/queue/new-appointment-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  appointmentsApi,
  billingApi,
  clinicApi,
  inboxApi,
  patientsApi,
} from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { AppointmentItem, AppointmentStatus, ModuleName, Role } from '@/types';

const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];
const ROW_HEIGHT = 56; // px per hour

const AVATAR_COLORS = [
  'bg-rose-600',
  'bg-teal-600',
  'bg-sky-600',
  'bg-emerald-600',
  'bg-violet-600',
  'bg-amber-600',
];

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .slice(0, 2)
    .join('');
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatMoney(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

function formatHourLabel(hour: number): string {
  if (hour === 12) return '12 pm';
  if (hour > 12) return `${hour - 12} pm`;
  return `${hour} am`;
}

function statusBlockStyle(status: AppointmentStatus): string {
  switch (status) {
    case AppointmentStatus.CHECKED_IN:
      return 'border-l-4 border-l-amber-500 border border-amber-200 bg-amber-50 text-slate-900';
    case AppointmentStatus.CONFIRMED:
      return 'border-l-4 border-l-teal-600 border border-teal-200 bg-teal-50/80 text-slate-900';
    case AppointmentStatus.COMPLETED:
      return 'border border-slate-200 bg-slate-100 text-slate-700';
    case AppointmentStatus.BOOKED:
      return 'border border-dashed border-slate-300 bg-white text-slate-800';
    default:
      return 'border-l-4 border-l-rose-500 border border-rose-200 bg-rose-50 text-slate-900';
  }
}

export default function DashboardPage() {
  const { user, permissions, hasModuleAccess } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  const isStaff = Boolean(user && user.role !== Role.USER);
  const canViewAppointments = isStaff && hasModuleAccess(ModuleName.APPOINTMENTS, 'view');
  const canViewBilling = isStaff && hasModuleAccess(ModuleName.BILLING, 'view');
  const canViewPatients = isStaff && hasModuleAccess(ModuleName.PATIENTS, 'view');

  const [searchQuery, setSearchQuery] = useState('');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const formattedToday = useMemo(
    () =>
      new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    [],
  );

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
    enabled: isStaff,
  });

  const { data: chairs = [] } = useQuery({
    queryKey: ['chairs'],
    queryFn: () => clinicApi.getChairs(false),
    enabled: isStaff,
  });

  const { data: todaySchedule } = useQuery({
    queryKey: ['appointments', 'dashboard-today', todayStr],
    queryFn: () =>
      appointmentsApi.listRange({
        start: `${todayStr}T00:00:00.000Z`,
        end: `${todayStr}T23:59:59.999Z`,
      }),
    enabled: canViewAppointments,
  });

  const { data: quotes = [] } = useQuery({
    queryKey: ['inbox', 'quotes'],
    queryFn: inboxApi.listQuotes,
    enabled: canViewAppointments,
  });

  const { data: revenueSummary } = useQuery({
    queryKey: ['billing', 'summary'],
    queryFn: billingApi.getRevenueReport,
    enabled: canViewBilling,
  });

  const { data: invoicesPage } = useQuery({
    queryKey: ['billing', 'invoices', 'dashboard'],
    queryFn: () => billingApi.listInvoices(1, 50),
    enabled: canViewBilling,
  });

  const { data: patientsPage } = useQuery({
    queryKey: ['patients', 'dashboard-preview'],
    queryFn: () => patientsApi.list({ page: 1, limit: 1 }),
    enabled: canViewPatients,
  });

  const currency = settings?.currency ?? 'USD';

  const activeAppointments = useMemo(
    () =>
      (todaySchedule?.appointments ?? []).filter(
        (a) => a.status !== AppointmentStatus.CANCELLED && a.status !== AppointmentStatus.NO_SHOW,
      ),
    [todaySchedule],
  );

  const confirmedCount = useMemo(
    () => activeAppointments.filter((a) => a.status === AppointmentStatus.CONFIRMED).length,
    [activeAppointments],
  );

  const inChairCount = useMemo(
    () => activeAppointments.filter((a) => a.status === AppointmentStatus.CHECKED_IN).length,
    [activeAppointments],
  );

  const newQuotes = useMemo(() => quotes.filter((q) => q.status === 'new'), [quotes]);

  const nextPatientAppt: AppointmentItem | null = useMemo(() => {
    const sorted = [...activeAppointments].sort(
      (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    );
    return (
      sorted.find((a) => a.status === AppointmentStatus.CHECKED_IN) ??
      sorted.find(
        (a) =>
          a.status === AppointmentStatus.CONFIRMED || a.status === AppointmentStatus.BOOKED,
      ) ??
      sorted[0] ??
      null
    );
  }, [activeAppointments]);

  const unpaidInvoices = useMemo(
    () => (invoicesPage?.items ?? []).filter((inv) => inv.balanceDue > 0).slice(0, 3),
    [invoicesPage],
  );

  const weeklyRevenueBars = useMemo(() => {
    const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const buckets = new Array(7).fill(0);
    for (const inv of invoicesPage?.items ?? []) {
      const day = new Date(inv.issuedAt).getDay();
      buckets[day] += inv.totalAmount;
    }
    const maxVal = Math.max(...buckets, 1);
    const todayDay = new Date().getDay();
    const ordered = [6, 0, 1, 2, 3, 4, 5]; // Sat..Fri like the reference design
    return ordered.map((dayIdx) => ({
      label: labels[dayIdx],
      amount: buckets[dayIdx],
      pct: Math.max(14, Math.round((buckets[dayIdx] / maxVal) * 100)),
      isToday: dayIdx === todayDay,
    }));
  }, [invoicesPage]);

  const visibleChairs = useMemo(() => chairs.slice(0, 4), [chairs]);

  const previewPatientName = useMemo(() => {
    if (nextPatientAppt?.patientId && typeof nextPatientAppt.patientId === 'object') {
      return nextPatientAppt.patientId.fullName;
    }
    return patientsPage?.items?.[0]?.fullName ?? 'Patient Chart';
  }, [nextPatientAppt, patientsPage]);

  const previewPatientId = useMemo(() => {
    if (nextPatientAppt?.patientId) {
      return typeof nextPatientAppt.patientId === 'string'
        ? nextPatientAppt.patientId
        : nextPatientAppt.patientId._id;
    }
    return patientsPage?.items?.[0]?._id ?? null;
  }, [nextPatientAppt, patientsPage]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      router.push('/patients');
      return;
    }
    router.push(`/patients?search=${encodeURIComponent(q)}`);
  };

  if (!isStaff) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {getGreeting()}, {user?.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">Signed in as {user?.role}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">User Account Ready</h2>
          <p className="mt-1 text-sm text-slate-500">
            Your account is verified. An administrator can assign module permissions or staff roles
            from Settings.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(permissions)
              .filter(([, access]) => access.view || access.edit)
              .map(([mod]) => (
                <Badge key={mod} tone="teal">
                  {mod}
                </Badge>
              ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Greeting & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {getGreeting()}, {user?.fullName}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {formattedToday} · {activeAppointments.length} appointments today, {inChairCount} chairs
            in use right now
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patients, invoices..."
              className="h-9 w-56 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </form>

          {canViewAppointments && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setBookingModalOpen(true)}
                className="h-9 bg-white text-xs"
              >
                Add walk-in
              </Button>
              <Button
                size="sm"
                onClick={() => setBookingModalOpen(true)}
                className="h-9 bg-[#0D7377] text-xs text-white hover:bg-[#0B6164]"
              >
                <Plus className="h-3.5 w-3.5" />
                New appointment
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-900">{activeAppointments.length}</p>
            <p className="text-xs text-slate-500">Appointments today</p>
            <p className="mt-0.5 text-[11px] font-medium text-teal-700">
              {confirmedCount} confirmed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-900">{newQuotes.length}</p>
            <p className="text-xs text-slate-500">New quote requests</p>
            <p className="mt-0.5 text-[11px] font-medium text-amber-600">
              {quotes.length} total in inbox
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
            <DollarSign className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-900">
              {formatMoney(revenueSummary?.totalCollected ?? 0, currency)}
            </p>
            <p className="text-xs text-slate-500">Collected revenue</p>
            <p className="mt-0.5 text-[11px] font-medium text-teal-700">
              {revenueSummary?.invoiceCount ?? 0} total invoices
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-900">
              {formatMoney(revenueSummary?.totalOutstanding ?? 0, currency)}
            </p>
            <p className="text-xs text-slate-500">Outstanding balances</p>
            <p className="mt-0.5 text-[11px] font-medium text-amber-600">
              {revenueSummary?.unpaidOrPartialCount ?? 0} invoices unpaid
            </p>
          </div>
        </div>
      </div>

      {/* Main Middle Section: Today by Chair + Right Widgets */}
      <div className="grid gap-5 xl:grid-cols-[1fr_330px]">
        {/* Left: Today by chair */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900">Today by chair</h2>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-teal-600" />
                Confirmed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-amber-400" />
                In chair
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-slate-300" />
                Completed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm border border-dashed border-slate-400" />
                Booked
              </span>
            </div>
          </div>

          {!visibleChairs.length ? (
            <div className="py-16 text-center text-xs text-slate-400">
              No active chairs configured. Add chairs in Settings to view the timeline.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[560px]">
                {/* Column headers */}
                <div
                  className="grid border-b border-slate-100 pb-2.5"
                  style={{
                    gridTemplateColumns: `52px repeat(${visibleChairs.length}, minmax(0, 1fr))`,
                  }}
                >
                  <div />
                  {visibleChairs.map((chair) => (
                    <div key={chair._id} className="px-2">
                      <p className="truncate text-xs font-semibold text-slate-800">{chair.name}</p>
                      <p className="truncate text-[11px] text-slate-400">
                        {chair.code} · {chair.room || 'Clinic'}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Time grid */}
                <div
                  className="relative grid"
                  style={{
                    gridTemplateColumns: `52px repeat(${visibleChairs.length}, minmax(0, 1fr))`,
                    height: `${HOURS.length * ROW_HEIGHT}px`,
                  }}
                >
                  {/* Hour labels */}
                  <div className="relative">
                    {HOURS.map((h, i) => (
                      <div
                        key={h}
                        style={{ top: `${i * ROW_HEIGHT}px`, height: `${ROW_HEIGHT}px` }}
                        className="absolute inset-x-0 pr-2 text-right text-[11px] text-slate-400"
                      >
                        <span className="-mt-2 block">{formatHourLabel(h)}</span>
                      </div>
                    ))}
                  </div>

                  {/* Chair columns */}
                  {visibleChairs.map((chair) => {
                    const chairAppts = activeAppointments.filter((a) => {
                      const cId = typeof a.chairId === 'string' ? a.chairId : a.chairId?._id;
                      return cId === chair._id;
                    });

                    return (
                      <div
                        key={chair._id}
                        className="relative border-l border-slate-100"
                      >
                        {HOURS.map((h, i) => (
                          <div
                            key={h}
                            style={{ top: `${i * ROW_HEIGHT}px`, height: `${ROW_HEIGHT}px` }}
                            className="border-b border-slate-100/80"
                          />
                        ))}

                        {chairAppts.map((appt) => {
                          const start = new Date(appt.startTime);
                          const end = new Date(appt.endTime);
                          const startHour = start.getUTCHours() + start.getUTCMinutes() / 60;
                          const endHour = end.getUTCHours() + end.getUTCMinutes() / 60;
                          const clampedStart = Math.max(9, Math.min(17.5, startHour));
                          const durationHrs = Math.max(0.5, endHour - clampedStart);
                          const topPx = (clampedStart - 9) * ROW_HEIGHT + 2;
                          const heightPx = Math.max(36, durationHrs * ROW_HEIGHT - 4);
                          const patientName =
                            typeof appt.patientId === 'object'
                              ? appt.patientId.fullName
                              : 'Patient';

                          return (
                            <Link
                              key={appt._id}
                              href="/calendar"
                              style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                              className={`absolute inset-x-1.5 overflow-hidden rounded-lg px-2.5 py-1.5 text-left transition hover:shadow-sm ${statusBlockStyle(appt.status)}`}
                            >
                              <p className="truncate text-xs font-semibold leading-tight">
                                {patientName}
                              </p>
                              <p className="truncate text-[11px] opacity-80">
                                {appt.reason || appt.status}
                              </p>
                            </Link>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Next in your chair + Quote requests */}
        <div className="flex flex-col gap-5">
          {/* Next in your chair */}
          <div className="rounded-xl bg-[#0D7377] p-5 text-white shadow-sm">
            <div className="flex items-center justify-between text-xs text-teal-100">
              <span className="font-semibold text-white">Next in your chair</span>
              <span>
                {nextPatientAppt
                  ? `${new Date(nextPatientAppt.startTime).toISOString().slice(11, 16)} UTC`
                  : 'No queue'}
              </span>
            </div>

            {nextPatientAppt ? (
              <>
                <div className="mt-4 flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-bold text-white">
                    {getInitials(
                      typeof nextPatientAppt.patientId === 'object'
                        ? nextPatientAppt.patientId.fullName
                        : 'PT',
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">
                      {typeof nextPatientAppt.patientId === 'object'
                        ? nextPatientAppt.patientId.fullName
                        : 'Patient'}
                    </p>
                    <p className="truncate text-xs text-teal-100">
                      {nextPatientAppt.reason || 'Consultation'} ·{' '}
                      {new Date(nextPatientAppt.startTime).toISOString().slice(11, 16)}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 capitalize text-white">
                    {nextPatientAppt.status}
                  </span>
                  {typeof nextPatientAppt.chairId === 'object' && nextPatientAppt.chairId && (
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-white">
                      {nextPatientAppt.chairId.name}
                    </span>
                  )}
                </div>

                <Link
                  href={
                    typeof nextPatientAppt.patientId === 'object'
                      ? `/patients/${nextPatientAppt.patientId._id}`
                      : '/queue'
                  }
                  className="mt-4 block w-full rounded-lg bg-white py-2 text-center text-xs font-semibold text-slate-900 transition hover:bg-teal-50"
                >
                  Open patient chart
                </Link>
              </>
            ) : (
              <div className="mt-4">
                <p className="text-xs text-teal-100">
                  No active appointments scheduled for today yet.
                </p>
                <Link
                  href="/queue"
                  className="mt-4 block w-full rounded-lg bg-white py-2 text-center text-xs font-semibold text-slate-900 transition hover:bg-teal-50"
                >
                  Open queue
                </Link>
              </div>
            )}
          </div>

          {/* Quote requests summary */}
          <div className="flex-1 rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Quote requests</h3>
              <Link href="/inbox" className="text-xs font-semibold text-teal-700 hover:underline">
                View all
              </Link>
            </div>

            {!quotes.length ? (
              <p className="py-6 text-center text-xs text-slate-400">No quote requests yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {quotes.slice(0, 4).map((q, idx) => (
                  <Link
                    key={q._id}
                    href="/inbox"
                    className="flex items-start gap-2.5 py-2.5 transition hover:bg-slate-50/80"
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${
                        AVATAR_COLORS[idx % AVATAR_COLORS.length]
                      }`}
                    >
                      {getInitials(q.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-slate-900">{q.name}</p>
                        <Badge
                          tone={
                            q.status === 'new'
                              ? 'amber'
                              : q.status === 'in_review'
                                ? 'blue'
                                : 'teal'
                          }
                        >
                          {q.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                        {q.serviceOfInterest} — {q.description}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom 3-Column Row: Revenue, Unpaid Invoices, Chart Preview */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Revenue this week */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Revenue this week</h3>
            <Link href="/billing" className="text-xs font-semibold text-teal-700 hover:underline">
              Full report
            </Link>
          </div>

          <div className="mt-3 flex items-baseline gap-6">
            <div>
              <p className="text-lg font-bold text-slate-900">
                {formatMoney(revenueSummary?.totalInvoiced ?? 0, currency)}
              </p>
              <p className="text-[11px] text-slate-500">Billed</p>
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900">
                {formatMoney(revenueSummary?.totalCollected ?? 0, currency)}
              </p>
              <p className="text-[11px] text-slate-500">Collected</p>
            </div>
          </div>

          <div className="mt-5 flex h-28 items-end justify-between gap-2">
            {weeklyRevenueBars.map((bar) => (
              <div key={bar.label} className="flex flex-1 flex-col items-center gap-1.5">
                <div className="flex h-22 w-full items-end">
                  <div
                    title={`${bar.label}: ${formatMoney(bar.amount, currency)}`}
                    style={{ height: `${bar.pct}%` }}
                    className={`w-full rounded-t-md transition-all ${
                      bar.isToday ? 'bg-[#0D7377]' : 'bg-[#B8DCE0]'
                    }`}
                  />
                </div>
                <span className="text-[11px] text-slate-500">{bar.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Unpaid invoices */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Unpaid invoices</h3>
            <Link href="/billing" className="text-xs font-semibold text-teal-700 hover:underline">
              See all
            </Link>
          </div>

          <div className="mt-3 flex items-center justify-between border-b border-slate-100 pb-2 text-[11px] text-slate-400">
            <span>Patient</span>
            <span>Balance</span>
          </div>

          {!unpaidInvoices.length ? (
            <p className="py-10 text-center text-xs text-slate-400">
              All invoices are settled.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {unpaidInvoices.map((inv) => {
                const patientName =
                  typeof inv.patientId === 'object' ? inv.patientId.fullName : 'Patient';
                return (
                  <Link
                    key={inv._id}
                    href="/billing"
                    className="flex items-center justify-between py-2.5 transition hover:bg-slate-50/70"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate text-xs font-semibold text-slate-900">{patientName}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {inv.invoiceNumber} · {inv.status.replace('_', ' ')}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-slate-900">
                      {formatMoney(inv.balanceDue, inv.currency || currency)}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Chart preview */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Chart preview</h3>
            {previewPatientId ? (
              <Link
                href={`/patients/${previewPatientId}`}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                {previewPatientName}
              </Link>
            ) : (
              <span className="text-xs text-slate-400">{previewPatientName}</span>
            )}
          </div>

          <div className="mt-4 space-y-2">
            {[
              [18, 17, 16, 15, 14, 13, 12, 11],
              [21, 22, 23, 24, 25, 26, 27, 28],
            ].map((row, rIdx) => (
              <div key={rIdx} className="grid grid-cols-8 gap-1.5">
                {row.map((tooth) => {
                  const tone =
                    tooth === 15 || tooth === 25
                      ? 'border-sky-400 bg-sky-50 text-sky-800'
                      : tooth === 14
                        ? 'border-amber-400 bg-amber-50 text-amber-800'
                        : tooth === 27
                          ? 'border-rose-400 bg-rose-50 text-rose-800'
                          : tooth === 17
                            ? 'border-slate-200 bg-slate-100 text-slate-400'
                            : 'border-slate-200 bg-white text-slate-600';
                  return (
                    <div
                      key={tooth}
                      className={`flex h-9 items-center justify-center rounded-md border text-[11px] font-semibold ${tone}`}
                    >
                      {tooth}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-sky-500" />
              Filling
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Crown
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Cavity
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-300" />
              Missing
            </span>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full w-3/5 rounded-full bg-[#0D7377]" />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            {previewPatientId ? 'Open patient chart to view full odontogram & plans' : 'Select a patient to view chart'}
          </p>
        </div>
      </div>

      {/* New Appointment / Walk-in Modal */}
      {canViewAppointments && (
        <NewAppointmentModal
          open={bookingModalOpen}
          defaultDate={todayStr}
          onClose={() => setBookingModalOpen(false)}
          onBooked={() => {
            setBookingModalOpen(false);
            queryClient.invalidateQueries({ queryKey: ['appointments'] });
          }}
        />
      )}
    </div>
  );
}
