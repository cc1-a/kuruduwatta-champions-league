import { useEffect, useRef, useState } from 'react';
import { ensureGsap, prefersReducedMotion } from '../utils/gsapSetup';

export interface TypewriterTextProps {
  text: string;
  className?: string;
  /** Delay before typing starts (seconds). */
  delay?: number;
  /** Total typing duration (seconds). */
  duration?: number;
  /** Show blinking antique-gold cursor while typing. */
  cursor?: boolean;
  /** Trigger when scrolled into view instead of immediately on mount. */
  onScroll?: boolean;
  /** Optional cursor accent hex color. */
  cursorColor?: string;
  /** Force restart when key changes. */
  triggerKey?: string | number;
}

export function TypewriterText({
  text,
  className = '',
  delay = 0.25,
  duration,
  cursor = true,
  onScroll = false,
  cursorColor = '#C9A45C',
  triggerKey,
}: TypewriterTextProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const [displayed, setDisplayed] = useState<string>(() =>
    prefersReducedMotion() ? text : ''
  );
  const [done, setDone] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (prefersReducedMotion()) {
      setDisplayed(text);
      setDone(true);
      return;
    }

    const gsap = ensureGsap();
    const el = containerRef.current;
    if (!el) return;

    setDisplayed('');
    setDone(false);

    const resolvedDuration = duration ?? Math.max(0.55, Math.min(1.9, text.length * 0.028));
    const state = { count: 0 };

    const tween = gsap.to(state, {
      count: text.length,
      duration: resolvedDuration,
      delay,
      ease: 'power1.inOut',
      scrollTrigger: onScroll
        ? {
            trigger: el,
            start: 'top 88%',
            once: true,
          }
        : undefined,
      onUpdate: () => {
        const nextCount = Math.round(state.count);
        setDisplayed(text.slice(0, nextCount));
      },
      onComplete: () => {
        setDisplayed(text);
        setDone(true);
      },
    });

    return () => {
      tween.kill();
    };
  }, [text, delay, duration, onScroll, triggerKey]);

  return (
    <span ref={containerRef} className={className} aria-label={text}>
      <span aria-hidden="true">{displayed}</span>
      {cursor && !done ? (
        <span
          aria-hidden="true"
          className="ml-[2px] inline-block h-[0.95em] w-[1.5px] align-[-0.12em] animate-pulse"
          style={{ backgroundColor: cursorColor }}
        />
      ) : null}
    </span>
  );
}

export default TypewriterText;
