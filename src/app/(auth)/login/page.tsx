import Link from 'next/link';
import type { Metadata } from 'next';
import { AuthShell } from '../auth-shell';
import { LoginForm } from './login-form';
import { OPEN_SPLASH_SCRIPT, OpenSplash } from './open-splash';
import { GoogleButton, OrDivider } from '@/components/auth/google-button';

export const metadata: Metadata = { title: 'Sign in' };

/**
 * Sign-in. It opens with the app's plumb-bob animation (OpenSplash, once per visit), and after signing in
 * /welcome fills the logo and opens the dashboard: the animations from the app's Flow 1.
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: OPEN_SPLASH_SCRIPT }} />
      <OpenSplash />
      <AuthShell title="Welcome back" subtitle="Sign in to see your project, reports and approvals.">
        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error === 'cancelled'
              ? 'Google sign-in was cancelled. Try again, or sign in with your email.'
              : 'We couldn’t sign you in with Google. Try again, or sign in with your email.'}
          </p>
        )}
        <GoogleButton label="Sign in with Google" next={next ?? '/app'} />
        <OrDivider />
        <LoginForm next={next ?? '/app'} />
        <p className="mt-6 text-center text-sm text-muted">
          New to Plumbline?{' '}
          <Link href="/signup" className="font-semibold text-navy underline underline-offset-4">
            Get started
          </Link>
        </p>
      </AuthShell>
    </>
  );
}
