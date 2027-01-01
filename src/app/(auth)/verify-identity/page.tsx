import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ShieldCheck, UserCheck, EyeOff, Clock } from 'lucide-react';
import { AuthShell } from '../auth-shell';
import { getSession, isStaffRole } from '@/lib/auth';
import { kycMode } from '@/lib/kyc/dojah';
import { VerifyFlow } from './verify-flow';

export const metadata: Metadata = { title: 'Confirm it’s you' };
export const dynamic = 'force-dynamic';

export default async function VerifyIdentityPage() {
  const { user, profile, supabase } = await getSession();
  if (!user || !profile) redirect('/login?next=/app');
  if (isStaffRole(profile.role) || profile.identity_status === 'verified') redirect('/app');

  const { data: last } = await supabase
    .from('identity_checks')
    .select('outcome, reason, created_at')
    .eq('profile_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const signOut = (
    <form action="/auth/signout" method="post" className="mt-8 text-center text-sm text-muted">
      Not you, or finishing later?{' '}
      <button className="font-semibold text-navy underline underline-offset-4">Sign out</button>
    </form>
  );
  const points: [typeof ShieldCheck, string][] = [
    [UserCheck, 'Owners know the inspector at their site is who they say'],
    [ShieldCheck, 'Professionals know the owner they work for is real'],
    [EyeOff, 'We don’t keep your virtual NIN or your photos, only the result'],
  ];

  if (profile.identity_status === 'review') {
    return (
      <AuthShell title="We’re checking your ID" subtitle="Your check needs a quick look from our team." heading="Everyone on Plumbline is checked." points={points}>
        <div className="flex gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          <Clock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">With our team</p>
            <p className="mt-1">{last?.reason ?? 'Something in your check needs a person to confirm it.'} We’ll email you when it’s done, usually the same working day.</p>
          </div>
        </div>
        {signOut}
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Confirm it’s you"
      subtitle="Everyone on Plumbline confirms their identity once. It takes about two minutes and uses your phone or laptop camera."
      heading="Everyone on Plumbline is checked."
      points={points}
    >
      <VerifyFlow
        accountName={profile.full_name ?? ''}
        lastFailure={profile.identity_status === 'failed' ? last?.reason ?? null : null}
        testMode={kycMode() === 'test'}
      />
      {signOut}
    </AuthShell>
  );
}
