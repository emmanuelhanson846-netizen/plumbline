import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BadgeCheck, CalendarDays } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate, fmtShortDate, naira } from '@/lib/format';
import { RATE_UNIT } from '@/lib/portal';
import { cancelRequest, requestProfessional } from './actions';

export const metadata = { title: 'Find professionals' };

interface Pro {
  partner_id: string; full_name: string; avatar_url?: string | null; partner_type: string; company: string | null; registration_body: string | null;
  verified_since: string | null; headline: string | null; bio: string | null; city: string | null; years_experience: number | null;
  rate_ngn: number; rate_unit: string; services: string[]; work_days: number[]; next_available: string; accepting_work: boolean;
}

const TYPES = [
  ['', 'All'],
  ['inspector', 'Inspectors'],
  ['engineer', 'Engineers'],
  ['lawyer', 'Lawyers'],
  ['architect', 'Architects'],
] as const;
const DEFAULT_SERVICES: Record<string, string[]> = {
  inspector: ['Stage inspection', 'Second-opinion visit'],
  engineer: ['Structural site review', 'Design check'],
  lawyer: ['Title search', 'Contract review', 'Dispute advice'],
  architect: ['New drawing set', 'Drawing revision', 'Planning approval support'],
};
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const STATUS: Record<string, [string, 'orange' | 'green' | 'gray']> = {
  requested: ['Waiting for Plumbline', 'orange'],
  confirmed: ['Confirmed', 'green'],
  declined: ['Declined', 'gray'],
  cancelled: ['Cancelled', 'gray'],
};

export default async function ProfessionalsPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { supabase, profile } = await requireUser();
  if (profile.role !== 'customer') redirect('/app');
  const { type = '' } = await searchParams;
  const valid = TYPES.some(([t]) => t === type) ? type : '';

  const [{ data: pros }, { data: projects }, { data: reqs }] = await Promise.all([
    supabase.rpc('list_professionals', { p_type: valid || null }),
    supabase.from('projects').select('id, code, title').eq('customer_id', profile.id).neq('status', 'cancelled').order('created_at', { ascending: false }),
    supabase.from('professional_requests').select('id, service, preferred_date, quoted_ngn, rate_unit, status, created_at, partner_name, partner_type, project:projects(code)').order('created_at', { ascending: false }).limit(30),
  ]);
  const list = (pros ?? []) as Pro[];
  const myProjects = (projects ?? []) as { id: string; code: string; title: string }[];
  const requests = (reqs ?? []) as unknown as { id: string; service: string; preferred_date: string | null; quoted_ngn: number | null; rate_unit: string | null; status: string; project: { code: string } | null; partner_name: string | null; partner_type: string | null }[];
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const returnTo = `/app/professionals${valid ? `?type=${valid}` : ''}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Find professionals"
        subtitle="Every professional here is verified by Plumbline: identity, registration and references. Send a request and our team confirms it, including checking that inspectors and engineers have no link to your contractor."
      />
      <nav className="flex flex-wrap gap-2" aria-label="Type of professional">
        {TYPES.map(([t, label]) => (
          <Link key={t} href={t ? `?type=${t}` : '?'} aria-current={valid === t ? 'page' : undefined}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${valid === t ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink hover:border-gold'}`}>
            {label}
          </Link>
        ))}
      </nav>

      {list.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {list.map((p) => {
            const services = p.services.length ? p.services : DEFAULT_SERVICES[p.partner_type] ?? ['Consultation'];
            const minDate = p.next_available > tomorrow ? p.next_available : tomorrow;
            return (
              <article key={p.partner_id} className="card flex flex-col gap-3 p-5">
                <div className="flex items-center gap-3">
                  {p.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.avatar_url} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-gold/40" />
                  ) : (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy font-bold text-gold">
                      {p.full_name.split(/\s+/).filter((w) => !/^(engr|bldr|barr|arc|insp)\.?$/i.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <b className="block truncate text-navy">{p.full_name}</b>
                    <span className="flex items-center gap-1 text-xs text-muted">
                      {p.partner_type[0].toUpperCase() + p.partner_type.slice(1)} · {p.registration_body} verified <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    </span>
                  </div>
                </div>
                <p className="text-sm">{p.headline ?? p.bio ?? ''}{p.years_experience ? ` ${p.years_experience} years.` : ''}</p>
                <p><b className="font-display text-xl text-navy">{naira(p.rate_ngn)}</b> <span className="text-sm text-muted">{RATE_UNIT[p.rate_unit] ?? p.rate_unit}</span></p>
                <div className="flex gap-1" aria-label="Usual working days">
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <span key={d} className={`flex-1 rounded-md py-1 text-center text-[11px] font-semibold ${p.work_days.includes(d) ? 'bg-emerald-50 text-emerald-800' : 'bg-ivory text-muted'}`}>{DAYS[d]}</span>
                  ))}
                </div>
                <p className={`flex items-center gap-1.5 text-sm ${p.accepting_work ? 'text-emerald-700' : 'text-red-700'}`}>
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  {p.accepting_work ? `Next available ${fmtShortDate(p.next_available)}` : 'Not taking new work right now'}
                </p>
                {p.accepting_work && myProjects.length > 0 ? (
                  <details className="mt-auto rounded-xl border border-line">
                    <summary className="btn btn-primary w-full cursor-pointer list-none [&::-webkit-details-marker]:hidden">Request</summary>
                    <form action={requestProfessional} className="space-y-3 p-3">
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <input type="hidden" name="partner_id" value={p.partner_id} />
                      <label className="block">
                        <span className="field-label">Project</span>
                        <select name="project_id" className="input" required>
                          {myProjects.map((pr) => <option key={pr.id} value={pr.id}>{pr.code} · {pr.title}</option>)}
                        </select>
                      </label>
                      <label className="block">
                        <span className="field-label">Service</span>
                        <select name="service" className="input">{services.map((s) => <option key={s}>{s}</option>)}</select>
                      </label>
                      <label className="block">
                        <span className="field-label">Preferred date</span>
                        <input type="date" name="preferred_date" className="input" min={minDate} defaultValue={minDate} />
                      </label>
                      <label className="block">
                        <span className="field-label">Message (optional)</span>
                        <textarea name="message" className="input" rows={2} maxLength={1000} placeholder="What do you need help with?" />
                      </label>
                      <p className="text-xs text-muted">Quoted at {naira(p.rate_ngn)} {RATE_UNIT[p.rate_unit] ?? ''}. Plumbline invoices the fee once confirmed; you pay online.</p>
                      <SubmitButton className="btn btn-primary w-full" pendingText="Sending…">Send request</SubmitButton>
                    </form>
                  </details>
                ) : (
                  <p className="mt-auto text-xs text-muted">{myProjects.length ? 'Check back soon.' : 'Book a free consultation to open a project first.'}</p>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <Card><Empty title="No professionals listed yet">Verified professionals appear here once they set their prices and availability.</Empty></Card>
      )}

      <Card title="Your requests" bodyClassName="p-0">
        {requests.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Professional</th><th>Project</th><th>Service</th><th>Preferred date</th><th className="text-right">Quoted</th><th>Status</th><th /></tr></thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td><b>{r.partner_name}</b><span className="block text-xs text-muted">{r.partner_type}</span></td>
                    <td className="font-mono text-xs">{r.project?.code}</td>
                    <td>{r.service}</td>
                    <td>{fmtDate(r.preferred_date)}</td>
                    <td className="text-right">{naira(r.quoted_ngn)}</td>
                    <td><Badge tone={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge></td>
                    <td>
                      {r.status === 'requested' && (
                        <form action={cancelRequest}>
                          <input type="hidden" name="request_id" value={r.id} />
                          <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Cancel</SubmitButton>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-4 text-sm text-muted">No requests yet.</p>
        )}
      </Card>
    </div>
  );
}
