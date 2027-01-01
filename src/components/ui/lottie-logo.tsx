'use client';

import { useEffect, useRef } from 'react';
import type { AnimationItem } from 'lottie-web';
import { cn } from '@/lib/utils';

/**
 * Plays one of the app's logo animations (Lottie files from the Expo app, in ./lottie):
 * plumb-drop.json when the sign-in screen opens, logo-fill.json after signing in or up.
 * The player (lottie-web, light build) loads only when this mounts.
 * Like the app, it fills the screen on tall phones and fits inside wider screens.
 */
export function LottieLogo({
  data,
  onComplete,
  className,
}: {
  data: object;
  onComplete?: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const complete = useRef(onComplete);
  complete.current = onComplete;

  useEffect(() => {
    let anim: AnimationItem | undefined;
    let gone = false;
    import('lottie-web/build/player/lottie_light')
      .then(({ default: lottie }) => {
        if (gone || !ref.current) return;
        const cover = window.innerWidth / window.innerHeight < 0.6;
        anim = lottie.loadAnimation({
          container: ref.current,
          renderer: 'svg',
          loop: false,
          autoplay: true,
          animationData: structuredClone(data),
          rendererSettings: { preserveAspectRatio: cover ? 'xMidYMid slice' : 'xMidYMid meet' },
        });
        anim.addEventListener('complete', () => complete.current?.());
      })
      .catch(() => complete.current?.());
    return () => {
      gone = true;
      anim?.destroy();
    };
  }, [data]);

  return <div ref={ref} aria-hidden="true" className={cn('h-full w-full', className)} />;
}
