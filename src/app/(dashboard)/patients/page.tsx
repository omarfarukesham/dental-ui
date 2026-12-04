'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { patientsApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { ModuleName, Role } from '@/types';

export default function PatientsPage() {
  const { user, hasModuleAccess } = useAuth();
  const isDentist = user?.role === Role.DENTIST;
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [allergies, setAllergies] = useState('');
  const [medicalAlerts, setMedicalAlerts] = useState('');

  const canEdit = hasModuleAccess(ModuleName.PATIENTS, 'edit');

  const { data, isLoading } = useQuery({
    queryKey: ['patients', search, page],
    queryFn: () => patientsApi.list({ search, page, limit: 15 }),
  });

  const createMutation = useMutation({
    mutationFn: patientsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      setModalOpen(false);
      setFirstName('');
      setLastName('');
      setPhone('');
      setEmail('');
      setAllergies('');
      setMedicalAlerts('');
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to create patient');
    },
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate({
      firstName,
      lastName,
      phone,
      email: email || undefined,
      allergies: allergies
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      medicalAlerts: medicalAlerts
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Patients</h1>
          <p className="text-sm text-slate-500">
            {isDentist
              ? 'Showing patients booked with your profile'
              : 'Search records, allergies, and medical alerts'}
          </p>
        </div>
        {canEdit && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            New Patient
          </Button>
        )}
      </div>

      <Card className="space-y-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, phone, email, or code..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        {isLoading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading patients...</p>
        ) : !data?.items.length ? (
          <p className="py-8 text-center text-sm text-slate-500">No patients found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-3 pr-4">Code</th>
                  <th className="py-3 pr-4">Name</th>
                  <th className="py-3 pr-4">Phone</th>
                  <th className="py-3 pr-4">Alerts &amp; Allergies</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.items.map((patient) => (
                  <tr key={patient._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4 font-mono text-xs text-slate-500">
                      {patient.patientCode}
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      {patient.fullName}
                      {patient.email && (
                        <div className="text-xs font-normal text-slate-500">{patient.email}</div>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                      {patient.phone}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap gap-1">
                        {patient.allergies.map((a) => (
                          <Badge key={a} tone="rose">
                            Allergy: {a}
                          </Badge>
                        ))}
                        {patient.medicalAlerts.map((m) => (
                          <Badge key={m} tone="amber">
                            {m}
                          </Badge>
                        ))}
                        {!patient.allergies.length && !patient.medicalAlerts.length && (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        href={`/patients/${patient._id}`}
                        className="text-sm font-medium text-teal-600 hover:underline"
                      >
                        Open Profile
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={modalOpen} title="Add New Patient" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="firstName"
              label="First Name"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
            <Input
              id="lastName"
              label="Last Name"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </div>
          <Input
            id="phone"
            label="Phone"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Input
            id="email"
            label="Email (optional)"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            id="allergies"
            label="Allergies (comma separated)"
            placeholder="Penicillin, Latex"
            value={allergies}
            onChange={(e) => setAllergies(e.target.value)}
          />
          <Input
            id="medicalAlerts"
            label="Medical Alerts (comma separated)"
            placeholder="Hypertension, Diabetes"
            value={medicalAlerts}
            onChange={(e) => setMedicalAlerts(e.target.value)}
          />
          {formError && <p className="text-sm text-rose-600">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Create Patient'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
