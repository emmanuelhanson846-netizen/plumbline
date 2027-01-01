/**
 * What each kind of staff member may change. The database has the same table in
 * has_permission() (supabase/migrations/0009_admin_section.sql): change both together.
 * Every staff member can read operational records; these control who can act on them.
 */
export const STAFF_ROLES = ['operations', 'reviewer', 'finance'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export type Permission =
  | 'projects' // create and edit projects, stages, teams, materials, equipment
  | 'schedule' // plan and reassign inspection visits
  | 'review' // release or send back reports, evidence flags, defects, safety, spot checks
  | 'professionals' // verify and suspend professionals, requests, ID checks, independence
  | 'clients' // leads, messages, complaints, reminders, view as client
  | 'finance' // invoices, refunds, payouts, business summary
  | 'people' // accounts, staff roles, suspensions
  | 'settings' // website text, prices, checklists, templates, system health
  | 'activity'; // the full staff activity log

const MAP: Record<StaffRole, Permission[]> = {
  operations: ['projects', 'schedule', 'review', 'professionals', 'clients', 'activity'],
  reviewer: ['review'],
  finance: ['finance'],
};

export interface StaffLike { role: string; staff_role?: string | null }

/** An 'ops' account with no job set counts as operations. Admins can do everything. */
export const staffRoleOf = (p: StaffLike): StaffRole | 'admin' | null =>
  p.role === 'admin' ? 'admin' : p.role === 'ops' ? ((STAFF_ROLES as readonly string[]).includes(p.staff_role ?? '') ? (p.staff_role as StaffRole) : 'operations') : null;

export function can(p: StaffLike, perm: Permission): boolean {
  const r = staffRoleOf(p);
  return r === 'admin' || (r != null && MAP[r].includes(perm));
}

export const PERMISSION_LABEL: Record<Permission, string> = {
  projects: 'Create and edit projects, stages, teams and equipment',
  schedule: 'Plan and reassign visits',
  review: 'Release or send back reports, evidence flags, defects and safety',
  professionals: 'Verify and suspend professionals, requests and ID checks',
  clients: 'Leads, client messages, complaints and reminders',
  finance: 'Invoices, refunds and payouts',
  people: 'Accounts, staff roles and suspensions',
  settings: 'Website text, prices, checklists, templates and system health',
  activity: 'See the full activity log',
};
