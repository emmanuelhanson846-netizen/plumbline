'use client';

import { useActionState } from 'react';
import { applyAsProfessional, type AuthState } from '../../../actions';
import type { SignupRole } from '@/lib/signup-roles';
import { ConfirmBox, ProfessionalFields } from '../signup-form';

export function FinishForm({ role, phone }: { role: SignupRole; phone: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(applyAsProfessional, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="signup_as" value={role} />
      <label className="block">
        <span className="field-label">Phone or WhatsApp</span>
        <input className="input" name="phone" type="tel" autoComplete="tel" required defaultValue={phone} placeholder="+234 803 000 0000" />
      </label>
      <ProfessionalFields role={role} />
      <ConfirmBox role={role} />
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? 'Sending…' : 'Send application'}
      </button>
      <p className="text-center text-xs text-muted">
        We check the registration details you give us with the professional body. See our{' '}
        <a href="/privacy" target="_blank" className="font-semibold text-gold-700 underline">privacy notice</a>.
      </p>
    </form>
  );
}
