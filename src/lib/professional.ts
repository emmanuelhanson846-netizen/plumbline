import 'server-only';
import { cache } from 'react';
import { requireUser } from './auth';
import { getMyApplication } from './applications';

export interface PartnerRecord {
  id: string;
  full_name: string | null;
  partner_type: string;
  company: string | null;
  registration_body: string | null;
  registration_number: string | null;
  phone: string | null;
  city: string | null;
  years_experience: number | null;
  status: string;
  verified_at: string | null;
  next_review_on: string | null;
}

/**
 * The signed-in professional's context: their partner record, listing and application.
 * `partnerId` is null for clients and staff. Cached per request.
 */
export const getProfessional = cache(async () => {
  const { supabase, user, profile } = await requireUser();
  const { data: partnerId } = await supabase.rpc('my_partner_id');
  const application = await getMyApplication();
  const [{ data: partner }, { data: listing }] = await Promise.all([
    partnerId ? supabase.from('partners').select('*').eq('id', partnerId).maybeSingle() : Promise.resolve({ data: null }),
    partnerId ? supabase.from('professional_listings').select('*').eq('partner_id', partnerId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return {
    supabase,
    user,
    profile,
    application,
    partnerId: (partnerId as string | null) ?? null,
    partner: (partner as PartnerRecord | null) ?? null,
    listing: (listing as Record<string, unknown> | null) ?? null,
  };
});

export interface Earning {
  id: string;
  project_id: string;
  project_title: string;
  service: string;
  amount_ngn: number;
  status: 'available' | 'pending' | 'paid';
  earned_on: string;
  paid_on: string | null;
}

export interface Withdrawal {
  id: string;
  amount_ngn: number;
  status: 'paid' | 'processing' | 'failed';
  method: string;
  destination: string;
  reference: string;
  requested_at: string;
  settled_at: string | null;
}

/** Earnings totals for a professional. */
export function earningsSummary(earnings: Earning[], withdrawals: Pick<Withdrawal, 'amount_ngn' | 'status'>[] = []) {
  const sum = (s: Earning['status']) => earnings.filter((e) => e.status === s).reduce((t, e) => t + Number(e.amount_ngn), 0);
  const earned = sum('available') + sum('paid');
  const out = (st: Withdrawal['status']) => withdrawals.filter((w) => w.status === st).reduce((t, w) => t + Number(w.amount_ngn), 0);
  const paid = out('paid');
  const processing = out('processing');
  // Money already asked for can't be asked for twice.
  return { available: Math.max(0, earned - paid - processing), processing, clearing: sum('pending'), paid, lifetime: earned, jobs: earnings.length };
}
