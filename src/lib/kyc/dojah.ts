import 'server-only';

/**
 * Dojah identity checks (https://docs.dojah.io).
 *   POST /api/v1/ml/liveness        – is the selfie a live person?
 *   POST /api/v1/kyc/vnin/verify    – virtual NIN record + selfie face match
 *   POST /api/v1/kyc/photoid/verify – photo ID + selfie face match
 *
 * KYC_MODE:
 *   live    – https://api.dojah.io (production)
 *   sandbox – https://sandbox.dojah.io with your sandbox keys (test vNIN AB012345678910YZ)
 *   test    – no network; a pretend result so you can click through locally.
 *             Refused when NODE_ENV is production.
 */

export type KycMode = 'live' | 'sandbox' | 'test';

export function kycMode(): KycMode {
  const m = (process.env.KYC_MODE ?? '').toLowerCase();
  const prod = process.env.NODE_ENV === 'production';
  if (m === 'live' || m === 'sandbox') return m;
  if (m === 'test' && !prod) return 'test';
  // Not configured: pretend locally, refuse in production.
  if (!process.env.DOJAH_SECRET_KEY && !prod) return 'test';
  return 'live';
}

export class KycUnavailable extends Error {}

async function call<T>(path: string, body: Record<string, unknown>): Promise<{ status: number; data: T | null }> {
  const appId = process.env.DOJAH_APP_ID;
  const secret = process.env.DOJAH_SECRET_KEY;
  if (!appId || !secret) throw new KycUnavailable('ID checks are not set up yet (DOJAH_APP_ID / DOJAH_SECRET_KEY).');
  const base = kycMode() === 'sandbox' ? 'https://sandbox.dojah.io' : 'https://api.dojah.io';
  let res: Response;
  try {
    res = await fetch(base + path, {
      method: 'POST',
      headers: { Authorization: secret, AppId: appId, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new KycUnavailable('The ID service didn’t respond. Please try again in a few minutes.');
  }
  if (res.status === 429 || res.status >= 500) {
    throw new KycUnavailable('The ID service is busy or the national ID database is down. Please try again shortly.');
  }
  const data = (await res.json().catch(() => null)) as T | null;
  return { status: res.status, data };
}

/** Removes a `data:image/...;base64,` prefix, as Dojah expects. */
export const stripDataUrl = (s: string) => s.replace(/^data:image\/[a-z+]+;base64,/i, '');

export interface Liveness { passed: boolean | null; probability: number | null }

export async function checkLiveness(selfie: string): Promise<Liveness> {
  if (kycMode() === 'test') return { passed: true, probability: 97 };
  const { status, data } = await call<{ entity?: { liveness?: { liveness_check?: boolean; liveness_probability?: number }; face?: { face_detected?: boolean; multiface_detected?: boolean } } }>(
    '/api/v1/ml/liveness',
    { image: stripDataUrl(selfie) },
  );
  const e = data?.entity;
  if (status >= 400 || !e) return { passed: null, probability: null };
  if (e.face?.face_detected === false || e.face?.multiface_detected) return { passed: false, probability: 0 };
  return { passed: e.liveness?.liveness_check ?? null, probability: e.liveness?.liveness_probability ?? null };
}

export interface RecordMatch {
  found: boolean;
  firstName: string | null;
  surname: string | null;
  faceConfidence: number | null;
  idType: string | null;
}

export async function verifyVnin(vnin: string, selfie: string, accountName: string): Promise<RecordMatch> {
  if (kycMode() === 'test') {
    const [first, ...rest] = accountName.trim().split(/\s+/);
    return { found: true, firstName: first ?? 'Test', surname: rest.at(-1) ?? 'User', faceConfidence: 93.4, idType: 'Virtual NIN (test mode)' };
  }
  const { status, data } = await call<{ entity?: { firstname?: string; surname?: string; selfie_verification?: { confidence_value?: number } } }>(
    '/api/v1/kyc/vnin/verify',
    { vnin, selfie_image: stripDataUrl(selfie) },
  );
  const e = data?.entity;
  if (status >= 400 || !e) return { found: false, firstName: null, surname: null, faceConfidence: null, idType: 'Virtual NIN' };
  return {
    found: true,
    firstName: e.firstname ?? null,
    surname: e.surname ?? null,
    faceConfidence: e.selfie_verification?.confidence_value ?? null,
    idType: 'Virtual NIN',
  };
}

export async function verifyPhotoId(idImage: string, selfie: string, accountName: string): Promise<RecordMatch> {
  const parts = accountName.trim().split(/\s+/);
  const first = parts[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1] : '';
  if (kycMode() === 'test') {
    return { found: true, firstName: first, surname: last || 'User', faceConfidence: 95.1, idType: 'Photo ID (test mode)' };
  }
  const { status, data } = await call<{ entity?: { selfie?: { confidence_value?: number; card_type?: string }; first_name?: { match?: boolean } | string; last_name?: { match?: boolean } | string } }>(
    '/api/v1/kyc/photoid/verify',
    { photoid_image: stripDataUrl(idImage), selfie_image: stripDataUrl(selfie), first_name: first, last_name: last },
  );
  const e = data?.entity;
  if (status >= 400 || !e?.selfie) return { found: false, firstName: null, surname: null, faceConfidence: null, idType: null };
  // Dojah cross-checks the names we send against the ID. When it says they don't match,
  // we report no name so the decision rules send it to review.
  const flag = (v: unknown) => (typeof v === 'object' && v && 'match' in v ? (v as { match?: boolean }).match : undefined);
  const nameOk = flag(e.first_name) !== false && flag(e.last_name) !== false;
  return {
    found: true,
    firstName: nameOk ? first : null,
    surname: nameOk ? last : null,
    faceConfidence: e.selfie.confidence_value ?? null,
    idType: e.selfie.card_type ?? 'Photo ID',
  };
}
