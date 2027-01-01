// Magic UI Marquee (https://magicui.design/docs/components/marquee). Keyframes live in globals.css.
// Children must be non-interactive: copies after the first are hidden from screen readers.
import { type ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/utils';

interface MarqueeProps extends ComponentPropsWithoutRef<'div'> {
  /** Scroll the other way. */
  reverse?: boolean;
  /** Pause while hovered or focused. */
  pauseOnHover?: boolean;
  /** Scroll up instead of sideways. */
  vertical?: boolean;
  /** How many copies of the children to lay end to end. */
  repeat?: number;
  children: React.ReactNode;
}

export function Marquee({
  className,
  reverse = false,
  pauseOnHover = false,
  children,
  vertical = false,
  repeat = 4,
  ...props
}: MarqueeProps) {
  const repeatCount = Math.max(0, Math.floor(repeat));
  return (
    <div
      {...props}
      className={cn(
        'group flex gap-(--gap) overflow-hidden p-2 [--duration:40s] [--gap:1rem]',
        vertical ? 'flex-col' : 'flex-row',
        className,
      )}
    >
      {Array.from({ length: repeatCount }, (_, i) => (
        <div
          key={i}
          aria-hidden={i > 0 || undefined}
          className={cn(
            'flex shrink-0 justify-around gap-(--gap) motion-reduce:animate-none',
            vertical ? 'animate-marquee-vertical flex-col' : 'animate-marquee flex-row',
            pauseOnHover && 'group-focus-within:[animation-play-state:paused] group-hover:[animation-play-state:paused]',
            reverse && '[animation-direction:reverse]',
          )}
        >
          {children}
        </div>
      ))}
    </div>
  );
}
