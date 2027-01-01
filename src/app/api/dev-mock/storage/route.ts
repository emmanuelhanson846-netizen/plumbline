import { NextResponse } from 'next/server';
import { usingMock } from '@/lib/dev-mock/enabled';
import { mockFiles } from '@/lib/dev-mock/store';

export const runtime = 'nodejs';

/**
 * DEV-ONLY stand-in for Supabase Storage when running without a backend.
 * PUT stores an uploaded file in the dev server's memory; GET serves it back.
 * Returns 404 unless the no-backend mock is on (never in production).
 */
const MAX = 50 * 1024 * 1024;

function keyFrom(request: Request): string | null {
  const key = new URL(request.url).searchParams.get('key') ?? '';
  return key && key.length < 400 && !key.includes('..') && /^[\w-]+\/[\w./-]+$/.test(key) ? key : null;
}

export async function PUT(request: Request) {
  if (!usingMock()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const key = keyFrom(request);
  if (!key) return NextResponse.json({ error: 'Bad key' }, { status: 400 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length || bytes.length > MAX) return NextResponse.json({ error: 'Bad size' }, { status: 413 });
  mockFiles.set(key, { bytes, type: request.headers.get('content-type') || 'application/octet-stream' });
  return NextResponse.json({ ok: true });
}

export async function GET(request: Request) {
  if (!usingMock()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const key = keyFrom(request);
  const file = key ? mockFiles.get(key) : undefined;
  if (!file) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const headers: Record<string, string> = {
    'Content-Type': file.type,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  // Sandbox anything that could run script (e.g. an uploaded SVG); Chrome won't show PDFs sandboxed.
  if (file.type !== 'application/pdf') headers['Content-Security-Policy'] = 'sandbox';
  return new Response(file.bytes as BodyInit, { headers });
}
