'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api/client';
import { clinicApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { Role } from '@/types';

export function ClinicSettingsTab() {
  const { user } = useAuth();
  const isAdmin = user?.role === Role.ADMIN;
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
  });

  const [clinicName, setClinicName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [taxRate, setTaxRate] = useState('0');
  const [toothNumberingSystem, setToothNumberingSystem] = useState<'FDI' | 'UNIVERSAL'>('FDI');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setClinicName(settings.clinicName);
    setPhone(settings.phone);
    setEmail(settings.email);
    setAddress(settings.address);
    setCurrency(settings.currency);
    setTaxRate(String(settings.taxRate));
    setToothNumberingSystem(settings.toothNumberingSystem);
  }, [settings]);

  const mutation = useMutation({
    mutationFn: clinicApi.updateSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-settings'] });
      setStatusMsg('Clinic settings saved.');
    },
    onError: (err) => {
      setStatusMsg(err instanceof ApiError ? err.message : 'Failed to save settings');
    },
  });

  if (isLoading) return <p className="text-sm text-slate-500">Loading clinic settings...</p>;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    mutation.mutate({
      clinicName,
      phone,
      email,
      address,
      currency: currency.toUpperCase(),
      taxRate: Number(taxRate) || 0,
      toothNumberingSystem,
    });
  };

  return (
    <Card>
      <form onSubmit={handleSubmit} className="max-w-2xl space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id="clinicName"
            label="Clinic Name"
            disabled={!isAdmin}
            value={clinicName}
            onChange={(e) => setClinicName(e.target.value)}
          />
          <Input
            id="clinicPhone"
            label="Phone"
            disabled={!isAdmin}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Input
            id="clinicEmail"
            label="Email"
            type="email"
            disabled={!isAdmin}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            id="clinicAddress"
            label="Address"
            disabled={!isAdmin}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <Input
            id="currency"
            label="Currency"
            disabled={!isAdmin}
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          />
          <Input
            id="taxRate"
            label="Tax Rate (%)"
            type="number"
            min="0"
            max="100"
            step="0.1"
            disabled={!isAdmin}
            value={taxRate}
            onChange={(e) => setTaxRate(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Tooth Numbering System
          </label>
          <select
            disabled={!isAdmin}
            value={toothNumberingSystem}
            onChange={(e) => setToothNumberingSystem(e.target.value as 'FDI' | 'UNIVERSAL')}
            className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="FDI">FDI (11–48)</option>
            <option value="UNIVERSAL">Universal (1–32)</option>
          </select>
        </div>

        {statusMsg && <p className="text-sm text-teal-600 dark:text-teal-400">{statusMsg}</p>}

        {isAdmin && (
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save Clinic Settings'}
          </Button>
        )}
      </form>
    </Card>
  );
}
