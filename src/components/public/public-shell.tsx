'use client';

import { useQuery } from '@tanstack/react-query';
import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { publicPortalApi } from '@/lib/api/endpoints';

const NAV_ANCHORS = [
  { href: '/#treatments', label: 'Treatments' },
  { href: '/#how-quotes-work', label: 'How quotes work' },
  { href: '/#dentists', label: 'Our dentists' },
  { href: '/#reviews', label: 'Reviews' },
  { href: '/#visit', label: 'Visit us' },
];

function ToothLogo() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5 text-[#0D7377]"
      aria-hidden="true"
    >
      <path
        d="M7.5 3.5C5.2 3.5 3.5 5.4 3.5 7.9c0 2.3.9 4.2 1.6 6.7.5 1.8.8 4.4 1.8 5.4.7.7 1.7.4 2.2-.6.6-1.2 1.1-3.3 2.9-3.3s2.3 2.1 2.9 3.3c.5 1 1.5 1.3 2.2.6 1-1 1.3-3.6 1.8-5.4.7-2.5 1.6-4.4 1.6-6.7 0-2.5-1.7-4.4-4-4.4-1.5 0-2.6.7-3.5 1.4-.4.3-.8.4-1 .4s-.6-.1-1-.4c-.9-.7-2-1.4-3.5-1.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function PublicShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ['public-site'],
    queryFn: publicPortalApi.getSiteData,
    staleTime: 60 * 1000,
  });

  const clinicName = data?.clinic.clinicName ?? 'Brightwell Dental';
  const clinicPhone = data?.clinic.phone ?? '+1 (555) 014-2290';
  const clinicEmail = data?.clinic.email ?? 'hello@brightwelldental.example';
  const clinicAddress = data?.clinic.address ?? '42 Elm Street, Suite 3, Riverside';

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      {/* Top Announcement Bar */}
      <div className="bg-[#0B2D36] text-[11px] text-slate-200 sm:text-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <span>Open Saturday to Thursday, 9:00 am to 8:00 pm</span>
          <span className="font-medium text-white">Emergency line: {clinicPhone}</span>
        </div>
      </div>

      {/* Main Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-[#0B2D36]">
            <ToothLogo />
            <span className="text-base tracking-tight">{clinicName}</span>
          </Link>

          <nav className="hidden items-center gap-6 lg:flex">
            {NAV_ANCHORS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-xs font-medium text-slate-600 transition hover:text-[#0D7377]"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="hidden rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#0D7377] hover:text-[#0D7377] sm:inline-flex"
            >
              Login
            </Link>
            <Link
              href="/book"
              className="hidden rounded-full bg-[#0D7377] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0B6164] sm:inline-flex"
            >
              Book appointment
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <div className="border-t border-slate-100 bg-white px-4 py-4 lg:hidden">
            <div className="flex flex-col gap-1.5">
              {NAV_ANCHORS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {link.label}
                </Link>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-full border border-slate-300 px-4 py-2.5 text-center text-xs font-semibold text-slate-800"
                >
                  Login
                </Link>
                <Link
                  href="/book"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-full bg-[#0D7377] px-4 py-2.5 text-center text-xs font-semibold text-white"
                >
                  Book appointment
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Dark Teal Footer */}
      <footer className="bg-[#0B2D36] text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 font-bold text-white">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#127C85] text-[11px] font-bold text-white">
                {clinicName.slice(0, 2).toUpperCase()}
              </span>
              <span className="text-sm">{clinicName}</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Family and cosmetic dentistry with clear, upfront pricing.
            </p>
          </div>

          <div>
            <h4 className="mb-3 text-xs font-semibold text-white">Treatments</h4>
            <ul className="space-y-2 text-xs text-slate-300">
              <li>
                <Link href="/services" className="hover:text-white">
                  Whitening
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-white">
                  Implants
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-white">
                  Aligners
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-white">
                  Root canal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-xs font-semibold text-white">Clinic</h4>
            <ul className="space-y-2 text-xs text-slate-300">
              <li>
                <Link href="/#dentists" className="hover:text-white">
                  Our dentists
                </Link>
              </li>
              <li>
                <Link href="/#reviews" className="hover:text-white">
                  Reviews
                </Link>
              </li>
              <li>
                <Link href="/quote" className="hover:text-white">
                  Get a quote
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white">
                  Patient &amp; Staff Login
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-xs font-semibold text-white">Contact</h4>
            <ul className="space-y-2 text-xs text-slate-300">
              <li>{clinicPhone}</li>
              <li className="break-all">{clinicEmail}</li>
              <li>{clinicAddress}</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-[11px] text-slate-400 sm:px-6">
            <span>
              © {new Date().getFullYear()} {clinicName}.{' '}
              <Link href="/privacy" className="underline hover:text-white">
                Privacy notice
              </Link>{' '}
              · Terms · Your health information is stored securely and handled in line with data
              protection rules.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
