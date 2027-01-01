'use client';

import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient as browserClient } from '@/lib/supabase/client';

const createClient = () => browserClient() as unknown as SupabaseClient;

type Enrol = { id: string; qr: string; secret: string };

/** Sets up an authenticator app, or asks for its code. Uses Supabase Auth's TOTP factors. */
export function TwoStep({ mode }: { mode: 'setup' | 'signin' }) {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [enrol, setEnrol] = useState<Enrol | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [done, setDone] = useState(false);

  useEffect(() => {
    createClient().auth.mfa.listFactors().then(({ data, error: e }) => {
      if (e) setError('Could not load your sign-in settings. Reload the page to try again.');
      setFactorId(data?.totp.find((f) => f.status === 'verified')?.id ?? null);
      setBusy(false);
    });
  }, []);

  async function startSetup() {
    setBusy(true);
    setError('');
    const supabase = createClient();
    // Clear half-finished attempts, or the new one is refused for having the same name.
    const { data: existing } = await supabase.auth.mfa.listFactors();
    for (const f of existing?.all ?? []) if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error: e } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator app' });
    if (e || !data) setError('Could not start the setup. Try again.');
    else setEnrol({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    setBusy(false);
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    const id = enrol?.id ?? factorId;
    if (!id) return;
    setBusy(true);
    setError('');
    const { error: bad } = await createClient().auth.mfa.challengeAndVerify({ factorId: id, code });
    if (bad) { setError('That code didn’t work. Check the newest code in your app and try again.'); setCode(''); setBusy(false); return; }
    if (mode === 'signin') { window.location.assign('/app/admin'); return; }
    setDone(true); setEnrol(null); setFactorId(id); setBusy(false);
  }

  if (mode === 'setup' && (done || (factorId && !enrol))) {
    return <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Two-step sign-in is on. You’ll enter a code from your authenticator app each time you sign in.</p>;
  }
  const asking = enrol || factorId;
  return (
    <div className="space-y-4">
      {!asking && (
        <button type="button" className="btn btn-primary" onClick={startSetup} disabled={busy}>{busy ? 'Loading…' : 'Set up two-step sign-in'}</button>
      )}
      {enrol && (
        <div className="space-y-3 text-sm">
          <p>Scan this with Google Authenticator, Microsoft Authenticator or 1Password, then enter the 6-digit code it shows.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enrol.qr} alt="QR code for your authenticator app" className="h-44 w-44 rounded-lg border border-line bg-white p-2" />
          <p className="text-muted">Can’t scan it? Type this key instead: <code className="break-all font-mono text-ink">{enrol.secret}</code></p>
        </div>
      )}
      {asking && (
        <form onSubmit={confirm} className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="field-label">6-digit code</span>
            <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" className="input w-40 font-mono text-lg tracking-widest" autoFocus required />
          </label>
          <button className="btn btn-primary" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Confirm'}</button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
