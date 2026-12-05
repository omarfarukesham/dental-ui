'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, FileText, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { billingApi, clinicApi, proceduresApi, treatmentPlansApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import {
  InvoiceRecord,
  InvoiceStatus,
  ModuleName,
  PaymentMethod,
  TreatmentItemStatus,
} from '@/types';

const STATUS_TONE: Record<InvoiceStatus, 'rose' | 'amber' | 'teal' | 'neutral'> = {
  [InvoiceStatus.UNPAID]: 'rose',
  [InvoiceStatus.PARTIAL]: 'amber',
  [InvoiceStatus.PAID]: 'teal',
  [InvoiceStatus.VOID]: 'neutral',
};

export function PatientBillingTab({ patientId }: { patientId: string }) {
  const { hasModuleAccess } = useAuth();
  const canEdit = hasModuleAccess(ModuleName.BILLING, 'edit');
  const queryClient = useQueryClient();

  const [generateOpen, setGenerateOpen] = useState(false);
  const [directOpen, setDirectOpen] = useState(false);
  const [directProcId, setDirectProcId] = useState('');
  const [directQty, setDirectQty] = useState('1');
  const [directTooth, setDirectTooth] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [paymentInvoice, setPaymentInvoice] = useState<InvoiceRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>(PaymentMethod.CARD);
  const [payRef, setPayRef] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
  });

  const { data: summary, isLoading } = useQuery({
    queryKey: ['billing', 'patient', patientId],
    queryFn: () => billingApi.getPatientSummary(patientId),
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['treatment-plans', patientId],
    queryFn: () => treatmentPlansApi.listByPatient(patientId),
  });

  const { data: procedures = [] } = useQuery({
    queryKey: ['procedures'],
    queryFn: () => proceduresApi.list(false),
    enabled: canEdit,
  });

  const billablePlans = plans.filter((p) =>
    p.items.some((i) => i.status === TreatmentItemStatus.COMPLETED && !i.invoiced),
  );

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['billing'] });
    queryClient.invalidateQueries({ queryKey: ['treatment-plans', patientId] });
  };

  const generateMutation = useMutation({
    mutationFn: (planId: string) =>
      billingApi.generateFromPlan(patientId, { treatmentPlanId: planId }),
    onSuccess: () => {
      invalidate();
      setGenerateOpen(false);
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to generate invoice'),
  });

  const directMutation = useMutation({
    mutationFn: () =>
      billingApi.createDirect(patientId, {
        items: [
          {
            procedureId: directProcId || procedures[0]?._id,
            quantity: Number(directQty) || 1,
            toothCode: directTooth || undefined,
          },
        ],
      }),
    onSuccess: () => {
      invalidate();
      setDirectOpen(false);
      setDirectQty('1');
      setDirectTooth('');
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to create invoice'),
  });

  const payMutation = useMutation({
    mutationFn: () =>
      billingApi.recordPayment(paymentInvoice!._id, {
        amount: Number(payAmount),
        method: payMethod,
        reference: payRef || undefined,
      }),
    onSuccess: () => {
      invalidate();
      setPaymentInvoice(null);
      setPayAmount('');
      setPayRef('');
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Failed to record payment'),
  });

  const currency = settings?.currency ?? 'USD';

  const handleGenerate = (e: FormEvent) => {
    e.preventDefault();
    const targetPlan = selectedPlanId || billablePlans[0]?._id;
    if (!targetPlan) return;
    generateMutation.mutate(targetPlan);
  };

  const handlePay = (e: FormEvent) => {
    e.preventDefault();
    if (!paymentInvoice) return;
    payMutation.mutate();
  };

  if (isLoading) return <p className="text-sm text-slate-500">Loading billing summary...</p>;

  return (
    <div className="space-y-6">
      {/* Patient Balance Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs text-slate-500">Total Billed</p>
          <p className="mt-1 text-xl font-bold">
            {currency} {(summary?.totalBilled ?? 0).toFixed(2)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Total Paid</p>
          <p className="mt-1 text-xl font-bold text-teal-600 dark:text-teal-400">
            {currency} {(summary?.totalPaid ?? 0).toFixed(2)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Balance Due</p>
          <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">
            {currency} {(summary?.totalBalanceDue ?? 0).toFixed(2)}
          </p>
        </Card>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">Invoices</h3>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              {billablePlans.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedPlanId(billablePlans[0]._id);
                    setError(null);
                    setGenerateOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Generate from Completed Plan
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => {
                  setDirectProcId(procedures[0]?._id ?? '');
                  setError(null);
                  setDirectOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                New Invoice
              </Button>
            </div>
          )}
        </div>

        {!summary?.invoices.length ? (
          <p className="py-4 text-sm text-slate-500">
            No invoices yet. Mark treatment plan items as completed to generate an invoice.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {summary.invoices.map((inv) => (
              <div
                key={inv._id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold">{inv.invoiceNumber}</span>
                    {inv.flowVisitId && (
                      <span className="rounded-md border border-teal-200 bg-teal-50/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0D7377]">
                        {inv.flowVisitId}
                      </span>
                    )}
                    <Badge tone={STATUS_TONE[inv.status]}>{inv.status}</Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    Issued {new Date(inv.issuedAt).toLocaleDateString()} · Total: {inv.currency}{' '}
                    {inv.totalAmount.toFixed(2)} · Paid: {inv.currency} {inv.amountPaid.toFixed(2)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="mr-2 font-semibold">
                    Due: {inv.currency} {inv.balanceDue.toFixed(2)}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => billingApi.openPdf(inv._id)}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    PDF
                  </Button>
                  {canEdit && inv.balanceDue > 0 && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setError(null);
                        setPayAmount(String(inv.balanceDue));
                        setPaymentInvoice(inv);
                      }}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      Record Payment
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Direct Invoice Modal */}
      <Modal
        open={directOpen}
        title="Create New Invoice"
        onClose={() => setDirectOpen(false)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            directMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1">
            <label className="block text-sm font-medium">Procedure</label>
            <select
              required
              value={directProcId}
              onChange={(e) => setDirectProcId(e.target.value)}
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
              id="directQty"
              label="Quantity"
              type="number"
              min="1"
              required
              value={directQty}
              onChange={(e) => setDirectQty(e.target.value)}
            />
            <Input
              id="directTooth"
              label="Tooth (optional)"
              placeholder="36"
              value={directTooth}
              onChange={(e) => setDirectTooth(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDirectOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={directMutation.isPending || !procedures.length}>
              {directMutation.isPending ? 'Creating...' : 'Create Invoice'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Generate Invoice Modal */}
      <Modal
        open={generateOpen}
        title="Generate Invoice from Completed Plan"
        onClose={() => setGenerateOpen(false)}
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-sm font-medium">Treatment Plan</label>
            <select
              value={selectedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {billablePlans.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.title} (Completed un-invoiced items ready)
                </option>
              ))}
            </select>
          </div>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setGenerateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={generateMutation.isPending}>
              {generateMutation.isPending ? 'Generating...' : 'Create Invoice'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(paymentInvoice)}
        title={`Record Payment · ${paymentInvoice?.invoiceNumber ?? ''}`}
        onClose={() => setPaymentInvoice(null)}
      >
        <form onSubmit={handlePay} className="space-y-4">
          <Input
            id="payAmount"
            label={`Amount (${paymentInvoice?.currency ?? currency})`}
            type="number"
            step="0.01"
            min="0.01"
            max={paymentInvoice?.balanceDue}
            required
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
          />
          <div className="space-y-1">
            <label className="block text-sm font-medium">Payment Method</label>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value={PaymentMethod.CARD}>Card (Credit / Debit)</option>
              <option value={PaymentMethod.APPLE_PAY}>Apple Pay</option>
              <option value={PaymentMethod.GOOGLE_PAY}>Google Pay</option>
              <option value={PaymentMethod.TAP_TO_PAY}>Tap-to-Pay (NFC)</option>
              <option value={PaymentMethod.CASH}>Cash</option>
              <option value={PaymentMethod.BANK_TRANSFER}>Bank Transfer</option>
            </select>
          </div>
          <Input
            id="payRef"
            label="Reference (optional)"
            placeholder="Receipt # / Last 4 digits"
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
          />
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPaymentInvoice(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={payMutation.isPending}>
              {payMutation.isPending ? 'Recording...' : 'Save Payment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
