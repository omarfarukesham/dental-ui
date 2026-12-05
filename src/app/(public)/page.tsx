'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { publicPortalApi } from '@/lib/api/endpoints';

const FALLBACK_SERVICES = [
  {
    _id: 'whitening',
    name: 'Teeth whitening',
    description: 'Professional, enamel-safe whitening that lifts several shades in one visit.',
    defaultPrice: 180,
  },
  {
    _id: 'implants',
    name: 'Dental implants',
    description: 'Permanent replacements for missing teeth that look and feel natural.',
    defaultPrice: 1150,
  },
  {
    _id: 'aligners',
    name: 'Braces and aligners',
    description: 'Clear aligners and modern braces for teens and adults.',
    defaultPrice: 2400,
  },
  {
    _id: 'root-canal',
    name: 'Root canal care',
    description: 'Relieve tooth pain and save the natural tooth with comfortable treatment.',
    defaultPrice: 420,
  },
  {
    _id: 'checkups',
    name: 'Check-ups and cleaning',
    description: 'Digital X-rays, a full oral health review and a polish, twice a year.',
    defaultPrice: 65,
  },
  {
    _id: 'children',
    name: "Children's dentistry",
    description: 'Friendly first visits, fillings and prevention for ages 2 and up.',
    defaultPrice: 45,
  },
];

const FALLBACK_DENTISTS = [
  {
    _id: 'sa',
    fullName: 'Dr. Sarah Ahmed',
    specialty: 'Lead dentist, cosmetic and restorative',
    bio: 'Fifteen years of experience in smile design, veneers and whitening.',
  },
  {
    _id: 'dm',
    fullName: 'Dr. Daniel Moore',
    specialty: 'Implants and oral surgery',
    bio: 'Specialises in implants, extractions and complex restorations.',
  },
  {
    _id: 'lc',
    fullName: 'Dr. Lina Chowdhury',
    specialty: 'Orthodontics and children',
    bio: 'Calm, patient care for young patients and aligner treatment.',
  },
];

const DENTIST_GRADIENTS = [
  'from-[#117A82] to-[#2AA4AD]',
  'from-[#24536E] to-[#3B7798]',
  'from-[#2E7E73] to-[#4CA798]',
];

const FAQS = [
  {
    q: 'Is the quote really free?',
    a: 'Yes. Reviewing your request and sending a written estimate costs nothing and carries no obligation.',
  },
  {
    q: 'Is the estimate the final price?',
    a: 'Your written estimate covers the expected procedure and materials. If an in-chair X-ray reveals extra steps, we always agree the updated cost before starting.',
  },
  {
    q: 'What if I am in pain right now?',
    a: 'Select "I have pain or an issue" in the form above or call our emergency line before noon for same-day urgent care.',
  },
  {
    q: 'Can I pay in instalments?',
    a: 'Yes. We offer 0% instalment plans over 3 to 12 months on treatment plans and restorative work.',
  },
];

function getInitials(name: string): string {
  return name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .slice(0, 2)
    .join('');
}

export default function PublicHomePage() {
  const { data } = useQuery({
    queryKey: ['public-site'],
    queryFn: publicPortalApi.getSiteData,
  });

  const clinic = data?.clinic;
  const site = data?.site;
  const services = (data?.services?.length ? data.services : FALLBACK_SERVICES).slice(0, 6);
  const dentists = (data?.dentists?.length ? data.dentists : FALLBACK_DENTISTS).slice(0, 3);
  const testimonials =
    site?.testimonials?.length
      ? site.testimonials
      : [
          {
            authorName: 'Marcus T., patient since 2022',
            quote:
              'I was nervous about my root canal. Dr. Ahmed explained everything, the quote matched the final bill exactly, and I felt nothing.',
            rating: 5,
          },
          {
            authorName: 'Priya N., patient since 2024',
            quote:
              'I sent a photo of my chipped tooth on Sunday night and had a clear price and an appointment by Monday lunchtime.',
            rating: 5,
          },
        ];

  const currency = clinic?.currency ?? 'USD';
  const clinicName = clinic?.clinicName ?? 'Brightwell Dental';

  // Inline Quote Form state
  const [quoteMode, setQuoteMode] = useState<'quote' | 'pain'>('quote');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [serviceOfInterest, setServiceOfInterest] = useState('Teeth whitening');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [consent, setConsent] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);

  const quoteMutation = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append('name', name.trim());
      fd.append('phone', phone.trim());
      fd.append('email', email.trim() || 'patient@clinic.local');
      fd.append(
        'serviceOfInterest',
        quoteMode === 'pain' ? `Urgent pain: ${serviceOfInterest}` : serviceOfInterest,
      );
      fd.append('description', description.trim());
      fd.append('consentAccepted', String(consent));
      for (const file of files) {
        fd.append('files', file);
      }
      return publicPortalApi.submitQuote(fd);
    },
    onSuccess: () => {
      setName('');
      setPhone('');
      setEmail('');
      setDescription('');
      setFiles([]);
      setConsent(false);
    },
  });

  const handleQuoteSubmit = (e: FormEvent) => {
    e.preventDefault();
    quoteMutation.mutate();
  };

  return (
    <div className="bg-white text-slate-900">
      {/* Hero Section */}
      <section id="quote-form" className="bg-[#F4F8F9] py-12 sm:py-16 lg:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
          {/* Left Copy */}
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#DCEEEF] px-3.5 py-1 text-xs font-semibold text-[#0D7377]">
              <span className="h-2 w-2 rounded-full bg-[#0D7377]" />
              Accepting new patients this week
            </span>

            <h1 className="font-serif text-4xl font-semibold leading-[1.1] tracking-tight text-[#0B2D36] sm:text-5xl lg:text-[54px]">
              {site?.heroTitle ?? 'Dentistry that feels calm, clear and fairly priced.'}
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              {site?.heroSubtitle ??
                'Tell us what is bothering you or what you would like to change. A dentist reviews your request and sends a clear written estimate within one working day, before you commit to anything.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#quote-card"
                className="rounded-full bg-[#0D7377] px-6 py-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0B6164] sm:text-sm"
              >
                Get a free quote
              </a>
              <a
                href="#treatments"
                className="rounded-full border border-[#0D7377]/40 bg-white px-6 py-3 text-xs font-semibold text-[#0D7377] transition hover:bg-[#F0F7F7] sm:text-sm"
              >
                See treatments
              </a>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-200/80 pt-6 sm:grid-cols-3">
              <div>
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-current" />
                  ))}
                  <span className="ml-1 text-xs font-bold text-[#0B2D36]">4.9 rating</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">from 1,240 reviews</p>
              </div>
              <div>
                <p className="text-xs font-bold text-[#0B2D36]">18 years</p>
                <p className="mt-0.5 text-[11px] text-slate-500">caring for local families</p>
              </div>
              <div>
                <p className="text-xs font-bold text-[#0B2D36]">0% instalments</p>
                <p className="mt-0.5 text-[11px] text-slate-500">on treatment plans</p>
              </div>
            </div>
          </div>

          {/* Right Quote Card */}
          <div
            id="quote-card"
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-lg sm:p-7"
          >
            <h2 className="text-base font-bold text-[#0B2D36] sm:text-lg">
              Request a quote or describe an issue
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              We reply by phone, SMS or email, whichever you prefer.
            </p>

            {/* 2-Tab Toggle */}
            <div className="mt-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setQuoteMode('quote')}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  quoteMode === 'quote'
                    ? 'bg-white text-[#0B2D36] shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Get a quote
              </button>
              <button
                type="button"
                onClick={() => setQuoteMode('pain')}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  quoteMode === 'pain'
                    ? 'bg-white text-[#0B2D36] shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                I have pain or an issue
              </button>
            </div>

            {quoteMutation.isSuccess ? (
              <div className="mt-5 space-y-3 rounded-xl border border-teal-200 bg-teal-50 p-5 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-[#0D7377]" />
                <p className="text-sm font-bold text-[#0B2D36]">Request received!</p>
                <p className="text-xs text-slate-600">
                  A dentist will review your details and send a clear written estimate within one
                  working day.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => quoteMutation.reset()}
                    className="rounded-full bg-[#0D7377] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0B6164]"
                  >
                    Send another request
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleQuoteSubmit} className="mt-4 space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Full name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Amelia Carter"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-700">Phone</label>
                    <input
                      type="tel"
                      required
                      placeholder="+1 555 010 4477"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Email (optional)
                    </label>
                    <input
                      type="email"
                      placeholder="amelia@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Treatment you are interested in
                    </label>
                    <select
                      value={serviceOfInterest}
                      onChange={(e) => setServiceOfInterest(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0D7377] focus:outline-none"
                    >
                      {services.map((s) => (
                        <option key={s._id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                      <option value="Other / General consultation">
                        Other / General consultation
                      </option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-700">
                    Tell us more
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="For example: a chipped front tooth, sensitivity to cold on the lower left side."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-600 transition hover:border-[#0D7377] hover:bg-teal-50/30">
                  <Upload className="h-3.5 w-3.5 text-slate-500" />
                  <span>
                    {files.length > 0
                      ? `${files.length} file(s) attached`
                      : 'Add a photo or X-ray (optional, JPG, PNG or PDF)'}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf"
                    onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
                    className="hidden"
                  />
                </label>

                <label className="flex items-start gap-2 text-[11px] text-slate-600">
                  <input
                    type="checkbox"
                    required
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-[#0D7377] focus:ring-[#0D7377]"
                  />
                  <span>
                    I agree to be contacted about my request and have read the{' '}
                    <Link href="/privacy" className="underline hover:text-[#0D7377]">
                      privacy notice
                    </Link>
                    .
                  </span>
                </label>

                {quoteMutation.isError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {quoteMutation.error instanceof Error
                      ? quoteMutation.error.message
                      : 'Unable to submit request.'}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={quoteMutation.isPending}
                  className="w-full rounded-full bg-[#0D7377] py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0B6164] disabled:opacity-60"
                >
                  {quoteMutation.isPending ? 'Sending...' : 'Send my request'}
                </button>

                <p className="text-center text-[10px] text-slate-400">
                  Free, no obligation. Your details are kept private and never shared.
                </p>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Dark Teal Trust Strip */}
      <section className="bg-[#0B2D36] text-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-7 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <p className="text-xs font-semibold">Quote within 1 working day</p>
            <p className="mt-0.5 text-[11px] text-slate-300">Written and itemised</p>
          </div>
          <div>
            <p className="text-xs font-semibold">Same-day emergency visits</p>
            <p className="mt-0.5 text-[11px] text-slate-300">Call before noon</p>
          </div>
          <div>
            <p className="text-xs font-semibold">Gentle care for anxious patients</p>
            <p className="mt-0.5 text-[11px] text-slate-300">Sedation available</p>
          </div>
          <div>
            <p className="text-xs font-semibold">Pay by card or instalments</p>
            <p className="mt-0.5 text-[11px] text-slate-300">Plans from 3 to 12 months</p>
          </div>
        </div>
      </section>

      {/* Treatments Section */}
      <section id="treatments" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="max-w-xl">
          <h2 className="font-serif text-3xl font-semibold text-[#0B2D36] sm:text-4xl">
            Treatments for every stage of your smile
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-500 sm:text-sm">
            From routine check-ups to complete smile makeovers, everything is planned with you and
            priced up front.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((svc, idx) => {
            const icons = [Sparkles, Stethoscope, ShieldCheck, Heart, CheckCircle2, Heart];
            const Icon = icons[idx % icons.length];
            const highlighted = idx === 1;
            return (
              <div
                key={svc._id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-6 transition hover:border-[#0D7377] ${
                  highlighted ? 'border-[#0D7377]' : 'border-slate-200/80'
                }`}
              >
                <div>
                  <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F4F4] text-[#0D7377]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-[#0B2D36]">{svc.name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    {svc.description}
                  </p>
                </div>
                <p className="mt-5 text-xs font-semibold text-[#0D7377]">
                  From {currency === 'USD' ? '$' : `${currency} `}
                  {(svc.defaultPrice ?? 0).toLocaleString()}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How Your Quote Works */}
      <section id="how-quotes-work" className="bg-[#F2F7F8] py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-serif text-3xl font-semibold text-[#0B2D36] sm:text-4xl">
            How your quote works
          </h2>
          <p className="mt-2 text-xs text-slate-500 sm:text-sm">
            No pressure and no surprises. Here is what happens after you send the form.
          </p>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              {
                num: '1',
                title: 'You tell us what you need',
                body: 'Describe the problem or the result you want. Add a photo or X-ray if you have one.',
              },
              {
                num: '2',
                title: 'A dentist reviews it',
                body: 'We send an itemised estimate within one working day and answer your questions.',
              },
              {
                num: '3',
                title: 'You choose what happens next',
                body: 'Book a consultation when you are ready. The estimate becomes your treatment plan.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0D7377] text-xs font-bold text-white">
                  {step.num}
                </span>
                <h3 className="mt-4 text-sm font-bold text-[#0B2D36]">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Meet Your Dentists */}
      <section id="dentists" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-serif text-3xl font-semibold text-[#0B2D36] sm:text-4xl">
          Meet your dentists
        </h2>
        <p className="mt-2 text-xs text-slate-500 sm:text-sm">
          A small team, so you see familiar faces at every visit.
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {dentists.map((doc, idx) => (
            <div
              key={doc._id}
              className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs"
            >
              <div
                className={`flex h-40 items-center justify-center bg-gradient-to-br ${
                  DENTIST_GRADIENTS[idx % DENTIST_GRADIENTS.length]
                }`}
              >
                <span className="font-serif text-4xl font-semibold tracking-wider text-white/95">
                  {getInitials(doc.fullName)}
                </span>
              </div>
              <div className="p-5">
                <h3 className="text-sm font-bold text-[#0B2D36]">{doc.fullName}</h3>
                <p className="mt-0.5 text-xs font-medium text-[#0D7377]">
                  {doc.specialty ?? 'Dental Surgeon'}
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                  {'bio' in doc && doc.bio
                    ? doc.bio
                    : 'Dedicated to calm, clear and comfortable dental care for every patient.'}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* What Patients Say */}
      <section id="reviews" className="bg-[#F2F7F8] py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-serif text-3xl font-semibold text-[#0B2D36] sm:text-4xl">
            What patients say
          </h2>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {testimonials.slice(0, 2).map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
              >
                <div className="flex gap-1 text-amber-400">
                  {Array.from({ length: item.rating || 5 }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-700 sm:text-sm">
                  {item.quote}
                </p>
                <p className="mt-4 text-[11px] font-medium text-slate-500">{item.authorName}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Visit the Clinic */}
      <section id="visit" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <h2 className="font-serif text-3xl font-semibold text-[#0B2D36] sm:text-4xl">
              Visit the clinic
            </h2>
            <p className="mt-2 text-xs text-slate-500 sm:text-sm">
              {clinic?.address ?? '42 Elm Street, Suite 3, Riverside.'} Free parking and step-free
              access.
            </p>

            <div className="mt-6 divide-y divide-slate-200 border-y border-slate-200 text-xs">
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-600">Saturday to Wednesday</span>
                <span className="font-semibold text-[#0B2D36]">9:00 am to 8:00 pm</span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-600">Thursday</span>
                <span className="font-semibold text-[#0B2D36]">9:00 am to 2:00 pm</span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-600">Friday</span>
                <span className="font-semibold text-[#0B2D36]">Emergencies only</span>
              </div>
            </div>

            <p className="mt-4 text-xs text-slate-600">
              <strong className="text-[#0B2D36]">
                {clinic?.phone ?? '+1 (555) 014-2290'}
              </strong>{' '}
              · {clinic?.email ?? 'hello@brightwelldental.example'}
            </p>
          </div>

          <div
            className="flex h-60 items-center justify-center rounded-2xl border border-slate-200/70"
            style={{
              backgroundColor: '#CEE4E7',
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.45) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          >
            <div className="rounded-xl bg-[#0B2D36] px-5 py-2.5 text-xs font-semibold text-white shadow-lg">
              {clinicName}
            </div>
          </div>
        </div>
      </section>

      {/* Common Questions */}
      <section className="bg-[#F2F7F8] py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-serif text-3xl font-semibold text-[#0B2D36] sm:text-4xl">
            Common questions
          </h2>

          <div className="mt-8 max-w-2xl divide-y divide-slate-200 border-b border-slate-200">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-xs font-semibold text-[#0B2D36] sm:text-sm"
                  >
                    <span>{faq.q}</span>
                    {isOpen ? (
                      <Minus className="h-4 w-4 shrink-0 text-[#0D7377]" />
                    ) : (
                      <Plus className="h-4 w-4 shrink-0 text-[#0D7377]" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{faq.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-5 rounded-3xl bg-[#0D7377] px-7 py-10 text-white sm:flex-row sm:items-center sm:px-12">
            <h2 className="font-serif text-2xl font-semibold sm:text-3xl">
              Ready for a healthier, brighter smile?
            </h2>
            <a
              href="#quote-card"
              className="shrink-0 rounded-full bg-white px-6 py-3 text-xs font-semibold text-[#0B2D36] shadow-sm transition hover:bg-teal-50"
            >
              Get your free quote
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
