'use client';

import { useActionState } from 'react';
import { MailCheck } from 'lucide-react';
import { signUp, type AuthState } from '../../actions';
import { SIGNUP_ROLES, type SignupRole } from '@/lib/signup-roles';
import { LogoWaterFill } from '@/components/ui/logo-fill';

export function SignupForm({ role }: { role: SignupRole }) {
  const r = SIGNUP_ROLES[role];
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});

  if (state.message) {
    // Account made, email still to confirm: the logo fills with water, then the next step appears.
    return (
      <div role="status" className="card px-6 py-8 text-center">
        <LogoWaterFill tone="light" duration={2.2} className="mx-auto h-28 w-auto" label="Plumbline logo filling with water" />
        <p className="lf-text mt-6 flex items-center justify-center gap-2 text-lg font-bold text-navy" style={{ animationDelay: '2s' }}>
          <MailCheck className="h-5 w-5 text-emerald-600" /> Account created
        </p>
        <p className="lf-text mx-auto mt-2 max-w-xs text-sm text-muted" style={{ animationDelay: '2.2s' }}>
          {state.message}
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="signup_as" value={role} />
      <label className="block">
        <span className="field-label">Full name</span>
        <input className="input" name="full_name" autoComplete="name" required />
      </label>
      <label className="block">
        <span className="field-label">Email</span>
        <input className="input" type="email" name="email" autoComplete="email" required />
      </label>
      <label className="block">
        <span className="field-label">{r.professional ? 'Phone or WhatsApp' : 'Phone or WhatsApp (optional)'}</span>
        <input
          className="input"
          name="phone"
          type="tel"
          autoComplete="tel"
          required={r.professional}
          placeholder={r.professional ? '+234 803 000 0000' : '+44 7700 900000'}
        />
      </label>

      {r.professional && <ProfessionalFields role={role} />}

      <label className="block">
        <span className="field-label">Password</span>
        <input className="input" type="password" name="password" autoComplete="new-password" minLength={10} required />
        <span className="mt-1 block text-xs text-muted">At least 10 characters.</span>
      </label>

      {r.professional && <ConfirmBox role={role} />}

      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? 'Creating account…' : r.professional ? 'Create account and apply' : 'Create account'}
      </button>
      <p className="text-center text-xs text-muted">
        By creating an account you confirm you’ve read our{' '}
        <a href="/privacy" target="_blank" className="font-semibold text-gold-700 underline">privacy notice</a>, which explains how we use your details.
      </p>
    </form>
  );
}

/** Registration details asked of inspectors, lawyers and architects. */
export function ProfessionalFields({ role }: { role: SignupRole }) {
  const r = SIGNUP_ROLES[role];
  const bodies = r.bodies ?? [];
  return (
    <fieldset className="space-y-4 rounded-xl border border-line bg-white p-4">
      <legend className="px-1 text-sm font-semibold text-navy">Your registration</legend>
      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <label className="block">
          <span className="field-label">Body</span>
          {bodies.length > 1 ? (
            <select className="input" name="registration_body" required defaultValue="">
              <option value="" disabled>Choose</option>
              {bodies.map((b) => <option key={b}>{b}</option>)}
            </select>
          ) : (
            <input className="input bg-ivory" value={bodies[0]} readOnly aria-readonly="true" tabIndex={-1} size={6} />
          )}
        </label>
        <label className="block">
          <span className="field-label">{r.numberLabel}</span>
          <input className="input" name="registration_number" required minLength={3} autoComplete="off" />
        </label>
      </div>
      <label className="block">
        <span className="field-label">{r.companyLabel}</span>
        <input className="input" name="company" autoComplete="organization" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="field-label">Where you’re based</span>
          <input className="input" name="city" defaultValue="Uyo" autoComplete="address-level2" />
        </label>
        <label className="block">
          <span className="field-label">Years of experience</span>
          <input className="input" name="years_experience" type="number" min={0} max={70} inputMode="numeric" />
        </label>
      </div>
    </fieldset>
  );
}

export function ConfirmBox({ role }: { role: SignupRole }) {
  const bodies = SIGNUP_ROLES[role].bodies ?? [];
  return (
    <label className="flex items-start gap-3 text-sm text-muted">
      <input type="checkbox" name="confirm" value="yes" required className="mt-1 h-4 w-4 accent-[#142B3B]" />
      <span>
        These details are true, and Plumbline may check them with {bodies.join(' or ')} and my references.
        {role === 'inspector' && ' I’ll declare any link to a contractor before each visit.'}
      </span>
    </label>
  );
}
