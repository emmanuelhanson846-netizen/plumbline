import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { Card, Empty } from '@/components/ui/primitives';
import { MediaThumb } from '@/components/project/media-thumb';
import { FileUploader } from '@/components/project/file-uploader';
import type { Media } from '@/lib/types';

export default async function PhotosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getProject(id);
  const canUpload = profile.role === 'customer' || isStaffRole(profile.role);

  const { data } = await supabase.from('media').select('*').eq('project_id', id).order('uploaded_at', { ascending: false });
  const media = (data ?? []) as Media[];
  const verified = media.filter((m) => m.source === 'in_app');
  const supporting = media.filter((m) => m.source === 'supporting');

  return (
    <div className="space-y-6">
      <Card title={`Verified inspection evidence · ${verified.length}`}>
        <p className="mb-4 text-xs text-muted">
          Taken in the Plumbline app by your inspector. Time is recorded by our server, location by the inspector’s
          phone, and every file is fingerprinted. Visible here once its report has been released.
        </p>
        {verified.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {verified.map((m) => (
              <MediaThumb key={m.id} media={m} />
            ))}
          </div>
        ) : (
          <Empty title="No released inspection photos yet" />
        )}
      </Card>

      <Card title={`Supporting photos · ${supporting.length}`}>
        <p className="mb-4 text-xs text-muted">
          Photos shared by you, your contractor or our team. Useful context, but not verified evidence.
        </p>
        {canUpload && (
          <div className="mb-5">
            <FileUploader kind="evidence" projectId={id} />
          </div>
        )}
        {supporting.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {supporting.map((m) => (
              <MediaThumb key={m.id} media={m} />
            ))}
          </div>
        ) : (
          <Empty title="No supporting photos" />
        )}
      </Card>
    </div>
  );
}
