'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, AlertCircle, Smartphone, IdCard, ImagePlus } from 'lucide-react';
import { SelfieCamera, fileToJpeg } from './selfie-camera';

type Method = 'vnin' | 'photo_id';
type Result = { outcome: 'verified' | 'review' | 'failed'; reason: string; attemptsLeft: number | null };

export function VerifyFlow({ accountName, lastFailure, testMode }: { accountName: string; lastFailure: string | null; testMode: boolean }) {
  const router = useRouter();
  const [method, setMethod] = useState<Method>('vnin');
  const [vnin, setVnin] = useState('');
  const [idImage, setIdImage] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const vninClean = vnin.toUpperCase().replace(/\s/g, '');
  const vninOk = /^[A-Z]{2}\d{12}[A-Z]{2}$/.test(vninClean);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (method === 'vnin' && !vninOk) return setError('Enter your 16-character virtual NIN, for example AB012345678910YZ.');
    if (method === 'photo_id' && !idImage) return setError('Add a photo of your ID.');
    if (!selfie) return setError('Take your selfie.');
    if (!consent) return setError('Tick the box to agree to the ID check.');
    setBusy(true);
    try {
      const res = await fetch('/api/kyc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method, vnin: vninClean, idImage, selfie, consent }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong. Please try again.');
      } else {
        setResult(data as Result);
        if (data.outcome === 'failed') setSelfie(null);
        if (data.outcome === 'verified') setTimeout(() => router.replace('/app'), 1600);
        if (data.outcome === 'review') setTimeout(() => router.refresh(), 2500);
      }
    } catch {
      setError('We couldn’t reach Plumbline. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  if (result?.outcome === 'verified') {
    return (
      <div role="status" className="rounded-xl bg-emerald-50 p-5 text-emerald-900">
        <p className="flex items-center gap-2 text-lg font-bold"><CheckCircle2 className="h-6 w-6" /> You’re verified</p>
        <p className="mt-1 text-sm">Thanks, {accountName.split(' ')[0] || 'there'}. Taking you to your account…</p>
      </div>
    );
  }
  if (result?.outcome === 'review') {
    return (
      <div role="status" className="rounded-xl bg-amber-50 p-5 text-amber-900">
        <p className="flex items-center gap-2 text-lg font-bold"><Clock className="h-6 w-6" /> Almost there</p>
        <p className="mt-1 text-sm">{result.reason} We’ll email you when it’s done.</p>
      </div>
    );
  }

  const failure = result?.outcome === 'failed' ? result.reason : lastFailure;

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {testMode && (
        <p className="rounded-lg bg-violet-50 px-3 py-2 text-xs text-violet-800">
          Test mode: Dojah isn’t connected, so any vNIN and photo will pass. Add your Dojah keys before going live.
        </p>
      )}
      {failure && (
        <p role="alert" className="flex gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {failure}
            {result?.attemptsLeft != null && ` ${result.attemptsLeft} ${result.attemptsLeft === 1 ? 'try' : 'tries'} left today.`}
          </span>
        </p>
      )}

      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy text-xs text-gold">1</span> Your ID
        </h2>
        <div role="radiogroup" aria-label="How you’ll confirm your identity" className="grid grid-cols-2 gap-2">
          {([
            ['vnin', 'Virtual NIN', 'Fastest, if you have a NIN'],
            ['photo_id', 'Photo ID', 'Passport, licence or voter’s card'],
          ] as const).map(([m, label, hint]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={method === m}
              onClick={() => setMethod(m)}
              className={`rounded-xl border p-3 text-left text-sm transition ${method === m ? 'border-navy bg-white ring-2 ring-navy/15' : 'border-line bg-white/60 hover:border-gold'}`}
            >
              <span className="flex items-center gap-2 font-semibold text-navy">
                {m === 'vnin' ? <Smartphone className="h-4 w-4" /> : <IdCard className="h-4 w-4" />} {label}
              </span>
              <span className="mt-0.5 block text-xs text-muted">{hint}</span>
            </button>
          ))}
        </div>

        {method === 'vnin' ? (
          <div className="mt-4 space-y-3">
            <details className="rounded-xl border border-line bg-white p-3 text-sm" open>
              <summary className="cursor-pointer font-semibold text-navy">How to get your virtual NIN</summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
                <li>Open the <b className="text-ink">NIMC</b> app and choose <b className="text-ink">Get Virtual NIN</b>, then enter enterprise code <b className="font-mono text-ink">1138183</b>.</li>
                <li>Or dial <b className="font-mono text-ink">*346*3*your NIN*1138183#</b> from the phone number linked to your NIN.</li>
                <li>Copy the 16-character code. It works for 72 hours.</li>
              </ol>
            </details>
            <label className="block">
              <span className="field-label">Virtual NIN</span>
              <input
                className="input font-mono uppercase tracking-wider"
                value={vnin}
                onChange={(e) => setVnin(e.target.value)}
                placeholder="AB012345678910YZ"
                maxLength={20}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={vnin.length > 0 && !vninOk}
              />
              <span className="mt-1 block text-xs text-muted">We send this to the national ID record once and never store it.</span>
            </label>
          </div>
        ) : (
          <div className="mt-4">
            {idImage ? (
              <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={idImage} alt="Your ID" className="h-16 w-24 rounded-md object-cover" />
                <span className="flex-1 text-sm">ID photo added</span>
                <button type="button" onClick={() => setIdImage(null)} className="text-sm font-semibold text-gold-600 hover:underline">Replace</button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line bg-white p-5 text-center text-sm hover:border-gold">
                <ImagePlus className="h-7 w-7 text-gold-600" aria-hidden="true" />
                <span className="font-semibold text-navy">Add a photo of your ID</span>
                <span className="text-xs text-muted">The page with your photo. Flat, well lit, all four corners showing.</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setIdImage(await fileToJpeg(f, 1600));
                  }}
                />
              </label>
            )}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy text-xs text-gold">2</span> A live selfie
        </h2>
        <SelfieCamera value={selfie} onChange={setSelfie} />
      </section>

      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy text-xs text-gold">3</span> Confirm
        </h2>
        <label className="flex items-start gap-3 text-sm text-muted">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-[#142B3B]" />
          <span>
            I agree that Plumbline may check my {method === 'vnin' ? 'virtual NIN against the NIMC record' : 'ID'} and compare it with my selfie, using
            its ID partner Dojah. Only the result is kept. See our{' '}
            <a href="/privacy#what-we-collect" target="_blank" className="font-semibold text-gold-700 underline">privacy notice</a>.
          </span>
        </label>
      </section>

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>
        {busy ? 'Checking… this can take up to 30 seconds' : 'Verify me'}
      </button>
    </form>
  );
}
