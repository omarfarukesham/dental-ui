'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { PatientBillingTab } from '@/components/billing/patient-billing-tab';
import { OdontogramTab } from '@/components/odontogram/odontogram-tab';
import { PatientFilesTab } from '@/components/patients/patient-files-tab';
import { PatientPrescriptionTab } from '@/components/patients/patient-prescription-tab';
import { PatientTimelineTab } from '@/components/patients/patient-timeline-tab';
import { TreatmentPlansTab } from '@/components/treatment-plans/treatment-plans-tab';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { patientsApi } from '@/lib/api/endpoints';

const TABS = ['Overview', 'Chart', 'Plan', 'Billing', 'Reports', 'Prescription', 'History'] as const;
type PatientTab = (typeof TABS)[number];

export default function PatientProfilePage() {
  const params = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<PatientTab>('Overview');

  const { data: patient, isLoading } = useQuery({
    queryKey: ['patient', params.id],
    queryFn: () => patientsApi.getById(params.id),
    enabled: Boolean(params.id),
  });

  if (isLoading) {
    return <p className="text-sm text-slate-500">Loading patient profile...</p>;
  }

  if (!patient) {
    return <p className="text-sm text-rose-600">Patient not found.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/patients"
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {patient.fullName}
            </h1>
            <Badge tone="neutral">{patient.patientCode}</Badge>
          </div>
          <p className="text-sm text-slate-500">
            {patient.phone} {patient.email ? `· ${patient.email}` : ''}
          </p>
        </div>
      </div>

      {/* Profile Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              activeTab === tab
                ? 'border-teal-600 text-teal-600 dark:text-teal-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'Overview' ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Demographics &amp; Contact
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Phone</dt>
                <dd className="font-medium">{patient.phone}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-medium">{patient.email ?? '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Gender</dt>
                <dd className="font-medium capitalize">{patient.gender ?? '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Address</dt>
                <dd className="font-medium">{patient.address ?? '—'}</dd>
              </div>
            </dl>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Medical Alerts &amp; Allergies
            </h2>
            <div>
              <p className="mb-1.5 text-xs font-medium uppercase text-slate-500">Allergies</p>
              <div className="flex flex-wrap gap-1.5">
                {patient.allergies.length ? (
                  patient.allergies.map((a) => (
                    <Badge key={a} tone="rose">
                      {a}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-slate-400">No known allergies</span>
                )}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium uppercase text-slate-500">Medical Alerts</p>
              <div className="flex flex-wrap gap-1.5">
                {patient.medicalAlerts.length ? (
                  patient.medicalAlerts.map((m) => (
                    <Badge key={m} tone="amber">
                      {m}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-slate-400">No medical alerts</span>
                )}
              </div>
            </div>
            {patient.notes && (
              <div>
                <p className="mb-1 text-xs font-medium uppercase text-slate-500">Notes</p>
                <p className="text-sm text-slate-700 dark:text-slate-300">{patient.notes}</p>
              </div>
            )}
          </Card>
        </div>
      ) : activeTab === 'Chart' ? (
        <OdontogramTab patientId={patient._id} />
      ) : activeTab === 'Plan' ? (
        <TreatmentPlansTab patientId={patient._id} patientName={patient.fullName} />
      ) : activeTab === 'Billing' ? (
        <PatientBillingTab patientId={patient._id} />
      ) : activeTab === 'Reports' ? (
        <PatientFilesTab patientId={patient._id} />
      ) : activeTab === 'Prescription' ? (
        <PatientPrescriptionTab patient={patient} />
      ) : (
        <PatientTimelineTab patientId={patient._id} />
      )}
    </div>
  );
}
