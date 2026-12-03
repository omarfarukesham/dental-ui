'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { clinicApi } from '@/lib/api/endpoints';
import { Role } from '@/types';

export function UsersTab() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>(Role.DENTIST);
  const [specialty, setSpecialty] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => clinicApi.getUsers(1, 50),
  });

  const createMutation = useMutation({
    mutationFn: clinicApi.createUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setModalOpen(false);
      setFullName('');
      setEmail('');
      setPassword('');
      setSpecialty('');
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to create user'),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      clinicApi.updateUser(id, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    createMutation.mutate({
      fullName,
      email,
      password,
      role,
      specialty: specialty || undefined,
    });
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Users &amp; Staff
          </h2>
          <p className="text-xs text-slate-500">Manage Admin, Dentist, Receptionist, and User accounts</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add User
        </Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading users...</p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {data?.items.map((u) => {
            const uid = u._id ?? u.id;
            return (
              <div key={uid} className="flex items-center justify-between py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {u.fullName}
                    </span>
                    <Badge tone="teal">{u.role}</Badge>
                    <Badge tone={u.isActive ? 'blue' : 'rose'}>
                      {u.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {u.email}
                    {u.specialty ? ` · ${u.specialty}` : ''}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toggleMutation.mutate({ id: uid, isActive: !u.isActive })}
                >
                  {u.isActive ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} title="Create Staff or User Account" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            id="userFullName"
            label="Full Name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <Input
            id="userEmail"
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            id="userPassword"
            label="Password (min 8 chars)"
            type="password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="space-y-1">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value={Role.DENTIST}>Dentist</option>
              <option value={Role.RECEPTIONIST}>Receptionist</option>
              <option value={Role.ADMIN}>Admin</option>
              <option value={Role.USER}>User</option>
            </select>
          </div>
          {role === Role.DENTIST && (
            <Input
              id="specialty"
              label="Specialty (optional)"
              placeholder="General & Cosmetic Dentistry"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
            />
          )}
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              Create Account
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}
