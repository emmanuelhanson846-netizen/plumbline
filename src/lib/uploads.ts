import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isStaffRole } from './auth';

export type UploadKind = 'evidence' | 'document' | 'drawing' | 'attachment' | 'legal';

export interface UploadContext {
  kind: UploadKind;
  projectId: string;
  visitId?: string | null;
  reportId?: string | null;
  source?: 'in_app' | 'supporting';
  /** Chat attachments: the conversation the file is shared in. */
  threadId?: string | null;
  /** Legal documents: the legal matter the papers belong to. */
  matterId?: string | null;
}

export const MAX_BYTES: Record<UploadKind, number> = {
  evidence: 50 * 1024 * 1024,
  document: 25 * 1024 * 1024,
  drawing: 50 * 1024 * 1024,
  attachment: 25 * 1024 * 1024,
  legal: 25 * 1024 * 1024,
};

/** Private storage bucket for each kind of upload. */
export const BUCKET: Record<UploadKind, string> = {
  evidence: 'evidence',
  document: 'documents',
  drawing: 'drawings',
  attachment: 'attachments',
  legal: 'legal',
};

/** Reads the kind from a request body, defaulting to evidence. */
export const kindOf = (v: unknown): UploadKind =>
  v === 'document' || v === 'drawing' || v === 'attachment' || v === 'legal' ? v : 'evidence';

/** What a legal document can be filed as. Mirrors the check in migration 0008. */
export const LEGAL_CATEGORIES = ['title', 'survey', 'deed', 'contract', 'identity', 'receipt', 'opinion', 'other'] as const;

const EVIDENCE_TYPES = /^(image\/(jpeg|png|webp|heic|heif)|video\/(mp4|quicktime|webm|3gpp))$/;
const DOCUMENT_TYPES =
  /^(application\/pdf|image\/(jpeg|png|webp)|application\/(msword|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet))|application\/vnd\.ms-excel)$/;

const DRAWING_TYPES = /^(application\/pdf|image\/(jpeg|png|webp|svg\+xml)|image\/vnd\.dwg|application\/(acad|x-dwg|dxf))$/;

// Legal papers: PDFs, photos/scans and Word files. Matches the 'legal' bucket in migration 0008.
const LEGAL_TYPES =
  /^(application\/pdf|image\/(jpeg|png|webp)|application\/(msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document))$/;

export function allowedType(kind: UploadKind, contentType: string): boolean {
  if (kind === 'evidence') return EVIDENCE_TYPES.test(contentType);
  if (kind === 'drawing') return DRAWING_TYPES.test(contentType);
  if (kind === 'legal') return LEGAL_TYPES.test(contentType);
  return DOCUMENT_TYPES.test(contentType);
}

/**
 * Checks a file's first bytes match its declared type, so a renamed file (for example
 * an HTML page called title.pdf) is rejected. Used for legal papers.
 */
export function contentMatchesType(contentType: string, bytes: Uint8Array): boolean {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  const ascii = (from: number, text: string) => [...text].every((c, i) => bytes[from + i] === c.charCodeAt(0));
  switch (contentType) {
    case 'application/pdf': return ascii(0, '%PDF-');
    case 'image/jpeg': return starts(0xff, 0xd8, 0xff);
    case 'image/png': return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case 'image/webp': return ascii(0, 'RIFF') && ascii(8, 'WEBP');
    case 'application/msword': return starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': return starts(0x50, 0x4b, 0x03, 0x04);
    default: return false;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);

/** Folder every file for this context must live in. Checked again when finalising. */
export function folderFor(ctx: UploadContext): string {
  if (ctx.kind === 'attachment') return `${ctx.projectId}/${ctx.threadId}/`;
  if (ctx.kind === 'legal') return `${ctx.projectId}/${ctx.matterId}/`;
  if (ctx.kind === 'document' || ctx.kind === 'drawing') return `${ctx.projectId}/`;
  return `${ctx.projectId}/${ctx.source === 'in_app' ? ctx.visitId : 'supporting'}/`;
}

/**
 * Checks, as the signed-in user (row-level security applies), that they may upload here.
 * Returns an error message, or null when allowed.
 */
export async function authorizeUpload(
  supabase: SupabaseClient,
  userId: string,
  role: string,
  ctx: UploadContext,
): Promise<string | null> {
  if (!isUuid(ctx.projectId)) return 'Missing project';

  if (ctx.kind === 'evidence' && ctx.source === 'in_app') {
    if (!isUuid(ctx.visitId) || !isUuid(ctx.reportId)) return 'Missing visit or report';
    const { data: visit } = await supabase
      .from('inspection_visits')
      .select('id, project_id, inspector_id, status, conflict_declared')
      .eq('id', ctx.visitId)
      .maybeSingle();
    if (!visit || visit.inspector_id !== userId || visit.project_id !== ctx.projectId) {
      return 'Only the assigned inspector can add evidence to this visit';
    }
    if (!visit.conflict_declared) return 'Confirm the conflict-of-interest declaration first';
    const { data: report } = await supabase
      .from('inspection_reports')
      .select('id, visit_id, status')
      .eq('id', ctx.reportId)
      .maybeSingle();
    if (!report || report.visit_id !== ctx.visitId) return 'Report not found';
    if (report.status !== 'draft') return 'This report is locked';
    return null;
  }

  if (ctx.kind === 'drawing') {
    if (isStaffRole(role)) return null;
    const { data: designer } = await supabase.rpc('is_project_member', { p_project_id: ctx.projectId, p_roles: ['architect', 'engineer'] });
    return designer ? null : 'Only the architect or engineer on this project can upload drawings';
  }

  if (ctx.kind === 'legal') {
    // Only the project's owner, the lawyer on this matter, or staff. Read as the user,
    // so row-level security must already let them see the matter.
    if (!isUuid(ctx.matterId)) return 'Missing legal matter';
    const { data: matter } = await supabase
      .from('legal_matters')
      .select('id, project_id, lawyer_profile_id, status')
      .eq('id', ctx.matterId)
      .maybeSingle();
    if (!matter || matter.project_id !== ctx.projectId) return 'Legal matter not found';
    if (matter.status === 'closed') return 'This matter is closed. Ask your lawyer to reopen it before sending more papers.';
    if (isStaffRole(role) || matter.lawyer_profile_id === userId) return null;
    const { data: project } = await supabase.from('projects').select('customer_id').eq('id', ctx.projectId).maybeSingle();
    return project?.customer_id === userId ? null : 'Only the client and the lawyer on this matter can add papers';
  }

  if (ctx.kind === 'attachment') {
    if (!isUuid(ctx.threadId)) return 'Missing conversation';
    const { data: thread } = await supabase.from('threads').select('id, project_id').eq('id', ctx.threadId).maybeSingle();
    if (!thread || thread.project_id !== ctx.projectId) return 'You are not in this conversation';
    const { data: member } = await supabase.rpc('is_thread_member', { p_thread_id: ctx.threadId });
    return member ? null : 'You are not in this conversation';
  }

  // Supporting photos and documents: staff, or the project's owner.
  if (isStaffRole(role)) return null;
  const { data: isOwner } = await supabase.rpc('is_project_customer', { p_project_id: ctx.projectId });
  return isOwner ? null : 'You cannot upload to this project';
}
