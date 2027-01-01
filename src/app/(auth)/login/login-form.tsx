'use client';

import { useActionState } from 'react';
import { signIn, type AuthState } from '../actions';

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="field-label">Email</span>
        <input className="input" type="email" name="email" autoComplete="email" required />
      </label>
      <label className="block">
        <span className="field-label">Password</span>
        <input className="input" type="password" name="password" autoComplete="current-password" required />
      </label>
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
