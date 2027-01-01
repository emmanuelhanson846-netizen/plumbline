import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BadgeCheck, ClipboardCheck, Users, ShieldCheck, MapPin, Lock } from 'lucide-react';
import { AuthShell } from '../../auth-shell';
import { SIGNUP_ORDER, SIGNUP_ROLES, isSignupRole } from '@/lib/signup-roles';
import { RoleIcon } from '../role-icon';
import { SignupForm } from './signup-form';
import { GoogleButton, OrDivider } from '@/components/auth/google-button';

export function generateStaticParams() {
  return SIGNUP_ORDER.map((role) => ({ role }));
}

export async function generateMetadata({ params }: { params: Promise<{ role: string }> }): Promise<Metadata> {
  const { role } = await params;
  return { title: isSignupRole(role) ? `Sign up as ${SIGNUP_ROLES[role].article} ${SIGNUP_ROLES[role].name.toLowerCase()}` : 'Get started' };
}

export default async function SignupAsPage({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params;
  if (!isSignupRole(role)) notFound();
  const r = SIGNUP_ROLES[role];

  const chosen = (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-3 py-2.5">
      <span className="flex items-center gap-2.5 text-sm">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy text-gold">
          <RoleIcon role={role} className="h-4 w-4" />
        </span>
        <span>
          Signing up as <b className="text-navy">{r.article} {r.name.toLowerCase()}</b>
        </span>
      </span>
      <Link href="/signup" className="text-sm font-semibold text-gold-600 hover:underline">
        Change
      </Link>
    </div>
  );

  return (
    <AuthShell
      title={r.professional ? `Apply as ${r.article} ${r.name.toLowerCase()}` : 'Create your account'}
      subtitle={r.subtitle}
      above={chosen}
      heading={r.professional ? 'Work for owners, with evidence that holds up.' : undefined}
      points={
        r.professional
          ? [
              [ShieldCheck, 'Join a small, checked network of professionals in Uyo'],
              [ClipboardCheck, 'Every job is assigned and recorded in the Plumbline app'],
              [MapPin, 'Site evidence is time-stamped and GPS-checked for you'],
              [Lock, 'Your work is locked on submission, so it can’t be disputed'],
            ]
          : undefined
      }
    >
      <GoogleButton signupAs={role} label={r.professional ? 'Apply with Google' : 'Sign up with Google'} />
      {r.professional && (
        <p className="mt-2 text-center text-xs text-muted">You’ll add your registration details after choosing your Google account.</p>
      )}
      <OrDivider />
      <SignupForm role={role} />

      {r.checks && (
        <div className="mt-6 rounded-xl bg-white p-4 text-sm ring-1 ring-line">
          <p className="flex items-center gap-2 font-semibold text-navy">
            <BadgeCheck className="h-4 w-4 text-gold-600" /> What we check before you start
          </p>
          <ul className="mt-2 space-y-1 text-muted">
            {r.checks.map((c) => (
              <li key={c} className="flex gap-2"><Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-600" aria-hidden="true" /> {c}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-navy underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
