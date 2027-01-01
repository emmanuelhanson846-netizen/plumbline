import 'server-only';
import { cookies } from 'next/headers';
import { PERSONAS } from './data';

export const DEV_ROLE_COOKIE = 'pl_mock_role';
export const DEV_ROLES = ['customer', 'engineer', 'architect', 'lawyer', 'inspector', 'ops', 'reviewer', 'finance', 'admin'] as const;
export type DevRole = (typeof DEV_ROLES)[number];

/** The role the dev role-switcher has selected (mock backend only). Defaults to customer. */
export async function currentDevRole(): Promise<DevRole> {
  try {
    const v = (await cookies()).get(DEV_ROLE_COOKIE)?.value;
    if (v && v in PERSONAS) return v as DevRole;
  } catch {
    /* cookies() unavailable outside a request */
  }
  return 'customer';
}
