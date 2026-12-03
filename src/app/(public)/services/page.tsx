'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { publicPortalApi } from '@/lib/api/endpoints';

export default function PublicServicesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['public-site'],
    queryFn: publicPortalApi.getSiteData,
  });

  const services = data?.services ?? [];
  const currency = data?.clinic.currency ?? 'USD';

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Dental Services</h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse our clinical treatments and request an appointment or custom quote
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/quote"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700"
          >
            Request Quote
          </Link>
          <Link
            href="/book"
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Book Visit
          </Link>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading services...</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((svc) => (
            <Card key={svc._id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase text-teal-600">{svc.category}</span>
                  <span className="font-mono text-slate-400">{svc.code}</span>
                </div>
                <h2 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-slate-100">
                  {svc.name}
                </h2>
                {svc.description && (
                  <p className="mt-1.5 text-sm text-slate-500">{svc.description}</p>
                )}
              </div>
              {svc.defaultPrice !== undefined && (
                <p className="mt-4 border-t border-slate-100 pt-3 text-sm font-bold dark:border-slate-800">
                  From {currency} {svc.defaultPrice.toFixed(2)}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
