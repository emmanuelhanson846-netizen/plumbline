/** The labour float on a site: what the owner released, what went to workers, what is left. */
export interface FloatRow { project_id: string; funded_ngn: number; last_funded_at: string | null }
export interface WorkerPayment { id: string; project_id: string; worker_name: string | null; trade: string | null; days: number | null; amount_ngn: number; method: string; status: string; paid_by_name: string | null; paid_at: string }

export function floatSummary(float: { funded_ngn: number } | null | undefined, payments: { amount_ngn: number; status: string }[]) {
  const released = Number(float?.funded_ngn ?? 0);
  const paid = payments.filter((p) => p.status === 'paid').reduce((s, p) => s + Number(p.amount_ngn), 0);
  const left = released - paid;
  return { released, paid, left, low: released > 0 && left < released * 0.1 };
}
