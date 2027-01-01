import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isStaffRole } from './auth';

/**
 * Of the given legal matters, the ones this user may see papers for: staff, the project's
 * owner, or the matter's lawyer. Row-level security enforces the same rule in the database;
 * this is a second check in the app, so a policy mistake alone can't expose title papers.
 */
export async function visibleMatterIds(supabase: SupabaseClient, matterIds: string[], userId: string, role: string): Promise<Set<string>> {
  if (!matterIds.length) return new Set();
  if (isStaffRole(role)) return new Set(matterIds);
  const { data: ms } = await supabase.from('legal_matters').select('id, project_id, lawyer_profile_id').in('id', matterIds);
  const rows = (ms ?? []) as { id: string; project_id: string; lawyer_profile_id: string }[];
  const projectIds = [...new Set(rows.map((m) => m.project_id))];
  const { data: ps } = projectIds.length ? await supabase.from('projects').select('id, customer_id').in('id', projectIds) : { data: [] };
  const owned = new Set(((ps ?? []) as { id: string; customer_id: string }[]).filter((p) => p.customer_id === userId).map((p) => p.id));
  return new Set(rows.filter((m) => m.lawyer_profile_id === userId || owned.has(m.project_id)).map((m) => m.id));
}

export interface LegalDocView {
  id: string;
  name: string;
  category: string;
  note: string | null;
  mime_type: string | null;
  size_bytes: number;
  sha256: string;
  created_at: string;
  uploader: string;
  mine: boolean;
}

export interface LegalAccessView {
  id: string;
  documentId: string;
  document: string;
  who: string;
  me: boolean;
  action: 'uploaded' | 'opened';
  at: string;
}

export interface LegalMatterFiles {
  docs: LegalDocView[];
  access: LegalAccessView[];
}

/**
 * Documents and their access log for the given legal matters, read AS THE USER,
 * so row-level security limits it to the owner, the matter's lawyer and staff.
 */
export async function loadLegalFiles(supabase: SupabaseClient, requested: string[], meId: string, role: string): Promise<Record<string, LegalMatterFiles>> {
  const out: Record<string, LegalMatterFiles> = Object.fromEntries(requested.map((m) => [m, { docs: [], access: [] }]));
  const allowed = await visibleMatterIds(supabase, requested, meId, role);
  const matterIds = requested.filter((m) => allowed.has(m));
  if (!matterIds.length) return out;

  const { data: docRows } = await supabase
    .from('legal_documents')
    .select('id, matter_id, name, category, note, mime_type, size_bytes, sha256, created_at, uploaded_by')
    .in('matter_id', matterIds)
    .order('created_at', { ascending: false });
  const docs = (docRows ?? []) as (Omit<LegalDocView, 'uploader' | 'mine'> & { matter_id: string; uploaded_by: string })[];

  const docIds = docs.map((d) => d.id);
  const { data: accessRows } = docIds.length
    ? await supabase
        .from('legal_document_access')
        .select('id, document_id, profile_id, action, created_at')
        .in('document_id', docIds)
        .order('created_at', { ascending: false })
    : { data: [] };
  const access = (accessRows ?? []) as { id: number | string; document_id: string; profile_id: string | null; action: 'uploaded' | 'opened'; created_at: string }[];

  const ids = [...new Set([...docs.map((d) => d.uploaded_by), ...access.map((a) => a.profile_id).filter(Boolean) as string[]])];
  const names: Record<string, string> = {};
  if (ids.length) {
    const { data: people } = await supabase.from('profiles').select('id, full_name').in('id', ids);
    for (const p of (people ?? []) as { id: string; full_name: string | null }[]) names[p.id] = p.full_name ?? 'Member';
  }
  const who = (pid: string | null) => (pid ? names[pid] ?? 'Plumbline legal desk' : 'A removed account');

  const docMatter: Record<string, string> = {};
  for (const d of docs) {
    docMatter[d.id] = d.matter_id;
    out[d.matter_id]?.docs.push({
      id: d.id, name: d.name, category: d.category, note: d.note, mime_type: d.mime_type,
      size_bytes: Number(d.size_bytes), sha256: d.sha256, created_at: d.created_at,
      uploader: who(d.uploaded_by), mine: d.uploaded_by === meId,
    });
  }
  const docName = Object.fromEntries(docs.map((d) => [d.id, d.name]));
  for (const a of access) {
    const matter = docMatter[a.document_id];
    if (!matter) continue;
    out[matter].access.push({
      id: String(a.id), documentId: a.document_id, document: docName[a.document_id], who: who(a.profile_id), me: a.profile_id === meId, action: a.action, at: a.created_at,
    });
  }
  return out;
}
