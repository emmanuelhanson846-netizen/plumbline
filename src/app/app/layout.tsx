import { Suspense } from 'react';
import { Bell } from 'lucide-react';
import { redirect } from 'next/navigation';
import { requireUser, isStaffRole } from '@/lib/auth';
import { Sidebar } from '@/components/portal/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { ChatMenu } from '@/components/portal/chat-menu';
import { DevRoleSwitcher } from '@/components/dev-role-switcher';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { Flash } from '@/components/ui/flash';
import { usingMock } from '@/lib/dev-mock/enabled';
import { currentDevRole } from '@/lib/dev-mock/role';
import { titleCase } from '@/lib/format';
import { getMyApplication } from '@/lib/applications';
import { getContent } from '@/lib/content';
import { staffRoleOf } from '@/lib/permissions';
import { StaffBell, StaffSearch } from '@/components/admin/staff-header';

export const dynamic = 'force-dynamic';

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser();
  // Everyone except staff confirms their identity before using the portal.
  if (!isStaffRole(profile.role) && profile.identity_status !== 'verified') redirect('/verify-identity');
  // Someone who signed up as an inspector, lawyer or architect and isn't an inspector yet.
  const application = profile.role === 'customer' ? await getMyApplication() : null;
  const applicant = Boolean(application);
  const devRole = usingMock() ? await currentDevRole() : null;
  const name = profile.full_name ?? profile.email ?? 'Account';

  const staff = isStaffRole(profile.role);
  const contact = await getContent('site');

  return (
    <div className="min-h-screen">
      <Sidebar role={profile.role} staffRole={profile.staff_role} name={name} applicant={applicant} contact={{ phone: contact.phone, email: contact.email }} />
      <div className="lg:pl-64 print:!pl-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-end gap-4 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-8 print:hidden">
          {staff && <div className="hidden flex-1 sm:flex"><StaffSearch /></div>}
          {!staff && <span className="mr-auto hidden pl-0 text-sm font-semibold text-navy lg:block">
            {applicant ? 'Professional application' : profile.role === 'customer' ? 'Client portal' : 'Inspector app'}
          </span>}
          {devRole && <div className="hidden sm:block"><DevRoleSwitcher current={devRole} /></div>}
          <ChatMenu />
          <ThemeToggle />
          {staff ? (
            <Suspense fallback={<Bell className="m-2 h-5 w-5 text-muted" aria-hidden="true" />}><StaffBell /></Suspense>
          ) : (
            <Bell className="h-5 w-5 text-muted" aria-hidden="true" />
          )}
          <div className="flex items-center gap-3">
            <ProfileAvatar name={name} profileId={profile.id} url={profile.avatar_url} className="h-9 w-9 rounded-full" textClassName="text-xs" />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight text-navy">{name}</p>
              <p className="text-xs text-muted">{applicant && application ? `${titleCase(application.partner_type)} applicant` : staff ? titleCase(staffRoleOf(profile)) : titleCase(profile.role)}</p>
            </div>
          </div>
        </header>
        {devRole && <div className="fixed bottom-4 right-4 z-30 rounded-lg bg-white shadow-lg sm:hidden print:hidden"><DevRoleSwitcher current={devRole} /></div>}
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8">
          {staff && <div className="mb-5 flex sm:hidden print:hidden"><StaffSearch /></div>}
          <Suspense>
            <Flash />
          </Suspense>
          {children}
        </main>
      </div>
    </div>
  );
}
