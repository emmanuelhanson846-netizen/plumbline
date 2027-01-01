import { DottedMap } from '@/components/ui/dotted-map';
import { WORLD_DOTS } from '@/components/marketing/world-dots';

const { width, height, path, cities } = WORLD_DOTS;
const ABROAD = [
  ['london', 'London'],
  ['toronto', 'Toronto'],
  ['houston', 'Houston'],
] as const;

/** A curve from a city to Uyo, bowed upward like a flight path. */
function route(from: { x: number; y: number }, to: { x: number; y: number }) {
  const mx = (from.x + to.x) / 2;
  const my = Math.min(from.y, to.y) - Math.hypot(to.x - from.x, to.y - from.y) * 0.22;
  return `M${from.x} ${from.y}Q${mx} ${my} ${to.x} ${to.y}`;
}

/** "Living abroad" map: London, Toronto and Houston linked to the site in Uyo (Magic UI Dotted Map). */
export function DiasporaMap() {
  const pct = (p: { x: number; y: number }) => ({ left: `${(p.x / width) * 100}%`, top: `${(p.y / height) * 100}%` });
  return (
    <figure className="relative" aria-label="Map: London, Toronto and Houston connected to Uyo, Nigeria">
      <DottedMap
        width={width}
        height={height}
        dots={path}
        className="text-muted/35"
        dotRadius={0.24}
        aria-hidden="true"
        markers={[
          ...ABROAD.map(([k]) => ({ ...cities[k], size: 0.7, className: 'fill-navy dark:fill-[#9fc0d8]' })),
          { ...cities.uyo, size: 1.1, pulse: true, color: '#c4a46c' },
        ]}
      >
        {ABROAD.map(([k]) => (
          <g key={k}>
            <path d={route(cities[k], cities.uyo)} fill="none" stroke="#c4a46c" strokeOpacity={0.25} strokeWidth={0.35} />
            <path
              d={route(cities[k], cities.uyo)}
              fill="none"
              stroke="#c4a46c"
              strokeWidth={0.45}
              strokeLinecap="round"
              strokeDasharray="1 2"
              className="map-flow"
            />
          </g>
        ))}
      </DottedMap>

      {ABROAD.map(([k, label]) => (
        <span
          key={k}
          className="absolute -translate-x-1/2 -translate-y-[160%] whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-navy shadow-sm ring-1 ring-line sm:text-xs"
          style={pct(cities[k])}
        >
          {label}
        </span>
      ))}
      <span
        className="absolute -translate-x-1/2 translate-y-[55%] whitespace-nowrap rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-gold shadow-md sm:text-xs"
        style={pct(cities.uyo)}
      >
        Your site in Uyo
      </span>
    </figure>
  );
}
