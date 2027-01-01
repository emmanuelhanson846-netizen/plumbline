'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import type { ChecklistItem, Rating, Severity } from '@/lib/types';

export interface Result<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

const RATINGS: Rating[] = ['on_track', 'minor_issues', 'major_issues', 'urgent'];
const SEVERITIES: Severity[] = ['minor', 'major', 'urgent'];

export async function declareConflict(visitId: string): Promise<Result> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('declare_conflict', { p_visit_id: visitId });
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/app/visits/${visitId}`);
  return { ok: true };
}

function cleanChecklist(items: ChecklistItem[]): ChecklistItem[] {
  return items.slice(0, 60).map((c) => ({
    id: String(c.id).slice(0, 60),
    label: String(c.label).slice(0, 200),
    result: c.result === 'pass' || c.result === 'fail' || c.result === 'na' ? c.result : null,
    note: String(c.note ?? '').slice(0, 500),
  }));
}

export async function saveDraft(
  reportId: string,
  checklist: ChecklistItem[],
  summary: string,
  rating: Rating | null,
): Promise<Result> {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from('inspection_reports')
    .update({
      checklist: cleanChecklist(checklist),
      summary: summary.slice(0, 5000) || null,
      rating: rating && RATINGS.includes(rating) ? rating : null,
    })
    .eq('id', reportId)
    .eq('status', 'draft');
  if (error) return { ok: false, error: 'Could not save. Check your connection.' };
  return { ok: true };
}

export async function addDefect(
  reportId: string,
  projectId: string,
  title: string,
  severity: Severity,
  detail: string,
): Promise<Result<{ id: string; title: string; severity: Severity; detail: string | null }>> {
  const { supabase } = await requireUser();
  if (!title.trim()) return { ok: false, error: 'Describe the defect.' };
  const { data, error } = await supabase
    .from('defects')
    .insert({
      report_id: reportId,
      project_id: projectId,
      title: title.trim().slice(0, 200),
      severity: SEVERITIES.includes(severity) ? severity : 'minor',
      detail: detail.trim().slice(0, 1000) || null,
    })
    .select('id, title, severity, detail')
    .single();
  if (error || !data) return { ok: false, error: 'Could not add the defect.' };
  return { ok: true, data: data as { id: string; title: string; severity: Severity; detail: string | null } };
}

export async function removeDefect(defectId: string): Promise<Result> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from('defects').delete().eq('id', defectId);
  if (error) return { ok: false, error: 'Could not remove the defect.' };
  return { ok: true };
}

export async function submitReport(
  reportId: string,
  checklist: ChecklistItem[],
  summary: string,
  rating: Rating | null,
): Promise<Result<{ hash: string }>> {
  const saved = await saveDraft(reportId, checklist, summary, rating);
  if (!saved.ok) return { ok: false, error: saved.error };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('submit_report', { p_report_id: reportId });
  if (error) return { ok: false, error: error.message };
  revalidatePath('/app/visits');
  return { ok: true, data: { hash: data as string } };
}
