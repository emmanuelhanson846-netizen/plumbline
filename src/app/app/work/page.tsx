import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Briefcase, MapPin, Wallet, FolderKanban, Inbox, BadgeCheck, MessageSquare, ArrowDownToLine, Tag, FileBadge, ArrowRight, PencilRuler, Scale, Lock } from 'lucide-react';
import { getProfessional, earningsSummary, type Earning } from '@/lib/professional';
import { projectThreads } from '@/lib/portal';
import { loadLegalFiles } from '@/lib/legal';
import { Badge, Card, StatCard, Empty } from '@/components/ui/primitives';
import { AvatarUploader } from '@/components/ui/avatar-uploader';
import { fmtDate, naira, timeAgo, titleCase } from '@/lib/format';
import { SIGNUP_ROLES, isSignupRole } from '@/lib/signup-roles';

export const metadata = { title: 'My work' };

type TeamProject = { project_id: string; code: string; title: string; address: string | null; city: string | null; status: string; role: string; customer_name: string | null };

export default async function WorkPage() {
  const { supabase, user, profile, partnerId, partner, listing, application } = await getProfessional();

  const designer = partner?.partner_type === 'architect' || partner?.partner_type === 'engineer';
  const lawyer = partner?.partner_type === 'lawyer';
  const [{ data: projectsData }, { data: reqData }, { data: earnData }, { data: drawData }, { data: matterData }, { data: wdData }] = await Promise.all([
    supabase.rpc('my_team_projects'),
    supabase.from('professional_requests').select('id, service, preferred_date, quoted_ngn, status, created_at, project:projects(code, title)').order('created_at', { ascending: false }).limit(20),
    partnerId ? supabase.from('professional_earnings').select('*').eq('partner_id', partnerId) : Promise.resolve({ data: [] }),
    designer ? supabase.from('drawings').select('id, title, revision, status, created_at, project_id').eq('uploaded_by', user.id).order('created_at', { ascending: false }).limit(6) : Promise.resolve({ data: [] }),
    lawyer ? supabase.from('legal_matters').select('id, project_id, title, status, updated_at').eq('lawyer_profile_id', user.id).order('updated_at', { ascending: false }) : Promise.resolve({ data: [] }),
    partnerId ? supabase.from('professional_withdrawals').select('*').eq('partner_id', partnerId) : Promise.resolve({ data: [] }),
  ]);
  const matters = (matterData ?? []) as { id: string; project_id: string; title: string; status: string; updated_at: string }[];
  const matterFiles = await loadLegalFiles(supabase, matters.map((m) => m.id), user.id, profile.role);
  // Papers the client sent that this lawyer hasn't opened yet.
  const unopened = (matterId: string) => {
    const f = matterFiles[matterId];
    if (!f) return 0;
    const opened = new Set(f.access.filter((a) => a.me && a.action === 'opened').map((a) => a.documentId));
    return f.docs.filter((d) => !d.mine && !opened.has(d.id)).length;
  };
  const projects = (projectsData ?? []) as TeamProject[];
  const drawings = (drawData ?? []) as { id: string; title: string; revision: number; status: string; created_at: string; project_id: string }[];
  const requests = (reqData ?? []) as unknown as { id: string; service: string; preferred_date: string | null; quoted_ngn: number | null; status: string; project: { code: string; title: string } | null }[];
  const earnings = (earnData ?? []) as Earning[];
  const s = earningsSummary(earnings, wdData ?? []);
  const openRequests = requests.filter((r) => r.status === 'requested').length;

  // Conversations with owners across the professional's projects (client chat).
  const threadSets = await Promise.all(projects.map((p) => projectThreads(supabase, p.project_id, user.id).then((ts) => ts.map((t) => ({ ...t, project_id: p.project_id, project_title: p.title, customer_name: p.customer_name })))));
  const conversations = threadSets.flat().sort((a, b) => (b.last_message_at ?? '').localeCompare(a.last_message_at ?? '')).slice(0, 4);
  const unread = threadSets.flat().reduce((n, t) => n + t.unread, 0);

  const roleInfo = partner && isSignupRole(partner.partner_type) ? SIGNUP_ROLES[partner.partner_type] : null;
  const roleName = roleInfo?.name ?? (partner ? titleCase(partner.partner_type) : 'Professional');
  const firstName = (profile.full_name ?? 'there').split(/\s+/).filter((w) => !/^(engr|bldr|barr|arc|qs)\.?$/i.test(w))[0] ?? 'there';
  const verified = !application || application.status === 'verified';

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <AvatarUploader name={profile.full_name} profileId={profile.id} url={profile.avatar_url} size="h-16 w-16 rounded-2xl" textClassName="text-xl" compact />
          <div>
          <h1 className="text-2xl font-bold text-navy">Welcome back, {firstName}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted">
            Your {roleName.toLowerCase()} dashboard
            {verified
              ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200"><BadgeCheck className="h-3 w-3" /> Verified</span>
              : <Badge status={application?.status} />}
          </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/app/work/earnings" className="btn btn-primary btn-sm"><ArrowDownToLine className="h-4 w-4" /> Withdraw</Link>
          <Link href="/app/work/profile" className="btn btn-outline btn-sm"><FileBadge className="h-4 w-4" /> Certificates</Link>
          <Link href="/app/work/listing" className="btn btn-outline btn-sm"><Tag className="h-4 w-4" /> {listing ? 'Edit listing' : 'Set prices'}</Link>
        </div>
      </div>

      {!listing && partnerId && (
        <p className="rounded-xl bg-gold-100 px-4 py-3 text-sm text-gold-700">
          Owners can only find you once you set your prices and availability. <Link href="/app/work/listing" className="font-semibold underline">Set them now</Link>.
        </p>
      )}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active projects" value={projects.length} icon={<FolderKanban className="h-5 w-5" />} tone="navy" />
        <StatCard label="Available to withdraw" value={naira(s.available)} sub={s.clearing ? `${naira(s.clearing)} clearing` : undefined} icon={<Wallet className="h-5 w-5" />} tone="green" href="/app/work/earnings" />
        <StatCard label="Open requests" value={openRequests} sub="Awaiting Plumbline" icon={<Inbox className="h-5 w-5" />} tone="orange" />
        <StatCard label="Unread messages" value={unread} icon={<MessageSquare className="h-5 w-5" />} tone="blue" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Projects */}
        <Card title="My projects" icon={<Briefcase className="h-4 w-4" />}>
          {projects.length ? (
            <ul className="divide-y divide-line">
              {projects.map((p) => (
                <li key={p.project_id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <b className="block text-navy">{p.title}</b>
                    <span className="flex items-center gap-1 text-xs text-muted"><MapPin className="h-3.5 w-3.5" /> {[p.address, p.city].filter(Boolean).join(', ')} · {p.code} · owner {p.customer_name}</span>
                  </div>
                  <Badge tone="blue">{titleCase(p.role)}</Badge>
                  <Link href={`/app/work/${p.project_id}`} className="btn btn-primary btn-sm">Open</Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No projects yet">When an owner requests you and Plumbline confirms it, the project appears here.</Empty>
          )}
        </Card>

        {/* Conversations */}
        <Card title="Client conversations" icon={<MessageSquare className="h-4 w-4" />} action={unread ? <span className="rounded-full bg-gold px-2 text-xs font-bold leading-5 text-navy">{unread}</span> : undefined}>
          {conversations.length ? (
            <ul className="space-y-2">
              {conversations.map((c) => (
                <li key={c.id}>
                  <Link href={`/app/work/${c.project_id}?t=${c.id}`} className="flex items-start gap-3 rounded-lg px-2 py-2 hover:bg-ivory">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-gold">{(c.customer_name ?? 'O').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <b className="truncate text-sm text-navy">{c.customer_name ?? 'Owner'}</b>
                        {c.unread > 0 && <span className="rounded-full bg-gold px-1.5 text-[10px] font-bold leading-4 text-navy">{c.unread}</span>}
                      </span>
                      <span className="block truncate text-xs text-muted">{c.last?.body ?? c.project_title}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No conversations yet. They start when you’re added to a project.</p>
          )}
        </Card>
      </div>

      {/* Architect/engineer drawings */}
      {designer && (
        <Card title="My drawings" icon={<PencilRuler className="h-4 w-4" />} action={<Link href={projects[0] ? `/app/work/${projects[0].project_id}` : '/app/work'} className="text-sm font-semibold text-gold-600">Share a drawing</Link>}>
          {drawings.length ? (
            <ul className="divide-y divide-line text-sm">
              {drawings.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Link href={`/app/work/${d.project_id}`} className="font-medium text-navy hover:text-gold-600">{d.title}, rev {d.revision}</Link>
                  <Badge tone={d.status === 'approved' ? 'green' : d.status === 'changes_requested' ? 'red' : d.status === 'shared' ? 'orange' : 'gray'}>
                    {d.status === 'shared' ? 'Waiting for owner' : d.status === 'changes_requested' ? 'Changes requested' : titleCase(d.status)}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No drawings shared yet. Open a project to share one.</p>
          )}
        </Card>
      )}

      {/* Lawyer: legal matters and the papers clients have sent */}
      {lawyer && (
        <Card title="My matters" icon={<Scale className="h-4 w-4" />}>
          {matters.length ? (
            <ul className="divide-y divide-line text-sm">
              {matters.map((m) => {
                const project = projects.find((p) => p.project_id === m.project_id);
                const fresh = unopened(m.id);
                const docCount = matterFiles[m.id]?.docs.length ?? 0;
                return (
                  <li key={m.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <b className="block text-navy">{m.title}</b>
                      <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                        {project ? `${project.title} · owner ${project.customer_name}` : 'Client project'} · updated {timeAgo(m.updated_at)}
                        <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" aria-hidden="true" /> {docCount} private {docCount === 1 ? 'paper' : 'papers'}</span>
                      </span>
                    </div>
                    {fresh > 0 && <span className="rounded-full bg-gold px-2 text-xs font-bold leading-5 text-navy">{fresh} new {fresh === 1 ? 'paper' : 'papers'}</span>}
                    <Badge status={m.status === 'closed' ? 'completed' : m.status === 'opinion_issued' ? 'released' : 'in_progress'}>
                      {m.status === 'open' ? 'Request confirmed' : m.status === 'in_progress' ? 'Working on it' : m.status === 'opinion_issued' ? 'Opinion issued' : 'Closed'}
                    </Badge>
                    <Link href={`/app/work/${m.project_id}`} className="btn btn-primary btn-sm">Open</Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted">No matters yet. When an owner requests you and Plumbline confirms it, the matter appears here.</p>
          )}
        </Card>
      )}

      {/* Requests */}
      <Card title="Requests for you" bodyClassName="p-0">
        {requests.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Project</th><th>Service</th><th>Preferred date</th><th className="text-right">Quoted</th><th>Status</th></tr></thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>{r.project?.title ?? 'Owner’s project'}</td>
                    <td>{r.service}</td>
                    <td className="whitespace-nowrap">{fmtDate(r.preferred_date)}</td>
                    <td className="text-right">{naira(r.quoted_ngn)}</td>
                    <td><Badge status={r.status === 'requested' ? 'pending' : r.status === 'confirmed' ? 'approved' : 'cancelled'}>{r.status === 'requested' ? 'Plumbline is confirming' : titleCase(r.status)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-4 text-sm text-muted">No requests yet. <Link href="/app/work/profile" className="font-semibold text-gold-600">Complete your profile <ArrowRight className="inline h-3 w-3" /></Link></p>
        )}
      </Card>
    </div>
  );
}
