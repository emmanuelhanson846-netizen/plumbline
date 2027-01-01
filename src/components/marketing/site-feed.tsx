import type { ComponentType } from 'react';
import { AlertTriangle, Camera, Lock, Wallet } from 'lucide-react';
import { AnimatedList } from '@/components/ui/animated-list';
import { cn } from '@/lib/utils';

type Icon = ComponentType<{ className?: string }>;

// Sample activity for the home page's portal preview, oldest first (the list shows the newest on top).
const EVENTS: [Icon, string, string, string, string][] = [
  [Camera, 'bg-gold-100 text-gold-700', '14 photos received', 'Taken on site, 12 m from the pin', '10:42'],
  [AlertTriangle, 'bg-orange-50 text-orange-600', 'Defect logged', 'Backfill not compacted · graded major', '10:58'],
  [Lock, 'bg-blue-50 text-blue-600', 'Report released to you', 'Reviewed and locked · fingerprint 7c1e…a93f', '14:20'],
  [Wallet, 'bg-emerald-50 text-emerald-600', 'Payment request', 'Contractor asks for stage 3 · your decision', '14:31'],
];

/** The portal preview's "Live from site" feed: Magic UI Animated List adds one event at a time. */
export function SiteFeed({ className }: { className?: string }) {
  return (
    <AnimatedList delay={1500} className={cn('gap-2', className)}>
      {EVENTS.map(([Icon, tone, title, text, time]) => (
        <div key={title} className="flex w-full items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5 shadow-sm">
          <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', tone)}>
            <Icon className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-navy">{title}</span>
            <span className="block truncate text-xs text-muted">{text}</span>
          </span>
          <time className="shrink-0 text-[11px] font-medium text-muted">{time}</time>
        </div>
      ))}
    </AnimatedList>
  );
}
