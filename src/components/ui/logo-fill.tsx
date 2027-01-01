import { useId, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';

/**
 * The Plumbline mark filling up with water, bottom to top: the gold plumb bob first, then the "p".
 * Two waves slide across the surface and a few bubbles rise. Keyframes live in globals.css (.lf-*).
 * The resting state is full, so visitors who prefer reduced motion simply see the finished logo.
 */
export function LogoWaterFill({
  tone = 'dark',
  duration = 2.6,
  className = 'h-40 w-auto',
  label = 'Plumbline',
}: {
  /** dark: on a navy background (white water). light: on a white or ivory background (navy water). */
  tone?: 'dark' | 'light';
  /** Seconds for the water to rise. */
  duration?: number;
  className?: string;
  label?: string;
}) {
  const id = useId().replace(/:/g, '');
  const p = `lf-p-${id}`;
  const bob = `lf-bob-${id}`;

  const c =
    tone === 'dark'
      ? { shell: 'stroke-white/15 fill-white/15', front: 'fill-white', back: 'fill-[#b9cbd8]', bubble: 'fill-navy/25' }
      : {
          shell: 'stroke-navy/15 fill-navy/15 dark:stroke-white/15 dark:fill-white/15',
          front: 'fill-navy dark:fill-[#e8eef3]',
          back: 'fill-navy-500 dark:fill-[#9fb3c2]',
          bubble: 'fill-white/40 dark:fill-navy/30',
        };
  const rise = { '--lf-dur': `${duration}s` } as CSSProperties;

  // Sine-like surface: period 20, crest 2.6 above the waterline, filled far below.
  const WAVE = 'M0 0Q5 -2.6 10 0T20 0T30 0T40 0T50 0T60 0T70 0T80 0T90 0T100 0T110 0T120 0V110H0Z';

  const water = (front: string, back: string, bubbles: boolean) => (
    <g className="lf-rise" style={rise}>
      <g transform="translate(12 0)">
        <g className="lf-wave-back">
          <path d={WAVE} className={back} transform="translate(-10 -1.2)" />
        </g>
        <g className="lf-wave">
          <path d={WAVE} className={front} />
        </g>
      </g>
      {bubbles && (
        <g className={c.bubble}>
          <circle className="lf-bubble" cx="38" cy="44" r="1.3" style={{ animationDelay: '0.4s' }} />
          <circle className="lf-bubble" cx="71" cy="42" r="1.1" style={{ animationDelay: '1.2s' }} />
          <circle className="lf-bubble" cx="39.5" cy="30" r="0.9" style={{ animationDelay: '2s' }} />
        </g>
      )}
    </g>
  );

  return (
    <svg viewBox="22 10 60 88" className={cn('overflow-visible', className)} role="img" aria-label={label}>
      <defs>
        <mask id={p} maskUnits="userSpaceOnUse" x="0" y="0" width="110" height="110">
          <line x1="38" y1="18" x2="38" y2="54" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
          <circle cx="55" cy="34" r="17" fill="none" stroke="#fff" strokeWidth="8" />
          <line x1="38" y1="54" x2="38" y2="66" stroke="#fff" strokeWidth="2.6" />
        </mask>
        <mask id={bob} maskUnits="userSpaceOnUse" x="0" y="0" width="110" height="110">
          <rect x="32" y="65" width="12" height="4.5" rx="1.4" fill="#fff" />
          <path d="M27 70.5 H49 V73 Q49 79 38 94 Q27 79 27 73 Z" fill="#fff" />
        </mask>
      </defs>

      {/* The empty glass: a faint outline of the mark */}
      <g className={c.shell}>
        <line x1="38" y1="18" x2="38" y2="54" strokeWidth="8" strokeLinecap="round" />
        <circle cx="55" cy="34" r="17" fill="none" strokeWidth="8" />
        <line x1="38" y1="54" x2="38" y2="66" strokeWidth="2.6" />
        <rect x="32" y="65" width="12" height="4.5" rx="1.4" stroke="none" />
        <path d="M27 70.5 H49 V73 Q49 79 38 94 Q27 79 27 73 Z" stroke="none" />
      </g>

      <g mask={`url(#${p})`}>{water(c.front, c.back, true)}</g>
      <g mask={`url(#${bob})`}>{water('fill-gold', 'fill-[#e2c995]', false)}</g>
    </svg>
  );
}
