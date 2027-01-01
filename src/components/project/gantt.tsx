import type { Milestone } from '@/lib/types';
import { BAR_COLORS } from '@/lib/status';
import { fmtShortDate } from '@/lib/format';

const DAY = 86_400_000;

function startOfWeek(d: Date) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = (x.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(x.getTime() - day * DAY);
}

/** Phase timeline with week columns and a "Today" marker (server-rendered, no JS). */
export function Gantt({ milestones }: { milestones: Milestone[] }) {
  const dated = milestones.filter((m) => m.start_date && m.end_date);
  if (!dated.length) {
    return <p className="p-5 text-sm text-muted">Stage dates haven’t been set yet.</p>;
  }

  const min = startOfWeek(new Date(Math.min(...dated.map((m) => new Date(m.start_date!).getTime()))));
  const maxEnd = Math.max(...dated.map((m) => new Date(m.end_date!).getTime()));
  const weeks = Math.max(4, Math.ceil((maxEnd - min.getTime()) / (7 * DAY)) + 1);
  const span = weeks * 7 * DAY;
  const pos = (t: number) => Math.min(100, Math.max(0, ((t - min.getTime()) / span) * 100));
  const today = Date.now();
  const todayPos = today >= min.getTime() && today <= min.getTime() + span ? pos(today) : null;

  // Week labels, thinned out on long projects
  const step = weeks > 16 ? Math.ceil(weeks / 12) : 1;
  const labels = Array.from({ length: weeks }, (_, i) => new Date(min.getTime() + i * 7 * DAY)).filter((_, i) => i % step === 0);

  const colorFor = (m: Milestone) => {
    if (m.status === 'completed') return BAR_COLORS.completed;
    if (m.status === 'delayed') return BAR_COLORS.delayed;
    if (m.status === 'in_progress') return BAR_COLORS.in_progress;
    return new Date(m.start_date!).getTime() > today ? BAR_COLORS.upcoming : BAR_COLORS.not_started;
  };

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[720px]">
        <div className="grid grid-cols-[220px_1fr] border-b border-line text-xs text-muted">
          <div className="px-5 py-2.5 font-semibold uppercase tracking-wide">Phases</div>
          <div className="relative h-9">
            {labels.map((d) => (
              <span
                key={d.toISOString()}
                className="absolute top-2.5 -translate-x-1/2 whitespace-nowrap"
                style={{ left: `${pos(d.getTime() + 3.5 * DAY)}%` }}
              >
                {fmtShortDate(d.toISOString())}
              </span>
            ))}
          </div>
        </div>
        <div className="relative">
          {todayPos != null && (
            <div className="pointer-events-none absolute inset-y-0 z-10 grid grid-cols-[220px_1fr]" style={{ left: 0, right: 0 }}>
              <div />
              <div className="relative">
                <div className="absolute inset-y-0 w-px bg-navy" style={{ left: `${todayPos}%` }}>
                  <span className="absolute -top-0 left-1/2 -translate-x-1/2 rounded bg-navy px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Today
                  </span>
                </div>
              </div>
            </div>
          )}
          {milestones.map((m, i) => {
            const has = m.start_date && m.end_date;
            const left = has ? pos(new Date(m.start_date!).getTime()) : 0;
            const right = has ? pos(new Date(m.end_date!).getTime() + DAY) : 0;
            const color = has ? colorFor(m) : '#cbd5e1';
            return (
              <div key={m.id} className="grid grid-cols-[220px_1fr] border-b border-[#f0ede6] last:border-0">
                <div className="flex items-center gap-2.5 px-5 py-3 text-sm">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
                  <span className="truncate font-medium text-ink">
                    {i + 1}. {m.name}
                  </span>
                </div>
                <div className="relative py-3">
                  {has && (
                    <div className="absolute top-1/2 flex -translate-y-1/2 items-center gap-2" style={{ left: `${left}%`, width: `calc(${Math.max(2, right - left)}% + 48px)` }}>
                      <div
                        className="flex h-6 min-w-[2%] items-center overflow-hidden rounded-md px-2 text-[10px] font-semibold text-white"
                        style={{ background: color, width: `calc(100% - 48px)` }}
                        title={`${fmtShortDate(m.start_date)} – ${fmtShortDate(m.end_date)}`}
                      >
                        <span className="truncate">
                          {fmtShortDate(m.start_date)} – {fmtShortDate(m.end_date)}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-muted">{m.progress}%</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
