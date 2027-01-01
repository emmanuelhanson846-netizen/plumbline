import { redirect } from 'next/navigation';
import { isStaffRole, requireUser } from '@/lib/auth';
import { usingMock } from '@/lib/dev-mock/enabled';
import { TwoStep } from '@/components/admin/two-step';

export const metadata = { title: 'Two-step sign-in' };
export const dynamic = 'force-dynamic';

export default async function TwoStepPage() {
  const { supabase, profile } = await requireUser();
  if (usingMock() || !isStaffRole(profile.role)) redirect('/app');
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (data?.currentLevel === 'aal2') redirect('/app/admin');
  const hasApp = data?.nextLevel === 'aal2';
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="card w-full max-w-md p-8">
        <h1 className="text-xl font-bold text-navy">Two-step sign-in</h1>
        <p className="mb-5 mt-2 text-sm text-muted">{hasApp ? 'Enter the code from your authenticator app to open the admin section.' : 'Staff accounts need an authenticator app. It takes about a minute to set up.'}</p>
        <TwoStep mode="signin" />
        <form action="/auth/signout" method="post" className="mt-6"><button className="text-sm text-muted hover:text-ink">Sign out</button></form>
      </div>
    </main>
  );
}
