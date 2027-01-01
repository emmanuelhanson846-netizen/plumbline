/** The Plumbline mark: a lowercase "p" whose stem drops into a plumb line and bob. */
export function LogoMark({
  className = 'h-9 w-auto',
  stem = '#142B3B',
  bob = '#C4A46C',
}: {
  className?: string;
  stem?: string;
  bob?: string;
}) {
  return (
    <svg viewBox="22 10 60 88" className={className} aria-hidden="true">
      <line x1="38" y1="18" x2="38" y2="54" stroke={stem} strokeWidth="8" strokeLinecap="round" />
      <circle cx="55" cy="34" r="17" fill="none" stroke={stem} strokeWidth="8" />
      <line x1="38" y1="54" x2="38" y2="66" stroke={stem} strokeWidth="2.6" />
      <rect x="32" y="65" width="12" height="4.5" rx="1.4" fill={bob} />
      <path d="M27 70.5 H49 V73 Q49 79 38 94 Q27 79 27 73 Z" fill={bob} />
    </svg>
  );
}

export function Logo({ light = false, className = '' }: { light?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className="h-8 w-auto" stem={light ? '#FFFFFF' : '#142B3B'} />
      <span
        className={`font-display text-xl font-bold tracking-[0.08em] ${light ? 'text-white' : 'text-navy'}`}
      >
        PLUMBLINE
      </span>
    </span>
  );
}
