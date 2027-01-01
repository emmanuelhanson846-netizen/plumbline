import { redirect } from 'next/navigation';
import { requireUser, isStaffRole } from '@/lib/auth';
import { getMyApplication } from '@/lib/applications';

/** Sends each role to its home screen. Customers with one project go straight to it. */
export default async function PortalHome() {
  const { supabase, profile } = await requireUser();
  if (isStaffRole(profile.role)) redirect('/app/admin');
  if (profile.role === 'inspector') redirect('/app/visits');
  const application = await getMyApplication();
  if (application) redirect(application.status === 'verified' ? '/app/work' : '/app/application');

  const { data: projects } = await supabase
    .from('projects')
    .select('id')
    .eq('customer_id', profile.id)
    .neq('status', 'cancelled')
    .limit(2);
  if (projects && projects.length === 1) redirect(`/app/projects/${projects[0].id}`);
  redirect('/app/projects');
}
