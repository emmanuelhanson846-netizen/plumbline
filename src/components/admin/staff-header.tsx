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
