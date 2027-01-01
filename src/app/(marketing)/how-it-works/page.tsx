import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, Camera, MapPin, Lock, ClipboardCheck, Package } from 'lucide-react';
import { Band, H2, InfoBox, Kicker, PageHead, Ticks, Timeline } from '@/components/marketing/blocks';

export const metadata: Metadata = { title: 'How it works' };

export default function HowItWorksPage() {
  return (
    <>
      <PageHead kicker="How it works" title="An independent check at every stage that matters">
        We inspect at the moments when mistakes get buried — before concrete is poured, before walls are plastered,
        before you release the next payment.
      </PageHead>

      <Band>
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <H2>The stages we inspect</H2>
            <p data-reveal className="mt-4 text-[1.08rem] text-muted">
              A milestone plan usually covers these visits. A single visit can be booked at any of them.
            </p>
          </div>
          <Timeline
            items={[
              ['Setting out', 'Boundary beacons match the survey plan; the building is set out where the approved drawings show.'],
              ['Foundation', 'Trench depth and width, reinforcement sizes and spacing — checked before the concrete covers them.'],
              ['DPC and oversite', 'Damp-proof membrane, compaction and levels, plumbing sleeves in place before casting.'],
              ['Blockwork to lintel', 'Block quality, mortar, walls plumb and straight, openings in the right places.'],
              ['Lintel, columns and decking', 'Reinforcement and formwork before the pour; concrete quality and curing.'],
              ['Roofing', 'Timber or steel quality, trusses fixed and braced, sheets and flashing as specified.'],
              ['Plastering and services', 'Conduits and pipes installed and tested before they disappear under plaster.'],
              ['Finishing and handover', 'Tiles, doors, windows and fittings; a snag list of everything still wrong; defects confirmed fixed.'],
            ]}
          />
        </div>
      </Band>

      <Band tone="white">
        <Kicker>Evidence you can trust</Kicker>
        <H2>Why our reports hold up</H2>
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <InfoBox icon={<ShieldCheck className="h-7 w-7" />} title="Signed independence">
            Before every visit the inspector declares no family, business or financial link to your contractor.
          </InfoBox>
          <InfoBox icon={<Camera className="h-7 w-7" />} title="Captured in our app">
            Photos and video are taken in the Plumbline app. Gallery photos are not accepted as evidence.
          </InfoBox>
          <InfoBox icon={<MapPin className="h-7 w-7" />} title="Server time and GPS">
            Our server records when each file arrived and where the phone was. Anything taken away from your site is flagged.
          </InfoBox>
          <InfoBox icon={<Lock className="h-7 w-7" />} title="Locked on submission">
            Each report gets a digital fingerprint and can’t be edited. Corrections appear as dated notes underneath.
          </InfoBox>
          <InfoBox icon={<ClipboardCheck className="h-7 w-7" />} title="Reviewed before release">
            Our operations team checks every report is complete and clear before it reaches you.
          </InfoBox>
          <InfoBox icon={<Package className="h-7 w-7" />} title="Materials counted">
            We compare what was invoiced, what arrived on site and what has been used.
          </InfoBox>
        </div>
      </Band>

      <Band>
        <div className="grid gap-12 lg:grid-cols-2 lg:items-start">
          <div>
            <H2>What every report contains</H2>
            <Ticks
              items={[
                'The stage checklist, each item marked pass, fail or not applicable, with notes',
                'Dated photos and video with distance from your site',
                'Defects graded minor, major or urgent',
                'Safety hazards seen on site',
                'A plain-English summary and what to do before the next payment',
                <>What was <b>not</b> checked — every report states its limits</>,
              ]}
            />
          </div>
          <div data-reveal className="rounded-2xl bg-navy p-7 text-white">
            <h3 className="text-lg font-bold text-white">Our honest limits</h3>
            <p className="mt-2 text-white/75">
              Visual inspection and photos don’t replace a structural engineer’s full assessment. If we see a serious
              structural concern, we tell you the same day and recommend the right professional. We never claim a project
              is “100% safe” — we show you the evidence.
            </p>
            <Link href="/contact" className="btn btn-gold mt-5">Book a free consultation</Link>
          </div>
        </div>
      </Band>
    </>
  );
}
