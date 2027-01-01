import { notFound } from 'next/navigation';
import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { Badge, Card, Empty } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDateTime, naira, titleCase } from '@/lib/format';
import { createApproval, decideApproval } from '../actions';

interface Approval {
  id: string;
  title: string;
  kind: string;
  description: string | null;
  amount_ngn: number | null;
  requested_by_name: string | null;
  status: string;
  decided_at: string | null;
  decision_note: string | null;
  created_at: string;
}

export default async function ApprovalsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getProject(id);
  const staff = isStaffRole(profile.role);
  if (!staff && profile.role !== 'customer') notFound();
  const returnTo = `/app/projects/${id}/approvals`;

  const { data } = await supabase.from('approvals').select('*').eq('project_id', id).order('created_at', { ascending: false });
  const approvals = (data ?? []) as Approval[];
  const pending = approvals.filter((a) => a.status === 'pending');
  const decided = approvals.filter((a) => a.status !== 'pending');

  return (
    <div className="space-y-6">
      <Card title={`Waiting for a decision · ${pending.length}`}>
        <p className="mb-4 text-xs text-muted">
          Plumbline never holds or releases your money. Approving a payment request records your decision; you then
          pay your contractor directly. Check the latest inspection report first.
        </p>
        {pending.length ? (
          <ul className="space-y-4">
            {pending.map((a) => (
              <li key={a.id} className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-navy">{a.title}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {titleCase(a.kind)}
                      {a.requested_by_name ? ` · requested by ${a.requested_by_name}` : ''} · {fmtDateTime(a.created_at)}
                    </p>
                  </div>
                  {a.amount_ngn != null && <p className="font-display text-xl font-bold text-navy">{naira(a.amount_ngn)}</p>}
                </div>
                {a.description && <p className="mt-2 whitespace-pre-line text-sm">{a.description}</p>}
                {profile.role === 'customer' ? (
                  <form action={decideApproval} className="mt-4 flex flex-wrap items-end gap-3">
                    <input type="hidden" name="returnTo" value={returnTo} />
                    <input type="hidden" name="approval_id" value={a.id} />
                    <label className="block min-w-60 flex-1">
                      <span className="field-label">Note (optional)</span>
                      <input name="note" className="input" placeholder="Reason or instructions" />
                    </label>
                    <SubmitButton name="decision" value="approved" className="btn btn-primary">Approve</SubmitButton>
                    <SubmitButton name="decision" value="rejected" className="btn btn-danger">Reject</SubmitButton>
                  </form>
                ) : (
                  <p className="mt-3 text-xs text-orange-700">Waiting for the owner.</p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Nothing waiting for you" />
        )}
      </Card>

      <Card title="History" bodyClassName="p-0">
        {decided.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>Request</th><th>Type</th><th>Amount</th><th>Decision</th><th>Note</th><th>Date</th></tr>
              </thead>
              <tbody>
                {decided.map((a) => (
                  <tr key={a.id}>
                    <td className="font-medium">{a.title}</td>
                    <td>{titleCase(a.kind)}</td>
                    <td>{naira(a.amount_ngn)}</td>
                    <td><Badge status={a.status} /></td>
                    <td className="max-w-xs truncate text-muted">{a.decision_note ?? '—'}</td>
                    <td className="whitespace-nowrap">{fmtDateTime(a.decided_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty title="No decisions yet" /></div>
        )}
      </Card>

      {staff && (
        <Card title="Request an approval from the owner">
          <form action={createApproval} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="project_id" value={id} />
            <label className="block sm:col-span-2">
              <span className="field-label">Title</span>
              <input name="title" className="input" placeholder="Contractor payment: blockwork to lintel" required />
            </label>
            <label className="block">
              <span className="field-label">Type</span>
              <select name="kind" className="input">
                <option value="payment_request">Payment request</option>
                <option value="variation">Variation (change of scope or cost)</option>
                <option value="milestone_signoff">Stage sign-off</option>
                <option value="drawing">Drawing approval</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="block">
              <span className="field-label">Amount (₦, optional)</span>
              <input name="amount_ngn" inputMode="numeric" className="input" placeholder="4,200,000" />
            </label>
            <label className="block">
              <span className="field-label">Requested by</span>
              <input name="requested_by_name" className="input" placeholder="Contractor name" />
            </label>
            <label className="block sm:col-span-2">
              <span className="field-label">Details</span>
              <textarea name="description" className="input" placeholder="What is being asked, and what the inspection found" />
            </label>
            <div className="sm:col-span-2"><SubmitButton>Send to owner</SubmitButton></div>
          </form>
        </Card>
      )}
    </div>
  );
}
