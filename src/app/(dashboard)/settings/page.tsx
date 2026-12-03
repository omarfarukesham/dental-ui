'use client';

import { useState } from 'react';
import { AuditLogsTab } from '@/components/settings/audit-logs-tab';
import { ChairsTab } from '@/components/settings/chairs-tab';
import { ClinicSettingsTab } from '@/components/settings/clinic-settings-tab';
import { RolePermissionsTab } from '@/components/settings/role-permissions-tab';
import { UsersTab } from '@/components/settings/users-tab';
import { useAuth } from '@/providers/auth-provider';
import { Role } from '@/types';

type SettingsTab = 'clinic' | 'chairs' | 'users' | 'permissions' | 'audit';

export default function SettingsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === Role.ADMIN;
  const [activeTab, setActiveTab] = useState<SettingsTab>('clinic');

  const tabs: Array<{ id: SettingsTab; label: string; adminOnly?: boolean }> = [
    { id: 'clinic', label: 'Clinic Info' },
    { id: 'chairs', label: 'Chairs' },
    { id: 'users', label: 'Users & Dentists', adminOnly: true },
    { id: 'permissions', label: 'Role Permissions', adminOnly: true },
    { id: 'audit', label: 'Audit Logs', adminOnly: true },
  ];

  const visibleTabs = tabs.filter((t) => !t.adminOnly || isAdmin);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Clinic &amp; Administration
        </h1>
        <p className="text-sm text-slate-500">
          Manage clinic configuration, chairs, staff accounts, module permissions, and audit trails
        </p>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              activeTab === tab.id
                ? 'border-teal-600 text-teal-600 dark:text-teal-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'clinic' && <ClinicSettingsTab />}
      {activeTab === 'chairs' && <ChairsTab />}
      {activeTab === 'users' && isAdmin && <UsersTab />}
      {activeTab === 'permissions' && isAdmin && <RolePermissionsTab />}
      {activeTab === 'audit' && isAdmin && <AuditLogsTab />}
    </div>
  );
}
