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
