'use client';

import { useState } from 'react';
import { SubmitButton } from '@/components/ui/submit-button';
import { payWorker } from '@/app/app/work/actions';
import { naira } from '@/lib/format';

export interface SiteWorker { id: string; name: string; trade: string | null; daily_rate_ngn: number | null }

/** Pay a worker from the project's labour float. Days × rate auto-fills, editable. */
export function PayWorkerForm({ projectId, workers, available }: { projectId: string; workers: SiteWorker[]; available: number }) {
  const [workerId, setWorkerId] = useState(workers[0]?.id ?? '');
  const [days, setDays] = useState(1);
  const [amount, setAmount] = useState(workers[0]?.daily_rate_ngn ?? 0);
  const worker = workers.find((w) => w.id === workerId);

  const recalc = (wid: string, d: number) => {
    const w = workers.find((x) => x.id === wid);
    if (w?.daily_rate_ngn) setAmount(w.daily_rate_ngn * d);
  };

  const tooMuch = amount > available;

  return (
    <form action={payWorker} className="space-y-3">
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="available" value={available} />
      <input type="hidden" name="worker_id" value={worker?.id ?? ''} />
      <input type="hidden" name="worker_name" value={worker?.name ?? ''} />
      <input type="hidden" name="trade" value={worker?.trade ?? ''} />

      <label className="block">
        <span className="field-label">Worker</span>
        <select
          name="worker_select"
          className="input"
          value={workerId}
          onChange={(e) => { setWorkerId(e.target.value); recalc(e.target.value, days); }}
        >
          {workers.length === 0 && <option value="">No workers yet — add one below</option>}
          {workers.map((w) => (
            <option key={w.id} value={w.id}>{w.name}{w.trade ? ` · ${w.trade}` : ''}{w.daily_rate_ngn ? ` · ${naira(w.daily_rate_ngn)}/day` : ''}</option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="field-label">Days</span>
          <input type="number" name="days" min={0} step={0.5} value={days} onChange={(e) => { const d = Number(e.target.value); setDays(d); recalc(workerId, d); }} className="input" />
        </label>
        <label className="block">
          <span className="field-label">Amount (₦)</span>
          <input type="number" name="amount_ngn" min={0} step={500} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="input" required />
        </label>
      </div>

      <label className="block">
        <span className="field-label">Method</span>
        <select name="method" className="input" defaultValue="bank_transfer">
          <option value="bank_transfer">Bank transfer</option>
          <option value="cash">Cash</option>
        </select>
      </label>

      <label className="block">
        <span className="field-label">Note (optional)</span>
        <input name="note" className="input" maxLength={200} placeholder="e.g. Blockwork, week 6" />
      </label>

      {tooMuch && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">That’s more than the float balance ({naira(available)}). Ask the owner to top up.</p>}
      <SubmitButton className="btn btn-primary w-full" pendingText="Paying…" disabled={!amount || tooMuch || workers.length === 0}>
        Pay {naira(amount || 0)}
      </SubmitButton>
    </form>
  );
}
