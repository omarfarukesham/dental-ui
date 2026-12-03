'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { clinicApi, inboxApi } from '@/lib/api/endpoints';
import { BookingRequestItem, QuoteRequestItem } from '@/types';

export default function InboxPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'bookings' | 'quotes'>('bookings');

  // Approve booking modal
  const [approvingBooking, setApprovingBooking] = useState<BookingRequestItem | null>(null);
  const [chairId, setChairId] = useState('');
  const [dentistId, setDentistId] = useState('');
  const [startTimeLocal, setStartTimeLocal] = useState('10:00');
  const [durationMin, setDurationMin] = useState('30');
  const [error, setError] = useState<string | null>(null);

  // Quote reply modal
  const [replyQuote, setReplyQuote] = useState<QuoteRequestItem | null>(null);
  const [estimatedAmount, setEstimatedAmount] = useState('');
  const [quoteReplyNotes, setQuoteReplyNotes] = useState('');

  const { data: bookings = [], isLoading: bookingsLoading } = useQuery({
    queryKey: ['inbox', 'bookings'],
    queryFn: inboxApi.listBookings,
  });

  const { data: quotes = [], isLoading: quotesLoading } = useQuery({
    queryKey: ['inbox', 'quotes'],
    queryFn: inboxApi.listQuotes,
  });

  const { data: chairs = [] } = useQuery({
    queryKey: ['chairs'],
    queryFn: () => clinicApi.getChairs(false),
  });

  const { data: dentists = [] } = useQuery({
    queryKey: ['dentists'],
    queryFn: clinicApi.getDentists,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['inbox'] });
    queryClient.invalidateQueries({ queryKey: ['appointments'] });
    queryClient.invalidateQueries({ queryKey: ['patients'] });
  };

  const approveMutation = useMutation({
    mutationFn: () => {
      const startIso = `${approvingBooking!.preferredDate}T${startTimeLocal}:00.000Z`;
      const endIso = new Date(
        new Date(startIso).getTime() + Number(durationMin) * 60000,
      ).toISOString();
      return inboxApi.approveBooking(approvingBooking!._id, {
        chairId,
        dentistId,
        startTime: startIso,
        endTime: endIso,
      });
    },
    onSuccess: () => {
      invalidate();
      setApprovingBooking(null);
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Approval failed'),
  });

  const declineMutation = useMutation({
    mutationFn: (id: string) => inboxApi.declineBooking(id),
    onSuccess: invalidate,
  });

  const quoteReplyMutation = useMutation({
    mutationFn: () =>
      inboxApi.updateQuote(replyQuote!._id, {
        status: 'quoted',
        estimatedAmount: Number(estimatedAmount) || 0,
        quoteReplyNotes,
      }),
    onSuccess: () => {
      invalidate();
      setReplyQuote(null);
    },
  });

  const convertMutation = useMutation({
    mutationFn: (id: string) => inboxApi.convertQuote(id, {}),
    onSuccess: invalidate,
  });

  const openApprove = (b: BookingRequestItem) => {
    setError(null);
    setChairId(chairs[0]?._id ?? '');
    setDentistId(b.preferredDentistId?._id ?? dentists[0]?._id ?? '');
    setStartTimeLocal(b.preferredTimeWindow === 'afternoon' ? '14:00' : '10:00');
    setApprovingBooking(b);
  };

  const handleApproveSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    approveMutation.mutate();
  };

  const handleQuoteReply = (e: FormEvent) => {
    e.preventDefault();
    quoteReplyMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Public Requests Inbox
        </h1>
        <p className="text-sm text-slate-500">
          Approve online booking requests into chair appointments and convert quotes into treatment
          plans
        </p>
      </div>

      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('bookings')}
          className={`border-b-2 px-4 py-2 text-sm font-medium ${
            tab === 'bookings'
              ? 'border-teal-600 text-teal-600'
              : 'border-transparent text-slate-500'
          }`}
        >
          Booking Requests ({bookings.filter((b) => b.status === 'pending').length} pending)
        </button>
        <button
          type="button"
          onClick={() => setTab('quotes')}
          className={`border-b-2 px-4 py-2 text-sm font-medium ${
            tab === 'quotes'
              ? 'border-teal-600 text-teal-600'
              : 'border-transparent text-slate-500'
          }`}
        >
          Quote Requests ({quotes.filter((q) => q.status === 'new').length} new)
        </button>
      </div>

      {tab === 'bookings' ? (
        <div className="space-y-3">
          {bookingsLoading ? (
            <p className="text-sm text-slate-500">Loading booking requests...</p>
          ) : !bookings.length ? (
            <Card>
              <p className="py-6 text-center text-sm text-slate-500">
                No online booking requests yet.
              </p>
            </Card>
          ) : (
            bookings.map((b) => (
              <Card key={b._id} className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {b.name}
                    </span>
                    <Badge
                      tone={
                        b.status === 'approved'
                          ? 'teal'
                          : b.status === 'declined'
                            ? 'rose'
                            : 'amber'
                      }
                    >
                      {b.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {b.phone} · {b.email}
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    <strong>{b.serviceOrReason}</strong> · Preferred: {b.preferredDate} (
                    {b.preferredTimeWindow})
                  </p>
                  {b.notes && <p className="text-xs text-slate-500">Note: {b.notes}</p>}
                </div>

                {b.status === 'pending' ? (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => openApprove(b)}>
                      <Check className="h-4 w-4" />
                      Approve &amp; Schedule
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => declineMutation.mutate(b._id)}
                    >
                      <X className="h-4 w-4" />
                      Decline
                    </Button>
                  </div>
                ) : (
                  b.linkedPatientId && (
                    <Link
                      href={`/patients/${b.linkedPatientId}`}
                      className="text-xs font-semibold text-teal-600 hover:underline"
                    >
                      View Patient →
                    </Link>
                  )
                )}
              </Card>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {quotesLoading ? (
            <p className="text-sm text-slate-500">Loading quote requests...</p>
          ) : !quotes.length ? (
            <Card>
              <p className="py-6 text-center text-sm text-slate-500">
                No online quote requests yet.
              </p>
            </Card>
          ) : (
            quotes.map((q) => (
              <Card key={q._id} className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {q.name}
                    </span>
                    <Badge tone={q.status === 'quoted' ? 'teal' : 'blue'}>{q.status}</Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {q.phone} · {q.email}
                  </p>
                  <p className="text-sm font-medium text-teal-700 dark:text-teal-300">
                    {q.serviceOfInterest}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{q.description}</p>
                  {q.estimatedAmount !== undefined && (
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Estimated: {q.estimatedAmount.toFixed(2)}
                    </p>
                  )}
                  {q.files.length > 0 && (
                    <p className="text-xs text-slate-400">
                      {q.files.length} private file(s) attached
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEstimatedAmount(String(q.estimatedAmount ?? ''));
                      setQuoteReplyNotes(q.quoteReplyNotes ?? '');
                      setReplyQuote(q);
                    }}
                  >
                    Send Estimate
                  </Button>
                  {!q.linkedPatientId ? (
                    <Button
                      size="sm"
                      disabled={convertMutation.isPending}
                      onClick={() => convertMutation.mutate(q._id)}
                    >
                      Convert to Patient &amp; Plan
                    </Button>
                  ) : (
                    <Link
                      href={`/patients/${q.linkedPatientId}`}
                      className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                    >
                      Open Patient Profile →
                    </Link>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Approve Booking Modal */}
      <Modal
        open={Boolean(approvingBooking)}
        title={`Schedule Request: ${approvingBooking?.name ?? ''}`}
        onClose={() => setApprovingBooking(null)}
      >
        <form onSubmit={handleApproveSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-sm font-medium">Chair</label>
              <select
                required
                value={chairId}
                onChange={(e) => setChairId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {chairs.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-sm font-medium">Dentist</label>
              <select
                required
                value={dentistId}
                onChange={(e) => setDentistId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {dentists.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="appStart"
              label="Start Time (UTC)"
              type="time"
              required
              value={startTimeLocal}
              onChange={(e) => setStartTimeLocal(e.target.value)}
            />
            <div className="space-y-1">
              <label className="block text-sm font-medium">Duration</label>
              <select
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="30">30 min</option>
                <option value="45">45 min</option>
                <option value="60">60 min</option>
              </select>
            </div>
          </div>

          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setApprovingBooking(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={approveMutation.isPending}>
              {approveMutation.isPending ? 'Scheduling...' : 'Approve & Book'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quote Estimate Modal */}
      <Modal
        open={Boolean(replyQuote)}
        title={`Estimate for ${replyQuote?.name ?? ''}`}
        onClose={() => setReplyQuote(null)}
      >
        <form onSubmit={handleQuoteReply} className="space-y-4">
          <Input
            id="estAmount"
            label="Estimated Amount"
            type="number"
            min="0"
            step="0.01"
            required
            value={estimatedAmount}
            onChange={(e) => setEstimatedAmount(e.target.value)}
          />
          <div className="space-y-1">
            <label className="block text-sm font-medium">Notes / Breakdown</label>
            <textarea
              rows={3}
              value={quoteReplyNotes}
              onChange={(e) => setQuoteReplyNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReplyQuote(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={quoteReplyMutation.isPending}>
              Save Estimate
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
