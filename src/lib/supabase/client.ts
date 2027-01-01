import { createBrowserClient } from '@supabase/ssr';
import { usingMock } from '@/lib/dev-mock/enabled';
import { createMockClient } from '@/lib/dev-mock/client';

/** Browser client. Used only to upload files to one-time signed upload URLs. */
export function createClient() {
  // DEV without a backend: a stub so realtime/upload calls in client components don't throw.
  if (usingMock()) return createMockClient() as unknown as ReturnType<typeof createBrowserClient>;
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
