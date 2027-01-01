'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogoMark } from '@/components/ui/logo';
import { LottieLogo } from '@/components/ui/lottie-logo';
import fill from '@/components/ui/lottie/logo-fill.json';

/**
 * The app's success screen (Flow 1): the empty logo fills with liquid, gold bob first, then the
 * ivory "p"; the greeting fades in; then we move on. Visitors who prefer reduced motion, or have no
 * JavaScript, see the finished logo and the greeting (.lf-static), with a Continue link.
 */
export function WelcomeSplash({ firstName, next, returning }: { firstName: string; next: string; returning: boolean }) {
  const router = useRouter();
  const [play, setPlay] = useState(false);
  const left = useRef(false);

  const go = useCallback(() => {
    if (left.current) return;
    left.current = true;
    router.replace(next);
  }, [next, router]);

  useEffect(() => {
    router.prefetch(next);
    const motion = document.documentElement.classList.contains('motion');
    setPlay(motion);
    const t = setTimeout(go, motion ? 5000 : 1800); // moves on even if the animation never reports that it ended
    return () => clearTimeout(t);
  }, [go, next, router]);

  const name = firstName ? `, ${firstName}` : '';
  const title = returning ? `Welcome back${name}` : 'Account created';
  const message = returning
    ? next.startsWith('/app') ? 'Opening your dashboard' : 'Taking you to the next step'
    : `Welcome to Plumbline${name}`;
  const delay = (s: number) => ({ animationDelay: `${s}s` });

  return (
    <main className="relative h-[100svh] min-h-[480px] overflow-hidden bg-[#142B3B] text-center">
      <div className="lf-static absolute inset-0 grid place-items-center">
        <LogoMark className="h-[50%] w-auto" stem="#F5F3EE" />
      </div>
      {play && (
        <div className="absolute inset-0">
          <LottieLogo data={fill} onComplete={() => setTimeout(go, 1000)} />
        </div>
      )}
      <div aria-live="polite" className="absolute inset-x-5 top-[81%]">
        <h1 className="lf-text truncate text-2xl font-semibold leading-8 text-[#F5F3EE]" style={delay(1.8)}>
          {title}
        </h1>
        <p className="lf-text text-sm text-[#C5CED5]" style={delay(1.9)}>
          {message}
        </p>
        <Link href={next} replace className="lf-text mt-3 inline-block text-xs text-white/55 underline underline-offset-4 hover:text-white" style={delay(2.6)}>
          Continue
        </Link>
      </div>
    </main>
  );
}
