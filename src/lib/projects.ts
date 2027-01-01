import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { requireUser } from './auth';
import type { Milestone, Person, Project } from './types';

export type ProjectWithPeople = Project & {
  customer: Person | null;
  pm: Person | null;
};

/** Loads a project the user can see (row-level security), or 404s. Cached per request. */
export const getProject = cache(async (id: string) => {
  const session = await requireUser();
  const { supabase } = session;
  const { data: project } = await supabase
    .from('projects')
    .select(
      '*, customer:profiles!projects_customer_id_fkey(full_name, email, phone), pm:profiles!projects_project_manager_id_fkey(full_name, email, phone)',
    )
    .eq('id', id)
    .maybeSingle();
  if (!project) notFound();

  const { data: milestones } = await supabase
    .from('milestones')
    .select('*')
    .eq('project_id', id)
    .order('sort_order', { ascending: true });

  return {
    ...session,
    project: project as unknown as ProjectWithPeople,
    milestones: (milestones ?? []) as Milestone[],
  };
});
