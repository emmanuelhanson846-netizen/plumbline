import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDateTime, shortHash } from '@/lib/format';
import { FLAG_LABEL, flaggedEvidence, type Flag } from '@/lib/admin/evidence';
import { reviewEvidence } from '../manage-actions';

export const metadata = { title: 'Evidence flags' };

export default async function EvidencePage() {
  const { supabase } = await requirePermission('review');
  const { total, flagged } = await flaggedEvidence(supabase);
  const waiting = flagged.filter((m) => !m.review), done = flagged.filter((m) => m.review);
  const n = (f: Flag) => flagged.filter((m) => m.flags.includes(f)).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Evidence flags" subtitle={`Photos the checks couldn’t clear, out of the latest ${total}. The photo and its fingerprint never change; you only record your decision.`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Waiting for a decision" value={waiting.length} tone="orange" />
        <StatCard label="Away from site" value={n('off_site')} sub="Outside the check zone" tone="red" />
        <StatCard label="Phone clock wrong" value={n('clock')} sub="Taken after it arrived" tone="gold" />
        <StatCard label="Late uploads" value={n('late')} sub="Over 6 hours after it was taken" tone="blue" />
      </div>
      <Card title="Waiting for a decision" bodyClassName="p-0">
        {waiting.length ? (
          <ul className="divide-y divide-line">
            {waiting.map((m) => (
              <li key={m.id} className="grid gap-4 px-5 py-4 md:grid-cols-[9rem_1fr] xl:grid-cols-[9rem_1fr_18rem]">
                <a href={`/api/files/evidence/${m.id}`} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/files/evidence/${m.id}`} alt={m.caption ?? 'Site photo'} className="h-28 w-full rounded-lg border border-line object-cover" loading="lazy" />
                </a>
                <div className="space-y-2 text-sm">
                  <p className="font-semibold">{m.caption ?? 'Untitled photo'}</p>
                  <p className="flex flex-wrap gap-1.5">{m.flags.map((f) => <Badge key={f} tone={f === 'off_site' || f === 'duplicate' ? 'red' : 'orange'}>{FLAG_LABEL[f]}</Badge>)}</p>
                  <p className="text-xs text-muted">
                    {m.project?.code} · {m.visit?.inspector?.full_name ?? 'Unknown inspector'}<br />
                    Phone says {fmtDateTime(m.device_captured_at)}. Our server received it {fmtDateTime(m.uploaded_at)}.<br />
                    {m.distance_from_site_m != null ? `${Math.round(m.distance_from_site_m).toLocaleString('en-GB')} m from the site pin.` : 'No distance recorded.'} Fingerprint {shortHash(m.sha256)}
                    {m.report_id && <> · <Link href={`/app/projects/${m.project_id}/inspections/${m.report_id}`} className="font-semibold text-gold-600">Open report</Link></>}
                  </p>
                </div>
                <form action={reviewEvidence} className="space-y-2 md:col-start-2 xl:col-start-auto">
                  <input type="hidden" name="media_id" value={m.id} /><input type="hidden" name="project_id" value={m.project_id} />
                  <input name="note" className="input py-1.5 text-sm" placeholder="Why? For example, no signal on site" aria-label="Reason" required maxLength={500} />
                  <div className="flex gap-2">
                    <SubmitButton name="outcome" value="accepted" className="btn btn-primary btn-sm flex-1" pendingText="…">Accept</SubmitButton>
                    <SubmitButton name="outcome" value="rejected" className="btn btn-outline btn-sm flex-1" pendingText="…">Reject</SubmitButton>
                  </div>
                </form>
              </li>
            ))}
          </ul>
        ) : <div className="p-5"><Empty title="No photos to check" /></div>}
      </Card>
      {done.length > 0 && (
        <Card title="Decided" bodyClassName="p-0">
          <ul className="divide-y divide-line">
            {done.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>{m.caption} <span className="text-xs text-muted">{m.project?.code}, {m.flags.map((f) => FLAG_LABEL[f].toLowerCase()).join(', ')}</span><span className="block text-xs text-muted">{m.review?.note}</span></span>
                <Badge tone={m.review?.outcome === 'accepted' ? 'green' : 'red'}>{m.review?.outcome === 'accepted' ? 'Accepted' : 'Rejected'}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
