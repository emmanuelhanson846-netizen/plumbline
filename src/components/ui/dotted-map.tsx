// Magic UI Dotted Map (https://magicui.design/docs/components/dotted-map).
// Changed for Plumbline: it draws from a dot path made ahead of time by scripts/make-dotted-map.mjs, because
// sampling the map takes seconds on every page view and one <circle> per dot made the page about ten times heavier.
// Marker pulses use a CSS animation (globals.css) so they stop for visitors who prefer reduced motion.
import type { ReactNode, SVGProps } from 'react';
import { cn } from '@/lib/utils';

export interface MapMarker {
  x: number;
  y: number;
  size?: number;
  pulse?: boolean;
  color?: string;
  /** Classes for the marker dot; a fill class here overrides `color`. */
  className?: string;
}

export interface DottedMapProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  width: number;
  height: number;
  /** Path of zero-length segments, one per dot. */
  dots: string;
  markers?: MapMarker[];
  /** Colour of the map dots (currentColor by default). */
  dotColor?: string;
  markerColor?: string;
  dotRadius?: number;
  /** Pulse every marker unless it sets pulse: false. */
  pulse?: boolean;
  /** Drawn above the dots and below the markers, in map units (for routes or regions). */
  children?: ReactNode;
}

export function DottedMap({
  width,
  height,
  dots,
  markers = [],
  dotColor = 'currentColor',
  markerColor = '#c4a46c',
  dotRadius = 0.22,
  pulse = false,
  children,
  className,
  style,
  ...svgProps
}: DottedMapProps) {
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn('text-gray-500', className)}
      style={{ width: '100%', height: 'auto', ...style }}
      {...svgProps}
    >
      <path d={dots} fill="none" stroke={dotColor} strokeWidth={dotRadius * 2} strokeLinecap="round" />
      {children}
      {markers.map((m, i) => {
        const r = m.size ?? dotRadius;
        const color = m.color ?? markerColor;
        const shouldPulse = pulse ? m.pulse !== false : m.pulse === true;
        return (
          <g key={`${m.x}-${m.y}-${i}`}>
            {shouldPulse && (
              <circle cx={m.x} cy={m.y} r={r} fill="none" stroke={color} strokeWidth={0.3} className="map-pulse" />
            )}
            <circle cx={m.x} cy={m.y} r={r} fill={color} className={m.className} />
          </g>
        );
      })}
    </svg>
  );
}
