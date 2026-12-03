'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { publicPortalApi } from '@/lib/api/endpoints';

export default function QuoteRequestPage() {
  const { data } = useQuery({
    queryKey: ['public-site'],
    queryFn: publicPortalApi.getSiteData,
  });

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [serviceOfInterest, setServiceOfInterest] = useState('Porcelain Crown');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<FileList | null>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [website, setWebsite] = useState('');
  const [captchaInput, setCaptchaInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: publicPortalApi.submitQuote,
    onSuccess: (res) => {
      setSuccessMsg(res.message);
      setError(null);
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Submission failed'),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (captchaInput.trim() !== '9') {
      setError('Please answer the human verification check (4 + 5 = 9).');
      return;
    }

    const formData = new FormData();
    formData.append('name', name);
    formData.append('phone', phone);
    formData.append('email', email);
    formData.append('serviceOfInterest', serviceOfInterest);
    formData.append('description', description);
    formData.append('consentAccepted', String(consentAccepted));
    if (website) formData.append('website', website);
    if (files) {
      Array.from(files)
        .slice(0, 3)
        .forEach((f) => formData.append('files', f));
    }

    mutation.mutate(formData);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Get a Price Quote</h1>
        <p className="mt-2 text-sm text-slate-500">
          Describe your dental need and optionally upload photos or X-rays. Uploaded files are
          stored privately for our clinical team only.
        </p>
      </div>

      {successMsg ? (
        <Card className="space-y-4 py-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-teal-600" />
          <h2 className="text-xl font-bold">Quote Request Sent!</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{successMsg}</p>
          <Link href="/" className="inline-block text-sm font-semibold text-teal-600 hover:underline">
            Return to Home
          </Link>
        </Card>
      ) : (
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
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
                id="qName"
                label="Full Name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                id="qPhone"
                label="Phone"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <Input
              id="qEmail"
              label="Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Service of Interest
              </label>
              <select
                value={serviceOfInterest}
                onChange={(e) => setServiceOfInterest(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {data?.services.map((s) => (
                  <option key={s._id} value={s.name}>
                    {s.name}
                  </option>
                ))}
                <option value="Other / General Consultation">Other / General Consultation</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Description
              </label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell us about your concern, affected tooth, or what estimate you need..."
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Optional Photos or X-rays (max 3 files, JPEG/PNG/WEBP/PDF)
              </label>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setFiles(e.target.files)}
                className="text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-teal-700 dark:text-slate-300"
              />
            </div>

            <Input
              id="qCaptcha"
              label="Human Verification: What is 4 + 5?"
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
                I consent to the clinic reviewing my description and uploaded files privately to
                prepare a cost estimate.
              </span>
            </label>

            {error && (
              <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                {error}
              </div>
            )}

            <Button type="submit" disabled={mutation.isPending} className="w-full">
              {mutation.isPending ? 'Sending...' : 'Request Free Estimate'}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
