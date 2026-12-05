'use client';

import { getChairColorTheme } from '@/components/calendar/chair-colors';
import { AppointmentItem, AppointmentStatus, Chair } from '@/types';

const START_HOUR = 8;
const END_HOUR = 18;
const HOUR_HEIGHT = 80; // px per hour (30 min = 40px)

function getUtcMinutes(iso: string): number {
  const d = new Date(iso);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

function formatHourLabel(hour: number): string {
  if (hour === 12) return '12 pm';
  if (hour > 12) return `${hour - 12} pm`;
  return `${hour} am`;
}

interface PositionedAppt {
  appt: AppointmentItem;
  startMin: number;
  endMin: number;
  colIndex: number;
  colCount: number;
}

/**
 * Packs overlapping appointments within a single day column into non-overlapping
 * side-by-side lanes (similar to Google Calendar / FullCalendar).
 */
function layoutDayAppointments(appts: AppointmentItem[]): PositionedAppt[] {
  const normalized = appts
    .map((appt) => {
      const startMin = Math.max(getUtcMinutes(appt.startTime), START_HOUR * 60);
      const endMin = Math.min(getUtcMinutes(appt.endTime), (END_HOUR + 1) * 60);
      return { appt, startMin, endMin };
    })
    .filter((item) => item.endMin > item.startMin)
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  if (normalized.length === 0) return [];

  // Group into connected overlap clusters
  const clusters: Array<typeof normalized> = [];
  let currentCluster: typeof normalized = [];
  let clusterEnd = -1;

  for (const item of normalized) {
    if (currentCluster.length === 0 || item.startMin < clusterEnd) {
      currentCluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.endMin);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterEnd = item.endMin;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const result: PositionedAppt[] = [];

  for (const cluster of clusters) {
    const laneEnds: number[] = [];
    const assigned: Array<{
      appt: AppointmentItem;
      startMin: number;
      endMin: number;
      colIndex: number;
    }> = [];

    for (const item of cluster) {
      let lane = laneEnds.findIndex((end) => end <= item.startMin);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(item.endMin);
      } else {
        laneEnds[lane] = item.endMin;
      }
      assigned.push({ ...item, colIndex: lane });
    }

    const colCount = laneEnds.length;
    for (const item of assigned) {
      result.push({ ...item, colCount });
    }
  }

  return result;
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
      <div className="min-w-[840px]">
        {/* Day Headers */}
        <div
          className="grid border-b border-slate-200 dark:border-slate-800"
          style={{ gridTemplateColumns: '60px repeat(7, minmax(110px, 1fr))' }}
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
          style={{ gridTemplateColumns: '60px repeat(7, minmax(110px, 1fr))' }}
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
            const positioned = layoutDayAppointments(dayAppts);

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

                {/* Side-by-side Non-overlapping Appointment Cards */}
                {positioned.map(({ appt, startMin, endMin, colIndex, colCount }) => {
                  const top = ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT + 1;
                  const height = Math.max(((endMin - startMin) / 60) * HOUR_HEIGHT - 2, 24);
                  const isCompact = height < 36;

                  const chairIdx = chairIndexMap.get(appt.chairId?._id ?? '') ?? 0;
                  const theme = getChairColorTheme(chairIdx);
                  const isAwaiting = appt.status === AppointmentStatus.BOOKED;

                  const widthPct = 100 / colCount;
                  const leftPct = colIndex * widthPct;

                  const tooltipText = `${appt.patientId?.fullName ?? 'Patient'} · ${appt.startTime.slice(11, 16)}–${appt.endTime.slice(11, 16)} · ${appt.chairId?.name ?? ''} · ${appt.dentistId?.fullName ?? ''}`;

                  return (
                    <button
                      key={appt._id}
                      type="button"
                      title={tooltipText}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectAppointment(appt);
                      }}
                      style={{
                        top,
                        height,
                        left: `calc(${leftPct}% + 2px)`,
                        width: `calc(${widthPct}% - 4px)`,
                        borderLeftColor: theme.accent,
                      }}
                      className={`absolute z-10 flex flex-col justify-center overflow-hidden rounded-md border border-l-[3px] px-1.5 text-left leading-tight transition hover:z-20 hover:shadow-md ${theme.bg} ${theme.border} ${
                        isAwaiting ? 'border-dashed' : 'border-solid'
                      }`}
                    >
                      <span className={`w-full truncate text-[11px] font-semibold ${theme.text}`}>
                        {appt.patientId?.fullName ?? 'Patient'}
                      </span>
                      {!isCompact && (
                        <span className="w-full truncate text-[10px] text-slate-600 dark:text-slate-300">
                          {appt.serviceName || appt.reason || appt.chairId?.code}
                        </span>
                      )}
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
