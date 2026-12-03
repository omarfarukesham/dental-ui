'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { clinicApi } from '@/lib/api/endpoints';
import { ModuleName, ModulePermissionsMap, Role } from '@/types';

const CONFIGURABLE_ROLES: Role[] = [Role.DENTIST, Role.RECEPTIONIST, Role.USER];

export function RolePermissionsTab() {
  const queryClient = useQueryClient();
  const [selectedRole, setSelectedRole] = useState<Role>(Role.DENTIST);
  const [draft, setDraft] = useState<ModulePermissionsMap>({});
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const { data: records, isLoading } = useQuery({
    queryKey: ['role-permissions'],
    queryFn: clinicApi.getRolePermissions,
  });

  useEffect(() => {
    const record = records?.find((r) => r.role === selectedRole);
    if (record) {
      setDraft(record.modules);
    }
  }, [records, selectedRole]);

  const mutation = useMutation({
    mutationFn: () => {
      const permissions = Object.values(ModuleName).map((mod) => ({
        module: mod,
        view: Boolean(draft[mod]?.view),
        edit: Boolean(draft[mod]?.edit),
      }));
      return clinicApi.updateRolePermissions(selectedRole, permissions);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['role-permissions'] });
      setSavedMsg(`Permissions updated for ${selectedRole}.`);
    },
  });

  const toggle = (mod: ModuleName, key: 'view' | 'edit') => {
    setSavedMsg(null);
    setDraft((prev) => {
      const current = prev[mod] ?? { view: false, edit: false };
      const next = { ...current, [key]: !current[key] };
      if (key === 'edit' && next.edit) next.view = true;
      if (key === 'view' && !next.view) next.edit = false;
      return { ...prev, [mod]: next };
    });
  };

  if (isLoading) return <p className="text-sm text-slate-500">Loading role permissions...</p>;

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Role &amp; Module Permissions
          </h2>
          <p className="text-xs text-slate-500">
            Configure module access separately for Dentist, Receptionist, and User
          </p>
        </div>

        <div className="flex gap-1.5">
          {CONFIGURABLE_ROLES.map((r) => (
            <Button
              key={r}
              size="sm"
              variant={selectedRole === r ? 'primary' : 'outline'}
              onClick={() => {
                setSelectedRole(r);
                setSavedMsg(null);
              }}
            >
              {r}
            </Button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
            <tr>
              <th className="py-2.5 pr-4">Module</th>
              <th className="py-2.5 pr-4 text-center">View</th>
              <th className="py-2.5 text-center">Edit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {Object.values(ModuleName).map((mod) => {
              const access = draft[mod] ?? { view: false, edit: false };
              return (
                <tr key={mod}>
                  <td className="py-2.5 pr-4 font-medium capitalize text-slate-800 dark:text-slate-200">
                    {mod.replace(/_/g, ' ')}
                  </td>
                  <td className="py-2.5 pr-4 text-center">
                    <input
                      type="checkbox"
                      checked={access.view}
                      onChange={() => toggle(mod, 'view')}
                      className="h-4 w-4 accent-teal-600"
                    />
                  </td>
                  <td className="py-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={access.edit}
                      onChange={() => toggle(mod, 'edit')}
                      className="h-4 w-4 accent-teal-600"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {savedMsg && <p className="text-sm text-teal-600 dark:text-teal-400">{savedMsg}</p>}

      <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
        {mutation.isPending ? 'Saving...' : `Save ${selectedRole} Permissions`}
      </Button>
    </Card>
  );
}
