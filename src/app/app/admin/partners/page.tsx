import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, Field, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate, naira, titleCase } from '@/lib/format';
import { RATE_UNIT } from '@/lib/portal';
import { addPartner, setPartnerStatus } from '../actions';
import { decideCertificate, recheckPartner, suspendPartner } from '../manage-actions';

/** Public registers where staff can look up a registration number. */
const REGISTER: Record<string, string> = { COREN: 'https://www.coren.gov.ng', ARCON: 'https://arconigeria.org.ng', NBA: 'https://nigerianbar.org.ng', CORBON: 'https://corbon.gov.ng' };

interface Partner {
  id: string;
  full_name: string;
  partner_type: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  registration_body: string | null;
  registration_number: string | null;
  status: string;
  verified_at: string | null;
  next_review_on: string | null;
  notes: string | null;
  city: string | null;
  years_experience: number | null;
  applied_online: boolean;
  profile_id: string | null;
  suspended_at: string | null;
  suspended_reason: string | null;
}

interface Certificate { id: string; partner_id: string; title: string; body: string | null; number: string | null; expires_on: string | null; partner: { full_name: string } | null }

const TYPES = ['inspector', 'lawyer', 'architect', 'engineer', 'quantity_surveyor', 'contractor', 'other'];

export default async function PartnersPage() {
  const { supabase } = await requirePermission('professionals');
  const [{ data }, { data: certs }, { data: listings }] = await Promise.all([
    supabase.from('partners').select('*').order('created_at', { ascending: false }),
    supabase.from('professional_certificates').select('id, partner_id, title, body, number, expires_on, partner:partners(full_name)').eq('status', 'pending'),
    supabase.from('professional_listings').select('*'),
  ]);
  const listing = new Map(((listings ?? []) as { partner_id: string; rate_ngn: number; rate_unit: string; accepting_work: boolean | null }[]).map((l) => [l.partner_id, l]));
  const priceOf = (id: string) => {
    const l = listing.get(id);
    if (!l) return <span className="text-muted">No listing</span>;
    return <><b className="whitespace-nowrap">{naira(l.rate_ngn)}</b> {RATE_UNIT[l.rate_unit]}<span className="block text-muted">{l.accepting_work === false ? 'Not taking work' : 'Taking work'}</span></>;
  };
  const pendingCerts = (certs ?? []) as unknown as Certificate[];
  const partners = (data ?? []) as Partner[];
  const today = new Date().toISOString().slice(0, 10);
  const reviewDue = partners.filter((p) => p.status === 'verified' && p.next_review_on && p.next_review_on <= today && !p.suspended_at);
  const soon = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
  const upcoming = partners.filter((p) => p.status === 'verified' && !p.suspended_at && p.next_review_on && p.next_review_on <= soon).sort((a, b) => a.next_review_on!.localeCompare(b.next_review_on!));
  const suspended = partners.filter((p) => p.suspended_at);
  const applications = partners.filter((p) => p.status === 'pending');
  const listed = [...applications, ...partners.filter((p) => p.status !== 'pending')];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Professionals"
        subtitle="Verification records for inspectors, lawyers and other professionals, including applications from the website sign-up. Check identity, registration (COREN, CORBON, ARCON, QSRBN, NBA…) and references before verifying."
      />
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Verified" value={partners.filter((p) => p.status === 'verified').length} tone="green" />
        <StatCard label="Pending checks" value={partners.filter((p) => p.status === 'pending').length} tone="orange" />
        <StatCard label="Annual review due" value={reviewDue.length} tone="red" />
        <StatCard label="Suspended" value={suspended.length} tone="navy" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Yearly checks, next 60 days" bodyClassName="p-0">
          {upcoming.length ? (
            <ul className="divide-y divide-line">
              {upcoming.map((p) => (
                <li key={p.id} className="space-y-2 px-5 py-3 text-sm">
                  <p className="flex justify-between gap-3"><b>{p.full_name}</b><span className={p.next_review_on! <= today ? 'font-semibold text-red-600' : 'text-muted'}>Due {fmtDate(p.next_review_on)}</span></p>
                  <form action={recheckPartner} className="flex flex-wrap items-center justify-between gap-2">
                    <input type="hidden" name="partner_id" value={p.id} />
                    <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="confirmed" value="yes" required className="h-4 w-4 accent-navy" /> I checked {p.registration_body ?? 'their registration'} {p.registration_number ?? ''} and it is current</label>
                    <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Record check</SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          ) : <p className="px-5 py-6 text-sm text-muted">None due.</p>}
        </Card>
        <Card title="Certificates to verify" bodyClassName="p-0">
          {pendingCerts.length ? (
            <ul className="divide-y divide-line">
              {pendingCerts.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span><b>{c.title}</b><span className="block text-xs text-muted">{c.partner?.full_name} · {[c.body, c.number].filter(Boolean).join(' ')}{c.expires_on && ` · expires ${fmtDate(c.expires_on)}`}</span></span>
                  <form action={decideCertificate} className="flex gap-2">
                    <input type="hidden" name="certificate_id" value={c.id} /><input type="hidden" name="title" value={c.title} />
                    <SubmitButton name="status" value="verified" className="btn btn-primary btn-sm" pendingText="…">Verify</SubmitButton>
                    <SubmitButton name="status" value="rejected" className="btn btn-outline btn-sm" pendingText="…">Reject</SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          ) : <p className="px-5 py-6 text-sm text-muted">None waiting.</p>}
        </Card>
      </div>

      <Card title={applications.length ? `${applications.length} application${applications.length > 1 ? 's' : ''} to check, listed first` : 'All professionals'} bodyClassName="p-0">
        {partners.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Name</th><th>Type</th><th>Registration</th><th>Contact</th><th>Price</th><th>Status</th><th>Next review</th><th /></tr></thead>
              <tbody>
                {listed.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <p className="font-medium">{p.full_name}</p>
                      {p.company && <p className="text-xs text-muted">{p.company}</p>}
                      <p className="text-xs text-muted">
                        {[p.city, p.years_experience != null ? `${p.years_experience} yrs` : null].filter(Boolean).join(' · ')}
                      </p>
                      {p.applied_online && <span className="mt-1 inline-block rounded bg-gold-100 px-1.5 py-0.5 text-[11px] font-semibold text-gold-700">Applied online</span>}
                    </td>
                    <td>{titleCase(p.partner_type)}</td>
                    <td className="text-xs">{[p.registration_body, p.registration_number].filter(Boolean).join(' · ') || '—'}
                      {p.registration_body && REGISTER[p.registration_body] && <a href={REGISTER[p.registration_body]} target="_blank" rel="noopener noreferrer" className="block font-semibold text-gold-600">{p.registration_body} website</a>}
                    </td>
                    <td className="text-xs">{p.phone}<br />{p.email}</td>
                    <td className="text-xs">{priceOf(p.id)}</td>
                    <td>{p.suspended_at ? <Badge tone="red">Suspended</Badge> : <Badge status={p.status} />}{p.suspended_reason && <p className="mt-1 max-w-[12rem] text-xs text-muted">{p.suspended_reason}</p>}</td>
                    <td className={`whitespace-nowrap ${reviewDue.includes(p) ? 'font-semibold text-red-600' : ''}`}>{fmtDate(p.next_review_on)}</td>
                    <td>
                      <form action={setPartnerStatus} className="flex gap-1.5">
                        <input type="hidden" name="partner_id" value={p.id} />
                        <select name="status" defaultValue={p.status} className="input py-1 text-xs">
                          {['pending', 'verified', 'rejected', 'expired'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                        </select>
                        <SubmitButton className="btn btn-outline btn-sm" pendingText="…">Set</SubmitButton>
                      </form>
                      {p.suspended_at ? (
                        <form action={suspendPartner} className="mt-1.5"><input type="hidden" name="partner_id" value={p.id} /><input type="hidden" name="intent" value="lift" /><SubmitButton className="text-xs font-semibold text-gold-600" pendingText="…">Lift suspension</SubmitButton></form>
                      ) : p.status === 'verified' && (
                        <details className="mt-1.5">
                          <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">Suspend…</summary>
                          <form action={suspendPartner} className="mt-1.5 flex gap-1.5"><input type="hidden" name="partner_id" value={p.id} /><input name="reason" aria-label="Reason" placeholder="Reason" className="input py-1 text-xs" required maxLength={500} /><SubmitButton className="btn btn-outline btn-sm" pendingText="…">Suspend</SubmitButton></form>
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty title="No professionals yet" /></div>
        )}
      </Card>

      <Card title="Add a professional">
        <form action={addPartner} className="grid gap-4 sm:grid-cols-3">
          <Field label="Full name"><input name="full_name" className="input" required /></Field>
          <Field label="Type">
            <select name="partner_type" className="input">
              {TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
            </select>
          </Field>
          <Field label="Company"><input name="company" className="input" /></Field>
          <Field label="Phone"><input name="phone" className="input" /></Field>
          <Field label="Email"><input name="email" type="email" className="input" /></Field>
          <div />
          <Field label="Registration body"><input name="registration_body" className="input" placeholder="COREN" /></Field>
          <Field label="Registration number"><input name="registration_number" className="input" /></Field>
          <div />
          <div className="sm:col-span-2"><Field label="Notes (references, trial inspection result)"><input name="notes" className="input" /></Field></div>
          <div className="flex items-end"><SubmitButton>Add professional</SubmitButton></div>
        </form>
        <p className="mt-4 text-xs text-muted">
          Inspectors who applied online get the inspector app automatically when an admin marks them verified, and lose it
          if they’re rejected or their verification expires.
        </p>
      </Card>
    </div>
  );
}
