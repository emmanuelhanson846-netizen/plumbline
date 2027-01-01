import 'server-only';
import { cache } from 'react';
import { createClient } from './supabase/server';
import { services as defaultServices, site as defaultSite } from './site';
import { checklistFor, defaultChecklists, type ChecklistTemplate } from './checklists';

export interface ServiceItem { key: string; name: string; blurb: string; detail?: string; price: number | null; comingSoon?: boolean }
export interface SiteText { heroTitle: string; heroText: string; phone: string; whatsapp: string; email: string; city: string }
export type Faq = [question: string, answer: string][];

const DEFAULT_FAQ: Faq = [
  ['Do you replace my contractor?', 'No. We work alongside the contractor you already have. Because we never build on projects we inspect, our reports stay independent.'],
  ['Who are your inspectors?', 'Registered builders and engineers in Uyo. We check identity and registration, take references and run a supervised trial visit. Before each visit they declare in writing that they have no link to your contractor.'],
  ['How do I know photos weren’t taken elsewhere or on another day?', 'Inspection photos are taken inside the Plumbline app. Our server records when each file arrived and where the phone was, flags anything taken away from your site, and gives every file a digital fingerprint. Once a report is submitted it’s locked; corrections appear as dated notes.'],
  ['Do you hold my building money?', 'No. You pay your contractor directly. We only charge for our own services.'],
  ['Can you check land before I buy?', 'Yes. Our land and title check combines a site and boundary visit with a title search and a written opinion from our partner property lawyer.'],
  ['What if the inspector finds a serious problem?', 'We tell you the same day, explain what it means and recommend the right professional, such as a structural engineer. Defects stay on your project record until they’re confirmed fixed.'],
  ['What doesn’t an inspection cover?', 'Every report states its scope. Visual inspection and photos don’t replace a structural engineer’s full assessment or laboratory testing.'],
  ['Do you work outside Uyo?', 'We’re starting in Uyo and nearby areas so we can keep standards high. Ask us about your location — we’ll tell you honestly whether we can cover it well.'],
  ['How much does it cost?', 'It depends on the service, the number of visits and the size of the project. After a free consultation we confirm the price in writing before you pay anything.'],
];

const DETAIL: Record<string, string> = {
  single_visit: 'Ideal when a payment request arrives and you want to know the work is really done. One visit, full checklist, photos and a locked report.',
  milestone_plan: 'Visits at the stages you choose, a running record of defects, and a project page that tracks your build from setting out to handover.',
  land_check: 'Before you buy: a site visit and boundary check, plus a title search and written opinion issued by our partner property lawyer.',
  managed: 'A Plumbline project manager coordinates your build end to end — with every inspection still done independently.',
};

const DEFAULTS = {
  services: defaultServices.map((s) => ({ ...s, detail: DETAIL[s.key] })) as ServiceItem[],
  faq: DEFAULT_FAQ,
  site: {
    heroTitle: 'Build your home in Nigeria with proof, not promises',
    heroText: 'Verified, independent inspectors visit your site at every stage and send you dated, locked photo reports — so you know exactly what your money has built, wherever you live.',
    phone: defaultSite.phone, whatsapp: defaultSite.whatsapp, email: defaultSite.email, city: defaultSite.city,
  } as SiteText,
  checklists: defaultChecklists() as ChecklistTemplate,
};
export type ContentKey = keyof typeof DEFAULTS;

/** Website text, prices, FAQs and checklists: what staff saved, or the built-in version. */
export const getContent = cache(async <K extends ContentKey>(key: K): Promise<(typeof DEFAULTS)[K]> => {
  const fallback = DEFAULTS[key];
  try {
    const supabase = await createClient();
    const { data } = await supabase.from('site_content').select('value').eq('key', key).maybeSingle();
    if (!data?.value) return fallback;
    return (key === 'site' ? { ...fallback, ...(data.value as object) } : data.value) as (typeof DEFAULTS)[K];
  } catch {
    return fallback; // the website must still load if the database doesn't answer
  }
});

/** The checklist for a new inspection: the edited stage if its name matches, else the built-in one. */
export async function checklistForStage(stage?: string | null) {
  const t = await getContent('checklists');
  return checklistFor(stage, t);
}
