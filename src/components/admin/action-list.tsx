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
