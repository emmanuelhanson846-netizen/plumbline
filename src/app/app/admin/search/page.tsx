import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { Card, Empty, PageHeader } from '@/components/ui/primitives';
import { naira, titleCase } from '@/lib/format';

export const metadata = { title: 'Search' };
type Hit = { id: string; title: string; sub: string; href: string };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase, profile } = await requireStaff();
  const q = ((await searchParams).q ?? '').trim().slice(0, 80);
  // % and _ are wildcards in the search, so a typed one is matched as itself.
  const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  const groups: [string, Hit[]][] = [];
  if (q.length >= 2) {
    const find = async (table: string, cols: string[], select: string) => {
      const res = await Promise.all(cols.map((c) => supabase.from(table).select(select).ilike(c, like).limit(10)));
      const seen = new Map<string, Record<string, unknown>>();
      for (const r of res) for (const row of (r.data ?? []) as unknown as Record<string, unknown>[]) seen.set(String(row.id), row);
      return [...seen.values()] as Record<string, string>[];
    };
    const clients = can(profile, 'clients') || can(profile, 'people');
    const [projects, people, invoices, leads, partners] = await Promise.all([
      find('projects', ['code', 'title', 'address', 'contractor_name'], 'id, code, title, status'),
      clients ? find('profiles', ['full_name', 'email', 'phone'], 'id, full_name, email') : [],
      can(profile, 'finance') ? find('invoices', ['number', 'description'], 'id, number, description, amount_ngn, project_id') : [],
      can(profile, 'clients') ? find('leads', ['full_name', 'email', 'phone'], 'id, full_name, status') : [],
      can(profile, 'professionals') ? find('partners', ['full_name', 'company', 'registration_number'], 'id, full_name, partner_type') : [],
    ]);
    groups.push(
      ['Projects', projects.map((p) => ({ id: p.id, title: `${p.code}: ${p.title}`, sub: titleCase(p.status), href: `/app/projects/${p.id}` }))],
      ['People', people.map((p) => ({ id: p.id, title: p.full_name, sub: p.email, href: `/app/admin/people/${p.id}` }))],
      ['Invoices', invoices.map((i) => ({ id: i.id, title: i.number, sub: `${i.description}, ${naira(Number(i.amount_ngn))}`, href: `/app/projects/${i.project_id}/invoices` }))],
      ['Leads', leads.map((l) => ({ id: l.id, title: l.full_name, sub: titleCase(l.status), href: '/app/admin/leads' }))],
      ['Professionals', partners.map((p) => ({ id: p.id, title: p.full_name, sub: titleCase(p.partner_type), href: '/app/admin/partners' }))],
    );
  }
  const found = groups.filter(([, h]) => h.length);
  return (
    <div className="space-y-6">
      <PageHeader title={q ? `Results for “${q}”` : 'Search'} subtitle="Search by project code, address, contractor, name, email, phone or invoice number." />
      {found.map(([name, hits]) => (
        <Card key={name} title={name} bodyClassName="p-0"><ul className="divide-y divide-line">{hits.map((h) => <li key={h.id}><Link href={h.href} className="block px-5 py-3 text-sm hover:bg-ivory"><b className="text-navy">{h.title}</b><span className="block text-xs text-muted">{h.sub}</span></Link></li>)}</ul></Card>
      ))}
      {!found.length && <Empty title={q.length < 2 ? 'Type at least two letters' : 'Nothing found'} />}
    </div>
  );
}
