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
