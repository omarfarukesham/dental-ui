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
import { clinicApi, proceduresApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { Role } from '@/types';

export default function ProceduresPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === Role.ADMIN;
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Restorative');
  const [defaultPrice, setDefaultPrice] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
  });

  const { data: procedures = [], isLoading } = useQuery({
    queryKey: ['procedures', 'all'],
    queryFn: () => proceduresApi.list(true),
  });

  const createMutation = useMutation({
    mutationFn: proceduresApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedures'] });
      setModalOpen(false);
      setCode('');
      setName('');
      setDefaultPrice('');
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to save procedure'),
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      proceduresApi.update(id, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['procedures'] }),
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    createMutation.mutate({
      code,
      name,
      category,
      defaultPrice: Number(defaultPrice) || 0,
      isPublic,
    });
  };

  const currency = settings?.currency ?? 'USD';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Procedure Catalog
          </h1>
          <p className="text-sm text-slate-500">
            Standard dental codes, default prices, and public service visibility
          </p>
        </div>
        {isAdmin && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Procedure
          </Button>
        )}
      </div>

      <Card>
        {isLoading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading procedures...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-3 pr-4">Code</th>
                  <th className="py-3 pr-4">Procedure</th>
                  <th className="py-3 pr-4">Category</th>
                  <th className="py-3 pr-4">Default Price</th>
                  <th className="py-3 pr-4">Status</th>
                  {isAdmin && <th className="py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {procedures.map((proc) => (
                  <tr key={proc._id}>
                    <td className="py-3 pr-4 font-mono text-xs font-semibold">{proc.code}</td>
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      {proc.name}
                    </td>
                    <td className="py-3 pr-4 text-slate-500">{proc.category}</td>
                    <td className="py-3 pr-4 font-semibold">
                      {currency} {proc.defaultPrice.toFixed(2)}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex gap-1.5">
                        <Badge tone={proc.isActive ? 'teal' : 'rose'}>
                          {proc.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                        {proc.isPublic && <Badge tone="blue">Public</Badge>}
                      </div>
                    </td>
                    {isAdmin && (
                      <td className="py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            toggleActive.mutate({ id: proc._id, isActive: !proc.isActive })
                          }
                        >
                          {proc.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={modalOpen} title="Add Procedure" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="procCode"
              label="Code"
              required
              placeholder="D2391"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Input
              id="procCategory"
              label="Category"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>
          <Input
            id="procName"
            label="Procedure Name"
            required
            placeholder="Composite Filling (1 Surface)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            id="procPrice"
            label={`Default Price (${currency})`}
            type="number"
            min="0"
            step="0.01"
            required
            value={defaultPrice}
            onChange={(e) => setDefaultPrice(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="accent-teal-600"
            />
            Show on public clinic website
          </label>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              Save Procedure
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
