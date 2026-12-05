'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, Eye, FileText, Plus, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { ApiError, getStoredTokens } from '@/lib/api/client';
import { appointmentsApi, clinicApi, inboxApi, proceduresApi } from '@/lib/api/endpoints';
import { BookingRequestItem, ProcedureItem, QuoteRequestItem } from '@/types';

type InboxFilter = 'all' | 'in_review' | 'book_request';

type InboxListItem =
  | { kind: 'quote'; item: QuoteRequestItem }
  | { kind: 'booking'; item: BookingRequestItem };

const QUOTE_TONE: Record<QuoteRequestItem['status'], 'amber' | 'blue' | 'teal' | 'neutral'> = {
  new: 'amber',
  in_review: 'blue',
  quoted: 'teal',
  closed: 'neutral',
};

const BOOKING_TONE: Record<BookingRequestItem['status'], 'amber' | 'teal' | 'rose'> = {
  pending: 'amber',
  approved: 'teal',
  declined: 'rose',
};

const AVATAR_COLORS = [
  'bg-rose-600',
  'bg-teal-600',
  'bg-sky-600',
  'bg-emerald-600',
  'bg-violet-600',
  'bg-amber-600',
];

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .slice(0, 2)
    .join('');
}

function QuoteAttachmentTile({
  quoteId,
  fileIndex,
  file,
  onPreview,
}: {
  quoteId: string;
  fileIndex: number;
  file: { originalName: string; mimeType: string };
  onPreview: (blobUrl: string) => void;
}) {
  const isImage = file.mimeType.startsWith('image/');
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    if (!isImage) return;

    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
    const { accessToken } = getStoredTokens();
    fetch(`${baseUrl}/inbox/quote-requests/${quoteId}/files/${fileIndex}`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        createdUrl = URL.createObjectURL(blob);
        setThumbUrl(createdUrl);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [quoteId, fileIndex, isImage]);

  const handleOpen = async () => {
    if (thumbUrl) {
      onPreview(thumbUrl);
      return;
    }
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
    const { accessToken } = getStoredTokens();
    const res = await fetch(`${baseUrl}/inbox/quote-requests/${quoteId}/files/${fileIndex}`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    onPreview(URL.createObjectURL(blob));
  };

  return (
    <button
      type="button"
      onClick={handleOpen}
      className="group relative flex h-24 w-28 flex-col justify-end overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-left transition hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
    >
      {isImage && thumbUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumbUrl}
          alt={file.originalName}
          className="absolute inset-0 h-full w-full object-cover transition group-hover:scale-105"
        />
      ) : (
        <div className="flex flex-1 items-center justify-center">
          <FileText className="h-7 w-7 text-teal-600" />
        </div>
      )}
      <div className="relative z-10 flex items-center justify-between gap-1 bg-slate-900/75 px-2 py-1 text-[10px] font-medium text-white">
        <span className="truncate">{file.originalName}</span>
        <Eye className="h-3 w-3 shrink-0" />
      </div>
    </button>
  );
}

export default function QuoteRequestsPage() {
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<InboxFilter>('all');
  const [selectedItem, setSelectedItem] = useState<{ kind: 'quote' | 'booking'; id: string } | null>(
    null,
  );
  const [estimateItems, setEstimateItems] = useState<ProcedureItem[]>([]);
  const [addProcId, setAddProcId] = useState('');
  const [replyNotes, setReplyNotes] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [previewFile, setPreviewFile] = useState<{
    originalName: string;
    mimeType: string;
    url: string;
  } | null>(null);

  // Booking Request schedule modal
  const [approvingBooking, setApprovingBooking] = useState<BookingRequestItem | null>(null);
  const [bookingDate, setBookingDate] = useState('');
  const [chairId, setChairId] = useState('');
  const [dentistId, setDentistId] = useState('');
  const [startTimeLocal, setStartTimeLocal] = useState('10:00');
  const [durationMin, setDurationMin] = useState('30');
  const [approveError, setApproveError] = useState<string | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
  });

  const { data: quotes = [], isLoading: quotesLoading } = useQuery({
    queryKey: ['inbox', 'quotes'],
    queryFn: inboxApi.listQuotes,
  });

  const { data: bookings = [] } = useQuery({
    queryKey: ['inbox', 'bookings'],
    queryFn: inboxApi.listBookings,
  });

  const { data: procedures = [] } = useQuery({
    queryKey: ['procedures'],
    queryFn: () => proceduresApi.list(false),
  });

  const { data: chairs = [] } = useQuery({
    queryKey: ['chairs'],
    queryFn: () => clinicApi.getChairs(false),
  });

  const { data: dentists = [] } = useQuery({
    queryKey: ['dentists'],
    queryFn: clinicApi.getDentists,
  });

  const currency = settings?.currency ?? 'USD';

  const filteredItems = useMemo<InboxListItem[]>(() => {
    if (filter === 'in_review') {
      return quotes.filter((q) => q.status === 'in_review').map((item) => ({ kind: 'quote', item }));
    }
    if (filter === 'book_request') {
      return [...bookings]
        .sort((a, b) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (a.status !== 'pending' && b.status === 'pending') return 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        })
        .map((item) => ({ kind: 'booking', item }));
    }
    const all: InboxListItem[] = [
      ...quotes.map((item): InboxListItem => ({ kind: 'quote', item })),
      ...bookings.map((item): InboxListItem => ({ kind: 'booking', item })),
    ];
    return all.sort(
      (a, b) => new Date(b.item.createdAt).getTime() - new Date(a.item.createdAt).getTime(),
    );
  }, [quotes, bookings, filter]);

  const activeEntry = useMemo<InboxListItem | null>(() => {
    if (!filteredItems.length) return null;
    if (selectedItem) {
      const match = filteredItems.find(
        (e) => e.kind === selectedItem.kind && e.item._id === selectedItem.id,
      );
      if (match) return match;
    }
    return filteredItems[0];
  }, [filteredItems, selectedItem]);

  const selectedQuote = activeEntry?.kind === 'quote' ? activeEntry.item : null;
  const selectedBooking = activeEntry?.kind === 'booking' ? activeEntry.item : null;

  const counts = useMemo(
    () => ({
      all: quotes.length + bookings.length,
      new: quotes.filter((q) => q.status === 'new').length,
      in_review: quotes.filter((q) => q.status === 'in_review').length,
      quoted: quotes.filter((q) => q.status === 'quoted').length,
      converted: quotes.filter((q) => Boolean(q.linkedPatientId)).length,
      bookings: bookings.length,
      pendingBookings: bookings.filter((b) => b.status === 'pending').length,
    }),
    [quotes, bookings],
  );

  const totalEstimate = useMemo(() => {
    if (estimateItems.length > 0) {
      return estimateItems.reduce((sum, p) => sum + p.defaultPrice, 0);
    }
    return selectedQuote?.estimatedAmount ?? 0;
  }, [estimateItems, selectedQuote?.estimatedAmount]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['inbox'] });
    queryClient.invalidateQueries({ queryKey: ['appointments'] });
    queryClient.invalidateQueries({ queryKey: ['patients'] });
  };

  const updateQuoteMutation = useMutation({
    mutationFn: ({ status }: { status: QuoteRequestItem['status'] }) =>
      inboxApi.updateQuote(selectedQuote!._id, {
        status,
        estimatedAmount: totalEstimate,
        quoteReplyNotes: replyNotes.trim() || undefined,
      }),
    onSuccess: (_res, vars) => {
      invalidate();
      setFeedback({
        type: 'ok',
        text: vars.status === 'quoted' ? 'Quote sent & marked as Quoted.' : 'Draft saved.',
      });
    },
    onError: (err) =>
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Update failed' }),
  });

  const convertMutation = useMutation({
    mutationFn: () =>
      inboxApi.convertQuote(selectedQuote!._id, {
        planTitle: `Quote: ${selectedQuote!.serviceOfInterest}`,
        procedureIds: estimateItems.map((p) => p._id),
      }),
    onSuccess: () => {
      invalidate();
      setFeedback({ type: 'ok', text: 'Converted to patient record & draft treatment plan.' });
    },
    onError: (err) =>
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Conversion failed' }),
  });

  const { data: daySchedule } = useQuery({
    queryKey: ['appointments', 'day-preview', bookingDate],
    enabled: Boolean(approvingBooking) && Boolean(bookingDate),
    queryFn: () =>
      appointmentsApi.listRange({
        start: `${bookingDate}T00:00:00.000Z`,
        end: `${bookingDate}T23:59:59.999Z`,
      }),
  });

  const dayConflicts = useMemo(() => {
    if (!daySchedule || !bookingDate || !startTimeLocal) return { chair: null, dentist: null, bookedOnDay: [] };
    const startMs = new Date(`${bookingDate}T${startTimeLocal}:00.000Z`).getTime();
    const endMs = startMs + Number(durationMin) * 60000;
    const occupying = daySchedule.appointments.filter(
      (a) => a.status !== 'cancelled' && a.status !== 'no-show',
    );
    const chair = occupying.find((a) => {
      const aChairId = typeof a.chairId === 'string' ? a.chairId : a.chairId?._id;
      return (
        aChairId === chairId &&
        new Date(a.startTime).getTime() < endMs &&
        new Date(a.endTime).getTime() > startMs
      );
    });
    const dentist = occupying.find((a) => {
      const aDentistId = typeof a.dentistId === 'string' ? a.dentistId : a.dentistId?._id;
      return (
        aDentistId === dentistId &&
        new Date(a.startTime).getTime() < endMs &&
        new Date(a.endTime).getTime() > startMs
      );
    });
    const bookedOnDay = occupying.filter((a) => {
      const aChairId = typeof a.chairId === 'string' ? a.chairId : a.chairId?._id;
      const aDentistId = typeof a.dentistId === 'string' ? a.dentistId : a.dentistId?._id;
      return aChairId === chairId || aDentistId === dentistId;
    });
    return { chair: chair ?? null, dentist: dentist ?? null, bookedOnDay };
  }, [daySchedule, bookingDate, startTimeLocal, durationMin, chairId, dentistId]);

  const approveBookingMutation = useMutation({
    mutationFn: () => {
      const dateStr = bookingDate || approvingBooking!.preferredDate;
      const startIso = `${dateStr}T${startTimeLocal}:00.000Z`;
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
      setApproveError(null);
      setApprovingBooking(null);
      setFeedback({ type: 'ok', text: 'Booking approved and added to calendar/queue.' });
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Approval failed';
      setApproveError(msg);
      setFeedback({ type: 'err', text: msg });
    },
  });

  const declineBookingMutation = useMutation({
    mutationFn: (id: string) => inboxApi.declineBooking(id),
    onSuccess: () => {
      invalidate();
      setFeedback({ type: 'ok', text: 'Booking request cancelled.' });
    },
    onError: (err) =>
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Cancel failed' }),
  });

  const handleSelectQuote = (q: QuoteRequestItem) => {
    setSelectedItem({ kind: 'quote', id: q._id });
    setEstimateItems([]);
    setReplyNotes(q.quoteReplyNotes ?? '');
    setFeedback(null);
  };

  const handleSelectBooking = (b: BookingRequestItem) => {
    setSelectedItem({ kind: 'booking', id: b._id });
    setFeedback(null);
  };

  const openApproveBookingModal = (b: BookingRequestItem) => {
    setBookingDate(b.preferredDate);
    setChairId(chairs[0]?._id ?? '');
    setDentistId(b.preferredDentistId?._id ?? dentists[0]?._id ?? '');
    setStartTimeLocal(b.preferredTimeWindow === 'afternoon' ? '14:00' : '10:00');
    setApproveError(null);
    setApprovingBooking(b);
  };

  const handleAddProcedure = () => {
    const id = addProcId || procedures[0]?._id;
    const proc = procedures.find((p) => p._id === id);
    if (proc) {
      setEstimateItems((prev) => [...prev, proc]);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Name', 'Phone', 'Email', 'Service', 'Status', 'Estimate', 'Created'].join(','),
      ...quotes.map((q) =>
        [
          `"${q.name.replace(/"/g, '""')}"`,
          `"${q.phone}"`,
          `"${q.email}"`,
          `"${q.serviceOfInterest.replace(/"/g, '""')}"`,
          q.status,
          q.estimatedAmount ?? 0,
          q.createdAt,
        ].join(','),
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `quote-requests-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Quote requests</h1>
          <p className="text-sm text-slate-500">
            Requests from the clinic website, ready to review, price and turn into patients
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleExportCsv} disabled={!quotes.length}>
            <Download className="h-3.5 w-3.5" />
            Export
          </Button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs text-slate-500">New requests</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {counts.new}
          </p>
          <p className="mt-1 text-xs text-amber-600">Awaiting clinical review</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">In review</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {counts.in_review}
          </p>
          <p className="mt-1 text-xs text-teal-600">Drafting estimate</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Quoted</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {counts.quoted}
          </p>
          <p className="mt-1 text-xs text-teal-600">Estimate sent to patient</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500">Converted to patients</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {counts.converted}
          </p>
          <p className="mt-1 text-xs text-teal-600">Linked to treatment plans</p>
        </Card>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2 text-sm ${
            feedback.type === 'err'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
              : 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Master-Detail Split */}
      <div className="grid gap-6 lg:grid-cols-[330px_1fr]">
        {/* Left Master List */}
        <Card className="flex flex-col space-y-3 p-3">
          <div className="flex flex-wrap gap-1.5 px-1 pt-1">
            {(
              [
                { id: 'all', label: `All ${counts.all}` },
                { id: 'in_review', label: `Review ${counts.in_review}` },
                { id: 'book_request', label: `Book Request ${counts.bookings}` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  filter === f.id
                    ? 'bg-slate-900 text-white dark:bg-teal-600'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {quotesLoading ? (
            <p className="py-8 text-center text-xs text-slate-500">Loading requests...</p>
          ) : !filteredItems.length ? (
            <p className="py-8 text-center text-xs text-slate-400">No requests found.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredItems.map((entry, idx) => {
                const avatarBg = AVATAR_COLORS[idx % AVATAR_COLORS.length];
                if (entry.kind === 'booking') {
                  const b = entry.item;
                  const active = selectedBooking?._id === b._id;
                  return (
                    <button
                      key={`booking-${b._id}`}
                      type="button"
                      onClick={() => handleSelectBooking(b)}
                      className={`flex w-full items-start gap-3 border-l-4 px-3 py-3 text-left transition ${
                        active
                          ? 'border-l-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                          : 'border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${avatarBg}`}
                      >
                        {getInitials(b.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {b.name}
                          </span>
                          <Badge tone={BOOKING_TONE[b.status]}>{b.status}</Badge>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                          Book request · {b.serviceOrReason} · {b.preferredDate} ({b.preferredTimeWindow})
                        </p>
                      </div>
                    </button>
                  );
                }

                const q = entry.item;
                const active = selectedQuote?._id === q._id;
                return (
                  <button
                    key={`quote-${q._id}`}
                    type="button"
                    onClick={() => handleSelectQuote(q)}
                    className={`flex w-full items-start gap-3 border-l-4 px-3 py-3 text-left transition ${
                      active
                        ? 'border-l-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                        : 'border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${avatarBg}`}
                    >
                      {getInitials(q.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {q.name}
                        </span>
                        <Badge tone={QUOTE_TONE[q.status]}>{q.status.replace('_', ' ')}</Badge>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                        {q.serviceOfInterest} — {q.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Right Detail & Estimate Builder */}
        <Card className="flex flex-col justify-between space-y-6">
          {!selectedQuote && !selectedBooking ? (
            <p className="py-16 text-center text-sm text-slate-400">
              Select a request from the list to review.
            </p>
          ) : selectedBooking ? (
            <>
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white">
                      {getInitials(selectedBooking.name)}
                    </span>
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        {selectedBooking.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Received {new Date(selectedBooking.createdAt).toLocaleString()} · Website booking ·{' '}
                        {selectedBooking.phone} · {selectedBooking.email}
                      </p>
                    </div>
                  </div>
                  <Badge tone={BOOKING_TONE[selectedBooking.status]}>{selectedBooking.status}</Badge>
                </div>

                <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900/50">
                  <div>
                    <p className="text-xs text-slate-500">Service / Reason</p>
                    <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                      {selectedBooking.serviceOrReason}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Preferred Date &amp; Window</p>
                    <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                      {selectedBooking.preferredDate} ({selectedBooking.preferredTimeWindow})
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Preferred Dentist</p>
                    <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                      {selectedBooking.preferredDentistId?.fullName ?? 'Any available'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Request Type</p>
                    <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                      Online Appointment Booking
                    </p>
                  </div>
                </div>

                {selectedBooking.notes && (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200">
                    &ldquo;{selectedBooking.notes}&rdquo;
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <span className="text-xs text-slate-400">
                  Approve to assign chair, dentist, and slot on the calendar
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedBooking.status === 'pending' && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={declineBookingMutation.isPending}
                        onClick={() => declineBookingMutation.mutate(selectedBooking._id)}
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </Button>
                      <Button size="sm" onClick={() => openApproveBookingModal(selectedBooking)}>
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                    </>
                  )}
                  {selectedBooking.status === 'approved' && selectedBooking.linkedPatientId && (
                    <>
                      <Link
                        href={`/patients/${selectedBooking.linkedPatientId}`}
                        className="rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                      >
                        Open Patient Profile →
                      </Link>
                      <Link
                        href="/calendar"
                        className="rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                      >
                        View Calendar →
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </>
          ) : selectedQuote ? (
            <>
              <div className="space-y-5">
                {/* Detail Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white">
                      {getInitials(selectedQuote.name)}
                    </span>
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        {selectedQuote.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Received {new Date(selectedQuote.createdAt).toLocaleString()} · Website form ·{' '}
                        {selectedQuote.phone} · {selectedQuote.email}
                      </p>
                    </div>
                  </div>
                  <Badge tone={QUOTE_TONE[selectedQuote.status]}>
                    {selectedQuote.status.replace('_', ' ')}
                  </Badge>
                </div>

                {/* Interested In & Description */}
                <div className="space-y-2 text-sm">
                  <p className="text-slate-600 dark:text-slate-300">
                    <strong className="text-slate-900 dark:text-slate-100">Interested in:</strong>{' '}
                    {selectedQuote.serviceOfInterest}
                  </p>
                  <p className="rounded-lg bg-slate-50 p-3 text-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
                    &ldquo;{selectedQuote.description}&rdquo;
                  </p>
                </div>

                {/* Attachments */}
                {selectedQuote.files.length > 0 && (
                  <div className="flex flex-wrap gap-3">
                    {selectedQuote.files.map((f, idx) => (
                      <QuoteAttachmentTile
                        key={`${selectedQuote._id}-${idx}`}
                        quoteId={selectedQuote._id}
                        fileIndex={idx}
                        file={f}
                        onPreview={(url) =>
                          setPreviewFile({
                            originalName: f.originalName,
                            mimeType: f.mimeType,
                            url,
                          })
                        }
                      />
                    ))}
                  </div>
                )}

                {/* Estimate Builder */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Estimate
                    </h3>
                    <div className="flex items-center gap-2">
                      <select
                        value={addProcId || procedures[0]?._id || ''}
                        onChange={(e) => setAddProcId(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        {procedures.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.code} — {p.name} ({currency} {p.defaultPrice})
                          </option>
                        ))}
                      </select>
                      <Button size="sm" variant="outline" onClick={handleAddProcedure}>
                        <Plus className="h-3.5 w-3.5" />
                        Add item
                      </Button>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-950/60">
                        <tr>
                          <th className="px-4 py-2.5">Item</th>
                          <th className="px-4 py-2.5 text-right">Price</th>
                          <th className="w-10 px-2 py-2.5" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {estimateItems.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="px-4 py-4 text-xs text-slate-400">
                              {selectedQuote.estimatedAmount !== undefined
                                ? `Saved estimate: ${currency} ${selectedQuote.estimatedAmount.toFixed(2)} (add items from catalog above to itemize)`
                                : 'Add procedures from the catalog above to build an itemized estimate.'}
                            </td>
                          </tr>
                        ) : (
                          estimateItems.map((item, idx) => (
                            <tr key={`${item._id}-${idx}`}>
                              <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200">
                                {item.name}
                              </td>
                              <td className="px-4 py-2.5 text-right font-medium">
                                {currency} {item.defaultPrice.toFixed(2)}
                              </td>
                              <td className="px-2 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEstimateItems((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="text-slate-400 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                        <tr className="bg-slate-50/70 font-bold dark:bg-slate-950/40">
                          <td className="px-4 py-3">Total estimate</td>
                          <td className="px-4 py-3 text-right">
                            {currency} {totalEstimate.toFixed(2)}
                          </td>
                          <td />
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <input
                    type="text"
                    value={replyNotes}
                    onChange={(e) => setReplyNotes(e.target.value)}
                    placeholder="Optional reply note for the patient..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <span className="text-xs text-slate-400">Reply by email · valid for 30 days</span>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedQuote.linkedPatientId ? (
                    <Link
                      href={`/patients/${selectedQuote.linkedPatientId}`}
                      className="rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                    >
                      Open Patient Profile →
                    </Link>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={convertMutation.isPending}
                      onClick={() => convertMutation.mutate()}
                    >
                      Convert to patient
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={updateQuoteMutation.isPending}
                    onClick={() => updateQuoteMutation.mutate({ status: 'in_review' })}
                  >
                    Save draft
                  </Button>
                  <Button
                    size="sm"
                    disabled={updateQuoteMutation.isPending}
                    onClick={() => updateQuoteMutation.mutate({ status: 'quoted' })}
                  >
                    Send quote
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </Card>
      </div>

      {/* Approve Booking Modal */}
      <Modal
        open={Boolean(approvingBooking)}
        title={`Schedule Request: ${approvingBooking?.name ?? ''}`}
        onClose={() => {
          setApproveError(null);
          setApprovingBooking(null);
        }}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            setApproveError(null);
            approveBookingMutation.mutate();
          }}
          className="space-y-4"
        >
          {approveError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {approveError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-sm font-medium">Chair</label>
              <select
                required
                value={chairId}
                onChange={(e) => {
                  setChairId(e.target.value);
                  setApproveError(null);
                }}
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
                onChange={(e) => {
                  setDentistId(e.target.value);
                  setApproveError(null);
                }}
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

          <div className="grid grid-cols-3 gap-3">
            <Input
              id="appDate"
              label="Date (UTC)"
              type="date"
              required
              value={bookingDate}
              onChange={(e) => {
                setBookingDate(e.target.value);
                setApproveError(null);
              }}
            />
            <Input
              id="appStart"
              label="Start Time (UTC)"
              type="time"
              required
              value={startTimeLocal}
              onChange={(e) => {
                setStartTimeLocal(e.target.value);
                setApproveError(null);
              }}
            />
            <div className="space-y-1">
              <label className="block text-sm font-medium">Duration</label>
              <select
                value={durationMin}
                onChange={(e) => {
                  setDurationMin(e.target.value);
                  setApproveError(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="30">30 min</option>
                <option value="45">45 min</option>
                <option value="60">60 min</option>
              </select>
            </div>
          </div>

          {(dayConflicts.chair || dayConflicts.dentist) && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              {dayConflicts.chair && (
                <p>
                  <strong>Chair conflict:</strong> Already booked{' '}
                  {new Date(dayConflicts.chair.startTime).toISOString().slice(11, 16)}–
                  {new Date(dayConflicts.chair.endTime).toISOString().slice(11, 16)} UTC
                  {dayConflicts.chair.patientId && typeof dayConflicts.chair.patientId === 'object'
                    ? ` (${dayConflicts.chair.patientId.fullName})`
                    : ''}
                  .
                </p>
              )}
              {dayConflicts.dentist && (
                <p>
                  <strong>Dentist conflict:</strong> Already booked{' '}
                  {new Date(dayConflicts.dentist.startTime).toISOString().slice(11, 16)}–
                  {new Date(dayConflicts.dentist.endTime).toISOString().slice(11, 16)} UTC.
                </p>
              )}
            </div>
          )}

          {dayConflicts.bookedOnDay.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
              <p className="mb-1 font-medium text-slate-700 dark:text-slate-200">
                Existing bookings on {bookingDate} (selected chair/dentist):
              </p>
              <ul className="space-y-0.5">
                {dayConflicts.bookedOnDay.map((a) => (
                  <li key={a._id}>
                    {new Date(a.startTime).toISOString().slice(11, 16)}–
                    {new Date(a.endTime).toISOString().slice(11, 16)} UTC ·{' '}
                    {typeof a.chairId === 'object' ? a.chairId?.name : 'Chair'} ·{' '}
                    {typeof a.dentistId === 'object' ? a.dentistId?.fullName : 'Dentist'}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setApproveError(null);
                setApprovingBooking(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={approveBookingMutation.isPending}>
              {approveBookingMutation.isPending ? 'Scheduling...' : 'Approve & Book'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Image / PDF Preview Modal */}
      <Modal
        open={Boolean(previewFile)}
        title={previewFile?.originalName ?? 'Attachment Preview'}
        onClose={() => setPreviewFile(null)}
      >
        {previewFile && (
          <div className="space-y-4">
            {previewFile.mimeType === 'application/pdf' ? (
              <iframe
                src={previewFile.url}
                title={previewFile.originalName}
                className="h-96 w-full rounded-lg border border-slate-200"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewFile.url}
                alt={previewFile.originalName}
                className="max-h-96 w-full rounded-lg object-contain"
              />
            )}
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setPreviewFile(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
