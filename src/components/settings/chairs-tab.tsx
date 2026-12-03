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
import { useAuth } from '@/providers/auth-provider';
import { Role } from '@/types';

export function ChairsTab() {
  const { user } = useAuth();
  const isAdmin = user?.role === Role.ADMIN;
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [room, setRoom] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: chairs, isLoading } = useQuery({
    queryKey: ['chairs', 'all'],
    queryFn: () => clinicApi.getChairs(true),
  });

  const createMutation = useMutation({
    mutationFn: clinicApi.createChair,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chairs'] });
      setModalOpen(false);
      setName('');
      setCode('');
      setRoom('');
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to create chair'),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      clinicApi.updateChair(id, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['chairs'] }),
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    createMutation.mutate({ name, code, room: room || undefined });
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Dental Chairs
          </h2>
          <p className="text-xs text-slate-500">Operatories used as calendar lanes</p>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Chair
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading chairs...</p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {chairs?.map((chair) => (
            <div key={chair._id} className="flex items-center justify-between py-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {chair.name}
                  </span>
                  <Badge tone="neutral">{chair.code}</Badge>
                  <Badge tone={chair.isActive ? 'teal' : 'rose'}>
                    {chair.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                {chair.room && <p className="text-xs text-slate-500">{chair.room}</p>}
              </div>
              {isAdmin && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    toggleMutation.mutate({ id: chair._id, isActive: !chair.isActive })
                  }
                >
                  {chair.isActive ? 'Deactivate' : 'Activate'}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title="Add Dental Chair" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            id="chairName"
            label="Chair Name"
            required
            placeholder="Chair 4 - Ortho"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            id="chairCode"
            label="Code"
            required
            placeholder="CH-04"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <Input
            id="chairRoom"
            label="Room (optional)"
            placeholder="Room 104"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
          />
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              Save Chair
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}
