'use client';

import { useId } from 'react';
import { FlaskConical } from 'lucide-react';
import { setDevRole } from '@/app/dev-role-action';

const ROLES: [string, string][] = [
  ['customer', 'Client'],
  ['engineer', 'Engineer'],
  ['architect', 'Architect'],
  ['lawyer', 'Lawyer'],
  ['inspector', 'Inspector'],
  ['ops', 'Operations'],
  ['reviewer', 'Reviewer'],
  ['finance', 'Finance'],
  ['admin', 'Admin'],
];

/**
 * DEV ONLY: switch which role/persona you are signed in as while running on the
 * no-backend mock. Rendered only when the mock is active.
 */
export function DevRoleSwitcher({ current }: { current: string }) {
  const id = useId();
  return (
    <form action={setDevRole} className="flex items-center gap-1.5 rounded-lg border border-dashed border-gold/60 bg-gold-100/40 px-2 py-1">
      <FlaskConical className="h-3.5 w-3.5 text-gold-700" aria-hidden="true" />
      <label className="sr-only" htmlFor={id}>View as role (dev)</label>
      <select
        id={id}
        name="role"
        defaultValue={current}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="bg-transparent text-xs font-semibold text-navy focus:outline-none"
        title="Dev: view the app as this role"
      >
        {ROLES.map(([v, label]) => (
          <option key={v} value={v}>
            View as: {label}
          </option>
        ))}
      </select>
    </form>
  );
}
