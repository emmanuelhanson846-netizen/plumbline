import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';
import { back } from './actions';
import { can, type Permission } from './permissions';
import { usingMock } from './dev-mock/enabled';
import type { Profile, Role } from './types';

export const isStaffRole = (role?: string | null) => role === 'ops' || role === 'admin';

/** The signed-in user and profile, once per request. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null as Profile | null };
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, role, staff_role, suspended_at, avatar_url, identity_status')
    .eq('id', user.id)
    .single();
  return { supabase, user, profile: (profile as Profile | null) ?? null };
});

export async function requireUser() {
  const session = await getSession();
  if (!session.user || !session.profile) redirect('/login');
  if (session.profile.suspended_at) redirect('/suspended');
  return { supabase: session.supabase, user: session.user, profile: session.profile };
}

export async function requireRole(roles: Role[]) {
  const session = await requireUser();
  if (!roles.includes(session.profile.role)) redirect('/app');
  return session;
}

/**
 * Two-step sign-in: staff who have set up an authenticator app must enter its code before
 * they reach the admin section. With STAFF_TWO_STEP=required, staff must set one up first.
 * The database applies the same rule (is_active_account() in migration 0009).
 */
const requireSecondStep = cache(async () => {
  if (usingMock()) return;
  const { supabase } = await getSession();
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (data?.currentLevel === 'aal2') return;
  if (data?.nextLevel === 'aal2' || process.env.STAFF_TWO_STEP === 'required') redirect('/two-step');
});

export async function requireStaff() {
  const session = await requireRole(['ops', 'admin']);
  await requireSecondStep();
  return session;
}

/** For pages: staff whose job includes this permission; others go back to the overview. */
export async function requirePermission(...perms: Permission[]) {
  const session = await requireStaff();
  if (!perms.some((p) => can(session.profile, p))) {
    redirect('/app/admin?error=' + encodeURIComponent('Your staff role doesn’t include that page. Ask an admin if you need it.'));
  }
  return session;
}

/** For server actions: same check, but answers on the page the form came from. */
export async function staffAction(returnTo: string, ...perms: Permission[]) {
  const session = await requireStaff();
  if (!perms.some((p) => can(session.profile, p))) back(returnTo, { error: 'Your staff role can’t do that. Ask an admin if you need it.' });
  return session;
}
