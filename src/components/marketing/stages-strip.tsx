import { Marquee } from '@/components/ui/marquee';

const STAGES = [
  'Setting out',
  'Foundation',
  'DPC and oversite',
  'Blockwork to lintel',
  'Lintel, columns and decking',
  'Roofing',
  'Plastering and services',
  'Finishing and handover',
];

/** A slow strip of the stages we inspect, under the home page hero (Magic UI Marquee). */
export function StagesStrip() {
  return (
    <section aria-label="Stages we inspect" className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-8">
        <p className="hidden shrink-0 text-xs font-bold uppercase tracking-wider text-gold-600 sm:block">We inspect</p>
        <Marquee
          pauseOnHover
          repeat={3}
          className="min-w-0 flex-1 [--duration:55s] [--gap:2rem] [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]"
        >
          {STAGES.map((s) => (
            <span key={s} className="flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-navy">
              <svg viewBox="0 0 10 14" className="h-3.5 w-2.5 text-gold" aria-hidden="true">
                <path d="M0 2.5h10V4Q10 7 5 14Q0 7 0 4Z" fill="currentColor" />
              </svg>
              {s}
            </span>
          ))}
        </Marquee>
      </div>
    </section>
  );
}
