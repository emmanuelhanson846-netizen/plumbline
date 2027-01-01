import Link from 'next/link';
import type { Metadata } from 'next';
import { ChevronRight } from 'lucide-react';
import { AuthShell } from '../auth-shell';
import { SIGNUP_ROLES, type SignupRole } from '@/lib/signup-roles';
import { RoleIcon } from './role-icon';

export const metadata: Metadata = { title: 'Get started' };

function RoleCard({ role, large = false }: { role: SignupRole; large?: boolean }) {
  const r = SIGNUP_ROLES[role];
  return (
    <Link
      href={`/signup/${role}`}
      className={`role-card group relative flex rounded-2xl border border-line bg-white p-5 text-left outline-none hover:border-gold focus-visible:border-navy focus-visible:ring-2 focus-visible:ring-navy/30 ${
        large ? 'items-center gap-5 sm:p-6' : 'gap-4 sm:flex-col'
      }`}
    >
      <span className={`flex shrink-0 items-center justify-center rounded-xl bg-navy text-gold transition-colors group-hover:bg-gold group-hover:text-navy ${large ? 'h-14 w-14' : 'h-12 w-12'}`}>
        <RoleIcon role={role} className={large ? 'h-7 w-7' : 'h-6 w-6'} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2 font-display text-lg font-bold text-navy">
          {r.name}
          <ChevronRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-1 group-hover:text-gold-600" aria-hidden="true" />
        </span>
        <span className="mb-3 mt-1 block text-sm leading-relaxed text-muted">{r.pickerLine}</span>
        <span className={`mt-auto self-start rounded-full px-2.5 py-1 text-xs font-semibold ${r.professional ? 'bg-gold-100 text-gold-700' : 'bg-emerald-50 text-emerald-700'}`}>
          {r.access}
        </span>
      </span>
    </Link>
  );
}

export default function SignupChooser() {
  return (
    <AuthShell wide title="How will you use Plumbline?" subtitle="Choose what fits you and we’ll show the right sign-up form next.">
      <section aria-labelledby="for-owners">
        <h2 id="for-owners" className="mb-3 text-sm font-semibold text-ink">I’m building or buying property</h2>
        <RoleCard role="client" large />
      </section>

      <section aria-labelledby="for-pros" className="mt-8">
        <h2 id="for-pros" className="text-sm font-semibold text-ink">I’m a professional and want to work with Plumbline</h2>
        <p className="mb-3 mt-0.5 text-xs text-muted">We check every professional’s registration and references before they take on work.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <RoleCard role="inspector" />
          <RoleCard role="engineer" />
          <RoleCard role="lawyer" />
          <RoleCard role="architect" />
        </div>
      </section>

      <p className="mt-8 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-navy underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
