'use client';

import { useQuery } from '@tanstack/react-query';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { publicPortalApi } from '@/lib/api/endpoints';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function ContactPage() {
  const { data } = useQuery({
    queryKey: ['public-site'],
    queryFn: publicPortalApi.getSiteData,
  });

  const clinic = data?.clinic;
  const site = data?.site;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Contact &amp; Hours</h1>
        <p className="mt-1 text-sm text-slate-500">
          Visit us, call our reception desk, or message us directly
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="text-lg font-semibold">Clinic Details</h2>
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <p className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
              <span>{clinic?.address ?? '120 Dental Way, Suite 200'}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-teal-600" />
              <span>{clinic?.phone ?? '+1-555-0100'}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-teal-600" />
              <span>{clinic?.email ?? 'hello@brightsmile.local'}</span>
            </p>
            {site?.whatsappUrl && (
              <a
                href={site.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>
            )}
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Clock className="h-4 w-4 text-teal-600" />
            Opening Hours
          </h2>
          <div className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {(clinic?.workingHours ?? []).map((wh) => (
              <div key={wh.dayOfWeek} className="flex justify-between py-2">
                <span className="font-medium">{DAY_NAMES[wh.dayOfWeek]}</span>
                <span className={wh.isOpen ? 'text-slate-600 dark:text-slate-300' : 'text-rose-500'}>
                  {wh.isOpen ? `${wh.openTime} – ${wh.closeTime}` : 'Closed'}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
