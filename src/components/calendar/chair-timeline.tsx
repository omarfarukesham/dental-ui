'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { AppointmentItem, AppointmentStatus, BlockedTimeItem, Chair, WorkingHour } from '@/types';

const START_HOUR = 8;
const END_HOUR = 19;
const SLOT_MINUTES = 30;
const ROW_HEIGHT = 44; // px per 30-min slot

const STATUS_BADGE: Record<AppointmentStatus, 'blue' | 'teal' | 'neutral' | 'amber' | 'rose'> = {
  [AppointmentStatus.BOOKED]: 'blue',
  [AppointmentStatus.CONFIRMED]: 'teal',
  [AppointmentStatus.CHECKED_IN]: 'teal',
  [AppointmentStatus.COMPLETED]: 'neutral',
  [AppointmentStatus.NO_SHOW]: 'amber',
  [AppointmentStatus.CANCELLED]: 'rose',
};

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function getUtcMinutes(iso: string): number {
  const d = new Date(iso);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

function formatUtcTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

interface ChairTimelineProps {
  dateStr: string;
  chairs: Chair[];
  appointments: AppointmentItem[];
  blockedTimes: BlockedTimeItem[];
  workingHours: WorkingHour[];
  canEdit: boolean;
  onSelectSlot: (chairId: string, startIso: string) => void;
  onSelectAppointment: (appt: AppointmentItem) => void;
  onReschedule: (appt: AppointmentItem, newChairId: string, newStartIso: string) => void;
  onResize: (appt: AppointmentItem, deltaMinutes: number) => void;
}

export function ChairTimeline({
  dateStr,
  chairs,
  appointments,
  blockedTimes,
  workingHours,
  canEdit,
  onSelectSlot,
  onSelectAppointment,
  onReschedule,
  onResize,
}: ChairTimelineProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const selectedDate = new Date(`${dateStr}T00:00:00.000Z`);
  const dayConfig = workingHours.find((w) => w.dayOfWeek === selectedDate.getUTCDay());
  const openMin = dayConfig?.isOpen ? parseMinutes(dayConfig.openTime) : -1;
  const closeMin = dayConfig?.isOpen ? parseMinutes(dayConfig.closeTime) : -1;

  const totalSlots = ((END_HOUR - START_HOUR) * 60) / SLOT_MINUTES;
  const slots = Array.from({ length: totalSlots }, (_, idx) => {
    const minutes = START_HOUR * 60 + idx * SLOT_MINUTES;
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    return { minutes, label: `${hh}:${mm}` };
  });

  const handleDrop = (chairId: string, slotMinutes: number) => {
    if (!canEdit || !draggingId) return;
    const appt = appointments.find((a) => a._id === draggingId);
    setDraggingId(null);
    if (!appt) return;
    const hh = String(Math.floor(slotMinutes / 60)).padStart(2, '0');
    const mm = String(slotMinutes % 60).padStart(2, '0');
    onReschedule(appt, chairId, `${dateStr}T${hh}:${mm}:00.000Z`);
  };

  if (!chairs.length) {
    return (
      <p className="py-8 text-center text-sm text-slate-500">
        No active dental chairs configured. Add chairs in Clinic &amp; Admin settings.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="min-w-[720px]">
        {/* Chair Header */}
        <div
          className="grid border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60"
          style={{ gridTemplateColumns: `80px repeat(${chairs.length}, minmax(180px, 1fr))` }}
        >
          <div className="px-3 py-3 text-xs font-semibold uppercase text-slate-500">UTC</div>
          {chairs.map((chair) => (
            <div
              key={chair._id}
              className="border-l border-slate-200 px-3 py-3 dark:border-slate-800"
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {chair.name}
              </p>
              <p className="text-xs text-slate-500">
                {chair.code}
                {chair.room ? ` · ${chair.room}` : ''}
              </p>
            </div>
          ))}
        </div>

        {/* Timeline Grid */}
        <div
          className="relative grid"
          style={{ gridTemplateColumns: `80px repeat(${chairs.length}, minmax(180px, 1fr))` }}
        >
          {/* Time Labels */}
          <div>
            {slots.map((slot) => (
              <div
                key={slot.minutes}
                style={{ height: ROW_HEIGHT }}
                className="border-b border-slate-100 px-3 pt-1 text-xs text-slate-400 dark:border-slate-800/70"
              >
                {slot.label}
              </div>
            ))}
          </div>

          {/* Chair Lanes */}
          {chairs.map((chair) => {
            const chairAppts = appointments.filter(
              (a) => a.chairId?._id === chair._id && a.status !== AppointmentStatus.CANCELLED,
            );
            const chairBlocks = blockedTimes.filter(
              (b) => !b.chairId || b.chairId === chair._id,
            );

            return (
              <div
                key={chair._id}
                className="relative border-l border-slate-200 dark:border-slate-800"
              >
                {slots.map((slot) => {
                  const isClosed =
                    openMin < 0 || slot.minutes < openMin || slot.minutes >= closeMin;
                  const slotIso = `${dateStr}T${slot.label}:00.000Z`;
                  return (
                    <div
                      key={slot.minutes}
                      style={{ height: ROW_HEIGHT }}
                      onDragOver={(e) => {
                        if (canEdit) e.preventDefault();
                      }}
                      onDrop={() => handleDrop(chair._id, slot.minutes)}
                      onClick={() => {
                        if (canEdit && !isClosed) onSelectSlot(chair._id, slotIso);
                      }}
                      className={`border-b border-slate-100 transition dark:border-slate-800/70 ${
                        isClosed
                          ? 'bg-slate-100/80 dark:bg-slate-950/60'
                          : canEdit
                            ? 'cursor-pointer hover:bg-teal-50/40 dark:hover:bg-teal-950/20'
                            : ''
                      }`}
                    />
                  );
                })}

                {/* Blocked Time Overlays */}
                {chairBlocks.map((block) => {
                  const startMin = Math.max(getUtcMinutes(block.startTime), START_HOUR * 60);
                  const endMin = Math.min(getUtcMinutes(block.endTime), END_HOUR * 60);
                  if (endMin <= startMin) return null;
                  const top = ((startMin - START_HOUR * 60) / SLOT_MINUTES) * ROW_HEIGHT;
                  const height = ((endMin - startMin) / SLOT_MINUTES) * ROW_HEIGHT;
                  return (
                    <div
                      key={block._id}
                      style={{ top, height }}
                      className="pointer-events-none absolute inset-x-1 z-10 flex items-center justify-center rounded-md border border-dashed border-slate-400 bg-slate-200/70 px-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300"
                    >
                      Blocked: {block.reason}
                    </div>
                  );
                })}

                {/* Appointment Cards */}
                {chairAppts.map((appt) => {
                  const startMin = getUtcMinutes(appt.startTime);
                  const endMin = getUtcMinutes(appt.endTime);
                  const top = ((startMin - START_HOUR * 60) / SLOT_MINUTES) * ROW_HEIGHT;
                  const height = Math.max(
                    ((endMin - startMin) / SLOT_MINUTES) * ROW_HEIGHT - 2,
                    28,
                  );

                  return (
                    <div
                      key={appt._id}
                      draggable={canEdit}
                      onDragStart={() => setDraggingId(appt._id)}
                      onDragEnd={() => setDraggingId(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectAppointment(appt);
                      }}
                      style={{
                        top: top + 1,
                        height,
                        borderLeftColor: appt.dentistId?.calendarColor ?? '#0d9488',
                      }}
                      className="absolute inset-x-1 z-20 flex cursor-pointer flex-col justify-between overflow-hidden rounded-lg border border-l-4 border-slate-200 bg-white p-1.5 text-xs shadow-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                          {appt.patientId?.fullName ?? 'Patient'}
                        </span>
                        <Badge tone={STATUS_BADGE[appt.status]}>{appt.status}</Badge>
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate">
                          {formatUtcTime(appt.startTime)}–{formatUtcTime(appt.endTime)} ·{' '}
                          {appt.dentistId?.fullName}
                        </span>
                        {canEdit && (
                          <div
                            className="flex shrink-0 gap-0.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              title="Shorten 15m"
                              onClick={() => onResize(appt, -15)}
                              className="rounded bg-slate-100 px-1 hover:bg-slate-200 dark:bg-slate-700"
                            >
                              -15
                            </button>
                            <button
                              type="button"
                              title="Extend 15m"
                              onClick={() => onResize(appt, 15)}
                              className="rounded bg-slate-100 px-1 hover:bg-slate-200 dark:bg-slate-700"
                            >
                              +15
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
