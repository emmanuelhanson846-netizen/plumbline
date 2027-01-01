import { notFound, redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { checklistForStage } from '@/lib/content';
import type { ChecklistItem, Media, Rating, Severity } from '@/lib/types';
import { CaptureForm } from './capture-form';

export default async function VisitCapturePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireRole(['inspector']);

  const { data: visit } = await supabase
    .from('inspection_visits')
    .select('id, project_id, inspector_id, scheduled_for, status, conflict_declared, project:projects(title, address, city, latitude, longitude, contractor_name), milestone:milestones(name)')
    .eq('id', id)
    .maybeSingle();
  if (!visit || visit.inspector_id !== profile.id) notFound();
  if (visit.status === 'cancelled') redirect('/app/visits?error=This+visit+was+cancelled');

  const v = visit as unknown as {
    id: string;
    project_id: string;
    scheduled_for: string;
    status: string;
    conflict_declared: boolean;
    project: { title: string; address: string | null; city: string; latitude: number | null; longitude: number | null; contractor_name: string | null };
    milestone: { name: string } | null;
  };

  // Every visit has exactly one report; create the draft on first open.
  let { data: report } = await supabase.from('inspection_reports').select('*').eq('visit_id', id).maybeSingle();
  if (!report) {
    const { data: created, error } = await supabase
      .from('inspection_reports')
      .insert({ visit_id: id, project_id: v.project_id, checklist: await checklistForStage(v.milestone?.name) })
      .select('*')
      .single();
    if (error) throw new Error('Could not start the report');
    report = created;
  }
  if (report!.status === 'submitted') redirect(`/app/projects/${v.project_id}/inspections/${report!.id}`);

  const [{ data: media }, { data: defects }] = await Promise.all([
    supabase.from('media').select('*').eq('report_id', report!.id).order('uploaded_at'),
    supabase.from('defects').select('id, title, severity, detail').eq('report_id', report!.id).order('created_at'),
  ]);

  return (
    <>
    {report!.return_note && (
      <div className="mb-6 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-800" role="status">
        <p className="font-semibold">Plumbline sent this report back. Please fix this and submit it again:</p>
        <p className="mt-1 whitespace-pre-line">{report!.return_note}</p>
      </div>
    )}
    <CaptureForm
      visit={{
        id: v.id,
        projectId: v.project_id,
        scheduledFor: v.scheduled_for,
        conflictDeclared: v.conflict_declared,
        stage: v.milestone?.name ?? 'General inspection',
        projectTitle: v.project.title,
        address: [v.project.address, v.project.city].filter(Boolean).join(', '),
        contractor: v.project.contractor_name,
        hasSitePin: v.project.latitude != null && v.project.longitude != null,
      }}
      report={{
        id: report!.id,
        checklist: (report!.checklist as ChecklistItem[]) ?? [],
        summary: report!.summary ?? '',
        rating: (report!.rating as Rating | null) ?? null,
      }}
      initialMedia={(media ?? []) as Media[]}
      initialDefects={(defects ?? []) as { id: string; title: string; severity: Severity; detail: string | null }[]}
    />
    </>
  );
}
