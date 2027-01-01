# Shared UI components

Framework: Next.js 15 App Router + React 19 + TypeScript. Styling: Tailwind CSS 4 (`@theme` tokens in globals.css) plus a few hand-written utility classes (`card`, `btn`, `btn-primary`, `btn-outline`, `btn-gold`, `btn-sm`, `input`, `field-label`, `table`). No component library (no shadcn/MUI). Icons: lucide-react. Charts: recharts.

## `src/components/ui/primitives.tsx`
Card, Badge (status pill), StatCard (KPI tile with tone + icon + optional href), PageHeader, Empty, Progress, Field. Used on every portal page.

```tsx
import Link from 'next/link';
import type { ReactNode } from 'react';
import { TONE_CLASSES, toneFor, type Tone } from '@/lib/status';
import { titleCase } from '@/lib/format';

export function Card({
  title,
  icon,
  action,
  children,
  className = '',
  bodyClassName = 'p-5',
}: {
  title?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-[0.95rem] font-bold text-navy">
            {icon && <span className="text-gold-600">{icon}</span>}
            {title}
          </h2>
          {action}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function Badge({ status, tone, children }: { status?: string | null; tone?: Tone; children?: ReactNode }) {
  const t = tone ?? toneFor(status);
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONE_CLASSES[t]}`}
    >
      {children ?? titleCase(status)}
    </span>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = 'navy',
  bar,
  href,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: 'navy' | 'gold' | 'green' | 'orange' | 'red' | 'blue';
  bar?: number;
  href?: string;
}) {
  const accents = {
    navy: ['bg-navy/5 text-navy', 'bg-navy'],
    gold: ['bg-gold-100 text-gold-600', 'bg-gold'],
    green: ['bg-emerald-50 text-emerald-600', 'bg-emerald-500'],
    orange: ['bg-orange-50 text-orange-600', 'bg-orange-500'],
    red: ['bg-red-50 text-red-600', 'bg-red-500'],
    blue: ['bg-blue-50 text-blue-600', 'bg-blue-500'],
  }[tone];
  const body = (
    <div className="card h-full p-5 transition hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        {icon && <span className={`rounded-lg p-2 ${accents[0]}`}>{icon}</span>}
      </div>
      <p className="mt-3 font-display text-3xl font-bold text-navy">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
      {bar != null && (
        <div className="mt-3 h-1.5 rounded-full bg-slate-100">
          <div className={`h-1.5 rounded-full ${accents[1]}`} style={{ width: `${Math.min(100, Math.max(0, bar))}%` }} />
        </div>
      )}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-navy">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-ivory/60 px-6 py-10 text-center">
      <p className="font-semibold text-navy">{title}</p>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Progress({ value, color = 'bg-orange-500' }: { value: number; color?: string }) {
  return (
    <div className="h-2 w-full rounded-full bg-slate-100">
      <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}
```

## `src/components/ui/logo.tsx`
LogoMark (inline SVG: lowercase p whose stem drops into a plumb bob) and Logo (mark + PLUMBLINE wordmark; light variant for the navy sidebar).

```tsx
/** The Plumbline mark: a lowercase "p" whose stem drops into a plumb line and bob. */
export function LogoMark({
  className = 'h-9 w-auto',
  stem = '#142B3B',
  bob = '#C4A46C',
}: {
  className?: string;
  stem?: string;
  bob?: string;
}) {
  return (
    <svg viewBox="22 10 60 88" className={className} aria-hidden="true">
      <line x1="38" y1="18" x2="38" y2="54" stroke={stem} strokeWidth="8" strokeLinecap="round" />
      <circle cx="55" cy="34" r="17" fill="none" stroke={stem} strokeWidth="8" />
      <line x1="38" y1="54" x2="38" y2="66" stroke={stem} strokeWidth="2.6" />
      <rect x="32" y="65" width="12" height="4.5" rx="1.4" fill={bob} />
      <path d="M27 70.5 H49 V73 Q49 79 38 94 Q27 79 27 73 Z" fill={bob} />
    </svg>
  );
}

export function Logo({ light = false, className = '' }: { light?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className="h-8 w-auto" stem={light ? '#FFFFFF' : '#142B3B'} />
      <span
        className={`font-display text-xl font-bold tracking-[0.08em] ${light ? 'text-white' : 'text-navy'}`}
      >
        PLUMBLINE
      </span>
    </span>
  );
}
```

## `src/components/ui/submit-button.tsx`
Form submit button with pending state.

```tsx
'use client';

import { useFormStatus } from 'react-dom';
import type { ReactNode } from 'react';

export function SubmitButton({
  children,
  pendingText = 'Saving…',
  className = 'btn btn-primary',
  name,
  value,
  disabled = false,
}: {
  children: ReactNode;
  pendingText?: string;
  className?: string;
  name?: string;
  value?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || disabled} name={name} value={value}>
      {pending ? pendingText : children}
    </button>
  );
}
```

## `src/components/ui/profile-avatar.tsx`
Round avatar: photo, or generated initials avatar.

```tsx
'use client';

import { useEffect, useState } from 'react';

/** Strip professional prefixes (Engr., Barr., Arc.…) before taking initials. */
export function initialsOf(name: string | null | undefined) {
  return (name || '?')
    .split(/\s+/)
    .filter((w) => !/^(engr|bldr|barr|arc|qs)\.?$/i.test(w))
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export const avatarKey = (profileId: string) => `pl_avatar_${profileId}`;

/**
 * Shows a profile picture if one has been chosen (kept in localStorage per profile,
 * so it works without a backend), otherwise the person's initials. Updates live when
 * the picture changes anywhere via the `pl:avatar` event.
 */
export function ProfileAvatar({
  name,
  profileId,
  url = null,
  className = 'h-9 w-9 rounded-full',
  textClassName = 'text-xs',
}: {
  name: string | null;
  profileId: string;
  url?: string | null;
  className?: string;
  textClassName?: string;
}) {
  const [src, setSrc] = useState<string | null>(url);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(avatarKey(profileId));
      if (saved) setSrc(saved);
    } catch {
      /* storage unavailable */
    }
    function onChange(e: Event) {
      const detail = (e as CustomEvent).detail as { profileId: string; url: string | null };
      // A removed custom photo falls back to the profile's default picture.
      if (detail?.profileId === profileId) setSrc(detail.url ?? url);
    }
    window.addEventListener('pl:avatar', onChange);
    return () => window.removeEventListener('pl:avatar', onChange);
  }, [profileId, url]);

  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name ?? 'Profile picture'} className={`${className} object-cover`} />;
  }
  return (
    <span className={`${className} inline-flex items-center justify-center bg-navy font-bold text-gold ${textClassName}`}>
      {initialsOf(name)}
    </span>
  );
}
```

## `src/components/ui/flash.tsx`
Success / error banner read from the ?ok= / ?error= query string.

```tsx
'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';

/** Shows ?ok= / ?error= messages left by server actions, then tidies the URL. */
export function Flash() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const ok = params.get('ok');
  const error = params.get('error');
  const [visible, setVisible] = useState(Boolean(ok || error));

  useEffect(() => {
    setVisible(Boolean(ok || error));
    if (ok || error) {
      const t = setTimeout(() => router.replace(pathname, { scroll: false }), 6000);
      return () => clearTimeout(t);
    }
  }, [ok, error, pathname, router]);

  if (!visible || (!ok && !error)) return null;
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={`mb-5 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
        error ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      }`}
    >
      {error ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
      <p className="flex-1">{error ?? ok}</p>
      <button type="button" onClick={() => setVisible(false)} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
```

## `src/components/admin/action-list.tsx`
List of "needs action" items with urgency dot, used on admin overview and inbox.

```tsx
import Link from 'next/link';
import { Badge } from '@/components/ui/primitives';
import { timeAgo } from '@/lib/format';
import type { ActionItem } from '@/lib/admin/attention';

export function ActionList({ items }: { items: ActionItem[] }) {
  if (!items.length) return <p className="px-5 py-8 text-center text-sm text-muted">Nothing is waiting on you.</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((i) => (
        <li key={i.key}>
          <Link href={i.href} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-ivory sm:grid-cols-[8rem_1fr_auto]">
            <span className="col-span-2 sm:col-span-1"><Badge tone={i.urgent ? 'red' : 'blue'}>{i.group}</Badge></span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink">{i.title}</span>
              <span className="block truncate text-xs text-muted">{i.detail}</span>
            </span>
            <span className={`whitespace-nowrap text-xs ${i.urgent ? 'font-semibold text-red-600' : 'text-muted'}`}>{timeAgo(i.at)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
```

## `src/components/charts/charts.tsx`
Recharts wrappers: RevenueChart (invoiced vs paid bars), WeeklyBars (visits per weekday), etc.

```tsx
'use client';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';

const nairaShort = (v: number) =>
  v >= 1_000_000 ? `₦${(v / 1_000_000).toFixed(1)}m` : v >= 1_000 ? `₦${Math.round(v / 1_000)}k` : `₦${v}`;

const axis = { fontSize: 11, fill: '#6B7780' };

export function RevenueChart({ data }: { data: { month: string; invoiced: number; paid: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="var(--chart-grid, #EEEBE4)" vertical={false} />
        <XAxis dataKey="month" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={nairaShort} tick={axis} axisLine={false} tickLine={false} width={56} />
        <Tooltip
          formatter={(v: number, name: string) => [`₦${Number(v).toLocaleString('en-NG')}`, name === 'paid' ? 'Paid' : 'Invoiced']}
          contentStyle={{ borderRadius: 10, border: '1px solid #E6E2D9', fontSize: 12, color: '#1E2A33', background: '#fff' }}
        />
        <Legend formatter={(v: string) => (v === 'paid' ? 'Paid' : 'Invoiced')} iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
        <Line type="monotone" dataKey="invoiced" stroke="#7B5CD6" strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="paid" stroke="#2E9E6A" strokeWidth={2.5} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function WeeklyBars({ data }: { data: { day: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 16, right: 8, left: -24, bottom: 0 }}>
        <CartesianGrid stroke="var(--chart-grid, #EEEBE4)" vertical={false} />
        <XAxis dataKey="day" tick={axis} axisLine={false} tickLine={false} />
        <YAxis allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: 'var(--chart-hover, #F5F3EE)' }} contentStyle={{ borderRadius: 10, border: '1px solid #E6E2D9', fontSize: 12, color: '#1E2A33', background: '#fff' }} formatter={(v: number) => [v, 'Inspections']} />
        <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={28} label={{ position: 'top', fontSize: 11, fill: 'var(--chart-main, #142B3B)' }}>
          {data.map((d) => (
            <Cell key={d.day} fill={d.count === max && d.count > 0 ? '#C4A46C' : 'var(--chart-main, #142B3B)'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SourceBars({ data }: { data: { source: string; leads: number; won: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 38)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid stroke="var(--chart-grid, #EEEBE4)" horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="source" tick={axis} axisLine={false} tickLine={false} width={110} />
        <Tooltip cursor={{ fill: 'var(--chart-hover, #F5F3EE)' }} contentStyle={{ borderRadius: 10, border: '1px solid #E6E2D9', fontSize: 12, color: '#1E2A33', background: '#fff' }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="leads" name="Leads" fill="var(--chart-main, #142B3B)" radius={[0, 4, 4, 0]} maxBarSize={14} />
        <Bar dataKey="won" name="Won" fill="#C4A46C" radius={[0, 4, 4, 0]} maxBarSize={14} />
      </BarChart>
    </ResponsiveContainer>
  );
}
```
