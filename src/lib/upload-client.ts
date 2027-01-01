'use client';

import { createClient } from './supabase/client';

export interface UploadMeta {
  kind: 'evidence' | 'document' | 'drawing' | 'attachment' | 'legal';
  threadId?: string | null;
  /** Legal documents: the matter, and the privacy-notice version the person accepted. */
  matterId?: string | null;
  privacyNoticeVersion?: string;
  discipline?: string;
  notes?: string;
  projectId: string;
  visitId?: string | null;
  reportId?: string | null;
  source?: 'in_app' | 'supporting';
  latitude?: number | null;
  longitude?: number | null;
  accuracy?: number | null;
  caption?: string;
  name?: string;
  category?: string;
}

/** Shrinks large photos before upload (saves mobile data on site). Videos pass through. */
export async function compressImage(file: File, maxSide = 1920, quality = 0.85): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg', lastModified: file.lastModified });
  } catch {
    return file;
  }
}

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Upload failed');
  return data;
}

/** sign -> direct upload to storage -> server hashes and records. */
export async function uploadFile(file: File, meta: UploadMeta) {
  const sign = await postJson('/api/uploads/sign', {
    ...meta,
    fileName: file.name,
    contentType: file.type,
    size: file.size,
  });
  const supabase = createClient();
  const { error } = await supabase.storage.from(sign.bucket).uploadToSignedUrl(sign.path, sign.token, file, {
    contentType: file.type,
  });
  if (error) throw new Error('Upload failed. Check your connection and try again.');
  return postJson('/api/uploads/finalize', {
    ...meta,
    path: sign.path,
    contentType: file.type,
    deviceCapturedAt: new Date(file.lastModified || Date.now()).toISOString(),
  });
}
