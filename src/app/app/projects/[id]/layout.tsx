import { MapPin, User, Phone, Mail, CalendarDays, Clock } from 'lucide-react';
import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { ProjectTabs, type Tab } from '@/components/project/project-tabs';
import { Badge, Progress } from '@/components/ui/primitives';
import { daysUntil, fmtDate, titleCase } from '@/lib/format';
import { projectProgress } from '@/lib/status';

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { project, milestones, profile } = await getProject(id);
  const progress = projectProgress(milestones);
  const daysLeft = daysUntil(project.target_completion);
  const delayed = milestones.some((m) => m.status === 'delayed');
  const base = `/app/projects/${id}`;
  const role = profile.role;

  const ownerOrStaff = role === 'customer' || isStaffRole(role);
  const tabs: Tab[] = [
    { href: base, label: 'Overview' },
    { href: `${base}/live`, label: 'Live site' },
    { href: `${base}/inspections`, label: 'Inspections' },
    { href: `${base}/photos`, label: 'Photos & videos' },
    { href: `${base}/drawings`, label: 'Drawings' },
  ];
  if (ownerOrStaff) {
    tabs.push(
      { href: `${base}/messages`, label: 'Messages' },
      { href: `${base}/approvals`, label: 'Approvals' },
      { href: `${base}/invoices`, label: 'Payments' },
      { href: `${base}/expenses`, label: 'Expenses' },
      { href: `${base}/legal`, label: 'Legal' },
    );
  }
  tabs.push(
    { href: `${base}/updates`, label: 'Updates' },
    { href: `${base}/materials`, label: 'Materials' },
    { href: `${base}/safety`, label: 'Safety' },
    { href: `${base}/documents`, label: 'Documents' },
    { href: `${base}/team`, label: 'Team' },
  );

  return (
    <div>
      <section className="card mb-6 grid gap-5 p-5 lg:grid-cols-[auto_1fr_auto_auto] lg:items-center">
        <div className="h-28 w-full overflow-hidden rounded-xl bg-gradient-to-br from-navy-500 to-navy lg:w-44">
          {project.cover_image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={project.cover_image_url} alt="" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-bold text-navy sm:text-2xl">{project.title}</h1>
            <Badge status={project.status} />
          </div>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
            <MapPin className="h-4 w-4" /> {[project.address, project.city, project.state].filter(Boolean).join(', ')}
            <span className="ml-2 text-xs">· {project.code} · {titleCase(project.service)}</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink">
            <span className="flex items-center gap-1.5">
              <User className="h-4 w-4 text-muted" /> Project manager: {project.pm?.full_name ?? 'Plumbline operations'}
            </span>
            {project.pm?.phone && (
              <a href={`tel:${project.pm.phone}`} className="flex items-center gap-1.5 hover:text-gold-600">
                <Phone className="h-4 w-4 text-muted" /> {project.pm.phone}
              </a>
            )}
            {project.pm?.email && (
              <a href={`mailto:${project.pm.email}`} className="flex items-center gap-1.5 hover:text-gold-600">
                <Mail className="h-4 w-4 text-muted" /> {project.pm.email}
              </a>
            )}
          </div>
        </div>
        <div className="rounded-xl border border-line p-4 lg:w-56">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-navy">Project progress</span>
            <span className="font-display text-lg font-bold text-orange-600">{progress}%</span>
          </div>
          <div className="mt-2">
            <Progress value={progress} />
          </div>
          <p className={`mt-2 flex items-center gap-1.5 text-xs ${delayed ? 'text-red-600' : 'text-emerald-700'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${delayed ? 'bg-red-500' : 'bg-emerald-500'}`} />
            {delayed ? 'A stage is delayed' : 'On schedule'}
          </p>
        </div>
        <div className="space-y-3 text-sm lg:border-l lg:border-line lg:pl-5">
          <p className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 text-muted" />
            <span>
              <span className="block font-semibold text-navy">Target completion</span>
              {fmtDate(project.target_completion)}
            </span>
          </p>
          {daysLeft != null && (
            <p className="flex items-center gap-2 text-muted">
              <Clock className="h-4 w-4" /> {daysLeft >= 0 ? `${daysLeft} days remaining` : `${-daysLeft} days past target`}
            </p>
          )}
        </div>
      </section>
      <ProjectTabs tabs={tabs} />
      {children}
    </div>
  );
}
