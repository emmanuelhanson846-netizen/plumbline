'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { DEV_ROLE_COOKIE } from '@/lib/dev-mock/role';
import { PERSONAS } from '@/lib/dev-mock/data';

/** DEV ONLY: switch which mock persona the app signs you in as. */
export async function setDevRole(formData: FormData) {
  const role = String(formData.get('role') ?? 'customer');
  const value = role in PERSONAS ? role : 'customer';
  (await cookies()).set(DEV_ROLE_COOKIE, value, { path: '/', httpOnly: false, sameSite: 'lax' });
  redirect('/app');
}
