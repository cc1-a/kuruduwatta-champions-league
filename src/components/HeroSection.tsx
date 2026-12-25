import { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import type { HouseMeta, Player } from '../types/kcl';
import { ensureGsap, prefersReducedMotion } from '../utils/gsapSetup';
import { BustStage } from './BustStage';
import { TypewriterText } from './TypewriterText';

export interface HeroSectionProps {
  activeHouse: HouseMeta | null;
  activeHouseCaptains: Player[];
  activeHouseViceCaptains?: Player[];
  modelUrlOverride: string | null;
  onClearSpotlight: () => void;
  onExploreHouses: () => void;
}

export function HeroSection({
  activeHouse,
  activeHouseCaptains,
  activeHouseViceCaptains = [],
  modelUrlOverride,
  onClearSpotlight,
  onExploreHouses,
}: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const wordmarkRef = useRef<HTMLHeadingElement | null>(null);
  const bustRef = useRef<HTMLDivElement | null>(null);
  const ctaRef = useRef<HTMLButtonElement | null>(null);

  const glowColor = activeHouse ? activeHouse.auraRgba : 'rgba(90, 18, 28, 0.56)';
  const captainLabel =
    activeHouseCaptains.length > 0
      ? `Captain: ${activeHouseCaptains.map((player) => player.name).join(', ')}`
      : 'Captain pending reveal';
  const vcLabel =
    activeHouseViceCaptains.length > 0
      ? `Vice captain: ${activeHouseViceCaptains.map((player) => player.name).join(', ')}`
      : null;

  useEffect(() => {
    const section = sectionRef.current;
    const wordmark = wordmarkRef.current;
    const bust = bustRef.current;
    const cta = ctaRef.current;
    if (!section || !wordmark || !bust || !cta || prefersReducedMotion()) return;

    const gsap = ensureGsap();
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo(
        wordmark,
        { opacity: 0, letterSpacing: '0.24em', scale: 1.06, filter: 'blur(10px)' },
        { opacity: 1, letterSpacing: '0.06em', scale: 1, filter: 'blur(0px)', duration: 1.35 }
      )
        .fromTo(
          bust,
          { opacity: 0, y: 42, scale: 0.94, filter: 'blur(8px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.25 },
          '-=1.05'
        )
        .fromTo(
          cta,
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.85 },
          '-=0.35'
        );

      // Gentle continuous ambient float so the frame always breathes
      gsap.to(bust, {
        y: -7,
        duration: 3.8,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        delay: 1.4,
      });

      // Continuous parallax scroll depth
      gsap.to(wordmark, {
        yPercent: -16,
        scale: 1.08,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.6,
        },
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="top"
      className="kcl-grid-bg relative flex min-h-[100dvh] w-full flex-col justify-between overflow-x-clip bg-[#080A0F] pt-16 pb-10 sm:pb-12"
    >
      <div
        aria-hidden="true"
        className="kcl-transition-glow pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 46% 52% at 50% 48%, ${glowColor} 0%, rgba(90, 18, 28, 0.14) 38%, rgba(8, 10, 15, 0) 72%)`,
        }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32"
        style={{
          background:
            'linear-gradient(to top, #080A0F 0%, rgba(8, 10, 15, 0) 100%)',
        }}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-4 sm:px-8">
        <div className="relative flex w-full flex-1 items-center justify-center py-2 sm:py-4">
          <h1
            ref={wordmarkRef}
            aria-label="Kuruduwatta Champions League"
            className="pointer-events-none absolute inset-x-0 top-1/2 z-0 -translate-y-1/2 select-none text-center font-display font-light leading-[0.8] tracking-[0.06em]"
            style={{
              fontSize: 'clamp(9rem, 29vw, 26rem)',
              color: 'rgba(220, 224, 232, 0.34)',
            }}
          >
            KCL
          </h1>

          <div
            ref={bustRef}
            className="relative z-10 h-[50dvh] min-h-[320px] max-h-[600px] w-full max-w-[660px] sm:h-[58dvh]"
          >
            <BustStage
              house={activeHouse}
              modelUrlOverride={modelUrlOverride}
              variant="hero"
              interactive
              ariaLabel={
                activeHouse
                  ? `Interactive 3D marble bust of House ${activeHouse.name}`
                  : 'Interactive 3D marble bust of the Kuruduwatta Champions League'
              }
            />
          </div>
        </div>

        <div className="relative z-20 mt-2 flex w-full max-w-xl flex-col items-center text-center">
          {activeHouse ? (
            <div className="mb-4 flex flex-col items-center gap-1.5">
              <div className="flex flex-wrap items-baseline justify-center gap-x-2.5 gap-y-1">
                <span className="font-display text-[1.75rem] font-normal leading-none tracking-[0.03em] text-[#F5F3EE]">
                  {activeHouse.name}
                </span>
                <span className="kcl-sm text-[#C9A45C]">
                  {activeHouse.latinMeaning}
                </span>
              </div>
              <p className="kcl-sm text-[#A8A49B]">
                {captainLabel}
                {vcLabel ? ` | ${vcLabel}` : ''}
              </p>
              <button
                type="button"
                onClick={onClearSpotlight}
                className="kcl-sm kcl-transition-colors mt-1 inline-flex cursor-pointer items-center gap-1.5 text-[#A8A49B] underline decoration-[rgba(245,243,238,0.22)] underline-offset-4 hover:text-[#F5F3EE] hover:decoration-[#C9A45C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
              >
                <RotateCcw size={13} strokeWidth={1.6} />
                Return to league bust
              </button>
            </div>
          ) : null}

          <p className="kcl-body min-h-[2.8em] max-w-md text-[#A8A49B]">
            <TypewriterText
              text="Four ancient houses, seven championship events, and one inaugural cup uniting Rotaract Club of Cinnamon Gardens."
              delay={0.45}
              duration={1.9}
            />
          </p>

          <button
            ref={ctaRef}
            type="button"
            onClick={onExploreHouses}
            className="kcl-sm kcl-transition-colors mt-6 cursor-pointer rounded-full border border-[#C9A45C]/70 bg-[#C9A45C]/12 px-7 py-2.5 font-medium text-[#F5F3EE] hover:border-[#C9A45C] hover:bg-[#C9A45C]/22 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
          >
            Explore houses
          </button>
        </div>
      </div>
    </section>
  );
}

export default HeroSection;
