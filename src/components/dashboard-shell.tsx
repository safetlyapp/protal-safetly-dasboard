'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ExternalLink,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Receipt,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Ticket,
  Users,
  Video,
  X,
} from 'lucide-react';
import { AUTH_STATE_CHANGED_EVENT } from '@/components/header';
import { useMonitoring } from '@/components/monitoring-provider';
import { cn } from '@/lib/utils';

type StoredAccount = {
  identifier?: string;
  name?: string;
  role?: 'kid' | 'parent';
};

function readStoredAccount(): StoredAccount | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem('Seftly-account');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredAccount;
  } catch {
    return null;
  }
}

function getPageMeta(pathname: string | null) {
  if (
    pathname?.startsWith('/dashboard/device-health') ||
    pathname?.startsWith('/dashboard/monitoring')
  ) {
    return {
      title: 'Device Health & Network',
      subtitle:
        'Battery, Wi-Fi/carrier network, IP addresses, foreground app & hardware status',
    };
  }
  if (pathname?.startsWith('/dashboard/location')) {
    return {
      title: 'Live Location',
      subtitle:
        'Real-time GPS coordinates, accuracy, speed & instant location ping',
    };
  }
  if (pathname?.startsWith('/dashboard/protection-rules')) {
    return {
      title: 'Protection Rules',
      subtitle:
        'Remote device lock, camera restriction, GPS sync interval & quick actions',
    };
  }
  if (pathname?.startsWith('/dashboard/live-camera')) {
    return {
      title: 'Live Camera & Audio',
      subtitle:
        'Direct peer-to-peer WebRTC front/back camera and audio viewer',
    };
  }
  if (pathname?.startsWith('/dashboard/billing-history')) {
    return {
      title: 'Billing History',
      subtitle:
        'Review your subscription orders, verification status, and receipts',
    };
  }
  return {
    title: 'Account Overview',
    subtitle:
      'Manage family protection, linked child accounts, and security settings',
  };
}

/**
 * Shared authenticated dashboard shell providing a persistent desktop sidebar
 * with per-child switching, mobile drawer, top bar, and account controls.
 */
export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [account, setAccount] = useState<StoredAccount | null>(null);
  const { childSlots, selectedSlot, setSelectedChildId } = useMonitoring();

  useEffect(() => {
    const sync = () => setAccount(readStoredAccount());
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener(AUTH_STATE_CHANGED_EVENT, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(AUTH_STATE_CHANGED_EVENT, sync);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  function handleSignOut() {
    window.localStorage.removeItem('Seftly-account');
    window.localStorage.removeItem('Seftly-token');
    window.localStorage.removeItem('Seftly-refresh-token');
    window.sessionStorage.removeItem('Seftly-selected-child');
    setAccount(null);
    window.dispatchEvent(new Event(AUTH_STATE_CHANGED_EVENT));
    router.replace('/login');
  }

  const isParent = account?.role !== 'kid';
  const pageMeta = getPageMeta(pathname);
  const displayName = account?.name || account?.identifier || 'Parent Account';
  const initials =
    displayName
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'SF';

  const isDeviceRoute =
    pathname?.startsWith('/dashboard/device-health') ||
    pathname?.startsWith('/dashboard/location') ||
    pathname?.startsWith('/dashboard/protection-rules') ||
    pathname?.startsWith('/dashboard/live-camera') ||
    pathname?.startsWith('/dashboard/monitoring');

  const navItems = [
    {
      label: 'Overview',
      href: '/dashboard',
      icon: LayoutDashboard,
      active: pathname === '/dashboard',
      show: true,
    },
    {
      label: 'Device Health',
      href: '/dashboard/device-health',
      icon: Smartphone,
      active:
        (pathname?.startsWith('/dashboard/device-health') ||
          pathname?.startsWith('/dashboard/monitoring')) ??
        false,
      show: isParent,
    },
    {
      label: 'Live Location',
      href: '/dashboard/location',
      icon: MapPin,
      active: pathname?.startsWith('/dashboard/location') ?? false,
      show: isParent,
    },
    {
      label: 'Protection Rules',
      href: '/dashboard/protection-rules',
      icon: Shield,
      active: pathname?.startsWith('/dashboard/protection-rules') ?? false,
      show: isParent,
    },
    {
      label: 'Live Camera & Audio',
      href: '/dashboard/live-camera',
      icon: Video,
      active: pathname?.startsWith('/dashboard/live-camera') ?? false,
      badge: 'Live',
      show: isParent,
    },
    {
      label: 'Billing History',
      href: '/dashboard/billing-history',
      icon: Receipt,
      active: pathname?.startsWith('/dashboard/billing-history') ?? false,
      show: true,
    },
  ].filter((item) => item.show);

  const secondaryItems = [
    { label: 'Upgrade & Plans', href: '/pricing', icon: Sparkles },
    { label: 'Redeem Code', href: '/checkout', icon: Ticket },
    { label: 'Public Website', href: '/', icon: ExternalLink },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#f16521] to-[#d95012] text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <span className="block text-base font-bold tracking-tight text-slate-900">
              Seftly
            </span>
            <span className="block text-[11px] font-medium text-slate-500">
              Family Safety Console
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation & Active Child Selector */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {isParent && childSlots.length > 0 ? (
          <div className="mb-5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5">
            <div className="flex items-center justify-between px-1.5 pb-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Users className="h-3.5 w-3.5 text-[#f16521]" />
                Select Child
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                {childSlots.length}
              </span>
            </div>
            <div className="max-h-40 space-y-1 overflow-y-auto">
              {childSlots.map((slot) => {
                const isSelected = slot.child.id === selectedSlot?.child.id;
                const isOnline = slot.device?.isOnline ?? false;
                const isPaired = slot.device !== null;
                const battery =
                  slot.device?.telemetry?.batteryLevel ??
                  slot.device?.batteryLevel;

                return (
                  <button
                    key={slot.child.id}
                    type="button"
                    onClick={() => setSelectedChildId(slot.child.id)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition',
                      isSelected
                        ? 'bg-white font-semibold text-slate-900 shadow-xs ring-1 ring-[#f16521]/40'
                        : 'text-slate-600 hover:bg-white/80 hover:text-slate-900',
                    )}
                  >
                    <span
                      className={cn(
                        'h-2 w-2 shrink-0 rounded-full',
                        isOnline
                          ? 'bg-emerald-500'
                          : isPaired
                            ? 'bg-slate-400'
                            : 'bg-amber-400',
                      )}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {slot.child.username}
                    </span>
                    <span className="shrink-0 text-[10px] font-medium text-slate-400">
                      {isOnline
                        ? typeof battery === 'number'
                          ? `${battery}%`
                          : 'Online'
                        : isPaired
                          ? 'Offline'
                          : 'Unpaired'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {selectedSlot && isParent
            ? `Child Controls · ${selectedSlot.child.username}`
            : 'Workspace'}
        </p>
        <nav className="mt-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                  item.active
                    ? 'bg-orange-50 text-[#f16521] ring-1 ring-orange-200/80'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-colors',
                    item.active
                      ? 'text-[#f16521]'
                      : 'text-slate-400 group-hover:text-slate-600',
                  )}
                />
                <span className="flex-1 truncate">{item.label}</span>
                {item.badge ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <p className="mt-6 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Plans &amp; Portal
        </p>
        <nav className="mt-2 space-y-1">
          {secondaryItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                <Icon className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-slate-600" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Account footer */}
      <div className="border-t border-slate-100 p-3">
        {account ? (
          <div className="rounded-xl bg-slate-50/90 p-3 ring-1 ring-slate-200/70">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f16521] to-[#7e3f98] text-xs font-bold text-white shadow-xs">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {displayName}
                </p>
                <p className="text-xs capitalize text-slate-500">
                  {account.role === 'kid' ? 'Child account' : 'Parent account'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary/90"
          >
            <LogIn className="h-4 w-4" />
            Sign in
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50/80 text-slate-900">
      {/* Desktop persistent sidebar */}
      <aside className="sticky top-0 hidden h-screen w-68 shrink-0 border-r border-slate-200/80 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
                {pageMeta.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {isParent && isDeviceRoute && selectedSlot ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
                <span
                  className={cn(
                    'h-2 w-2 rounded-full',
                    selectedSlot.device?.isOnline
                      ? 'bg-emerald-500'
                      : selectedSlot.device
                        ? 'bg-slate-400'
                        : 'bg-amber-400',
                  )}
                />
                <span>{selectedSlot.child.username}</span>
              </span>
            ) : null}
            {isParent && pathname === '/dashboard' ? (
              <Link
                href="/dashboard/device-health"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#f16521] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d95012] sm:text-sm"
              >
                <Smartphone className="h-4 w-4" />
                <span>Device Health</span>
              </Link>
            ) : null}
            {isDeviceRoute ? (
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:inline-flex">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Encrypted channel
              </span>
            ) : null}
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8">{children}</div>
      </div>
    </div>
  );
}
