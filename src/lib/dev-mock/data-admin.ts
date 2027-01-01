/**
 * DEV-ONLY demo rows for the admin section: things waiting on staff, late reports, flagged
 * photos, complaints and so on. New IDs are created after data.ts has made its own, so the
 * existing demo links keep working.
 */
import { checklistFor, DEFAULT_STAGES } from '../checklists';
import { dayIso, id, tsIso } from './data';

type Row = Record<string, unknown>;

export function addAdminFixtures(tables: Record<string, Row[]>) {
  if (tables.complaints) return; // already added
  const add = (table: string, ...rows: Row[]) => (tables[table] ??= []).push(...rows);
  const find = (table: string, key: string) => tables[table].find((r) => r.id === id(key))!;
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

  const MAIN = id('p-main'), SECOND = id('p-second'), THIRD = id('p-third');
  const OPS = id('u-ops'), ADMIN = id('u-admin'), INSP = id('u-insp'), INSP2 = id('u-insp2');
  const GRACE = id('u-cust'), DAVID = id('u-cust2');

  // ---- staff jobs, join dates
  for (const p of tables.profiles) {
    p.staff_role = p.id === OPS ? 'operations' : p.id === id('u-reviewer') ? 'reviewer' : p.id === id('u-finance') ? 'finance' : null;
    p.suspended_at = null;
    p.suspended_reason = null;
    p.created_at ??= tsIso(p.id === GRACE ? -130 : p.id === DAVID ? -45 : -210);
  }
  for (const p of tables.partners) { p.suspended_at = null; p.suspended_reason = null; }
  for (const a of tables.activity) a.message ??= a.summary;

  // ---- one more live project, with an owner who has just joined
  add('profiles', { id: id('u-cust3'), full_name: 'Mfonobong Etuk', email: 'owner3@demo.plumbline.ng', phone: '+353 87 555 0199', role: 'customer', avatar_url: null, identity_status: 'review', staff_role: null, suspended_at: null, created_at: tsIso(-6) });
  Object.assign(find('projects', 'p-third'), { latitude: 5.0372, longitude: 7.9811 });

  // ---- visits: one awaiting review, one late report, one tomorrow
  const visit = (key: string, project: string, inspector: string, when: string, status: string, started: string | null) => ({
    id: id(key), project_id: project, milestone_id: project === SECOND ? id('m-second-0') : null, inspector_id: inspector, scheduled_for: when,
    status, conflict_declared: Boolean(started), conflict_declared_at: started, created_by: OPS, created_at: tsIso(-12),
  });
  add('inspection_visits',
    visit('v-sub', SECOND, INSP2, tsIso(-2, 10), 'submitted', tsIso(-2, 11)),
    visit('v-late', THIRD, INSP2, tsIso(-4, 9), 'in_progress', tsIso(-4, 10)),
    visit('v-tom', THIRD, INSP, tsIso(1, 10), 'scheduled', null),
  );
  add('inspection_reports', {
    id: id('r-sub'), visit_id: id('v-sub'), project_id: SECOND, rating: 'major_issues', status: 'submitted',
    checklist: checklistFor('Roof').map((c, i) => ({ ...c, result: i === 1 || i === 4 ? 'fail' : 'pass', note: i === 1 ? 'Two trusses are not braced at the rear.' : '' })),
    summary: 'Roof repairs are about 70% complete. Two trusses at the rear are not braced and the valley flashing is missing. Both should be fixed before the ceiling goes up.',
    submitted_at: tsIso(-2, 17), report_hash: 'c4d1e8f2a95b7036c4d1e8f2a95b7036c4d1e8f2a95b7036c4d1e8f2a95b7036', released_at: null, reviewed_by: null, created_at: tsIso(-2, 11), return_count: 0,
  });
  add('defects',
    { id: id('d-sub-0'), report_id: id('r-sub'), project_id: SECOND, title: 'Rear trusses not braced', detail: 'Two trusses. Add diagonal bracing before loading.', severity: 'urgent', status: 'open', created_at: tsIso(-2, 12) },
    { id: id('d-sub-1'), report_id: id('r-sub'), project_id: SECOND, title: 'Valley flashing missing', detail: null, severity: 'major', status: 'open', created_at: tsIso(-2, 12) },
  );
  const photo = (key: string, caption: string, taken: string, arrived: string, dist: number, off: boolean) => ({
    id: id(key), project_id: SECOND, visit_id: id('v-sub'), report_id: id('r-sub'), mime_type: 'image/jpeg', size_bytes: 1_900_000,
    sha256: (id(key) + id(key)).replace(/-/g, ''), source: 'in_app', storage_path: `${SECOND}/${id(key)}.jpg`, device_captured_at: taken, uploaded_at: arrived,
    latitude: 5.0464 + dist / 111_000, longitude: 7.9052, accuracy_m: 9, distance_from_site_m: dist, off_site: off, caption, uploaded_by: INSP2,
  });
  add('media',
    photo('ph-0', 'Rear trusses without bracing', tsIso(-2, 12), tsIso(-2, 12), 14, false),
    photo('ph-1', 'Valley, flashing missing', tsIso(-2, 12), tsIso(-1, 8), 21, false),
    photo('ph-2', 'Ridge capping', tsIso(0, 12), tsIso(-2, 12), 18, false),
    photo('ph-3', 'Roofing sheets in store', tsIso(-2, 14), tsIso(-2, 14), 1840, true),
  );
  add('evidence_reviews', { id: id('er-0'), media_id: id('media-5'), outcome: 'accepted', note: 'Taken at the supplier’s yard on purpose, before delivery.', reviewed_by: OPS, created_at: tsIso(-5) });

  // ---- approvals by professionals, ID checks and requests, in the shape of the real tables
  Object.assign(find('partners', 'pn-3'), { profile_id: null, phone: '+234 802 900 1122', email: 'idara@example.com', registration_number: 'A.40012', applied_online: true, city: 'Uyo', years_experience: 7 });
  tables.identity_checks.length = 0;
  add('identity_checks',
    { id: id('ic-0'), profile_id: id('u-cust3'), method: 'vnin', outcome: 'review', face_confidence: 86, liveness_passed: true, liveness_probability: 97, name_on_record: 'Mfonobong J. Etuk-Udo', name_matches: false, id_type: null, reason: 'The name on the NIN record differs from the account name.', test_mode: true, reviewed_at: null, created_at: hoursAgo(20) },
    { id: id('ic-1'), profile_id: GRACE, method: 'photo_id', outcome: 'verified', face_confidence: 98, liveness_passed: true, liveness_probability: 99, name_on_record: 'Grace Okon', name_matches: true, id_type: 'Passport', reason: null, test_mode: true, reviewed_at: null, created_at: tsIso(-15) },
    { id: id('ic-2'), profile_id: DAVID, method: 'photo_id', outcome: 'failed', face_confidence: 41, liveness_passed: false, liveness_probability: 22, name_on_record: null, name_matches: null, id_type: 'Driver’s licence', reason: 'The selfie didn’t look like a live person.', test_mode: true, reviewed_at: null, created_at: tsIso(-9) },
  );
  Object.assign(find('professional_requests', 'pr-0'), { customer_id: GRACE, partner_id: id('pn-0'), partner_name: 'Engr. Emem Bassey', service: 'Stage inspections', preferred_date: dayIso(-18), message: 'Please join as our stage inspector.', quoted_ngn: 85_000, rate_unit: 'per_visit', independence_confirmed: true, decided_at: tsIso(-19), decided_by: OPS });
  add('professional_requests',
    { id: id('pr-1'), project_id: SECOND, customer_id: DAVID, partner_id: id('pn-eng'), partner_name: 'Engr. Victor Udoh', partner_type: 'engineer', service: 'Second-opinion site visit', preferred_date: dayIso(4), message: 'I would like an engineer to look at the rear trusses.', quoted_ngn: 120_000, rate_unit: 'per_visit', status: 'requested', independence_confirmed: false, staff_note: null, created_at: hoursAgo(9), decided_at: null },
    { id: id('pr-2'), project_id: THIRD, customer_id: DAVID, partner_id: id('pn-law'), partner_name: 'Barr. Nsikak Umoh', partner_type: 'lawyer', service: 'Title verification', preferred_date: dayIso(2), message: null, quoted_ngn: 150_000, rate_unit: 'per_case', status: 'requested', independence_confirmed: false, staff_note: null, created_at: hoursAgo(30), decided_at: null },
  );

  // ---- money
  const inv = (n: number, project: string, description: string, amount: number, status: string, issued: number, due: number, paid: number | null) => ({
    id: id(`inv-x${n}`), project_id: project, number: `INV-${String(n).padStart(4, '0')}`, description, amount_ngn: amount, status,
    issued_on: dayIso(issued), due_on: dayIso(due), paid_on: paid == null ? null : dayIso(paid), created_at: tsIso(issued),
  });
  add('invoices',
    inv(6, SECOND, 'Second visit: roof repairs', 350_000, 'paid', -9, 5, -3),
    inv(7, SECOND, 'Extra visit: ceiling', 250_000, 'sent', -2, 2, null),
    inv(8, THIRD, 'Boundary survey coordination', 180_000, 'draft', -1, 13, null),
    inv(9, SECOND, 'Consultation', 120_000, 'paid', -170, -156, -160),
    inv(10, THIRD, 'Consultation', 90_000, 'paid', -240, -226, -230),
  );
  add('payments',
    { id: id('pay-2'), invoice_id: id('inv-x6'), project_id: SECOND, payer_id: DAVID, amount_ngn: 350_000, status: 'success', provider: 'paystack', reference: 'PLB-PL0002-0A41', channel: 'card', test_mode: true, created_at: tsIso(-3), paid_at: tsIso(-3) },
    { id: id('pay-3'), invoice_id: id('inv-4'), project_id: THIRD, payer_id: DAVID, amount_ngn: 450_000, status: 'failed', provider: 'paystack', reference: 'PLB-PL0003-77C2', channel: 'card', test_mode: true, created_at: tsIso(-5), paid_at: null },
    { id: id('pay-4'), invoice_id: id('inv-3'), project_id: SECOND, payer_id: DAVID, amount_ngn: 900_000, status: 'success', provider: 'paystack', reference: 'PLB-PL0002-19D8', channel: 'bank_transfer', test_mode: true, created_at: tsIso(-36), paid_at: tsIso(-36) },
  );
  add('refunds', { id: id('rf-0'), invoice_id: id('inv-3'), project_id: SECOND, amount_ngn: 100_000, reason: 'Visit finished early; goodwill discount agreed by phone.', status: 'requested', requested_by: OPS, created_at: hoursAgo(26), completed_at: null, provider_reference: null });

  // ---- client messages waiting for an answer
  const T = id('t-second');
  add('threads', { id: T, project_id: SECOND, kind: 'team', title: 'Project team', last_message_at: hoursAgo(31), members: [] });
  add('thread_members', { id: id('tm-s0'), thread_id: T, profile_id: DAVID, last_read_at: hoursAgo(31) }, { id: id('tm-s1'), thread_id: T, profile_id: OPS, last_read_at: tsIso(-8) });
  add('messages',
    { id: id('msg-s0'), thread_id: T, project_id: SECOND, sender_id: OPS, body: 'The roof visit is booked for Saturday morning.', attachment_name: null, created_at: tsIso(-8) },
    { id: id('msg-s1'), thread_id: T, project_id: SECOND, sender_id: DAVID, body: 'The contractor is asking for the balance before the ceiling. Has the report come in? I don’t want to pay until I have seen it.', attachment_name: null, created_at: hoursAgo(31) },
  );

  // ---- complaints
  add('complaints',
    { id: id('cmp-0'), number: 'CMP-0001', project_id: SECOND, raised_by: 'David Ekpo', channel: 'phone', category: 'late_report', subject: 'Roof report is taking too long', detail: 'Called to say the contractor is pressing for payment and the report is not in the portal yet.', priority: 'high', status: 'open', assigned_to: null, resolution: null, due_on: dayIso(1), created_by: OPS, created_at: hoursAgo(28), resolved_at: null },
    { id: id('cmp-1'), number: 'CMP-0002', project_id: MAIN, raised_by: 'Grace Okon', channel: 'whatsapp', category: 'billing', subject: 'Asked for a receipt for instalment 2', detail: null, priority: 'normal', status: 'resolved', assigned_to: id('u-finance'), resolution: 'Receipt sent on WhatsApp the same day.', due_on: dayIso(-48), created_by: OPS, created_at: tsIso(-50), resolved_at: tsIso(-49) },
  );
  add('complaint_notes', { id: id('cn-0'), complaint_id: id('cmp-1'), author_id: id('u-finance'), body: 'Sent the Paystack receipt to the number on file.', created_at: tsIso(-49) });

  // ---- quality and independence
  add('inspector_ratings',
    { id: id('ir-0'), visit_id: id('v-0'), inspector_id: INSP, stars: 5, comment: 'Very clear photos.', rated_by: GRACE, created_at: tsIso(-97) },
    { id: id('ir-1'), visit_id: id('v-1'), inspector_id: INSP, stars: 4, comment: null, rated_by: GRACE, created_at: tsIso(-55) },
  );
  add('spot_checks', { id: id('sc-0'), report_id: id('r-0'), project_id: MAIN, status: 'passed', note: 'Called the contractor and compared five photos with the site. All consistent.', picked_by: ADMIN, checked_by: OPS, created_at: tsIso(-80), checked_at: tsIso(-78) });
  add('independence_declarations',
    { id: id('ind-0'), partner_id: id('pn-0'), project_id: MAIN, contractor_name: 'Etinan Builders Ltd', has_link: false, detail: null, recorded_by: OPS, created_at: tsIso(-19) },
    { id: id('ind-1'), partner_id: id('pn-eng3'), project_id: null, contractor_name: 'Nsit Works', has_link: true, detail: 'Brother-in-law is a director. Don’t assign to any Nsit Works site.', recorded_by: ADMIN, created_at: tsIso(-60) },
  );

  // ---- equipment, system, audit
  add('system_events', { id: id('se-0'), source: 'paystack_webhook', level: 'error', message: 'Could not confirm payment PLB-PL0003-77C2: Paystack didn’t respond.', created_at: tsIso(-5) });
  add('audit_log',
    { id: id('au-0'), actor_id: OPS, action: 'visit.scheduled', summary: 'Scheduled a visit for PL-0002 with Bldr. Ubong Akpan', project_id: SECOND, created_at: tsIso(-12) },
    { id: id('au-1'), actor_id: ADMIN, action: 'partner.verified', summary: 'Verified Arc. Mabel Inyang (ARCON A.13579)', project_id: null, created_at: tsIso(-180) },
    { id: id('au-2'), actor_id: OPS, action: 'refund.requested', summary: 'Asked for a ₦100,000 refund on INV-0004', project_id: SECOND, created_at: hoursAgo(26) },
  );
  for (const t of ['site_content', 'message_templates', 'reminder_log', 'report_revisions']) tables[t] ??= [];
}
