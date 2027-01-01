import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { GridPattern } from '@/components/ui/grid-pattern';
import blueprintsPhoto from '../../../public/images/backgrounds/blueprints-plumb-bob.jpg';

/** A faint blueprint grid for navy panels (Magic UI Grid Pattern), fading out toward the text. */
function Blueprint({ fade = 'to_left', className = '' }: { fade?: 'to_left' | 'to_right'; className?: string }) {
  return (
    <GridPattern
      width={44}
      height={44}
      squares={[[3, 1], [7, 3], [12, 0], [16, 2], [21, 4], [25, 1], [29, 3]]}
      className={`fill-white/[0.03] stroke-white/[0.07] ${className} ${
        fade === 'to_left'
          ? '[mask-image:linear-gradient(to_left,#000_15%,transparent_80%)]'
          : '[mask-image:linear-gradient(to_right,#000_10%,transparent_70%)]'
      }`}
    />
  );
}

/**
 * Navy page header used on every inner page. A photo sits behind a navy fade that keeps the heading readable:
 * by default the brass plumb bob on house plans; a page can pass its own (with the point to keep in view).
 * Pass photo={null} for the plain navy header with the blueprint grid and the plumb line drawn at the right.
 */
export function PageHead({
  kicker,
  title,
  children,
  photo = blueprintsPhoto,
  photoPosition = '68% 55%',
}: {
  kicker: string;
  title: string;
  children?: ReactNode;
  photo?: StaticImageData | null;
  photoPosition?: string;
}) {
  return (
    <section className="relative isolate overflow-hidden bg-navy py-14 text-white sm:py-20">
      {photo ? (
        <>
          <Image
            src={photo}
            alt=""
            fill
            priority
            placeholder="blur"
            sizes="100vw"
            className="-z-20 object-cover"
            style={{ objectPosition: photoPosition }}
          />
          <div
            className="absolute inset-0 -z-10 max-md:bg-[rgba(20,43,59,.84)] md:bg-[linear-gradient(90deg,rgba(20,43,59,.96)_0%,rgba(20,43,59,.9)_42%,rgba(20,43,59,.55)_72%,rgba(20,43,59,.3)_100%)]"
            aria-hidden="true"
          />
        </>
      ) : (
        <>
          <Blueprint />
          <div className="absolute right-[max(6vw,24px)] top-0 hidden h-[62%] w-0.5 bg-gold md:block" aria-hidden="true" />
          <div
            className="absolute right-[calc(max(6vw,24px)-9px)] top-[62%] hidden h-7 w-5 bg-gold md:block"
            style={{ clipPath: 'polygon(0 0,100% 0,100% 30%,50% 100%,0 30%)' }}
            aria-hidden="true"
          />
        </>
      )}
      <div className="relative mx-auto max-w-6xl px-4 sm:px-8">
        <p data-reveal className="mb-2 text-sm font-bold text-gold">{kicker}</p>
        <h1 data-reveal className="max-w-3xl text-4xl font-bold leading-[1.08] text-white sm:text-5xl">{title}</h1>
        {children && <div data-reveal className="mt-4 max-w-2xl text-[1.08rem] text-white/75">{children}</div>}
      </div>
    </section>
  );
}

export function Band({ children, tone = 'plain', id }: { children: ReactNode; tone?: 'plain' | 'white' | 'navy'; id?: string }) {
  const cls = tone === 'white' ? 'border-y border-line bg-white' : tone === 'navy' ? 'bg-navy text-white' : '';
  return (
    <section id={id} className={`py-14 sm:py-24 ${cls}`}>
      <div className="mx-auto max-w-6xl px-4 sm:px-8">{children}</div>
    </section>
  );
}

export function Kicker({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return <p data-reveal className={`mb-2 text-sm font-bold ${light ? 'text-gold' : 'text-gold-600'}`}>{children}</p>;
}

export function H2({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return <h2 data-reveal className={`text-3xl font-bold leading-tight sm:text-4xl ${light ? 'text-white' : 'text-navy'}`}>{children}</h2>;
}

export function Ticks({ items, light = false }: { items: ReactNode[]; light?: boolean }) {
  return (
    <ul className="mt-6 space-y-3">
      {items.map((t, i) => (
        <li key={i} data-reveal className={`flex gap-3 text-[0.98rem] ${light ? 'text-white/85' : 'text-ink'}`}>
          <Check className={`mt-0.5 h-5 w-5 shrink-0 ${light ? 'text-gold' : 'text-gold-600'}`} /> <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function InfoBox({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div data-reveal className="card p-6">
      <span className="text-gold-600">{icon}</span>
      <h3 className="mt-3 text-lg font-bold text-navy">{title}</h3>
      <p className="mt-1.5 text-[0.95rem] text-muted">{children}</p>
    </div>
  );
}

export function Timeline({ items }: { items: [string, string][] }) {
  return (
    <ol className="relative mt-2 space-y-6 before:absolute before:bottom-2 before:left-[21px] before:top-2 before:w-0.5 before:bg-line">
      {items.map(([title, text], i) => (
        <li key={title} data-reveal className="relative pl-16">
          <span className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full border-4 border-ivory bg-navy font-display text-sm font-extrabold text-gold">
            {i + 1}
          </span>
          <h3 className="text-lg font-bold text-navy">{title}</h3>
          <p className="mt-1 text-[0.95rem] text-muted">{text}</p>
        </li>
      ))}
    </ol>
  );
}

export function CtaBand({ title, text }: { title: string; text: string }) {
  return (
    <div data-reveal className="relative isolate flex flex-wrap items-center justify-between gap-6 overflow-hidden rounded-3xl bg-gradient-to-r from-navy to-navy-700 p-8 sm:p-14">
      <Blueprint fade="to_right" className="-z-10" />
      <div>
        <h2 className="text-3xl font-bold text-white">{title}</h2>
        <p className="mt-2 text-white/70">{text}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/signup" className="btn btn-gold px-6 py-3">Get started</Link>
        <Link href="/contact" className="btn btn-ghost-light px-6 py-3">Book a free consultation</Link>
      </div>
    </div>
  );
}
