/**
 * DEV-ONLY helpers for the mock client: joined records ("project:projects(title)"),
 * column defaults on insert, and a small stand-in for row-level security.
 */
import { db } from './store';

type Row = Record<string, unknown>;
export interface MockUser { id: string; service: boolean; staff: boolean; plainCustomer: boolean; partnerId: string | null }

/** The usual foreign-key column that points at a table. */
const FK: Record<string, string> = {
  projects: 'project_id', milestones: 'milestone_id', inspection_visits: 'visit_id', inspection_reports: 'report_id',
  partners: 'partner_id', invoices: 'invoice_id', threads: 'thread_id', profiles: 'profile_id', payments: 'payment_id',
  legal_matters: 'legal_matter_id', complaints: 'complaint_id', legal_documents: 'document_id', media: 'media_id',
};
const ONE_TO_ONE = new Set(['inspection_visits>inspection_reports', 'inspection_visits>inspector_ratings', 'media>evidence_reviews']);

function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Adds the joined records a select() asks for, read live from the other tables. */
export function embed(table: string, row: Row, cols: string): Row {
  if (!cols.includes('(')) return row;
  const out = { ...row };
  for (const part of splitTop(cols)) {
    const m = /^(?:(\w+):)?(\w+)((?:!\w+)*)\((.*)\)$/s.exec(part);
    if (!m) continue;
    const [, alias, target, hints, inner] = m;
    const key = alias ?? target;
    const hint = hints.split('!').find((h) => h && h !== 'inner' && h !== 'left');
    const col = hint ? hint.replace(new RegExp(`^${table}_`), '').replace(/_fkey$/, '') : FK[target];
    if (col && col in row) {
      const hit = db(target).find((r) => r.id === row[col]);
      if (hit) out[key] = embed(target, hit, inner);
      else if (!(key in row) || row[col] == null) out[key] = null;
      continue;
    }
    const back = FK[table];
    const many = back ? db(target).filter((r) => r[back] === row.id).map((r) => embed(target, r, inner)) : [];
    if (ONE_TO_ONE.has(`${table}>${target}`)) out[key] = many[0] ?? null;
    else if (many.length || !(key in row)) out[key] = many;
  }
  return out;
}

const STAFF_ONLY = new Set([
  'leads', 'audit_log', 'complaints', 'complaint_notes', 'evidence_reviews', 'spot_checks', 'system_events',
  'reminder_log', 'message_templates', 'refunds', 'report_revisions', 'independence_declarations',
]);

/** A small stand-in for row-level security, so the demo doesn't show a client other people's projects. */
export function visibleRows(table: string, me: MockUser): Row[] {
  const rows = db(table);
  if (me.service || me.staff) return [...rows];
  if (STAFF_ONLY.has(table)) return [];
  if (!me.plainCustomer) return [...rows];
  const mine = new Set(db('projects').filter((p) => p.customer_id === me.id).map((p) => p.id));
  if (table === 'projects') return rows.filter((r) => mine.has(r.id));
  return rows.filter((r) => {
    if ('project_id' in r && r.project_id && !mine.has(r.project_id)) return false;
    if (table === 'inspection_reports') return Boolean(r.released_at);
    if (table === 'defects') return Boolean(db('inspection_reports').find((x) => x.id === r.report_id)?.released_at);
    if (table === 'invoices') return r.status !== 'draft';
    if (table === 'activity') return r.visible_to_customer !== false;
    return true;
  });
}

const today = () => new Date().toISOString().slice(0, 10);
const nextCode = (table: string, col: string, prefix: string) => {
  const top = db(table).reduce((m, r) => Math.max(m, Number(String(r[col] ?? '').replace(/\D/g, '')) || 0), 0);
  return prefix + String(top + 1).padStart(4, '0');
};

/** The column defaults and simple triggers the real database applies on insert. */
export function withDefaults(table: string, row: Row, me: MockUser): Row {
  const d: Record<string, () => Row> = {
    projects: () => ({ code: nextCode('projects', 'code', 'PL-'), status: 'active', city: 'Uyo', state: 'Akwa Ibom' }),
    milestones: () => ({ progress: 0, status: 'not_started' }),
    inspection_visits: () => ({ status: 'scheduled', conflict_declared: false, conflict_declared_at: null, created_by: me.id }),
    inspection_reports: () => ({ status: 'draft', rating: null, summary: null, submitted_at: null, released_at: null, report_hash: null }),
    defects: () => ({ status: 'open' }),
    approvals: () => ({ status: 'pending', created_by: me.id }),
    invoices: () => ({ number: nextCode('invoices', 'number', 'INV-'), status: 'draft', paid_on: null }),
    equipment: () => ({ status: 'available', assigned_to: null, project_id: null }),
    partners: () => ({ status: 'pending', applied_online: false }),
    leads: () => ({ status: 'new', estimated_value_ngn: null }),
    safety_observations: () => ({ status: 'open', observed_at: new Date().toISOString() }),
    expenses: () => ({ incurred_on: today() }),
    inventory_items: () => ({ checked_by: me.id }),
    messages: () => ({ sender_id: me.id, attachment_name: null }),
    audit_log: () => ({ actor_id: me.id }),
    complaints: () => ({ number: nextCode('complaints', 'number', 'CMP-'), status: 'open', created_by: me.id }),
    complaint_notes: () => ({ author_id: me.id }),
    spot_checks: () => ({ status: 'open', picked_by: me.id }),
    professional_earnings: () => ({ status: 'pending', earned_on: today(), paid_on: null }),
    professional_withdrawals: () => {
      const bank = db('bank_accounts').find((b) => b.partner_id === row.partner_id);
      return {
        status: 'processing', requested_at: new Date().toISOString(), settled_at: null,
        profile_id: bank?.profile_id, destination: bank ? `${bank.bank_name} ${bank.account_number_masked}` : 'Bank account',
        reference: 'PLW-' + Math.floor(25000 + Math.random() * 70000),
      };
    },
    worker_payments: () => ({ paid_by: me.id, paid_by_name: db('profiles').find((p) => p.id === me.id)?.full_name, paid_at: new Date().toISOString() }),
    professional_requests: () => {
      const pt = db('partners').find((p) => p.id === row.partner_id);
      const l = db('professional_listings').find((x) => x.partner_id === row.partner_id);
      return {
        status: 'requested', customer_id: me.id, partner_name: pt?.full_name, partner_type: pt?.partner_type,
        quoted_ngn: l?.rate_ngn, rate_unit: l?.rate_unit, independence_confirmed: false, decided_at: null,
      };
    },
  };
  const made = { ...(d[table]?.() ?? {}), ...row };
  if (table === 'messages') {
    const t = db('threads').find((x) => x.id === made.thread_id);
    if (t) { t.last_message_at = made.created_at; made.project_id ??= t.project_id; }
  }
  return made;
}
