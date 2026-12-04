'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Lock, Plus, Printer } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { getChairColorTheme } from '@/components/calendar/chair-colors';
import { ChairTimeline } from '@/components/calendar/chair-timeline';
import { MiniMonthCalendar } from '@/components/calendar/mini-month-calendar';
import { MonthGrid } from '@/components/calendar/month-grid';
import { WeekTimeGrid } from '@/components/calendar/week-time-grid';
import { NewAppointmentModal } from '@/components/queue/new-appointment-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { appointmentsApi, clinicApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { AppointmentItem, AppointmentStatus, ModuleName } from '@/types';

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function getWeekStart(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(dateStr, diff);
}

function formatShortDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export default function CalendarPage() {
  const { hasModuleAccess } = useAuth();
  const queryClient = useQueryClient();
  const canEdit = hasModuleAccess(ModuleName.APPOINTMENTS, 'edit');

  const todayStr = new Date().toISOString().slice(0, 10);
  const [dateStr, setDateStr] = useState(todayStr);
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('week');
  const [chairFilter, setChairFilter] = useState('');
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockChairId, setBlockChairId] = useState('');
  const [blockStart, setBlockStart] = useState('13:00');
  const [blockEnd, setBlockEnd] = useState('14:00');
  const [blockReason, setBlockReason] = useState('Lunch Break');
  const [selectedAppt, setSelectedAppt] = useState<AppointmentItem | null>(null);

  const weekStart = getWeekStart(dateStr);
  const weekEnd = addDays(weekStart, 7);

  let rangeStart = `${dateStr}T00:00:00.000Z`;
  let rangeEnd = `${addDays(dateStr, 1)}T00:00:00.000Z`;
  if (viewMode === 'week') {
    rangeStart = `${weekStart}T00:00:00.000Z`;
    rangeEnd = `${weekEnd}T00:00:00.000Z`;
  } else if (viewMode === 'month') {
    const d = new Date(`${dateStr}T00:00:00.000Z`);
    const monthStart = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
    const monthEnd = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
    rangeStart = monthStart.toISOString();
    rangeEnd = monthEnd.toISOString();
  }

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
  });

  const { data: chairs = [] } = useQuery({
    queryKey: ['chairs'],
    queryFn: () => clinicApi.getChairs(false),
  });

  const { data: scheduleData, isLoading } = useQuery({
    queryKey: ['appointments', rangeStart, rangeEnd, chairFilter],
    queryFn: () =>
      appointmentsApi.listRange({
        start: rangeStart,
        end: rangeEnd,
        chairId: chairFilter || undefined,
      }),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['appointments'] });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof appointmentsApi.update>[1];
    }) => appointmentsApi.update(id, payload),
    onSuccess: () => {
      invalidate();
      setBannerError(null);
    },
    onError: (err) => setBannerError(err instanceof ApiError ? err.message : 'Update failed'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AppointmentStatus }) =>
      appointmentsApi.updateStatus(id, status),
    onSuccess: (updated) => {
      invalidate();
      setSelectedAppt(updated);
      setBannerError(null);
    },
    onError: (err) =>
      setBannerError(err instanceof ApiError ? err.message : 'Status update failed'),
  });

  const blockMutation = useMutation({
    mutationFn: appointmentsApi.createBlockedTime,
    onSuccess: () => {
      invalidate();
      setBlockOpen(false);
      setBannerError(null);
    },
    onError: (err) => setBannerError(err instanceof ApiError ? err.message : 'Block failed'),
  });

  const handleShiftRange = (dir: -1 | 1) => {
    if (viewMode === 'day') setDateStr(addDays(dateStr, dir));
    else if (viewMode === 'week') setDateStr(addDays(dateStr, dir * 7));
    else {
      const d = new Date(`${dateStr}T00:00:00.000Z`);
      d.setUTCMonth(d.getUTCMonth() + dir);
      setDateStr(d.toISOString().slice(0, 10));
    }
  };

  const rangeTitle =
    viewMode === 'day'
      ? new Date(`${dateStr}T00:00:00.000Z`).toLocaleDateString('en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : viewMode === 'week'
        ? `${formatShortDate(weekStart)} to ${formatShortDate(addDays(weekEnd, -1))} ${weekStart.slice(0, 4)}`
        : new Date(`${dateStr}T00:00:00.000Z`).toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
          });

  const handleReschedule = (appt: AppointmentItem, newChairId: string, newStartIso: string) => {
    const durationMs = new Date(appt.endTime).getTime() - new Date(appt.startTime).getTime();
    const newEndIso = new Date(new Date(newStartIso).getTime() + durationMs).toISOString();
    updateMutation.mutate({
      id: appt._id,
      payload: { chairId: newChairId, startTime: newStartIso, endTime: newEndIso },
    });
  };

  const handleResize = (appt: AppointmentItem, deltaMinutes: number) => {
    const newEnd = new Date(new Date(appt.endTime).getTime() + deltaMinutes * 60000);
    updateMutation.mutate({
      id: appt._id,
      payload: { endTime: newEnd.toISOString() },
    });
  };

  const handleBlockSubmit = (e: FormEvent) => {
    e.preventDefault();
    blockMutation.mutate({
      chairId: blockChairId || undefined,
      startTime: `${dateStr}T${blockStart}:00.000Z`,
      endTime: `${dateStr}T${blockEnd}:00.000Z`,
      reason: blockReason,
    });
  };

  const visibleChairs = chairFilter ? chairs.filter((c) => c._id === chairFilter) : chairs;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Calendar</h1>
          <p className="text-sm text-slate-500">
            Schedule across chairs · no overlaps allowed per chair or dentist
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {canEdit && (
            <Button size="sm" variant="outline" onClick={() => setBlockOpen(true)}>
              <Lock className="h-3.5 w-3.5" />
              Block time
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print
          </Button>
          {canEdit && (
            <Button size="sm" onClick={() => setBookModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New appointment
            </Button>
          )}
        </div>
      </div>

      {bannerError && (
        <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
          <span>{bannerError}</span>
          <button type="button" onClick={() => setBannerError(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Two-Column Pattern: Left Mini-Calendar & Chairs + Right Schedule Grid */}
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* Left Column */}
        <div className="space-y-4 print:hidden">
          <MiniMonthCalendar
            selectedDate={dateStr}
            weekStart={weekStart}
            weekEnd={weekEnd}
            onSelectDate={(d) => setDateStr(d)}
          />

          <Card className="space-y-4 p-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Chairs</h2>
            <div className="space-y-3">
              {chairs.map((chair, idx) => {
                const theme = getChairColorTheme(idx);
                return (
                  <button
                    key={chair._id}
                    type="button"
                    onClick={() => setChairFilter((cur) => (cur === chair._id ? '' : chair._id))}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition ${
                      chairFilter === chair._id
                        ? 'bg-slate-100 dark:bg-slate-800'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span className={`h-3 w-3 shrink-0 rounded-full ${theme.dot}`} />
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {chair.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {chair.code}
                        {chair.room ? ` · ${chair.room}` : ''}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-teal-500 bg-teal-50 dark:bg-teal-950" />
                Confirmed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-dashed border-slate-400" />
                Awaiting
              </span>
            </div>
          </Card>
        </div>

        {/* Right Schedule Card */}
        <Card className="overflow-hidden p-0">
          {/* Schedule Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setDateStr(todayStr)}>
                Today
              </Button>
              <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => handleShiftRange(-1)}
                  className="p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleShiftRange(1)}
                  className="p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <span className="ml-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {rangeTitle}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <select
                value={chairFilter}
                onChange={(e) => setChairFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All chairs</option>
                {chairs.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-950">
                {(['day', 'week', 'month'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition ${
                      viewMode === mode
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {isLoading ? (
            <p className="py-16 text-center text-sm text-slate-500">Loading schedule...</p>
          ) : viewMode === 'day' ? (
            <ChairTimeline
              dateStr={dateStr}
              chairs={visibleChairs}
              appointments={scheduleData?.appointments ?? []}
              blockedTimes={scheduleData?.blockedTimes ?? []}
              workingHours={settings?.workingHours ?? []}
              canEdit={canEdit}
              onSelectSlot={(_cId, iso) => {
                setDateStr(iso.slice(0, 10));
                setBookModalOpen(true);
              }}
              onSelectAppointment={(appt) => setSelectedAppt(appt)}
              onReschedule={handleReschedule}
              onResize={handleResize}
            />
          ) : viewMode === 'week' ? (
            <WeekTimeGrid
              weekStartStr={weekStart}
              selectedDate={dateStr}
              chairs={chairs}
              appointments={scheduleData?.appointments ?? []}
              canEdit={canEdit}
              onSelectSlot={(iso) => {
                setDateStr(iso.slice(0, 10));
                setBookModalOpen(true);
              }}
              onSelectAppointment={(appt) => setSelectedAppt(appt)}
            />
          ) : (
            <MonthGrid
              dateStr={dateStr}
              chairs={chairs}
              appointments={scheduleData?.appointments ?? []}
              onSelectDay={(day) => {
                setDateStr(day);
                setViewMode('day');
              }}
              onSelectAppointment={(appt) => setSelectedAppt(appt)}
            />
          )}
        </Card>
      </div>

      <NewAppointmentModal
        open={bookModalOpen}
        defaultDate={dateStr}
        onClose={() => setBookModalOpen(false)}
        onBooked={() => setBannerError(null)}
      />

      {/* Block Time Modal */}
      <Modal open={blockOpen} title="Block Time Slot" onClose={() => setBlockOpen(false)}>
        <form onSubmit={handleBlockSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-sm font-medium">Scope</label>
            <select
              value={blockChairId}
              onChange={(e) => setBlockChairId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Chairs (Clinic-wide)</option>
              {chairs.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="blockStart"
              label="Start (UTC)"
              type="time"
              required
              value={blockStart}
              onChange={(e) => setBlockStart(e.target.value)}
            />
            <Input
              id="blockEnd"
              label="End (UTC)"
              type="time"
              required
              value={blockEnd}
              onChange={(e) => setBlockEnd(e.target.value)}
            />
          </div>
          <Input
            id="blockReason"
            label="Reason"
            required
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBlockOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={blockMutation.isPending}>
              Block Slot
            </Button>
          </div>
        </form>
      </Modal>

      {/* Appointment Detail & Status Modal */}
      <Modal
        open={Boolean(selectedAppt)}
        title="Appointment Details"
        onClose={() => setSelectedAppt(null)}
      >
        {selectedAppt && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <Link
                href={`/patients/${selectedAppt.patientId?._id}`}
                className="text-base font-semibold text-teal-600 hover:underline"
              >
                {selectedAppt.patientId?.fullName}
              </Link>
              <Badge tone="teal">{selectedAppt.status}</Badge>
            </div>
            <div className="space-y-1 text-slate-600 dark:text-slate-300">
              <p>Chair: {selectedAppt.chairId?.name}</p>
              <p>Dentist: {selectedAppt.dentistId?.fullName}</p>
              <p>
                Time: {selectedAppt.startTime.slice(0, 10)} · {selectedAppt.startTime.slice(11, 16)}–
                {selectedAppt.endTime.slice(11, 16)} UTC
              </p>
              {(selectedAppt.serviceName || selectedAppt.reason) && (
                <p>Service / Reason: {selectedAppt.serviceName ?? selectedAppt.reason}</p>
              )}
            </div>

            {canEdit && (
              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <p className="text-xs font-medium uppercase text-slate-500">Update Status</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    AppointmentStatus.CONFIRMED,
                    AppointmentStatus.CHECKED_IN,
                    AppointmentStatus.COMPLETED,
                    AppointmentStatus.NO_SHOW,
                    AppointmentStatus.CANCELLED,
                  ].map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={st === AppointmentStatus.CANCELLED ? 'danger' : 'outline'}
                      disabled={selectedAppt.status === st || statusMutation.isPending}
                      onClick={() => statusMutation.mutate({ id: selectedAppt._id, status: st })}
                    >
                      {st}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
