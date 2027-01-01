import { getSession } from '@/lib/auth';
import { usingMock } from '@/lib/dev-mock/enabled';
import { SiteHeader } from '@/components/marketing/site-header';
import { SiteFooter } from '@/components/marketing/site-footer';

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getSession();
  // The local demo signs everyone in as a sample user. On the public pages, show it as a first-time
  // visitor sees it (Sign up / Sign in); "Sign in" then goes straight into the demo dashboard.
  const signedIn = Boolean(user) && !usingMock();
  return (
    <>
      <SiteHeader signedIn={signedIn} />
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
