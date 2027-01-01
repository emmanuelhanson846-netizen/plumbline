import Link from 'next/link';
import { getProject } from '@/lib/projects';
import { Card } from '@/components/ui/primitives';
import { Chat, type ChatMessage } from '@/components/portal/chat';
import { projectThreads } from '@/lib/portal';
import { isStaffRole } from '@/lib/auth';

export const metadata = { title: 'Messages' };

export default async function MessagesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const { t } = await searchParams;
  const { supabase, user, profile, project } = await getProject(id);

  // Every project has a team conversation with the owner and project manager.
  if (profile.role === 'customer' || isStaffRole(profile.role)) await supabase.rpc('ensure_team_thread', { p_project_id: id });
  const threads = await projectThreads(supabase, id, user.id);
  const current = threads.find((x) => x.id === t) ?? threads[0];

  let messages: ChatMessage[] = [];
  const people: Record<string, string> = {};
  if (current) {
    const [{ data: msgs }, { data: members }] = await Promise.all([
      supabase.from('messages').select('id, sender_id, body, attachment_name, created_at').eq('thread_id', current.id).order('created_at').limit(300),
      supabase.from('thread_members').select('profile:profiles(id, full_name)').eq('thread_id', current.id),
    ]);
    messages = (msgs ?? []) as ChatMessage[];
    for (const m of (members ?? []) as unknown as { profile: { id: string; full_name: string | null } | null }[]) {
      if (m.profile) people[m.profile.id] = m.profile.full_name ?? 'Member';
    }
    const unknownSenders = [...new Set(messages.map((m) => m.sender_id))].filter((s) => !people[s]);
    if (unknownSenders.length) {
      const { data: staff } = await supabase.from('profiles').select('id, full_name').in('id', unknownSenders);
      for (const p of staff ?? []) people[p.id] = p.full_name ?? 'Plumbline team';
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <Card title="Conversations" bodyClassName="p-2">
        <ul className="flex gap-1 overflow-x-auto lg:block">
          {threads.map((x) => (
            <li key={x.id} className="w-64 shrink-0 lg:w-auto">
              <Link href={`?t=${x.id}`} scroll={false} className={`flex items-center gap-3 rounded-xl p-2.5 ${current?.id === x.id ? 'bg-gold-100' : 'hover:bg-ivory'}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-gold">
                  {x.kind === 'team' ? 'PT' : x.title.split(/\s+/).filter((w) => !/^(engr|bldr|barr|arc)\.?$/i.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-sm text-navy">{x.title}</b>
                  <span className="block truncate text-xs text-muted">
                    {x.last ? `${x.last.sender_id === user.id ? 'You: ' : ''}${x.last.body || x.last.attachment_name || ''}` : x.kind === 'legal' ? 'Legal matter' : 'No messages yet'}
                  </span>
                </span>
                {x.unread > 0 && <span className="rounded-full bg-gold px-1.5 text-xs font-bold leading-5 text-navy">{x.unread}</span>}
              </Link>
            </li>
          ))}
        </ul>
        {threads.length === 0 && <p className="p-3 text-sm text-muted">No conversations yet.</p>}
      </Card>
      {current ? (
        <Card title={current.title} bodyClassName="p-0">
          <p className="-mt-1 border-b border-line px-5 pb-3 text-xs text-muted">
            {current.kind === 'team' ? `With ${project.pm?.full_name ?? 'your project manager'} and the Plumbline team. ` : ''}Messages and files are kept with your project record.
          </p>
          <Chat
            key={current.id}
            threadId={current.id}
            projectId={id}
            meId={user.id}
            people={people}
            initial={messages}
            placeholder={current.kind === 'team' ? 'Write to your project team' : `Write to ${current.title}`}
          />
        </Card>
      ) : null}
    </div>
  );
}
