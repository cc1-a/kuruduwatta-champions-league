import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { HouseMeta, Player } from '../types/kcl';
import { TypewriterText } from './TypewriterText';

export interface PlayerLookupSectionProps {
  players: Player[];
  houses: HouseMeta[];
  onOpenHousePage?: (houseId: HouseMeta['id']) => void;
}

export function PlayerLookupSection({
  players,
  houses,
  onOpenHousePage,
}: PlayerLookupSectionProps) {
  const [query, setQuery] = useState('');

  const houseById = useMemo(() => {
    const map = new Map<string, HouseMeta>();
    for (const house of houses) {
      map.set(house.id, house);
    }
    return map;
  }, [houses]);

  const trimmed = query.trim().toLowerCase();
  const isSearching = trimmed.length >= 2;

  const matches = useMemo(() => {
    if (!isSearching) return [];
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    return players
      .filter((player) => {
        const hay = `${player.id} ${player.name}`.toLowerCase();
        return tokens.every((token) => hay.includes(token));
      })
      .slice(0, 12);
  }, [isSearching, players, trimmed]);

  return (
    <section
      id="find-house"
      className="kcl-grid-bg relative w-full overflow-x-clip border-t border-[rgba(245,243,238,0.08)] bg-[#080A0F] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-8">
        <div className="text-center">
          <h2 className="kcl-heading text-[#F5F3EE]">
            <TypewriterText text="Find Your House" onScroll delay={0.05} duration={0.8} />
          </h2>
          <p className="kcl-body mt-3 text-[#A8A49B]">
            Search by your name to view your house assignment and role.
          </p>
        </div>

        <div className="relative mt-10">
          <Search
            size={18}
            strokeWidth={1.6}
            aria-hidden="true"
            className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[#A8A49B]"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Type your name (e.g. Sanila, Pranesh, Dhanushi)"
            aria-label="Search your name to find your house"
            className="kcl-body kcl-transition-colors w-full rounded-full border border-[rgba(245,243,238,0.18)] bg-[#10131B] py-3.5 pr-12 pl-13 text-[#F5F3EE] placeholder:text-[#A8A49B]/65 focus:border-[#C9A45C] focus:outline-none focus:ring-1 focus:ring-[#C9A45C]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="kcl-transition-colors absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1.5 text-[#A8A49B] hover:text-[#F5F3EE] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
            >
              <X size={16} strokeWidth={1.7} />
            </button>
          ) : null}
        </div>

        <div className="mt-8 border-t border-[rgba(245,243,238,0.1)]">
          {!isSearching ? (
            <p className="kcl-sm py-8 text-center text-[#A8A49B]">
              {trimmed.length === 1
                ? 'Type at least 2 characters to search.'
                : 'Enter at least 2 characters of your name to look up your house.'}
            </p>
          ) : matches.length === 0 ? (
            <p className="kcl-sm py-8 text-center text-[#A8A49B]">
              No matching player found for &ldquo;{query.trim()}&rdquo;. Check your spelling or contact the organizing committee.
            </p>
          ) : (
            <ul className="divide-y divide-[rgba(245,243,238,0.08)]" aria-label="Search results">
              {matches.map((player) => {
                const house = player.house ? houseById.get(player.house) ?? null : null;
                const roleLabel = player.isCaptain
                  ? 'Captain'
                  : player.isViceCaptain
                    ? 'Vice captain'
                    : 'Member';

                return (
                  <li
                    key={player.id}
                    className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                  >
                    <div className="min-w-0">
                      <p className="kcl-body font-medium text-[#F5F3EE]">{player.name}</p>
                      <p className="kcl-sm tabular-nums mt-0.5 text-[#A8A49B]">
                        {player.id}, {player.status}
                        {player.rollCallConfirmed ? ', Roll call confirmed' : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-baseline gap-x-5 gap-y-1 sm:text-right">
                      <div>
                        <p className="kcl-sm text-[#A8A49B]">Role</p>
                        <p
                          className={`kcl-body font-medium ${
                            player.isCaptain
                              ? 'text-[#C9A45C]'
                              : player.isViceCaptain
                                ? 'text-[#F5F3EE]'
                                : 'text-[#A8A49B]'
                          }`}
                        >
                          {roleLabel}
                        </p>
                      </div>
                      <div className="min-w-[110px]">
                        <p className="kcl-sm text-[#A8A49B]">House</p>
                        {house && onOpenHousePage ? (
                          <button
                            type="button"
                            onClick={() => onOpenHousePage(house.id)}
                            className="kcl-body kcl-transition-colors cursor-pointer font-display text-[1.35rem] font-normal leading-tight tracking-[0.02em] underline decoration-transparent underline-offset-4 hover:decoration-current"
                            style={{ color: house.accentHex }}
                          >
                            {house.name}
                          </button>
                        ) : (
                          <p
                            className="kcl-body font-display text-[1.35rem] font-normal leading-tight tracking-[0.02em]"
                            style={{ color: house ? house.accentHex : '#A8A49B' }}
                          >
                            {house ? house.name : 'Pending reveal'}
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export default PlayerLookupSection;
