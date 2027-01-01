import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

/** Adds a line to the staff activity log. A failure to log never undoes the action itself. */
export async function audit(supabase: SupabaseClient, actorId: string, action: string, summary: string, projectId?: string | null) {
  const { error } = await supabase.from('audit_log').insert({ actor_id: actorId, action, summary: summary.slice(0, 500), project_id: projectId || null });
  if (error) console.error('audit log failed:', action, error.message);
}
