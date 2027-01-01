import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate, naira, timeAgo, titleCase } from '@/lib/format';
import { RATE_UNIT } from '@/lib/portal';
import { decideRequest } from '../actions';

export const metadata = { title: 'Professional requests' };

interface Req {
  id: string; service: string; preferred_date: string | null; message: string | null; quoted_ngn: number | null; rate_unit: string | null;
  status: string; independence_confirmed: boolean; staff_note: string | null; created_at: string; decided_at: string | null;
  partner_name: string | null; partner_type: string | null;
  project: { code: string; title: string; contractor_name: string | null } | null;
  customer: { full_name: string | null } | null;
}

export default async function RequestsPage() {
  const { supabase } = await requirePermission('professionals');
  const { data } = await supabase
    .from('professional_requests')
    .select('*, project:projects(code, title, contractor_name), customer:profiles!professional_requests_customer_id_fkey(full_name)')
    .order('created_at', { ascending: false })
    .limit(100);
  const all = (data ?? []) as unknown as Req[];
  const open = all.filter((r) => r.status === 'requested');
  const done = all.filter((r) => r.status !== 'requested');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Professional requests"
        subtitle="Owners choose a professional; we confirm. For inspectors and engineers, get their written declaration of no link to the project’s contractor before confirming."
      />
      <Card title={`Waiting for confirmation: ${open.length}`}>
        {open.length ? (
          <ul className="divide-y divide-line">
            {open.map((r) => {
              const needsIndependence = r.partner_type === 'inspector' || r.partner_type === 'engineer';
              return (
                <li key={r.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-navy">{r.customer?.full_name} requested {r.partner_name}</p>
                      <p className="text-sm text-muted">
                        {r.project?.code} · {r.project?.title} · {r.service} · preferred {fmtDate(r.preferred_date)} · quoted {naira(r.quoted_ngn)} {RATE_UNIT[r.rate_unit ?? ''] ?? ''} · {timeAgo(r.created_at)}
                      </p>
                      {r.message && <p className="mt-1 text-sm">“{r.message}”</p>}
                    </div>
                    <Badge tone="blue">{titleCase(r.partner_type)}</Badge>
                  </div>
                  <form action={decideRequest} className="mt-3 space-y-2">
                    <input type="hidden" name="request_id" value={r.id} />
                    {needsIndependence && (
                      <label className="flex items-start gap-2 text-sm">
                        <input type="checkbox" name="independence" value="yes" className="mt-0.5 h-4 w-4 accent-[#142B3B]" />
                        <span>
                          {r.partner_name} has declared in writing that they have no family, business or financial link to
                          {r.project?.contractor_name ? ` ${r.project.contractor_name}` : ' this project’s contractor'}.
                        </span>
                      </label>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <input name="note" className="input max-w-xs flex-1 py-1.5 text-sm" placeholder="Note (optional)" maxLength={500} />
                      <SubmitButton name="decision" value="confirmed" className="btn btn-primary btn-sm" pendingText="…">Confirm and add to project</SubmitButton>
                      <SubmitButton name="decision" value="declined" className="btn btn-outline btn-sm" pendingText="…">Decline</SubmitButton>
                    </div>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty title="Nothing waiting">New requests from owners appear here.</Empty>
        )}
      </Card>
      <Card title="Recent decisions" bodyClassName="p-0">
        {done.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Owner</th><th>Professional</th><th>Service</th><th>Decided</th><th>Result</th></tr></thead>
              <tbody>
                {done.map((r) => (
                  <tr key={r.id}>
                    <td>{r.customer?.full_name}<span className="block text-xs text-muted">{r.project?.code}</span></td>
                    <td>{r.partner_name}<span className="block text-xs text-muted">{r.partner_type}</span></td>
                    <td>{r.service}</td>
                    <td>{fmtDate(r.decided_at)}</td>
                    <td>
                      <Badge status={r.status === 'confirmed' ? 'approved' : 'cancelled'}>{titleCase(r.status)}</Badge>
                      {r.independence_confirmed && <span className="ml-2 text-xs text-muted">independence checked</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-4 text-sm text-muted">No decisions yet.</p>
        )}
      </Card>
    </div>
  );
}
