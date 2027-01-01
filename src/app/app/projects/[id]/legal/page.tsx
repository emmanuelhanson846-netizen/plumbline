import Link from 'next/link';
import { Scale, MessageSquare, Lock } from 'lucide-react';
import { getProject } from '@/lib/projects';
import { Badge, Card, Empty } from '@/components/ui/primitives';
import { LegalDocuments } from '@/components/portal/legal-documents';
import { loadLegalFiles } from '@/lib/legal';
import { fmtDate } from '@/lib/format';

export const metadata = { title: 'Legal' };

const STEPS = [
  ['open', 'Request confirmed'],
  ['in_progress', 'Lawyer working on it'],
  ['opinion_issued', 'Written opinion issued'],
  ['closed', 'Closed'],
] as const;

export default async function LegalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user, profile } = await getProject(id);
  const { data } = await supabase
    .from('legal_matters')
    .select('id, title, summary, status, created_at, updated_at, lawyer:profiles!legal_matters_lawyer_profile_id_fkey(full_name), events:legal_events(status, note, created_at), thread:threads(id)')
    .eq('project_id', id)
    .order('created_at', { ascending: false });
  const matters = (data ?? []) as unknown as {
    id: string; title: string; summary: string | null; status: string; created_at: string;
    lawyer: { full_name: string | null } | null;
    events: { status: string; note: string | null; created_at: string }[];
    thread: { id: string }[];
  }[];
  const files = await loadLegalFiles(supabase, matters.map((m) => m.id), user.id, profile.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-2xl text-sm text-muted">
          Your property lawyer handles title checks, contracts and disputes. Follow each matter’s progress here, send your papers
          privately, and talk to your lawyer in the matter’s conversation.
        </p>
        {profile.role === 'customer' && <Link href="/app/professionals?type=lawyer" className="btn btn-gold btn-sm">Get legal help</Link>}
      </div>

      {matters.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl border border-gold/40 bg-gold-100/50 px-4 py-3 text-sm">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" aria-hidden="true" />
          <span>
            <b className="text-navy">Please don’t send title papers over WhatsApp or email.</b> Upload them to the matter below: only you,
            your lawyer and Plumbline’s legal desk can open them, and you can see every time they’re opened.{' '}
            <Link href="/privacy#legal-documents" className="font-semibold text-gold-700 underline">How we protect your papers</Link>
          </span>
        </p>
      )}

      {matters.length === 0 && (
        <Card><Empty title="No legal matters yet">Request a verified property lawyer from Find professionals. Once Plumbline confirms, the matter appears here.</Empty></Card>
      )}

      {matters.map((m) => {
        const reached = STEPS.findIndex(([s]) => s === m.status);
        const dateFor = (s: string) => m.events.filter((e) => e.status === s).sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1)?.created_at;
        const notes = m.events.filter((e) => e.note).sort((a, b) => b.created_at.localeCompare(a.created_at));
        return (
          <Card key={m.id} title={m.title} icon={<Scale className="h-4 w-4" />} action={<Badge status={m.status === 'closed' ? 'completed' : m.status === 'opinion_issued' ? 'released' : 'in_progress'}>{STEPS[reached]?.[1]}</Badge>}>
            <p className="-mt-2 text-sm text-muted">{m.lawyer?.full_name ?? 'Your lawyer'} · NBA verified · opened {fmtDate(m.created_at)}</p>
            {m.summary && <p className="mt-3 text-sm">{m.summary}</p>}
            <ol className="mt-4 grid gap-2 sm:grid-cols-4">
              {STEPS.map(([s, label], i) => (
                <li key={s} className={`rounded-xl p-3 text-sm ${i <= reached ? 'bg-emerald-50' : 'bg-ivory'}`}>
                  <span className={`mb-1 block h-2.5 w-2.5 rounded-full ${i <= reached ? 'bg-emerald-600' : 'border-2 border-slate-300'}`} />
                  <b className="block text-navy">{label}</b>
                  <span className="text-xs text-muted">{dateFor(s) ? fmtDate(dateFor(s)!) : 'Next'}</span>
                </li>
              ))}
            </ol>
            {notes.length > 0 && (
              <ul className="mt-4 space-y-2 text-sm">
                {notes.slice(0, 3).map((n) => (
                  <li key={n.created_at} className="rounded-lg bg-ivory px-3 py-2">{n.note}<span className="block text-xs text-muted">{fmtDate(n.created_at)}</span></li>
                ))}
              </ul>
            )}
            {m.thread[0] && (
              <Link href={`/app/projects/${id}/messages?t=${m.thread[0].id}`} className="btn btn-primary btn-sm mt-4">
                <MessageSquare className="h-4 w-4" /> Message {m.lawyer?.full_name?.split(' ').slice(-1)[0] ?? 'your lawyer'}
              </Link>
            )}
            <LegalDocuments
              matterId={m.id}
              projectId={id}
              closed={m.status === 'closed'}
              audience="client"
              lawyerName={m.lawyer?.full_name ?? 'your lawyer'}
              clientName={profile.full_name ?? 'the client'}
              docs={files[m.id]?.docs ?? []}
              access={files[m.id]?.access ?? []}
            />
          </Card>
        );
      })}
    </div>
  );
}
