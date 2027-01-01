import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate, fmtTime } from '@/lib/format';
import { reviewIdentityCheck } from '../actions';

interface Check {
  id: string;
  method: 'vnin' | 'photo_id';
  outcome: 'verified' | 'review' | 'failed';
  face_confidence: number | null;
  liveness_passed: boolean | null;
  liveness_probability: number | null;
  name_on_record: string | null;
  name_matches: boolean | null;
  id_type: string | null;
  reason: string | null;
  test_mode: boolean;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
  person: { full_name: string | null; email: string | null; phone: string | null; role: string } | null;
}

export const metadata = { title: 'ID checks' };

export default async function IdentityChecksPage() {
  const { supabase } = await requirePermission('professionals');
  const { data } = await supabase
    .from('identity_checks')
    .select('*, person:profiles!identity_checks_profile_id_fkey(full_name, email, phone, role)')
    .order('created_at', { ascending: false })
    .limit(200);
  const checks = (data ?? []) as unknown as Check[];
  const waiting = checks.filter((c) => c.outcome === 'review' && !c.reviewed_at);
  const since = Date.now() - 30 * 86_400_000;
  const recent = checks.filter((c) => new Date(c.created_at).getTime() > since);

  const facts = (c: Check) => (
    <ul className="space-y-0.5 text-xs text-muted">
      <li>{c.method === 'vnin' ? 'Virtual NIN' : c.id_type ?? 'Photo ID'}{c.test_mode && ' · test mode'}</li>
      <li>Face match {c.face_confidence != null ? `${Math.round(c.face_confidence)}%` : '—'} · Live person {c.liveness_passed === false ? 'no' : c.liveness_probability != null ? `${Math.round(c.liveness_probability)}%` : '—'}</li>
      {c.name_on_record && <li>Name on NIN record: <b className="text-ink">{c.name_on_record}</b>{c.name_matches === false && ' (differs from account)'}</li>}
    </ul>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="ID checks"
        subtitle="Every account except staff confirms their identity with a virtual NIN or photo ID and a live selfie. Checks that need a person land here."
      />
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Waiting for review" value={waiting.length} tone="orange" />
        <StatCard label="Verified, 30 days" value={recent.filter((c) => c.outcome === 'verified').length} tone="green" />
        <StatCard label="Needed review, 30 days" value={recent.filter((c) => c.outcome === 'review').length} tone="gold" />
        <StatCard label="Failed attempts, 30 days" value={recent.filter((c) => c.outcome === 'failed').length} tone="red" />
      </div>

      <Card title="Waiting for review">
        {waiting.length ? (
          <ul className="divide-y divide-line">
            {waiting.map((c) => (
              <li key={c.id} className="grid gap-4 py-4 first:pt-0 last:pb-0 lg:grid-cols-[1.2fr_1.4fr_1fr]">
                <div>
                  <p className="font-semibold">{c.person?.full_name}</p>
                  <p className="text-xs text-muted">{c.person?.email}{c.person?.phone ? ` · ${c.person.phone}` : ''}</p>
                  <p className="mt-1 text-xs text-muted">{fmtDate(c.created_at)}, {fmtTime(c.created_at)}</p>
                </div>
                <div className="space-y-1.5">
                  <p className="text-sm">{c.reason}</p>
                  {facts(c)}
                </div>
                <form action={reviewIdentityCheck} className="space-y-2">
                  <input type="hidden" name="check_id" value={c.id} />
                  <input name="note" className="input py-1.5 text-sm" placeholder="Note, e.g. married name, called to confirm" />
                  <div className="flex gap-2">
                    <SubmitButton name="decision" value="verified" className="btn btn-primary btn-sm flex-1" pendingText="…">Confirm identity</SubmitButton>
                    <SubmitButton name="decision" value="failed" className="btn btn-outline btn-sm flex-1" pendingText="…">Not verified</SubmitButton>
                  </div>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Nothing waiting">Checks with a name difference or a borderline face match will appear here.</Empty>
        )}
      </Card>

      <Card title="All recent checks" bodyClassName="p-0">
        {checks.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Person</th><th>When</th><th>Details</th><th>Result</th></tr></thead>
              <tbody>
                {checks.slice(0, 60).map((c) => (
                  <tr key={c.id}>
                    <td><p className="font-medium">{c.person?.full_name}</p><p className="text-xs text-muted">{c.person?.email}</p></td>
                    <td className="whitespace-nowrap text-sm">{fmtDate(c.created_at)}</td>
                    <td>{facts(c)}</td>
                    <td>
                      <Badge status={c.outcome === 'review' && c.reviewed_at ? 'reviewed' : c.outcome}>{c.outcome === 'review' && c.reviewed_at ? 'Reviewed' : undefined}</Badge>
                      {c.review_note && <p className="mt-1 max-w-[16rem] text-xs text-muted">{c.review_note}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty title="No ID checks yet" /></div>
        )}
      </Card>
    </div>
  );
}
