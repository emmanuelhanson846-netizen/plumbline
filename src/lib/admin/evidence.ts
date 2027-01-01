import type { SupabaseClient } from '@supabase/supabase-js';

export interface EvidenceRow {
  id: string; project_id: string; report_id: string | null; caption: string | null; mime_type: string | null;
  device_captured_at: string | null; uploaded_at: string; latitude: number | null; distance_from_site_m: number | null;
  off_site: boolean; sha256: string; source: string;
  project: { code: string; title: string } | null;
  visit: { inspector: { id: string; full_name: string | null } | null } | null;
  review: { outcome: string; note: string | null } | null;
}
export type Flag = 'off_site' | 'clock' | 'late' | 'no_location' | 'duplicate';

export const FLAG_LABEL: Record<Flag, string> = {
  off_site: 'Away from site', clock: 'Phone clock wrong', late: 'Late upload', no_location: 'No location', duplicate: 'Same file used twice',
};

const CLOCK_AHEAD_MS = 5 * 60_000;
const LATE_MS = 6 * 3_600_000;

/**
 * Why a photo needs a person to look at it. The phone says when a photo was taken and our
 * server says when it arrived. A photo "taken" after it arrived means the phone clock is wrong.
 * A long gap is either a late upload (no signal on site) or a clock running behind.
 */
export function flagsFor(m: EvidenceRow, hashCount: Map<string, number>): Flag[] {
  const flags: Flag[] = [];
  if (m.off_site) flags.push('off_site');
  if (m.device_captured_at) {
    const gap = new Date(m.uploaded_at).getTime() - new Date(m.device_captured_at).getTime();
    if (gap < -CLOCK_AHEAD_MS) flags.push('clock');
    else if (gap > LATE_MS) flags.push('late');
  }
  if (m.source === 'in_app' && m.latitude == null) flags.push('no_location');
  if ((hashCount.get(m.sha256) ?? 0) > 1) flags.push('duplicate');
  return flags;
}

export async function flaggedEvidence(supabase: SupabaseClient) {
  const { data } = await supabase
    .from('media')
    .select('id, project_id, report_id, caption, mime_type, device_captured_at, uploaded_at, latitude, distance_from_site_m, off_site, sha256, source, project:projects(code, title), visit:inspection_visits(inspector:profiles!inspection_visits_inspector_id_fkey(id, full_name)), review:evidence_reviews(outcome, note)')
    .eq('source', 'in_app')
    .order('uploaded_at', { ascending: false })
    .limit(1000);
  const rows = (data ?? []) as unknown as EvidenceRow[];
  const hashes = new Map<string, number>();
  for (const m of rows) hashes.set(m.sha256, (hashes.get(m.sha256) ?? 0) + 1);
  return { total: rows.length, flagged: rows.map((m) => ({ ...m, flags: flagsFor(m, hashes) })).filter((m) => m.flags.length) };
}
