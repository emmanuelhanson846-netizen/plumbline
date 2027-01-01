import { AlertTriangle } from 'lucide-react';
import { fmtDate } from '@/lib/format';

export interface MaterialRow {
  id: string;
  material: string;
  unit: string;
  qty_invoiced: number;
  qty_delivered: number;
  qty_used: number;
  last_checked_at: string;
  notes: string | null;
}

const fmt = (n: number) => Number(n).toLocaleString('en-NG', { maximumFractionDigits: 2 });

export function MaterialsTable({ rows }: { rows: MaterialRow[] }) {
  return (
    <table className="table">
      <thead>
        <tr>
          <th>Material</th>
          <th className="text-right">Invoiced</th>
          <th className="text-right">Delivered</th>
          <th className="text-right">Used</th>
          <th className="text-right">On site</th>
          <th>Check</th>
          <th>Last checked</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const shortfall = Number(r.qty_invoiced) - Number(r.qty_delivered);
          const onSite = Number(r.qty_delivered) - Number(r.qty_used);
          return (
            <tr key={r.id}>
              <td>
                <p className="font-medium">{r.material}</p>
                {r.notes && <p className="text-xs text-muted">{r.notes}</p>}
              </td>
              <td className="text-right">{fmt(r.qty_invoiced)} {r.unit}</td>
              <td className="text-right">{fmt(r.qty_delivered)} {r.unit}</td>
              <td className="text-right">{fmt(r.qty_used)} {r.unit}</td>
              <td className="text-right">{fmt(onSite)} {r.unit}</td>
              <td>
                {shortfall > 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                    <AlertTriangle className="h-3.5 w-3.5" /> {fmt(shortfall)} {r.unit} invoiced but not delivered
                  </span>
                ) : onSite < 0 ? (
                  <span className="text-xs font-semibold text-red-600">Used more than delivered</span>
                ) : (
                  <span className="text-xs font-semibold text-emerald-700">Matches</span>
                )}
              </td>
              <td className="whitespace-nowrap">{fmtDate(r.last_checked_at)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
