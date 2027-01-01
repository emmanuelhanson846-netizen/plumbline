import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { Card, PageHeader } from '@/components/ui/primitives';
import { SitesMap } from '@/components/admin/sites-map';
import { fmtDateTime } from '@/lib/format';

export const metadata = { title: 'Site map' };

interface Row {
  id: string; code: string; title: string; address: string | null; latitude: number | null; longitude: number | null;
  defects: { status: string; severity: string }[]; inspection_visits: { scheduled_for: string; status: string }[];
}

export default async function MapPage() {
  const { supabase, profile } = await requireStaff();
  const { data } = await supabase.from('projects').select('id, code, title, address, latitude, longitude, defects(status, severity), inspection_visits(scheduled_for, status)').eq('status', 'active').order('code');
  const rows = ((data ?? []) as unknown as Row[]).map((p) => {
    const urgent = p.defects.filter((d) => d.status === 'open' && d.severity === 'urgent').length;
    const next = p.inspection_visits.filter((v) => v.status === 'scheduled').map((v) => v.scheduled_for).sort()[0];
    return { ...p, urgent, note: [urgent ? `${urgent} urgent defect${urgent > 1 ? 's' : ''}` : 'No urgent defects', next ? `next visit ${fmtDateTime(next)}` : 'no visit planned'].join(', ') };
  });
  const pinned = rows.filter((p) => p.latitude != null && p.longitude != null);
  const missing = rows.filter((p) => p.latitude == null || p.longitude == null);
  return (
    <div className="space-y-6">
      <PageHeader title="Site map" subtitle={`${pinned.length} active sites. Red pins have an urgent defect open.`} />
      <Card bodyClassName="p-2"><SitesMap pins={pinned.map((p) => ({ id: p.id, lat: p.latitude!, lng: p.longitude!, code: p.code, title: p.title, note: p.note, alert: p.urgent > 0 }))} /></Card>
      {missing.length > 0 && (
        <Card title="Not on the map yet">
          <ul className="space-y-2 text-sm">
            {missing.map((p) => <li key={p.id} className="flex justify-between gap-3"><span>{p.code}: {p.title}</span>{can(profile, 'projects') && <Link href={`/app/admin/projects/${p.id}`} className="font-semibold text-gold-600">Add location</Link>}</li>)}
          </ul>
        </Card>
      )}
    </div>
  );
}
