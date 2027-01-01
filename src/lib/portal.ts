import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { LiveMedia } from '@/components/portal/live-photos';
import type { MapPoint } from '@/components/portal/site-map';

/** The inspection happening on site right now, if any. */
export async function liveVisit(supabase: SupabaseClient, projectId: string) {
  const { data } = await supabase
    .from('inspection_visits')
    .select('id, scheduled_for, conflict_declared_at, milestone:milestones(name), inspector:profiles!inspection_visits_inspector_id_fkey(full_name)')
    .eq('project_id', projectId)
    .eq('status', 'in_progress')
    .order('scheduled_for', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const v = data as unknown as { scheduled_for: string; conflict_declared_at: string | null; milestone: { name: string } | null; inspector: { full_name: string | null } | null };
  return {
    inspector: v.inspector?.full_name ?? 'Your inspector',
    stage: v.milestone?.name ?? 'Site',
    startedAt: v.conflict_declared_at ?? v.scheduled_for,
  };
}

/** Site photos the user may see (row-level security decides), newest first. */
export async function sitePhotos(supabase: SupabaseClient, projectId: string, limit = 24): Promise<LiveMedia[]> {
  const { data } = await supabase
    .from('media')
    .select('id, caption, uploaded_at, distance_from_site_m, off_site, mime_type, latitude, longitude, source, report:inspection_reports(released_at)')
    .eq('project_id', projectId)
    .eq('source', 'in_app')
    .order('uploaded_at', { ascending: false })
    .limit(limit);
  return ((data ?? []) as unknown as (Omit<LiveMedia, 'reviewed'> & { report: { released_at: string | null } | null })[]).map(({ report, ...m }) => ({
    ...m,
    reviewed: Boolean(report?.released_at),
  }));
}

export const mapPoints = (photos: LiveMedia[]): MapPoint[] =>
  photos
    .filter((p) => p.latitude != null && p.longitude != null)
    .map((p) => ({
      id: p.id,
      lat: p.latitude as number,
      lng: p.longitude as number,
      label: `${p.caption ?? 'Photo'} · ${new Date(p.uploaded_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })}`,
      offSite: p.off_site,
    }));

export interface ThreadSummary {
  id: string;
  kind: 'team' | 'direct' | 'legal';
  title: string;
  last_message_at: string | null;
  last: { body: string; attachment_name: string | null; sender_id: string } | null;
  unread: number;
}

/** Conversations on a project that the user is part of, with unread counts. */
export async function projectThreads(supabase: SupabaseClient, projectId: string, userId: string): Promise<ThreadSummary[]> {
  const { data: threads } = await supabase
    .from('threads')
    .select('id, kind, title, last_message_at, members:thread_members(profile_id, last_read_at)')
    .eq('project_id', projectId)
    .order('last_message_at', { ascending: false, nullsFirst: false });
  const list = (threads ?? []) as unknown as (Omit<ThreadSummary, 'last' | 'unread'> & { members: { profile_id: string; last_read_at: string | null }[] })[];
  return Promise.all(
    list.map(async (t) => {
      const mine = t.members.find((m) => m.profile_id === userId);
      const { data: last } = await supabase.from('messages').select('body, attachment_name, sender_id').eq('thread_id', t.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
      let unread = 0;
      if (mine) {
        const q = supabase.from('messages').select('id', { count: 'exact', head: true }).eq('thread_id', t.id).neq('sender_id', userId);
        const { count } = mine.last_read_at ? await q.gt('created_at', mine.last_read_at) : await q;
        unread = count ?? 0;
      }
      return { id: t.id, kind: t.kind, title: t.title, last_message_at: t.last_message_at, last: last ?? null, unread };
    }),
  );
}

export const RATE_UNIT: Record<string, string> = {
  per_visit: 'per visit',
  per_hour: 'per hour',
  per_day: 'per day',
  per_review: 'per review',
  per_case: 'per case',
  per_drawing_set: 'per drawing set',
};
