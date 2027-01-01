/**
 * Pure decision rules for an ID check, kept separate from Dojah so they can be tested.
 *
 *  verified – live person, face matches the record, name matches the account
 *  review   – it's probably them but something needs a person to look (name differs,
 *             match just under the bar); staff settle it on /app/admin/identity
 *  failed   – not live, face doesn't match, or the record wasn't found; they can retry
 */

export type Outcome = 'verified' | 'review' | 'failed';

/** Dojah: 80+ counts as a match for vNIN selfie checks; photo IDs aren't checked against a
 *  government record, so they need a stronger face match (90+, Dojah's "strong match"). */
export const FACE_PASS = { vnin: 80, photo_id: 90 } as const;
/** Within this many points under the bar, a person reviews instead of a hard fail. */
export const REVIEW_MARGIN = 10;
export const LIVENESS_MIN = 70;

const clean = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((w) => w.length > 1 && !['mr', 'mrs', 'ms', 'miss', 'dr', 'engr', 'barr', 'arc', 'bldr', 'chief'].includes(w));

/** True when the account name contains both the first name and surname on record, in any order. */
export function namesMatch(accountName: string, first?: string | null, surname?: string | null): boolean {
  const mine = new Set(clean(accountName));
  const f = clean(first ?? '');
  const s = clean(surname ?? '');
  if (!f.length || !s.length) return false;
  return f.some((w) => mine.has(w)) && s.some((w) => mine.has(w));
}

export interface Evidence {
  method: 'vnin' | 'photo_id';
  found: boolean;
  livenessPassed: boolean | null;
  livenessProbability: number | null;
  faceConfidence: number | null;
  nameMatches: boolean | null;
}

export function decide(e: Evidence): { outcome: Outcome; reason: string } {
  if (!e.found) {
    return {
      outcome: 'failed',
      reason: e.method === 'vnin'
        ? 'We couldn’t find a record for that virtual NIN. It may have expired (they last 72 hours) — generate a new one and try again.'
        : 'We couldn’t read that ID. Take a clear, well-lit photo of the whole document and try again.',
    };
  }
  if (e.livenessPassed === false || (e.livenessProbability != null && e.livenessProbability < LIVENESS_MIN)) {
    return { outcome: 'failed', reason: 'The selfie didn’t pass the live-person check. Take it yourself, facing the camera in good light, without glasses or a hat.' };
  }
  const bar = FACE_PASS[e.method];
  const face = e.faceConfidence ?? 0;
  if (face < bar - REVIEW_MARGIN) {
    return { outcome: 'failed', reason: 'Your selfie didn’t match the photo on record. Try again in good light, facing the camera.' };
  }
  if (face < bar) {
    return { outcome: 'review', reason: 'Your selfie was a close but not certain match, so our team will check it.' };
  }
  if (e.nameMatches === false) {
    return { outcome: 'review', reason: 'The name on your ID is different from your account name, so our team will check it.' };
  }
  return { outcome: 'verified', reason: 'Identity confirmed.' };
}
