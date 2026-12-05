'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Calendar,
  CheckSquare,
  ClipboardList,
  Globe,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquare,
  Receipt,
  Scan,
  Settings,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { clinicApi, inboxApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { ModuleName, Role } from '@/types';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  module?: ModuleName;
  roles?: Role[];
  badgeKey?: 'inbox';
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Clinic',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      {
        href: '/calendar',
        label: 'Calendar',
        icon: Calendar,
        module: ModuleName.APPOINTMENTS,
      },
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
        href: '/tooth-charts',
        label: 'Tooth charts',
        icon: Scan,
        module: ModuleName.ODONTOGRAM,
      },
      {
        href: '/treatment-plans',
        label: 'Treatment plans',
        icon: CheckSquare,
        module: ModuleName.TREATMENT_PLANS,
      },
      {
        href: '/procedures',
        label: 'Procedures',
        icon: ClipboardList,
        module: ModuleName.PROCEDURES,
      },
    ],
  },
  {
    title: 'Front desk',
    items: [
      {
        href: '/inbox',
        label: 'Quote requests',
        icon: MessageSquare,
        module: ModuleName.APPOINTMENTS,
        badgeKey: 'inbox',
      },
      {
        href: '/billing',
        label: 'Invoices',
        icon: Receipt,
        module: ModuleName.BILLING,
      },
      {
        href: '/reminders',
        label: 'Reminders',
        icon: Bell,
        module: ModuleName.REMINDERS,
      },
    ],
  },
  {
    title: 'Admin',
    items: [
      {
        href: '/site-cms',
        label: 'Website CMS',
        icon: Globe,
        module: ModuleName.SITE_CMS,
      },
      {
        href: '/settings',
        label: 'Settings',
        icon: Settings,
        roles: [Role.ADMIN, Role.DENTIST, Role.RECEPTIONIST],
      },
    ],
  },
];

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .slice(0, 2)
    .join('');
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const { user, isLoading, logout, hasModuleAccess } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const isStaff = Boolean(user && user.role !== Role.USER);

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
    enabled: isStaff,
  });

  const { data: quotes = [] } = useQuery({
    queryKey: ['inbox', 'quotes'],
    queryFn: inboxApi.listQuotes,
    enabled: isStaff && hasModuleAccess(ModuleName.APPOINTMENTS, 'view'),
  });

  const { data: bookings = [] } = useQuery({
    queryKey: ['inbox', 'bookings'],
    queryFn: inboxApi.listBookings,
    enabled: isStaff && hasModuleAccess(ModuleName.APPOINTMENTS, 'view'),
  });

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7F8] text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  const inboxBadgeCount =
    quotes.filter((q) => q.status === 'new').length +
    bookings.filter((b) => b.status === 'pending').length;

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.roles && !item.roles.includes(user.role)) return false;
      if (item.module && !hasModuleAccess(item.module, 'view')) return false;
      return true;
    }),
  })).filter((group) => group.items.length > 0);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const clinicTitle = settings?.clinicName || 'Dental Clinic';

  return (
    <div className="flex h-screen overflow-hidden bg-[#F4F7F8] text-slate-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Fixed Dark Teal Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen shrink-0 flex-col bg-[#0B2D36] text-slate-200 transition-all duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-20' : 'w-60'}`}
      >
        {/* Brand / Collapse Toggle */}
        <div
          className={`flex h-16 shrink-0 items-center ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex items-center gap-2.5 text-left font-bold text-white focus:outline-none"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#127C85] text-xs font-bold text-white transition hover:bg-[#15919B]">
              DC
            </span>
            {!collapsed && (
              <span className="max-w-[155px] truncate text-sm font-semibold tracking-tight text-white">
                {clinicTitle}
              </span>
            )}
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1 text-slate-300 hover:bg-white/10 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Grouped Nav Links */}
        <nav className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4">
          {visibleGroups.map((group, groupIdx) => (
            <div key={group.title} className={groupIdx > 0 ? 'mt-4' : 'mt-1'}>
              {!collapsed && (
                <p className="px-3 pb-1.5 text-[11px] font-medium tracking-wide text-slate-400/90">
                  {group.title}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;
                  const badgeCount = item.badgeKey === 'inbox' ? inboxBadgeCount : 0;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`group relative flex items-center rounded-lg py-2 text-[13px] font-medium transition ${
                        collapsed ? 'justify-center px-2' : 'justify-between px-3'
                      } ${
                        active
                          ? 'bg-[#127C85] text-white shadow-sm'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </span>

                      {!collapsed && badgeCount > 0 && (
                        <span className="ml-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-slate-900">
                          {badgeCount}
                        </span>
                      )}

                      {collapsed && badgeCount > 0 && (
                        <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-amber-400" />
                      )}

                      {collapsed && (
                        <span className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                          {item.label}
                          {badgeCount > 0 ? ` (${badgeCount})` : ''}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User Footer */}
        <div className="shrink-0 p-3">
          {!collapsed ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#127C85] text-xs font-bold text-white">
                  {getInitials(user.fullName)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{user.fullName}</p>
                  <p className="truncate text-[11px] capitalize text-slate-300">{user.role}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="group relative flex w-full items-center justify-center rounded-lg py-2 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                Sign out ({user.fullName})
              </span>
            </button>
          )}
        </div>
      </aside>

      {/* Right Column: Mobile-only Topbar + Scrollable Middle Content */}
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-slate-900">{clinicTitle}</span>
          <span className="w-9" />
        </header>

        <main className="no-scrollbar flex-1 overflow-y-auto p-5 lg:p-7">{children}</main>
      </div>
    </div>
  );
}
