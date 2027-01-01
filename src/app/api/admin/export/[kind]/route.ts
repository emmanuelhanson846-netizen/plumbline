import { requireStaff } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { can, type Permission } from '@/lib/permissions';

export const runtime = 'nodejs';

type Cell = string | number | null | undefined;
interface Export { perm: Permission; table: string; select: string; order: string; head: string[]; row: (r: never) => Cell[] }
type Rel = Record<string, string | null> | null;

const EXPORTS: Record<string, Export> = {
  invoices: {
    perm: 'finance', table: 'invoices', order: 'issued_on',
    select: 'number, description, amount_ngn, status, issued_on, due_on, paid_on, project:projects(code, title, customer:profiles!projects_customer_id_fkey(full_name))',
    head: ['Invoice', 'Project', 'Client', 'Description', 'Amount (NGN)', 'Status', 'Issued', 'Due', 'Paid'],
    row: (r: { number: string; description: string; amount_ngn: number; status: string; issued_on: string; due_on: string; paid_on: string; project: { code: string; customer: Rel } | null }) => [r.number, r.project?.code, r.project?.customer?.full_name, r.description, r.amount_ngn, r.status, r.issued_on, r.due_on, r.paid_on],
  },
  leads: {
    perm: 'clients', table: 'leads', order: 'created_at', select: '*',
    head: ['Name', 'Email', 'Phone', 'Country', 'Location', 'Service', 'Budget', 'Source', 'Stage', 'Estimated fee (NGN)', 'Received'],
    row: (r: Record<string, string>) => [r.full_name, r.email, r.phone, r.country, r.project_location, r.service_interest, r.budget_range, r.source, r.status, r.estimated_value_ngn, r.created_at?.slice(0, 10)],
  },
  payouts: {
    perm: 'finance', table: 'professional_withdrawals', order: 'requested_at', select: 'reference, amount_ngn, status, destination, requested_at, settled_at, note, partner:partners(full_name, partner_type)',
    head: ['Reference', 'Professional', 'Type', 'Amount (NGN)', 'Status', 'Sent to', 'Asked', 'Settled', 'Bank reference'],
    row: (r: Record<string, string> & { partner: Rel }) => [r.reference, r.partner?.full_name, r.partner?.partner_type, r.amount_ngn, r.status, r.destination, r.requested_at?.slice(0, 10), r.settled_at?.slice(0, 10), r.note],
  },
  defects: {
    perm: 'review', table: 'defects', order: 'created_at', select: 'title, detail, severity, status, created_at, resolved_at, project:projects(code, title)',
    head: ['Project', 'Defect', 'Detail', 'Severity', 'Status', 'Found', 'Fixed'],
    row: (r: Record<string, string> & { project: Rel }) => [r.project?.code, r.title, r.detail, r.severity, r.status, r.created_at?.slice(0, 10), r.resolved_at?.slice(0, 10)],
  },
  activity: {
    perm: 'activity', table: 'audit_log', order: 'created_at', select: 'action, summary, created_at, actor:profiles!audit_log_actor_id_fkey(full_name), project:projects(code)',
    head: ['When', 'Who', 'Action', 'Details', 'Project'],
    row: (r: Record<string, string> & { actor: Rel; project: Rel }) => [r.created_at, r.actor?.full_name, r.action, r.summary, r.project?.code],
  },
};

/** Quotes a value, and stops text like "=HYPERLINK(...)" typed into a web form running as a formula in Excel. */
function cell(v: Cell): string {
  if (v == null) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const { supabase, user, profile } = await requireStaff();
  const x = Object.hasOwn(EXPORTS, kind) ? EXPORTS[kind] : null;
  if (!x) return new Response('Not found', { status: 404 });
  if (!can(profile, x.perm)) return new Response('Your staff role can’t export this.', { status: 403 });
  const { data, error } = await supabase.from(x.table).select(x.select).order(x.order, { ascending: false }).limit(10_000);
  if (error) return new Response('Could not prepare the export.', { status: 500 });
  await audit(supabase, user.id, 'export', `Exported ${kind} to CSV`);
  const csv = [x.head, ...((data ?? []) as unknown as never[]).map(x.row)].map((r) => r.map(cell).join(',')).join('\r\n');
  // The byte-order mark makes Excel read ₦ and accented names correctly.
  return new Response('﻿' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="plumbline-${kind}-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
