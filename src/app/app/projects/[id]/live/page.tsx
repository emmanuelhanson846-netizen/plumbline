import { getProject } from '@/lib/projects';
import { Card } from '@/components/ui/primitives';
import { LivePhotos } from '@/components/portal/live-photos';
import { SiteMap } from '@/components/portal/site-map';
import { liveVisit, mapPoints, sitePhotos } from '@/lib/portal';

export const metadata = { title: 'Live site and map' };

export default async function LiveSitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, project } = await getProject(id);
  const [live, photos] = await Promise.all([liveVisit(supabase, id), sitePhotos(supabase, id, 60)]);
  const geofence = Number(process.env.GEOFENCE_METERS) || 250;

  return (
    <div className="space-y-6">
      <div className="grid items-start gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Card title={live ? 'Live from site' : 'Site photos'}>
          <LivePhotos projectId={id} initial={photos} live={live} columns="grid-cols-2 sm:grid-cols-3" />
        </Card>
        <div className="xl:sticky xl:top-4">
          <Card title="Site map">
            {project.latitude != null && project.longitude != null ? (
              <SiteMap lat={project.latitude} lng={project.longitude} points={mapPoints(photos)} radius={geofence} height={440} zoom={18} />
            ) : (
              <p className="text-sm text-muted">The site pin hasn’t been set yet.</p>
            )}
            <p className="mt-3 text-sm text-muted">
              Our server records when each photo arrives and how far the inspector’s phone was from your site pin. Anything taken
              more than {geofence} m away is flagged in red and can’t count as evidence.
            </p>
          </Card>
        </div>
      </div>
      <Card title="About live photos">
        <p className="text-sm">
          You see photos the moment they’re taken. They’re marked <b>not yet reviewed</b> until our operations team checks the
          inspector’s full report, which then appears under Inspections with the checklist, defects and rating.
        </p>
      </Card>
    </div>
  );
}
