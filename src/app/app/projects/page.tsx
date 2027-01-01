import Link from 'next/link';
import { MapPin, PlusCircle } from 'lucide-react';
import { requireUser, isStaffRole } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { Badge, Empty, PageHeader, Progress } from '@/components/ui/primitives';
import { fmtDate, titleCase } from '@/lib/format';
import { projectProgress } from '@/lib/status';
import { site } from '@/lib/site';

interface Row {
  id: string;
  code: string;
  title: string;
  city: string;
  address: string | null;
  status: string;
  service: string;
  cover_image_url: string | null;
  target_completion: string | null;
  milestones: { progress: number }[];
}

export default async function ProjectsPage() {
  const { supabase, profile } = await requireUser();
  const staff = isStaffRole(profile.role);
  const { data } = await supabase
    .from('projects')
    .select('id, code, title, city, address, status, service, cover_image_url, target_completion, milestones(progress)')
    .order('created_at', { ascending: false });
  const projects = (data ?? []) as Row[];

  return (
    <div>
      <PageHeader
        title={staff ? 'All projects' : profile.role === 'inspector' ? 'Projects you inspect' : 'My projects'}
        subtitle={`${projects.length} project${projects.length === 1 ? '' : 's'}`}
        actions={
          staff && can(profile, 'projects') && (
            <Link href="/app/admin/projects/new" className="btn btn-primary">
              <PlusCircle className="h-4 w-4" /> New project
            </Link>
          )
        }
      />
      {projects.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => {
            const progress = projectProgress(p.milestones ?? []);
            return (
              <Link key={p.id} href={`/app/projects/${p.id}`} className="card overflow-hidden transition hover:shadow-md">
                <div className="h-36 bg-gradient-to-br from-navy-500 to-navy">
                  {p.cover_image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.cover_image_url} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-bold text-navy">{p.title}</h2>
                    <Badge status={p.status} />
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                    <MapPin className="h-3.5 w-3.5" /> {[p.address, p.city].filter(Boolean).join(', ')} · {p.code}
                  </p>
                  <div className="mt-4 flex items-center justify-between text-xs">
                    <span className="text-muted">{titleCase(p.service)}</span>
                    <span className="font-semibold">{progress}%</span>
                  </div>
                  <div className="mt-1.5"><Progress value={progress} /></div>
                  <p className="mt-3 text-xs text-muted">Target completion {fmtDate(p.target_completion)}</p>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <Empty title="No projects yet">
          {profile.role === 'customer'
            ? `Once we agree your inspection plan, your project will appear here. Questions? WhatsApp ${site.phone}.`
            : 'Projects will appear here once they are created.'}
        </Empty>
      )}
    </div>
  );
}
