'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarCheck, FileCheck2, ShieldCheck, Star } from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { publicPortalApi } from '@/lib/api/endpoints';

export default function PublicHomePage() {
  const { data } = useQuery({
    queryKey: ['public-site'],
    queryFn: publicPortalApi.getSiteData,
  });

  const clinic = data?.clinic;
  const site = data?.site;
  const services = data?.services.slice(0, 6) ?? [];
  const dentists = data?.dentists ?? [];
  const testimonials = site?.testimonials ?? [];

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-teal-50 via-white to-sky-50 py-16 sm:py-24 dark:from-slate-900 dark:via-slate-950 dark:to-teal-950/30">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-3xl space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-teal-100 px-3.5 py-1 text-xs font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Trusted Local Dental Care
            </span>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              {site?.heroTitle ?? 'Gentle, Modern Dental Care for Your Whole Family'}
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-300">
              {site?.heroSubtitle ??
                'Digital charting, transparent treatment estimates, and caring dentists — book your visit or request a price quote online.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/book"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
              >
                <CalendarCheck className="h-4 w-4" />
                Book Appointment
              </Link>
              <Link
                href="/quote"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <FileCheck2 className="h-4 w-4" />
                Get a Price Quote
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Services Preview */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Popular Services</h2>
            <p className="mt-1 text-sm text-slate-500">
              Transparent care with clear estimates before any treatment begins
            </p>
          </div>
          <Link
            href="/services"
            className="inline-flex items-center gap-1 text-sm font-semibold text-teal-600 hover:underline"
          >
            View all services <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((svc) => (
            <Card key={svc._id} className="flex flex-col justify-between">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-teal-600">
                  {svc.category}
                </span>
                <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                  {svc.name}
                </h3>
                {svc.description && (
                  <p className="mt-1.5 text-sm text-slate-500">{svc.description}</p>
                )}
              </div>
              {svc.defaultPrice !== undefined && (
                <p className="mt-4 text-sm font-bold text-slate-900 dark:text-slate-100">
                  Starting at {clinic?.currency ?? 'USD'} {svc.defaultPrice.toFixed(2)}
                </p>
              )}
            </Card>
          ))}
        </div>
      </section>

      {/* Dentists Preview */}
      {dentists.length > 0 && (
        <section className="bg-slate-50 py-16 dark:bg-slate-900/50">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 flex items-end justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Meet Our Dentists
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Experienced clinicians dedicated to comfortable, patient-first care
                </p>
              </div>
              <Link
                href="/team"
                className="inline-flex items-center gap-1 text-sm font-semibold text-teal-600 hover:underline"
              >
                Full team <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {dentists.map((d) => (
                <Card key={d._id}>
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-100 text-base font-bold text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                      {d.fullName
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')}
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                        {d.fullName}
                      </h3>
                      <p className="text-xs text-teal-600">
                        {d.specialty ?? 'General Dentistry'}
                      </p>
                    </div>
                  </div>
                  {d.bio && <p className="mt-3 text-sm text-slate-500">{d.bio}</p>}
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Testimonials */}
      {testimonials.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="mb-8 text-center text-2xl font-bold text-slate-900 dark:text-white">
            What Our Patients Say
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {testimonials.map((t, idx) => (
              <Card key={idx} className="space-y-3">
                <div className="flex gap-1 text-amber-400">
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="text-sm italic text-slate-700 dark:text-slate-300">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <p className="text-xs font-semibold text-slate-500">— {t.authorName}</p>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
