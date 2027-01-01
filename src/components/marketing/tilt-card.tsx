'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Leans the card toward the pointer while it is anywhere over the nearest [data-tilt-area] (or the parent).
 * Mouse/trackpad only; does nothing for touch or when the visitor prefers reduced motion.
 */
export function TiltCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = card.current;
    const area = el?.closest<HTMLElement>('[data-tilt-area]') ?? el?.parentElement;
    if (!el || !area) return;
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || calm) return;

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const cx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.9)));
      const cy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * 1.6)));
      el.classList.add('tilting');
      el.style.setProperty('--ry', `${(cx * 16).toFixed(2)}deg`);
      el.style.setProperty('--rx', `${(-cy * 14).toFixed(2)}deg`);
      el.style.setProperty('--rs', '1.04');
      el.style.setProperty('--gx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      el.style.setProperty('--go', '1');
    };
    const leave = () => {
      el.classList.remove('tilting');
      ['--rx', '--ry', '--rs', '--go'].forEach((v) => el.style.removeProperty(v));
    };
    area.addEventListener('pointermove', move, { passive: true });
    area.addEventListener('pointerleave', leave);
    return () => {
      area.removeEventListener('pointermove', move);
      area.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div className="tilt-wrap">
      <div ref={card} className={`tilt-card ${className}`}>
        {children}
      </div>
    </div>
  );
}
