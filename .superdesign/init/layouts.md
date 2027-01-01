# Shared layouts

## `src/app/layout.tsx`
Root html shell: fonts (Inter, Manrope), no-flash dark-mode script.

```tsx
import type { Metadata } from 'next';
import { Inter, Manrope } from 'next/font/google';
import { MotionEffects } from '@/components/motion-effects';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope' });

export const metadata: Metadata = {
  title: { default: 'Plumbline — Build from anywhere. See it true.', template: '%s · Plumbline' },
  description:
    'Independent, verified construction inspections in Uyo, Akwa Ibom. Dated, locked photo reports at every stage of your build — wherever you are.',
  icons: { icon: '/icon.svg' },
};

// Runs before first paint: turns on reveal animations only when JavaScript works and the
// visitor hasn't asked for reduced motion, so content is never hidden without a way back.
const motionScript = `try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('motion')}catch(e){}`;

// Runs before first paint: applies the saved theme (or the system preference) so there is
// no light flash before the dark theme loads.
const themeScript = `try{var t=localStorage.getItem('plumbline-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: motionScript }} />
      </head>
      <body className="bg-ivory font-sans text-ink antialiased">
        {children}
        <MotionEffects />
      </body>
    </html>
  );
}
```

## `src/app/app/layout.tsx`
Portal shell for every signed-in page: fixed 256px navy sidebar on lg+, sticky 64px white header (search for staff, dev role switcher, Chat menu, theme toggle, bell, avatar + name + role), main max-w-7xl px-8 py-6.

```tsx
import { Suspense } from 'react';
import { Bell } from 'lucide-react';
import { redirect } from 'next/navigation';
import { requireUser, isStaffRole } from '@/lib/auth';
import { Sidebar } from '@/components/portal/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { ChatMenu } from '@/components/portal/chat-menu';
import { DevRoleSwitcher } from '@/components/dev-role-switcher';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { Flash } from '@/components/ui/flash';
import { usingMock } from '@/lib/dev-mock/enabled';
import { currentDevRole } from '@/lib/dev-mock/role';
import { titleCase } from '@/lib/format';
import { getMyApplication } from '@/lib/applications';
import { getContent } from '@/lib/content';
import { staffRoleOf } from '@/lib/permissions';
import { StaffBell, StaffSearch } from '@/components/admin/staff-header';

export const dynamic = 'force-dynamic';

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser();
  // Everyone except staff confirms their identity before using the portal.
  if (!isStaffRole(profile.role) && profile.identity_status !== 'verified') redirect('/verify-identity');
  // Someone who signed up as an inspector, lawyer or architect and isn't an inspector yet.
  const application = profile.role === 'customer' ? await getMyApplication() : null;
  const applicant = Boolean(application);
  const devRole = usingMock() ? await currentDevRole() : null;
  const name = profile.full_name ?? profile.email ?? 'Account';

  const staff = isStaffRole(profile.role);
  const contact = await getContent('site');

  return (
    <div className="min-h-screen">
      <Sidebar role={profile.role} staffRole={profile.staff_role} name={name} applicant={applicant} contact={{ phone: contact.phone, email: contact.email }} />
      <div className="lg:pl-64 print:!pl-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-end gap-4 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-8 print:hidden">
          {staff && <div className="hidden flex-1 sm:flex"><StaffSearch /></div>}
          {!staff && <span className="mr-auto hidden pl-0 text-sm font-semibold text-navy lg:block">
            {applicant ? 'Professional application' : profile.role === 'customer' ? 'Client portal' : 'Inspector app'}
          </span>}
          {devRole && <div className="hidden sm:block"><DevRoleSwitcher current={devRole} /></div>}
          <ChatMenu />
          <ThemeToggle />
          {staff ? (
            <Suspense fallback={<Bell className="m-2 h-5 w-5 text-muted" aria-hidden="true" />}><StaffBell /></Suspense>
          ) : (
            <Bell className="h-5 w-5 text-muted" aria-hidden="true" />
          )}
          <div className="flex items-center gap-3">
            <ProfileAvatar name={name} profileId={profile.id} url={profile.avatar_url} className="h-9 w-9 rounded-full" textClassName="text-xs" />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight text-navy">{name}</p>
              <p className="text-xs text-muted">{applicant && application ? `${titleCase(application.partner_type)} applicant` : staff ? titleCase(staffRoleOf(profile)) : titleCase(profile.role)}</p>
            </div>
          </div>
        </header>
        {devRole && <div className="fixed bottom-4 right-4 z-30 rounded-lg bg-white shadow-lg sm:hidden print:hidden"><DevRoleSwitcher current={devRole} /></div>}
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8">
          {staff && <div className="mb-5 flex sm:hidden print:hidden"><StaffSearch /></div>}
          <Suspense>
            <Flash />
          </Suspense>
          {children}
        </main>
      </div>
    </div>
  );
}
```

## `src/components/portal/sidebar.tsx`
Navy sidebar: Logo light at top, grouped nav (headings in white/40 uppercase), active item = bg-white/10 text-gold with 3px gold inset left bar; sign-out row at the bottom. Staff groups: (none), Quality, Professionals, Clients, Money and stock, Administration.

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  HandCoins,
  LayoutDashboard,
  FolderKanban,
  ClipboardCheck,
  Inbox,
  TrendingUp,
  Receipt,
  Package,
  Wrench,
  ShieldAlert,
  BadgeCheck,
  FileCheck2,
  ScanFace,
  Users,
  Briefcase,
  Tag,
  Wallet,
  UserPlus,
  Phone,
  Mail,
  LogOut,
  Menu,
  X,
  AlarmClock,
  AlertTriangle,
  BarChart3,
  BellRing,
  CalendarDays,
  Camera,
  Dices,
  Globe,
  HeartPulse,
  History,
  KeyRound,
  LifeBuoy,
  ListChecks,
  MapPin,
  MessagesSquare,
  Scale,
  Star,
} from 'lucide-react';
import { Logo } from '@/components/ui/logo';
import type { Role } from '@/lib/types';
import { can, type Permission } from '@/lib/permissions';

type Item = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; exact?: boolean; perm?: Permission };

const NAV: Record<'customer' | 'applicant' | 'inspector' | 'staff', { heading?: string; items: Item[] }[]> = {
  customer: [
    {
      items: [
        { href: '/app', label: 'Dashboard', icon: LayoutDashboard, exact: true },
        { href: '/app/projects', label: 'My projects', icon: FolderKanban },
        { href: '/app/professionals', label: 'Find professionals', icon: Users },
      ],
    },
  ],
  applicant: [
    {
      items: [
        { href: '/app/work', label: 'Dashboard', icon: LayoutDashboard, exact: true },
        { href: '/app/work/earnings', label: 'Earnings', icon: Wallet },
        { href: '/app/work/profile', label: 'My profile', icon: BadgeCheck },
        { href: '/app/work/listing', label: 'My listing', icon: Tag },
        { href: '/app/application', label: 'My application', icon: FileCheck2 },
      ],
    },
  ],
  inspector: [
    {
      items: [
        { href: '/app/visits', label: 'My visits', icon: ClipboardCheck },
        { href: '/app/work', label: 'My work', icon: Briefcase, exact: true },
        { href: '/app/work/earnings', label: 'Earnings', icon: Wallet },
        { href: '/app/work/profile', label: 'My profile', icon: BadgeCheck },
        { href: '/app/projects', label: 'Projects', icon: FolderKanban },
        { href: '/app/work/listing', label: 'My listing', icon: Tag },
      ],
    },
  ],
  staff: [
    {
      items: [
        { href: '/app/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
        { href: '/app/admin/inbox', label: 'Needs action', icon: BellRing },
        { href: '/app/admin/projects', label: 'Projects', icon: FolderKanban },
        { href: '/app/admin/schedule', label: 'Schedule', icon: CalendarDays, perm: 'schedule' },
        { href: '/app/admin/decisions', label: 'Approvals & drawings', icon: ClipboardCheck, perm: 'projects' },
        { href: '/app/admin/map', label: 'Site map', icon: MapPin },
      ],
    },
    {
      heading: 'Quality',
      items: [
        { href: '/app/admin/review', label: 'Review queue', icon: Inbox, perm: 'review' },
        { href: '/app/admin/evidence', label: 'Evidence flags', icon: Camera, perm: 'review' },
        { href: '/app/admin/defects', label: 'Defects', icon: AlertTriangle, perm: 'review' },
        { href: '/app/admin/safety', label: 'Safety', icon: ShieldAlert, perm: 'review' },
        { href: '/app/admin/spot-checks', label: 'Spot checks', icon: Dices, perm: 'review' },
        { href: '/app/admin/scorecards', label: 'Inspector scorecards', icon: Star, perm: 'review' },
      ],
    },
    {
      heading: 'Professionals',
      items: [
        { href: '/app/admin/partners', label: 'Professionals', icon: BadgeCheck, perm: 'professionals' },
        { href: '/app/admin/requests', label: 'Client requests', icon: UserPlus, perm: 'professionals' },
        { href: '/app/admin/identity', label: 'ID checks', icon: ScanFace, perm: 'professionals' },
        { href: '/app/admin/independence', label: 'Independence', icon: Scale, perm: 'professionals' },
      ],
    },
    {
      heading: 'Clients',
      items: [
        { href: '/app/admin/leads', label: 'Consultations & leads', icon: TrendingUp, perm: 'clients' },
        { href: '/app/admin/messages', label: 'Messages', icon: MessagesSquare, perm: 'clients' },
        { href: '/app/admin/complaints', label: 'Complaints', icon: LifeBuoy },
        { href: '/app/admin/reminders', label: 'Reminders', icon: AlarmClock, perm: 'clients' },
      ],
    },
    {
      heading: 'Money and stock',
      items: [
        { href: '/app/admin/invoices', label: 'Invoices & refunds', icon: Receipt, perm: 'finance' },
        { href: '/app/admin/payouts', label: 'Payouts', icon: Wallet, perm: 'finance' },
        { href: '/app/admin/summary', label: 'Monthly summary', icon: BarChart3, perm: 'finance' },
        { href: '/app/admin/wages', label: 'Site wages', icon: HandCoins, perm: 'projects' },
        { href: '/app/admin/inventory', label: 'Materials', icon: Package, perm: 'projects' },
        { href: '/app/admin/equipment', label: 'Equipment', icon: Wrench, perm: 'projects' },
      ],
    },
    {
      heading: 'Administration',
      items: [
        { href: '/app/admin/people', label: 'People & roles', icon: Users, perm: 'clients' },
        { href: '/app/admin/activity', label: 'Activity log', icon: History, perm: 'activity' },
        { href: '/app/admin/content', label: 'Website & prices', icon: Globe, perm: 'settings' },
        { href: '/app/admin/checklists', label: 'Stage checklists', icon: ListChecks, perm: 'settings' },
        { href: '/app/admin/templates', label: 'Message templates', icon: Mail, perm: 'settings' },
        { href: '/app/admin/system', label: 'System health', icon: HeartPulse, perm: 'settings' },
        { href: '/app/admin/security', label: 'Two-step sign-in', icon: KeyRound },
      ],
    },
  ],
};

export function Sidebar({ role, staffRole, name, contact, applicant = false }: {
  role: Role; staffRole?: string | null; name: string; contact: { phone: string; email: string }; applicant?: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Hiding a link is only tidiness: each page and action checks the permission itself.
  const groups = role === 'ops' || role === 'admin'
    ? NAV.staff.map((g) => ({ ...g, items: g.items.filter((i) => !i.perm || can({ role, staff_role: staffRole }, i.perm)) })).filter((g) => g.items.length)
    : role === 'customer' && applicant ? NAV.applicant : NAV[role];

  const isActive = (item: Item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + '/');

  const nav = (
    <nav className="flex h-full flex-col">
      <div className="px-5 py-5">
        <Link href="/app" onClick={() => setOpen(false)}>
          <Logo light />
        </Link>
      </div>
      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-2 [scrollbar-color:rgb(255_255_255/0.2)_transparent] [scrollbar-width:thin]">
        {groups.map((g, i) => (
          <div key={i}>
            {g.heading && <p className="mb-2 px-3 text-[0.7rem] font-semibold uppercase tracking-wider text-white/40">{g.heading}</p>}
            <ul className="space-y-1">
              {g.items.map((item) => {
                const active = isActive(item);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                        active
                          ? 'bg-white/10 text-gold shadow-[inset_3px_0_0_var(--color-gold)]'
                          : 'text-white/75 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="space-y-3 p-4">
        {/* Staff are the team this card points to, so only everyone else sees it. */}
        {role !== 'ops' && role !== 'admin' && <div className="rounded-xl bg-white/5 p-4 text-xs text-white/70 ring-1 ring-white/10">
          <p className="font-semibold text-white">Need help?</p>
          <p className="mt-1">Call or message the Plumbline team.</p>
          <a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="mt-3 flex items-center gap-2 hover:text-gold">
            <Phone className="h-3.5 w-3.5" /> {contact.phone}
          </a>
          <a href={`mailto:${contact.email}`} className="mt-1.5 flex items-center gap-2 hover:text-gold">
            <Mail className="h-3.5 w-3.5" /> {contact.email}
          </a>
        </div>}
        <form action="/auth/signout" method="post">
          <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/60 hover:bg-white/5 hover:text-white">
            <LogOut className="h-4 w-4" /> Sign out <span className="ml-auto truncate text-xs text-white/40">{name}</span>
          </button>
        </form>
      </div>
    </nav>
  );

  return (
    <>
      <button
        type="button"
        className="fixed left-4 top-3.5 z-40 rounded-lg bg-navy p-2 text-white lg:hidden print:hidden"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-navy lg:block print:!hidden">{nav}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-navy">
            <button
              type="button"
              className="absolute right-3 top-4 rounded p-1 text-white/70"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            {nav}
          </aside>
        </div>
      )}
    </>
  );
}
```

## `src/components/admin/staff-header.tsx`
StaffSearch (header search field) and StaffBell (notifications) for staff.

```tsx
import { cookies } from 'next/headers';
import { Search } from 'lucide-react';
import { needsAction } from '@/lib/admin/attention';
import { timeAgo } from '@/lib/format';
import { NotificationsBell } from './notifications-bell';

export function StaffSearch() {
  return (
    <form action="/app/admin/search" role="search" className="relative min-w-0 flex-1 sm:mr-auto sm:ml-12 sm:max-w-sm lg:ml-0">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input name="q" type="search" minLength={2} aria-label="Search projects, clients and invoices" placeholder="Project code, client or invoice" className="input py-2 pl-9 text-sm" />
    </form>
  );
}

export async function StaffBell() {
  const [items, jar] = await Promise.all([needsAction(), cookies()]);
  const seen = jar.get('pl_seen_at')?.value ?? '';
  const newest = [...items].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <NotificationsBell
      total={items.length}
      fresh={items.filter((i) => i.at > seen).length}
      items={newest.slice(0, 12).map((i) => ({ key: i.key, title: i.title, detail: i.detail, href: i.href, when: timeAgo(i.at), isNew: i.at > seen, urgent: i.urgent }))}
    />
  );
}
```

## `src/components/admin/notifications-bell.tsx`
Bell with count + dropdown.

```tsx
'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Bell } from 'lucide-react';
import { markNotificationsSeen } from '@/app/app/admin/manage-actions';

export interface BellItem { key: string; title: string; detail: string; href: string; when: string; isNew: boolean; urgent: boolean }

export function NotificationsBell({ items, total, fresh }: { items: BellItem[]; total: number; fresh: number }) {
  const [open, setOpen] = useState(false);
  const [unseen, setUnseen] = useState(fresh);
  const [, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setUnseen(fresh), [fresh]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button" aria-expanded={open} aria-label={unseen ? `Notifications, ${unseen} new` : 'Notifications'}
        onClick={() => { setOpen((o) => !o); if (unseen) { setUnseen(0); start(() => markNotificationsSeen()); } }}
        className="relative rounded-lg p-2 text-muted hover:bg-ivory hover:text-navy"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unseen > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-[1.15rem] rounded-full bg-red-600 px-1 text-center text-[0.68rem] font-bold leading-[1.15rem] text-white">{unseen > 99 ? '99+' : unseen}</span>}
      </button>
      {open && (
        <div className="card absolute right-0 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] overflow-hidden shadow-lg">
          <p className="border-b border-line px-4 py-3 text-sm font-bold text-navy">Waiting on you: {total}</p>
          <ul className="max-h-96 divide-y divide-line overflow-y-auto">
            {items.map((i) => (
              <li key={i.key}>
                <Link href={i.href} onClick={() => setOpen(false)} className="block px-4 py-3 hover:bg-ivory">
                  <span className="flex items-start gap-2 text-sm font-medium text-ink">
                    {i.isNew && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gold"><span className="sr-only">New: </span></span>}
                    <span>{i.title}</span>
                  </span>
                  <span className={`mt-0.5 block text-xs ${i.urgent ? 'text-red-600' : 'text-muted'}`}>{i.detail} · {i.when}</span>
                </Link>
              </li>
            ))}
            {!items.length && <li className="px-4 py-6 text-center text-sm text-muted">Nothing is waiting.</li>}
          </ul>
          <Link href="/app/admin/inbox" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-3 text-center text-sm font-semibold text-gold-600">See everything</Link>
        </div>
      )}
    </div>
  );
}
```

## `src/components/portal/chat-menu.tsx`
Header "Chat" button with Voice call / Video call dropdown.

```tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Phone, Video, ChevronDown } from 'lucide-react';
import { CallOverlay } from '@/components/portal/call-overlay';

/**
 * A labelled "Chat" button for the portal header, shown in every section.
 * Pressing it opens a dropdown with voice- and video-call options.
 */
export function ChatMenu({ peerName = 'Plumbline team' }: { peerName?: string }) {
  const [open, setOpen] = useState(false);
  const [call, setCall] = useState<'voice' | 'video' | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function start(mode: 'voice' | 'video') {
    setOpen(false);
    setCall(mode);
  }

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-semibold text-navy transition hover:border-gold hover:text-gold-700"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        Chat
        <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-48 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => start('voice')}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-navy transition hover:bg-ivory"
          >
            <Phone className="h-4 w-4 text-gold-600" aria-hidden="true" /> Voice call
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => start('video')}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-navy transition hover:bg-ivory"
          >
            <Video className="h-4 w-4 text-gold-600" aria-hidden="true" /> Video call
          </button>
        </div>
      )}

      {call && <CallOverlay mode={call} peerName={peerName} onEnd={() => setCall(null)} />}
    </div>
  );
}
```

## `src/components/theme-toggle.tsx`
Light / dark toggle button.

```tsx
'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

/**
 * Light/dark theme toggle. The theme is applied before first paint by the inline
 * script in app/layout.tsx; this button flips the `dark` class on <html> and
 * remembers the choice in localStorage ('plumbline-theme'). With no saved choice
 * the app follows the operating-system preference.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('plumbline-theme', next ? 'dark' : 'light');
    } catch {
      /* private mode / storage disabled — the toggle still works for this visit */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={dark}
      title={dark ? 'Light mode' : 'Dark mode'}
      className={
        className ??
        'inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-ivory hover:text-navy'
      }
    >
      {/* Before mount, render the moon on both server and client to avoid a hydration mismatch. */}
      {mounted && dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}
```

## `src/components/dev-role-switcher.tsx`
Demo-only "View as" role select.

```tsx
'use client';

import { useId } from 'react';
import { FlaskConical } from 'lucide-react';
import { setDevRole } from '@/app/dev-role-action';

const ROLES: [string, string][] = [
  ['customer', 'Client'],
  ['engineer', 'Engineer'],
  ['architect', 'Architect'],
  ['lawyer', 'Lawyer'],
  ['inspector', 'Inspector'],
  ['ops', 'Operations'],
  ['reviewer', 'Reviewer'],
  ['finance', 'Finance'],
  ['admin', 'Admin'],
];

/**
 * DEV ONLY: switch which role/persona you are signed in as while running on the
 * no-backend mock. Rendered only when the mock is active.
 */
export function DevRoleSwitcher({ current }: { current: string }) {
  const id = useId();
  return (
    <form action={setDevRole} className="flex items-center gap-1.5 rounded-lg border border-dashed border-gold/60 bg-gold-100/40 px-2 py-1">
      <FlaskConical className="h-3.5 w-3.5 text-gold-700" aria-hidden="true" />
      <label className="sr-only" htmlFor={id}>View as role (dev)</label>
      <select
        id={id}
        name="role"
        defaultValue={current}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="bg-transparent text-xs font-semibold text-navy focus:outline-none"
        title="Dev: view the app as this role"
      >
        {ROLES.map(([v, label]) => (
          <option key={v} value={v}>
            View as: {label}
          </option>
        ))}
      </select>
    </form>
  );
}
```

## `src/app/(marketing)/layout.tsx`
Public site shell: SiteHeader + SiteFooter.

```tsx
import { getSession } from '@/lib/auth';
import { SiteHeader } from '@/components/marketing/site-header';
import { SiteFooter } from '@/components/marketing/site-footer';

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getSession();
  return (
    <>
      <SiteHeader signedIn={Boolean(user)} />
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
```

## `src/components/marketing/site-header.tsx`
Public top nav.

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/ui/logo';
import { ThemeToggle } from '@/components/theme-toggle';

const LINKS = [
  ['/', 'Home'],
  ['/how-it-works', 'How it works'],
  ['/services', 'Services'],
  ['/diaspora', 'Living abroad?'],
  ['/about', 'About'],
  ['/faq', 'FAQ'],
  ['/contact', 'Contact'],
] as const;

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const cta = signedIn ? (
    <Link href="/app" className="btn btn-gold">My dashboard</Link>
  ) : (
    <Link href="/signup" className="btn btn-gold">Get started</Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-[70px] max-w-6xl items-center gap-4 px-4 sm:px-8">
        <Link href="/" aria-label="Plumbline home">
          <Logo />
        </Link>
        <nav className="ml-auto hidden items-center gap-1 lg:flex" aria-label="Main">
          {LINKS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className={`rounded-lg px-3 py-2 text-[0.92rem] font-semibold transition hover:bg-ivory ${
                pathname === href ? 'text-gold-600' : 'text-ink'
              }`}
            >
              {label}
            </Link>
          ))}
          {!signedIn && (
            <Link href="/login" className={`rounded-lg px-3 py-2 text-[0.92rem] font-semibold hover:bg-ivory ${pathname === '/login' ? 'text-gold-600' : 'text-ink'}`}>
              Sign in
            </Link>
          )}
          <ThemeToggle className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-ivory hover:text-navy" />
          <span className="ml-2">{cta}</span>
        </nav>
        {/* Phones: Get started stays visible next to the menu button */}
        <div className="ml-auto flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          {cta}
          <button
            type="button"
            className="btn btn-outline h-11 w-11 p-0"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-line bg-white px-4 pb-5 pt-2 lg:hidden" aria-label="Main">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className={`block rounded-lg px-3 py-3 font-semibold ${pathname === href ? 'text-gold-600' : 'text-ink'}`}>
              {label}
            </Link>
          ))}
          {!signedIn && (
            <Link href="/login" className="block rounded-lg px-3 py-3 font-semibold text-ink">Sign in</Link>
          )}
        </nav>
      )}
    </header>
  );
}
```

## `src/components/marketing/site-footer.tsx`
Public footer.

```tsx
import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { site as brand } from '@/lib/site';
import { getContent } from '@/lib/content';

export async function SiteFooter() {
  const site = await getContent('site');
  const col = 'block py-1 text-[0.92rem] text-white/70 hover:text-gold';
  return (
    <footer className="bg-navy-950 pb-8 pt-14 text-white/70">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div data-reveal>
            <Logo light />
            <p className="mt-3 text-[0.92rem]">Independent construction inspections for property owners building in {site.city}.</p>
          </div>
          <div data-reveal>
            <h4 className="mb-3 font-display text-sm font-bold text-white">Company</h4>
            <Link className={col} href="/how-it-works">How it works</Link>
            <Link className={col} href="/services">Services</Link>
            <Link className={col} href="/diaspora">Living abroad?</Link>
            <Link className={col} href="/about">About</Link>
          </div>
          <div data-reveal>
            <h4 className="mb-3 font-display text-sm font-bold text-white">Help</h4>
            <Link className={col} href="/faq">FAQ</Link>
            <Link className={col} href="/contact">Contact</Link>
            <Link className={col} href="/privacy">Privacy notice</Link>
            <Link className={col} href="/login">Sign in</Link>
            <Link className={col} href="/signup">Get started</Link>
          </div>
          <div data-reveal>
            <h4 className="mb-3 font-display text-sm font-bold text-white">Get in touch</h4>
            <p className="text-[0.92rem] leading-7">
              {site.phone}
              <br />
              {site.email}
              <br />
              {site.city}
            </p>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-white/10 pt-5 text-[0.82rem]">
          <span>© {new Date().getFullYear()} Plumbline. {brand.tagline}</span>
          <span>
            <Link href="/privacy" className="hover:text-gold">Privacy</Link>
            <span className="mx-2 text-white/30">·</span>
            <Link href="/faq" className="hover:text-gold">FAQ</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
```
