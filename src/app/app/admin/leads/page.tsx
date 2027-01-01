import { Mail, Phone, MessageCircle } from 'lucide-react';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { SourceBars } from '@/components/charts/charts';
import { fmtDate, fmtDateTime, naira, timeAgo, titleCase } from '@/lib/format';
import { isoToLagos, preferredSlot } from '@/lib/consultations';
import { updateLead } from '../actions';

export const metadata = { title: 'Consultations and leads' };

interface Lead {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  country: string | null;
  project_location: string | null;
  service_interest: string | null;
  budget_range: string | null;
  message: string | null;
  source: string | null;
  status: string;
  estimated_value_ngn: number | null;
  created_at: string;
  preferred_date?: string | null;
  preferred_time?: string | null;
  consultation_at?: string | null;
}

const STAGES = ['new', 'contacted', 'qualified', 'won', 'lost'] as const;

export default async function LeadsPage() {
  const { supabase } = await requirePermission('clients');
  const { data } = await supabase.from('leads').select('*').order('created_at', { ascending: false });
  const leads = (data ?? []) as Lead[];

  const count = (s: string) => leads.filter((l) => l.status === s).length;
  const value = (s: string) => leads.filter((l) => l.status === s).reduce((t, l) => t + Number(l.estimated_value_ngn ?? 0), 0);
  const closed = count('won') + count('lost');
  const winRate = closed ? Math.round((count('won') / closed) * 100) : 0;
  const contactedOrBeyond = leads.filter((l) => l.status !== 'new').length;

  const sources = new Map<string, { leads: number; won: number }>();
  for (const l of leads) {
    const key = titleCase(l.source ?? 'website');
    const s = sources.get(key) ?? { leads: 0, won: 0 };
    s.leads += 1;
    if (l.status === 'won') s.won += 1;
    sources.set(key, s);
  }
  const sourceData = [...sources.entries()].map(([source, v]) => ({ source, ...v })).sort((a, b) => b.leads - a.leads);

  return (
    <div className="space-y-6">
      <PageHeader title="Consultations and leads" subtitle="Everyone who booked a free consultation on the website, newest first, and where each one stands." actions={<a href="/api/admin/export/leads" className="btn btn-outline">Export CSV</a>} />

      <Card title={`New consultation requests: ${count('new')}`} bodyClassName="p-0">
        {count('new') ? (
          <ul className="divide-y divide-line">
            {leads.filter((l) => l.status === 'new').map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <a href={`#${l.id}`} className="min-w-0"><b className="text-navy">{l.full_name}</b><span className="block text-xs text-muted">{[l.phone, l.email].filter(Boolean).join(' · ')}</span></a>
                <span className="text-right text-xs"><b>{preferredSlot(l) ? `Wants ${preferredSlot(l)}` : 'Any time suits'}</b><span className="block text-muted">Booked {timeAgo(l.created_at)}</span></span>
              </li>
            ))}
          </ul>
        ) : <p className="px-5 py-6 text-sm text-muted">No new requests. Bookings from the website appear here straight away.</p>}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total leads" value={leads.length} sub={`${count('new')} not contacted yet`} tone="blue" />
        <StatCard label="Contact rate" value={`${leads.length ? Math.round((contactedOrBeyond / leads.length) * 100) : 0}%`} sub="Leads we have spoken to" tone="navy" />
        <StatCard label="Win rate" value={`${winRate}%`} sub={`${count('won')} won · ${count('lost')} lost`} tone="green" />
        <StatCard label="Won value" value={naira(value('won'), true)} sub={`${naira(value('qualified'), true)} qualified, still open`} tone="gold" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card title="Pipeline">
          <div className="grid grid-cols-5 gap-2">
            {STAGES.map((s) => (
              <div key={s} className="rounded-xl bg-ivory p-3 text-center">
                <p className="text-xs font-semibold uppercase text-muted">{titleCase(s)}</p>
                <p className="mt-1 font-display text-2xl font-bold text-navy">{count(s)}</p>
                <p className="text-[11px] text-muted">{naira(value(s), true)}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted">Value is the estimated Plumbline fee you enter for each lead.</p>
        </Card>
        <Card title="Where leads come from">
          {sourceData.length ? <SourceBars data={sourceData} /> : <p className="text-sm text-muted">No leads yet.</p>}
        </Card>
      </div>

      <Card title="All leads" bodyClassName="p-0">
        {leads.length ? (
          <ul className="divide-y divide-line">
            {leads.map((l) => (
              <li key={l.id} id={l.id} className="grid scroll-mt-20 gap-4 px-5 py-4 target:bg-gold-100 lg:grid-cols-[1.4fr_1fr_auto]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-navy">{l.full_name}</p>
                    <Badge status={l.status} />
                    <span className="text-xs text-muted">{fmtDate(l.created_at)} · {titleCase(l.source ?? 'website')}</span>
                  </div>
                  <p className="mt-1 text-sm">
                    {[l.project_location, l.country && `lives in ${l.country}`, l.budget_range, l.service_interest && titleCase(l.service_interest)].filter(Boolean).join(' · ')}
                  </p>
                  {(preferredSlot(l) || l.consultation_at) && <p className="mt-1 text-sm font-medium">{l.consultation_at ? `Consultation agreed for ${fmtDateTime(l.consultation_at)}` : `Wants to talk: ${preferredSlot(l)}`}</p>}
                  {l.message && <p className="mt-1 whitespace-pre-line break-words text-sm text-muted">{l.message}</p>}
                </div>
                <div className="flex flex-col gap-1 text-sm">
                  {l.email && <a href={`mailto:${l.email}`} className="flex items-center gap-2 hover:text-gold-600"><Mail className="h-3.5 w-3.5 text-muted" /> {l.email}</a>}
                  {l.phone && (
                    <>
                      <a href={`tel:${l.phone}`} className="flex items-center gap-2 hover:text-gold-600"><Phone className="h-3.5 w-3.5 text-muted" /> {l.phone}</a>
                      <a href={`https://wa.me/${l.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-gold-600">
                        <MessageCircle className="h-3.5 w-3.5 text-muted" /> WhatsApp
                      </a>
                    </>
                  )}
                </div>
                <form action={updateLead} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="lead_id" value={l.id} />
                  <label className="block">
                    <span className="field-label">Stage</span>
                    <select name="status" defaultValue={l.status} className="input py-1.5">
                      {STAGES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="field-label">Agreed time (Lagos)</span>
                    <input name="consultation_at" type="datetime-local" defaultValue={isoToLagos(l.consultation_at)} className="input py-1.5" />
                  </label>
                  <label className="block w-32">
                    <span className="field-label">Est. fee (₦)</span>
                    <input name="estimated_value_ngn" inputMode="numeric" defaultValue={l.estimated_value_ngn ?? ''} className="input py-1.5" />
                  </label>
                  <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Save</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-5"><Empty title="No leads yet">Bookings from the website appear here.</Empty></div>
        )}
      </Card>
    </div>
  );
}
