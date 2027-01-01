import { fmtDate } from './format';

/** Times a visitor can ask for on the website form. All in Lagos time. */
export const TIMES: Record<string, string> = { morning: 'Morning (9am to 12pm)', afternoon: 'Afternoon (12pm to 4pm)', evening: 'Evening (4pm to 7pm)' };

export function preferredSlot(l: { preferred_date?: string | null; preferred_time?: string | null }): string | null {
  const time = l.preferred_time && TIMES[l.preferred_time] ? TIMES[l.preferred_time] : null;
  if (!l.preferred_date && !time) return null;
  return [l.preferred_date && fmtDate(l.preferred_date), time?.toLowerCase()].filter(Boolean).join(', ');
}

/** "2026-12-17T10:00" typed as Lagos time (UTC+1, no daylight saving) to a full timestamp. */
export function lagosToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const d = new Date(`${local}:00+01:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
export const isoToLagos = (iso: string | null | undefined) => (iso ? new Date(new Date(iso).getTime() + 3_600_000).toISOString().slice(0, 16) : '');
