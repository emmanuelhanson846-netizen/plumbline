'use server';

import { createClient } from '@/lib/supabase/server';
import { TIMES } from '@/lib/consultations';

export interface LeadState {
  ok?: boolean;
  error?: string;
}

const clip = (v: FormDataEntryValue | null, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function submitLead(_prev: LeadState, formData: FormData): Promise<LeadState> {
  // Simple bot trap: real people never fill this hidden field.
  if (clip(formData.get('company_website'), 200)) return { ok: true };

  const fullName = clip(formData.get('full_name'), 120);
  const email = clip(formData.get('email'), 200);
  const phone = clip(formData.get('phone'), 40);
  if (fullName.length < 2) return { error: 'Please enter your name.' };
  if (!email && !phone) return { error: 'Please give an email address or a phone/WhatsApp number.' };

  const day = clip(formData.get('preferred_date'), 10);
  if (day && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)) || day < new Date().toISOString().slice(0, 10))) {
    return { error: 'Please choose a day from today onwards.' };
  }
  const time = clip(formData.get('preferred_time'), 20);

  const supabase = await createClient();
  const { error } = await supabase.from('leads').insert({
    full_name: fullName,
    email: email || null,
    phone: phone || null,
    country: clip(formData.get('country'), 80) || null,
    project_location: clip(formData.get('project_location'), 160) || null,
    service_interest: clip(formData.get('service_interest'), 60) || null,
    budget_range: clip(formData.get('budget_range'), 60) || null,
    message: clip(formData.get('message'), 2000) || null,
    preferred_date: day || null,
    preferred_time: Object.hasOwn(TIMES, time) ? time : null,
    source: clip(formData.get('source'), 60) || 'website',
  });
  if (error) return { error: 'Sorry, we could not send that. Please try again or message us on WhatsApp.' };
  return { ok: true };
}
