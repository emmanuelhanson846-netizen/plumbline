import { requireStaff } from '@/lib/auth';
import { Card, PageHeader } from '@/components/ui/primitives';
import { ActionList } from '@/components/admin/action-list';
import { needsAction } from '@/lib/admin/attention';

export const metadata = { title: 'Needs action' };

export default async function InboxPage() {
  await requireStaff();
  const items = await needsAction();
  const urgent = items.filter((i) => i.urgent);
  const rest = items.filter((i) => !i.urgent);
  return (
    <div className="space-y-6">
      <PageHeader title="Needs action" subtitle="Everything waiting on your part of the team. Items leave the list when the work is done." />
      {urgent.length > 0 && <Card title={`Urgent: ${urgent.length}`} bodyClassName="p-0"><ActionList items={urgent} /></Card>}
      <Card title={`Waiting: ${rest.length}`} bodyClassName="p-0"><ActionList items={rest} /></Card>
    </div>
  );
}
