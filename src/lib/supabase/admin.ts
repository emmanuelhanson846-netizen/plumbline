import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { usingMock } from '@/lib/dev-mock/enabled';
import { createMockClient } from '@/lib/dev-mock/client';

/**
 * Service-role client. Bypasses row-level security, so use it ONLY after checking the
 * user's access with the normal client, and only for: signed file links, hashing
 * uploads and writing evidence records. Never import this into a client component.
 */
export function createAdminClient() {
  if (usingMock()) return createMockClient() as unknown as ReturnType<typeof createClient>;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
