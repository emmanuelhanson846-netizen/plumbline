import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, FileText, Scale, Camera, HandCoins, ArrowRight } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { Badge, Card, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { Chat, type ChatMessage } from '@/components/portal/chat';
import { DrawingUploader } from '@/components/portal/drawing-uploader';
import { FileUploader } from '@/components/project/file-uploader';
import { LegalDocuments } from '@/components/portal/legal-documents';
import { projectThreads } from '@/lib/portal';
import { loadLegalFiles } from '@/lib/legal';
import { fmtDate, naira, titleCase } from '@/lib/format';
import { updateLegal } from '../actions';

export const metadata = { title: 'Project' };

export default async function WorkProject({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ t?: string }> }) {
  const { projectId } = await params;
  const { t } = await searchParams;
  const { supabase, user, profile } = await requireUser();
  const { data: mine } = await supabase.rpc('my_team_projects');
  const p = ((mine ?? []) as { project_id: string; code: string; title: string; address: string | null; city: string | null; role: string; customer_name: string | null }[]).find((x) => x.project_id === projectId);
  if (!p) notFound();
  const returnTo = `/app/work/${projectId}`;
  const designer = p.role === 'architect' || p.role === 'engineer';

  const threads = await projectThreads(supabase, projectId, user.id);
  const current = threads.find((x) => x.id === t) ?? threads[0];
  const onSite = p.role === 'engineer' || p.role === 'inspector';
  const [{ data: msgs }, { data: members }, drawings, matters, { data: floatRow }, { data: payData }] = await Promise.all([
    current ? supabase.from('messages').select('id, sender_id, body, attachment_name, created_at').eq('thread_id', current.id).order('created_at').limit(300) : Promise.resolve({ data: [] }),
    current ? supabase.from('thread_members').select('profile:profiles(id, full_name)').eq('thread_id', current.id) : Promise.resolve({ data: [] }),
    designer ? supabase.from('drawings').select('id, title, revision, status, created_at, client_note').eq('project_id', projectId).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
    p.role === 'lawyer' ? supabase.from('legal_matters').select('id, title, summary, status, created_at').eq('project_id', projectId).eq('lawyer_profile_id', user.id) : Promise.resolve({ data: [] }),
    onSite ? supabase.from('site_floats').select('funded_ngn').eq('project_id', projectId).maybeSingle() : Promise.resolve({ data: null }),
    onSite ? supabase.from('worker_payments').select('amount_ngn, status').eq('project_id', projectId) : Promise.resolve({ data: [] }),
  ]);
  const funded = (floatRow as { funded_ngn: number } | null)?.funded_ngn ?? 0;
  const paidOut = ((payData ?? []) as { amount_ngn: number; status: string }[]).filter((x) => x.status === 'paid').reduce((t, x) => t + Number(x.amount_ngn), 0);
  const floatAvailable = Math.max(0, funded - paidOut);
  const people: Record<string, string> = {};
  for (const m of (members ?? []) as unknown as { profile: { id: string; full_name: string | null } | null }[]) if (m.profile) people[m.profile.id] = m.profile.full_name ?? 'Member';
  const dws = (drawings.data ?? []) as { id: string; title: string; revision: number; status: string; created_at: string; client_note: string | null }[];
  const ms = (matters.data ?? []) as { id: string; title: string; summary: string | null; status: string; created_at: string }[];
  const legalFiles = await loadLegalFiles(supabase, ms.map((m) => m.id), user.id, profile.role);

  return (
    <div className="space-y-6">
      <Link href="/app/work" className="inline-flex items-center gap-1 text-sm font-semibold text-gold-600"><ArrowLeft className="h-4 w-4" /> My work</Link>
      <PageHeader title={p.title} subtitle={`${[p.address, p.city].filter(Boolean).join(', ')} · ${p.code} · owner ${p.customer_name} · you’re the ${p.role}`} />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card title={current ? current.title : 'Conversation'} bodyClassName="p-0">
          {threads.length > 1 && (
            <nav className="flex gap-2 overflow-x-auto border-b border-line px-4 py-2">
              {threads.map((x) => (
                <Link key={x.id} href={`?t=${x.id}`} scroll={false} className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${x.id === current?.id ? 'bg-navy text-white' : 'bg-ivory'}`}>
                  {x.kind === 'legal' ? `Legal: ${x.title}` : 'With the owner'}{x.unread ? ` (${x.unread})` : ''}
                </Link>
              ))}
            </nav>
          )}
          {current ? (
            <Chat key={current.id} threadId={current.id} projectId={projectId} meId={user.id} people={people} initial={(msgs ?? []) as ChatMessage[]} placeholder={`Write to ${p.customer_name ?? 'the owner'}`} />
          ) : (
            <p className="p-5 text-sm text-muted">No conversation yet.</p>
          )}
        </Card>

        <div className="space-y-6">
          {onSite && (
            <Card title="Site payments" icon={<HandCoins className="h-4 w-4" />}>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs text-muted">Labour float available</p>
                  <p className="font-display text-2xl font-bold text-navy">{naira(floatAvailable)}</p>
                </div>
                <Link href={`/app/work/${projectId}/wages`} className="btn btn-primary btn-sm">Pay workers <ArrowRight className="h-4 w-4" /></Link>
              </div>
              <p className="mt-2 text-xs text-muted">Pay the day’s workers from the float the owner released, and keep a logged record.</p>
            </Card>
          )}
          {p.role !== 'lawyer' && (
            <Card title="Share site photos" icon={<Camera className="h-4 w-4" />}>
              <p className="-mt-1 mb-3 text-sm text-muted">Photos you add here reach the owner as supporting images on the project. They are marked “supporting”, separate from locked inspection evidence.</p>
              <FileUploader kind="evidence" projectId={projectId} />
            </Card>
          )}
          {designer && (
            <>
              <Card title="Share a drawing"><DrawingUploader projectId={projectId} titles={[...new Set(dws.map((d) => d.title))]} /></Card>
              <Card title="Drawings on this project" icon={<FileText className="h-4 w-4" />}>
                {dws.length ? (
                  <ul className="divide-y divide-line text-sm">
                    {dws.map((d) => (
                      <li key={d.id} className="py-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <a href={`/api/files/drawing/${d.id}`} target="_blank" rel="noopener noreferrer" className="font-medium hover:text-gold-600">{d.title}, rev {d.revision}</a>
                          <Badge status={d.status === 'shared' ? 'pending' : d.status === 'approved' ? 'approved' : d.status === 'changes_requested' ? 'rejected' : 'cancelled'}>{titleCase(d.status === 'shared' ? 'waiting for owner' : d.status)}</Badge>
                        </div>
                        {d.client_note && <p className="mt-1 text-xs text-muted">Owner: “{d.client_note}”</p>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-muted">Nothing shared yet.</p>}
              </Card>
            </>
          )}
          {ms.map((m) => (
            <Card key={m.id} title={m.title} icon={<Scale className="h-4 w-4" />}>
              <p className="-mt-2 text-xs text-muted">Opened {fmtDate(m.created_at)} · currently {titleCase(m.status)}</p>
              <form action={updateLegal} className="mt-3 space-y-3">
                <input type="hidden" name="returnTo" value={returnTo} />
                <input type="hidden" name="matter_id" value={m.id} />
                <label className="block">
                  <span className="field-label">Status</span>
                  <select name="status" defaultValue={m.status} className="input">
                    <option value="open">Request confirmed</option>
                    <option value="in_progress">Working on it</option>
                    <option value="opinion_issued">Written opinion issued</option>
                    <option value="closed">Closed</option>
                  </select>
                </label>
                <label className="block">
                  <span className="field-label">Summary for the owner</span>
                  <textarea name="summary" className="input" rows={3} maxLength={2000} defaultValue={m.summary ?? ''} />
                </label>
                <label className="block">
                  <span className="field-label">Update note (optional)</span>
                  <input name="note" className="input" maxLength={1000} placeholder="Search completed at the Lands Registry" />
                </label>
                <p className="text-xs text-muted">The owner sees this status and summary in their Legal tab. Share your written opinion below as a private document.</p>
                <SubmitButton className="btn btn-primary w-full">Update matter</SubmitButton>
              </form>
              <LegalDocuments
                matterId={m.id}
                projectId={projectId}
                closed={m.status === 'closed'}
                audience="lawyer"
                lawyerName={profile.full_name ?? 'You'}
                clientName={p.customer_name ?? 'the client'}
                docs={legalFiles[m.id]?.docs ?? []}
                access={legalFiles[m.id]?.access ?? []}
              />
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
