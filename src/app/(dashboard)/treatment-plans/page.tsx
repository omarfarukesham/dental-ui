'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Printer, Receipt } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import {
  billingApi,
  clinicApi,
  patientsApi,
  proceduresApi,
  treatmentPlansApi,
} from '@/lib/api/endpoints';
import {
  TreatmentItemStatus,
  TreatmentPlanApprovalStatus,
} from '@/types';

const ITEM_TONE: Record<TreatmentItemStatus, 'amber' | 'blue' | 'teal'> = {
  [TreatmentItemStatus.PROPOSED]: 'amber',
  [TreatmentItemStatus.APPROVED]: 'blue',
  [TreatmentItemStatus.COMPLETED]: 'teal',
};

function TreatmentPlansContent() {
  const searchParams = useSearchParams();
  const initialPatientId = searchParams.get('patientId') ?? '';
  const queryClient = useQueryClient();

  const [selectedPatientId, setSelectedPatientId] = useState(initialPatientId);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [newPlanOpen, setNewPlanOpen] = useState(false);
  const [newPlanTitle, setNewPlanTitle] = useState('');
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [procId, setProcId] = useState('');
  const [toothCode, setToothCode] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
  });

  const { data: patientsPage } = useQuery({
    queryKey: ['patients', 'treatment-plans-picker'],
    queryFn: () => patientsApi.list({ page: 1, limit: 50 }),
  });

  const { data: procedures = [] } = useQuery({
    queryKey: ['procedures'],
    queryFn: () => proceduresApi.list(false),
  });

  const patients = useMemo(() => patientsPage?.items ?? [], [patientsPage]);
  const activePatient = useMemo(() => {
    if (!patients.length) return null;
    return patients.find((p) => p._id === selectedPatientId) ?? patients[0];
  }, [patients, selectedPatientId]);

  const activePatientId = activePatient?._id ?? '';
  const currency = settings?.currency ?? 'USD';
  const taxRate = settings?.taxRate ?? 0;

  const { data: plans = [], isLoading: plansLoading } = useQuery({
    queryKey: ['treatment-plans', activePatientId],
    queryFn: () => treatmentPlansApi.listByPatient(activePatientId),
    enabled: Boolean(activePatientId),
  });

  const activePlan = useMemo(() => {
    if (!plans.length) return null;
    return plans.find((p) => p._id === selectedPlanId) ?? plans[0];
  }, [plans, selectedPlanId]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['treatment-plans'] });
    queryClient.invalidateQueries({ queryKey: ['billing'] });
    queryClient.invalidateQueries({ queryKey: ['appointments'] });
  };

  const createPlanMutation = useMutation({
    mutationFn: () =>
      treatmentPlansApi.create(activePatientId, {
        title: newPlanTitle.trim(),
      }),
    onSuccess: (created) => {
      invalidateAll();
      setSelectedPlanId(created._id);
      setNewPlanTitle('');
      setNewPlanOpen(false);
      setFeedback({ type: 'ok', text: 'Treatment plan created.' });
    },
    onError: (err) =>
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to create plan' }),
  });

  const addItemMutation = useMutation({
    mutationFn: () =>
      treatmentPlansApi.addItem(activePatientId, activePlan!._id, {
        procedureId: procId || procedures[0]?._id,
        toothCode: toothCode.trim() || undefined,
        quantity: Number(quantity) || 1,
      }),
    onSuccess: () => {
      invalidateAll();
      setToothCode('');
      setQuantity('1');
      setAddItemOpen(false);
      setFeedback({ type: 'ok', text: 'Procedure added to treatment plan.' });
    },
    onError: (err) =>
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to add item' }),
  });

  const approveMutation = useMutation({
    mutationFn: () => treatmentPlansApi.approvePlan(activePatientId, activePlan!._id),
    onSuccess: () => {
      invalidateAll();
      setFeedback({
        type: 'ok',
        text: 'Plan approved and invoice generated for patient billing.',
      });
    },
    onError: (err) =>
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Approval failed' }),
  });

  const itemStatusMutation = useMutation({
    mutationFn: ({ itemId, status }: { itemId: string; status: TreatmentItemStatus }) =>
      treatmentPlansApi.updateItemStatus(activePatientId, activePlan!._id, itemId, status),
    onSuccess: invalidateAll,
  });

  const generateInvoiceMutation = useMutation({
    mutationFn: () =>
      billingApi.generateFromPlan(activePatientId, {
        treatmentPlanId: activePlan!._id,
      }),
    onSuccess: () => {
      invalidateAll();
      setFeedback({ type: 'ok', text: 'Invoice created in Invoices / Billing.' });
    },
    onError: (err) =>
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'No un-invoiced approved/completed items found',
      }),
  });

  const stageIndex = useMemo(() => {
    if (!activePlan) return 0;
    if (activePlan.approvalStatus === TreatmentPlanApprovalStatus.COMPLETED) return 3;
    if (activePlan.approvalStatus === TreatmentPlanApprovalStatus.PARTIALLY_COMPLETED) return 2;
    if (activePlan.approvalStatus === TreatmentPlanApprovalStatus.APPROVED) return 1;
    return 0;
  }, [activePlan]);

  const completedOrInvoicedAmount = useMemo(() => {
    if (!activePlan) return 0;
    return activePlan.items
      .filter((i) => i.invoiced || i.status === TreatmentItemStatus.COMPLETED)
      .reduce((s, i) => s + i.totalPrice, 0);
  }, [activePlan]);

  const progressPct = useMemo(() => {
    if (!activePlan || activePlan.totalEstimate <= 0) return 0;
    return Math.min(100, Math.round((completedOrInvoicedAmount / activePlan.totalEstimate) * 100));
  }, [activePlan, completedOrInvoicedAmount]);

  const subtotal = activePlan?.totalEstimate ?? 0;
  const taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + taxAmount) * 100) / 100;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Treatment plans</h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Build a plan from the chart, share the estimate, and bill items as they are approved or
            completed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activePlan && (
            <Button
              size="sm"
              variant="outline"
              disabled={generateInvoiceMutation.isPending}
              onClick={() => generateInvoiceMutation.mutate()}
              className="bg-white text-xs"
            >
              <Receipt className="h-3.5 w-3.5" />
              Create invoice from plan
            </Button>
          )}
          <Button
            size="sm"
            disabled={!activePatientId}
            onClick={() => setNewPlanOpen(true)}
            className="bg-[#0D7377] text-xs text-white hover:bg-[#0B6164]"
          >
            <Plus className="h-3.5 w-3.5" />
            New treatment plan
          </Button>
        </div>
      </div>

      {/* Patient Selector & Plan Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-4">
          {!plans.length ? (
            <span className="text-xs text-slate-400">
              {plansLoading ? 'Loading plans...' : 'No plans for this patient yet.'}
            </span>
          ) : (
            plans.map((p) => {
              const active = activePlan?._id === p._id;
              return (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => setSelectedPlanId(p._id)}
                  className={`border-b-2 pb-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-[#0D7377] text-[#0B2D36]'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {activePatient?.fullName} · {p.title}
                </button>
              );
            })
          )}
          {activePatientId && (
            <button
              type="button"
              onClick={() => setNewPlanOpen(true)}
              className="text-xs font-semibold text-slate-500 hover:text-[#0D7377]"
            >
              + New plan
            </button>
          )}
        </div>

        <select
          value={activePatientId}
          onChange={(e) => {
            setSelectedPatientId(e.target.value);
            setSelectedPlanId('');
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#0D7377] focus:outline-none"
        >
          {patients.map((p) => (
            <option key={p._id} value={p._id}>
              {p.fullName} ({p.patientCode})
            </option>
          ))}
        </select>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2 text-xs font-medium ${
            feedback.type === 'err'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-teal-200 bg-teal-50 text-teal-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* 4-Stage Progress Bar */}
      {activePlan && (
        <div className="grid gap-3 sm:grid-cols-4">
          {[
            { label: 'Proposed', sub: new Date(activePlan.createdAt).toLocaleDateString() },
            {
              label: 'Approved',
              sub:
                activePlan.approvalStatus === TreatmentPlanApprovalStatus.DRAFT
                  ? 'Awaiting consent'
                  : 'Patient signed',
            },
            {
              label: 'In progress',
              sub: `${activePlan.items.filter((i) => i.status === TreatmentItemStatus.COMPLETED).length} of ${activePlan.items.length} done`,
            },
            {
              label: 'Completed',
              sub: stageIndex === 3 ? 'All items done' : 'Pending',
            },
          ].map((stage, idx) => {
            const isCurrent = idx === stageIndex;
            const isPassed = idx < stageIndex;
            return (
              <div
                key={stage.label}
                className={`rounded-xl border px-4 py-3 transition ${
                  isCurrent
                    ? 'border-[#0B2D36] bg-[#0B2D36] text-white'
                    : isPassed
                      ? 'border-teal-200 bg-[#E6F4F4] text-[#0B2D36]'
                      : 'border-slate-200 bg-white text-slate-500'
                }`}
              >
                <p className="text-xs font-bold">{stage.label}</p>
                <p
                  className={`mt-0.5 text-[11px] ${
                    isCurrent ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {stage.sub}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Main 2-Column Content */}
      {!activePlan ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
          <p className="text-sm font-medium text-slate-600">
            No treatment plan selected for {activePatient?.fullName ?? 'this patient'}.
          </p>
          <Button
            size="sm"
            onClick={() => setNewPlanOpen(true)}
            className="mt-4 bg-[#0D7377] text-xs text-white hover:bg-[#0B6164]"
          >
            <Plus className="h-3.5 w-3.5" />
            Create first treatment plan
          </Button>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1fr_330px]">
          {/* Left: Plan Items Table */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Plan items</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAddItemOpen(true)}
                className="text-xs"
              >
                Add item
              </Button>
            </div>

            {!activePlan.items.length ? (
              <p className="py-10 text-center text-xs text-slate-400">
                No procedures added yet. Click &ldquo;Add item&rdquo; to build the estimate.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-[11px] text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-3 font-medium">Tooth</th>
                      <th className="py-2.5 pr-3 font-medium">Procedure</th>
                      <th className="py-2.5 pr-3 font-medium">Qty</th>
                      <th className="py-2.5 pr-3 font-medium">Price</th>
                      <th className="py-2.5 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activePlan.items.map((item) => (
                      <tr key={item._id}>
                        <td className="py-3 pr-3 font-medium text-slate-600">
                          {item.toothCode || 'All'}
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-slate-900">{item.procedureName}</p>
                          <p className="text-[11px] text-slate-400">
                            {item.procedureCode}
                            {item.invoiced ? ' · Invoiced' : ''}
                          </p>
                        </td>
                        <td className="py-3 pr-3 text-slate-600">{item.quantity}</td>
                        <td className="py-3 pr-3 font-semibold text-slate-900">
                          {currency} {item.totalPrice.toFixed(2)}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Badge tone={ITEM_TONE[item.status]}>{item.status}</Badge>
                            {item.status === TreatmentItemStatus.APPROVED && (
                              <button
                                type="button"
                                onClick={() =>
                                  itemStatusMutation.mutate({
                                    itemId: item._id,
                                    status: TreatmentItemStatus.COMPLETED,
                                  })
                                }
                                className="rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                              >
                                Complete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right Column: Estimate, Patient Approval, Next Step */}
          <div className="space-y-4">
            {/* Estimate Card */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Estimate</h3>
                <Badge
                  tone={
                    activePlan.approvalStatus === TreatmentPlanApprovalStatus.DRAFT
                      ? 'amber'
                      : 'teal'
                  }
                >
                  {activePlan.approvalStatus.replace('_', ' ')}
                </Badge>
              </div>

              <div className="mt-4 space-y-2 border-b border-slate-100 pb-3 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-slate-900">
                    {currency} {subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({taxRate}%)</span>
                  <span className="font-semibold text-slate-900">
                    {currency} {taxAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-sm font-bold text-slate-900">Total estimate</span>
                <span className="text-lg font-bold text-slate-900">
                  {currency} {grandTotal.toFixed(2)}
                </span>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  style={{ width: `${progressPct}%` }}
                  className="h-full rounded-full bg-[#0D7377] transition-all"
                />
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                {currency} {completedOrInvoicedAmount.toFixed(2)} billed/completed · {currency}{' '}
                {Math.max(0, subtotal - completedOrInvoicedAmount).toFixed(2)} remaining
              </p>
            </div>

            {/* Patient Approval Card */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Patient approval</h3>
                <Badge
                  tone={
                    activePlan.approvalStatus === TreatmentPlanApprovalStatus.DRAFT
                      ? 'amber'
                      : 'teal'
                  }
                >
                  {activePlan.approvalStatus === TreatmentPlanApprovalStatus.DRAFT
                    ? 'Pending'
                    : 'Signed'}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Approving with patient consent sends un-invoiced items directly to Invoices for
                payment.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {activePlan.items.some((i) => i.status === TreatmentItemStatus.PROPOSED) && (
                  <Button
                    size="sm"
                    disabled={approveMutation.isPending}
                    onClick={() => approveMutation.mutate()}
                    className="bg-[#0D7377] text-xs text-white hover:bg-[#0B6164]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {approveMutation.isPending ? 'Approving...' : 'Approve & Send to Invoices'}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  className="text-xs"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print estimate
                </Button>
              </div>
            </div>

            {/* Next Step Card */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900">Next step</h3>
              <p className="mt-1.5 text-xs text-slate-500">
                Proceed to Invoices to collect payment or schedule follow-up visits on the Calendar.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Link
                  href="/billing"
                  className="rounded-lg bg-[#0D7377] py-2 text-center text-xs font-semibold text-white hover:bg-[#0B6164]"
                >
                  Open Invoices
                </Link>
                <Link
                  href="/calendar"
                  className="rounded-lg border border-slate-200 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Book appointment
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Plan Modal */}
      <Modal open={newPlanOpen} title="New Treatment Plan" onClose={() => setNewPlanOpen(false)}>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createPlanMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            id="planTitle"
            label="Plan Title"
            required
            placeholder="e.g. Restorative plan"
            value={newPlanTitle}
            onChange={(e) => setNewPlanTitle(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setNewPlanOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createPlanMutation.isPending}>
              {createPlanMutation.isPending ? 'Creating...' : 'Create Plan'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Item Modal */}
      <Modal open={addItemOpen} title="Add Procedure to Plan" onClose={() => setAddItemOpen(false)}>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            addItemMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1">
            <label className="block text-sm font-medium">Procedure</label>
            <select
              value={procId || procedures[0]?._id || ''}
              onChange={(e) => setProcId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
              id="toothCode"
              label="Tooth # (optional)"
              placeholder="e.g. 36"
              value={toothCode}
              onChange={(e) => setToothCode(e.target.value)}
            />
            <Input
              id="qty"
              label="Quantity"
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddItemOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addItemMutation.isPending}>
              {addItemMutation.isPending ? 'Adding...' : 'Add Item'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function TreatmentPlansPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center text-sm text-slate-500">Loading...</div>}>
      <TreatmentPlansContent />
    </Suspense>
  );
}
