import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { isUuid } from '@/lib/uploads';
import { visibleMatterIds } from '@/lib/legal';

export const runtime = 'nodejs';

/**
 * Opens a private file. The row is read AS THE USER, so row-level security decides
 * whether they may see it; only then is a 2-minute signed link issued.
 */
export async function GET(request: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const TABLES: Record<string, [string, string, string]> = {
    evidence: ['media', 'storage_path', 'evidence'],
    document: ['documents', 'storage_path', 'documents'],
    drawing: ['drawings', 'storage_path', 'drawings'],
    attachment: ['messages', 'attachment_path', 'attachments'],
    legal: ['legal_documents', 'storage_path', 'legal'],
  };
  if (!isUuid(id) || !TABLES[kind]) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const { supabase, user, profile } = await getSession();
  if (!user || !profile) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const legal = kind === 'legal';
  const [table, column, bucket] = TABLES[kind];
  const { data: row } = await supabase.from(table).select(legal ? `${column}, matter_id` : column).eq('id', id).maybeSingle();
  const path = (row as Record<string, string | null> | null)?.[column];
  if (!path) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  // Legal papers: a second check in the app on top of row-level security.
  if (legal) {
    const matterId = (row as unknown as { matter_id: string }).matter_id;
    if (!(await visibleMatterIds(supabase, [matterId], user.id, profile.role)).has(matterId)) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
  }
  const admin = createAdminClient();
  // Legal papers get a shorter link and every opening is recorded for the client to see.
  const { data, error } = await admin.storage.from(bucket).createSignedUrl(path, legal ? 60 : 120);
  if (error || !data) return NextResponse.json({ error: 'Could not open file' }, { status: 500 });
  if (legal) await admin.from('legal_document_access').insert({ document_id: id, profile_id: user.id, action: 'opened' });

  // Real Supabase returns an absolute https URL; the local mock returns a relative
  // placeholder path, which NextResponse.redirect needs resolved against the request.
  const target = /^https?:\/\//.test(data.signedUrl) ? data.signedUrl : new URL(data.signedUrl, request.url).toString();
  const res = NextResponse.redirect(target, { status: 302 });
  res.headers.set('Cache-Control', legal ? 'private, no-store' : 'private, max-age=60');
  if (legal) res.headers.set('Referrer-Policy', 'no-referrer');
  return res;
}
