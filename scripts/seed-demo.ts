/**
 * Fills a Supabase project with demo users and data so every screen has something to show.
 *   npm run seed:demo
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.
 * Do NOT run this against your live production database.
 */
import { config } from 'dotenv';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { checklistFor, DEFAULT_STAGES } from '../src/lib/checklists';

config({ path: '.env.local' });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.');
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
const PASSWORD = process.env.DEMO_PASSWORD ?? 'Plumbline-demo-2026';

const DAY = 86_400_000;
const dayIso = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);
const tsIso = (offsetDays: number, hour = 10) => {
  const d = new Date(Date.now() + offsetDays * DAY);
  d.setUTCHours(hour - 1, 0, 0, 0); // hour in Lagos time
  return d.toISOString();
};

type Row = { id: string; name?: string; sort_order?: number };

async function must<T = Row[]>(p: PromiseLike<{ data: unknown; error: { message: string } | null }>, what: string): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(`${what}: ${error.message}`);
  return data as T;
}

async function ensureUser(email: string, fullName: string, role: string, phone: string) {
  let id: string | undefined;
  const created = await db.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone },
  });
  if (created.data.user) id = created.data.user.id;
  else {
    for (let page = 1; page < 20 && !id; page++) {
      const { data } = await db.auth.admin.listUsers({ page, perPage: 200 });
      id = data.users.find((u: { email?: string; id: string }) => u.email === email)?.id;
      if (!data.users.length) break;
    }
  }
  if (!id) throw new Error(`Could not create or find ${email}`);
  // Demo people count as ID-checked so the demo doesn't stop at /verify-identity.
  await must<unknown>(
    db.from('profiles').update({ role, full_name: fullName, phone, identity_status: 'verified', identity_verified_at: new Date().toISOString() }).eq('id', id),
    `profile ${email}`,
  );
  return id;
}

async function main() {
  const existing = await must(db.from('projects').select('id').ilike('title', '%(demo)%').limit(1), 'check');
  if (existing.length) {
    console.log('Demo data already exists. Delete the demo projects first if you want to reseed.');
    return;
  }

  console.log('Creating demo users…');
  const admin = await ensureUser('admin@demo.plumbline.ng', 'Ime Etim', 'admin', '+234 803 000 0001');
  const ops = await ensureUser('ops@demo.plumbline.ng', 'Aniekan Udo', 'ops', '+234 803 000 0002');
  const inspector = await ensureUser('inspector@demo.plumbline.ng', 'Engr. Emem Bassey', 'inspector', '+234 803 000 0003');
  const inspector2 = await ensureUser('inspector2@demo.plumbline.ng', 'Bldr. Ubong Akpan', 'inspector', '+234 803 000 0004');
  const customer = await ensureUser('owner@demo.plumbline.ng', 'Grace Okon', 'customer', '+44 7700 900123');
  const customer2 = await ensureUser('owner2@demo.plumbline.ng', 'David Ekpo', 'customer', '+1 713 555 0142');

  console.log('Creating projects…');
  const [main, second, third] = await must(
    db
      .from('projects')
      .insert([
        {
          title: '4-bedroom duplex, Ewet Housing (demo)',
          customer_id: customer,
          project_manager_id: ops,
          service: 'milestone_plan',
          address: 'Plot 14, Road 3, Ewet Housing Estate',
          latitude: 5.0213,
          longitude: 7.9339,
          budget_ngn: 50_000_000,
          fee_ngn: 4_200_000,
          start_date: dayIso(-120),
          target_completion: dayIso(240),
          contractor_name: 'Etinan Builders Ltd',
          contractor_phone: '+234 802 111 2233',
        },
        {
          title: 'Bungalow renovation, Shelter Afrique (demo)',
          customer_id: customer2,
          project_manager_id: ops,
          service: 'single_visit',
          address: '7 Shelter Afrique Estate',
          latitude: 5.0464,
          longitude: 7.9052,
          budget_ngn: 18_000_000,
          fee_ngn: 900_000,
          start_date: dayIso(-40),
          target_completion: dayIso(80),
          contractor_name: 'Nsit Works',
        },
        {
          title: 'Land purchase check, Nwaniba Road (demo)',
          customer_id: customer2,
          service: 'land_check',
          address: 'Off Nwaniba Road',
          fee_ngn: 450_000,
          start_date: dayIso(-20),
          target_completion: dayIso(10),
        },
      ])
      .select('id'),
    'projects',
  );

  // ---------------- stages for the main project
  const span = 360 / DEFAULT_STAGES.length;
  const stages = await must(
    db
      .from('milestones')
      .insert(
        DEFAULT_STAGES.map((name, i) => ({
          project_id: main.id,
          name,
          sort_order: i + 1,
          start_date: dayIso(-120 + Math.round(span * i)),
          end_date: dayIso(-120 + Math.round(span * (i + 1)) - 1),
          progress: i < 2 ? 100 : i === 2 ? 60 : 0,
          status: i < 2 ? 'completed' : i === 2 ? 'in_progress' : 'not_started',
        })),
      )
      .select('id, name, sort_order')
      .order('sort_order'),
    'milestones',
  );
  await must(
    db.from('milestones').insert([
      { project_id: second.id, name: 'Roof and ceiling repairs', sort_order: 1, start_date: dayIso(-40), end_date: dayIso(20), progress: 70, status: 'in_progress' },
      { project_id: second.id, name: 'Finishing', sort_order: 2, start_date: dayIso(21), end_date: dayIso(80), progress: 0, status: 'not_started' },
    ]),
    'milestones 2',
  );

  // ---------------- visits and released reports
  console.log('Creating inspections…');
  const visits = await must(
    db
      .from('inspection_visits')
      .insert([
        { project_id: main.id, milestone_id: stages[0].id, inspector_id: inspector, scheduled_for: tsIso(-100), conflict_declared: true, conflict_declared_at: tsIso(-100), created_by: ops },
        { project_id: main.id, milestone_id: stages[1].id, inspector_id: inspector, scheduled_for: tsIso(-58), conflict_declared: true, conflict_declared_at: tsIso(-58), created_by: ops },
        { project_id: main.id, milestone_id: stages[2].id, inspector_id: inspector, scheduled_for: tsIso(2, 11), created_by: ops },
        { project_id: second.id, inspector_id: inspector2, scheduled_for: tsIso(5, 9), created_by: ops },
      ])
      .select('id'),
    'visits',
  );

  const reportSpecs = [
    { visit: visits[0], stage: stages[0].name ?? '', rating: 'on_track', fail: 'Reinforcement spacing and cover correct', failNote: 'Cover blocks missing on east trench; fixed before pour (see addendum).', defects: [] as { title: string; severity: string; detail: string }[], days: -100 },
    {
      visit: visits[1],
      stage: stages[1].name ?? '',
      rating: 'minor_issues',
      fail: 'Hardcore/backfill compacted',
      failNote: 'Soft spots near the kitchen area; needs further compaction before oversite concrete.',
      defects: [
        { title: 'Backfill not fully compacted at kitchen area', severity: 'major', detail: 'Approx. 3 m². Re-compact in layers before casting.' },
        { title: 'DPC membrane torn at rear corner', severity: 'minor', detail: 'Patch with a 300 mm lap.' },
      ],
      days: -58,
    },
  ];

  for (const r of reportSpecs) {
    const checklist = checklistFor(r.stage).map((c) => ({
      ...c,
      result: c.label === r.fail ? 'fail' : 'pass',
      note: c.label === r.fail ? r.failNote : '',
    }));
    const summary = `Inspected the ${r.stage.toLowerCase()} stage against the approved drawings. ${r.rating === 'on_track' ? 'Work is in line with the drawings.' : 'Work is broadly in line, with the issues listed below to fix before the next payment.'}`;
    const report = await must<Row>(
      db.from('inspection_reports').insert({ visit_id: r.visit.id, project_id: main.id, checklist, summary, rating: r.rating }).select('id').single(),
      'report',
    );
    if (r.defects.length) {
      await must(db.from('defects').insert(r.defects.map((d) => ({ ...d, report_id: report.id, project_id: main.id }))), 'defects');
    }
    const hash = createHash('sha256').update(JSON.stringify(checklist) + summary + r.rating).digest('hex');
    await must(db.from('inspection_reports').update({ status: 'submitted', submitted_at: tsIso(r.days, 15), report_hash: hash }).eq('id', report.id), 'submit');
    await must(db.from('inspection_reports').update({ released_at: tsIso(r.days + 1, 9), reviewed_by: ops }).eq('id', report.id), 'release');
    await must(db.from('inspection_visits').update({ status: 'released' }).eq('id', r.visit.id), 'visit status');
    if (r.rating === 'on_track') {
      await must(
        db.from('report_addenda').insert({ report_id: report.id, author_id: inspector, body: 'Follow-up: cover blocks were installed and checked on site before the concrete pour.' }),
        'addendum',
      );
    }
  }

  // ---------------- approvals, expenses, materials, safety
  console.log('Creating approvals, expenses, materials and safety…');
  await must(
    db.from('approvals').insert([
      {
        project_id: main.id,
        title: 'Contractor payment: blockwork to lintel (60%)',
        kind: 'payment_request',
        amount_ngn: 4_200_000,
        requested_by_name: 'Etinan Builders Ltd',
        description: 'Second instalment for blockwork. Our next inspection is scheduled before the lintel pour — consider waiting for that report.',
        created_by: ops,
      },
      {
        project_id: main.id,
        title: 'Variation: change roof from aluminium to stone-coated sheets',
        kind: 'variation',
        amount_ngn: 1_350_000,
        requested_by_name: 'Etinan Builders Ltd',
        status: 'approved',
        decided_by: customer,
        decided_at: tsIso(-30),
        decision_note: 'Approved — please use the brand in the quotation.',
        created_by: ops,
      },
    ]),
    'approvals',
  );

  await must(
    db.from('expenses').insert([
      { project_id: main.id, description: 'Setting out and excavation labour', category: 'labour', amount_ngn: 1_150_000, incurred_on: dayIso(-115), recorded_by: customer },
      { project_id: main.id, description: '420 bags of cement', category: 'materials', amount_ngn: 3_990_000, incurred_on: dayIso(-108), recorded_by: customer },
      { project_id: main.id, description: '12mm and 16mm iron rods (3.2 tons)', category: 'materials', amount_ngn: 4_480_000, incurred_on: dayIso(-106), recorded_by: customer },
      { project_id: main.id, description: 'Sand and granite (8 trips)', category: 'materials', amount_ngn: 1_760_000, incurred_on: dayIso(-90), recorded_by: customer },
      { project_id: main.id, description: '6-inch blocks (4,000)', category: 'materials', amount_ngn: 3_200_000, incurred_on: dayIso(-50), recorded_by: customer },
      { project_id: main.id, description: 'Building permit (Uyo Capital City Development Authority)', category: 'permits', amount_ngn: 850_000, incurred_on: dayIso(-125), recorded_by: customer },
      { project_id: main.id, description: 'Architect’s drawings', category: 'professional', amount_ngn: 1_200_000, incurred_on: dayIso(-140), recorded_by: customer },
    ]),
    'expenses',
  );

  await must(
    db.from('inventory_items').insert([
      { project_id: main.id, material: 'Cement 50kg bags', unit: 'bags', qty_invoiced: 420, qty_delivered: 400, qty_used: 365, notes: 'Dangote 42.5R; stored on pallets under cover', checked_by: inspector },
      { project_id: main.id, material: 'Iron rods 12mm', unit: 'tons', qty_invoiced: 2, qty_delivered: 2, qty_used: 1.6, checked_by: inspector },
      { project_id: main.id, material: 'Iron rods 16mm', unit: 'tons', qty_invoiced: 1.2, qty_delivered: 1.2, qty_used: 1.1, checked_by: inspector },
      { project_id: main.id, material: '6-inch blocks', unit: 'pieces', qty_invoiced: 4000, qty_delivered: 3850, qty_used: 3400, notes: 'About 150 short of the invoice', checked_by: inspector },
    ]),
    'inventory',
  );

  await must(
    db.from('safety_observations').insert([
      { project_id: main.id, visit_id: visits[1].id, title: 'Open trench without barrier near the gate', level: 'medium', status: 'closed', observed_at: tsIso(-58, 12), closed_at: tsIso(-50), reported_by: inspector },
      { project_id: main.id, title: 'Workers on scaffold without helmets', level: 'high', observed_at: tsIso(-6, 11), reported_by: ops },
    ]),
    'safety',
  );

  // ---------------- invoices over the last year (drives the revenue chart)
  console.log('Creating invoices…');
  const invoices = [
    { project_id: main.id, description: 'Milestone plan — instalment 1 of 4', amount_ngn: 1_050_000, status: 'paid', issued_on: dayIso(-125), paid_on: dayIso(-120) },
    { project_id: main.id, description: 'Milestone plan — instalment 2 of 4', amount_ngn: 1_050_000, status: 'paid', issued_on: dayIso(-65), paid_on: dayIso(-58) },
    { project_id: main.id, description: 'Milestone plan — instalment 3 of 4', amount_ngn: 1_050_000, status: 'sent', issued_on: dayIso(-5), due_on: dayIso(9) },
    { project_id: second.id, description: 'Single verification visit', amount_ngn: 900_000, status: 'paid', issued_on: dayIso(-38), paid_on: dayIso(-36) },
    { project_id: third.id, description: 'Land and title check coordination', amount_ngn: 450_000, status: 'overdue', issued_on: dayIso(-25), due_on: dayIso(-11) },
  ];
  // earlier (completed) work so the chart has a year of history
  for (let m = 11; m >= 5; m--) {
    invoices.push({ project_id: second.id, description: `Earlier inspection work (month -${m})`, amount_ngn: 300_000 + m * 45_000, status: 'paid', issued_on: dayIso(-m * 30 - 4), paid_on: dayIso(-m * 30) });
  }
  await must(db.from('invoices').insert(invoices), 'invoices');

  // ---------------- equipment, partners, leads
  console.log('Creating equipment, partners and leads…');
  await must(
    db.from('equipment').insert([
      { name: 'Laser level', category: 'Measuring', serial_no: 'LL-2207', status: 'in_use', assigned_to: inspector, project_id: main.id, last_calibrated_on: dayIso(-200) },
      { name: 'Moisture meter', category: 'Testing', serial_no: 'MM-0415', status: 'available', last_calibrated_on: dayIso(-90) },
      { name: 'Measuring wheel', category: 'Measuring', status: 'available' },
      { name: 'Rugged tablet (Android)', category: 'Devices', serial_no: 'TB-1180', status: 'in_use', assigned_to: inspector2 },
      { name: 'Rebound hammer', category: 'Testing', serial_no: 'RH-0042', status: 'maintenance', last_calibrated_on: dayIso(-420), notes: 'Due for recalibration' },
    ]),
    'equipment',
  );

  await must(
    db.from('partners').insert([
      { profile_id: inspector, full_name: 'Engr. Emem Bassey', partner_type: 'inspector', registration_body: 'COREN', registration_number: 'R.12345', phone: '+234 803 000 0003', status: 'verified', verified_at: tsIso(-150), next_review_on: dayIso(215), notes: 'Trial inspection passed; 2 references checked' },
      { profile_id: inspector2, full_name: 'Bldr. Ubong Akpan', partner_type: 'inspector', registration_body: 'CORBON', registration_number: 'B.67890', phone: '+234 803 000 0004', status: 'verified', verified_at: tsIso(-370), next_review_on: dayIso(-5) },
      { full_name: 'Barr. Nsikak Umoh', partner_type: 'lawyer', company: 'Umoh & Co.', registration_body: 'NBA', phone: '+234 805 222 3344', status: 'verified', verified_at: tsIso(-140), next_review_on: dayIso(225) },
      { full_name: 'Arc. Idara Effiong', partner_type: 'architect', registration_body: 'ARCON', status: 'pending', notes: 'Awaiting registration check' },
      { full_name: 'QS Edidiong Sam', partner_type: 'quantity_surveyor', registration_body: 'QSRBN', status: 'pending' },
    ]),
    'partners',
  );

  const leadRows = [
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
  ] as const;
  await must(
    db.from('leads').insert(
      leadRows.map(([full_name, country, project_location, service_interest, budget_range, source, status, value], i) => ({
        full_name,
        email: `${full_name.split(' ')[0].toLowerCase()}@example.com`,
        phone: `+44 7700 9001${String(i).padStart(2, '0')}`,
        country,
        project_location: `${project_location}, Uyo`,
        service_interest,
        budget_range,
        source,
        status,
        estimated_value_ngn: value,
        message: 'Building at home and want independent checks at each stage.',
        created_at: tsIso(-i * 9 - 2),
      })),
    ),
    'leads',
  );

  console.log('\nDemo data ready. Sign in with any of these (password: ' + PASSWORD + '):');
  console.log('  admin@demo.plumbline.ng      — admin dashboard');
  console.log('  ops@demo.plumbline.ng        — operations');
  console.log('  inspector@demo.plumbline.ng  — inspector app (visit in 2 days)');
  console.log('  owner@demo.plumbline.ng      — customer portal');
  void admin;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
