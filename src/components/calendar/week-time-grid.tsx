'use client';

import { getChairColorTheme } from '@/components/calendar/chair-colors';
import { AppointmentItem, AppointmentStatus, Chair } from '@/types';

const START_HOUR = 8;
const END_HOUR = 18;
const HOUR_HEIGHT = 64; // px per hour

function getUtcMinutes(iso: string): number {
  const d = new Date(iso);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

function formatHourLabel(hour: number): string {
  if (hour === 12) return '12 pm';
  if (hour > 12) return `${hour - 12} pm`;
  return `${hour} am`;
}

interface WeekTimeGridProps {
  weekStartStr: string;
  selectedDate: string;
  chairs: Chair[];
  appointments: AppointmentItem[];
  canEdit: boolean;
  onSelectSlot: (startIso: string) => void;
  onSelectAppointment: (appt: AppointmentItem) => void;
}

export function WeekTimeGrid({
  weekStartStr,
  selectedDate,
  chairs,
  appointments,
  canEdit,
  onSelectSlot,
  onSelectAppointment,
}: WeekTimeGridProps) {
  const start = new Date(`${weekStartStr}T00:00:00.000Z`);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getTime() + i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const weekday = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
    const dayNum = d.getUTCDate();
    return { key, weekday, dayNum };
  });

  const hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);
  const chairIndexMap = new Map(chairs.map((c, idx) => [c._id, idx]));

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[780px]">
        {/* Day Headers */}
        <div
          className="grid border-b border-slate-200 dark:border-slate-800"
          style={{ gridTemplateColumns: '64px repeat(7, minmax(100px, 1fr))' }}
        >
          <div className="py-3 text-center text-[11px] font-medium text-slate-400">UTC</div>
          {days.map((day) => {
            const isSelected = day.key === selectedDate;
            return (
              <div
                key={day.key}
                className="flex flex-col items-center justify-center border-l border-slate-100 py-2.5 dark:border-slate-800"
              >
                <span className="text-[11px] font-medium text-slate-400">{day.weekday}</span>
                <span
                  className={`mt-1 flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${
                    isSelected
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {day.dayNum}
                </span>
              </div>
            );
          })}
        </div>

        {/* Time Grid */}
        <div
          className="relative grid"
          style={{ gridTemplateColumns: '64px repeat(7, minmax(100px, 1fr))' }}
        >
          {/* Hour Labels */}
          <div>
            {hours.map((h) => (
              <div
                key={h}
                style={{ height: HOUR_HEIGHT }}
                className="border-b border-slate-100 pr-2 pt-1 text-right text-[11px] text-slate-400 dark:border-slate-800/70"
              >
                {formatHourLabel(h)}
              </div>
            ))}
          </div>

          {/* 7 Day Columns */}
          {days.map((day) => {
            const dayAppts = appointments.filter(
              (a) =>
                a.startTime.slice(0, 10) === day.key &&
                a.status !== AppointmentStatus.CANCELLED,
            );

            return (
              <div
                key={day.key}
                className="relative border-l border-slate-100 dark:border-slate-800"
              >
                {hours.map((h) => {
                  const slotIso = `${day.key}T${String(h).padStart(2, '0')}:00:00.000Z`;
                  return (
                    <div
                      key={h}
                      style={{ height: HOUR_HEIGHT }}
                      onClick={() => {
                        if (canEdit) onSelectSlot(slotIso);
                      }}
                      className={`border-b border-slate-100 transition dark:border-slate-800/70 ${
                        canEdit ? 'cursor-pointer hover:bg-teal-50/30 dark:hover:bg-teal-950/20' : ''
                      }`}
                    />
                  );
                })}

                {/* Positioned Appointments */}
                {dayAppts.map((appt) => {
                  const startMin = Math.max(getUtcMinutes(appt.startTime), START_HOUR * 60);
                  const endMin = Math.min(getUtcMinutes(appt.endTime), (END_HOUR + 1) * 60);
                  if (endMin <= startMin) return null;

                  const top = ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT;
                  const height = Math.max(((endMin - startMin) / 60) * HOUR_HEIGHT - 3, 28);

                  const chairIdx = chairIndexMap.get(appt.chairId?._id ?? '') ?? 0;
                  const theme = getChairColorTheme(chairIdx);
                  const isAwaiting = appt.status === AppointmentStatus.BOOKED;

                  return (
                    <button
                      key={appt._id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectAppointment(appt);
                      }}
                      style={{
                        top: top + 1,
                        height,
                        borderLeftColor: theme.accent,
                      }}
                      className={`absolute inset-x-1 z-10 flex flex-col items-start overflow-hidden rounded-lg border border-l-4 px-2 py-1 text-left transition hover:shadow-md ${theme.bg} ${theme.border} ${
                        isAwaiting ? 'border-dashed' : 'border-solid'
                      }`}
                    >
                      <span className={`truncate w-full text-[11px] font-bold ${theme.text}`}>
                        {appt.patientId?.fullName ?? 'Patient'}
                      </span>
                      <span className="truncate w-full text-[10px] text-slate-600 dark:text-slate-300">
                        {appt.serviceName || appt.reason || appt.chairId?.code}
                      </span>
                    </button>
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
