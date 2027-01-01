'use client';

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, LineChart, Line, ReferenceLine, Legend } from 'recharts';

const short = (v: number) => (v >= 1_000_000 ? `₦${(v / 1_000_000).toFixed(1)}m` : v >= 1_000 ? `₦${Math.round(v / 1_000)}k` : `₦${v}`);
const full = (v: number) => `₦${Math.round(Number(v)).toLocaleString('en-NG')}`;
const axis = { fontSize: 11, fill: '#6B7780' };
const tip = { borderRadius: 10, border: '1px solid #E6E2D9', fontSize: 12 };
export const CATEGORY_COLORS = ['#142B3B', '#C4A46C', '#2E9E6A', '#E8833A', '#7B5CD6', '#9AA7B0'];

export function MonthlySpend({ data }: { data: { month: string; total: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#EEEBE4" vertical={false} />
        <XAxis dataKey="month" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={short} tick={axis} axisLine={false} tickLine={false} width={56} />
        <Tooltip cursor={{ fill: '#F5F3EE' }} contentStyle={tip} formatter={(v: number) => [full(v), 'Spent']} />
        <Bar dataKey="total" fill="#142B3B" radius={[6, 6, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CategorySplit({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="h-[180px] w-[180px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={1} stroke="none">
              {data.map((d, i) => <Cell key={d.name} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={tip} formatter={(v: number) => full(v)} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="min-w-[180px] flex-1 space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={d.name} className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-2">
            <i className="h-2.5 w-2.5 rounded-sm" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
            <span>{d.name}</span>
            <b>{short(d.value)}</b>
            <span className="w-10 text-right text-muted">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Cumulative spend against a straight-line plan from the start to the target date. */
export function BudgetBurn({ data, budget }: { data: { date: string; actual: number | null; plan: number }[]; budget: number | null }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#EEEBE4" vertical={false} />
        <XAxis dataKey="date" tick={axis} axisLine={false} tickLine={false} minTickGap={30} />
        <YAxis tickFormatter={short} tick={axis} axisLine={false} tickLine={false} width={56} />
        <Tooltip contentStyle={tip} formatter={(v: number, n: string) => [full(v), n === 'actual' ? 'Spent so far' : 'Planned']} />
        <Legend formatter={(v: string) => (v === 'actual' ? 'Spent so far' : 'Planned, spread over the schedule')} iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
        {budget ? <ReferenceLine y={budget} stroke="#9AA7B0" strokeDasharray="4 4" label={{ value: 'Budget', fontSize: 11, fill: '#6B7780', position: 'insideTopLeft' }} /> : null}
        <Line type="monotone" dataKey="plan" stroke="#C4A46C" strokeWidth={2} strokeDasharray="6 5" dot={false} />
        <Line type="stepAfter" dataKey="actual" stroke="#142B3B" strokeWidth={3} dot={false} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  );
}
