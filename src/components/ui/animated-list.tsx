'use client';

// Magic UI Animated List (https://magicui.design/docs/components/animated-list).
// Changed for Plumbline: the server HTML lists every item (right for search engines, no JavaScript and reduced
// motion). With motion on, it rewinds to the first item, keeps its full height so the page doesn't jump, and
// adds the rest one at a time once the list is on screen.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentPropsWithoutRef } from 'react';
import { AnimatePresence, motion, useInView, type MotionProps } from 'motion/react';
import { cn } from '@/lib/utils';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function AnimatedListItem({ children }: { children: React.ReactNode }) {
  const animations: MotionProps = {
    initial: { scale: 0, opacity: 0 },
    animate: { scale: 1, opacity: 1, originY: 0 },
    exit: { scale: 0, opacity: 0 },
    transition: { type: 'spring', stiffness: 350, damping: 40 },
  };
  return (
    <motion.div {...animations} layout className="mx-auto w-full">
      {children}
    </motion.div>
  );
}

export interface AnimatedListProps extends ComponentPropsWithoutRef<'div'> {
  children: React.ReactNode;
  /** Milliseconds between items. */
  delay?: number;
}

export const AnimatedList = React.memo(({ children, className, delay = 1000, style, ...props }: AnimatedListProps) => {
  const childrenArray = useMemo(() => React.Children.toArray(children), [children]);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const [index, setIndex] = useState(childrenArray.length - 1);
  const [playing, setPlaying] = useState(false);
  const [minHeight, setMinHeight] = useState<number>();

  useIsoLayoutEffect(() => {
    if (!document.documentElement.classList.contains('motion')) return;
    if (ref.current) setMinHeight(ref.current.offsetHeight);
    setIndex(0);
    setPlaying(true);
  }, []);

  useEffect(() => {
    if (!playing || !inView || index >= childrenArray.length - 1) return;
    const timeout = setTimeout(() => setIndex((i) => i + 1), delay);
    return () => clearTimeout(timeout);
  }, [playing, inView, index, delay, childrenArray.length]);

  const itemsToShow = useMemo(() => childrenArray.slice(0, index + 1).reverse(), [index, childrenArray]);

  return (
    <div ref={ref} className={cn('flex flex-col items-center gap-4', className)} style={{ minHeight, ...style }} {...props}>
      <AnimatePresence initial={false}>
        {itemsToShow.map((item) => (
          <AnimatedListItem key={(item as React.ReactElement).key}>{item}</AnimatedListItem>
        ))}
      </AnimatePresence>
    </div>
  );
});

AnimatedList.displayName = 'AnimatedList';
