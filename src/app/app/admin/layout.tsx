import { requireStaff } from '@/lib/auth';

/** Every /app/admin page is for Plumbline staff only. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireStaff();
  return <>{children}</>;
}
