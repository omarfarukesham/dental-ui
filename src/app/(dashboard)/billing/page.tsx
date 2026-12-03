'use client';

import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { billingApi, clinicApi } from '@/lib/api/endpoints';
import { InvoiceStatus } from '@/types';

const STATUS_TONE: Record<InvoiceStatus, 'rose' | 'amber' | 'teal' | 'neutral'> = {
  [InvoiceStatus.UNPAID]: 'rose',
  [InvoiceStatus.PARTIAL]: 'amber',
  [InvoiceStatus.PAID]: 'teal',
  [InvoiceStatus.VOID]: 'neutral',
};

export default function BillingPage() {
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
    queryFn: () => billingApi.listInvoices(1, 30),
  });

  const currency = settings?.currency ?? 'USD';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Billing &amp; Revenue
        </h1>
        <p className="text-sm text-slate-500">
          Clinic revenue summary, outstanding balances, and printable invoices
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs text-slate-500">Total Invoiced ({report?.invoiceCount ?? 0})</p>
          <p className="mt-1 text-2xl font-bold">
            {currency} {(report?.totalInvoiced ?? 0).toFixed(2)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Total Collected</p>
          <p className="mt-1 text-2xl font-bold text-teal-600 dark:text-teal-400">
            {currency} {(report?.totalCollected ?? 0).toFixed(2)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">
            Outstanding ({report?.unpaidOrPartialCount ?? 0} open)
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {currency} {(report?.totalOutstanding ?? 0).toFixed(2)}
          </p>
        </Card>
      </div>

      <Card>
        {isLoading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading invoices...</p>
        ) : !invoicesData?.items.length ? (
          <p className="py-8 text-center text-sm text-slate-500">No invoices generated yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-3 pr-4">Invoice #</th>
                  <th className="py-3 pr-4">Patient</th>
                  <th className="py-3 pr-4">Total</th>
                  <th className="py-3 pr-4">Balance Due</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invoicesData.items.map((inv) => {
                  const patientObj =
                    typeof inv.patientId === 'object' ? inv.patientId : undefined;
                  return (
                    <tr key={inv._id}>
                      <td className="py-3 pr-4 font-mono text-xs font-semibold">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 pr-4">
                        {patientObj ? (
                          <Link
                            href={`/patients/${patientObj._id}`}
                            className="font-medium text-teal-600 hover:underline"
                          >
                            {patientObj.fullName}
                          </Link>
                        ) : (
                          'Patient'
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {inv.currency} {inv.totalAmount.toFixed(2)}
                      </td>
                      <td className="py-3 pr-4 font-semibold">
                        {inv.currency} {inv.balanceDue.toFixed(2)}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={STATUS_TONE[inv.status]}>{inv.status}</Badge>
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => billingApi.openPdf(inv._id)}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          PDF
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
