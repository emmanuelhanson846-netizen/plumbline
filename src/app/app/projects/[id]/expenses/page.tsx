import { notFound } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { getProject } from '@/lib/projects';
import { isStaffRole } from '@/lib/auth';
import { Card, Empty, Progress, StatCard } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { fmtDate, naira, titleCase } from '@/lib/format';
import { addExpense, deleteExpense } from '../actions';
import { floatSummary, type WorkerPayment } from '@/lib/wages';
import { BudgetBurn, CategorySplit, MonthlySpend } from '@/components/charts/expense-charts';

interface Expense {
  id: string;
  description: string;
  category: string;
  amount_ngn: number;
  incurred_on: string;
  recorded_by: string;
}

const CATS = ['materials', 'labour', 'professional', 'permits', 'transport', 'other'];

export default async function ExpensesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile, project } = await getProject(id);
  const staff = isStaffRole(profile.role);
  if (!staff && profile.role !== 'customer') notFound();
  const returnTo = `/app/projects/${id}/expenses`;

  const [{ data }, { data: float }, { data: wageData }] = await Promise.all([
    supabase.from('expenses').select('*').eq('project_id', id).order('incurred_on', { ascending: false }),
    supabase.from('site_floats').select('funded_ngn').eq('project_id', id).maybeSingle(),
    supabase.from('worker_payments').select('*').eq('project_id', id).order('paid_at', { ascending: false }),
  ]);
  const wages = (wageData ?? []) as WorkerPayment[];
  const site = floatSummary(float, wages);
  const expenses = (data ?? []) as Expense[];
  const total = expenses.reduce((s, e) => s + Number(e.amount_ngn), 0);
  const byCat = CATS.map((c) => ({
    c,
    total: expenses.filter((e) => e.category === c).reduce((s, e) => s + Number(e.amount_ngn), 0),
  })).filter((x) => x.total > 0);
  const remaining = project.budget_ngn != null ? project.budget_ngn - total : null;

  // Last six months of spending.
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, k) => {
    const m = new Date(now.getFullYear(), now.getMonth() - 5 + k, 1);
    const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
    return {
      month: m.toLocaleDateString('en-GB', { month: 'short' }),
      total: expenses.filter((e) => e.incurred_on.startsWith(key)).reduce((s, e) => s + Number(e.amount_ngn), 0),
    };
  });

  // Cumulative spend against a straight line from project start to target completion.
  const start = project.start_date ?? expenses.at(-1)?.incurred_on ?? null;
  const end = project.target_completion ?? null;
  let burn: { date: string; actual: number | null; plan: number }[] = [];
  if (start && end && project.budget_ngn) {
    const s0 = new Date(start).getTime(), s1 = new Date(end).getTime();
    const steps = 24, sorted = expenses.slice().sort((a, b) => a.incurred_on.localeCompare(b.incurred_on));
    burn = Array.from({ length: steps + 1 }, (_, i) => {
      const t = s0 + ((s1 - s0) * i) / steps;
      const iso = new Date(t).toISOString().slice(0, 10);
      return {
        date: new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
        actual: t <= now.getTime() ? sorted.filter((e) => e.incurred_on <= iso).reduce((s, e) => s + Number(e.amount_ngn), 0) : null,
        plan: Math.round((project.budget_ngn! * i) / steps),
      };
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Construction budget" value={naira(project.budget_ngn)} tone="navy" />
        <StatCard label="Recorded spend" value={naira(total)} tone="orange" bar={project.budget_ngn ? (total / project.budget_ngn) * 100 : undefined} />
        <StatCard label="Remaining" value={naira(remaining)} tone={remaining != null && remaining < 0 ? 'red' : 'green'} />
      </div>

      {expenses.length > 0 && (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Spend by month"><MonthlySpend data={months} /></Card>
            <Card title="Spend by category"><CategorySplit data={byCat.map((x) => ({ name: titleCase(x.c), value: x.total }))} /></Card>
          </div>
          {burn.length > 0 && <Card title="Spend against budget"><BudgetBurn data={burn} budget={project.budget_ngn} /></Card>}
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <Card title="By category">
          {byCat.length ? (
            <ul className="space-y-4 text-sm">
              {byCat.map(({ c, total: t }) => (
                <li key={c}>
                  <div className="mb-1 flex justify-between">
                    <span>{titleCase(c)}</span>
                    <span className="font-semibold">{naira(t, true)}</span>
                  </div>
                  <Progress value={total ? (t / total) * 100 : 0} color="bg-navy" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No expenses yet.</p>
          )}
        </Card>

        <Card title="Add an expense">
          <form action={addExpense} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="project_id" value={id} />
            <label className="block sm:col-span-2">
              <span className="field-label">Description</span>
              <input name="description" className="input" placeholder="200 bags of cement (Dangote 42.5R)" required />
            </label>
            <label className="block">
              <span className="field-label">Category</span>
              <select name="category" className="input">
                {CATS.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="field-label">Amount (₦)</span>
              <input name="amount_ngn" inputMode="numeric" className="input" required />
            </label>
            <label className="block">
              <span className="field-label">Date</span>
              <input name="incurred_on" type="date" className="input" />
            </label>
            <div className="flex items-end"><SubmitButton>Add expense</SubmitButton></div>
            <p className="text-xs text-muted sm:col-span-2">Upload the receipt under Documents → Receipt.</p>
          </form>
        </Card>
      </div>

      {float && (
        <Card title="Workers’ wages" action={<span className="text-xs text-muted">{naira(site.left)} left of {naira(site.released)} released</span>} bodyClassName="p-0">
          {wages.length ? (
            <div className="max-h-96 overflow-auto"><table className="table">
              <thead><tr><th>Date</th><th>Worker</th><th>Days</th><th>Paid by</th><th className="text-right">Amount</th></tr></thead>
              <tbody>{wages.map((w) => <tr key={w.id}><td className="whitespace-nowrap">{fmtDate(w.paid_at)}</td><td>{w.worker_name}<span className="block text-xs text-muted">{w.trade}</span></td><td>{w.days ?? '–'}</td><td>{w.paid_by_name}</td><td className="text-right font-semibold">{naira(w.amount_ngn)}</td></tr>)}</tbody>
            </table></div>
          ) : <p className="px-5 py-4 text-sm text-muted">No wages paid yet.</p>}
          <p className="border-t border-line px-5 py-3 text-xs text-muted">Wages aren’t part of the recorded spend above unless you add them as a labour expense.</p>
        </Card>
      )}

      <Card title="All expenses" bodyClassName="p-0">
        {expenses.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Date</th><th>Description</th><th>Category</th><th className="text-right">Amount</th><th /></tr></thead>
              <tbody>
                {expenses.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap">{fmtDate(e.incurred_on)}</td>
                    <td>{e.description}</td>
                    <td>{titleCase(e.category)}</td>
                    <td className="text-right font-semibold">{naira(e.amount_ngn)}</td>
                    <td className="text-right">
                      {(staff || e.recorded_by === profile.id) && (
                        <form action={deleteExpense}>
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <input type="hidden" name="expense_id" value={e.id} />
                          <button className="rounded p-1 text-muted hover:text-red-600" aria-label="Delete expense">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty title="No expenses recorded" /></div>
        )}
      </Card>
    </div>
  );
}
