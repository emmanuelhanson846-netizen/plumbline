/**
 * DEV-ONLY in-memory demo data that backs the mock Supabase client
 * (src/lib/dev-mock/client.ts). It lets the whole signed-in portal render and be
 * edited WITHOUT a real Supabase backend. It is never used when real Supabase keys
 * are set, and the mock is refused in production (see ./enabled.ts).
 *
 * Mirrors scripts/seed-demo.ts so the screens look the same as a real demo.
 */
import { checklistFor, DEFAULT_STAGES } from '../checklists';

// ---- stable, valid-format UUIDs addressed by a readable key ----
const idMap = new Map<string, string>();
let idCounter = 0;
export function id(key: string): string {
  if (!idMap.has(key)) {
    idCounter += 1;
    const tail = idCounter.toString(16).padStart(12, '0');
    idMap.set(key, `00000000-0000-4000-8000-${tail}`);
  }
  return idMap.get(key)!;
}

const DAY = 86_400_000;
export const dayIso = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);
export const tsIso = (offsetDays: number, hour = 10) => {
  const d = new Date(Date.now() + offsetDays * DAY);
  d.setUTCHours(hour - 1, 0, 0, 0);
  return d.toISOString();
};

// ---- people ----
const U_ADMIN = id('u-admin');
const U_OPS = id('u-ops');
const U_INSP = id('u-insp');
const U_INSP2 = id('u-insp2');
const U_CUST = id('u-cust');
const U_CUST2 = id('u-cust2');

export const MOCK_USER = {
  id: U_CUST,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'owner@demo.plumbline.ng',
  user_metadata: { full_name: 'Grace Okon', phone: '+44 7700 900123' },
  app_metadata: {},
  created_at: tsIso(-200),
};

const profiles = [
  { id: U_ADMIN, full_name: 'Ime Etim', email: 'admin@demo.plumbline.ng', phone: '+234 803 000 0001', role: 'admin', avatar_url: null, identity_status: 'verified' },
  { id: U_OPS, full_name: 'Aniekan Udo', email: 'ops@demo.plumbline.ng', phone: '+234 803 000 0002', role: 'ops', avatar_url: null, identity_status: 'verified' },
  { id: U_INSP, full_name: 'Engr. Emem Bassey', email: 'inspector@demo.plumbline.ng', phone: '+234 803 000 0003', role: 'inspector', avatar_url: null, identity_status: 'verified' },
  { id: U_INSP2, full_name: 'Bldr. Ubong Akpan', email: 'inspector2@demo.plumbline.ng', phone: '+234 803 000 0004', role: 'inspector', avatar_url: null, identity_status: 'verified' },
  { id: U_CUST, full_name: 'Grace Okon', email: 'owner@demo.plumbline.ng', phone: '+44 7700 900123', role: 'customer', avatar_url: null, identity_status: 'verified' },
  { id: U_CUST2, full_name: 'David Ekpo', email: 'owner2@demo.plumbline.ng', phone: '+1 713 555 0142', role: 'customer', avatar_url: null, identity_status: 'verified' },
];
const personOf = (uid: string) => {
  const p = profiles.find((x) => x.id === uid);
  return p ? { id: p.id, full_name: p.full_name, email: p.email, phone: p.phone, avatar_url: p.avatar_url as string | null } : null;
};

// ---- projects ----
const P_MAIN = id('p-main');
const P_SECOND = id('p-second');
const P_THIRD = id('p-third');

const projects = [
  {
    id: P_MAIN, code: 'PL-0001', title: '4-bedroom duplex, Ewet Housing (demo)',
    customer_id: U_CUST, project_manager_id: U_OPS, service: 'milestone_plan', status: 'active',
    address: 'Plot 14, Road 3, Ewet Housing Estate', city: 'Uyo', state: 'Akwa Ibom',
    latitude: 5.0213, longitude: 7.9339, cover_image_url: null,
    budget_ngn: 50_000_000, fee_ngn: 4_200_000, start_date: dayIso(-120), target_completion: dayIso(240),
    contractor_name: 'Etinan Builders Ltd', contractor_phone: '+234 802 111 2233', created_at: tsIso(-121),
    customer: personOf(U_CUST), pm: personOf(U_OPS),
  },
  {
    id: P_SECOND, code: 'PL-0002', title: 'Bungalow renovation, Shelter Afrique (demo)',
    customer_id: U_CUST2, project_manager_id: U_OPS, service: 'single_visit', status: 'active',
    address: '7 Shelter Afrique Estate', city: 'Uyo', state: 'Akwa Ibom',
    latitude: 5.0464, longitude: 7.9052, cover_image_url: null,
    budget_ngn: 18_000_000, fee_ngn: 900_000, start_date: dayIso(-40), target_completion: dayIso(80),
    contractor_name: 'Nsit Works', contractor_phone: null, created_at: tsIso(-41),
    customer: personOf(U_CUST2), pm: personOf(U_OPS),
  },
  {
    id: P_THIRD, code: 'PL-0003', title: 'Land purchase check, Nwaniba Road (demo)',
    customer_id: U_CUST2, project_manager_id: null, service: 'land_check', status: 'active',
    address: 'Off Nwaniba Road', city: 'Uyo', state: 'Akwa Ibom',
    latitude: null, longitude: null, cover_image_url: null,
    budget_ngn: null, fee_ngn: 450_000, start_date: dayIso(-20), target_completion: dayIso(10),
    contractor_name: null, contractor_phone: null, created_at: tsIso(-21),
    customer: personOf(U_CUST2), pm: null,
  },
];

// ---- milestones ----
const span = 360 / DEFAULT_STAGES.length;
const milestones = [
  ...DEFAULT_STAGES.map((name, i) => ({
    id: id(`m-main-${i}`), project_id: P_MAIN, name, sort_order: i + 1,
    start_date: dayIso(-120 + Math.round(span * i)),
    end_date: dayIso(-120 + Math.round(span * (i + 1)) - 1),
    progress: i < 2 ? 100 : i === 2 ? 60 : 0,
    status: i < 2 ? 'completed' : i === 2 ? 'in_progress' : 'not_started',
  })),
  { id: id('m-second-0'), project_id: P_SECOND, name: 'Roof and ceiling repairs', sort_order: 1, start_date: dayIso(-40), end_date: dayIso(20), progress: 70, status: 'in_progress' },
  { id: id('m-second-1'), project_id: P_SECOND, name: 'Finishing', sort_order: 2, start_date: dayIso(21), end_date: dayIso(80), progress: 0, status: 'not_started' },
];
const milestoneName = (mid: string | null) => milestones.find((m) => m.id === mid)?.name ?? null;

// ---- visits + reports + defects ----
const V0 = id('v-0'), V1 = id('v-1'), V2 = id('v-2'), V3 = id('v-3');
const R0 = id('r-0'), R1 = id('r-1');

const inspection_visits = [
  { id: V0, project_id: P_MAIN, milestone_id: id('m-main-0'), inspector_id: U_INSP, scheduled_for: tsIso(-100), status: 'released', conflict_declared: true, conflict_declared_at: tsIso(-100), created_by: U_OPS, created_at: tsIso(-102),
    milestone: { name: milestoneName(id('m-main-0')) }, inspector: personOf(U_INSP) },
  { id: V1, project_id: P_MAIN, milestone_id: id('m-main-1'), inspector_id: U_INSP, scheduled_for: tsIso(-58), status: 'released', conflict_declared: true, conflict_declared_at: tsIso(-58), created_by: U_OPS, created_at: tsIso(-60),
    milestone: { name: milestoneName(id('m-main-1')) }, inspector: personOf(U_INSP) },
  { id: V2, project_id: P_MAIN, milestone_id: id('m-main-2'), inspector_id: U_INSP, scheduled_for: tsIso(2, 11), status: 'scheduled', conflict_declared: false, conflict_declared_at: null, created_by: U_OPS, created_at: tsIso(-1),
    milestone: { name: milestoneName(id('m-main-2')) }, inspector: personOf(U_INSP) },
  { id: V3, project_id: P_SECOND, milestone_id: null, inspector_id: U_INSP2, scheduled_for: tsIso(5, 9), status: 'scheduled', conflict_declared: false, conflict_declared_at: null, created_by: U_OPS, created_at: tsIso(-1),
    milestone: null, inspector: personOf(U_INSP2) },
];

const checklist0 = checklistFor(DEFAULT_STAGES[0]).map((c) => ({ ...c, result: c.label === 'Reinforcement spacing and cover correct' ? 'fail' : 'pass', note: c.label === 'Reinforcement spacing and cover correct' ? 'Cover blocks missing on east trench; fixed before pour (see addendum).' : '' }));
const checklist1 = checklistFor(DEFAULT_STAGES[1]).map((c) => ({ ...c, result: c.label === 'Hardcore/backfill compacted' ? 'fail' : 'pass', note: c.label === 'Hardcore/backfill compacted' ? 'Soft spots near the kitchen area; needs further compaction before oversite concrete.' : '' }));

const inspection_reports = [
  { id: R0, visit_id: V0, project_id: P_MAIN, checklist: checklist0, summary: 'Inspected the setting out & foundation stage against the approved drawings. Work is in line with the drawings.', rating: 'on_track', status: 'submitted', submitted_at: tsIso(-100, 15), report_hash: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2', released_at: tsIso(-99, 9), reviewed_by: U_OPS, created_at: tsIso(-100, 14),
    visit: { milestone: { name: milestoneName(id('m-main-0')) } } },
  { id: R1, visit_id: V1, project_id: P_MAIN, checklist: checklist1, summary: 'Inspected the DPC & oversite stage against the approved drawings. Work is broadly in line, with the issues listed below to fix before the next payment.', rating: 'minor_issues', status: 'submitted', submitted_at: tsIso(-58, 15), report_hash: 'f0e1d2c3b4a5968778695a4b3c2d1e0fa9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4', released_at: tsIso(-57, 9), reviewed_by: U_OPS, created_at: tsIso(-58, 14),
    visit: { milestone: { name: milestoneName(id('m-main-1')) } } },
];

const defects = [
  { id: id('d-0'), report_id: R1, project_id: P_MAIN, title: 'Backfill not fully compacted at kitchen area', detail: 'Approx. 3 m². Re-compact in layers before casting.', severity: 'major', status: 'open', created_at: tsIso(-58, 15) },
  { id: id('d-1'), report_id: R1, project_id: P_MAIN, title: 'DPC membrane torn at rear corner', detail: 'Patch with a 300 mm lap.', severity: 'minor', status: 'open', created_at: tsIso(-58, 15) },
];

const report_addenda = [
  { id: id('ad-0'), report_id: R0, author_id: U_INSP, body: 'Follow-up: cover blocks were installed and checked on site before the concrete pour.', created_at: tsIso(-98, 10), author: personOf(U_INSP) },
];

// ---- media (site photos) ----
const mediaSpec: [string, number, number, number, boolean, string][] = [
  // caption, dayOffset, distance_m, hourLagos, offSite, reportKey(''|R0|R1)
  ['East trench reinforcement before pour', -100, 8, 11, false, 'R0'],
  ['Blinding concrete laid', -100, 12, 12, false, 'R0'],
  ['Oversite area, kitchen corner', -58, 15, 10, false, 'R1'],
  ['DPC membrane at rear corner', -58, 22, 11, false, 'R1'],
  ['Blockwork rising, front elevation', -8, 18, 9, false, ''],
  ['Material delivery — cement pallets', -6, 240, 15, true, ''],
];
const media = mediaSpec.map(([caption, d, dist, hour, offSite, rkey], i) => ({
  id: id(`media-${i}`), project_id: P_MAIN,
  visit_id: rkey === 'R0' ? V0 : rkey === 'R1' ? V1 : V2,
  report_id: rkey === 'R0' ? R0 : rkey === 'R1' ? R1 : null,
  mime_type: 'image/jpeg', size_bytes: 1_800_000, sha256: id(`sha-${i}`).replace(/-/g, ''),
  source: 'in_app', storage_path: `${P_MAIN}/${id(`media-${i}`)}.jpg`,
  device_captured_at: tsIso(d, hour), uploaded_at: tsIso(d, hour),
  latitude: 5.0213 + (i - 2) * 0.00012, longitude: 7.9339 + (i - 2) * 0.00012,
  accuracy_m: 6, distance_from_site_m: dist, off_site: offSite, caption,
  report: { released_at: rkey === 'R0' ? tsIso(-99, 9) : rkey === 'R1' ? tsIso(-57, 9) : null },
}));

// ---- approvals ----
const approvals = [
  { id: id('ap-0'), project_id: P_MAIN, title: 'Contractor payment: blockwork to lintel (60%)', kind: 'payment_request', amount_ngn: 4_200_000, requested_by_name: 'Etinan Builders Ltd', description: 'Second instalment for blockwork. Our next inspection is scheduled before the lintel pour — consider waiting for that report.', status: 'pending', decided_by: null, decided_at: null, decision_note: null, created_by: U_OPS, created_at: tsIso(-7) },
  { id: id('ap-1'), project_id: P_MAIN, title: 'Variation: change roof from aluminium to stone-coated sheets', kind: 'variation', amount_ngn: 1_350_000, requested_by_name: 'Etinan Builders Ltd', description: 'Upgrade requested by owner.', status: 'approved', decided_by: U_CUST, decided_at: tsIso(-30), decision_note: 'Approved — please use the brand in the quotation.', created_by: U_OPS, created_at: tsIso(-33) },
];

// ---- invoices + payments ----
const invoices = [
  { id: id('inv-0'), project_id: P_MAIN, number: 'INV-0001', description: 'Milestone plan — instalment 1 of 4', amount_ngn: 1_050_000, status: 'paid', issued_on: dayIso(-125), due_on: dayIso(-111), paid_on: dayIso(-120) },
  { id: id('inv-1'), project_id: P_MAIN, number: 'INV-0002', description: 'Milestone plan — instalment 2 of 4', amount_ngn: 1_050_000, status: 'paid', issued_on: dayIso(-65), due_on: dayIso(-51), paid_on: dayIso(-58) },
  { id: id('inv-2'), project_id: P_MAIN, number: 'INV-0003', description: 'Milestone plan — instalment 3 of 4', amount_ngn: 1_050_000, status: 'sent', issued_on: dayIso(-5), due_on: dayIso(9), paid_on: null },
  { id: id('inv-3'), project_id: P_SECOND, number: 'INV-0004', description: 'Single verification visit', amount_ngn: 900_000, status: 'paid', issued_on: dayIso(-38), due_on: dayIso(-24), paid_on: dayIso(-36) },
  { id: id('inv-4'), project_id: P_THIRD, number: 'INV-0005', description: 'Land and title check coordination', amount_ngn: 450_000, status: 'overdue', issued_on: dayIso(-25), due_on: dayIso(-11), paid_on: null },
];
const payments = [
  { id: id('pay-0'), invoice_id: id('inv-0'), project_id: P_MAIN, amount_ngn: 1_050_000, status: 'success', provider: 'paystack', reference: 'PL-REF-0001', created_at: tsIso(-120), paid_at: tsIso(-120) },
  { id: id('pay-1'), invoice_id: id('inv-1'), project_id: P_MAIN, amount_ngn: 1_050_000, status: 'success', provider: 'paystack', reference: 'PL-REF-0002', created_at: tsIso(-58), paid_at: tsIso(-58) },
];

// ---- expenses ----
const expenses = [
  { id: id('ex-0'), project_id: P_MAIN, description: 'Setting out and excavation labour', category: 'labour', amount_ngn: 1_150_000, incurred_on: dayIso(-115), recorded_by: U_CUST, created_at: tsIso(-115) },
  { id: id('ex-1'), project_id: P_MAIN, description: '420 bags of cement', category: 'materials', amount_ngn: 3_990_000, incurred_on: dayIso(-108), recorded_by: U_CUST, created_at: tsIso(-108) },
  { id: id('ex-2'), project_id: P_MAIN, description: '12mm and 16mm iron rods (3.2 tons)', category: 'materials', amount_ngn: 4_480_000, incurred_on: dayIso(-106), recorded_by: U_CUST, created_at: tsIso(-106) },
  { id: id('ex-3'), project_id: P_MAIN, description: 'Sand and granite (8 trips)', category: 'materials', amount_ngn: 1_760_000, incurred_on: dayIso(-90), recorded_by: U_CUST, created_at: tsIso(-90) },
  { id: id('ex-4'), project_id: P_MAIN, description: '6-inch blocks (4,000)', category: 'materials', amount_ngn: 3_200_000, incurred_on: dayIso(-50), recorded_by: U_CUST, created_at: tsIso(-50) },
  { id: id('ex-5'), project_id: P_MAIN, description: 'Building permit (Uyo Capital City Development Authority)', category: 'permits', amount_ngn: 850_000, incurred_on: dayIso(-125), recorded_by: U_CUST, created_at: tsIso(-125) },
  { id: id('ex-6'), project_id: P_MAIN, description: 'Architect’s drawings', category: 'professional', amount_ngn: 1_200_000, incurred_on: dayIso(-140), recorded_by: U_CUST, created_at: tsIso(-140) },
];

// ---- inventory / materials ----
const inventory_items = [
  { id: id('in-0'), project_id: P_MAIN, material: 'Cement 50kg bags', unit: 'bags', qty_invoiced: 420, qty_delivered: 400, qty_used: 365, notes: 'Dangote 42.5R; stored on pallets under cover', checked_by: U_INSP, created_at: tsIso(-50) },
  { id: id('in-1'), project_id: P_MAIN, material: 'Iron rods 12mm', unit: 'tons', qty_invoiced: 2, qty_delivered: 2, qty_used: 1.6, notes: null, checked_by: U_INSP, created_at: tsIso(-50) },
  { id: id('in-2'), project_id: P_MAIN, material: 'Iron rods 16mm', unit: 'tons', qty_invoiced: 1.2, qty_delivered: 1.2, qty_used: 1.1, notes: null, checked_by: U_INSP, created_at: tsIso(-50) },
  { id: id('in-3'), project_id: P_MAIN, material: '6-inch blocks', unit: 'pieces', qty_invoiced: 4000, qty_delivered: 3850, qty_used: 3400, notes: 'About 150 short of the invoice', checked_by: U_INSP, created_at: tsIso(-50) },
];

// ---- safety ----
const safety_observations = [
  { id: id('sf-0'), project_id: P_MAIN, visit_id: V1, title: 'Open trench without barrier near the gate', level: 'medium', status: 'closed', observed_at: tsIso(-58, 12), closed_at: tsIso(-50), reported_by: U_INSP, created_at: tsIso(-58, 12) },
  { id: id('sf-1'), project_id: P_MAIN, visit_id: null, title: 'Workers on scaffold without helmets', level: 'high', status: 'open', observed_at: tsIso(-6, 11), closed_at: null, reported_by: U_OPS, created_at: tsIso(-6, 11) },
];

// ---- drawings ----
// Demo fixture rows are deliberately loose (later blocks add fields); real rows come from Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Fixture = Record<string, any>;

const drawings: Fixture[] = [
  { id: id('dr-0'), project_id: P_MAIN, title: 'Ground floor plan', revision: 2, notes: 'Updated kitchen layout as discussed.', status: 'shared', storage_path: `${P_MAIN}/gf-plan-r2.pdf`, uploaded_by: U_OPS, created_at: tsIso(-12), uploader: personOf(U_OPS) },
  { id: id('dr-1'), project_id: P_MAIN, title: 'Roof framing plan', revision: 1, notes: 'For your approval before the carpenter starts.', status: 'shared', storage_path: `${P_MAIN}/roof-r1.pdf`, uploaded_by: U_OPS, created_at: tsIso(-4), uploader: personOf(U_OPS) },
];

// ---- documents ----
const documents = [
  { id: id('doc-0'), project_id: P_MAIN, title: 'Approved building plan', category: 'permit', storage_path: `${P_MAIN}/approved-plan.pdf`, uploaded_by: U_OPS, created_at: tsIso(-125), uploader: personOf(U_OPS) },
  { id: id('doc-1'), project_id: P_MAIN, title: 'Contractor agreement', category: 'contract', storage_path: `${P_MAIN}/contract.pdf`, uploaded_by: U_OPS, created_at: tsIso(-120), uploader: personOf(U_OPS) },
];

// ---- team ----
const project_team = [
  { id: id('pt-0'), project_id: P_MAIN, profile_id: U_INSP, role: 'inspector', person: personOf(U_INSP) },
  { id: id('pt-1'), project_id: P_MAIN, profile_id: id('u-lawyer'), role: 'lawyer', person: { id: id('u-lawyer'), full_name: 'Barr. Nsikak Umoh' } },
];

// ---- threads + messages ----
const T_TEAM = id('t-team'), T_LEGAL = id('t-legal');
const threads = [
  { id: T_TEAM, project_id: P_MAIN, kind: 'team', title: 'Project team', last_message_at: tsIso(-2, 16), members: [ { profile_id: U_CUST, last_read_at: tsIso(-2, 17) }, { profile_id: U_OPS, last_read_at: tsIso(-2, 16) }, { profile_id: U_INSP, last_read_at: tsIso(-3, 9) } ] },
  { id: T_LEGAL, project_id: P_MAIN, kind: 'legal', title: 'Legal — title & contract', last_message_at: tsIso(-9, 11), members: [ { profile_id: U_CUST, last_read_at: tsIso(-9, 12) }, { profile_id: id('u-lawyer'), last_read_at: tsIso(-9, 11) } ] },
];
const messages = [
  { id: id('msg-0'), thread_id: T_TEAM, project_id: P_MAIN, sender_id: U_OPS, body: 'Welcome to your project. I am Aniekan, your project manager. The next inspection is scheduled for the blockwork stage.', attachment_name: null, attachment_path: null, created_at: tsIso(-30, 10), sender: personOf(U_OPS) },
  { id: id('msg-1'), thread_id: T_TEAM, project_id: P_MAIN, sender_id: U_CUST, body: 'Thank you. Please make sure the cover blocks issue from the last report is closed out.', attachment_name: null, attachment_path: null, created_at: tsIso(-3, 9), sender: personOf(U_CUST) },
  { id: id('msg-2'), thread_id: T_TEAM, project_id: P_MAIN, sender_id: U_OPS, body: 'Done — the inspector confirmed it on site (see the addendum on the foundation report).', attachment_name: null, attachment_path: null, created_at: tsIso(-2, 16), sender: personOf(U_OPS) },
  { id: id('msg-3'), thread_id: T_LEGAL, project_id: P_MAIN, sender_id: id('u-lawyer'), body: 'I have reviewed the title documents. The C of O is genuine; I will send my note shortly.', attachment_name: null, attachment_path: null, created_at: tsIso(-9, 11), sender: { id: id('u-lawyer'), full_name: 'Barr. Nsikak Umoh' } },
];
const thread_members = threads.flatMap((t) => t.members.map((m, i) => ({ id: id(`tm-${t.id}-${i}`), thread_id: t.id, profile_id: m.profile_id, last_read_at: m.last_read_at })));

// ---- legal ----
const lawyerPerson = { full_name: 'Barr. Nsikak Umoh' };
const legal_matters = [
  { id: id('lm-0'), project_id: P_MAIN, title: 'Title verification — C of O', matter_type: 'title', status: 'closed',
    summary: 'Certificate of Occupancy verified at the lands registry. Genuine and free of encumbrance.',
    lawyer_profile_id: id('u-lawyer'), lawyer: lawyerPerson, thread: [{ id: T_LEGAL }],
    events: [
      { status: 'open', note: 'Request confirmed by Plumbline.', created_at: tsIso(-14) },
      { status: 'in_progress', note: 'Collected the C of O and survey plan from the owner.', created_at: tsIso(-12) },
      { status: 'opinion_issued', note: 'Title is genuine and free of encumbrance. Written opinion shared in the conversation.', created_at: tsIso(-10) },
      { status: 'closed', note: 'Matter closed.', created_at: tsIso(-9) },
    ],
    created_at: tsIso(-14), updated_at: tsIso(-9) },
  { id: id('lm-1'), project_id: P_MAIN, title: 'Contractor agreement review', matter_type: 'contract', status: 'in_progress',
    summary: 'Reviewing payment milestones and the retention clause before signing.',
    lawyer_profile_id: id('u-lawyer'), lawyer: lawyerPerson, thread: [{ id: T_LEGAL }],
    events: [
      { status: 'open', note: 'Request confirmed by Plumbline.', created_at: tsIso(-6) },
      { status: 'in_progress', note: 'First pass done; suggested a 5% retention held for 6 months.', created_at: tsIso(-3) },
    ],
    created_at: tsIso(-6), updated_at: tsIso(-3) },
];

// Papers sent privately on each matter (only the owner, the lawyer and staff can see them),
// and the log of who uploaded / opened each one.
const fakeHash = (seed: string) => [...seed.padEnd(8, '0')].map((c) => c.charCodeAt(0).toString(16)).join('').padEnd(64, 'a').slice(0, 64);
const legalDoc = (key: string, matter: string, name: string, category: string, by: string, mime: string, kb: number, day: number, note: string | null = null) => ({
  id: id(`ld-${key}`), matter_id: id(matter), project_id: P_MAIN, name, category, note,
  storage_path: `${P_MAIN}/${id(matter)}/${key}`, mime_type: mime, size_bytes: kb * 1024, sha256: fakeHash(key),
  uploaded_by: by, privacy_notice_version: '2026-12-15', created_at: tsIso(day, 10),
});
const legal_documents = [
  legalDoc('cofo', 'lm-0', 'Certificate of Occupancy (scan)', 'title', U_CUST, 'application/pdf', 1840, -13, 'All four pages, including the back with the registration stamp.'),
  legalDoc('survey', 'lm-0', 'Survey plan', 'survey', U_CUST, 'image/jpeg', 2210, -13),
  legalDoc('opinion', 'lm-0', 'Written opinion: title verification', 'opinion', id('u-lawyer'), 'application/pdf', 320, -10),
  legalDoc('contract', 'lm-1', 'Contractor agreement (draft v2)', 'contract', U_CUST, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 96, -6, 'The version the contractor sent on Monday.'),
];
const legal_document_access = [
  { id: 1, document_id: id('ld-cofo'), profile_id: U_CUST, action: 'uploaded', created_at: tsIso(-13, 10) },
  { id: 2, document_id: id('ld-cofo'), profile_id: id('u-lawyer'), action: 'opened', created_at: tsIso(-12, 9) },
  { id: 3, document_id: id('ld-survey'), profile_id: U_CUST, action: 'uploaded', created_at: tsIso(-13, 10) },
  { id: 4, document_id: id('ld-survey'), profile_id: id('u-lawyer'), action: 'opened', created_at: tsIso(-12, 9) },
  { id: 5, document_id: id('ld-opinion'), profile_id: id('u-lawyer'), action: 'uploaded', created_at: tsIso(-10, 10) },
  { id: 6, document_id: id('ld-opinion'), profile_id: U_CUST, action: 'opened', created_at: tsIso(-10, 18) },
  { id: 7, document_id: id('ld-contract'), profile_id: U_CUST, action: 'uploaded', created_at: tsIso(-6, 10) },
  { id: 8, document_id: id('ld-contract'), profile_id: id('u-lawyer'), action: 'opened', created_at: tsIso(-5, 15) },
];

// ---- activity feed ----
const activity = [
  { id: id('act-0'), project_id: P_MAIN, kind: 'report_released', summary: 'Foundation inspection report released', actor_name: 'Aniekan Udo', created_at: tsIso(-99, 9) },
  { id: id('act-1'), project_id: P_MAIN, kind: 'report_released', summary: 'DPC & oversite inspection report released', actor_name: 'Aniekan Udo', created_at: tsIso(-57, 9) },
  { id: id('act-2'), project_id: P_MAIN, kind: 'approval', summary: 'Variation approved: stone-coated roof sheets', actor_name: 'Grace Okon', created_at: tsIso(-30) },
  { id: id('act-3'), project_id: P_MAIN, kind: 'drawing_shared', summary: 'Drawing shared: Roof framing plan (rev 1)', actor_name: 'Aniekan Udo', created_at: tsIso(-4) },
  { id: id('act-4'), project_id: P_MAIN, kind: 'invoice', summary: 'Invoice INV-0003 sent', actor_name: 'Plumbline', created_at: tsIso(-5) },
];

// ---- equipment / partners / leads (staff screens) ----
const equipment = [
  { id: id('eq-0'), name: 'Laser level', category: 'Measuring', serial_no: 'LL-2207', status: 'in_use', assigned_to: U_INSP, project_id: P_MAIN, last_calibrated_on: dayIso(-200), notes: null, holder: personOf(U_INSP), project: { title: projects[0].title } },
  { id: id('eq-1'), name: 'Moisture meter', category: 'Testing', serial_no: 'MM-0415', status: 'available', assigned_to: null, project_id: null, last_calibrated_on: dayIso(-90), notes: null, holder: null, project: null },
  { id: id('eq-2'), name: 'Measuring wheel', category: 'Measuring', serial_no: null, status: 'available', assigned_to: null, project_id: null, last_calibrated_on: null, notes: null, holder: null, project: null },
  { id: id('eq-3'), name: 'Rugged tablet (Android)', category: 'Devices', serial_no: 'TB-1180', status: 'in_use', assigned_to: U_INSP2, project_id: null, last_calibrated_on: null, notes: null, holder: personOf(U_INSP2), project: null },
  { id: id('eq-4'), name: 'Rebound hammer', category: 'Testing', serial_no: 'RH-0042', status: 'maintenance', assigned_to: null, project_id: null, last_calibrated_on: dayIso(-420), notes: 'Due for recalibration', holder: null, project: null },
];
const partners: Fixture[] = [
  { id: id('pn-0'), profile_id: U_INSP, full_name: 'Engr. Emem Bassey', partner_type: 'inspector', company: null, registration_body: 'COREN', registration_number: 'R.12345', phone: '+234 803 000 0003', city: null, years_experience: null, status: 'verified', verified_at: tsIso(-150), next_review_on: dayIso(215), notes: 'Trial inspection passed; 2 references checked', created_at: tsIso(-151) },
  { id: id('pn-1'), profile_id: U_INSP2, full_name: 'Bldr. Ubong Akpan', partner_type: 'inspector', company: null, registration_body: 'CORBON', registration_number: 'B.67890', phone: '+234 803 000 0004', city: null, years_experience: null, status: 'verified', verified_at: tsIso(-370), next_review_on: dayIso(-5), notes: null, created_at: tsIso(-371) },
  { id: id('pn-2'), profile_id: null, full_name: 'Barr. Nsikak Umoh', partner_type: 'lawyer', company: 'Umoh & Co.', registration_body: 'NBA', registration_number: null, phone: '+234 805 222 3344', city: null, years_experience: null, status: 'verified', verified_at: tsIso(-140), next_review_on: dayIso(225), notes: null, created_at: tsIso(-141) },
  { id: id('pn-3'), profile_id: null, full_name: 'Arc. Idara Effiong', partner_type: 'architect', company: null, registration_body: 'ARCON', registration_number: null, phone: null, city: null, years_experience: null, status: 'pending', verified_at: null, next_review_on: null, notes: 'Awaiting registration check', created_at: tsIso(-10) },
  { id: id('pn-4'), profile_id: null, full_name: 'QS Edidiong Sam', partner_type: 'quantity_surveyor', company: null, registration_body: 'QSRBN', registration_number: null, phone: null, city: null, years_experience: null, status: 'pending', verified_at: null, next_review_on: null, notes: null, created_at: tsIso(-8) },
];
const leadRows: [string, string, string, string, string | null, string, string, number | null][] = [
  ['Mfon Udoh', 'United Kingdom', 'Ewet Housing', 'milestone_plan', '₦30m – ₦100m', 'linkedin', 'qualified', 3_800_000],
  ['Blessing Akpan', 'United States', 'Shelter Afrique', 'single_visit', 'Under ₦30m', 'whatsapp_group', 'contacted', 600_000],
  ['Kingsley Etuk', 'Canada', 'Osongama', 'milestone_plan', '₦100m – ₦250m', 'referral', 'won', 6_500_000],
  ['Aniebiet Inyang', 'Ireland', 'Use Offot', 'land_check', null, 'church_association', 'new', null],
  ['Uduak James', 'Nigeria (Lagos)', 'Aka Road', 'single_visit', 'Under ₦30m', 'website', 'lost', 450_000],
  ['Nsini Okon', 'United Kingdom', 'Ikot Ekpene Road', 'milestone_plan', '₦30m – ₦100m', 'linkedin', 'won', 4_200_000],
  ['Edem Bassey', 'Germany', 'Nwaniba Road', 'land_check', null, 'facebook', 'new', null],
  ['Ifiok Asuquo', 'United States', 'Oron Road', 'milestone_plan', 'Over ₦250m', 'professional', 'qualified', 9_000_000],
  ['Ekaette Ita', 'United Kingdom', 'Ewet Housing', 'single_visit', 'Under ₦30m', 'whatsapp_group', 'contacted', 700_000],
  ['Otu Ekong', 'Nigeria (Abuja)', 'Itiam Street', 'milestone_plan', '₦30m – ₦100m', 'referral', 'lost', 3_000_000],
];
const leads = leadRows.map(([full_name, country, loc, service_interest, budget_range, source, status, value], i) => ({
  id: id(`lead-${i}`), full_name, email: `${full_name.split(' ')[0].toLowerCase()}@example.com`,
  phone: `+44 7700 9001${String(i).padStart(2, '0')}`, country, project_location: `${loc}, Uyo`,
  service_interest, budget_range, source, status, estimated_value_ngn: value,
  message: 'Building at home and want independent checks at each stage.', created_at: tsIso(-i * 9 - 2),
}));

// ---- professionals (listings + requests) ----
const professional_listings: Fixture[] = [
  { id: id('pl-0'), profile_id: U_INSP, partner_type: 'inspector', headline: 'COREN-registered structural inspector, Uyo', bio: '12 years on residential and commercial sites across Akwa Ibom.', rate_ngn: 85_000, rate_unit: 'per_visit', services: ['Stage inspections', 'Structural checks'], working_days: ['mon', 'tue', 'wed', 'thu', 'fri'], city: 'Uyo', is_published: true, person: personOf(U_INSP) },
];
const professional_requests = [
  { id: id('pr-0'), project_id: P_MAIN, listing_id: id('pl-0'), professional_id: U_INSP, requested_by: U_CUST, partner_type: 'inspector', status: 'confirmed', note: 'Please join as our stage inspector.', created_at: tsIso(-20), project: { title: projects[0].title }, professional: personOf(U_INSP) },
];

// ---- identity checks (admin review queue) ----
const identity_checks = [
  { id: id('ic-0'), user_id: U_CUST2, status: 'review', method: 'photo_id', face_match: 0.86, name_on_record: 'David E. Ekpo', decided_by: null, created_at: tsIso(-3), person: personOf(U_CUST2) },
];

/* ============================================================
   PROFESSIONAL PERSONAS (engineer, architect, lawyer, inspector)
   Lets the dev role-switcher present the professional dashboard as
   each profession. Each has a profile, a verified partner record, a
   listing, certificates, an earnings ledger, withdrawals and a bank
   account, plus a conversation with an owner.
   ============================================================ */
const U_ENG = id('u-eng');
const U_ARC = id('u-arc');
const U_LAW = id('u-lawyer'); // already referenced by legal matters & messages

profiles.push(
  { id: U_ENG, full_name: 'Engr. Victor Udoh', email: 'engineer2@demo.plumbline.ng', phone: '+234 806 100 2030', role: 'customer', avatar_url: null, identity_status: 'verified' },
  { id: U_ARC, full_name: 'Arc. Mabel Inyang', email: 'architect@demo.plumbline.ng', phone: '+234 806 200 3040', role: 'customer', avatar_url: null, identity_status: 'verified' },
  { id: U_LAW, full_name: 'Barr. Nsikak Umoh', email: 'lawyer@demo.plumbline.ng', phone: '+234 805 222 3344', role: 'customer', avatar_url: null, identity_status: 'verified' },
);

const PN_ENG = id('pn-eng');
const PN_ARC = id('pn-arc');
const PN_LAW = id('pn-law');
const PN_INSP = id('pn-0'); // existing inspector partner for Engr. Emem Bassey

partners.push(
  { id: PN_ENG, profile_id: U_ENG, full_name: 'Engr. Victor Udoh', partner_type: 'engineer', company: 'Udoh Structural Consult', registration_body: 'COREN', registration_number: 'R.24680', phone: '+234 806 100 2030', city: 'Uyo', years_experience: 11, status: 'verified', verified_at: tsIso(-220), next_review_on: dayIso(145), notes: 'COREN confirmed; 2 references checked', created_at: tsIso(-221) },
  { id: PN_ARC, profile_id: U_ARC, full_name: 'Arc. Mabel Inyang', partner_type: 'architect', company: 'Mabel Inyang Studio', registration_body: 'ARCON', registration_number: 'A.13579', phone: '+234 806 200 3040', city: 'Uyo', years_experience: 8, status: 'verified', verified_at: tsIso(-180), next_review_on: dayIso(185), notes: null, created_at: tsIso(-181) },
  { id: PN_LAW, profile_id: U_LAW, full_name: 'Barr. Nsikak Umoh', partner_type: 'lawyer', company: 'Umoh & Co.', registration_body: 'NBA', registration_number: 'SCN.044221', phone: '+234 805 222 3344', city: 'Uyo', years_experience: 14, status: 'verified', verified_at: tsIso(-140), next_review_on: dayIso(225), notes: null, created_at: tsIso(-141) },
);

professional_listings.push(
  { id: id('pl-eng'), partner_id: PN_ENG, profile_id: U_ENG, partner_type: 'engineer', headline: 'COREN civil/structural engineer — design review & site checks', bio: '11 years on residential and commercial structures across Akwa Ibom. Reinforcement, concrete and structural second opinions.', rate_ngn: 120_000, rate_unit: 'per_visit', services: ['Structural design review', 'Reinforcement inspection', 'Second-opinion site visit'], work_days: [1, 2, 3, 4, 5], working_days: ['mon', 'tue', 'wed', 'thu', 'fri'], next_available: dayIso(2), city: 'Uyo', accepting_work: true, is_published: true, person: personOf(U_ENG) },
  { id: id('pl-arc'), partner_id: PN_ARC, profile_id: U_ARC, partner_type: 'architect', headline: 'ARCON architect — drawings, approvals & design review', bio: 'Residential architecture and building-approval drawings.', rate_ngn: 95_000, rate_unit: 'per_drawing_set', services: ['Drawing review', 'Approval drawings', 'Design advice'], work_days: [1, 2, 3, 4, 5], working_days: ['mon', 'tue', 'wed', 'thu', 'fri'], next_available: dayIso(5), city: 'Uyo', accepting_work: true, is_published: true, person: personOf(U_ARC) },
  { id: id('pl-law'), partner_id: PN_LAW, profile_id: U_LAW, partner_type: 'lawyer', headline: 'Property lawyer — title searches & contracts', bio: 'Land title verification, contracts and dispute advice.', rate_ngn: 150_000, rate_unit: 'per_case', services: ['Title verification', 'Contract review', 'Dispute advice'], work_days: [1, 2, 3, 4, 5], working_days: ['mon', 'tue', 'wed', 'thu', 'fri'], next_available: dayIso(1), city: 'Uyo', accepting_work: true, is_published: true, person: personOf(U_LAW) },
);

// More verified professionals, so the client directory lists several per type.
// Each is registered (verified partner), published, and either available or marked busy.
function addPro(
  key: string, name: string, type: string, company: string, body: string, regno: string,
  city: string, years: number, rate: number, unit: string, headline: string, bio: string,
  services: string[], workDays: number[], nextAvailDay: number, accepting: boolean,
) {
  const uid = id(`u-${key}`);
  const pnid = id(`pn-${key}`);
  profiles.push({ id: uid, full_name: name, email: `${key}@demo.plumbline.ng`, phone: '+234 806 000 0000', role: 'customer', avatar_url: null, identity_status: 'verified' });
  partners.push({ id: pnid, profile_id: uid, full_name: name, partner_type: type, company, registration_body: body, registration_number: regno, phone: '+234 806 000 0000', city, years_experience: years, status: 'verified', verified_at: tsIso(-200), next_review_on: dayIso(160), notes: null, created_at: tsIso(-201) });
  professional_listings.push({ id: id(`pl-${key}`), partner_id: pnid, profile_id: uid, partner_type: type, headline, bio, rate_ngn: rate, rate_unit: unit, services, work_days: workDays, working_days: [], next_available: dayIso(nextAvailDay), city, accepting_work: accepting, is_published: true, person: personOf(uid) });
}

addPro('eng2', 'Engr. Grace Etim', 'engineer', 'Etim & Partners', 'COREN', 'R.30211', 'Uyo', 9, 100_000, 'per_visit', 'COREN structural engineer — foundations & frames', 'Residential structures and foundation inspections across Uyo.', ['Structural site review', 'Foundation inspection', 'Second-opinion visit'], [1, 2, 3, 4, 5], 3, true);
addPro('eng3', 'Engr. Daniel Umoh', 'engineer', 'Umoh Consult', 'COREN', 'R.33109', 'Eket', 15, 140_000, 'per_visit', 'Senior civil/structural engineer', '15 years on commercial and residential projects.', ['Design check', 'Structural site review'], [2, 3, 4, 5, 6], 10, false);
addPro('insp-sa', 'Bldr. Samuel Akpan', 'inspector', 'Akpan Building Control', 'CORBON', 'B.5521', 'Uyo', 10, 75_000, 'per_visit', 'CORBON builder & site inspector', 'Stage inspections and snagging surveys.', ['Stage inspection', 'Snagging survey', 'Second-opinion visit'], [1, 2, 3, 4, 5, 6], 1, true);
addPro('insp-bu', 'Insp. Blessing Udo', 'inspector', 'Udo Inspections', 'COREN', 'R.41220', 'Uyo', 6, 70_000, 'per_visit', 'Residential stage inspector', 'Independent checks at every milestone.', ['Stage inspection'], [1, 2, 3, 4, 5], 4, true);
addPro('law2', 'Barr. Aniekan Essien', 'lawyer', 'Essien Legal', 'NBA', 'SCN.051120', 'Uyo', 12, 180_000, 'per_case', 'Property & land lawyer', 'Title verification, contracts and dispute resolution.', ['Title verification', 'Contract review', 'Dispute advice'], [1, 2, 3, 4, 5], 6, false);
addPro('arc2', 'Arc. Daniel Obong', 'architect', 'Obong Design Studio', 'ARCON', 'A.22118', 'Uyo', 10, 110_000, 'per_drawing_set', 'ARCON architect — approval drawings & design', 'Residential drawings and building-approval support.', ['Approval drawings', 'Design advice', 'Drawing revision'], [1, 2, 3, 4, 5], 2, true);

// Illustrated profile pictures (public/avatars/*.svg), by full name.
const AVATARS: Record<string, string> = {
  'Ime Etim': 'ime-etim', 'Aniekan Udo': 'aniekan-udo', 'Engr. Emem Bassey': 'emem-bassey',
  'Bldr. Ubong Akpan': 'ubong-akpan', 'Grace Okon': 'grace-okon', 'David Ekpo': 'david-ekpo',
  'Engr. Victor Udoh': 'victor-udoh', 'Arc. Mabel Inyang': 'mabel-inyang', 'Barr. Nsikak Umoh': 'nsikak-umoh',
  'Engr. Grace Etim': 'grace-etim', 'Engr. Daniel Umoh': 'daniel-umoh', 'Bldr. Samuel Akpan': 'samuel-akpan',
  'Insp. Blessing Udo': 'blessing-udo', 'Barr. Aniekan Essien': 'aniekan-essien', 'Arc. Daniel Obong': 'daniel-obong',
};
for (const p of profiles as Array<{ full_name: string; avatar_url: string | null }>) {
  const file = AVATARS[p.full_name];
  if (file) p.avatar_url = `/avatars/${file}.svg`;
}
// Nested person snapshots were taken before the pictures were set; fill them in.
for (const l of professional_listings as Array<{ person?: { id: string; avatar_url?: string | null } | null }>) {
  if (l.person) l.person.avatar_url = (profiles.find((x) => x.id === l.person!.id)?.avatar_url as string | null) ?? null;
}

/**
 * The client "Find professionals" directory: every published, verified
 * professional, optionally filtered by partner_type, available ones first.
 * Backs the `list_professionals` RPC in the mock client.
 */
export function listProfessionals(type: string | null, listingRows: Record<string, unknown>[], livePartners: Record<string, unknown>[], liveProfiles: Record<string, unknown>[]) {
  const partnerRows = livePartners as unknown as typeof partners;
  const byPartner = new Map(partnerRows.map((p) => [p.id, p]));
  const byProfile = new Map(partnerRows.map((p) => [p.profile_id, p]));
  return listingRows
    .filter((l) => l.is_published !== false && (!type || l.partner_type === type))
    .map((l) => {
      const partner = (l.partner_id ? byPartner.get(l.partner_id as string) : undefined) ?? byProfile.get(l.profile_id as string);
      const person = l.person as { full_name?: string } | null;
      return {
        partner_id: (l.partner_id as string) ?? partner?.id ?? (l.id as string),
        full_name: partner?.full_name ?? person?.full_name ?? 'Professional',
        avatar_url: (liveProfiles.find((x) => x.id === (partner?.profile_id ?? l.profile_id))?.avatar_url as string | null) ?? null,
        partner_type: l.partner_type as string,
        company: partner?.company ?? null,
        registration_body: partner?.registration_body ?? null,
        verified_since: partner?.verified_at ?? null,
        headline: (l.headline as string) ?? null,
        bio: (l.bio as string) ?? null,
        city: (l.city as string) ?? partner?.city ?? null,
        years_experience: partner?.years_experience ?? null,
        rate_ngn: l.rate_ngn as number,
        rate_unit: l.rate_unit as string,
        services: (l.services as string[]) ?? [],
        work_days: (l.work_days as number[]) ?? [1, 2, 3, 4, 5],
        next_available: (l.next_available as string) ?? dayIso(2),
        accepting_work: l.accepting_work == null ? true : (l.accepting_work as boolean),
      };
    })
    .sort((a, b) => Number(b.accepting_work) - Number(a.accepting_work));
}

// Certificates / credentials per professional
const certificate = (partner_id: string, profile_id: string, kind: string, body: string, number: string, title: string, status: string, offIssued: number, offExpires: number | null) => ({
  id: id(`cert-${partner_id}-${kind}`), partner_id, profile_id, kind, body, number, title, status,
  issued_on: dayIso(offIssued), expires_on: offExpires == null ? null : dayIso(offExpires),
  file_path: `certs/${partner_id}/${kind}.pdf`, uploaded_at: tsIso(offIssued + 2),
});
const professional_certificates = [
  certificate(PN_ENG, U_ENG, 'registration', 'COREN', 'R.24680', 'COREN Practising Licence', 'verified', -400, 180),
  certificate(PN_ENG, U_ENG, 'degree', 'University of Uyo', 'BENG/2009', 'B.Eng Civil Engineering', 'verified', -4200, null),
  certificate(PN_ENG, U_ENG, 'insurance', 'Leadway Assurance', 'PI-99812', 'Professional Indemnity Insurance', 'pending', -30, 335),
  certificate(PN_ARC, U_ARC, 'registration', 'ARCON', 'A.13579', 'ARCON Registration Certificate', 'verified', -300, 240),
  certificate(PN_ARC, U_ARC, 'license', 'ARCON', 'PL-2025-ARC', 'ARCON Practising Licence 2025', 'verified', -200, 165),
  certificate(PN_ARC, U_ARC, 'degree', 'Ahmadu Bello University', 'MARCH/2015', 'M.Sc Architecture', 'verified', -3600, null),
  certificate(PN_ARC, U_ARC, 'insurance', 'AIICO Insurance', 'PI-ARC-7781', 'Professional Indemnity Insurance', 'pending', -20, 345),
  certificate(PN_LAW, U_LAW, 'registration', 'Supreme Court of Nigeria', 'SCN.044221', 'Call to Bar / Enrolment', 'verified', -5000, null),
  certificate(PN_LAW, U_LAW, 'registration', 'NBA', 'NBA-2024', 'NBA Practising Certificate 2025', 'verified', -300, 65),
  certificate(PN_INSP, U_INSP, 'registration', 'COREN', 'R.12345', 'COREN Practising Licence', 'verified', -380, 200),
  certificate(PN_INSP, U_INSP, 'training', 'Plumbline', 'TRN-0007', 'Plumbline Inspector Induction', 'verified', -150, null),
];

// Earnings ledger (fees Plumbline pays the professional). status: available | pending | paid
const earn = (partner_id: string, profile_id: string, project_id: string, project_title: string, service: string, amount_ngn: number, status: string, offEarned: number, offPaid: number | null, n: number) => ({
  id: id(`earn-${partner_id}-${n}`), partner_id, profile_id, project_id, project_title, service, amount_ngn, status,
  earned_on: dayIso(offEarned), paid_on: offPaid == null ? null : dayIso(offPaid),
});
const professional_earnings = [
  // engineer
  earn(PN_ENG, U_ENG, P_MAIN, projects[0].title, 'Foundation reinforcement review', 120_000, 'paid', -98, -84, 1),
  earn(PN_ENG, U_ENG, P_MAIN, projects[0].title, 'DPC & oversite review', 120_000, 'paid', -56, -42, 2),
  earn(PN_ENG, U_ENG, P_SECOND, projects[1].title, 'Roof structure second opinion', 120_000, 'available', -8, null, 3),
  earn(PN_ENG, U_ENG, P_MAIN, projects[0].title, 'Blockwork to lintel review', 120_000, 'available', -3, null, 4),
  earn(PN_ENG, U_ENG, P_MAIN, projects[0].title, 'Lintel pour reinforcement check', 120_000, 'pending', 2, null, 5),
  // architect
  earn(PN_ARC, U_ARC, P_MAIN, projects[0].title, 'Ground floor drawing review', 95_000, 'paid', -70, -60, 1),
  earn(PN_ARC, U_ARC, P_MAIN, projects[0].title, 'Roof framing drawing set', 95_000, 'available', -5, null, 2),
  // lawyer
  earn(PN_LAW, U_LAW, P_MAIN, projects[0].title, 'Title verification — C of O', 150_000, 'paid', -12, -8, 1),
  earn(PN_LAW, U_LAW, P_MAIN, projects[0].title, 'Contractor agreement review', 150_000, 'available', -3, null, 2),
  // inspector
  earn(PN_INSP, U_INSP, P_MAIN, projects[0].title, 'Setting out & foundation inspection', 85_000, 'paid', -99, -92, 1),
  earn(PN_INSP, U_INSP, P_MAIN, projects[0].title, 'DPC & oversite inspection', 85_000, 'paid', -57, -50, 2),
  earn(PN_INSP, U_INSP, P_MAIN, projects[0].title, 'Blockwork inspection (scheduled)', 85_000, 'pending', 2, null, 3),
];

// Withdrawals (professional moving their available balance to their bank)
const professional_withdrawals = [
  { id: id('wd-eng-1'), partner_id: PN_ENG, profile_id: U_ENG, amount_ngn: 240_000, status: 'paid', method: 'bank_transfer', destination: 'GTBank ••• 4471', reference: 'PLW-24091', requested_at: tsIso(-40), settled_at: tsIso(-39) },
  { id: id('wd-eng-2'), partner_id: PN_ENG, profile_id: U_ENG, amount_ngn: 120_000, status: 'processing', method: 'bank_transfer', destination: 'GTBank ••• 4471', reference: 'PLW-24210', requested_at: tsIso(-1), settled_at: null },
  { id: id('wd-arc-1'), partner_id: PN_ARC, profile_id: U_ARC, amount_ngn: 95_000, status: 'paid', method: 'bank_transfer', destination: 'Access ••• 8820', reference: 'PLW-24055', requested_at: tsIso(-55), settled_at: tsIso(-54) },
  { id: id('wd-law-1'), partner_id: PN_LAW, profile_id: U_LAW, amount_ngn: 150_000, status: 'paid', method: 'bank_transfer', destination: 'Zenith ••• 1092', reference: 'PLW-24011', requested_at: tsIso(-7), settled_at: tsIso(-6) },
  { id: id('wd-insp-1'), partner_id: PN_INSP, profile_id: U_INSP, amount_ngn: 170_000, status: 'paid', method: 'bank_transfer', destination: 'UBA ••• 3356', reference: 'PLW-24003', requested_at: tsIso(-88), settled_at: tsIso(-87) },
];

const bank_accounts = [
  { id: id('bank-eng'), partner_id: PN_ENG, profile_id: U_ENG, bank_name: 'GTBank', account_name: 'Victor Udoh', account_number_masked: '••• 4471', is_default: true },
  { id: id('bank-arc'), partner_id: PN_ARC, profile_id: U_ARC, bank_name: 'Access Bank', account_name: 'Mabel Inyang', account_number_masked: '••• 8820', is_default: true },
  { id: id('bank-law'), partner_id: PN_LAW, profile_id: U_LAW, bank_name: 'Zenith Bank', account_name: 'Nsikak Umoh', account_number_masked: '••• 1092', is_default: true },
  { id: id('bank-insp'), partner_id: PN_INSP, profile_id: U_INSP, bank_name: 'UBA', account_name: 'Emem Bassey', account_number_masked: '••• 3356', is_default: true },
];

// Conversations with owners, so the professional has a "client chat" to open
const T_ENG = id('t-eng'), T_ARC = id('t-arc');
threads.push(
  { id: T_ENG, project_id: P_MAIN, kind: 'direct', title: 'Engineer & owner', last_message_at: tsIso(-3, 14), members: [] },
  { id: T_ARC, project_id: P_MAIN, kind: 'direct', title: 'Architect & owner', last_message_at: tsIso(-5, 10), members: [] },
);
thread_members.push(
  { id: id('tm-eng-0'), thread_id: T_ENG, profile_id: U_CUST, last_read_at: tsIso(-3, 15) },
  { id: id('tm-eng-1'), thread_id: T_ENG, profile_id: U_ENG, last_read_at: tsIso(-3, 14) },
  { id: id('tm-arc-0'), thread_id: T_ARC, profile_id: U_CUST, last_read_at: tsIso(-5, 11) },
  { id: id('tm-arc-1'), thread_id: T_ARC, profile_id: U_ARC, last_read_at: tsIso(-5, 10) },
  // put the inspector into the team thread so they have a client chat too
  { id: id('tm-team-insp'), thread_id: T_TEAM, profile_id: U_INSP, last_read_at: tsIso(-3, 9) },
);
messages.push(
  { id: id('msg-eng-0'), thread_id: T_ENG, project_id: P_MAIN, sender_id: U_ENG, body: 'I reviewed the foundation reinforcement. Spacing is correct; I flagged one cover-block issue to the PM.', attachment_name: null, attachment_path: null, created_at: tsIso(-4, 10), sender: personOf(U_ENG) },
  { id: id('msg-eng-1'), thread_id: T_ENG, project_id: P_MAIN, sender_id: U_CUST, body: 'Thank you, Engr. Udoh. Is it safe to approve the next payment?', attachment_name: null, attachment_path: null, created_at: tsIso(-3, 14), sender: personOf(U_CUST) },
  { id: id('msg-arc-0'), thread_id: T_ARC, project_id: P_MAIN, sender_id: U_ARC, body: 'The revised ground floor plan is uploaded for your approval — I moved the kitchen as we discussed.', attachment_name: null, attachment_path: null, created_at: tsIso(-5, 10), sender: personOf(U_ARC) },
);

// Architect-authored drawings (so the architect sees "My drawings" and owners see the author)
drawings.push(
  { id: id('dr-arc-0'), project_id: P_MAIN, title: 'Elevations', revision: 3, notes: 'Front and rear elevations for the duplex.', client_note: 'Can we raise the parapet 300mm?', status: 'changes_requested', storage_path: `${P_MAIN}/elevations-r3.pdf`, uploaded_by: U_ARC, created_at: tsIso(-2), uploader: personOf(U_ARC) },
  { id: id('dr-arc-1'), project_id: P_MAIN, title: 'Window & door schedule', revision: 1, notes: 'Schedule for the contractor to price.', client_note: null, status: 'shared', storage_path: `${P_MAIN}/schedule-r1.pdf`, uploaded_by: U_ARC, created_at: tsIso(-6), uploader: personOf(U_ARC) },
  { id: id('dr-arc-2'), project_id: P_MAIN, title: 'Ground floor plan', revision: 2, notes: 'Updated kitchen layout as discussed.', client_note: 'Approved — thank you.', status: 'approved', storage_path: `${P_MAIN}/gf-plan-r2.pdf`, uploaded_by: U_ARC, created_at: tsIso(-12), uploader: personOf(U_ARC) },
);

// which projects each professional is on (drives my_team_projects RPC)
const teamProject = (project_id: string, role: string) => {
  const p = projects.find((x) => x.id === project_id)!;
  return { project_id, code: p.code, title: p.title, address: p.address, city: p.city, status: p.status, role, customer_name: (p.customer as { full_name?: string } | null)?.full_name ?? null, added_at: tsIso(-60) };
};
const teamProjectsByUser: Record<string, ReturnType<typeof teamProject>[]> = {
  [U_ENG]: [teamProject(P_MAIN, 'engineer'), teamProject(P_SECOND, 'engineer')],
  [U_ARC]: [teamProject(P_MAIN, 'architect')],
  [U_LAW]: [teamProject(P_MAIN, 'lawyer')],
  [U_INSP]: [teamProject(P_MAIN, 'inspector')],
};
// The team table is what the app reads, so everyone above has a row in it.
for (const [profile_id, list] of Object.entries(teamProjectsByUser)) {
  for (const t of list) {
    if (!project_team.some((x) => x.project_id === t.project_id && x.profile_id === profile_id)) {
      const person = profiles.find((x) => x.id === profile_id);
      project_team.push({ id: id(`pt-${profile_id}-${t.project_id}`), project_id: t.project_id, profile_id, role: t.role, person: { id: profile_id, full_name: person?.full_name ?? '' } } as (typeof project_team)[number]);
    }
  }
}

/* ---- Site labour: float the site lead draws from, worker roster, payouts ---- */
const site_floats = [
  { id: id('float-main'), project_id: P_MAIN, funded_ngn: 3_000_000, funded_by: 'Grace Okon (owner)', last_funded_at: tsIso(-10), note: 'Labour float released for the blockwork stage.' },
  { id: id('float-second'), project_id: P_SECOND, funded_ngn: 800_000, funded_by: 'David Ekpo (owner)', last_funded_at: tsIso(-6), note: 'Roof-stage labour.' },
];
const workerRows: [string, string, string, number, string][] = [
  // project, name, trade, daily_rate, phone
  [P_MAIN, 'Okon Bassey', 'Mason', 25_000, '+234 803 411 0091'],
  [P_MAIN, 'Effiong Udo', 'Labourer', 12_000, '+234 806 220 1134'],
  [P_MAIN, 'Aniekan Sunday', 'Carpenter', 20_000, '+234 805 909 7781'],
  [P_MAIN, 'Mfon Akpan', 'Iron bender', 22_000, '+234 807 554 2290'],
  [P_SECOND, 'Sunday Etim', 'Mason', 24_000, '+234 802 118 6650'],
  [P_SECOND, 'Blessing Asuquo', 'Labourer', 12_000, '+234 809 330 4412'],
];
const site_workers = workerRows.map(([project_id, name, trade, daily_rate_ngn, phone], i) => ({
  id: id(`worker-${i}`), project_id, name, trade, daily_rate_ngn, phone, active: true, created_at: tsIso(-30),
}));
const workerId = (name: string) => site_workers.find((w) => w.name === name)!.id;
const pay = (project_id: string, name: string, trade: string, days: number, rate: number, method: string, status: string, by: string, byName: string, off: number, n: number, note = '') => ({
  id: id(`wp-${n}`), project_id, worker_id: workerId(name), worker_name: name, trade, days, rate_ngn: rate,
  amount_ngn: days * rate, method, status, paid_by: by, paid_by_name: byName, paid_at: tsIso(off), note,
});
const worker_payments = [
  pay(P_MAIN, 'Okon Bassey', 'Mason', 4, 25_000, 'bank_transfer', 'paid', U_ENG, 'Engr. Victor Udoh', -2, 1),
  pay(P_MAIN, 'Effiong Udo', 'Labourer', 5, 12_000, 'cash', 'paid', U_ENG, 'Engr. Victor Udoh', -2, 2),
  pay(P_MAIN, 'Aniekan Sunday', 'Carpenter', 3, 20_000, 'bank_transfer', 'paid', U_INSP, 'Engr. Emem Bassey', -5, 3),
  pay(P_MAIN, 'Mfon Akpan', 'Iron bender', 6, 22_000, 'bank_transfer', 'paid', U_ENG, 'Engr. Victor Udoh', -6, 4),
  pay(P_MAIN, 'Okon Bassey', 'Mason', 6, 25_000, 'bank_transfer', 'paid', U_ENG, 'Engr. Victor Udoh', -9, 5),
  pay(P_MAIN, 'Effiong Udo', 'Labourer', 7, 12_000, 'cash', 'paid', U_ENG, 'Engr. Victor Udoh', -9, 6),
  pay(P_MAIN, 'Aniekan Sunday', 'Carpenter', 5, 20_000, 'bank_transfer', 'paid', U_INSP, 'Engr. Emem Bassey', -12, 7),
  pay(P_MAIN, 'Mfon Akpan', 'Iron bender', 8, 22_000, 'bank_transfer', 'paid', U_ENG, 'Engr. Victor Udoh', -14, 8),
  pay(P_SECOND, 'Sunday Etim', 'Mason', 5, 24_000, 'bank_transfer', 'paid', U_ENG, 'Engr. Victor Udoh', -3, 9),
  pay(P_SECOND, 'Blessing Asuquo', 'Labourer', 6, 12_000, 'cash', 'paid', U_ENG, 'Engr. Victor Udoh', -3, 10),
];

// Two more staff, each with a narrower job (see src/lib/permissions.ts).
profiles.push(
  { id: id('u-reviewer'), full_name: 'Engr. Iniobong Essien', email: 'reviewer@demo.plumbline.ng', phone: '+234 803 000 0005', role: 'ops', avatar_url: null, identity_status: 'verified' },
  { id: id('u-finance'), full_name: 'Uwem Nkanta', email: 'finance@demo.plumbline.ng', phone: '+234 803 000 0006', role: 'ops', avatar_url: null, identity_status: 'verified' },
);

export interface Persona { role: string; profileId: string; partnerId: string | null; partnerType: string | null; isStaff: boolean }
export const PERSONAS: Record<string, Persona> = {
  customer: { role: 'customer', profileId: U_CUST, partnerId: null, partnerType: null, isStaff: false },
  engineer: { role: 'customer', profileId: U_ENG, partnerId: PN_ENG, partnerType: 'engineer', isStaff: false },
  architect: { role: 'customer', profileId: U_ARC, partnerId: PN_ARC, partnerType: 'architect', isStaff: false },
  lawyer: { role: 'customer', profileId: U_LAW, partnerId: PN_LAW, partnerType: 'lawyer', isStaff: false },
  inspector: { role: 'inspector', profileId: U_INSP, partnerId: PN_INSP, partnerType: 'inspector', isStaff: false },
  ops: { role: 'ops', profileId: U_OPS, partnerId: null, partnerType: null, isStaff: true },
  reviewer: { role: 'ops', profileId: id('u-reviewer'), partnerId: null, partnerType: null, isStaff: true },
  finance: { role: 'ops', profileId: id('u-finance'), partnerId: null, partnerType: null, isStaff: true },
  admin: { role: 'admin', profileId: U_ADMIN, partnerId: null, partnerType: null, isStaff: true },
};

export function personaUser(role: string) {
  const persona = PERSONAS[role] ?? PERSONAS.customer;
  const p = profiles.find((x) => x.id === persona.profileId)!;
  return {
    id: p.id, aud: 'authenticated', role: 'authenticated', email: p.email,
    user_metadata: { full_name: p.full_name, phone: p.phone }, app_metadata: {}, created_at: tsIso(-200),
  };
}

export const tables: Record<string, Record<string, unknown>[]> = {
  profiles, projects, milestones, inspection_visits, inspection_reports, defects,
  report_addenda, media, approvals, invoices, payments, expenses, inventory_items,
  safety_observations, drawings, documents, project_team, threads, thread_members,
  messages, legal_matters, legal_documents, legal_document_access, activity, equipment, partners, leads, professional_listings,
  professional_requests, identity_checks, professional_certificates, professional_earnings,
  professional_withdrawals, bank_accounts, site_floats, site_workers, worker_payments,
};
