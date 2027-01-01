import type { Metadata } from 'next';
import { getSession } from '@/lib/auth';
import { WelcomeSplash } from './welcome-splash';

export const metadata: Metadata = { title: 'Welcome', robots: { index: false } };

/**
 * Shown right after signing in (?back=1) or creating an account, as in the app: the logo fills with
 * liquid, a greeting appears, then we move on to `next`.
 */
export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string; back?: string }> }) {
  const { next: nextParam = '/app', back } = await searchParams;
  // Only ever continue to pages on this site.
  const next = /^\/(app|signup)(\/|$)/.test(nextParam) && !nextParam.startsWith('//') ? nextParam : '/app';
  const { profile } = await getSession();
  const firstName = profile?.full_name?.trim().split(/\s+/)[0] ?? '';
  return <WelcomeSplash firstName={firstName} next={next} returning={back === '1'} />;
}
