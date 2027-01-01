import 'server-only';
import { cache } from 'react';
import { getSession } from './auth';

export interface Application {
  id: string;
  partner_type: 'inspector' | 'lawyer' | 'architect' | string;
  status: 'pending' | 'verified' | 'rejected' | 'expired';
  registration_body: string | null;
  registration_number: string | null;
  company: string | null;
  city: string | null;
  years_experience: number | null;
  created_at: string;
  verified_at: string | null;
  next_review_on: string | null;
}

/** The signed-in person's professional application, if they signed up as one. */
export const getMyApplication = cache(async (): Promise<Application | null> => {
  const { supabase, user } = await getSession();
  if (!user) return null;
  const { data } = await supabase
    .from('partners')
    .select('id, partner_type, status, registration_body, registration_number, company, city, years_experience, created_at, verified_at, next_review_on')
    .eq('profile_id', user.id)
    .maybeSingle();
  return (data as Application | null) ?? null;
});
