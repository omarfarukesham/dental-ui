'use client';

import { useQuery } from '@tanstack/react-query';
import { Menu, Moon, Phone, Sun, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { publicPortalApi } from '@/lib/api/endpoints';
import { useTheme } from '@/providers/theme-provider';

const PUBLIC_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/services', label: 'Services' },
  { href: '/team', label: 'Our Team' },
  { href: '/book', label: 'Book Appointment' },
  { href: '/quote', label: 'Get a Quote' },
  { href: '/contact', label: 'Contact' },
  { href: '/privacy', label: 'FAQ & Privacy' },
];

export function PublicShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ['public-site'],
    queryFn: publicPortalApi.getSiteData,
    staleTime: 60 * 1000,
  });

  const clinicName = data?.clinic.clinicName ?? 'BrightSmile Dental Clinic';

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 font-bold">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-sm text-white shadow-xs">
              BS
            </span>
            <span className="text-base tracking-tight sm:text-lg">{clinicName}</span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {PUBLIC_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/login"
              className="hidden rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Staff Login
            </Link>
            <Link
              href="/book"
              className="hidden rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-teal-700 sm:inline-flex"
            >
              Book Now
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="rounded-lg p-2 text-slate-600 lg:hidden dark:text-slate-300"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden dark:border-slate-800 dark:bg-slate-950">
            <div className="flex flex-col gap-1">
              {PUBLIC_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-center text-sm font-semibold dark:border-slate-700"
              >
                Staff Login
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-10 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:grid-cols-3 sm:px-6">
          <div>
            <p className="text-base font-bold text-slate-900 dark:text-slate-100">{clinicName}</p>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {data?.clinic.address ?? '120 Dental Way, Suite 200'}
            </p>
            {data?.clinic.phone && (
              <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-teal-600">
                <Phone className="h-3.5 w-3.5" />
                {data.clinic.phone}
              </p>
            )}
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Patient Portal
            </p>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <Link href="/book" className="hover:text-teal-600">
                  Book Appointment
                </Link>
              </li>
              <li>
                <Link href="/quote" className="hover:text-teal-600">
                  Request Price Quote
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-teal-600">
                  Our Services
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-teal-600">
                  FAQ &amp; Privacy Notice
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Clinic Team
            </p>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Are you clinic staff? Sign in to manage appointments, odontograms, and billing.
            </p>
            <Link
              href="/login"
              className="mt-3 inline-block text-sm font-semibold text-teal-600 hover:underline"
            >
              Go to Staff Dashboard →
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
