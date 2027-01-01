import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { getSession } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { distanceMeters } from '@/lib/geo';
import { BUCKET, LEGAL_CATEGORIES, MAX_BYTES, allowedType, authorizeUpload, contentMatchesType, folderFor, kindOf, type UploadContext } from '@/lib/uploads';
import { PRIVACY_NOTICE_VERSION } from '@/lib/privacy';

export const runtime = 'nodejs';
export const maxDuration = 60;

const numOrNull = (v: unknown) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

const DOC_CATEGORIES = ['drawing', 'title', 'contract', 'permit', 'receipt', 'report', 'other'];

/**
 * Step 2: after the browser uploads, the SERVER downloads the file, computes its SHA-256
 * fingerprint and writes the record with server time. Clients cannot supply the hash or time.
 */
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
  const path = String(body.path ?? '');
  if (ctx.kind === 'legal' && body.privacyNoticeVersion !== PRIVACY_NOTICE_VERSION) {
    return NextResponse.json({ error: 'Please read and accept the privacy notice before sending papers' }, { status: 400 });
  }

  const denied = await authorizeUpload(supabase, user.id, profile.role, ctx);
  if (denied) return NextResponse.json({ error: denied }, { status: 403 });
  if (!path.startsWith(folderFor(ctx)) || path.includes('..')) {
    return NextResponse.json({ error: 'Upload does not match this project' }, { status: 400 });
  }

  const admin = createAdminClient();
  const bucket = BUCKET[ctx.kind];
  const { data: blob, error: dlError } = await admin.storage.from(bucket).download(path);
  if (dlError || !blob) return NextResponse.json({ error: 'Uploaded file not found' }, { status: 404 });
  if (blob.size > MAX_BYTES[ctx.kind]) {
    await admin.storage.from(bucket).remove([path]);
    return NextResponse.json({ error: 'File is too large' }, { status: 413 });
  }

  const bytes = Buffer.from(await blob.arrayBuffer());
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const mimeType = blob.type || String(body.contentType ?? '') || null;

  if (ctx.kind === 'drawing') {
    const disciplines = ['architectural', 'structural', 'mechanical', 'electrical', 'other'];
    const { data, error } = await admin
      .from('drawings')
      .insert({
        project_id: ctx.projectId,
        title: String(body.name ?? '').trim().slice(0, 120) || 'Drawing',
        discipline: disciplines.includes(body.discipline) ? body.discipline : 'architectural',
        notes: String(body.notes ?? '').trim().slice(0, 1000) || null,
        storage_path: path,
        mime_type: mimeType,
        size_bytes: bytes.length,
        sha256,
        uploaded_by: user.id,
      })
      .select('id, title, revision, sha256, created_at')
      .single();
    if (error) return NextResponse.json({ error: 'Could not save drawing' }, { status: 500 });
    await admin.from('activity').insert({
      project_id: ctx.projectId, actor_id: user.id, kind: 'drawing',
      message: `${data.title} revision ${data.revision} shared for the owner’s approval`,
    });
    return NextResponse.json(data);
  }

  if (ctx.kind === 'legal') {
    const declared = String(body.contentType ?? '');
    const type = allowedType('legal', declared) ? declared : mimeType ?? '';
    if (!allowedType('legal', type) || !contentMatchesType(type, bytes)) {
      await admin.storage.from(bucket).remove([path]);
      return NextResponse.json({ error: 'That file isn’t a readable PDF, photo or Word document' }, { status: 415 });
    }
    const category = (LEGAL_CATEGORIES as readonly string[]).includes(body.category) ? body.category : 'other';
    const { data, error } = await admin
      .from('legal_documents')
      .insert({
        matter_id: ctx.matterId,
        project_id: ctx.projectId,
        name: String(body.name ?? '').trim().slice(0, 160) || 'Document',
        category,
        note: String(body.notes ?? '').trim().slice(0, 500) || null,
        storage_path: path,
        mime_type: type,
        size_bytes: bytes.length,
        sha256,
        uploaded_by: user.id,
        privacy_notice_version: PRIVACY_NOTICE_VERSION,
      })
      .select('id, name, category, sha256, created_at')
      .single();
    if (error || !data) {
      await admin.storage.from(bucket).remove([path]);
      return NextResponse.json({ error: 'Could not save the document' }, { status: 500 });
    }
    await admin.from('legal_document_access').insert({ document_id: data.id, profile_id: user.id, action: 'uploaded' });
    return NextResponse.json(data);
  }

  if (ctx.kind === 'attachment') {
    const { data, error } = await admin
      .from('messages')
      .insert({
        thread_id: ctx.threadId,
        sender_id: user.id,
        body: String(body.caption ?? '').trim().slice(0, 4000),
        attachment_path: path,
        attachment_name: String(body.name ?? '').trim().slice(0, 160) || 'File',
        attachment_mime: mimeType,
        attachment_size: bytes.length,
        attachment_sha256: sha256,
      })
      .select('id, created_at')
      .single();
    if (error) return NextResponse.json({ error: 'Could not share the file' }, { status: 500 });
    return NextResponse.json(data);
  }

  if (ctx.kind === 'document') {
    const name = String(body.name ?? '').trim().slice(0, 160) || 'Document';
    const category = DOC_CATEGORIES.includes(body.category) ? body.category : 'other';
    const { data, error } = await admin
      .from('documents')
      .insert({
        project_id: ctx.projectId,
        name,
        category,
        storage_path: path,
        mime_type: mimeType,
        size_bytes: bytes.length,
        sha256,
        uploaded_by: user.id,
      })
      .select('id, name, category, sha256, created_at')
      .single();
    if (error) return NextResponse.json({ error: 'Could not save document' }, { status: 500 });
    return NextResponse.json(data);
  }

  // Evidence: compare the phone's GPS position with the site pin.
  const latitude = numOrNull(body.latitude);
  const longitude = numOrNull(body.longitude);
  const accuracy = numOrNull(body.accuracy);
  let distance: number | null = null;
  let offSite = false;
  const { data: project } = await admin.from('projects').select('latitude, longitude').eq('id', ctx.projectId).single();
  if (project?.latitude != null && project?.longitude != null && latitude != null && longitude != null) {
    distance = Math.round(distanceMeters(project.latitude, project.longitude, latitude, longitude));
    offSite = distance > (Number(process.env.GEOFENCE_METERS) || 250);
  }
  const captured = body.deviceCapturedAt ? new Date(body.deviceCapturedAt) : null;

  const { data, error } = await admin
    .from('media')
    .insert({
      project_id: ctx.projectId,
      visit_id: ctx.source === 'in_app' ? ctx.visitId : null,
      report_id: ctx.source === 'in_app' ? ctx.reportId : null,
      storage_path: path,
      mime_type: mimeType,
      size_bytes: bytes.length,
      sha256,
      source: ctx.source,
      device_captured_at: captured && !Number.isNaN(captured.getTime()) ? captured.toISOString() : null,
      latitude,
      longitude,
      accuracy_m: accuracy,
      distance_from_site_m: distance,
      off_site: offSite,
      caption: String(body.caption ?? '').trim().slice(0, 200) || null,
      uploaded_by: user.id,
    })
    .select('*')
    .single();
  if (error) return NextResponse.json({ error: error.message.includes('locked') ? 'This report is locked' : 'Could not save evidence' }, { status: 500 });
  return NextResponse.json(data);
}
