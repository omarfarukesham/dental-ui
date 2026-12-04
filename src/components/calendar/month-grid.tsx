'use client';

import { getChairColorTheme } from '@/components/calendar/chair-colors';
import { AppointmentItem, AppointmentStatus, Chair } from '@/types';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface MonthGridProps {
  dateStr: string;
  chairs: Chair[];
  appointments: AppointmentItem[];
  onSelectDay: (dayStr: string) => void;
  onSelectAppointment: (appt: AppointmentItem) => void;
}

export function MonthGrid({
  dateStr,
  chairs,
  appointments,
  onSelectDay,
  onSelectAppointment,
}: MonthGridProps) {
  const refDate = new Date(`${dateStr}T00:00:00.000Z`);
  const year = refDate.getUTCFullYear();
  const month = refDate.getUTCMonth();
  const firstOfMonth = new Date(Date.UTC(year, month, 1));
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const startOffset = (firstOfMonth.getUTCDay() + 6) % 7;

  const chairIndexMap = new Map(chairs.map((c, idx) => [c._id, idx]));

  const cells: Array<{ key: string; dayNum: number } | null> = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ key, dayNum: day });
  }

  return (
    <div>
      <div className="grid grid-cols-7 border-b border-slate-200 text-center text-xs font-semibold text-slate-500 dark:border-slate-800">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-2.5">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="min-h-24 bg-slate-50/40 dark:bg-slate-950/30" />;
          }
          const dayAppts = appointments.filter(
            (a) =>
              a.startTime.slice(0, 10) === cell.key && a.status !== AppointmentStatus.CANCELLED,
          );
          const isSelected = cell.key === dateStr;

          return (
            <div
              key={cell.key}
              onClick={() => onSelectDay(cell.key)}
              className="min-h-24 cursor-pointer p-1.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
            >
              <div className="mb-1 flex justify-end">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                    isSelected
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {cell.dayNum}
                </span>
              </div>
              <div className="space-y-1">
                {dayAppts.slice(0, 3).map((appt) => {
                  const chairIdx = chairIndexMap.get(appt.chairId?._id ?? '') ?? 0;
                  const theme = getChairColorTheme(chairIdx);
                  return (
                    <button
                      key={appt._id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectAppointment(appt);
                      }}
                      className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium ${theme.bg} ${theme.text}`}
                    >
                      {appt.startTime.slice(11, 16)} {appt.patientId?.fullName}
                    </button>
                  );
                })}
                {dayAppts.length > 3 && (
                  <p className="px-1 text-[10px] font-medium text-slate-400">
                    +{dayAppts.length - 3} more
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
