'use client';

// Magic UI Number Ticker (https://magicui.design/docs/components/number-ticker).
// Changed for Plumbline: the server HTML shows the final number, so search engines, visitors without JavaScript
// and visitors who prefer reduced motion see the real value. It only rewinds and counts when motion is welcome.
import { useEffect, useLayoutEffect, useRef, type ComponentPropsWithoutRef } from 'react';
import { useInView, useMotionValue, useSpring } from 'motion/react';
import { cn } from '@/lib/utils';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

interface NumberTickerProps extends ComponentPropsWithoutRef<'span'> {
  /** The number to count to. */
  value: number;
  /** The number to count from. */
  startValue?: number;
  direction?: 'up' | 'down';
  /** Seconds to wait once the number is on screen. */
  delay?: number;
  decimalPlaces?: number;
}

function formatNumber(value: number, decimalPlaces: number) {
  return Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(Number(value.toFixed(decimalPlaces)));
}

export function NumberTicker({
  value,
  startValue = 0,
  direction = 'up',
  delay = 0,
  className,
  decimalPlaces = 0,
  ...props
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = direction === 'down' ? value : startValue;
  const to = direction === 'down' ? startValue : value;
  const motionValue = useMotionValue(from);
  const springValue = useSpring(motionValue, { damping: 60, stiffness: 100 });
  const isInView = useInView(ref, { once: true, margin: '0px' });
  const armed = useRef(false);

  // The root layout adds `motion` to <html> only when JavaScript runs and reduced motion is off.
  useIsoLayoutEffect(() => {
    if (!document.documentElement.classList.contains('motion')) return;
    armed.current = true;
    if (ref.current) ref.current.textContent = formatNumber(from, decimalPlaces);
    // Runs once on mount: later prop changes are handled by the effects below.
  }, []);

  useEffect(() => {
    if (!isInView || !armed.current) return;
    const timer = setTimeout(() => motionValue.set(to), delay * 1000);
    return () => clearTimeout(timer);
  }, [motionValue, isInView, delay, to]);

  useEffect(
    () =>
      springValue.on('change', (latest) => {
        if (ref.current) ref.current.textContent = formatNumber(latest, decimalPlaces);
      }),
    [springValue, decimalPlaces],
  );

  return (
    <span ref={ref} className={cn('inline-block tabular-nums', className)} {...props}>
      {formatNumber(to, decimalPlaces)}
    </span>
  );
}
