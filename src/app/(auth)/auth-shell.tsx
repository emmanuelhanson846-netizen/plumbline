import Image from 'next/image';
import Link from 'next/link';
import type { ComponentType, ReactNode } from 'react';
import { Logo } from '@/components/ui/logo';
import { ShieldCheck, MapPin, Lock } from 'lucide-react';
import house from '../../../public/images/backgrounds/site-under-construction.jpg';

const OWNER_POINTS: [ComponentType<{ className?: string }>, string][] = [
  [ShieldCheck, 'Verified inspectors with no link to your contractor'],
  [MapPin, 'Every photo stamped with server time and GPS location'],
  [Lock, 'Reports locked on submission, corrections shown openly'],
];

export function AuthShell({
  title,
  subtitle,
  children,
  above,
  wide = false,
  heading = 'Your build, seen true, wherever you are.',
  points = OWNER_POINTS,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  /** Shown between the logo and the title, e.g. the chosen role. */
  above?: ReactNode;
  wide?: boolean;
  heading?: string;
  points?: [ComponentType<{ className?: string }>, string][];
}) {
  return (
    <main className={`grid min-h-screen ${wide ? 'lg:grid-cols-[1.3fr_1fr]' : 'lg:grid-cols-2'}`}>
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className={`auth-enter mx-auto w-full ${wide ? 'max-w-2xl' : 'max-w-sm'}`}>
          <Link href="/" aria-label="Plumbline home">
            <Logo />
          </Link>
          {above ? <div className="mt-10">{above}</div> : null}
          <h1 className={`${above ? 'mt-4' : 'mt-10'} text-2xl font-bold text-navy sm:text-[1.7rem]`}>{title}</h1>
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <aside className="relative hidden overflow-hidden bg-navy lg:flex lg:flex-col lg:justify-end lg:p-14">
        <Image src={house} alt="" fill priority placeholder="blur" sizes="50vw" className="object-cover object-[center_42%]" />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(11,26,36,.92)_0%,rgba(11,26,36,.55)_45%,rgba(11,26,36,.1)_100%)]" />
        <h2 className="relative max-w-md text-3xl font-bold leading-tight text-white">
          {heading}
        </h2>
        <ul className="relative mt-8 space-y-4 text-sm text-white/85">
          {points.map(([Icon, text]) => (
            <li key={text} className="flex gap-3"><Icon className="h-5 w-5 shrink-0 text-gold" /> {text}</li>
          ))}
        </ul>
      </aside>
    </main>
  );
}
