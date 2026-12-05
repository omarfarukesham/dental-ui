'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  CheckSquare,
  Hourglass,
  MoreVertical,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { NewAppointmentModal } from '@/components/queue/new-appointment-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { appointmentsApi, clinicApi, remindersApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { AppointmentItem, AppointmentStatus, ModuleName, Role } from '@/types';

type LeftTab = 'booked' | 'confirmed' | 'no-show' | 'cancelled';
type RightTab = 'checked-in' | 'completed';

const STATUS_TONE: Record<AppointmentStatus, 'blue' | 'teal' | 'amber' | 'rose' | 'neutral'> = {
  [AppointmentStatus.BOOKED]: 'blue',
  [AppointmentStatus.CONFIRMED]: 'teal',
  [AppointmentStatus.CHECKED_IN]: 'teal',
  [AppointmentStatus.COMPLETED]: 'neutral',
  [AppointmentStatus.NO_SHOW]: 'amber',
  [AppointmentStatus.CANCELLED]: 'rose',
};

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatApptDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function matchesSearch(appt: AppointmentItem, query: string): boolean {
  if (!query.trim()) return true;
  const q = query.toLowerCase();
  return (
    (appt.patientId?.fullName ?? '').toLowerCase().includes(q) ||
    (appt.patientId?.phone ?? '').toLowerCase().includes(q) ||
    (appt.patientId?.patientCode ?? '').toLowerCase().includes(q) ||
    (appt.dentistId?.fullName ?? '').toLowerCase().includes(q) ||
    (appt.serviceName ?? appt.reason ?? '').toLowerCase().includes(q)
  );
}

export default function QueuePage() {
  const { user, hasModuleAccess } = useAuth();
  const canEdit = hasModuleAccess(ModuleName.APPOINTMENTS, 'edit');
  const isDentist = user?.role === Role.DENTIST;
  const queryClient = useQueryClient();

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  // Empty string = All appointments (including previous dates)
  const [dateStr, setDateStr] = useState('');
  const [dentistFilter, setDentistFilter] = useState('');
  const [leftTab, setLeftTab] = useState<LeftTab>('booked');
  const [rightTab, setRightTab] = useState<RightTab>('checked-in');
  const [leftSearch, setLeftSearch] = useState('');
  const [rightSearch, setRightSearch] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [confirmAppt, setConfirmAppt] = useState<AppointmentItem | null>(null);
  const [confirmServiceName, setConfirmServiceName] = useState('');
  const [confirmDoctorFee, setConfirmDoctorFee] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const rangeStart = dateStr ? `${dateStr}T00:00:00.000Z` : '2020-01-01T00:00:00.000Z';
  const rangeEnd = dateStr
    ? `${addDays(dateStr, 1)}T00:00:00.000Z`
    : '2035-12-31T23:59:59.999Z';

  const { data: dentists = [] } = useQuery({
    queryKey: ['dentists'],
    queryFn: clinicApi.getDentists,
  });

  const effectiveDentistFilter = isDentist ? (user?.id ?? user?._id ?? '') : dentistFilter;

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['appointments', 'queue', rangeStart, rangeEnd, effectiveDentistFilter],
    queryFn: () =>
      appointmentsApi.listRange({
        start: rangeStart,
        end: rangeEnd,
        dentistId: effectiveDentistFilter || undefined,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
      extra,
    }: {
      id: string;
      status: AppointmentStatus;
      extra?: { serviceName?: string; doctorFee?: number };
    }) => appointmentsApi.updateStatus(id, status, extra),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['billing'] });
      setOpenMenuId(null);
      setConfirmAppt(null);
      setFeedback(null);
    },
    onError: (err) =>
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Update failed' }),
  });

  const reminderMutation = useMutation({
    mutationFn: (appointmentId: string) => remindersApi.sendNow(appointmentId),
    onSuccess: (res) => {
      setOpenMenuId(null);
      setFeedback({ type: 'ok', text: `Reminder processed (${res.sentCount} channel(s) logged).` });
    },
    onError: (err) =>
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Could not send reminder',
      }),
  });

  const appointments = useMemo(
    () =>
      [...(data?.appointments ?? [])].sort(
        (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime(),
      ),
    [data?.appointments],
  );

  const counts = useMemo(() => {
    const map: Record<AppointmentStatus, number> = {
      [AppointmentStatus.BOOKED]: 0,
      [AppointmentStatus.CONFIRMED]: 0,
      [AppointmentStatus.CHECKED_IN]: 0,
      [AppointmentStatus.COMPLETED]: 0,
      [AppointmentStatus.NO_SHOW]: 0,
      [AppointmentStatus.CANCELLED]: 0,
    };
    let todayTotal = 0;
    for (const a of appointments) {
      map[a.status] = (map[a.status] ?? 0) + 1;
      if (a.startTime.slice(0, 10) === todayStr && a.status !== AppointmentStatus.CANCELLED) {
        todayTotal += 1;
      }
    }
    return { ...map, todayTotal };
  }, [appointments, todayStr]);

  const leftItems = useMemo(
    () =>
      appointments.filter(
        (a) => a.status === (leftTab as AppointmentStatus) && matchesSearch(a, leftSearch),
      ),
    [appointments, leftTab, leftSearch],
  );

  const rightItems = useMemo(
    () =>
      appointments.filter(
        (a) => a.status === (rightTab as AppointmentStatus) && matchesSearch(a, rightSearch),
      ),
    [appointments, rightTab, rightSearch],
  );

  const renderMoreMenu = (appt: AppointmentItem, section: 'intake' | 'active') => {
    const canOpenPatientChart = !isDentist || section === 'active';
    const canSendReminder = !isDentist;

    return (
      <div className="relative">
        <button
          type="button"
          title="More actions"
          onClick={() => setOpenMenuId((cur) => (cur === appt._id ? null : appt._id))}
          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <MoreVertical className="h-4 w-4" />
        </button>

        {openMenuId === appt._id && (
          <div className="absolute right-0 bottom-9 z-30 w-48 rounded-xl border border-slate-200 bg-white py-1.5 text-xs shadow-lg">
            {canOpenPatientChart ? (
              <Link
                href={`/patients/${appt.patientId?._id}`}
                className="block px-3.5 py-2 font-medium text-teal-700 hover:bg-slate-50"
              >
                Open Patient Chart
              </Link>
            ) : (
              <span className="block cursor-not-allowed px-3.5 py-2 font-medium text-slate-300">
                Open Patient Chart
              </span>
            )}
            {!isDentist && (
              <Link
                href={`/patients/${appt.patientId?._id}`}
                className="block px-3.5 py-2 text-slate-700 hover:bg-slate-50"
              >
                Collect Payment / Billing
              </Link>
            )}
            <Link href="/calendar" className="block px-3.5 py-2 text-slate-700 hover:bg-slate-50">
              View on Calendar
            </Link>
            {canSendReminder ? (
              <button
                type="button"
                onClick={() => reminderMutation.mutate(appt._id)}
                className="block w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50"
              >
                Send Reminder
              </button>
            ) : (
              <span className="block cursor-not-allowed px-3.5 py-2 text-slate-300">
                Send Reminder
              </span>
            )}
            {canEdit && appt.status !== AppointmentStatus.NO_SHOW && (
              <button
                type="button"
                onClick={() =>
                  statusMutation.mutate({
                    id: appt._id,
                    status: AppointmentStatus.NO_SHOW,
                  })
                }
                className="block w-full px-3.5 py-2 text-left text-amber-600 hover:bg-slate-50"
              >
                Mark as No-Show
              </button>
            )}
            {canEdit && appt.status !== AppointmentStatus.CANCELLED && (
              <button
                type="button"
                onClick={() =>
                  statusMutation.mutate({
                    id: appt._id,
                    status: AppointmentStatus.CANCELLED,
                  })
                }
                className="block w-full px-3.5 py-2 text-left text-rose-600 hover:bg-slate-50"
              >
                Cancel Appointment
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">
              {isDentist ? 'My Queue' : 'Reception Queue'}
            </h1>
            {isDentist && user?.fullName && (
              <Badge tone="teal">{user.fullName}</Badge>
            )}
          </div>
          <p className="text-sm text-slate-500">
            {isDentist
              ? `${user?.fullName ?? 'Doctor'} · ${dateStr ? dateStr : 'All appointments'}`
              : dateStr
                ? `Appointments for ${dateStr}`
                : 'All appointments (including previous dates)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isDentist && (
            <select
              value={dentistFilter}
              onChange={(e) => setDentistFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
            >
              <option value="">All Doctors</option>
              {dentists.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.fullName}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
            />
            {dateStr && (
              <button
                type="button"
                onClick={() => setDateStr('')}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                All dates
              </button>
            )}
          </div>

          {!isDentist && canEdit && (
            <Button
              size="sm"
              onClick={() => setBookModalOpen(true)}
              className="h-9 bg-[#0D7377] text-xs text-white hover:bg-[#0B6164]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Appointment
            </Button>
          )}
        </div>
      </div>

      {/* 4 KPI Stat Cards (matching screenshot) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Today&apos;s Appointments</span>
            <CalendarCheck className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{counts.todayTotal}</p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Checked-In</span>
            <CheckSquare className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {counts[AppointmentStatus.CHECKED_IN]}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending / Confirmed</span>
            <Hourglass className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {counts[AppointmentStatus.BOOKED] + counts[AppointmentStatus.CONFIRMED]}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Completed</span>
            <CheckCircle2 className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {counts[AppointmentStatus.COMPLETED]}
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2 text-sm ${
            feedback.type === 'err'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-teal-200 bg-teal-50 text-teal-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Two-Section Card & Timeline Layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Section: Bookings Intake (5 cols) */}
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Bookings Intake</h2>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={leftSearch}
                  onChange={(e) => setLeftSearch(e.target.value)}
                  placeholder="Find by..."
                  className="h-8 w-36 rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-xs text-slate-700 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none sm:w-44"
                />
              </div>
              <button
                type="button"
                onClick={() => refetch()}
                title="Refresh"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-teal-200 bg-teal-50/60 text-[#0D7377] transition hover:bg-teal-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Underlined Tabs */}
          <div className="mt-4 flex flex-wrap gap-4 border-b border-slate-100 text-xs">
            {(
              [
                { id: 'booked', label: 'Pending', count: counts[AppointmentStatus.BOOKED] },
                { id: 'confirmed', label: 'Confirmed', count: counts[AppointmentStatus.CONFIRMED] },
                { id: 'no-show', label: 'No-Show', count: counts[AppointmentStatus.NO_SHOW] },
                { id: 'cancelled', label: 'Cancelled', count: counts[AppointmentStatus.CANCELLED] },
              ] as const
            ).map((t) => {
              const active = leftTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setLeftTab(t.id);
                    setOpenMenuId(null);
                  }}
                  className={`flex items-center gap-1.5 border-b-2 pb-2.5 font-medium transition ${
                    active
                      ? 'border-[#0D7377] text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      active ? 'bg-teal-100 text-[#0D7377]' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Timeline Card List */}
          <div className="mt-4 flex-1">
            {isLoading ? (
              <p className="py-10 text-center text-xs text-slate-500">Loading intake...</p>
            ) : !leftItems.length ? (
              <p className="py-10 text-center text-xs text-slate-400">
                No appointments in {leftTab}.
              </p>
            ) : (
              <div className="relative space-y-3 pl-5 before:absolute before:top-4 before:bottom-4 before:left-1.5 before:w-0.5 before:bg-teal-200">
                {leftItems.map((appt) => (
                  <div
                    key={appt._id}
                    className="relative rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs transition hover:border-teal-200"
                  >
                    {/* Timeline dot */}
                    <span className="absolute top-5 -left-[19px] h-2.5 w-2.5 rounded-full border-2 border-white bg-[#0D7377] shadow-xs" />

                    <div className="flex items-start justify-between gap-2 text-xs text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {formatApptDate(appt.startTime)} · {appt.startTime.slice(11, 16)}–
                        {appt.endTime.slice(11, 16)}
                      </span>
                      <Badge tone={STATUS_TONE[appt.status]}>{appt.status}</Badge>
                    </div>

                    <div className="mt-2">
                      {isDentist ? (
                        <span className="text-sm font-bold text-slate-900">
                          {appt.patientId?.fullName}
                        </span>
                      ) : (
                        <Link
                          href={`/patients/${appt.patientId?._id}`}
                          className="text-sm font-bold text-slate-900 hover:text-[#0D7377]"
                        >
                          {appt.patientId?.fullName}
                        </Link>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <Stethoscope className="h-3.5 w-3.5 text-slate-400" />
                          {appt.dentistId?.fullName}
                        </span>
                        <span className="flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {appt.patientId?.phone}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {appt.flowVisitId && (
                          <span className="rounded-md border border-teal-200 bg-teal-50/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0D7377]">
                            {appt.flowVisitId}
                          </span>
                        )}
                        {appt.chairId?.code && (
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {appt.chairId.code}
                          </span>
                        )}
                        {appt.doctorFee !== undefined && (
                          <Badge tone={appt.doctorFee > 0 ? 'amber' : 'teal'}>
                            {appt.doctorFee > 0 ? `Fee: $${appt.doctorFee}` : 'Free Exam'}
                          </Badge>
                        )}
                        {appt.paymentStatus &&
                          (appt.paymentStatus === 'paid' ? (
                            <span className="inline-flex items-center rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                              Paid
                            </span>
                          ) : (
                            <Badge
                              tone={
                                appt.paymentStatus === 'free'
                                  ? 'teal'
                                  : appt.paymentStatus === 'partial'
                                    ? 'amber'
                                    : 'rose'
                              }
                            >
                              {appt.paymentStatus === 'free'
                                ? 'Free'
                                : appt.paymentStatus === 'partial'
                                  ? 'Partial'
                                  : 'Unpaid'}
                            </Badge>
                          ))}
                      </div>
                    </div>

                    {canEdit && (
                      <div className="mt-3 flex items-center gap-2">
                        {appt.status === AppointmentStatus.BOOKED && (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmServiceName(appt.reason ?? 'Doctor Consultation / Exam');
                              setConfirmDoctorFee('0');
                              setConfirmAppt(appt);
                            }}
                            className="flex-1 rounded-lg bg-[#0D7377] py-2 text-xs font-semibold text-white transition hover:bg-[#0B6164]"
                          >
                            Confirm Appointment
                          </button>
                        )}
                        {appt.status === AppointmentStatus.CONFIRMED && (
                          <button
                            type="button"
                            onClick={() =>
                              statusMutation.mutate({
                                id: appt._id,
                                status: AppointmentStatus.CHECKED_IN,
                              })
                            }
                            className="flex-1 rounded-lg bg-[#0D7377] py-2 text-xs font-semibold text-white transition hover:bg-[#0B6164]"
                          >
                            Check In
                          </button>
                        )}
                        {(appt.status === AppointmentStatus.NO_SHOW ||
                          appt.status === AppointmentStatus.CANCELLED) && (
                          <button
                            type="button"
                            onClick={() =>
                              statusMutation.mutate({
                                id: appt._id,
                                status: AppointmentStatus.BOOKED,
                              })
                            }
                            className="flex-1 rounded-lg border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                          >
                            Reopen Booking
                          </button>
                        )}

                        {!isDentist && (
                          <button
                            type="button"
                            title="Send Reminder"
                            onClick={() => reminderMutation.mutate(appt._id)}
                            className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
                          >
                            <Bell className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {renderMoreMenu(appt, 'intake')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Section: Active Queue (7 cols, card-based timeline matching screenshot) */}
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Active Queue</h2>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={rightSearch}
                  onChange={(e) => setRightSearch(e.target.value)}
                  placeholder="Find by..."
                  className="h-8 w-44 rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-xs text-slate-700 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none sm:w-56"
                />
              </div>
              <button
                type="button"
                onClick={() => refetch()}
                title="Refresh"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-teal-200 bg-teal-50/60 text-[#0D7377] transition hover:bg-teal-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Underlined Tabs: Checked-In & Completed */}
          <div className="mt-4 flex gap-6 border-b border-slate-100 text-xs">
            {(
              [
                {
                  id: 'checked-in',
                  label: 'Checked-In',
                  count: counts[AppointmentStatus.CHECKED_IN],
                },
                {
                  id: 'completed',
                  label: 'Completed',
                  count: counts[AppointmentStatus.COMPLETED],
                },
              ] as const
            ).map((t) => {
              const active = rightTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setRightTab(t.id);
                    setOpenMenuId(null);
                  }}
                  className={`flex items-center gap-1.5 border-b-2 pb-2.5 font-medium transition ${
                    active
                      ? 'border-[#0D7377] text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      active ? 'bg-teal-100 text-[#0D7377]' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Card-based Timeline for Both Checked-In & Completed */}
          <div className="mt-4 flex-1">
            {isLoading ? (
              <p className="py-10 text-center text-xs text-slate-500">Loading active queue...</p>
            ) : !rightItems.length ? (
              <p className="py-10 text-center text-xs text-slate-400">
                No patients in {rightTab}.
              </p>
            ) : (
              <div className="relative space-y-3 pl-5 before:absolute before:top-4 before:bottom-4 before:left-1.5 before:w-0.5 before:bg-teal-200">
                {rightItems.map((appt) => (
                  <div
                    key={appt._id}
                    className="relative rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs transition hover:border-teal-200"
                  >
                    {/* Timeline dot */}
                    <span className="absolute top-5 -left-[19px] h-2.5 w-2.5 rounded-full border-2 border-white bg-[#0D7377] shadow-xs" />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {formatApptDate(appt.startTime)} · {appt.startTime.slice(11, 16)}–
                        {appt.endTime.slice(11, 16)}
                      </span>

                      <div className="flex items-center gap-2">
                        {appt.paymentStatus &&
                          (appt.paymentStatus === 'paid' ? (
                            <span className="inline-flex items-center rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                              Paid
                            </span>
                          ) : (
                            <Badge
                              tone={
                                appt.paymentStatus === 'free'
                                  ? 'teal'
                                  : appt.paymentStatus === 'partial'
                                    ? 'amber'
                                    : 'rose'
                              }
                            >
                              {appt.paymentStatus === 'free'
                                ? 'Free'
                                : appt.paymentStatus === 'partial'
                                  ? 'Partial'
                                  : 'Unpaid'}
                            </Badge>
                          ))}
                        {appt.doctorFee !== undefined && (
                          <Badge tone={appt.doctorFee > 0 ? 'amber' : 'teal'}>
                            {appt.doctorFee > 0 ? `Fee: $${appt.doctorFee}` : 'Free Exam'}
                          </Badge>
                        )}
                        {appt.status === AppointmentStatus.COMPLETED ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            Completed
                          </span>
                        ) : (
                          <Badge tone={STATUS_TONE[appt.status]}>
                            {appt.status === AppointmentStatus.CHECKED_IN
                              ? 'Checked-In'
                              : appt.status}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <Link
                          href={`/patients/${appt.patientId?._id}`}
                          className="text-sm font-bold text-slate-900 hover:text-[#0D7377]"
                        >
                          {appt.patientId?.fullName}
                        </Link>

                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <UserRound className="h-3.5 w-3.5 text-slate-400" />
                            {appt.dentistId?.fullName}
                          </span>
                          <span className="flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5 text-slate-400" />
                            {appt.patientId?.phone}
                          </span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {appt.flowVisitId && (
                            <span className="rounded-md border border-teal-200 bg-teal-50/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0D7377]">
                              {appt.flowVisitId}
                            </span>
                          )}
                          {!isDentist && appt.patientId?.patientCode && (
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              {appt.patientId.patientCode}
                            </span>
                          )}
                          {appt.chairId?.code && (
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              {appt.chairId.code}
                            </span>
                          )}
                          {!isDentist && (appt.serviceName || appt.reason) && (
                            <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                              {appt.serviceName ?? appt.reason}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/patients/${appt.patientId?._id}`}
                          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold shadow-2xs transition ${
                            appt.status === AppointmentStatus.COMPLETED
                              ? 'bg-[#0D7377] text-white hover:bg-[#0B6164]'
                              : 'border border-[#0D7377] bg-teal-50 text-[#0D7377] hover:bg-teal-100'
                          }`}
                        >
                          Open Patient
                        </Link>
                        {canEdit &&
                          appt.status === AppointmentStatus.CHECKED_IN &&
                          (() => {
                            const isPaymentPending =
                              appt.paymentStatus === 'unpaid' ||
                              appt.paymentStatus === 'partial' ||
                              (!appt.paymentStatus &&
                                ((appt.doctorFee ?? 0) > 0 || Boolean(appt.invoiceId)));
                            return (
                              <button
                                type="button"
                                disabled={isPaymentPending || statusMutation.isPending}
                                title={
                                  isPaymentPending
                                    ? 'Payment must be completed before marking as complete'
                                    : 'Mark visit as completed'
                                }
                                onClick={() =>
                                  statusMutation.mutate({
                                    id: appt._id,
                                    status: AppointmentStatus.COMPLETED,
                                  })
                                }
                                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                                  isPaymentPending
                                    ? 'cursor-not-allowed bg-slate-200 text-slate-400'
                                    : 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
                                }`}
                              >
                                Complete
                              </button>
                            );
                          })()}
                        {renderMoreMenu(appt, 'active')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {!isDentist && canEdit && (
        <NewAppointmentModal
          open={bookModalOpen}
          defaultDate={dateStr || todayStr}
          onClose={() => setBookModalOpen(false)}
          onBooked={() =>
            setFeedback({ type: 'ok', text: 'Appointment booked and added to queue.' })
          }
        />
      )}

      <Modal
        open={Boolean(confirmAppt)}
        title={`Confirm Appointment · ${confirmAppt?.patientId?.fullName ?? ''}`}
        onClose={() => setConfirmAppt(null)}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!confirmAppt) return;
            const parsedFee =
              confirmDoctorFee.trim() === '' ? undefined : Math.max(0, Number(confirmDoctorFee));
            statusMutation.mutate({
              id: confirmAppt._id,
              status: AppointmentStatus.CONFIRMED,
              extra: {
                serviceName: confirmServiceName.trim() || undefined,
                doctorFee: Number.isNaN(parsedFee) ? undefined : parsedFee,
              },
            });
          }}
          className="space-y-4"
        >
          <Input
            id="confirmService"
            label="Service Name (optional)"
            placeholder="Doctor Consultation / Exam"
            value={confirmServiceName}
            onChange={(e) => setConfirmServiceName(e.target.value)}
          />
          <Input
            id="confirmFee"
            label="Doctor / Exam Fee (optional, 0 = Free)"
            type="number"
            min="0"
            step="0.01"
            placeholder="0 or 20"
            value={confirmDoctorFee}
            onChange={(e) => setConfirmDoctorFee(e.target.value)}
          />
          <p className="text-xs text-slate-500">
            If a fee &gt; 0 is entered, an exam invoice will be generated for Reception to collect.
            After the exam, the doctor can add treatments and generate the final bill.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmAppt(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={statusMutation.isPending}>
              {statusMutation.isPending ? 'Confirming...' : 'Confirm Appointment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
