'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Lock, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ChairTimeline } from '@/components/calendar/chair-timeline';
import { WeekOverview } from '@/components/calendar/week-overview';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { appointmentsApi, clinicApi, patientsApi } from '@/lib/api/endpoints';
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

export default function CalendarPage() {
  const { hasModuleAccess } = useAuth();
  const queryClient = useQueryClient();
  const canEdit = hasModuleAccess(ModuleName.APPOINTMENTS, 'edit');

  const todayStr = new Date().toISOString().slice(0, 10);
  const [dateStr, setDateStr] = useState(todayStr);
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Create Appointment modal state
  const [bookOpen, setBookOpen] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [chairId, setChairId] = useState('');
  const [dentistId, setDentistId] = useState('');
  const [startTimeLocal, setStartTimeLocal] = useState('10:00');
  const [durationMin, setDurationMin] = useState('30');
  const [reason, setReason] = useState('');

  // Block Time modal state
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockChairId, setBlockChairId] = useState('');
  const [blockStart, setBlockStart] = useState('13:00');
  const [blockEnd, setBlockEnd] = useState('14:00');
  const [blockReason, setBlockReason] = useState('Lunch Break');

  // Detail modal state
  const [selectedAppt, setSelectedAppt] = useState<AppointmentItem | null>(null);

  const rangeStart = viewMode === 'day' ? `${dateStr}T00:00:00.000Z` : `${getWeekStart(dateStr)}T00:00:00.000Z`;
  const rangeEnd =
    viewMode === 'day'
      ? `${addDays(dateStr, 1)}T00:00:00.000Z`
      : `${addDays(getWeekStart(dateStr), 7)}T00:00:00.000Z`;

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
  });

  const { data: chairs = [] } = useQuery({
    queryKey: ['chairs'],
    queryFn: () => clinicApi.getChairs(false),
  });

  const { data: dentists = [] } = useQuery({
    queryKey: ['dentists'],
    queryFn: clinicApi.getDentists,
  });

  const { data: patientsData } = useQuery({
    queryKey: ['patients', 'all-select'],
    queryFn: () => patientsApi.list({ page: 1, limit: 100 }),
  });

  const { data: scheduleData, isLoading } = useQuery({
    queryKey: ['appointments', rangeStart, rangeEnd],
    queryFn: () => appointmentsApi.listRange({ start: rangeStart, end: rangeEnd }),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['appointments'] });

  const createMutation = useMutation({
    mutationFn: appointmentsApi.create,
    onSuccess: () => {
      invalidate();
      setBookOpen(false);
      setReason('');
      setBannerError(null);
    },
    onError: (err) => setBannerError(err instanceof ApiError ? err.message : 'Booking failed'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof appointmentsApi.update>[1] }) =>
      appointmentsApi.update(id, payload),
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
    onError: (err) => setBannerError(err instanceof ApiError ? err.message : 'Status update failed'),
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

  const openQuickBook = (preChairId?: string, preStartIso?: string) => {
    setBannerError(null);
    setChairId(preChairId ?? chairs[0]?._id ?? '');
    setDentistId(dentists[0]?._id ?? '');
    setPatientId(patientsData?.items[0]?._id ?? '');
    if (preStartIso) {
      setStartTimeLocal(preStartIso.slice(11, 16));
    }
    setBookOpen(true);
  };

  const handleBookSubmit = (e: FormEvent) => {
    e.preventDefault();
    const startIso = `${dateStr}T${startTimeLocal}:00.000Z`;
    const endDate = new Date(new Date(startIso).getTime() + Number(durationMin) * 60000);
    createMutation.mutate({
      patientId,
      chairId,
      dentistId,
      startTime: startIso,
      endTime: endDate.toISOString(),
      reason: reason || undefined,
    });
  };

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

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Appointments</h1>
          <div className="ml-2 flex items-center rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setDateStr(addDays(dateStr, viewMode === 'day' ? -1 : -7))}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDateStr(todayStr)}
              className="px-3 text-xs font-medium"
            >
              Today ({dateStr})
            </button>
            <button
              type="button"
              onClick={() => setDateStr(addDays(dateStr, viewMode === 'day' ? 1 : 7))}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
            <Button
              size="sm"
              variant={viewMode === 'day' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('day')}
            >
              Day
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'week' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('week')}
            >
              Week
            </Button>
          </div>

          {canEdit && (
            <>
              <Button size="sm" variant="outline" onClick={() => setBlockOpen(true)}>
                <Lock className="h-3.5 w-3.5" />
                Block Time
              </Button>
              <Button size="sm" onClick={() => openQuickBook()}>
                <Plus className="h-4 w-4" />
                Book Appointment
              </Button>
            </>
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

      {isLoading ? (
        <p className="py-12 text-center text-sm text-slate-500">Loading schedule...</p>
      ) : viewMode === 'day' ? (
        <ChairTimeline
          dateStr={dateStr}
          chairs={chairs}
          appointments={scheduleData?.appointments ?? []}
          blockedTimes={scheduleData?.blockedTimes ?? []}
          workingHours={settings?.workingHours ?? []}
          canEdit={canEdit}
          onSelectSlot={(cId, iso) => openQuickBook(cId, iso)}
          onSelectAppointment={(appt) => setSelectedAppt(appt)}
          onReschedule={handleReschedule}
          onResize={handleResize}
        />
      ) : (
        <WeekOverview
          weekStartStr={getWeekStart(dateStr)}
          appointments={scheduleData?.appointments ?? []}
          onSelectDay={(d) => {
            setDateStr(d);
            setViewMode('day');
          }}
          onSelectAppointment={(appt) => setSelectedAppt(appt)}
        />
      )}

      {/* Book Appointment Modal */}
      <Modal open={bookOpen} title="Book Appointment" onClose={() => setBookOpen(false)}>
        <form onSubmit={handleBookSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-sm font-medium">Patient</label>
            <select
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {patientsData?.items.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.fullName} ({p.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-sm font-medium">Chair</label>
              <select
                required
                value={chairId}
                onChange={(e) => setChairId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {chairs.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-sm font-medium">Dentist</label>
              <select
                required
                value={dentistId}
                onChange={(e) => setDentistId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {dentists.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="startTime"
              label="Start Time (UTC)"
              type="time"
              required
              value={startTimeLocal}
              onChange={(e) => setStartTimeLocal(e.target.value)}
            />
            <div className="space-y-1">
              <label className="block text-sm font-medium">Duration</label>
              <select
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="15">15 min</option>
                <option value="30">30 min</option>
                <option value="45">45 min</option>
                <option value="60">60 min</option>
                <option value="90">90 min</option>
              </select>
            </div>
          </div>

          <Input
            id="reason"
            label="Reason / Procedure"
            placeholder="Routine Checkup"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBookOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Booking...' : 'Confirm Booking'}
            </Button>
          </div>
        </form>
      </Modal>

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
              <span className="text-base font-semibold">{selectedAppt.patientId?.fullName}</span>
              <Badge tone="teal">{selectedAppt.status}</Badge>
            </div>
            <div className="space-y-1 text-slate-600 dark:text-slate-300">
              <p>Chair: {selectedAppt.chairId?.name}</p>
              <p>Dentist: {selectedAppt.dentistId?.fullName}</p>
              <p>
                Time: {selectedAppt.startTime.slice(0, 10)} · {selectedAppt.startTime.slice(11, 16)}–
                {selectedAppt.endTime.slice(11, 16)} UTC
              </p>
              {selectedAppt.reason && <p>Reason: {selectedAppt.reason}</p>}
            </div>

            {canEdit && (
              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <p className="text-xs font-medium uppercase text-slate-500">Update Status</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    AppointmentStatus.CONFIRMED,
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
