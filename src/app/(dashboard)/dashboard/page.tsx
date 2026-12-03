'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2, Armchair, ShieldCheck, Users } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { clinicApi, patientsApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { ModuleName, Role } from '@/types';

export default function DashboardPage() {
  const { user, permissions, hasModuleAccess } = useAuth();
  const isStaff = user?.role !== Role.USER;

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
    enabled: isStaff,
  });

  const { data: chairs } = useQuery({
    queryKey: ['chairs'],
    queryFn: () => clinicApi.getChairs(false),
    enabled: isStaff,
  });

  const { data: patients } = useQuery({
    queryKey: ['patients', 'summary'],
    queryFn: () => patientsApi.list({ page: 1, limit: 5 }),
    enabled: hasModuleAccess(ModuleName.PATIENTS, 'view'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Welcome back, {user?.fullName}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Signed in as <span className="font-medium">{user?.role}</span>
        </p>
      </div>

      {isStaff ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Clinic</span>
              <Building2 className="h-4 w-4 text-teal-600" />
            </div>
            <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {settings?.clinicName ?? 'Loading...'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {settings ? `${settings.currency} · ${settings.toothNumberingSystem}` : ''}
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Active Chairs</span>
              <Armchair className="h-4 w-4 text-teal-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {chairs?.length ?? 0}
            </p>
            <Link href="/settings" className="mt-1 inline-block text-xs text-teal-600 hover:underline">
              Manage chairs
            </Link>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Patients</span>
              <Users className="h-4 w-4 text-teal-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {patients?.total ?? '—'}
            </p>
            {hasModuleAccess(ModuleName.PATIENTS, 'view') && (
              <Link
                href="/patients"
                className="mt-1 inline-block text-xs text-teal-600 hover:underline"
              >
                Open patient directory
              </Link>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Role Access</span>
              <ShieldCheck className="h-4 w-4 text-teal-600" />
            </div>
            <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {user?.role}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {Object.values(permissions).filter((p) => p.view || p.edit).length} modules enabled
            </p>
          </Card>
        </div>
      ) : (
        <Card>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            User Account Ready
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Your account is verified. An administrator can assign module permissions or staff roles
            from Clinic &amp; Admin settings.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(permissions)
              .filter(([, access]) => access.view || access.edit)
              .map(([mod]) => (
                <Badge key={mod} tone="teal">
                  {mod}
                </Badge>
              ))}
          </div>
        </Card>
      )}
    </div>
  );
}
