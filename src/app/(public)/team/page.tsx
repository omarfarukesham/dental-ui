'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { publicPortalApi } from '@/lib/api/endpoints';

export default function PublicTeamPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['public-site'],
    queryFn: publicPortalApi.getSiteData,
  });

  const dentists = data?.dentists ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Our Dental Team</h1>
        <p className="mt-1 text-sm text-slate-500">
          {data?.site?.clinicStory ??
            'Experienced clinicians dedicated to gentle, transparent dental care.'}
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading team...</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {dentists.map((d) => (
            <Card key={d._id} className="flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-100 text-lg font-bold text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                    {d.fullName
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {d.fullName}
                    </h2>
                    <p className="text-xs font-medium text-teal-600">
                      {d.specialty ?? 'General & Family Dentistry'}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
                  {d.bio ??
                    'Focused on preventive care, restorative treatments, and patient comfort.'}
                </p>
              </div>
              <Link
                href={`/book?dentist=${d._id}`}
                className="inline-block text-sm font-semibold text-teal-600 hover:underline"
              >
                Request appointment with {d.fullName} →
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
