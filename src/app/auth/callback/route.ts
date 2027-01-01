import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** Landing after email confirmation or Google sign-in: exchange the code for a session. */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const nextParam = searchParams.get('next') ?? '/app';
  // Only ever send people to pages on this site.
  const next = /^\/(app|signup)(\/|$)/.test(nextParam) && !nextParam.startsWith('//') ? nextParam : '/app';

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Google is used for both sign-up and sign-in. Either way the logo fills first, as in the app:
      // an account made in the last few minutes is a new one ("Account created"), otherwise "Welcome back".
      if (searchParams.get('via') === 'google') {
        const created = data?.user?.created_at ? Date.parse(data.user.created_at) : NaN;
        const isNew = Date.now() - created < 5 * 60 * 1000;
        return NextResponse.redirect(`${origin}/welcome?${isNew ? '' : 'back=1&'}next=${encodeURIComponent(next)}`);
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
  }
  // Google sends ?error=access_denied when someone closes or cancels its window.
  const reason = searchParams.get('error') === 'access_denied' ? 'cancelled' : 'google';
  return NextResponse.redirect(`${origin}/login?error=${reason}`);
}
