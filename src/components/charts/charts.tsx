'use client';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';

const nairaShort = (v: number) =>
  v >= 1_000_000 ? `₦${(v / 1_000_000).toFixed(1)}m` : v >= 1_000 ? `₦${Math.round(v / 1_000)}k` : `₦${v}`;

const axis = { fontSize: 11, fill: '#6B7780' };

export function RevenueChart({ data }: { data: { month: string; invoiced: number; paid: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="var(--chart-grid, #EEEBE4)" vertical={false} />
        <XAxis dataKey="month" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={nairaShort} tick={axis} axisLine={false} tickLine={false} width={56} />
        <Tooltip
          formatter={(v: number, name: string) => [`₦${Number(v).toLocaleString('en-NG')}`, name === 'paid' ? 'Paid' : 'Invoiced']}
          contentStyle={{ borderRadius: 10, border: '1px solid #E6E2D9', fontSize: 12, color: '#1E2A33', background: '#fff' }}
        />
        <Legend formatter={(v: string) => (v === 'paid' ? 'Paid' : 'Invoiced')} iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
        <Line type="monotone" dataKey="invoiced" stroke="#7B5CD6" strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="paid" stroke="#2E9E6A" strokeWidth={2.5} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function WeeklyBars({ data }: { data: { day: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 16, right: 8, left: -24, bottom: 0 }}>
        <CartesianGrid stroke="var(--chart-grid, #EEEBE4)" vertical={false} />
        <XAxis dataKey="day" tick={axis} axisLine={false} tickLine={false} />
        <YAxis allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: 'var(--chart-hover, #F5F3EE)' }} contentStyle={{ borderRadius: 10, border: '1px solid #E6E2D9', fontSize: 12, color: '#1E2A33', background: '#fff' }} formatter={(v: number) => [v, 'Inspections']} />
        <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={28} label={{ position: 'top', fontSize: 11, fill: 'var(--chart-main, #142B3B)' }}>
          {data.map((d) => (
            <Cell key={d.day} fill={d.count === max && d.count > 0 ? '#C4A46C' : 'var(--chart-main, #142B3B)'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SourceBars({ data }: { data: { source: string; leads: number; won: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 38)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid stroke="var(--chart-grid, #EEEBE4)" horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="source" tick={axis} axisLine={false} tickLine={false} width={110} />
        <Tooltip cursor={{ fill: 'var(--chart-hover, #F5F3EE)' }} contentStyle={{ borderRadius: 10, border: '1px solid #E6E2D9', fontSize: 12, color: '#1E2A33', background: '#fff' }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="leads" name="Leads" fill="var(--chart-main, #142B3B)" radius={[0, 4, 4, 0]} maxBarSize={14} />
        <Bar dataKey="won" name="Won" fill="#C4A46C" radius={[0, 4, 4, 0]} maxBarSize={14} />
      </BarChart>
    </ResponsiveContainer>
  );
}
