import Link from 'next/link';
import { FileText, Download } from 'lucide-react';
import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { Badge, Card, Empty } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { DrawingUploader } from '@/components/portal/drawing-uploader';
import { fileSize, fmtDate, shortHash, titleCase } from '@/lib/format';
import { decideDrawingAction } from '../actions';

export const metadata = { title: 'Drawings' };

interface Drawing {
  id: string; title: string; discipline: string; revision: number; notes: string | null; status: string;
  client_note: string | null; decided_at: string | null; created_at: string; mime_type: string | null; size_bytes: number | null; sha256: string;
  uploader: { full_name: string | null } | null;
}

const STATUS: Record<string, [string, string]> = {
  shared: ['Waiting for the owner', 'orange'],
  approved: ['Approved', 'green'],
  changes_requested: ['Changes requested', 'red'],
  superseded: ['Replaced', 'gray'],
};

export default async function DrawingsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ d?: string }> }) {
  const { id } = await params;
  const { d } = await searchParams;
  const { supabase, profile } = await getProject(id);
  const owner = profile.role === 'customer';
  const staff = isStaffRole(profile.role);
  const { data: designer } = await supabase.rpc('is_project_member', { p_project_id: id, p_roles: ['architect', 'engineer'] });
  const canUpload = staff || Boolean(designer);
  const returnTo = `/app/projects/${id}/drawings`;

  const { data } = await supabase
    .from('drawings')
    .select('id, title, discipline, revision, notes, status, client_note, decided_at, created_at, mime_type, size_bytes, sha256, uploader:profiles!drawings_uploaded_by_fkey(full_name)')
    .eq('project_id', id)
    .order('created_at', { ascending: false });
  const all = (data ?? []) as unknown as Drawing[];
  const current = all.filter((x) => x.status !== 'superseded');
  const sel = all.find((x) => x.id === d) ?? current[0] ?? all[0];
  const history = sel ? all.filter((x) => x.title.toLowerCase() === sel.title.toLowerCase() && x.id !== sel.id) : [];
  const isImage = sel?.mime_type?.startsWith('image/');

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[320px_1fr]">
      <div className="space-y-6">
        <Card title="Drawings" bodyClassName="p-2">
          {current.length ? (
            <ul>
              {current.map((x) => (
                <li key={x.id}>
                  <Link href={`?d=${x.id}`} scroll={false} className={`flex gap-3 rounded-xl p-2.5 ${sel?.id === x.id ? 'bg-ivory ring-1 ring-navy' : 'hover:bg-ivory'}`}>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-navy text-gold"><FileText className="h-5 w-5" /></span>
                    <span className="min-w-0">
                      <b className="block truncate text-navy">{x.title}</b>
                      <span className="block text-xs text-muted">{titleCase(x.discipline)} · rev {x.revision}</span>
                      <Badge tone={STATUS[x.status][1] as 'orange'}>{STATUS[x.status][0]}</Badge>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-3"><Empty title="No drawings yet">The architect or engineer on your project shares drawings here for your approval.</Empty></div>
          )}
          <p className="px-3 pb-2 pt-3 text-xs text-muted">The contractor should only build from drawings the owner has approved.</p>
        </Card>
        {canUpload && (
          <Card title="Share a drawing">
            <DrawingUploader projectId={id} titles={[...new Set(all.map((x) => x.title))]} />
          </Card>
        )}
      </div>

      {sel ? (
        <Card
          title={`${sel.title}, revision ${sel.revision}`}
          action={<a href={`/api/files/drawing/${sel.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm"><Download className="h-4 w-4" /> Open file</a>}
        >
          <p className="-mt-2 mb-4 text-sm text-muted">
            {titleCase(sel.discipline)} · shared by {sel.uploader?.full_name ?? 'Plumbline'} on {fmtDate(sel.created_at)} · {fileSize(sel.size_bytes)} · fingerprint <span className="font-mono">{shortHash(sel.sha256)}</span>
          </p>
          {isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/files/drawing/${sel.id}`} alt={sel.title} className="w-full rounded-xl border border-line bg-white" />
          ) : (
            <a href={`/api/files/drawing/${sel.id}`} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line bg-white p-10 text-center hover:border-gold">
              <FileText className="h-10 w-10 text-gold-600" aria-hidden="true" />
              <b className="text-navy">Open the drawing</b>
              <span className="text-sm text-muted">Opens in a new tab</span>
            </a>
          )}
          {sel.notes && <div className="mt-4 rounded-xl bg-ivory p-4 text-sm"><b className="text-navy">What changed</b><p className="mt-1">{sel.notes}</p></div>}

          {sel.status === 'shared' && owner ? (
            <form action={decideDrawingAction} className="mt-5 flex flex-wrap items-center gap-2">
              <input type="hidden" name="returnTo" value={`${returnTo}?d=${sel.id}`} />
              <input type="hidden" name="drawing_id" value={sel.id} />
              <input name="note" className="input max-w-sm flex-1" placeholder="Comment for the architect (optional)" maxLength={1000} />
              <SubmitButton name="decision" value="approved" className="btn btn-primary" pendingText="…">Approve drawing</SubmitButton>
              <SubmitButton name="decision" value="changes_requested" className="btn btn-outline" pendingText="…">Request changes</SubmitButton>
            </form>
          ) : (
            <p className="mt-5 text-sm">
              <Badge tone={STATUS[sel.status][1] as 'orange'}>{STATUS[sel.status][0]}</Badge>
              {sel.decided_at && <span className="ml-2 text-muted">{fmtDate(sel.decided_at)}</span>}
              {sel.client_note && <span className="ml-2 text-muted">“{sel.client_note}”</span>}
            </p>
          )}

          {history.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-bold text-navy">Other revisions</h3>
              <ul className="mt-2 divide-y divide-line text-sm">
                {history.map((h) => (
                  <li key={h.id} className="flex items-center justify-between py-2">
                    <Link href={`?d=${h.id}`} scroll={false} className="hover:text-gold-600">Revision {h.revision} · {fmtDate(h.created_at)}</Link>
                    <Badge tone={STATUS[h.status][1] as 'orange'}>{STATUS[h.status][0]}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      ) : null}
    </div>
  );
}
