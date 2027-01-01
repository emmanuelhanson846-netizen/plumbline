import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getContent } from '@/lib/content';

export const metadata = { title: 'Account suspended' };
export const dynamic = 'force-dynamic';

export default async function SuspendedPage() {
  const { profile } = await getSession();
  if (!profile) redirect('/login');
  if (!profile.suspended_at) redirect('/app');
  const site = await getContent('site');
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="card max-w-md p-8 text-center">
        <h1 className="text-xl font-bold text-navy">Your account is suspended</h1>
        <p className="mt-3 text-sm text-muted">You can’t use the portal for now. Your project records are safe. To find out why or ask for a review, contact us.</p>
        <p className="mt-4 text-sm font-semibold"><a href={`tel:${site.phone.replace(/\s/g, '')}`}>{site.phone}</a><br /><a href={`mailto:${site.email}`}>{site.email}</a></p>
        <form action="/auth/signout" method="post" className="mt-6"><button className="btn btn-outline">Sign out</button></form>
      </div>
    </main>
  );
}
