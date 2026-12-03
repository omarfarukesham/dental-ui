'use client';

import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { publicPortalApi } from '@/lib/api/endpoints';

export default function FaqAndPrivacyPage() {
  const { data } = useQuery({
    queryKey: ['public-site'],
    queryFn: publicPortalApi.getSiteData,
  });

  const faqs = data?.site?.faqs ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-12 sm:px-6">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
          Frequently Asked Questions
        </h1>
        <div className="space-y-3">
          {faqs.map((faq, idx) => (
            <Card key={idx} className="space-y-1.5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {faq.question}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">{faq.answer}</p>
            </Card>
          ))}
        </div>
      </div>

      <Card className="space-y-3 border-teal-200 bg-teal-50/40 dark:border-teal-900 dark:bg-teal-950/20">
        <div className="flex items-center gap-2 text-teal-700 dark:text-teal-300">
          <ShieldCheck className="h-5 w-5" />
          <h2 className="text-lg font-bold">Health Data Privacy Notice</h2>
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-300">
          Information submitted through our online appointment or price quote forms is transmitted
          over encrypted connections, stored in access-controlled clinical storage, and accessible
          only to authorized clinic staff. Public pages never expose patient records or internal
          chair schedules.
        </p>
      </Card>
    </div>
  );
}
