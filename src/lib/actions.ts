import 'server-only';
import { redirect } from 'next/navigation';

/** Only allow redirects back to our own portal pages. */
function safePath(path: FormDataEntryValue | string | null | undefined, fallback = '/app'): string {
  const p = typeof path === 'string' ? path : '';
  return p.startsWith('/') && !p.startsWith('//') ? p.split('?')[0] : fallback;
}

/** Redirect back to the form's page with a message shown in the flash banner. */
export function back(returnTo: FormDataEntryValue | string | null | undefined, message: { ok?: string; error?: string }): never {
  const params = new URLSearchParams();
  if (message.ok) params.set('ok', message.ok);
  if (message.error) params.set('error', message.error);
  redirect(`${safePath(returnTo)}?${params.toString()}`);
}

export const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === 'string' ? v.trim() : '';
};

export const optStr = (fd: FormData, key: string) => str(fd, key) || null;

export const num = (fd: FormData, key: string): number | null => {
  const raw = str(fd, key).replace(/[,₦\s]/g, '');
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};
