import { FileText, Download } from 'lucide-react';
import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { Card, Empty, Badge } from '@/components/ui/primitives';
import { FileUploader } from '@/components/project/file-uploader';
import { fileSize, fmtDate, shortHash, titleCase } from '@/lib/format';

interface Doc {
  id: string;
  name: string;
  category: string;
  size_bytes: number | null;
  sha256: string;
  created_at: string;
}

export default async function DocumentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getProject(id);
  const canUpload = profile.role === 'customer' || isStaffRole(profile.role);

  const { data } = await supabase
    .from('documents')
    .select('id, name, category, size_bytes, sha256, created_at')
    .eq('project_id', id)
    .order('created_at', { ascending: false });
  const docs = (data ?? []) as Doc[];

  return (
    <Card title="Files & documents">
      {canUpload && (
        <div className="mb-5 rounded-xl bg-ivory p-4">
          <FileUploader kind="document" projectId={id} />
          <p className="mt-2 text-xs text-muted">
            PDF, Word, Excel or images, up to 25 MB. Title and contract papers are never shown to inspectors.
          </p>
        </div>
      )}
      {docs.length ? (
        <ul className="divide-y divide-line">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-4 py-3">
              <FileText className="h-5 w-5 text-navy" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{d.name}</p>
                <p className="text-xs text-muted">
                  {fmtDate(d.created_at)} · {fileSize(d.size_bytes)} · <span className="font-mono" title={d.sha256}>{shortHash(d.sha256)}</span>
                </p>
              </div>
              <Badge tone="gray">{titleCase(d.category)}</Badge>
              <a href={`/api/files/document/${d.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                <Download className="h-3.5 w-3.5" /> Open
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No documents yet" />
      )}
    </Card>
  );
}
