'use client';

import { useRef, type ComponentType, type RefObject } from 'react';
import { AlertTriangle, Camera, ClipboardCheck, Lock, MapPin, Wallet } from 'lucide-react';
import { AnimatedBeam } from '@/components/ui/animated-beam';
import { LogoMark } from '@/components/ui/logo';
import { cn } from '@/lib/utils';

type Icon = ComponentType<{ className?: string }>;

const SOURCES: [Icon, string, string][] = [
  [Camera, 'Photos and video', 'Taken in our app, on site'],
  [MapPin, 'GPS position', 'From the inspector’s phone'],
  [ClipboardCheck, 'Stage checklist', 'Signed by an independent inspector'],
];
const OUTPUTS: [Icon, string, string][] = [
  [Lock, 'Locked report', 'Corrections only as dated notes'],
  [AlertTriangle, 'Defects tracked', 'Graded and followed until fixed'],
  [Wallet, 'Your payment decision', 'Approve or reject with the facts'],
];
const CHECKS = ['Server time', 'GPS checked against your site', 'Fingerprint on every file', 'Locked on submission'];

function Node({
  icon: Icon,
  title,
  text,
  iconRef,
  side,
}: {
  icon: Icon;
  title: string;
  text: string;
  iconRef: RefObject<HTMLSpanElement | null>;
  side: 'in' | 'out';
}) {
  return (
    <div
      className={cn(
        'relative z-10 flex flex-col items-center gap-2 text-center md:items-center md:gap-3 md:rounded-2xl md:border md:border-line md:bg-white md:p-3.5 md:shadow-sm md:dark:bg-[#16222c]',
        side === 'in' ? 'md:flex-row-reverse md:text-right' : 'md:flex-row md:text-left',
      )}
    >
      <span
        ref={iconRef}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white text-gold-600 shadow-sm md:border-0 md:bg-gold-100 md:shadow-none"
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 rounded bg-ivory px-1 md:bg-transparent md:px-0">
        <span className="block text-[13px] font-bold leading-tight text-navy md:text-sm">{title}</span>
        <span className="mt-0.5 hidden text-xs text-muted md:block">{text}</span>
      </span>
    </div>
  );
}

/**
 * "How a site photo becomes proof": what the inspector captures flows through Plumbline's server
 * and comes out as what the owner sees. Magic UI Animated Beam draws the moving lines.
 */
export function EvidenceFlow() {
  const container = useRef<HTMLDivElement>(null);
  const hub = useRef<HTMLDivElement>(null);
  const s0 = useRef<HTMLSpanElement>(null);
  const s1 = useRef<HTMLSpanElement>(null);
  const s2 = useRef<HTMLSpanElement>(null);
  const o0 = useRef<HTMLSpanElement>(null);
  const o1 = useRef<HTMLSpanElement>(null);
  const o2 = useRef<HTMLSpanElement>(null);
  const sources = [s0, s1, s2];
  const outputs = [o0, o1, o2];

  const beam = { containerRef: container, pathColor: '#8b98a2', pathOpacity: 0.3, duration: 3.2, repeatDelay: 1.6 };

  return (
    <div>
      <div
        ref={container}
        className="relative mx-auto grid max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-x-4 sm:gap-x-10 md:gap-x-16"
      >
        <div className="grid gap-6 md:gap-5">
          {SOURCES.map(([icon, title, text], i) => (
            <Node key={title} icon={icon} title={title} text={text} iconRef={sources[i]} side="in" />
          ))}
        </div>

        <div className="relative z-10 flex flex-col items-center">
          <div
            ref={hub}
            className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-gold-100 bg-navy shadow-[0_14px_34px_rgba(20,43,59,.28)] sm:h-24 sm:w-24 md:h-28 md:w-28"
          >
            <LogoMark className="h-11 w-auto sm:h-12 md:h-14" stem="#FFFFFF" />
          </div>
          <p className="mt-3 rounded bg-ivory px-1 text-center text-[13px] font-bold text-navy md:text-sm">Plumbline server</p>
          <ul className="mt-2 hidden max-w-[15rem] flex-wrap justify-center gap-1.5 md:flex">
            {CHECKS.map((c) => (
              <li key={c} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-navy ring-1 ring-line">
                {c}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-6 md:gap-5">
          {OUTPUTS.map(([icon, title, text], i) => (
            <Node key={title} icon={icon} title={title} text={text} iconRef={outputs[i]} side="out" />
          ))}
        </div>

        {sources.map((ref, i) => (
          <AnimatedBeam key={`in-${i}`} {...beam} fromRef={ref} toRef={hub} delay={i * 0.35} />
        ))}
        {outputs.map((ref, i) => (
          <AnimatedBeam key={`out-${i}`} {...beam} fromRef={hub} toRef={ref} delay={1.4 + i * 0.35} />
        ))}
      </div>

      {/* Phones: the server's checks sit under the diagram instead of under the logo */}
      <ul className="mt-8 flex flex-wrap justify-center gap-1.5 md:hidden">
        {CHECKS.map((c) => (
          <li key={c} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-navy ring-1 ring-line">
            {c}
          </li>
        ))}
      </ul>
    </div>
  );
}
