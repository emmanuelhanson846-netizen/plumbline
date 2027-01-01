import { requireStaff } from '@/lib/auth';
import { Card, PageHeader } from '@/components/ui/primitives';
import { TwoStep } from '@/components/admin/two-step';
import { usingMock } from '@/lib/dev-mock/enabled';

export const metadata = { title: 'Two-step sign-in' };

export default async function SecurityPage() {
  await requireStaff();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Two-step sign-in" subtitle="Protects your staff account even if someone learns your password." />
      <Card>
        {usingMock()
          ? <p className="text-sm">The demo has no real sign-in, so there is nothing to protect yet. Once Plumbline runs on Supabase, staff set up their authenticator app here.</p>
          : <TwoStep mode="setup" />}
      </Card>
    </div>
  );
}
