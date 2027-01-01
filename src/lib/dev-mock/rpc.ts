/**
 * DEV-ONLY versions of the database functions the app calls with supabase.rpc().
 * They follow the same rules as supabase/migrations so the demo behaves like the real thing.
 */
import { db, newId } from './store';
import type { MockUser } from './relations';

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { message: string } | null };
const fail = (message: string): Result => ({ data: null, error: { message } });
const done = (data: unknown = null): Result => ({ data, error: null });
const now = () => new Date().toISOString();
const byId = (table: string, id: unknown) => db(table).find((r) => r.id === id);

function logActivity(project_id: unknown, actor_id: string, kind: string, message: string, visible = true) {
  db('activity').push({ id: newId(), project_id, actor_id, kind, message, visible_to_customer: visible, created_at: now() });
}

function openThread(project_id: unknown, kind: string, title: string, partner: unknown, members: unknown[]) {
  let t = db('threads').find((x) => x.project_id === project_id && x.kind === kind && (kind === 'team' || x.partner_profile_id === partner));
  if (!t) {
    t = { id: newId(), project_id, kind, title, partner_profile_id: partner ?? null, last_message_at: null, created_at: now() } as Row;
    db('threads').push(t);
  }
  for (const m of members) {
    if (m && !db('thread_members').some((x) => x.thread_id === t!.id && x.profile_id === m)) {
      db('thread_members').push({ id: newId(), thread_id: t.id, profile_id: m, last_read_at: null });
    }
  }
  return t.id;
}

const RPC: Record<string, (p: Row, me: MockUser) => Result> = {
  release_report(p, me) {
    const r = byId('inspection_reports', p.p_report_id);
    if (!me.staff) return fail('Only operations can release reports');
    if (!r || r.status !== 'submitted' || r.released_at) return fail('Report is not awaiting release');
    Object.assign(r, { released_at: now(), reviewed_by: me.id });
    const v = byId('inspection_visits', r.visit_id);
    if (v) v.status = 'released';
    logActivity(r.project_id, me.id, 'report_released', 'New inspection report available');
    return done();
  },
  send_back_report(p, me) {
    const r = byId('inspection_reports', p.p_report_id);
    const note = String(p.p_note ?? '').trim();
    if (!me.staff) return fail('Only reviewers can send a report back');
    if (!note) return fail('Say what the inspector needs to fix');
    if (!r || r.status !== 'submitted' || r.released_at) return fail('Only a report that is waiting for review can be sent back');
    db('report_revisions').push({
      id: newId(), report_id: r.id, project_id: r.project_id, checklist: r.checklist, summary: r.summary, rating: r.rating,
      report_hash: r.report_hash, submitted_at: r.submitted_at, returned_by: me.id, return_note: note, returned_at: now(),
    });
    Object.assign(r, { status: 'draft', submitted_at: null, report_hash: null, return_note: note, returned_at: now(), return_count: Number(r.return_count ?? 0) + 1 });
    const v = byId('inspection_visits', r.visit_id);
    if (v) v.status = 'in_progress';
    logActivity(r.project_id, me.id, 'report_returned', 'Inspection report sent back to the inspector', false);
    return done();
  },
  declare_conflict(p, me) {
    const v = byId('inspection_visits', p.p_visit_id);
    if (!v || v.inspector_id !== me.id || !['scheduled', 'in_progress'].includes(String(v.status))) return fail('Visit not found or not assigned to you');
    Object.assign(v, { conflict_declared: true, conflict_declared_at: now(), status: 'in_progress' });
    return done();
  },
  submit_report(p, me) {
    const r = byId('inspection_reports', p.p_report_id);
    const v = r && byId('inspection_visits', r.visit_id);
    if (!r || !v || v.inspector_id !== me.id) return fail('Only the assigned inspector can submit this report');
    if (r.status === 'submitted') return fail('Report already submitted');
    if (!v.conflict_declared) return fail('Conflict-of-interest declaration is required');
    if (!r.rating) return fail('Choose an overall rating before submitting');
    if (!db('media').some((m) => m.report_id === r.id && m.source === 'in_app')) return fail('At least one in-app photo is required');
    const hash = (newId() + newId()).replace(/-/g, '').slice(0, 64);
    Object.assign(r, { status: 'submitted', submitted_at: now(), report_hash: hash });
    v.status = 'submitted';
    logActivity(r.project_id, me.id, 'report_submitted', 'Inspection report submitted for review', false);
    return done(hash);
  },
  review_identity_check(p, me) {
    const c = byId('identity_checks', p.p_check_id);
    if (!me.staff) return fail('Only operations can review ID checks');
    if (p.p_decision !== 'verified' && p.p_decision !== 'failed') return fail('Choose verified or failed');
    if (!c) return fail('Check not found');
    if (c.reviewed_at) return fail('This check has already been reviewed');
    Object.assign(c, { reviewed_at: now(), reviewed_by: me.id, review_note: p.p_note ?? null });
    const who = byId('profiles', c.profile_id);
    if (who) who.identity_status = p.p_decision;
    return done();
  },
  decide_professional_request(p, me) {
    const r = byId('professional_requests', p.p_id);
    if (!me.staff) return fail('Only operations can confirm requests');
    if (!r) return fail('Request not found');
    if (r.status !== 'requested') return fail('This request has already been decided');
    const pt = byId('partners', r.partner_id);
    if (p.p_decision === 'confirmed') {
      if (!pt || pt.status !== 'verified' || pt.suspended_at || !pt.profile_id) return fail('This professional is no longer verified');
      if (['inspector', 'engineer'].includes(String(pt.partner_type)) && !p.p_independence) {
        return fail('Confirm the independence declaration before adding an inspector or engineer');
      }
      const project = byId('projects', r.project_id);
      if (!db('project_team').some((t) => t.project_id === r.project_id && t.profile_id === pt.profile_id)) {
        db('project_team').push({ id: newId(), project_id: r.project_id, profile_id: pt.profile_id, partner_id: pt.id, role: pt.partner_type, added_at: now() });
      }
      openThread(r.project_id, 'direct', String(pt.full_name), pt.profile_id, [project?.customer_id, pt.profile_id]);
      logActivity(r.project_id, me.id, 'team', `${pt.full_name} joined the project as ${String(pt.partner_type).replace(/_/g, ' ')}`);
    }
    Object.assign(r, { status: p.p_decision, independence_confirmed: p.p_decision === 'confirmed' && Boolean(p.p_independence), staff_note: p.p_note ?? null, decided_by: me.id, decided_at: now() });
    return done();
  },
  decide_approval(p, me) {
    const a = byId('approvals', p.p_approval_id);
    if (!a) return fail('Approval not found');
    if (byId('projects', a.project_id)?.customer_id !== me.id) return fail('Only the project owner can decide this');
    if (a.status !== 'pending') return fail('This has already been decided');
    Object.assign(a, { status: p.p_decision, decided_by: me.id, decided_at: now(), decision_note: p.p_note || null });
    if (a.float_topup && p.p_decision === 'approved') {
      let f = db('site_floats').find((x) => x.project_id === a.project_id);
      if (!f) db('site_floats').push((f = { id: newId(), project_id: a.project_id, funded_ngn: 0 }));
      Object.assign(f, { funded_ngn: Number(f.funded_ngn) + Number(a.amount_ngn), last_funded_at: now() });
    }
    logActivity(a.project_id, me.id, `approval_${p.p_decision}`, `Approval ${p.p_decision}: ${a.title}`);
    return done();
  },
  my_team_projects(_p, me) {
    return done(db('project_team').filter((t) => t.profile_id === me.id).map((t) => {
      const p = byId('projects', t.project_id);
      return { project_id: t.project_id, code: p?.code, title: p?.title, address: p?.address, city: p?.city, status: p?.status, role: t.role, customer_name: byId('profiles', p?.customer_id)?.full_name ?? null, added_at: t.added_at ?? null };
    }));
  },
  request_float_topup(p, me) {
    if (!db('project_team').some((t) => t.project_id === p.p_project_id && t.profile_id === me.id && ['engineer', 'inspector'].includes(String(t.role)))) return fail('Only the site lead can ask for a top-up');
    if (db('approvals').some((a) => a.project_id === p.p_project_id && a.float_topup && a.status === 'pending')) return fail('The owner already has a top-up request waiting');
    const name = byId('profiles', me.id)?.full_name ?? null;
    db('approvals').push({
      id: newId(), project_id: p.p_project_id, title: 'Top up the site float for workers’ wages', kind: 'payment_request', amount_ngn: p.p_amount, requested_by_name: name,
      description: 'If you approve, this is recorded as released to the site lead. Send them the money yourself.',
      status: 'pending', decided_by: null, decided_at: null, decision_note: null, created_by: me.id, float_topup: true, created_at: now(),
    });
    logActivity(p.p_project_id, me.id, 'approval_requested', `${name ?? 'The site lead'} asked for a wages top-up`);
    return done();
  },
  decide_drawing(p, me) {
    const x = byId('drawings', p.p_id);
    if (!x || byId('projects', x.project_id)?.customer_id !== me.id) return fail('Only the owner can decide on drawings');
    if (x.status !== 'shared') return fail('This drawing has already been decided or replaced');
    Object.assign(x, { status: p.p_decision, client_note: p.p_note ?? null, decided_at: now() });
    return done();
  },
  cancel_professional_request(p, me) {
    const r = byId('professional_requests', p.p_id);
    if (!r || r.customer_id !== me.id || r.status !== 'requested') return fail('Request not found or already decided');
    r.status = 'cancelled';
    return done();
  },
  ensure_team_thread(p) {
    const project = byId('projects', p.p_project_id);
    if (!project) return fail('Project not found');
    return done(openThread(project.id, 'team', 'Project team', null, [project.customer_id, project.project_manager_id]));
  },
  mark_thread_read(p, me) {
    const m = db('thread_members').find((x) => x.thread_id === p.p_thread_id && x.profile_id === me.id);
    if (m) m.last_read_at = now();
    return done();
  },
  update_legal_matter(p, me) {
    const m = byId('legal_matters', p.p_id);
    if (!m || (!me.staff && m.lawyer_profile_id !== me.id)) return fail('Only the lawyer on this matter can update it');
    Object.assign(m, {
      status: p.p_status, summary: p.p_summary || m.summary, updated_at: now(),
      events: [...((m.events as Row[]) ?? []), { status: p.p_status, note: p.p_note ?? null, created_at: now() }],
    });
    return done();
  },
};

export function runRpc(fn: string, params: Row, me: MockUser): Result {
  return RPC[fn]?.(params, me) ?? done();
}
