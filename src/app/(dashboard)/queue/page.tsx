'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Calendar,
  MoreHorizontal,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Stethoscope,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { NewAppointmentModal } from '@/components/queue/new-appointment-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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

function matchesSearch(appt: AppointmentItem, query: string): boolean {
  if (!query.trim()) return true;
  const q = query.toLowerCase();
  return (
    (appt.patientId?.fullName ?? '').toLowerCase().includes(q) ||
    (appt.patientId?.phone ?? '').toLowerCase().includes(q) ||
    (appt.patientId?.patientCode ?? '').toLowerCase().includes(q) ||
    (appt.dentistId?.fullName ?? '').toLowerCase().includes(q)
  );
}

export default function QueuePage() {
  const { user, hasModuleAccess } = useAuth();
  const canEdit = hasModuleAccess(ModuleName.APPOINTMENTS, 'edit');
  const isDentist = user?.role === Role.DENTIST;
  const queryClient = useQueryClient();

  const todayStr = new Date().toISOString().slice(0, 10);
  const [dateStr, setDateStr] = useState(todayStr);
  const [dentistFilter, setDentistFilter] = useState('');
  const [leftTab, setLeftTab] = useState<LeftTab>('booked');
  const [rightTab, setRightTab] = useState<RightTab>('checked-in');
  const [rightSearch, setRightSearch] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [confirmAppt, setConfirmAppt] = useState<AppointmentItem | null>(null);
  const [confirmServiceName, setConfirmServiceName] = useState('');
  const [confirmDoctorFee, setConfirmDoctorFee] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const rangeStart = `${dateStr}T00:00:00.000Z`;
  const rangeEnd = `${addDays(dateStr, 1)}T00:00:00.000Z`;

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

  const appointments = useMemo(() => data?.appointments ?? [], [data?.appointments]);

  const counts = useMemo(() => {
    const map: Record<AppointmentStatus, number> = {
      [AppointmentStatus.BOOKED]: 0,
      [AppointmentStatus.CONFIRMED]: 0,
      [AppointmentStatus.CHECKED_IN]: 0,
      [AppointmentStatus.COMPLETED]: 0,
      [AppointmentStatus.NO_SHOW]: 0,
      [AppointmentStatus.CANCELLED]: 0,
    };
    for (const a of appointments) {
      map[a.status] = (map[a.status] ?? 0) + 1;
    }
    return map;
  }, [appointments]);

  const leftItems = useMemo(
    () => appointments.filter((a) => a.status === (leftTab as AppointmentStatus)),
    [appointments, leftTab],
  );

  const rightItems = useMemo(
    () =>
      appointments.filter(
        (a) => a.status === (rightTab as AppointmentStatus) && matchesSearch(a, rightSearch),
      ),
    [appointments, rightTab, rightSearch],
  );

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Clinic Queue</h1>
          <p className="text-sm text-slate-500">
            Reception &amp; doctor queue for {dateStr}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDentist ? (
            <Badge tone="teal">My Queue · {user?.fullName}</Badge>
          ) : (
            <select
              value={dentistFilter}
              onChange={(e) => setDentistFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Doctors</option>
              {dentists.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.fullName}
                </option>
              ))}
            </select>
          )}

          <input
            type="date"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />

          {canEdit && (
            <Button onClick={() => setBookModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New Appointment
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2 text-sm ${
            feedback.type === 'err'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
              : 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Two-Section Asymmetric Layout: Bookings Intake (smaller) + Active Queue (larger) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Section: Bookings Intake (5 cols, card-based, no search) */}
        <Card className="flex flex-col space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Bookings Intake
            </h2>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="flex flex-wrap gap-1 border-b border-slate-100 pb-2 dark:border-slate-800">
            {(
              [
                { id: 'booked', label: 'Pending', count: counts[AppointmentStatus.BOOKED] },
                { id: 'confirmed', label: 'Confirmed', count: counts[AppointmentStatus.CONFIRMED] },
                { id: 'no-show', label: 'No-Show', count: counts[AppointmentStatus.NO_SHOW] },
                { id: 'cancelled', label: 'Cancelled', count: counts[AppointmentStatus.CANCELLED] },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setLeftTab(t.id);
                  setOpenMenuId(null);
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  leftTab === t.id
                    ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t.label} ({t.count})
              </button>
            ))}
          </div>

          {isLoading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading intake...</p>
          ) : !leftItems.length ? (
            <p className="py-8 text-center text-sm text-slate-400">
              No appointments in {leftTab}.
            </p>
          ) : (
            <div className="space-y-3">
              {leftItems.map((appt) => (
                <div
                  key={appt._id}
                  className="relative rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-950/40"
                >
                  <div className="flex items-start justify-between gap-2 text-xs text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {appt.startTime.slice(0, 10)} · {appt.startTime.slice(11, 16)}–
                      {appt.endTime.slice(11, 16)} · {appt.chairId?.code}
                    </span>
                    <Badge tone={STATUS_TONE[appt.status]}>{appt.status}</Badge>
                  </div>

                  <div className="mt-2">
                    <Link
                      href={`/patients/${appt.patientId?._id}`}
                      className="text-sm font-bold text-slate-900 hover:text-teal-600 dark:text-slate-100"
                    >
                      {appt.patientId?.fullName}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {appt.patientId?.phone}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                        <Stethoscope className="h-3 w-3 text-teal-600" />
                        {appt.dentistId?.fullName}
                      </span>
                    </div>
                    {(appt.serviceName || appt.reason) && (
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                        {appt.serviceName ?? appt.reason}
                      </p>
                    )}
                    {appt.doctorFee !== undefined && (
                      <div className="mt-1.5">
                        <Badge tone={appt.doctorFee > 0 ? 'amber' : 'teal'}>
                          {appt.doctorFee > 0 ? `Exam Fee: $${appt.doctorFee}` : 'Free Exam'}
                        </Badge>
                      </div>
                    )}
                  </div>

                  {canEdit && (
                    <div className="mt-3 flex items-center gap-2">
                      {appt.status === AppointmentStatus.BOOKED && (
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => {
                            setConfirmServiceName(appt.reason ?? 'Doctor Consultation / Exam');
                            setConfirmDoctorFee('0');
                            setConfirmAppt(appt);
                          }}
                        >
                          Confirm Appointment
                        </Button>
                      )}
                      {appt.status === AppointmentStatus.CONFIRMED && (
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() =>
                            statusMutation.mutate({
                              id: appt._id,
                              status: AppointmentStatus.CHECKED_IN,
                            })
                          }
                        >
                          Check In
                        </Button>
                      )}
                      {(appt.status === AppointmentStatus.NO_SHOW ||
                        appt.status === AppointmentStatus.CANCELLED) && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() =>
                            statusMutation.mutate({
                              id: appt._id,
                              status: AppointmentStatus.BOOKED,
                            })
                          }
                        >
                          Reopen Booking
                        </Button>
                      )}

                      <Link
                        href="/calendar"
                        title="Reschedule on Calendar"
                        className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        type="button"
                        title="Send Reminder"
                        onClick={() => reminderMutation.mutate(appt._id)}
                        className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        <Bell className="h-3.5 w-3.5" />
                      </button>

                      <div className="relative">
                        <button
                          type="button"
                          title="More actions"
                          onClick={() =>
                            setOpenMenuId((cur) => (cur === appt._id ? null : appt._id))
                          }
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </button>

                        {openMenuId === appt._id && (
                          <div className="absolute right-0 bottom-10 z-30 w-48 rounded-xl border border-slate-200 bg-white py-1.5 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
                            <Link
                              href={`/patients/${appt.patientId?._id}`}
                              className="block px-3.5 py-2 font-medium text-teal-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              Collect Payment / Billing
                            </Link>
                            <Link
                              href={`/patients/${appt.patientId?._id}`}
                              className="block px-3.5 py-2 text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              View Patient Details
                            </Link>
                            <Link
                              href="/calendar"
                              className="block px-3.5 py-2 text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              Reschedule
                            </Link>
                            <button
                              type="button"
                              onClick={() => reminderMutation.mutate(appt._id)}
                              className="block w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              Send Reminder
                            </button>
                            {appt.status !== AppointmentStatus.NO_SHOW && (
                              <button
                                type="button"
                                onClick={() =>
                                  statusMutation.mutate({
                                    id: appt._id,
                                    status: AppointmentStatus.NO_SHOW,
                                  })
                                }
                                className="block w-full px-3.5 py-2 text-left text-amber-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                Mark as No-Show
                              </button>
                            )}
                            {appt.status !== AppointmentStatus.CANCELLED && (
                              <button
                                type="button"
                                onClick={() =>
                                  statusMutation.mutate({
                                    id: appt._id,
                                    status: AppointmentStatus.CANCELLED,
                                  })
                                }
                                className="block w-full px-3.5 py-2 text-left text-rose-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                Cancel Appointment
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Right Section: Active Queue (7 cols, larger) */}
        <Card className="flex flex-col space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Active Queue
            </h2>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={rightSearch}
                  onChange={(e) => setRightSearch(e.target.value)}
                  placeholder="Search active queue..."
                  className="w-48 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="flex gap-1 border-b border-slate-100 pb-2 dark:border-slate-800">
            {(
              [
                {
                  id: 'checked-in',
                  label: 'Checked-In',
                  count: counts[AppointmentStatus.CHECKED_IN],
                },
                { id: 'completed', label: 'Completed', count: counts[AppointmentStatus.COMPLETED] },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setRightTab(t.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  rightTab === t.id
                    ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t.label} ({t.count})
              </button>
            ))}
          </div>

          {isLoading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading active queue...</p>
          ) : !rightItems.length ? (
            <p className="py-8 text-center text-sm text-slate-400">
              No patients in {rightTab}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 uppercase text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-3">Patient</th>
                    <th className="py-2.5 pr-3">Time &amp; Chair</th>
                    <th className="py-2.5 pr-3">Doctor</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rightItems.map((appt) => (
                    <tr key={appt._id}>
                      <td className="py-3 pr-3">
                        <Link
                          href={`/patients/${appt.patientId?._id}`}
                          className="text-sm font-semibold text-slate-900 hover:text-teal-600 dark:text-slate-100"
                        >
                          {appt.patientId?.fullName}
                        </Link>
                        <div className="text-[11px] text-slate-400">
                          {appt.patientId?.patientCode} · {appt.patientId?.phone}
                        </div>
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {appt.startTime.slice(11, 16)}–{appt.endTime.slice(11, 16)} ·{' '}
                        {appt.chairId?.code}
                      </td>
                      <td className="py-3 pr-3 text-slate-600 dark:text-slate-300">
                        {appt.dentistId?.fullName}
                      </td>
                      <td className="py-3 pr-3">
                        <Badge tone={STATUS_TONE[appt.status]}>{appt.status}</Badge>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/patients/${appt.patientId?._id}`}
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                          >
                            Open Patient
                          </Link>
                          {canEdit && appt.status === AppointmentStatus.CHECKED_IN && (
                            <Button
                              size="sm"
                              onClick={() =>
                                statusMutation.mutate({
                                  id: appt._id,
                                  status: AppointmentStatus.COMPLETED,
                                })
                              }
                            >
                              Complete
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <NewAppointmentModal
        open={bookModalOpen}
        defaultDate={dateStr}
        onClose={() => setBookModalOpen(false)}
        onBooked={() =>
          setFeedback({ type: 'ok', text: 'Appointment booked and added to queue.' })
        }
      />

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
