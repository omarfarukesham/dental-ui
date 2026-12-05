'use client';

import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { OdontogramTab } from '@/components/odontogram/odontogram-tab';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { odontogramApi, patientsApi } from '@/lib/api/endpoints';

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .slice(0, 2)
    .join('');
}

function ToothChartsContent() {
  const searchParams = useSearchParams();
  const initialPatientId = searchParams.get('patientId') ?? '';
  const [selectedPatientId, setSelectedPatientId] = useState(initialPatientId);

  const { data: patientsPage, isLoading: patientsLoading } = useQuery({
    queryKey: ['patients', 'tooth-charts-picker'],
    queryFn: () => patientsApi.list({ page: 1, limit: 50 }),
  });

  const patients = useMemo(() => patientsPage?.items ?? [], [patientsPage]);

  const activePatient = useMemo(() => {
    if (!patients.length) return null;
    return patients.find((p) => p._id === selectedPatientId) ?? patients[0];
  }, [patients, selectedPatientId]);

  const activePatientId = activePatient?._id ?? '';

  const { data: odontogram } = useQuery({
    queryKey: ['odontogram', activePatientId],
    queryFn: () => odontogramApi.getChart(activePatientId),
    enabled: Boolean(activePatientId),
  });

  const history = useMemo(() => odontogram?.events ?? [], [odontogram]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tooth charts</h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Click a tooth or surface to record a condition. Every change is dated and keeps the
            dentist&apos;s name
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => window.print()}
            className="bg-white text-xs"
          >
            <Printer className="h-3.5 w-3.5" />
            Print chart
          </Button>
          {activePatientId && (
            <Link
              href={`/treatment-plans?patientId=${activePatientId}`}
              className="rounded-lg bg-[#0D7377] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0B6164]"
            >
              New treatment plan
            </Link>
          )}
        </div>
      </div>

      {/* Patient Selector Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        {patientsLoading ? (
          <p className="text-xs text-slate-500">Loading patients...</p>
        ) : !activePatient ? (
          <p className="text-xs text-slate-500">
            No patients found.{' '}
            <Link href="/patients" className="font-semibold text-[#0D7377] hover:underline">
              Add a patient
            </Link>{' '}
            to begin charting.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#127C85] text-sm font-bold text-white">
                {getInitials(activePatient.fullName)}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">{activePatient.fullName}</h2>
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                    {activePatient.patientCode}
                  </span>
                  {activePatient.allergies && (
                    <Badge tone="rose">Allergy: {activePatient.allergies}</Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {activePatient.gender ? `${activePatient.gender} · ` : ''}
                  {activePatient.phone}
                  {activePatient.email ? ` · ${activePatient.email}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={activePatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#0D7377] focus:outline-none"
              >
                {patients.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.fullName} ({p.patientCode})
                  </option>
                ))}
              </select>
              <Link
                href={`/patients/${activePatientId}`}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Full Profile
              </Link>
            </div>
          </>
        )}
      </div>

      {/* Main Odontogram Chart + Chart History */}
      {activePatientId && (
        <>
          <OdontogramTab patientId={activePatientId} />

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Chart history</h3>
              <span className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                {history.length} recorded changes
              </span>
            </div>

            {!history.length ? (
              <p className="py-4 text-xs text-slate-400">
                No chart conditions recorded yet. Select a tooth above to record findings.
              </p>
            ) : (
              <div className="relative space-y-3 pl-5 before:absolute before:top-2 before:bottom-2 before:left-1.5 before:w-0.5 before:bg-teal-200">
                {history.slice(0, 8).map((ev) => (
                  <div key={ev._id} className="relative text-xs">
                    <span className="absolute top-1 -left-[19px] h-2.5 w-2.5 rounded-full border-2 border-white bg-[#0D7377]" />
                    <p className="font-semibold text-slate-900">
                      {new Date(ev.recordedAt).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      · <span className="capitalize">{ev.condition.replace('_', ' ')}</span>, tooth{' '}
                      {ev.toothCode}
                    </p>
                    <p className="text-slate-500">
                      {ev.dentistName} · Surface: {ev.surface}
                      {ev.note ? ` · ${ev.note}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function ToothChartsPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center text-sm text-slate-500">Loading...</div>}>
      <ToothChartsContent />
    </Suspense>
  );
}
