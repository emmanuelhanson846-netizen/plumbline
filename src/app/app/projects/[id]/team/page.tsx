import Link from 'next/link';
import { Phone, Mail, HardHat, ShieldCheck, Headset, User, Scale, DraftingCompass, Wrench } from 'lucide-react';
import { getProject } from '@/lib/projects';
import { Card } from '@/components/ui/primitives';
import { site } from '@/lib/site';

function Person({
  icon,
  role,
  name,
  phone,
  email,
  note,
}: {
  icon: React.ReactNode;
  role: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  note?: string;
}) {
  return (
    <div className="card flex gap-4 p-5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy text-gold">{icon}</span>
      <div className="min-w-0 text-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{role}</p>
        <p className="mt-0.5 font-semibold text-navy">{name}</p>
        {phone && (
          <a href={`tel:${phone}`} className="mt-2 flex items-center gap-2 hover:text-gold-600">
            <Phone className="h-3.5 w-3.5 text-muted" /> {phone}
          </a>
        )}
        {email && (
          <a href={`mailto:${email}`} className="mt-1 flex items-center gap-2 truncate hover:text-gold-600">
            <Mail className="h-3.5 w-3.5 text-muted" /> {email}
          </a>
        )}
        {note && <p className="mt-2 text-xs text-muted">{note}</p>}
      </div>
    </div>
  );
}

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, project, profile } = await getProject(id);
  const { data: teamRows } = await supabase
    .from('project_team')
    .select('role, added_at, person:profiles!project_team_profile_id_fkey(id, full_name, phone, email)')
    .eq('project_id', id);
  const team = ((teamRows ?? []) as unknown as { role: string; person: { id: string; full_name: string | null; phone: string | null; email: string | null } | null }[]).filter((t) => t.person);
  const ROLE_ICON: Record<string, React.ReactNode> = {
    lawyer: <Scale className="h-5 w-5" />, architect: <DraftingCompass className="h-5 w-5" />,
    engineer: <Wrench className="h-5 w-5" />, inspector: <ShieldCheck className="h-5 w-5" />,
  };
  const ROLE_NAME: Record<string, string> = { lawyer: 'Property lawyer', architect: 'Architect', engineer: 'Engineer', inspector: 'Independent inspector' };

  const { data: visits } = await supabase
    .from('inspection_visits')
    .select('inspector:profiles!inspection_visits_inspector_id_fkey(id, full_name)')
    .eq('project_id', id);
  const inspectors = new Map<string, string>();
  for (const v of (visits ?? []) as unknown as { inspector: { id: string; full_name: string | null } | null }[]) {
    if (v.inspector) inspectors.set(v.inspector.id, v.inspector.full_name ?? 'Inspector');
  }

  return (
    <Card title="Team contacts" action={profile.role === 'customer' ? <Link href="/app/professionals" className="btn btn-gold btn-sm">Add a professional</Link> : undefined}>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Person icon={<User className="h-5 w-5" />} role="Owner" name={project.customer?.full_name ?? '—'} />
        <Person
          icon={<Headset className="h-5 w-5" />}
          role="Project manager"
          name={project.pm?.full_name ?? 'Plumbline operations'}
          phone={project.pm?.phone ?? site.phone}
          email={project.pm?.email ?? site.email}
        />
        {team.map((t) => (
          <Person
            key={t.person!.id}
            icon={ROLE_ICON[t.role] ?? <User className="h-5 w-5" />}
            role={ROLE_NAME[t.role] ?? t.role}
            name={t.person!.full_name ?? '—'}
            phone={t.person!.phone}
            email={t.person!.email}
            note="Verified by Plumbline. Message them in Messages so everything is recorded."
          />
        ))}
        {[...inspectors.entries()].filter(([pid]) => !team.some((t) => t.person!.id === pid)).map(([, name]) => (
          <Person
            key={name}
            icon={<ShieldCheck className="h-5 w-5" />}
            role="Independent inspector"
            name={name}
            note="Contact inspectors through Plumbline so every instruction is recorded."
          />
        ))}
        {project.contractor_name && (
          <Person
            icon={<HardHat className="h-5 w-5" />}
            role="Contractor (engaged by owner)"
            name={project.contractor_name}
            phone={project.contractor_phone}
            note="Not employed by or connected to Plumbline."
          />
        )}
      </div>
    </Card>
  );
}
