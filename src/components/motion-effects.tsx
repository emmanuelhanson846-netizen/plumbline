'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Site-wide motion, mounted once in the root layout:
 *  - Scroll reveal: elements marked `data-reveal` fade and rise in as they enter the screen.
 *  - Magnetic buttons: every `.btn` is pulled gently toward the pointer (mouse/trackpad only).
 * Both switch off when the visitor prefers reduced motion. The root layout adds the
 * `motion` class before first paint so revealed content never flickers.
 */
export function MotionEffects() {
  const pathname = usePathname();

  // Scroll reveal — re-scan after every client-side navigation.
  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains('motion') || !('IntersectionObserver' in window)) {
      document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('shown'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('shown');
            io.unobserve(en.target);
          }
        }),
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    const scan = () =>
      document.querySelectorAll<HTMLElement>('[data-reveal]:not(.shown):not([data-reveal-watched])').forEach((el) => {
        el.setAttribute('data-reveal-watched', '');
        const i = el.parentElement ? Array.from(el.parentElement.children).indexOf(el) : 0;
        el.style.setProperty('--rd', `${(i % 4) * 90}ms`);
        io.observe(el);
      });
    scan();
    // Content that streams in later (Suspense, client components) is picked up too.
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  // Magnetic buttons.
  useEffect(() => {
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || calm) return;
    let cur: HTMLElement | null = null;
    const release = () => {
      if (cur) {
        cur.style.transform = '';
        cur.classList.remove('mag');
        cur = null;
      }
    };
    const move = (e: PointerEvent) => {
      const b = (e.target as Element | null)?.closest?.<HTMLElement>('.btn') ?? null;
      if (b !== cur) release();
      if (!b || (b as HTMLButtonElement).disabled) return;
      cur = b;
      const r = b.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      b.classList.add('mag');
      b.style.transform = `translate(${(x * 8).toFixed(1)}px, ${(y * 6).toFixed(1)}px) scale(1.03)`;
    };
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', release);
    return () => {
      release();
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', release);
    };
  }, []);

  // A button that navigated away must not stay pulled.
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('.btn.mag').forEach((b) => {
      b.style.transform = '';
      b.classList.remove('mag');
    });
  }, [pathname]);

  return null;
}
