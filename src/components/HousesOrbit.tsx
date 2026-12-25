import { useEffect, useRef } from 'react';
import { ArrowRight, ArrowUp } from 'lucide-react';
import type { BalanceStats, HouseId, HouseMeta, Player } from '../types/kcl';
import { ensureGsap, prefersReducedMotion } from '../utils/gsapSetup';
import { BustStage } from './BustStage';
import { TypewriterText } from './TypewriterText';

export interface HousesOrbitProps {
  houses: HouseMeta[];
  activeHouseId: HouseId | null;
  stats: BalanceStats;
  players: Player[];
  modelOverrides: Record<HouseId, string | null>;
  onSelectHouse: (houseId: HouseId) => void;
  onOpenHousePage: (houseId: HouseId) => void;
  onViewSpotlight: () => void;
}

const ARC_OFFSETS = ['lg:mt-10', 'lg:mt-0', 'lg:mt-0', 'lg:mt-10'] as const;

export function HousesOrbit({
  houses,
  activeHouseId,
  stats,
  players,
  modelOverrides,
  onSelectHouse,
  onOpenHousePage,
  onViewSpotlight,
}: HousesOrbitProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const arcPathRef = useRef<SVGPathElement | null>(null);
  const cardsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const detailRef = useRef<HTMLDivElement | null>(null);

  const detailHouse =
    houses.find((house) => house.id === activeHouseId) ?? houses[0];

  const detailCounts = stats.byHouse[detailHouse.id];
  const detailCaptains = players.filter(
    (player) => player.isCaptain && player.house === detailHouse.id
  );
  const detailViceCaptains = players.filter(
    (player) => Boolean(player.isViceCaptain) && player.house === detailHouse.id
  );
  const captainText =
    detailCaptains.length > 0
      ? detailCaptains.map((player) => player.name).join(', ')
      : 'Pending reveal';
  const vcText =
    detailViceCaptains.length > 0
      ? detailViceCaptains.map((player) => player.name).join(', ')
      : 'To be selected';

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || prefersReducedMotion()) return;

    const gsap = ensureGsap();
    const ctx = gsap.context(() => {
      const arc = arcPathRef.current;
      if (arc && typeof arc.getTotalLength === 'function') {
        const len = arc.getTotalLength();
        gsap.fromTo(
          arc,
          { strokeDasharray: len, strokeDashoffset: len },
          {
            strokeDashoffset: 0,
            duration: 1.5,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: section,
              start: 'top 72%',
              once: true,
            },
          }
        );
      }

      const cards = cardsRef.current.filter(Boolean);
      if (cards.length > 0) {
        gsap.fromTo(
          cards,
          { opacity: 0, y: 46, scale: 0.94, filter: 'blur(8px)' },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            filter: 'blur(0px)',
            duration: 1.05,
            stagger: 0.12,
            ease: 'expo.out',
            scrollTrigger: {
              trigger: section,
              start: 'top 70%',
              once: true,
            },
          }
        );
      }

      if (detailRef.current) {
        gsap.fromTo(
          detailRef.current,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.9,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: detailRef.current,
              start: 'top 86%',
              once: true,
            },
          }
        );
      }
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="houses"
      className="kcl-grid-bg relative w-full overflow-x-clip border-t border-[rgba(245,243,238,0.08)] bg-[#080A0F] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="kcl-heading text-[#F5F3EE]">
            <TypewriterText text="The Four Houses" onScroll delay={0.05} duration={0.85} />
          </h2>
          <p className="kcl-body mt-3 text-[#A8A49B]">
            Click any house to enter its animated sanctum and meet the leader guiding its warriors.
          </p>
        </div>

        <div className="relative mt-14 sm:mt-16">
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 180"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 top-10 hidden h-40 w-full lg:block"
          >
            <defs>
              <linearGradient id="kcl-orbit-arc" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(201,164,92,0)" />
                <stop offset="18%" stopColor="rgba(201,164,92,0.42)" />
                <stop offset="50%" stopColor="rgba(245,243,238,0.34)" />
                <stop offset="82%" stopColor="rgba(201,164,92,0.42)" />
                <stop offset="100%" stopColor="rgba(201,164,92,0)" />
              </linearGradient>
            </defs>
            <path
              ref={arcPathRef}
              d="M 20 148 Q 600 -24 1180 148"
              fill="none"
              stroke="url(#kcl-orbit-arc)"
              strokeWidth="1.2"
            />
            <path
              d="M 80 162 Q 600 4 1120 162"
              fill="none"
              stroke="rgba(245,243,238,0.08)"
              strokeWidth="1"
              strokeDasharray="3 7"
            />
          </svg>

          <div className="relative z-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-8 lg:grid-cols-4 lg:gap-x-6">
            {houses.map((house, index) => {
              const isSpotlight = activeHouseId === house.id;
              const isShownInDetail = detailHouse.id === house.id;
              const counts = stats.byHouse[house.id];
              const cap = players.find((p) => p.isCaptain && p.house === house.id);
              const leaderShort = cap
                ? cap.name.includes('Sanila')
                  ? 'Sanila'
                  : cap.name.split(' ')[0]
                : null;

              return (
                <button
                  key={house.id}
                  ref={(el) => {
                    cardsRef.current[index] = el;
                  }}
                  type="button"
                  onMouseEnter={() => onSelectHouse(house.id)}
                  onFocus={() => onSelectHouse(house.id)}
                  onClick={() => onOpenHousePage(house.id)}
                  aria-label={`Enter House ${house.name} led by ${leaderShort ?? 'captain'}`}
                  className={`kcl-transition-transform group flex cursor-pointer flex-col items-center text-center focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C] ${ARC_OFFSETS[index] ?? ''}`}
                >
                  <div className="relative h-48 w-full max-w-[230px] sm:h-56 lg:h-64">
                    <div
                      aria-hidden="true"
                      className="kcl-transition-glow pointer-events-none absolute inset-4 rounded-full"
                      style={{
                        background: `radial-gradient(circle, ${house.auraRgba} 0%, rgba(8,10,15,0) 70%)`,
                        opacity: isSpotlight || isShownInDetail ? 0.78 : 0.24,
                      }}
                    />
                    <div
                      className={`kcl-transition-transform relative h-full w-full ${
                        isSpotlight
                          ? '-translate-y-2 scale-[1.05]'
                          : 'group-hover:-translate-y-1.5 group-hover:scale-[1.03]'
                      }`}
                    >
                      <BustStage
                        house={house}
                        modelUrlOverride={modelOverrides[house.id]}
                        variant="thumbnail"
                        interactive={false}
                        ariaLabel={`${house.name} marble bust`}
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-col items-center">
                    <span
                      className={`kcl-transition-colors font-display text-[1.45rem] font-normal leading-tight tracking-[0.03em] sm:text-[1.6rem] ${
                        isShownInDetail
                          ? 'text-[#F5F3EE]'
                          : 'text-[#F5F3EE]/82 group-hover:text-[#F5F3EE]'
                      }`}
                    >
                      {house.name}
                    </span>
                    <span className="kcl-sm mt-0.5 text-[#A8A49B]">
                      {house.latinMeaning}
                    </span>
                    <span className="kcl-sm mt-1 text-[#C9A45C]">
                      {leaderShort ? `Led by ${leaderShort}` : `${counts.players} players`}
                    </span>
                    <span className="kcl-sm kcl-transition-colors mt-1.5 inline-flex items-center gap-1 text-[#A8A49B]/80 group-hover:text-[#F5F3EE]">
                      Enter house
                      <ArrowRight
                        size={12}
                        strokeWidth={1.7}
                        className="kcl-transition-transform group-hover:translate-x-0.5"
                      />
                    </span>
                    <span
                      aria-hidden="true"
                      className="kcl-transition-colors mt-2.5 h-[1.5px] w-12"
                      style={{
                        backgroundColor: isSpotlight
                          ? house.accentHex
                          : isShownInDetail
                            ? '#C9A45C'
                            : 'rgba(245,243,238,0.14)',
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div
          ref={detailRef}
          className="mt-14 border-y border-[rgba(245,243,238,0.1)] py-8 sm:mt-16 sm:py-10"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-7">
            <div className="lg:col-span-4">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h3 className="font-display text-[1.95rem] font-normal leading-tight tracking-[0.02em] text-[#F5F3EE]">
                  {detailHouse.name}
                </h3>
                <span className="kcl-sm text-[#C9A45C]">
                  {detailHouse.latinMeaning}
                </span>
              </div>
              <p className="kcl-sm mt-1.5 text-[#A8A49B]">
                Deity inspiration: {detailHouse.deityInspiration}
              </p>
              <p className="kcl-body mt-4 text-[#A8A49B]">
                {detailHouse.description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-[rgba(245,243,238,0.08)] pt-6 sm:grid-cols-[minmax(140px,1.25fr)_minmax(140px,1.25fr)_auto_auto] lg:col-span-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
              <div>
                <p className="kcl-sm text-[#A8A49B]">Captain</p>
                <p
                  className={`kcl-body mt-1 ${
                    detailCaptains.length > 0
                      ? 'text-[#C9A45C]'
                      : 'whitespace-nowrap text-[#F5F3EE]/78'
                  }`}
                >
                  {captainText}
                </p>
              </div>
              <div>
                <p className="kcl-sm whitespace-nowrap text-[#A8A49B]">Vice captain</p>
                <p
                  className={`kcl-body mt-1 ${
                    detailViceCaptains.length > 0
                      ? 'text-[#F5F3EE]'
                      : 'whitespace-nowrap text-[#F5F3EE]/78'
                  }`}
                >
                  {vcText}
                </p>
              </div>
              <div>
                <p className="kcl-sm text-[#A8A49B]">Players</p>
                <p className="kcl-body tabular-nums mt-1 text-[#F5F3EE]">
                  {detailCounts.players}
                </p>
              </div>
              <div>
                <p className="kcl-sm whitespace-nowrap text-[#A8A49B]">GM / Prospect</p>
                <p className="kcl-body tabular-nums mt-1 whitespace-nowrap text-[#F5F3EE]">
                  {detailCounts.gm} / {detailCounts.prospect}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-start gap-2.5 lg:col-span-2 lg:items-end">
              <button
                type="button"
                onClick={() => onOpenHousePage(detailHouse.id)}
                className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#C9A45C]/75 bg-[#C9A45C]/12 px-4 py-2 font-medium text-[#F5F3EE] hover:border-[#C9A45C] hover:bg-[#C9A45C]/22 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
              >
                Enter {detailHouse.name}
                <ArrowRight size={13} strokeWidth={1.7} className="shrink-0" />
              </button>

              {activeHouseId === detailHouse.id ? (
                <button
                  type="button"
                  onClick={onViewSpotlight}
                  className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-[#A8A49B] underline decoration-[rgba(245,243,238,0.2)] underline-offset-4 hover:text-[#F5F3EE] hover:decoration-[#C9A45C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
                >
                  <ArrowUp size={13} strokeWidth={1.6} className="shrink-0" />
                  Hero pedestal
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HousesOrbit;
