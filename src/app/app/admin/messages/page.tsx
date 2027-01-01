import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDateTime } from '@/lib/format';
import { staffThreads } from '@/lib/admin/threads';
import { replyToThread } from '../manage-actions';

export const metadata = { title: 'Client messages' };
const wait = (h: number) => (h < 1 ? 'under an hour' : h < 48 ? `${h} hour${h === 1 ? '' : 's'}` : `${Math.floor(h / 24)} days`);

export default async function MessagesOversight({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { supabase, user } = await requirePermission('clients');
  const { t } = await searchParams;
  const threads = await staffThreads(supabase);
  const waiting = threads.filter((x) => x.waiting).sort((a, b) => b.hours - a.hours);
  const rest = threads.filter((x) => !x.waiting);
  const current = threads.find((x) => x.id === t && x.kind !== 'legal') ?? waiting.find((x) => x.kind !== 'legal');
  const { data: msgs } = current
    ? await supabase.from('messages').select('id, body, attachment_name, created_at, sender_id, sender:profiles!messages_sender_id_fkey(full_name)').eq('thread_id', current.id).order('created_at', { ascending: false }).limit(30)
    : { data: [] };
  const list = ((msgs ?? []) as unknown as { id: string; body: string; attachment_name: string | null; created_at: string; sender_id: string; sender: { full_name: string | null } | null }[]).reverse();

  const item = (x: (typeof threads)[number]) => {
    const body = (
      <>
        <span className="flex items-center justify-between gap-2"><b className="truncate text-sm text-navy">{x.project?.customer?.full_name ?? 'Client'}</b>{x.waiting && <Badge tone={x.hours >= 24 ? 'red' : 'orange'}>{wait(x.hours)}</Badge>}</span>
        <span className="block truncate text-xs text-muted">{x.project?.code}, {x.title}</span>
        <span className={`mt-0.5 block truncate text-xs ${x.kind === 'legal' ? 'italic text-muted' : ''}`}>{x.lastBody}</span>
      </>
    );
    return <li key={x.id}>{x.kind === 'legal' ? <div className="px-4 py-3">{body}</div> : <Link href={`?t=${x.id}`} scroll={false} aria-current={x.id === current?.id} className={`block px-4 py-3 ${x.id === current?.id ? 'bg-gold-100' : 'hover:bg-ivory'}`}>{body}</Link>}</li>;
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Client messages" subtitle="Conversations where the owner wrote last. You can step in and answer as Plumbline. Legal conversations stay private between the owner and their lawyer." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Waiting for a reply" value={waiting.length} tone="orange" />
        <StatCard label="Waiting over a day" value={waiting.filter((x) => x.hours >= 24).length} tone="red" />
        <StatCard label="Answered" value={rest.length} tone="green" />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[320px_1fr]">
        <Card title="Conversations" bodyClassName="max-h-[34rem] overflow-y-auto p-0">
          <ul className="divide-y divide-line">{waiting.map(item)}{rest.map(item)}</ul>
          {!threads.length && <p className="p-5 text-sm text-muted">No messages yet.</p>}
        </Card>
        {current ? (
          <Card title={`${current.project?.customer?.full_name ?? 'Client'}: ${current.title}`} action={<Link href={`/app/projects/${current.project_id}`} className="text-sm font-semibold text-gold-600">{current.project?.code}</Link>}>
            <ol className="max-h-[24rem] space-y-3 overflow-y-auto pr-1">
              {list.map((x) => {
                const owner = x.sender_id === current.project?.customer_id;
                return (
                  <li key={x.id} className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm ${owner ? 'bg-ivory' : 'ml-auto bg-gold-100 text-ink'}`}>
                    <p className="text-xs font-semibold text-muted">{x.sender_id === user.id ? 'You' : x.sender?.full_name}, {fmtDateTime(x.created_at)}</p>
                    <p className="mt-0.5 whitespace-pre-line">{x.body || x.attachment_name}</p>
                  </li>
                );
              })}
            </ol>
            <form action={replyToThread} className="mt-4 space-y-3 border-t border-line pt-4">
              <input type="hidden" name="thread_id" value={current.id} />
              <textarea name="body" rows={3} className="input" placeholder={`Reply to ${current.project?.customer?.full_name ?? 'the client'}`} aria-label="Reply" required maxLength={4000} />
              <SubmitButton pendingText="Sending…">Send reply</SubmitButton>
            </form>
          </Card>
        ) : <Empty title="Every client has an answer" />}
      </div>
    </div>
  );
}
