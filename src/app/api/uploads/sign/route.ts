import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { getSession } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { BUCKET, MAX_BYTES, allowedType, authorizeUpload, folderFor, kindOf, type UploadContext } from '@/lib/uploads';
import { PRIVACY_NOTICE_VERSION } from '@/lib/privacy';

export const runtime = 'nodejs';

/** Step 1: check access and hand the browser a one-time upload URL. */
export async function POST(request: Request) {
  const { supabase, user, profile } = await getSession();
  if (!user || !profile) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Bad request' }, { status: 400 });

  const ctx: UploadContext = {
    kind: kindOf(body.kind),
    projectId: body.projectId,
    visitId: body.visitId ?? null,
    reportId: body.reportId ?? null,
    source: body.source === 'in_app' ? 'in_app' : 'supporting',
    threadId: body.threadId ?? null,
    matterId: body.matterId ?? null,
  };
  const contentType = String(body.contentType ?? '');
  const size = Number(body.size ?? 0);

  if (ctx.kind === 'legal' && body.privacyNoticeVersion !== PRIVACY_NOTICE_VERSION) {
    return NextResponse.json({ error: 'Please read and accept the privacy notice before sending papers' }, { status: 400 });
  }
  if (!allowedType(ctx.kind, contentType)) {
    return NextResponse.json(
      { error: ctx.kind === 'legal' ? 'Send a PDF, a photo (JPG, PNG, WebP) or a Word file' : 'This file type is not allowed' },
      { status: 415 },
    );
  }
  if (!size || size > MAX_BYTES[ctx.kind]) {
    return NextResponse.json({ error: 'File is too large' }, { status: 413 });
  }

  const denied = await authorizeUpload(supabase, user.id, profile.role, ctx);
  if (denied) return NextResponse.json({ error: denied }, { status: 403 });

  const ext = (String(body.fileName ?? '').split('.').pop() ?? 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
  const path = `${folderFor(ctx)}${randomUUID()}.${ext}`;
  const bucket = BUCKET[ctx.kind];

  const admin = createAdminClient();
  const { data, error } = await admin.storage.from(bucket).createSignedUploadUrl(path);
  if (error || !data) return NextResponse.json({ error: 'Could not prepare upload' }, { status: 500 });

  return NextResponse.json({ bucket, path: data.path, token: data.token });
}
