import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldCheck, Clock, AlertTriangle } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getMyApplication } from '@/lib/applications';
import { Badge, Card, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { AvatarUploader } from '@/components/ui/avatar-uploader';
import { saveListing } from '../actions';

export const metadata = { title: 'My listing' };

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const UNITS = [
  ['per_visit', 'Per visit'],
  ['per_hour', 'Per hour'],
  ['per_day', 'Per day'],
  ['per_review', 'Per review'],
  ['per_case', 'Per case'],
  ['per_drawing_set', 'Per drawing set'],
] as const;

export default async function ListingPage() {
  const { supabase, profile } = await requireUser();
  const app = await getMyApplication();
  const { data: partnerId } = await supabase.rpc('my_partner_id');
  if (!partnerId) redirect('/app');
  const [{ data: l }, { data: certData }] = await Promise.all([
    supabase.from('professional_listings').select('*').eq('partner_id', partnerId).maybeSingle(),
    supabase.from('professional_certificates').select('id, kind, body, number, title, status, issued_on, expires_on').eq('partner_id', partnerId).order('issued_on', { ascending: false }),
  ]);
  const listing = l as null | { headline: string | null; bio: string | null; city: string | null; rate_ngn: number | null; rate_unit: string; services: string[]; work_days: number[]; next_available: string | null; accepting_work: boolean };
  const certs = (certData ?? []) as { id: string; kind: string; body: string | null; number: string | null; title: string; status: string; expires_on: string | null }[];
  const verified = !app || app.status === 'verified';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="My listing"
        subtitle="What owners see in Find professionals. Your phone, email and registration number stay private until Plumbline confirms a request."
        actions={verified ? <Badge tone="green">Visible to owners</Badge> : <Badge tone="orange">Shown once you’re verified</Badge>}
      />
      <Card>
        <div className="mb-5 border-b border-line pb-5">
          <span className="field-label">Profile photo</span>
          <div className="mt-1">
            <AvatarUploader name={profile.full_name} profileId={profile.id} url={profile.avatar_url} />
          </div>
        </div>
        <form action={saveListing} className="space-y-4">
          <label className="block">
            <span className="field-label">Headline</span>
            <input name="headline" className="input" maxLength={160} defaultValue={listing?.headline ?? ''} placeholder="Civil engineer, 11 years. Structural stages and concrete work." />
          </label>
          <label className="block">
            <span className="field-label">About your work (optional)</span>
            <textarea name="bio" className="input" rows={3} maxLength={1200} defaultValue={listing?.bio ?? ''} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">Price (₦)</span>
              <input name="rate_ngn" type="number" min={0} step={1000} className="input" required defaultValue={listing?.rate_ngn ?? ''} />
            </label>
            <label className="block">
              <span className="field-label">Charged</span>
              <select name="rate_unit" className="input" defaultValue={listing?.rate_unit ?? 'per_visit'}>
                {UNITS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="field-label">Services you offer (one per line, up to 8)</span>
            <textarea name="services" className="input" rows={3} defaultValue={(listing?.services ?? []).join('\n')} placeholder={'Stage inspection\nSecond-opinion visit'} />
          </label>
          <fieldset>
            <legend className="field-label">Days you usually work</legend>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((d, i) => (
                <label key={d} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm has-[:checked]:border-navy has-[:checked]:bg-navy has-[:checked]:text-white">
                  <input type="checkbox" name="work_days" value={i} defaultChecked={(listing?.work_days ?? [1, 2, 3, 4, 5]).includes(i)} className="sr-only" />
                  {d}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">Next available date</span>
              <input name="next_available" type="date" className="input" defaultValue={listing?.next_available ?? ''} />
            </label>
            <label className="block">
              <span className="field-label">Based in</span>
              <input name="city" className="input" defaultValue={listing?.city ?? app?.city ?? 'Uyo'} />
            </label>
          </div>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="accepting_work" defaultChecked={listing?.accepting_work ?? true} className="h-4 w-4 accent-[#142B3B]" />
            I’m taking new work
          </label>
          <SubmitButton className="btn btn-primary w-full">Save listing</SubmitButton>
        </form>
      </Card>

      <Card
        title="Certifications & licence"
        action={<Link href="/app/work/profile" className="text-sm font-semibold text-gold-600">Manage</Link>}
      >
        <p className="-mt-1 mb-3 text-sm text-muted">Owners see your verified credentials on your listing. Add or update them on your profile.</p>
        {certs.length ? (
          <ul className="space-y-2">
            {certs.map((c) => {
              const expired = c.status === 'expired' || (c.expires_on && new Date(c.expires_on) < new Date());
              const icon = expired ? <AlertTriangle className="h-4 w-4 text-red-500" /> : c.status === 'verified' ? <ShieldCheck className="h-4 w-4 text-emerald-600" /> : <Clock className="h-4 w-4 text-orange-500" />;
              return (
                <li key={c.id} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2">
                  {icon}
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm text-navy">{c.title}</b>
                    <span className="text-xs text-muted">{[c.body, c.number].filter(Boolean).join(' · ')}</span>
                  </span>
                  <Badge tone={expired ? 'red' : c.status === 'verified' ? 'green' : 'orange'}>
                    {expired ? 'Expired' : c.status === 'verified' ? 'Verified' : 'Pending'}
                  </Badge>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">No certificates yet. <Link href="/app/work/profile" className="font-semibold text-gold-600">Add your registration and licence</Link>.</p>
        )}
      </Card>
    </div>
  );
}
