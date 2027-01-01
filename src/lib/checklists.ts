import type { ChecklistItem } from './types';

/**
 * Stage checklists. These are starting templates: review them with your registered
 * builder/engineer partners and adjust to your inspection standard.
 */
const STAGES: { match: RegExp; items: string[] }[] = [
  {
    match: /setting|survey|site prep/i,
    items: [
      'Boundary beacons located and match the survey plan',
      'Building set out where the approved drawings show',
      'Setback from boundaries matches the drawings',
      'Site cleared and levelled; drainage noted',
      'Approved drawings available on site',
    ],
  },
  {
    match: /foundation|footing|trench/i,
    items: [
      'Trench depth matches drawings',
      'Trench width matches drawings',
      'Blinding concrete laid before reinforcement',
      'Reinforcement bar sizes match drawings',
      'Reinforcement spacing and cover correct',
      'Concrete mix and placing acceptable',
      'No standing water in trenches',
    ],
  },
  {
    match: /dpc|damp|oversite|german floor/i,
    items: [
      'Foundation walls level at DPC height',
      'Damp-proof membrane laid and lapped',
      'Hardcore/backfill compacted',
      'Oversite concrete thickness acceptable',
      'Plumbing sleeves placed before casting',
    ],
  },
  {
    match: /block|wall/i,
    items: [
      'Block quality and size as specified',
      'Mortar mix and joints acceptable',
      'Walls plumb and straight',
      'Openings (doors/windows) in the right positions',
      'Bonding and corners correct',
    ],
  },
  {
    match: /lintel|column|beam|slab|decking/i,
    items: [
      'Reinforcement checked before concrete pour',
      'Formwork secure and properly propped',
      'Concrete quality acceptable',
      'Curing in progress',
      'Column and beam sizes match drawings',
    ],
  },
  {
    match: /roof/i,
    items: [
      'Timber/steel quality as specified',
      'Trusses properly fixed and braced',
      'Wall plate anchored',
      'Roofing sheets as specified and properly fixed',
      'Flashing and gutters installed',
    ],
  },
  {
    match: /plaster|render|service|electric|plumb|mep/i,
    items: [
      'Electrical conduits installed before plastering',
      'Plumbing pipes installed and pressure-tested',
      'Plaster thickness and finish acceptable',
      'Corners and edges straight',
      'No visible cracks',
    ],
  },
  {
    match: /finish|tile|paint|door|window/i,
    items: [
      'Floor and wall tiles level, jointed and bonded',
      'Doors and windows hang and close correctly',
      'Paint finish even',
      'Sanitary fittings installed and working',
      'Electrical fittings installed and working',
    ],
  },
  {
    match: /handover|snag|final|completion/i,
    items: [
      'All earlier defects fixed',
      'Snag list completed',
      'Keys, manuals and warranties handed over',
      'Site cleaned',
      'As-built drawings provided',
    ],
  },
];

const GENERAL = [
  'Work matches the approved drawings',
  'Progress matches the contractor’s latest payment request',
  'Materials on site match invoices',
  'Workmanship acceptable',
  'Site safety acceptable',
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 48);

/** Staff can edit this on /app/admin/content; the arrays above are the starting version. */
export interface ChecklistTemplate { stages: { name: string; items: string[] }[]; general: string[] }

export const defaultChecklists = (): ChecklistTemplate => ({
  stages: DEFAULT_STAGES.map((name) => ({ name, items: STAGES.find((s) => s.match.test(name))?.items ?? [] })),
  general: GENERAL,
});

export function checklistFor(stageName?: string | null, template?: ChecklistTemplate): ChecklistItem[] {
  const edited = template?.stages.find((s) => stageName && s.name.toLowerCase() === stageName.toLowerCase());
  const stage = edited ?? STAGES.find((s) => stageName && s.match.test(stageName));
  const labels = [...new Set([...(stage?.items ?? []), ...(template?.general ?? GENERAL)])];
  return labels.map((label) => ({ id: slug(label), label, result: null, note: '' }));
}

export const DEFAULT_STAGES = [
  'Setting out & foundation',
  'DPC & oversite',
  'Blockwork to lintel',
  'Lintel, columns & decking',
  'Roofing',
  'Plastering & services',
  'Finishing',
  'Final inspection & handover',
];
