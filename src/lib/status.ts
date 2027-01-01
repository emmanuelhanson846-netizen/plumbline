export type Tone = 'green' | 'orange' | 'blue' | 'purple' | 'red' | 'gray' | 'gold' | 'navy';

const TONES: Record<string, Tone> = {
  // milestones
  completed: 'green',
  in_progress: 'orange',
  not_started: 'purple',
  delayed: 'red',
  // visits & reports
  scheduled: 'blue',
  submitted: 'orange',
  released: 'green',
  cancelled: 'gray',
  draft: 'gray',
  // ratings
  on_track: 'green',
  minor_issues: 'gold',
  major_issues: 'orange',
  urgent: 'red',
  // severity
  minor: 'gold',
  major: 'orange',
  // defects
  open: 'red',
  fixed: 'blue',
  verified: 'green',
  closed: 'green',
  // ID checks
  review: 'gold',
  reviewed: 'blue',
  failed: 'red',
  unverified: 'gray',
  // approvals
  pending: 'orange',
  approved: 'green',
  rejected: 'red',
  // invoices
  sent: 'blue',
  paid: 'green',
  overdue: 'red',
  // equipment
  available: 'green',
  in_use: 'blue',
  maintenance: 'orange',
  retired: 'gray',
  // safety
  low: 'blue',
  medium: 'orange',
  high: 'red',
  // leads
  new: 'blue',
  contacted: 'purple',
  qualified: 'gold',
  won: 'green',
  lost: 'gray',
  // projects
  active: 'green',
  on_hold: 'orange',
  // partners
  expired: 'gray',
};

export const toneFor = (status?: string | null): Tone => (status && TONES[status]) || 'gray';

export const TONE_CLASSES: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  orange: 'bg-orange-50 text-orange-700 ring-orange-200',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  purple: 'bg-violet-50 text-violet-700 ring-violet-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  gray: 'bg-slate-100 text-slate-600 ring-slate-200',
  gold: 'bg-amber-50 text-amber-800 ring-amber-200',
  navy: 'bg-navy text-white ring-navy',
};

export const BAR_COLORS: Record<string, string> = {
  completed: '#2E9E6A',
  in_progress: '#E8833A',
  not_started: '#7B5CD6',
  delayed: '#D9534F',
  upcoming: '#3B6FD8',
};

export const RATING_LABEL: Record<string, string> = {
  on_track: 'On track',
  minor_issues: 'Minor issues',
  major_issues: 'Major issues',
  urgent: 'Urgent attention',
};

export function projectProgress(milestones: { progress: number }[]): number {
  if (!milestones.length) return 0;
  return Math.round(milestones.reduce((s, m) => s + m.progress, 0) / milestones.length);
}
