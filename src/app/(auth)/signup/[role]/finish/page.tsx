import Link from 'next/link';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BadgeCheck, ShieldCheck, ClipboardCheck, MapPin, Lock } from 'lucide-react';
import { AuthShell } from '../../../auth-shell';
import { getSession } from '@/lib/auth';
import { getMyApplication } from '@/lib/applications';
import { SIGNUP_ROLES, isSignupRole } from '@/lib/signup-roles';
import { FinishForm } from './finish-form';

export const metadata: Metadata = { title: 'Finish your application' };
export const dynamic = 'force-dynamic';

/** After Google sign-up: professionals add the registration details Google can't provide. */
export default async function FinishApplicationPage({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params;
  if (!isSignupRole(role)) redirect('/signup');
  const { user, profile } = await getSession();
  if (!user || !profile) redirect(`/signup/${role}`);
  const r = SIGNUP_ROLES[role];
  if (!r.professional || profile.role !== 'customer') redirect('/app');
  if (await getMyApplication()) redirect('/app/application');

  const who = (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5 text-sm">
      {profile.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.avatar_url} alt="" className="h-8 w-8 rounded-full" referrerPolicy="no-referrer" />
      ) : (
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-gold">
          {(profile.full_name ?? '?').slice(0, 1).toUpperCase()}
        </span>
      )}
      <span className="min-w-0">
        <b className="block truncate text-navy">{profile.full_name}</b>
        <span className="block truncate text-xs text-muted">Google account · {profile.email}</span>
      </span>
    </div>
  );

  return (
    <AuthShell
      above={who}
      title={`Finish your ${r.name.toLowerCase()} application`}
      subtitle="Your Google account is connected. Add your registration so our team can check it."
      heading="Work for owners, with evidence that holds up."
      points={[
        [ShieldCheck, 'Join a small, checked network of professionals in Uyo'],
        [ClipboardCheck, 'Every job is assigned and recorded in the Plumbline app'],
        [MapPin, 'Site evidence is time-stamped and GPS-checked for you'],
        [Lock, 'Your work is locked on submission, so it can’t be disputed'],
      ]}
    >
      <FinishForm role={role} phone={profile.phone ?? ''} />
      {r.checks && (
        <div className="mt-6 rounded-xl bg-white p-4 text-sm ring-1 ring-line">
          <p className="flex items-center gap-2 font-semibold text-navy">
            <BadgeCheck className="h-4 w-4 text-gold-600" /> What we check before you start
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
            {r.checks.map((c) => <li key={c}>{c}</li>)}
          </ul>
        </div>
      )}
      <p className="mt-6 text-center text-sm text-muted">
        Only here to build or buy?{' '}
        <Link href="/app" className="font-semibold text-navy underline underline-offset-4">
          Use your account as a client
        </Link>
      </p>
    </AuthShell>
  );
}
