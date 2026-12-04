'use client';

import {
  Bell,
  Calendar,
  ClipboardList,
  Globe,
  Inbox,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Receipt,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';
import { ModuleName, Role } from '@/types';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  module?: ModuleName;
  roles?: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  {
    href: '/queue',
    label: 'Queue',
    icon: ListChecks,
    module: ModuleName.APPOINTMENTS,
    roles: [Role.ADMIN, Role.DENTIST, Role.RECEPTIONIST],
  },
  {
    href: '/patients',
    label: 'Patients',
    icon: Users,
    module: ModuleName.PATIENTS,
  },
  {
    href: '/calendar',
    label: 'Calendar',
    icon: Calendar,
    module: ModuleName.APPOINTMENTS,
  },
  {
    href: '/procedures',
    label: 'Procedures',
    icon: ClipboardList,
    module: ModuleName.PROCEDURES,
  },
  {
    href: '/billing',
    label: 'Billing',
    icon: Receipt,
    module: ModuleName.BILLING,
  },
  {
    href: '/reminders',
    label: 'Reminders',
    icon: Bell,
    module: ModuleName.REMINDERS,
  },
  {
    href: '/inbox',
    label: 'Public Inbox',
    icon: Inbox,
    module: ModuleName.APPOINTMENTS,
  },
  {
    href: '/site-cms',
    label: 'Website CMS',
    icon: Globe,
    module: ModuleName.SITE_CMS,
  },
  {
    href: '/settings',
    label: 'Clinic & Admin',
    icon: Settings,
    roles: [Role.ADMIN, Role.DENTIST, Role.RECEPTIONIST],
  },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const { user, isLoading, logout, hasModuleAccess } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.roles && !item.roles.includes(user.role)) return false;
    if (item.module && !hasModuleAccess(item.module, 'view')) return false;
    return true;
  });

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Fixed Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:static lg:translate-x-0 dark:border-slate-800 dark:bg-slate-900 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-20' : 'w-64'}`}
      >
        {/* Brand / Collapse Toggle */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-slate-200 dark:border-slate-800 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex items-center gap-2.5 font-bold text-teal-600 focus:outline-none"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-sm text-white transition hover:bg-teal-700">
              DC
            </span>
            {!collapsed && (
              <span className="whitespace-nowrap text-slate-900 dark:text-slate-100">
                Dental Clinic
              </span>
            )}
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1 text-slate-500 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1 p-3">
          {visibleItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`group relative flex items-center rounded-lg py-2.5 text-sm font-medium transition ${
                  collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                } ${
                  active
                    ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}

                {collapsed && (
                  <span className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 dark:bg-slate-800">
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="shrink-0 border-t border-slate-200 p-4 dark:border-slate-800">
          {!collapsed && (
            <div className="mb-3">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {user.fullName}
              </p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
              <div className="mt-1.5">
                <Badge tone="teal">{user.role}</Badge>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className={`group relative flex w-full items-center rounded-lg py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 ${
              collapsed ? 'justify-center px-2' : 'gap-2 px-3'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
            {collapsed && (
              <span className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 dark:bg-slate-800">
                Sign out ({user.fullName})
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Right Column: Fixed Topbar + Scrollable Middle Content (Hidden Scrollbar) */}
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-8 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden text-sm text-slate-500 lg:block">
            Single-Clinic Dental Management
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="no-scrollbar flex-1 overflow-y-auto p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
