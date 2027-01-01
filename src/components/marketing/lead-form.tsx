'use client';

import { useActionState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { submitLead, type LeadState } from '@/app/(marketing)/actions';
import { TIMES } from '@/lib/consultations';

export function LeadForm({ services }: { services: { key: string; name: string }[] }) {
  const [state, action, pending] = useActionState<LeadState, FormData>(submitLead, {});

  if (state.ok) {
    return (
      <div className="flex flex-col items-center rounded-2xl bg-white p-10 text-center">
        <CheckCircle2 className="h-10 w-10 text-emerald-600" />
        <h3 className="mt-4 text-xl font-bold text-navy">Thank you — we’ve got your details</h3>
        <p className="mt-2 max-w-sm text-sm text-muted">
          Your consultation request is with our team. Someone will contact you within one working day to agree the time.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-4 rounded-2xl bg-white p-6 sm:grid-cols-2 sm:p-8">
      <input type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <label className="block">
        <span className="field-label">Full name *</span>
        <input className="input" name="full_name" required autoComplete="name" />
      </label>
      <label className="block">
        <span className="field-label">Email</span>
        <input className="input" type="email" name="email" autoComplete="email" />
      </label>
      <label className="block">
        <span className="field-label">Phone / WhatsApp</span>
        <input className="input" name="phone" autoComplete="tel" placeholder="+44 7700 900000" />
      </label>
      <label className="block">
        <span className="field-label">Country you live in</span>
        <input className="input" name="country" autoComplete="country-name" placeholder="e.g. United Kingdom" />
      </label>
      <label className="block">
        <span className="field-label">Where is the property?</span>
        <input className="input" name="project_location" placeholder="e.g. Ewet Housing, Uyo" />
      </label>
      <label className="block">
        <span className="field-label">Service</span>
        <select className="input" name="service_interest" defaultValue="">
          <option value="">Not sure yet</option>
          {services.map((s) => (
            <option key={s.key} value={s.key}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="field-label">Construction budget</span>
        <select className="input" name="budget_range" defaultValue="">
          <option value="">Prefer not to say</option>
          <option>Under ₦30m</option>
          <option>₦30m – ₦100m</option>
          <option>₦100m – ₦250m</option>
          <option>Over ₦250m</option>
        </select>
      </label>
      <label className="block">
        <span className="field-label">How did you hear about us?</span>
        <select className="input" name="source" defaultValue="website">
          <option value="website">Google / website</option>
          <option value="linkedin">LinkedIn</option>
          <option value="whatsapp_group">WhatsApp group</option>
          <option value="facebook">Facebook</option>
          <option value="referral">Friend or family</option>
          <option value="professional">Lawyer / architect / surveyor</option>
          <option value="church_association">Church or community association</option>
        </select>
      </label>
      <label className="block">
        <span className="field-label">Best day to talk</span>
        <input className="input" type="date" name="preferred_date" />
      </label>
      <label className="block">
        <span className="field-label">Best time, in Nigeria</span>
        <select className="input" name="preferred_time" defaultValue="">
          <option value="">Any time</option>
          {Object.entries(TIMES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
      </label>
      <label className="block sm:col-span-2">
        <span className="field-label">Tell us about your project</span>
        <textarea className="input" name="message" placeholder="Stage of the build, your contractor, what worries you most…" />
      </label>
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button className="btn btn-primary px-6 py-3" disabled={pending}>
          {pending ? 'Sending…' : 'Book a free consultation'}
        </button>
        <p className="text-xs text-muted">
          We only use your details to contact you about your project. See our{' '}
          <a href="/privacy" className="font-semibold text-gold-700 underline">privacy notice</a>.
        </p>
      </div>
    </form>
  );
}
