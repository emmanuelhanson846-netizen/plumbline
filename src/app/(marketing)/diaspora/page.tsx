import type { Metadata } from 'next';
import { Globe, Wallet, FileText } from 'lucide-react';
import { Band, CtaBand, H2, InfoBox, Kicker, PageHead, Timeline } from '@/components/marketing/blocks';
import { DiasporaMap } from '@/components/marketing/diaspora-map';
import estatePhoto from '../../../../public/images/backgrounds/uyo-estate-aerial.jpg';

export const metadata: Metadata = { title: 'Building from abroad' };

// Nigeria stays on UTC+1 all year; these cities move their clocks in summer.
const TIMES: [city: string, winter: string, summer: string][] = [
  ['London', '8:00 am', '9:00 am'],
  ['Toronto', '3:00 am', '4:00 am'],
  ['Houston', '2:00 am', '3:00 am'],
];

export default function DiasporaPage() {
  return (
    <>
      <PageHead kicker="For Nigerians abroad" title="Building at home while you live abroad?" photo={estatePhoto} photoPosition="66% 52%">
        You shouldn’t have to fly home to find out what your money has built. Plumbline gives you eyes on site that answer
        to you, not to the contractor.
      </PageHead>
      <Band tone="white">
        <div className="grid gap-12 lg:grid-cols-[5fr_7fr] lg:items-center">
          <div>
            <Kicker>Different time zones</Kicker>
            <H2>Your site gets checked while you sleep</H2>
            <p data-reveal className="mt-4 text-[1.05rem] text-muted">
              Our inspectors visit in Uyo daylight. When one reaches your site at 9:00 am, it’s:
            </p>
            <dl data-reveal className="mt-5 divide-y divide-line rounded-2xl border border-line">
              {TIMES.map(([city, winter, summer]) => (
                <div key={city} className="flex items-baseline justify-between gap-4 px-5 py-3">
                  <dt className="font-semibold text-navy">{city}</dt>
                  <dd className="text-right">
                    <span className="font-display text-lg font-bold text-navy">{winter}</span>
                    <span className="block text-xs text-muted">{summer} in summer</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p data-reveal className="mt-4 text-sm text-muted">
              Photos start arriving in your portal while the inspector is still on site.
            </p>
          </div>
          <div data-reveal>
            <DiasporaMap />
          </div>
        </div>
      </Band>
      <Band>
        <div className="grid gap-12 lg:grid-cols-2 lg:items-start">
          <div>
            <H2>Start from wherever you are</H2>
            <p data-reveal className="mb-8 mt-4 text-[1.08rem] text-muted">Everything can be arranged without you travelling.</p>
            <Timeline
              items={[
                ['Free call or WhatsApp chat', 'Tell us about your plot, your contractor and where the build is now.'],
                ['Share your documents', 'Drawings, the contractor’s quotation and recent photos, uploaded to your private portal.'],
                ['Agree your visits', 'We confirm the stages, the dates and the price in writing.'],
                ['Follow it from your phone', 'Reports, photos and payment requests arrive in your portal, ready when you wake up.'],
              ]}
            />
          </div>
          <div className="grid gap-5">
            <InfoBox icon={<Globe className="h-7 w-7" />} title="Made for different time zones">
              Reports wait for you in your portal. Approve or reject a payment request when it suits you.
            </InfoBox>
            <InfoBox icon={<Wallet className="h-7 w-7" />} title="Decide payments with evidence">
              When the contractor asks for the next instalment, check the latest inspection report first.
            </InfoBox>
            <InfoBox icon={<FileText className="h-7 w-7" />} title="One record for the whole family">
              Drawings, receipts, reports and decisions kept together — useful when siblings share a family property.
            </InfoBox>
          </div>
        </div>
      </Band>
      <Band>
        <CtaBand title="Talk to us from abroad" text="Leave your details and we’ll message you on WhatsApp at a time that suits your time zone." />
      </Band>
    </>
  );
}
