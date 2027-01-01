import { NextResponse } from 'next/server';
import { getSession, isStaffRole } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkLiveness, kycMode, KycUnavailable, verifyPhotoId, verifyVnin } from '@/lib/kyc/dojah';
import { decide, namesMatch } from '@/lib/kyc/decide';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Failed attempts allowed per 24 hours. Each attempt is a paid Dojah call. */
const MAX_FAILED_PER_DAY = 5;
const VNIN = /^[A-Z]{2}\d{12}[A-Z]{2}$/;
const IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const { user, profile } = await getSession();
  if (!user || !profile) return fail(401, 'Sign in first.');
  if (isStaffRole(profile.role)) return fail(400, 'Staff accounts don’t need an ID check.');
  if (profile.identity_status === 'verified') return fail(409, 'Your identity is already confirmed.');
  if (profile.identity_status === 'review') return fail(409, 'Your last check is with our team. We’ll email you when it’s done.');

  let body: { method?: string; vnin?: string; selfie?: string; idImage?: string; consent?: boolean };
  try {
    body = await request.json();
  } catch {
    return fail(400, 'Something went wrong sending your photos. Please try again.');
  }
  const method = body.method === 'photo_id' ? 'photo_id' : body.method === 'vnin' ? 'vnin' : null;
  if (!method) return fail(400, 'Choose virtual NIN or photo ID.');
  if (body.consent !== true) return fail(400, 'Tick the box to agree to the ID check.');
  const selfie = String(body.selfie ?? '');
  if (!IMAGE.test(selfie) || selfie.length > 2_000_000) return fail(400, 'Take your selfie again.');
  const vnin = String(body.vnin ?? '').toUpperCase().replace(/\s/g, '');
  if (method === 'vnin' && !VNIN.test(vnin)) return fail(400, 'Enter your 16-character virtual NIN, for example AB012345678910YZ.');
  const idImage = String(body.idImage ?? '');
  if (method === 'photo_id' && (!IMAGE.test(idImage) || idImage.length > 4_000_000)) return fail(400, 'Add a clear photo of your ID.');

  const admin = createAdminClient();
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await admin
    .from('identity_checks')
    .select('id', { count: 'exact', head: true })
    .eq('profile_id', profile.id)
    .eq('outcome', 'failed')
    .gte('created_at', since);
  const failedToday = count ?? 0;
  if (failedToday >= MAX_FAILED_PER_DAY) {
    return fail(429, 'You’ve reached today’s limit of ID attempts. Try again tomorrow, or contact us and we’ll help.');
  }

  const accountName = profile.full_name ?? '';
  let result;
  let liveness;
  try {
    liveness = await checkLiveness(selfie);
    result =
      liveness.passed === false
        ? null
        : method === 'vnin'
          ? await verifyVnin(vnin, selfie, accountName)
          : await verifyPhotoId(idImage, selfie, accountName);
  } catch (e) {
    if (e instanceof KycUnavailable) return fail(503, e.message);
    throw e;
  }

  const nameMatches = result?.found ? namesMatch(accountName, result.firstName, result.surname) : null;
  const { outcome, reason } = decide({
    method,
    found: result ? result.found : true, // liveness failure is reported by decide()
    livenessPassed: liveness.passed,
    livenessProbability: liveness.probability,
    faceConfidence: result?.faceConfidence ?? null,
    nameMatches,
  });

  const testMode = kycMode() === 'test';
  const { error: insertError } = await admin.from('identity_checks').insert({
    profile_id: profile.id,
    method,
    outcome,
    face_confidence: result?.faceConfidence ?? null,
    liveness_passed: liveness.passed,
    liveness_probability: liveness.probability,
    name_on_record: method === 'vnin' && result?.found ? [result.firstName, result.surname].filter(Boolean).join(' ') || null : null,
    name_matches: nameMatches,
    id_type: result?.idType ?? null,
    reason,
    consent_at: new Date().toISOString(),
    test_mode: testMode,
  });
  if (insertError) return fail(500, 'We couldn’t save your result. Please try again.');

  if (outcome !== 'failed') {
    await admin
      .from('profiles')
      .update({ identity_status: outcome, identity_verified_at: outcome === 'verified' ? new Date().toISOString() : null })
      .eq('id', profile.id);
  } else {
    await admin.from('profiles').update({ identity_status: 'failed' }).eq('id', profile.id);
  }

  return NextResponse.json({
    outcome,
    reason,
    attemptsLeft: outcome === 'failed' ? Math.max(0, MAX_FAILED_PER_DAY - failedToday - 1) : null,
    testMode,
  });
}
