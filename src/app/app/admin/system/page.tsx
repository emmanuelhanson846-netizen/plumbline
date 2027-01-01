import { requirePermission } from '@/lib/auth';
import { Badge, Card, Empty, PageHeader, StatCard } from '@/components/ui/primitives';
import { usingMock } from '@/lib/dev-mock/enabled';
import { payMode } from '@/lib/paystack';
import { fmtDateTime, naira } from '@/lib/format';

export const metadata = { title: 'System health' };

export default async function SystemPage() {
  const { supabase } = await requirePermission('settings');
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [{ data: pay }, { data: ids }, { data: events }] = await Promise.all([
    supabase.from('payments').select('id, reference, amount_ngn, status, created_at').in('status', ['failed', 'abandoned', 'pending']).gte('created_at', since).order('created_at', { ascending: false }),
    supabase.from('identity_checks').select('id, reason, created_at, person:profiles!identity_checks_profile_id_fkey(full_name)').eq('outcome', 'failed').gte('created_at', since).order('created_at', { ascending: false }),
    supabase.from('system_events').select('id, source, level, message, created_at').gte('created_at', since).order('created_at', { ascending: false }).limit(100),
  ]);
  const hour = Date.now() - 3_600_000;
  const failed = (pay ?? []).filter((p) => p.status === 'failed');
  const stuck = (pay ?? []).filter((p) => p.status === 'pending' && new Date(p.created_at).getTime() < hour);
  const idRows = (ids ?? []) as unknown as { id: string; reason: string | null; created_at: string; person: { full_name: string | null } | null }[];
  const mode = payMode();
  // Only whether a setting exists is shown, never its value.
  const setup: [string, boolean, string][] = [
    ['Database', !usingMock(), usingMock() ? 'Demo data, saved only on this computer.' : 'Connected to Supabase.'],
    ['Online payments', mode === 'live', mode === 'live' ? 'Paystack is live.' : mode === 'test' ? 'Paystack test key: no real money moves.' : 'No Paystack key: a stand-in checkout is used.'],
    ['Payment webhook', Boolean(process.env.PAYSTACK_SECRET_KEY || process.env.PAYSTACK_WEBHOOK_SECRET), 'Lets Paystack tell us when a payment succeeds.'],
    ['ID checks', Boolean(process.env.DOJAH_APP_ID && process.env.DOJAH_SECRET_KEY), 'Dojah checks virtual NINs and photo IDs.'],
    ['Staff two-step sign-in', process.env.STAFF_TWO_STEP === 'required', process.env.STAFF_TWO_STEP === 'required' ? 'Required for all staff.' : 'Optional. Set STAFF_TWO_STEP=required to make it compulsory.'],
    ['Email and WhatsApp sending', false, 'Not connected. Staff send reminders by hand.'],
  ];
  const table = (rows: { id: string; a: string; b: string; at: string }[], empty: string) => rows.length
    ? <ul className="divide-y divide-line">{rows.map((r) => <li key={r.id} className="flex justify-between gap-4 px-5 py-3 text-sm"><span>{r.a}<span className="block text-xs text-muted">{r.b}</span></span><span className="whitespace-nowrap text-xs text-muted">{fmtDateTime(r.at)}</span></li>)}</ul>
    : <div className="p-5"><Empty title={empty} /></div>;
  return (
    <div className="space-y-6">
      <PageHeader title="System health" subtitle="Problems from the last 30 days, and what is connected." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Failed payments" value={failed.length} tone={failed.length ? 'red' : 'green'} />
        <StatCard label="Payments stuck over an hour" value={stuck.length} tone={stuck.length ? 'orange' : 'green'} />
        <StatCard label="Failed ID checks" value={idRows.length} tone={idRows.length ? 'orange' : 'green'} />
        <StatCard label="Webhook errors" value={(events ?? []).filter((e) => e.source.includes('webhook')).length} tone={events?.length ? 'red' : 'green'} />
      </div>
      <Card title="Connections" bodyClassName="p-0"><ul className="divide-y divide-line">{setup.map(([n, ok, note]) => <li key={n} className="flex items-center justify-between gap-4 px-5 py-3 text-sm"><span><b>{n}</b><span className="block text-xs text-muted">{note}</span></span><Badge tone={ok ? 'green' : 'orange'}>{ok ? 'Ready' : 'Not ready'}</Badge></li>)}</ul></Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Payment problems" bodyClassName="p-0">{table([...failed, ...stuck].map((p) => ({ id: p.id, a: `${naira(p.amount_ngn)} ${p.status === 'failed' ? 'failed' : 'not confirmed'}`, b: p.reference, at: p.created_at })), 'No payment problems')}</Card>
        <Card title="Failed ID checks" bodyClassName="p-0">{table(idRows.map((c) => ({ id: c.id, a: c.person?.full_name ?? 'Unknown', b: c.reason ?? 'No reason given', at: c.created_at })), 'No failed ID checks')}</Card>
      </div>
      <Card title="Errors" bodyClassName="p-0">{table((events ?? []).map((e) => ({ id: e.id, a: e.message, b: e.source.replace(/_/g, ' '), at: e.created_at })), 'No errors')}</Card>
    </div>
  );
}
