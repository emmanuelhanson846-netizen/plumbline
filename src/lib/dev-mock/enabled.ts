/**
 * Whether the app runs on the in-memory mock backend (no Supabase).
 * True when the placeholder Supabase URL is in use, or DEV_NO_BACKEND=1 is set.
 * Hard-refused in production so a real deployment can never run on mock data.
 */
export const MOCK_URL = 'https://placeholder.supabase.co';

export function usingMock(): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  return (
    process.env.NEXT_PUBLIC_SUPABASE_URL === MOCK_URL ||
    process.env.DEV_NO_BACKEND === '1'
  );
}
