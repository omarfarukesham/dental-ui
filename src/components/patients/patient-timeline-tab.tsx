'use client';

import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { patientsApi } from '@/lib/api/endpoints';
import { PatientTimelineEvent } from '@/types';

const TYPE_TONE: Record<
  PatientTimelineEvent['type'],
  'blue' | 'teal' | 'amber' | 'rose' | 'neutral'
> = {
  appointment: 'blue',
  visit_note: 'teal',
  chart_change: 'amber',
  treatment_plan: 'neutral',
  invoice: 'rose',
  attachment: 'blue',
};

export function PatientTimelineTab({ patientId }: { patientId: string }) {
  const { data: events = [], isLoading } = useQuery({
    queryKey: ['timeline', patientId],
    queryFn: () => patientsApi.getTimeline(patientId),
  });

  if (isLoading) return <p className="text-sm text-slate-500">Loading patient timeline...</p>;

  return (
    <Card className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Combined Patient History
        </h3>
        <p className="text-xs text-slate-500">
          Visits, clinical notes, odontogram changes, treatment plans, invoices, and files
        </p>
      </div>

      {!events.length ? (
        <p className="py-6 text-center text-sm text-slate-500">No history recorded yet.</p>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <div
              key={`${ev.type}-${ev.id}`}
              className="flex flex-col gap-1 rounded-lg border border-slate-100 p-3 dark:border-slate-800"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone={TYPE_TONE[ev.type]}>{ev.type.replace('_', ' ')}</Badge>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {ev.title}
                  </span>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(ev.date).toLocaleString()}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{ev.description}</p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
