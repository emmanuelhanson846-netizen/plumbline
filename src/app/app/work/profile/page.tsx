import { redirect } from 'next/navigation';
import { BadgeCheck, ShieldCheck, Clock, AlertTriangle, FileText, Award, Plus, MapPin, Phone, Mail } from 'lucide-react';
import { getProfessional } from '@/lib/professional';
import { Badge, Card, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { AvatarUploader } from '@/components/ui/avatar-uploader';
import { SIGNUP_ROLES, isSignupRole } from '@/lib/signup-roles';
import { fmtDate, titleCase } from '@/lib/format';
import { saveProfessionalProfile, addCertificate } from '../actions';

export const metadata = { title: 'My profile' };

interface Certificate {
  id: string;
  kind: string;
  body: string | null;
  number: string | null;
  title: string;
  status: 'verified' | 'pending' | 'expired';
  issued_on: string | null;
  expires_on: string | null;
}

const KINDS: [string, string][] = [
  ['registration', 'Professional registration'],
  ['license', 'Practising licence'],
  ['degree', 'Degree / qualification'],
  ['training', 'Training / course'],
  ['insurance', 'Insurance'],
  ['other', 'Other'],
];

export default async function ProfilePage() {
  const { supabase, profile, partner, partnerId, application } = await getProfessional();
  if (!partnerId || !partner) redirect('/app');

  const { data: certData } = await supabase
    .from('professional_certificates')
    .select('id, kind, body, number, title, status, issued_on, expires_on')
    .eq('partner_id', partnerId)
    .order('issued_on', { ascending: false });
  const certs = (certData ?? []) as Certificate[];

  const roleInfo = isSignupRole(partner.partner_type) ? SIGNUP_ROLES[partner.partner_type] : null;
  const roleName = roleInfo?.name ?? titleCase(partner.partner_type);
  const verified = partner.status === 'verified';

  const certIcon = (s: Certificate['status']) =>
    s === 'verified' ? <ShieldCheck className="h-5 w-5 text-emerald-600" /> : s === 'pending' ? <Clock className="h-5 w-5 text-orange-500" /> : <AlertTriangle className="h-5 w-5 text-red-500" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My profile"
        subtitle="What Plumbline and (once a request is confirmed) owners see about you. Keep your credentials current to stay verified."
      />

      {/* Identity header */}
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <AvatarUploader name={partner.full_name} profileId={profile.id} url={profile.avatar_url} size="h-16 w-16 rounded-2xl" textClassName="text-xl" compact />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-navy">{partner.full_name}</h2>
              {verified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  <BadgeCheck className="h-3.5 w-3.5" /> Verified {roleName}
                </span>
              ) : (
                <Badge status={partner.status} />
              )}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              {partner.company && <span className="flex items-center gap-1"><Award className="h-3.5 w-3.5" /> {partner.company}</span>}
              {partner.city && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {partner.city}</span>}
              {partner.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {partner.phone}</span>}
              {profile.email && <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {profile.email}</span>}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:text-right">
            <dt className="text-muted">{partner.registration_body ?? 'Registration'}</dt>
            <dd className="font-semibold text-navy">{partner.registration_number ?? '—'}</dd>
            <dt className="text-muted">Experience</dt>
            <dd className="font-semibold text-navy">{partner.years_experience != null ? `${partner.years_experience} yrs` : '—'}</dd>
            {verified && partner.next_review_on && (<><dt className="text-muted">Next review</dt><dd className="font-semibold text-navy">{fmtDate(partner.next_review_on)}</dd></>)}
          </dl>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        {/* Certificates */}
        <Card title="Certificates & credentials" icon={<FileText className="h-4 w-4" />}>
          {certs.length ? (
            <ul className="space-y-3">
              {certs.map((c) => {
                const expired = c.status === 'expired' || (c.expires_on && new Date(c.expires_on) < new Date());
                return (
                  <li key={c.id} className="flex items-start gap-3 rounded-xl border border-line p-3.5">
                    <span className="mt-0.5">{certIcon(expired ? 'expired' : c.status)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <b className="text-navy">{c.title}</b>
                        <Badge tone={expired ? 'red' : c.status === 'verified' ? 'green' : 'orange'}>
                          {expired ? 'Expired' : c.status === 'verified' ? 'Verified' : 'Pending review'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted">
                        {[c.body, c.number].filter(Boolean).join(' · ')}
                        {c.issued_on && ` · issued ${fmtDate(c.issued_on)}`}
                        {c.expires_on && ` · expires ${fmtDate(c.expires_on)}`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted">No certificates on file yet. Add your professional registration to get verified.</p>
          )}
        </Card>

        {/* Add certificate + edit details */}
        <div className="space-y-6">
          <Card title="Add a certificate" icon={<Plus className="h-4 w-4" />}>
            <form action={addCertificate} className="space-y-3">
              <label className="block">
                <span className="field-label">Name</span>
                <input name="title" className="input" maxLength={160} required placeholder="COREN Practising Licence" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="field-label">Type</span>
                  <select name="kind" className="input" defaultValue="registration">
                    {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="field-label">Issuing body</span>
                  <input name="body" className="input" maxLength={80} placeholder="COREN" />
                </label>
              </div>
              <label className="block">
                <span className="field-label">Reference / number</span>
                <input name="number" className="input" maxLength={80} placeholder="R.24680" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="field-label">Issued</span><input name="issued_on" type="date" className="input" /></label>
                <label className="block"><span className="field-label">Expires (optional)</span><input name="expires_on" type="date" className="input" /></label>
              </div>
              <p className="text-xs text-muted">Plumbline verifies each certificate before it shows as verified.</p>
              <SubmitButton className="btn btn-primary w-full">Submit for verification</SubmitButton>
            </form>
          </Card>

          <Card title="Contact & details">
            <form action={saveProfessionalProfile} className="space-y-3">
              <label className="block"><span className="field-label">Company / practice</span><input name="company" className="input" maxLength={160} defaultValue={partner.company ?? ''} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="field-label">Based in</span><input name="city" className="input" defaultValue={partner.city ?? ''} /></label>
                <label className="block"><span className="field-label">Years’ experience</span><input name="years_experience" type="number" min={0} max={70} className="input" defaultValue={partner.years_experience ?? ''} /></label>
              </div>
              <label className="block"><span className="field-label">Phone</span><input name="phone" className="input" defaultValue={partner.phone ?? ''} /></label>
              <SubmitButton className="btn btn-outline w-full">Save details</SubmitButton>
            </form>
          </Card>

          {application && (
            <Card title="Verification checks">
              <ul className="space-y-2 text-sm">
                {(roleInfo?.checks ?? []).map((c) => (
                  <li key={c} className="flex items-center gap-2">
                    {verified ? <ShieldCheck className="h-4 w-4 text-emerald-600" /> : <Clock className="h-4 w-4 text-muted" />}
                    <span className={verified ? '' : 'text-muted'}>{c}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
