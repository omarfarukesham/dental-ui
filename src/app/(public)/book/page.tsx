'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api/client';
import { publicPortalApi } from '@/lib/api/endpoints';

export default function BookAppointmentPage() {
  const { data } = useQuery({
    queryKey: ['public-site'],
    queryFn: publicPortalApi.getSiteData,
  });

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [serviceOrReason, setServiceOrReason] = useState('Routine Checkup & Cleaning');
  const [preferredDentistId, setPreferredDentistId] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTimeWindow, setPreferredTimeWindow] = useState('morning');
  const [notes, setNotes] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [website, setWebsite] = useState(''); // Honeypot
  const [captchaInput, setCaptchaInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: publicPortalApi.submitBooking,
    onSuccess: (res) => {
      setSuccessMsg(res.message);
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Submission failed'),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (captchaInput.trim() !== '7') {
      setError('Please answer the human verification check (3 + 4 = 7).');
      return;
    }
    mutation.mutate({
      name,
      phone,
      email,
      serviceOrReason,
      preferredDentistId: preferredDentistId || undefined,
      preferredDate,
      preferredTimeWindow,
      notes: notes || undefined,
      consentAccepted,
      website,
    });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
          Request an Appointment
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Choose your preferred date and time window. Our reception team will confirm your chair
          slot by email or SMS.
        </p>
      </div>

      {successMsg ? (
        <Card className="space-y-4 py-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-teal-600" />
          <h2 className="text-xl font-bold">Request Received!</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{successMsg}</p>
          <Link href="/" className="inline-block text-sm font-semibold text-teal-600 hover:underline">
            Return to Home
          </Link>
        </Card>
      ) : (
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Honeypot hidden field */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="hidden"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="bookName"
                label="Full Name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                id="bookPhone"
                label="Phone Number"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <Input
              id="bookEmail"
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="bookService"
                label="Service or Reason"
                required
                value={serviceOrReason}
                onChange={(e) => setServiceOrReason(e.target.value)}
              />
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Preferred Dentist (optional)
                </label>
                <select
                  value={preferredDentistId}
                  onChange={(e) => setPreferredDentistId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">Any available dentist</option>
                  {data?.dentists.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="bookDate"
                label="Preferred Date"
                type="date"
                required
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
              />
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Preferred Time Window
                </label>
                <select
                  value={preferredTimeWindow}
                  onChange={(e) => setPreferredTimeWindow(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="morning">Morning (09:00 – 12:00)</option>
                  <option value="afternoon">Afternoon (12:00 – 16:00)</option>
                  <option value="evening">Late Afternoon (16:00 – 18:00)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Notes (optional)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any symptoms, toothache, or scheduling preferences..."
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <Input
              id="bookCaptcha"
              label="Human Verification: What is 3 + 4?"
              required
              placeholder="Enter answer"
              value={captchaInput}
              onChange={(e) => setCaptchaInput(e.target.value)}
            />

            <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                required
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 accent-teal-600"
              />
              <span>
                I consent to the clinic storing my contact and appointment request details in
                accordance with the{' '}
                <Link href="/privacy" className="text-teal-600 underline">
                  Privacy Notice
                </Link>
                .
              </span>
            </label>

            {error && (
              <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                {error}
              </div>
            )}

            <Button type="submit" disabled={mutation.isPending} className="w-full">
              {mutation.isPending ? 'Submitting...' : 'Submit Appointment Request'}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
