import type { Metadata } from 'next';
import { ClipboardCheck, CalendarCheck, Landmark, HardHat, Wallet, ShieldCheck } from 'lucide-react';
import { Band, H2, InfoBox, PageHead } from '@/components/marketing/blocks';
import { getContent } from '@/lib/content';
import { naira } from '@/lib/format';

export const metadata: Metadata = { title: 'Services' };

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  single_visit: ClipboardCheck,
  milestone_plan: CalendarCheck,
  land_check: Landmark,
  managed: HardHat,
};

const ROWS: [string, string, string, string][] = [
  ['Verified, independent inspector', 'Yes', 'Yes', 'Yes'],
  ['Stage checklist and locked report', 'Yes', 'Yes', 'Site report'],
  ['Time-stamped, GPS-checked photos', 'Yes', 'Yes', 'Yes'],
  ['Defects tracked until fixed', 'One visit', 'Yes', '—'],
  ['Materials check', 'Yes', 'Every visit', '—'],
  ['Client portal with schedule and approvals', 'Yes', 'Yes', 'Yes'],
  ['Title search and lawyer’s opinion', '—', '—', 'Yes'],
];

export default async function ServicesPage() {
  const services = await getContent('services');
  return (
    <>
      <PageHead kicker="Services" title="Pay for the checks you need, when you need them">
        Every service starts with a free consultation. We agree the scope, the visits and the price in writing before you
        pay anything.
      </PageHead>
      <Band>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => {
            const Icon = ICONS[s.key] ?? ClipboardCheck;
            return (
              <article key={s.key} data-reveal className={`card flex flex-col p-6 ${s.comingSoon ? 'opacity-80' : ''}`}>
                <Icon className="h-7 w-7 text-gold-600" />
                <h2 className="mt-4 text-lg font-bold text-navy">{s.name}</h2>
                <p className="mt-2 flex-1 text-[0.95rem] text-muted">{s.detail || s.blurb}</p>
                <p className="mt-5 text-sm font-bold text-navy">
                  {s.comingSoon ? 'Coming soon' : s.price ? `From ${naira(s.price)}` : 'Quote after consultation'}
                </p>
              </article>
            );
          })}
        </div>

        <div className="mt-16"><H2>What’s included</H2></div>
        <div data-reveal className="card mt-8 overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th />
                <th>Single visit</th>
                <th>Milestone plan</th>
                <th>Land and title check</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([label, ...cells]) => (
                <tr key={label}>
                  <td className="font-medium">{label}</td>
                  {cells.map((c, i) => (
                    <td key={i} className={c === 'Yes' ? 'font-bold text-emerald-700' : 'text-muted'}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-2">
          <InfoBox icon={<Wallet className="h-7 w-7" />} title="We never hold your building money">
            You pay your contractor directly. Plumbline only invoices for its own services, so your project funds never pass through us.
          </InfoBox>
          <InfoBox icon={<ShieldCheck className="h-7 w-7" />} title="We never build what we inspect">
            We don’t take commissions from contractors or suppliers on projects we inspect. Our only client is you.
          </InfoBox>
        </div>
      </Band>
    </>
  );
}
