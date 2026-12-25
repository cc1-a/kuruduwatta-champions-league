import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { SportEvent } from '../types/kcl';
import { ensureGsap, prefersReducedMotion } from '../utils/gsapSetup';
import { BustStage } from './BustStage';
import { TypewriterText } from './TypewriterText';

export interface GamesSectionProps {
  events: SportEvent[];
}

const TAB_LABELS: Record<string, string> = {
  esports: 'E-Sports',
  'indoor-cricket': 'Indoor Cricket',
  futsal: 'Futsal',
  'tap-rugby': 'Tap Rugby',
  badminton: 'Badminton',
  'table-tennis': 'Table Tennis',
  'athletics-finale': 'Athletics',
};

export function GamesSection({ events }: GamesSectionProps) {
  const [selectedId, setSelectedId] = useState<string>(events[0]?.id ?? '');
  const sectionRef = useRef<HTMLElement | null>(null);
  const bustRef = useRef<HTMLDivElement | null>(null);
  const leftColRef = useRef<HTMLDivElement | null>(null);
  const rightColRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedIndex = Math.max(
    0,
    events.findIndex((event) => event.id === selectedId)
  );
  const activeEvent = events[selectedIndex] ?? events[0];

  useEffect(() => {
    const section = sectionRef.current;
    const bust = bustRef.current;
    if (!section || !bust || prefersReducedMotion()) return;

    const gsap = ensureGsap();
    const ctx = gsap.context(() => {
      gsap.fromTo(
        bust,
        { opacity: 0, y: 40, scale: 0.93, filter: 'blur(8px)' },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
          duration: 1.15,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: section,
            start: 'top 72%',
            once: true,
          },
        }
      );
    }, section);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const gsap = ensureGsap();
    const targets = [leftColRef.current, rightColRef.current].filter(Boolean);
    if (targets.length === 0) return;

    gsap.fromTo(
      targets,
      { opacity: 0, y: 14, filter: 'blur(4px)' },
      { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.65, stagger: 0.08, ease: 'expo.out' }
    );
  }, [activeEvent?.id]);

  if (!activeEvent) {
    return null;
  }

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % events.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + events.length) % events.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = events.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = events[nextIndex];
      if (target) {
        setSelectedId(target.id);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  };

  return (
    <section
      ref={sectionRef}
      id="games"
      className="relative w-full overflow-x-clip border-t border-[rgba(245,243,238,0.08)] bg-[#080A0F] py-20 sm:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 40% 42% at 50% 56%, rgba(201, 164, 92, 0.14) 0%, rgba(8, 10, 15, 0) 72%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
        <div className="text-center">
          <h2 className="kcl-heading text-[#F5F3EE]">
            <TypewriterText text="The Games" onScroll delay={0.05} duration={0.75} />
          </h2>
          <p className="kcl-body mx-auto mt-3 max-w-xl text-[#A8A49B]">
            Seven championship disciplines across opening night, the main weekend, and the Week 4 finale.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Championship events"
          className="mt-10 flex w-full items-center gap-6 overflow-x-auto border-b border-[rgba(245,243,238,0.1)] pb-px sm:justify-center sm:gap-8"
        >
          {events.map((sport, index) => {
            const isSelected = sport.id === activeEvent.id;
            const label = TAB_LABELS[sport.id] ?? sport.name;
            return (
              <button
                key={sport.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                id={`game-tab-${sport.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`game-panel-${sport.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setSelectedId(sport.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`kcl-sm kcl-transition-colors shrink-0 cursor-pointer border-b-2 px-1 pb-3 whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C] ${
                  isSelected
                    ? 'border-[#C9A45C] font-medium text-[#F5F3EE]'
                    : 'border-transparent text-[#A8A49B] hover:border-[rgba(245,243,238,0.22)] hover:text-[#F5F3EE]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div
          id={`game-panel-${activeEvent.id}`}
          role="tabpanel"
          aria-labelledby={`game-tab-${activeEvent.id}`}
          className="mt-12 grid grid-cols-1 items-center gap-10 lg:mt-14 lg:grid-cols-12 lg:gap-8"
        >
          <div
            ref={leftColRef}
            className="order-2 flex flex-col gap-6 border-t border-[rgba(245,243,238,0.08)] pt-6 lg:order-1 lg:col-span-3 lg:border-t-0 lg:pt-0 lg:text-right"
          >
            <div>
              <p className="kcl-sm text-[#A8A49B]">Schedule</p>
              <p className="tabular-nums mt-1 font-display text-[1.85rem] font-normal leading-tight text-[#F5F3EE]">
                {activeEvent.dateLabel}
              </p>
              <p className="kcl-sm mt-1 text-[#C9A45C]">
                {activeEvent.dayLabel}
              </p>
            </div>

            <div className="border-t border-[rgba(245,243,238,0.08)] pt-5">
              <p className="kcl-sm text-[#A8A49B]">Venue target</p>
              <p className="kcl-body mt-1 text-[#F5F3EE]">
                {activeEvent.venueTarget}
              </p>
            </div>
          </div>

          <div
            ref={bustRef}
            className="order-1 mx-auto h-[340px] w-full max-w-[440px] sm:h-[420px] lg:order-2 lg:col-span-6 lg:h-[460px] lg:max-w-none"
          >
            <BustStage
              house={null}
              variant="golden"
              interactive
              ariaLabel="Interactive golden championship bust centerpiece"
            />
          </div>

          <div
            ref={rightColRef}
            className="order-3 flex flex-col gap-6 border-t border-[rgba(245,243,238,0.08)] pt-6 lg:col-span-3 lg:border-t-0 lg:pt-0"
          >
            <div>
              <p className="kcl-sm text-[#A8A49B]">Discipline</p>
              <p className="mt-1 font-display text-[1.65rem] font-normal leading-tight text-[#F5F3EE]">
                <TypewriterText
                  text={activeEvent.name}
                  triggerKey={activeEvent.id}
                  delay={0.05}
                  duration={0.55}
                />
              </p>
              <p className="kcl-sm mt-1 text-[#C9A45C]">
                {activeEvent.track}
              </p>
            </div>

            <div className="border-t border-[rgba(245,243,238,0.08)] pt-5">
              <p className="kcl-sm text-[#A8A49B]">Format</p>
              <p className="kcl-body mt-1 text-[#F5F3EE]/90">
                {activeEvent.formatSummary}
              </p>
            </div>

            <div className="border-t border-[rgba(245,243,238,0.08)] pt-5">
              <p className="kcl-sm text-[#A8A49B]">Scoring</p>
              {activeEvent.pointsSummary.includes('|') ? (
                <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1.5">
                  {activeEvent.pointsSummary.split('|').map((segment) => (
                    <span
                      key={segment.trim()}
                      className="kcl-body tabular-nums whitespace-nowrap text-[#F5F3EE]"
                    >
                      {segment.trim()}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="kcl-body tabular-nums mt-1 text-[#F5F3EE]">
                  {activeEvent.pointsSummary}
                </p>
              )}
              <p className="kcl-sm mt-2 text-[#A8A49B]">
                {activeEvent.highlight}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default GamesSection;
