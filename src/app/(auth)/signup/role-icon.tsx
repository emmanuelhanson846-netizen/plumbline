import { House, ClipboardCheck, Scale, DraftingCompass, Wrench } from 'lucide-react';
import type { SignupRole } from '@/lib/signup-roles';

const ICONS = { client: House, inspector: ClipboardCheck, engineer: Wrench, lawyer: Scale, architect: DraftingCompass } as const;

export function RoleIcon({ role, className }: { role: SignupRole; className?: string }) {
  const Icon = ICONS[role];
  return <Icon className={className} aria-hidden="true" />;
}
