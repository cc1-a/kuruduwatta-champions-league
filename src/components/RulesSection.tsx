import { useEffect, useRef } from 'react';
import type { ConductRule } from '../types/kcl';
import type { ScoringTrack } from '../data/leagueContent';
import { ensureGsap, prefersReducedMotion } from '../utils/gsapSetup';
import { TypewriterText } from './TypewriterText';

export interface RulesSectionProps {
  scoringTracks: ScoringTrack[];
  conductRules: ConductRule[];
  totalPlayers: number;
  captainCount: number;
}

export function RulesSection({
  scoringTracks,
  conductRules,
  totalPlayers,
  captainCount,
}: RulesSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || prefersReducedMotion()) return;
    const gsap = ensureGsap();
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.kcl-rule-reveal',
        { opacity: 0, y: 24, filter: 'blur(4px)' },
        {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.85,
          stagger: 0.09,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: section,
            start: 'top 74%',
            once: true,
          },
        }
      );
    }, section);
    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="rules"
      className="kcl-grid-bg relative w-full overflow-x-clip border-t border-[rgba(245,243,238,0.08)] bg-[#0C0F16] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <h2 className="kcl-heading text-[#F5F3EE]">
              <TypewriterText text="Rules & Governance" onScroll delay={0.05} duration={0.95} />
            </h2>
            <p className="kcl-body mt-5 text-[#A8A49B]">
              The Kuruduwatta Champions League brings together Rotaract Club of Cinnamon Gardens in a four-house inter-club championship across December 2026. Every athlete competes inside one house, balancing General Members and Prospects for fair fixtures.
            </p>
            <p className="kcl-body mt-4 text-[#A8A49B]">
              Main weekend competition opens with E-Sports on Friday, December 18, continues with Indoor Cricket, Futsal, and Tap Rugby on Saturday, December 19, and moves to Badminton and Table Tennis on Sunday, December 20. Week 4 concludes the season with Athletics Day and the Night After-Party.
            </p>

            <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-[rgba(245,243,238,0.1)] pt-6">
              <div>
                <dt className="kcl-sm text-[#A8A49B]">Club roster</dt>
                <dd className="kcl-body tabular-nums mt-1 text-[#F5F3EE]">
                  {totalPlayers} participants
                </dd>
              </div>
              <div>
                <dt className="kcl-sm text-[#A8A49B]">Houses</dt>
                <dd className="kcl-body tabular-nums mt-1 text-[#F5F3EE]">
                  4 equal squads
                </dd>
              </div>
              <div>
                <dt className="kcl-sm text-[#A8A49B]">Official captains</dt>
                <dd className="kcl-body tabular-nums mt-1 text-[#C9A45C]">
                  {captainCount} confirmed
                </dd>
              </div>
              <div>
                <dt className="kcl-sm text-[#A8A49B]">Season window</dt>
                <dd className="kcl-body mt-1 text-[#F5F3EE]">
                  December 2026
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-7">
            <div>
              <h3 className="font-display text-[1.5rem] font-normal tracking-[0.02em] text-[#F5F3EE]">
                Scoring Tracks
              </h3>

              <div className="mt-5 divide-y divide-[rgba(245,243,238,0.1)] border-y border-[rgba(245,243,238,0.1)]">
                {scoringTracks.map((track) => (
                  <div
                    key={track.id}
                    className="kcl-rule-reveal grid grid-cols-1 gap-4 py-6 sm:grid-cols-12 sm:gap-6"
                  >
                    <div className="sm:col-span-5">
                      <p className="kcl-body font-medium text-[#F5F3EE]">
                        {track.title}
                      </p>
                      <p className="kcl-sm mt-1 text-[#A8A49B]">
                        {track.subtitle}
                      </p>
                      <p className="kcl-sm mt-2 text-[#A8A49B]/82">
                        {track.note}
                      </p>
                    </div>

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:col-span-7 sm:content-start">
                      {track.entries.map((entry) => (
                        <div
                          key={entry.label}
                          className="flex flex-col border-l border-[rgba(245,243,238,0.08)] pl-3"
                        >
                          <dt className="kcl-sm text-[#A8A49B]">
                            {entry.label}
                          </dt>
                          <dd className="kcl-body tabular-nums text-[#F5F3EE]">
                            {entry.points}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-12">
              <h3 className="font-display text-[1.5rem] font-normal tracking-[0.02em] text-[#F5F3EE]">
                Conduct & Point Deductions
              </h3>
              <p className="kcl-sm mt-2 text-[#A8A49B]">
                Only the four appointed house captains hold authority to address officials. Disputes from non-captains are subject to deduction under the tiers below.
              </p>

              <div className="mt-5 divide-y divide-[rgba(245,243,238,0.1)] border-y border-[rgba(245,243,238,0.1)]">
                {conductRules.map((rule) => {
                  const isMandatory = rule.deduction.toLowerCase() === 'mandatory';
                  return (
                    <div
                      key={rule.tier}
                      className="kcl-rule-reveal grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:items-baseline sm:gap-4"
                    >
                      <div className="sm:col-span-4">
                        <p className="kcl-body font-medium text-[#F5F3EE]">
                          {rule.tier}
                        </p>
                      </div>
                      <div className="sm:col-span-2">
                        <p
                          className={`kcl-body tabular-nums font-medium ${
                            isMandatory ? 'text-[#C9A45C]' : 'text-[#D0727A]'
                          }`}
                        >
                          {rule.deduction}
                        </p>
                      </div>
                      <div className="sm:col-span-6">
                        <p className="kcl-sm text-[#A8A49B]">
                          {rule.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default RulesSection;
