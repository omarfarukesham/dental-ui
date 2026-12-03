'use client';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { AppointmentItem, AppointmentStatus } from '@/types';

interface WeekOverviewProps {
  weekStartStr: string;
  appointments: AppointmentItem[];
  onSelectDay: (dateStr: string) => void;
  onSelectAppointment: (appt: AppointmentItem) => void;
}

export function WeekOverview({
  weekStartStr,
  appointments,
  onSelectDay,
  onSelectAppointment,
}: WeekOverviewProps) {
  const start = new Date(`${weekStartStr}T00:00:00.000Z`);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getTime() + i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    return { key, label };
  });

  return (
    <div className="grid gap-3 md:grid-cols-7">
      {days.map((day) => {
        const dayAppts = appointments.filter(
          (a) =>
            a.startTime.slice(0, 10) === day.key && a.status !== AppointmentStatus.CANCELLED,
        );
        return (
          <Card key={day.key} className="flex flex-col gap-2 p-3">
            <button
              type="button"
              onClick={() => onSelectDay(day.key)}
              className="border-b border-slate-100 pb-2 text-left text-xs font-semibold text-teal-600 hover:underline dark:border-slate-800"
            >
              {day.label}
            </button>

            {dayAppts.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">No bookings</p>
            ) : (
              <div className="space-y-1.5">
                {dayAppts.map((appt) => (
                  <button
                    key={appt._id}
                    type="button"
                    onClick={() => onSelectAppointment(appt)}
                    className="w-full rounded-lg border border-slate-200 p-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                  >
                    <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                      {appt.patientId?.fullName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {appt.startTime.slice(11, 16)} · {appt.chairId?.code}
                    </p>
                    <div className="mt-1">
                      <Badge tone="teal">{appt.status}</Badge>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
