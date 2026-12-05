'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Plus } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import {
  billingApi,
  clinicApi,
  patientsApi,
  paymentsApi,
  proceduresApi,
} from '@/lib/api/endpoints';
import { InvoiceRecord, InvoiceStatus, PaymentMethod } from '@/types';

type InvoiceFilter = 'all' | InvoiceStatus.UNPAID | InvoiceStatus.PARTIAL | InvoiceStatus.PAID;

const STATUS_TONE: Record<InvoiceStatus, 'rose' | 'amber' | 'teal' | 'neutral'> = {
  [InvoiceStatus.UNPAID]: 'rose',
  [InvoiceStatus.PARTIAL]: 'amber',
  [InvoiceStatus.PAID]: 'teal',
  [InvoiceStatus.VOID]: 'neutral',
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .slice(0, 2)
    .join('');
}

function formatMoney(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export default function InvoicesPage() {
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<InvoiceFilter>('all');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);

  // Record payment modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>(PaymentMethod.CARD);
  const [payRef, setPayRef] = useState('');
  const [payError, setPayError] = useState<string | null>(null);

  // New invoice modal
  const [newInvOpen, setNewInvOpen] = useState(false);
  const [newInvPatientId, setNewInvPatientId] = useState('');
  const [newInvProcId, setNewInvProcId] = useState('');
  const [newInvTooth, setNewInvTooth] = useState('');
  const [newInvNotes, setNewInvNotes] = useState('');

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
  });

  const { data: report } = useQuery({
    queryKey: ['billing', 'report'],
    queryFn: billingApi.getRevenueReport,
  });

  const { data: invoicesData, isLoading } = useQuery({
    queryKey: ['billing', 'invoices'],
    queryFn: () => billingApi.listInvoices(1, 100),
  });

  const { data: patientsPage } = useQuery({
    queryKey: ['patients', 'invoices-picker'],
    queryFn: () => patientsApi.list({ page: 1, limit: 50 }),
    enabled: newInvOpen,
  });

  const { data: procedures = [] } = useQuery({
    queryKey: ['procedures'],
    queryFn: () => proceduresApi.list(false),
    enabled: newInvOpen,
  });

  const currency = settings?.currency ?? 'USD';
  const invoices = useMemo(() => invoicesData?.items ?? [], [invoicesData]);

  const counts = useMemo(
    () => ({
      all: invoices.length,
      unpaid: invoices.filter((i) => i.status === InvoiceStatus.UNPAID).length,
      partial: invoices.filter((i) => i.status === InvoiceStatus.PARTIAL).length,
      paid: invoices.filter((i) => i.status === InvoiceStatus.PAID).length,
    }),
    [invoices],
  );

  const filteredInvoices = useMemo(() => {
    if (filter === 'all') return invoices;
    return invoices.filter((i) => i.status === filter);
  }, [invoices, filter]);

  const selectedInvoice: InvoiceRecord | null = useMemo(() => {
    if (!filteredInvoices.length) return null;
    return filteredInvoices.find((i) => i._id === selectedInvoiceId) ?? filteredInvoices[0];
  }, [filteredInvoices, selectedInvoiceId]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['billing'] });
    queryClient.invalidateQueries({ queryKey: ['appointments'] });
    queryClient.invalidateQueries({ queryKey: ['treatment-plans'] });
  };

  const payMutation = useMutation({
    mutationFn: () =>
      paymentsApi.checkout({
        invoiceId: selectedInvoice!._id,
        amount: Number(payAmount),
        method: payMethod,
        reference: payRef.trim() || undefined,
      }),
    onSuccess: () => {
      invalidateAll();
      setPayModalOpen(false);
      setPayRef('');
      setPayError(null);
      setFeedback({ type: 'ok', text: 'Payment recorded and visit payment status updated.' });
    },
    onError: (err) =>
      setPayError(err instanceof ApiError ? err.message : 'Unable to record payment'),
  });

  const createInvoiceMutation = useMutation({
    mutationFn: () => {
      const pId = newInvPatientId || patientsPage?.items?.[0]?._id;
      const prId = newInvProcId || procedures[0]?._id;
      return billingApi.createDirect(pId!, {
        items: [
          {
            procedureId: prId!,
            toothCode: newInvTooth.trim() || undefined,
            quantity: 1,
          },
        ],
        notes: newInvNotes.trim() || undefined,
      });
    },
    onSuccess: (created) => {
      invalidateAll();
      setSelectedInvoiceId(created._id);
      setNewInvOpen(false);
      setNewInvTooth('');
      setNewInvNotes('');
      setFeedback({ type: 'ok', text: `Invoice ${created.invoiceNumber} created.` });
    },
    onError: (err) =>
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Creation failed' }),
  });

  const handleExportCsv = () => {
    const rows = [
      ['Invoice', 'Patient', 'Date', 'Total', 'Paid', 'Balance Due', 'Status', 'Flow Visit ID'].join(
        ',',
      ),
      ...invoices.map((inv) => {
        const pName = typeof inv.patientId === 'object' ? inv.patientId.fullName : 'Patient';
        return [
          inv.invoiceNumber,
          `"${pName.replace(/"/g, '""')}"`,
          inv.issuedAt.slice(0, 10),
          inv.totalAmount.toFixed(2),
          inv.amountPaid.toFixed(2),
          inv.balanceDue.toFixed(2),
          inv.status,
          inv.flowVisitId ?? '',
        ].join(',');
      }),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `invoices-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const selectedPatientObj =
    selectedInvoice && typeof selectedInvoice.patientId === 'object'
      ? selectedInvoice.patientId
      : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Invoices</h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Create invoices from treatments, take full or partial payments and track balances
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleExportCsv}
            disabled={!invoices.length}
            className="bg-white text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button
            size="sm"
            onClick={() => setNewInvOpen(true)}
            className="bg-[#0D7377] text-xs text-white hover:bg-[#0B6164]"
          >
            <Plus className="h-3.5 w-3.5" />
            New invoice
          </Button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Billed total</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatMoney(report?.totalInvoiced ?? 0, currency)}
          </p>
          <p className="mt-1 text-[11px] text-[#0D7377]">{report?.invoiceCount ?? 0} invoices</p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Collected</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatMoney(report?.totalCollected ?? 0, currency)}
          </p>
          <p className="mt-1 text-[11px] text-[#0D7377]">
            {report?.totalInvoiced
              ? `${Math.round(((report.totalCollected ?? 0) / report.totalInvoiced) * 100)}% of billed`
              : '0% of billed'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Outstanding</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatMoney(report?.totalOutstanding ?? 0, currency)}
          </p>
          <p className="mt-1 text-[11px] text-amber-600">
            {report?.unpaidOrPartialCount ?? 0} open invoices
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Unpaid / Partial</p>
          <p className="mt-1.5 text-2xl font-bold text-rose-600">
            {counts.unpaid + counts.partial}
          </p>
          <p className="mt-1 text-[11px] text-rose-600">Requires payment collection</p>
        </div>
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

      {/* Master-Detail Split */}
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        {/* Left Invoice Table */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `All ${counts.all}` },
                { id: InvoiceStatus.UNPAID, label: `Unpaid ${counts.unpaid}` },
                { id: InvoiceStatus.PARTIAL, label: `Partly paid ${counts.partial}` },
                { id: InvoiceStatus.PAID, label: `Paid ${counts.paid}` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                  filter === f.id
                    ? 'bg-[#0B2D36] text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {isLoading ? (
            <p className="py-12 text-center text-xs text-slate-500">Loading invoices...</p>
          ) : !filteredInvoices.length ? (
            <p className="py-12 text-center text-xs text-slate-400">No invoices found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-[11px] text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-3 font-medium">Invoice</th>
                    <th className="py-2.5 pr-3 font-medium">Patient</th>
                    <th className="py-2.5 pr-3 font-medium">Date</th>
                    <th className="py-2.5 pr-3 font-medium">Total</th>
                    <th className="py-2.5 pr-3 font-medium">Paid</th>
                    <th className="py-2.5 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInvoices.map((inv) => {
                    const pName =
                      typeof inv.patientId === 'object' ? inv.patientId.fullName : 'Patient';
                    const active = selectedInvoice?._id === inv._id;
                    return (
                      <tr
                        key={inv._id}
                        onClick={() => setSelectedInvoiceId(inv._id)}
                        className={`cursor-pointer transition ${
                          active ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 pr-3 font-mono font-semibold text-slate-900">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-slate-900">{pName}</p>
                          <p className="text-[11px] text-slate-400">
                            {inv.items?.[0]?.procedureName ?? 'Dental service'}
                          </p>
                        </td>
                        <td className="py-3 pr-3 text-slate-500">
                          {new Date(inv.issuedAt).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </td>
                        <td className="py-3 pr-3 font-semibold text-slate-900">
                          {formatMoney(inv.totalAmount, inv.currency || currency)}
                        </td>
                        <td className="py-3 pr-3 text-slate-600">
                          {formatMoney(inv.amountPaid, inv.currency || currency)}
                        </td>
                        <td className="py-3 text-right">
                          <Badge tone={STATUS_TONE[inv.status]}>
                            {inv.status === InvoiceStatus.PARTIAL ? 'Partly paid' : inv.status}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Selected Invoice Detail Panel */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          {!selectedInvoice ? (
            <p className="py-16 text-center text-xs text-slate-400">
              Select an invoice to view details and record payment.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-mono text-base font-bold text-slate-900">
                    {selectedInvoice.invoiceNumber}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Issued {new Date(selectedInvoice.issuedAt).toLocaleDateString()}
                  </p>
                  {selectedInvoice.flowVisitId && (
                    <span className="mt-1 inline-block rounded-md border border-teal-200 bg-teal-50/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0D7377]">
                      {selectedInvoice.flowVisitId}
                    </span>
                  )}
                </div>
                <Badge tone={STATUS_TONE[selectedInvoice.status]}>
                  {selectedInvoice.status === InvoiceStatus.PARTIAL
                    ? 'Partly paid'
                    : selectedInvoice.status}
                </Badge>
              </div>

              {selectedPatientObj && (
                <Link
                  href={`/patients/${selectedPatientObj._id}`}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 transition hover:border-teal-200"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#127C85] text-xs font-bold text-white">
                    {getInitials(selectedPatientObj.fullName)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {selectedPatientObj.fullName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {selectedPatientObj.patientCode}
                    </p>
                  </div>
                </Link>
              )}

              {/* Line Items */}
              <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs">
                <div className="mb-2 flex justify-between text-[11px] text-slate-400">
                  <span>Item</span>
                  <span>Amount</span>
                </div>
                <div className="space-y-2">
                  {selectedInvoice.items.map((item, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2">
                      <span className="text-slate-700">
                        {item.procedureName}
                        {item.toothCode ? `, tooth ${item.toothCode}` : ''}
                      </span>
                      <span className="shrink-0 font-semibold text-slate-900">
                        {formatMoney(item.totalPrice, selectedInvoice.currency || currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 border-b border-slate-100 pb-3 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span>
                    {formatMoney(selectedInvoice.subtotal, selectedInvoice.currency || currency)}
                  </span>
                </div>
                <div className="flex justify-between text-teal-700">
                  <span>Paid</span>
                  <span>
                    -{formatMoney(selectedInvoice.amountPaid, selectedInvoice.currency || currency)}
                  </span>
                </div>
              </div>

              <div className="flex items-baseline justify-between">
                <span className="text-sm font-bold text-slate-900">Balance due</span>
                <span className="text-lg font-bold text-slate-900">
                  {formatMoney(selectedInvoice.balanceDue, selectedInvoice.currency || currency)}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {selectedInvoice.balanceDue > 0 && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setPayAmount(String(selectedInvoice.balanceDue));
                      setPayError(null);
                      setPayModalOpen(true);
                    }}
                    className="flex-1 bg-[#0D7377] text-xs text-white hover:bg-[#0B6164]"
                  >
                    Record payment
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => billingApi.openPdf(selectedInvoice._id)}
                  className="text-xs"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Download PDF
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Record Payment Modal */}
      <Modal
        open={payModalOpen}
        title={`Record Payment · ${selectedInvoice?.invoiceNumber ?? ''}`}
        onClose={() => setPayModalOpen(false)}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            setPayError(null);
            payMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            id="payAmount"
            label={`Amount (${selectedInvoice?.currency ?? currency})`}
            type="number"
            step="0.01"
            min="0.01"
            max={selectedInvoice?.balanceDue}
            required
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
          />
          <div className="space-y-1">
            <label className="block text-sm font-medium">Payment Method</label>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
            placeholder="Receipt / Transaction ID"
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
          />
          {payError && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{payError}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={payMutation.isPending}>
              {payMutation.isPending ? 'Recording...' : 'Confirm Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* New Direct Invoice Modal */}
      <Modal open={newInvOpen} title="New Invoice" onClose={() => setNewInvOpen(false)}>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createInvoiceMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1">
            <label className="block text-sm font-medium">Patient</label>
            <select
              value={newInvPatientId || patientsPage?.items?.[0]?._id || ''}
              onChange={(e) => setNewInvPatientId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {(patientsPage?.items ?? []).map((p) => (
                <option key={p._id} value={p._id}>
                  {p.fullName} ({p.patientCode})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-sm font-medium">Procedure</label>
            <select
              value={newInvProcId || procedures[0]?._id || ''}
              onChange={(e) => setNewInvProcId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {procedures.map((pr) => (
                <option key={pr._id} value={pr._id}>
                  {pr.code} — {pr.name} ({currency} {pr.defaultPrice})
                </option>
              ))}
            </select>
          </div>
          <Input
            id="invTooth"
            label="Tooth # (optional)"
            placeholder="e.g. 14"
            value={newInvTooth}
            onChange={(e) => setNewInvTooth(e.target.value)}
          />
          <Input
            id="invNotes"
            label="Notes (optional)"
            placeholder="Optional invoice notes"
            value={newInvNotes}
            onChange={(e) => setNewInvNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setNewInvOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createInvoiceMutation.isPending}>
              {createInvoiceMutation.isPending ? 'Creating...' : 'Create Invoice'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
