import type { SupabaseClient } from '@supabase/supabase-js';

export interface StaffThread {
  id: string; project_id: string; kind: 'team' | 'direct' | 'legal'; title: string;
  project: { code: string; title: string; customer_id: string; customer: { full_name: string | null } | null } | null;
  lastBody: string; lastAt: string; waiting: boolean; hours: number;
}

/**
 * Conversations, with the ones where the owner wrote last and nobody has answered.
 * Legal conversations are between the owner and their lawyer: staff see that one is waiting,
 * never what was written.
 */
export async function staffThreads(supabase: SupabaseClient): Promise<StaffThread[]> {
  const [{ data: t }, { data: m }] = await Promise.all([
    supabase.from('threads').select('id, project_id, kind, title, project:projects(code, title, customer_id, customer:profiles!projects_customer_id_fkey(full_name))').not('last_message_at', 'is', null).order('last_message_at', { ascending: false }).limit(200),
    supabase.from('messages').select('thread_id, sender_id, body, attachment_name, created_at').order('created_at', { ascending: false }).limit(2000),
  ]);
  const last = new Map<string, { sender_id: string; body: string; attachment_name: string | null; created_at: string }>();
  for (const x of (m ?? []) as { thread_id: string; sender_id: string; body: string; attachment_name: string | null; created_at: string }[]) {
    if (!last.has(x.thread_id)) last.set(x.thread_id, x);
  }
  return ((t ?? []) as unknown as StaffThread[]).flatMap((th) => {
    const l = last.get(th.id);
    if (!l) return [];
    return [{
      ...th,
      lastBody: th.kind === 'legal' ? 'Private between the owner and their lawyer' : l.body || l.attachment_name || '',
      lastAt: l.created_at,
      waiting: l.sender_id === th.project?.customer_id,
      hours: Math.floor((Date.now() - new Date(l.created_at).getTime()) / 3_600_000),
    }];
  });
}
