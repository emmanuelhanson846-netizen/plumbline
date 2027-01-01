import type { Metadata } from 'next';
import { HardHat, Landmark, Lock } from 'lucide-react';
import { Band, H2, InfoBox, PageHead, Ticks } from '@/components/marketing/blocks';

export const metadata: Metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <>
      <PageHead kicker="About Plumbline" title="A builder’s truth check, for every owner">
        A plumb line is the weighted string masons hang to see whether a wall is truly straight. It can’t be argued with.
        That’s what we want every inspection report to be.
      </PageHead>
      <Band>
        <div className="grid gap-12 lg:grid-cols-2 lg:items-start">
          <div>
            <H2>Why we started in Uyo</H2>
            <p data-reveal className="mt-4 text-[1.08rem] text-muted">
              Akwa Ibom families abroad send home a great deal of money to build. Too often the only updates come from the
              people being paid. We started in one city so we could build a small, dependable team of inspectors who know
              the local conditions, rather than a thin network across the country.
            </p>
            <div className="mt-12"><H2>Our promise</H2></div>
            <Ticks
              items={[
                'We work for the owner only',
                'We never build or take commissions on projects we inspect',
                'We never hold or release your building money',
                'We report what we find, including what we couldn’t check',
              ]}
            />
          </div>
          <div className="grid gap-5">
            <InfoBox icon={<HardHat className="h-7 w-7" />} title="Who inspects">
              Registered builders and engineers. We confirm identity and professional registration (COREN or CORBON), check
              references and run a supervised trial visit before anyone inspects for us — and repeat the checks every year.
            </InfoBox>
            <InfoBox icon={<Landmark className="h-7 w-7" />} title="Who checks land and titles">
              A partner property lawyer, who issues their own written opinion. We never call a title “verified” just because
              documents were shared.
            </InfoBox>
            <InfoBox icon={<Lock className="h-7 w-7" />} title="How we protect your information">
              Your documents and photos are private to you and our team. Inspectors only see the drawings they need, never
              your title or contract papers.
            </InfoBox>
          </div>
        </div>
      </Band>
    </>
  );
}
