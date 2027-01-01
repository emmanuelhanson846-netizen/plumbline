'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SIGNUP_ROLES, isSignupRole } from '@/lib/signup-roles';

export interface AuthState {
  error?: string;
  message?: string;
}

const safeNext = (v: FormDataEntryValue | null) => {
  const s = typeof v === 'string' ? v : '';
  return s.startsWith('/app') ? s : '/app';
};

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!email || !password) return { error: 'Enter your email and password.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: 'Email or password is incorrect.' };
  // As in the app: the logo fills, "Welcome back, …", then the dashboard (or the page they were heading to).
  redirect(`/welcome?back=1&next=${encodeURIComponent(safeNext(formData.get('next')))}`);
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const field = (k: string) => String(formData.get(k) ?? '').trim();
  const as = field('signup_as');
  if (!isSignupRole(as)) return { error: 'Choose how you’re signing up.' };
  const role = SIGNUP_ROLES[as];

  const fullName = field('full_name');
  const email = field('email');
  const phone = field('phone');
  const password = String(formData.get('password') ?? '');
  if (fullName.length < 2) return { error: 'Enter your full name.' };
  if (!email) return { error: 'Enter your email address.' };
  if (role.professional && phone.length < 7) return { error: 'Enter a phone or WhatsApp number so we can reach you about your checks.' };
  if (password.length < 10) return { error: 'Use a password of at least 10 characters.' };

  const data: Record<string, string> = { full_name: fullName, phone };
  if (role.professional) {
    const bodies = role.bodies ?? [];
    const body = bodies.length === 1 ? bodies[0] : field('registration_body');
    const number = field('registration_number');
    const years = field('years_experience');
    if (!bodies.includes(body)) return { error: 'Choose your registration body.' };
    if (number.length < 3) return { error: `Enter your ${role.numberLabel?.toLowerCase() ?? 'registration number'}.` };
    if (years && !/^\d{1,2}$/.test(years)) return { error: 'Enter your years of experience as a number.' };
    if (formData.get('confirm') !== 'yes') return { error: 'Confirm that your details are true and that we may check them.' };
    Object.assign(data, {
      signup_as: as,
      registration_body: body,
      registration_number: number,
      company: field('company'),
      city: field('city'),
      years_experience: years,
    });
  }

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const { data: result, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data, emailRedirectTo: `${siteUrl}/auth/callback` },
  });
  if (error) return { error: error.message };
  // Signed in straight away (email confirmation off): the logo fills with water, then the portal.
  if (result.session) redirect('/welcome?next=/app');
  return {
    message: role.professional
      ? 'Check your email to confirm your account. Once you sign in you can follow your application, and we’ll contact you about the next checks.'
      : 'Check your email to confirm your account, then sign in.',
  };
}

// ---------------------------------------------------------------- Google
const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

/** Sends the visitor to Google. Clients go to the portal after; professionals finish their application. */
export async function continueWithGoogle(formData: FormData) {
  const as = String(formData.get('signup_as') ?? '');
  const next =
    isSignupRole(as) && SIGNUP_ROLES[as].professional
      ? `/signup/${as}/finish`
      : safeNext(formData.get('next'));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      // via=google lets the callback greet brand-new accounts with the welcome animation.
      redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}&via=google`,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error || !data.url) redirect(`/login?error=google`);
  redirect(data.url);
}

/** Professionals who signed up with Google add their registration details here. */
export async function applyAsProfessional(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const field = (k: string) => String(formData.get(k) ?? '').trim();
  const as = field('signup_as');
  if (!isSignupRole(as) || !SIGNUP_ROLES[as].professional) return { error: 'Choose inspector, lawyer or architect.' };
  const role = SIGNUP_ROLES[as];
  const bodies = role.bodies ?? [];
  const body = bodies.length === 1 ? bodies[0] : field('registration_body');
  const years = field('years_experience');
  if (!bodies.includes(body)) return { error: 'Choose your registration body.' };
  if (field('registration_number').length < 3) return { error: `Enter your ${role.numberLabel?.toLowerCase() ?? 'registration number'}.` };
  if (field('phone').length < 7) return { error: 'Enter a phone or WhatsApp number so we can reach you about your checks.' };
  if (years && !/^\d{1,2}$/.test(years)) return { error: 'Enter your years of experience as a number.' };
  if (formData.get('confirm') !== 'yes') return { error: 'Confirm that your details are true and that we may check them.' };

  const supabase = await createClient();
  const { error } = await supabase.rpc('apply_as_partner', {
    p_type: as,
    p_registration_body: body,
    p_registration_number: field('registration_number'),
    p_phone: field('phone'),
    p_company: field('company') || null,
    p_city: field('city') || null,
    p_years: years ? Number(years) : null,
  });
  if (error) {
    if (/already applied/i.test(error.message)) redirect('/app/application');
    return { error: error.message };
  }
  redirect('/app/application');
}
