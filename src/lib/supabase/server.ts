import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { usingMock } from '@/lib/dev-mock/enabled';
import { createMockClient } from '@/lib/dev-mock/client';
import { currentDevRole } from '@/lib/dev-mock/role';
import type { SupabaseClient } from '@supabase/supabase-js';

/** Supabase client acting as the signed-in user. Row-level security applies. */
export async function createClient() {
  // DEV without a backend: an in-memory mock so the whole portal renders.
  if (usingMock()) return createMockClient(await currentDevRole()) as unknown as SupabaseClient;
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component: the middleware refreshes the session instead.
          }
        },
      },
    },
  );
}
