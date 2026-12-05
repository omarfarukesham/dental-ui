'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, Printer, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { clinicApi, proceduresApi, treatmentPlansApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { ModuleName, TreatmentItemStatus, TreatmentPlan } from '@/types';

const ITEM_BADGE: Record<TreatmentItemStatus, 'neutral' | 'blue' | 'teal'> = {
  [TreatmentItemStatus.PROPOSED]: 'neutral',
  [TreatmentItemStatus.APPROVED]: 'blue',
  [TreatmentItemStatus.COMPLETED]: 'teal',
};

export function TreatmentPlansTab({
  patientId,
  patientName,
}: {
  patientId: string;
  patientName: string;
}) {
  const { hasModuleAccess } = useAuth();
  const canEdit = hasModuleAccess(ModuleName.TREATMENT_PLANS, 'edit');
  const queryClient = useQueryClient();

  const [newPlanOpen, setNewPlanOpen] = useState(false);
  const [planTitle, setPlanTitle] = useState('');
  const [addItemPlanId, setAddItemPlanId] = useState<string | null>(null);
  const [procedureId, setProcedureId] = useState('');
  const [toothCode, setToothCode] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [printPlan, setPrintPlan] = useState<TreatmentPlan | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
  });

  const { data: procedures = [] } = useQuery({
    queryKey: ['procedures'],
    queryFn: () => proceduresApi.list(false),
  });

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['treatment-plans', patientId],
    queryFn: () => treatmentPlansApi.listByPatient(patientId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['treatment-plans', patientId] });
    queryClient.invalidateQueries({ queryKey: ['billing'] });
    queryClient.invalidateQueries({ queryKey: ['appointments'] });
  };

  const createPlanMutation = useMutation({
    mutationFn: (title: string) => treatmentPlansApi.create(patientId, { title }),
    onSuccess: () => {
      invalidate();
      setNewPlanOpen(false);
      setPlanTitle('');
    },
  });

  const addItemMutation = useMutation({
    mutationFn: () =>
      treatmentPlansApi.addItem(patientId, addItemPlanId!, {
        procedureId: procedureId || procedures[0]?._id,
        toothCode: toothCode || undefined,
        quantity: Number(quantity) || 1,
      }),
    onSuccess: () => {
      invalidate();
      setAddItemPlanId(null);
      setToothCode('');
      setQuantity('1');
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      planId,
      itemId,
      status,
    }: {
      planId: string;
      itemId: string;
      status: TreatmentItemStatus;
    }) => treatmentPlansApi.updateItemStatus(patientId, planId, itemId, status),
    onSuccess: invalidate,
  });

  const approvePlanMutation = useMutation({
    mutationFn: (planId: string) => treatmentPlansApi.approvePlan(patientId, planId),
    onSuccess: invalidate,
  });

  const removeItemMutation = useMutation({
    mutationFn: ({ planId, itemId }: { planId: string; itemId: string }) =>
      treatmentPlansApi.removeItem(patientId, planId, itemId),
    onSuccess: invalidate,
  });

  const currency = settings?.currency ?? 'USD';

  const handleCreatePlan = (e: FormEvent) => {
    e.preventDefault();
    if (!planTitle.trim()) return;
    createPlanMutation.mutate(planTitle);
  };

  const handleAddItem = (e: FormEvent) => {
    e.preventDefault();
    if (!addItemPlanId) return;
    addItemMutation.mutate();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Treatment Plans &amp; Cost Estimates
          </h2>
          <p className="text-xs text-slate-500">
            Proposed, approved, and completed procedures linked to teeth
          </p>
        </div>
        {canEdit && (
          <Button size="sm" onClick={() => setNewPlanOpen(true)}>
            <Plus className="h-4 w-4" />
            New Treatment Plan
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading treatment plans...</p>
      ) : !plans.length ? (
        <Card>
          <p className="py-6 text-center text-sm text-slate-500">
            No treatment plans yet. Create a plan or add items directly from the Odontogram Chart
            tab.
          </p>
        </Card>
      ) : (
        plans.map((plan) => (
          <Card key={plan._id} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {plan.title}
                  </h3>
                  <Badge tone="teal">{plan.approvalStatus.replace('_', ' ')}</Badge>
                </div>
                <p className="text-xs text-slate-500">
                  By {plan.dentistName} · {new Date(plan.createdAt).toLocaleDateString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => setPrintPlan(plan)}>
                  <Printer className="h-3.5 w-3.5" />
                  Estimate
                </Button>
                {canEdit && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => approvePlanMutation.mutate(plan._id)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve All
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        setProcedureId(procedures[0]?._id ?? '');
                        setAddItemPlanId(plan._id);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Item
                    </Button>
                  </>
                )}
              </div>
            </div>

            {plan.items.length === 0 ? (
              <p className="text-xs text-slate-400">No items added to this plan yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 text-xs uppercase text-slate-500 dark:border-slate-800">
                    <tr>
                      <th className="py-2 pr-3">Procedure</th>
                      <th className="py-2 pr-3">Tooth</th>
                      <th className="py-2 pr-3">Qty</th>
                      <th className="py-2 pr-3">Total</th>
                      <th className="py-2 pr-3">Status</th>
                      {canEdit && <th className="py-2 text-right">Workflow</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {plan.items.map((item) => (
                      <tr key={item._id}>
                        <td className="py-2.5 pr-3">
                          <span className="font-mono text-xs text-slate-500">
                            {item.procedureCode}
                          </span>{' '}
                          <span className="font-medium">{item.procedureName}</span>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                          {item.toothCode ? `#${item.toothCode}` : '—'}
                          {item.surface ? ` (${item.surface})` : ''}
                        </td>
                        <td className="py-2.5 pr-3">{item.quantity}</td>
                        <td className="py-2.5 pr-3 font-semibold">
                          {currency} {item.totalPrice.toFixed(2)}
                        </td>
                        <td className="py-2.5 pr-3">
                          <Badge tone={ITEM_BADGE[item.status]}>{item.status}</Badge>
                        </td>
                        {canEdit && (
                          <td className="py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {item.status === TreatmentItemStatus.PROPOSED && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    statusMutation.mutate({
                                      planId: plan._id,
                                      itemId: item._id,
                                      status: TreatmentItemStatus.APPROVED,
                                    })
                                  }
                                >
                                  Approve
                                </Button>
                              )}
                              {item.status !== TreatmentItemStatus.COMPLETED && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    statusMutation.mutate({
                                      planId: plan._id,
                                      itemId: item._id,
                                      status: TreatmentItemStatus.COMPLETED,
                                    })
                                  }
                                >
                                  Complete
                                </Button>
                              )}
                              {!item.invoiced && (
                                <button
                                  type="button"
                                  title="Remove item"
                                  onClick={() =>
                                    removeItemMutation.mutate({
                                      planId: plan._id,
                                      itemId: item._id,
                                    })
                                  }
                                  className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-6 border-t border-slate-100 pt-3 text-sm dark:border-slate-800">
              <span>
                Total Estimate:{' '}
                <strong>
                  {currency} {plan.totalEstimate.toFixed(2)}
                </strong>
              </span>
              <span className="text-sky-600 dark:text-sky-400">
                Approved:{' '}
                <strong>
                  {currency} {plan.approvedEstimate.toFixed(2)}
                </strong>
              </span>
              <span className="text-teal-600 dark:text-teal-400">
                Completed:{' '}
                <strong>
                  {currency} {plan.completedEstimate.toFixed(2)}
                </strong>
              </span>
            </div>
          </Card>
        ))
      )}

      {/* New Plan Modal */}
      <Modal open={newPlanOpen} title="Create Treatment Plan" onClose={() => setNewPlanOpen(false)}>
        <form onSubmit={handleCreatePlan} className="space-y-4">
          <Input
            id="planTitle"
            label="Plan Title"
            required
            placeholder="Restorative Phase 1"
            value={planTitle}
            onChange={(e) => setPlanTitle(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setNewPlanOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createPlanMutation.isPending}>
              Create Plan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Item Modal */}
      <Modal
        open={Boolean(addItemPlanId)}
        title="Add Procedure to Plan"
        onClose={() => setAddItemPlanId(null)}
      >
        <form onSubmit={handleAddItem} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-sm font-medium">Procedure</label>
            <select
              required
              value={procedureId}
              onChange={(e) => setProcedureId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {procedures.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.code} — {p.name} ({currency} {p.defaultPrice})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="itemTooth"
              label="Tooth Code (optional)"
              placeholder="36"
              value={toothCode}
              onChange={(e) => setToothCode(e.target.value)}
            />
            <Input
              id="itemQty"
              label="Quantity"
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddItemPlanId(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addItemMutation.isPending}>
              Add to Plan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Printable Estimate Modal */}
      <Modal
        open={Boolean(printPlan)}
        title="Treatment Estimate"
        onClose={() => setPrintPlan(null)}
      >
        {printPlan && (
          <div className="space-y-4 text-sm">
            <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
              <p className="text-lg font-bold">{settings?.clinicName ?? 'Dental Clinic'}</p>
              <p className="text-xs text-slate-500">
                {settings?.address} · {settings?.phone}
              </p>
              <p className="mt-2 font-medium">
                Patient: {patientName} · Plan: {printPlan.title}
              </p>
            </div>
            <div className="space-y-2">
              {printPlan.items.map((item) => (
                <div key={item._id} className="flex justify-between">
                  <span>
                    {item.procedureName}
                    {item.toothCode ? ` (Tooth ${item.toothCode})` : ''} × {item.quantity}
                  </span>
                  <span className="font-semibold">
                    {currency} {item.totalPrice.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold dark:border-slate-800">
              <span>Total Estimate</span>
              <span>
                {currency} {printPlan.totalEstimate.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-end gap-2 print:hidden">
              <Button variant="outline" onClick={() => setPrintPlan(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>Print Estimate</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
