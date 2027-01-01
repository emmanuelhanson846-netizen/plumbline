'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LottieLogo } from '@/components/ui/lottie-logo';
import drop from '@/components/ui/lottie/plumb-drop.json';

/**
 * Page transition on the public website: clicking a link to another page plays the app's opening
 * animation (the plumb bob drops and becomes the logo) over the screen while that page loads, then fades
 * away. A click on the animation skips it.
 *
 * Not used: inside the portal (/app), for links to the same page (or a jump within it), outside links,
 * new-tab clicks, or for visitors who prefer reduced motion (no `motion` class on <html>).
 * It also counts as the sign-in page's opening animation, so /login doesn't play it a second time.
 */
export function PageTransition() {
  const pathname = usePathname();
  const [run, setRun] = useState(0); // 0 = idle; every click bumps it, which restarts the animation
  const [fading, setFading] = useState(false);
  const s = useRef({ from: '', played: false, arrived: false, timer: undefined as number | undefined });

  const hide = useCallback(() => {
    clearTimeout(s.current.timer);
    setFading(true);
    window.setTimeout(() => {
      setRun(0);
      setFading(false);
    }, 300);
  }, []);

  // Leave once the animation has played and the new page is there (a page still compiling keeps it up).
  const maybeHide = useCallback(() => {
    if (s.current.played && s.current.arrived) hide();
  }, [hide]);

  useEffect(() => {
    if (run && pathname !== s.current.from) {
      s.current.arrived = true;
      maybeHide();
    }
  }, [pathname, run, maybeHide]);

  useEffect(() => {
    const motion = () => document.documentElement.classList.contains('motion');
    // Load the animation player ahead of the first click on public pages.
    if (motion() && !location.pathname.startsWith('/app')) {
      const warm = () => void import('lottie-web/build/player/lottie_light').catch(() => {});
      if ('requestIdleCallback' in window) window.requestIdleCallback(warm);
      else setTimeout(warm, 1500);
    }

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!motion() || location.pathname.startsWith('/app')) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      if (/^\/(welcome|api)(\/|$)/.test(url.pathname)) return;

      clearTimeout(s.current.timer);
      s.current = { from: location.pathname, played: false, arrived: false, timer: window.setTimeout(hide, 9000) }; // never left up
      try {
        sessionStorage.setItem('pl-opened', '1');
      } catch {
        /* ignore */
      }
      document.documentElement.classList.add('pl-opened');
      setFading(false);
      setRun((n) => n + 1);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [hide]);

  if (!run) return null;
  return (
    <div
      aria-hidden="true"
      onClick={hide}
      className="fixed inset-0 z-[70] cursor-pointer bg-[#142B3B] transition-opacity duration-300"
      style={{ opacity: fading ? 0 : 1 }}
    >
      <LottieLogo
        key={run}
        data={drop}
        onComplete={() => {
          s.current.played = true;
          window.setTimeout(maybeHide, 200);
        }}
      />
    </div>
  );
}
