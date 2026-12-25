import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Download,
  Search,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BalanceStats, HouseId, HouseMeta, Player } from '../types/kcl';

export interface RosterSectionProps {
  players: Player[];
  houses: HouseMeta[];
  stats: BalanceStats;
  onAssignHouse: (playerId: string, house: HouseId | null) => void;
  onToggleRollCall: (playerId: string) => void;
  onRemovePlayer: (playerId: string) => void;
  onQuickDraft: () => void;
  onOpenImport: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
}

type RosterFilter =
  | 'all'
  | 'unassigned'
  | 'captains'
  | 'review'
  | HouseId;

export function RosterSection({
  players,
  houses,
  stats,
  onAssignHouse,
  onToggleRollCall,
  onRemovePlayer,
  onQuickDraft,
  onOpenImport,
  onExportCsv,
  onExportJson,
}: RosterSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<RosterFilter>('all');
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);

  const reviewCount = useMemo(
    () => players.filter((player) => Boolean(player.reviewNote)).length,
    [players]
  );

  const filteredPlayers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return players.filter((player) => {
      if (filter === 'unassigned' && player.house !== null) return false;
      if (filter === 'captains' && !player.isCaptain) return false;
      if (filter === 'review' && !player.reviewNote) return false;
      if (
        filter !== 'all' &&
        filter !== 'unassigned' &&
        filter !== 'captains' &&
        filter !== 'review' &&
        player.house !== filter
      ) {
        return false;
      }

      if (!query) return true;
      const haystack = `${player.id} ${player.name} ${player.status} ${player.reviewNote ?? ''}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [players, filter, searchQuery]);

  const filterTabs: Array<{ id: RosterFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: stats.totalPlayers },
    { id: 'unassigned', label: 'Unassigned', count: stats.unassignedPlayers },
    { id: 'captains', label: 'Captains', count: stats.captainCount },
    { id: 'review', label: 'Needs review', count: reviewCount },
    ...houses.map((house) => ({
      id: house.id as RosterFilter,
      label: house.name,
      count: stats.byHouse[house.id].players,
    })),
  ];

  const handleDeleteClick = (playerId: string) => {
    if (armedDeleteId === playerId) {
      onRemovePlayer(playerId);
      setArmedDeleteId(null);
    } else {
      setArmedDeleteId(playerId);
    }
  };

  const unassignedSlots = useMemo(
    () =>
      players.reduce(
        (sum, player) => (player.house === null ? sum + player.slots : sum),
        0
      ),
    [players]
  );

  const unassignedGm = useMemo(
    () =>
      players.filter((player) => player.house === null && player.status === 'GM')
        .length,
    [players]
  );

  const unassignedProspect = stats.unassignedPlayers - unassignedGm;

  return (
    <section
      id="roster"
      className="relative w-full overflow-x-clip border-t border-[rgba(245,243,238,0.08)] bg-[#080A0F] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <h2 className="kcl-heading text-[#F5F3EE]">Roster Directory</h2>
            <p className="kcl-body mt-2.5 text-[#A8A49B]">
              Track every registered member, verify roll call confirmations, and balance house squads before opening night.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onQuickDraft}
              className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#C9A45C]/70 bg-[#C9A45C]/14 px-5 py-2 font-medium text-[#F5F3EE] hover:border-[#C9A45C] hover:bg-[#C9A45C]/24 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
            >
              <Shuffle size={14} strokeWidth={1.6} />
              Random even-ish draft
            </button>

            <button
              type="button"
              onClick={onOpenImport}
              className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-2 rounded-full border border-[rgba(245,243,238,0.2)] px-4 py-2 text-[#F5F3EE] hover:border-[#C9A45C] hover:text-[#C9A45C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
            >
              <Upload size={14} strokeWidth={1.6} />
              Import players
            </button>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-2 border-y border-[rgba(245,243,238,0.1)] sm:grid-cols-3 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => setFilter('unassigned')}
            className={`kcl-transition-colors cursor-pointer border-b border-r border-[rgba(245,243,238,0.08)] px-4 py-5 text-left lg:border-b-0 ${
              filter === 'unassigned'
                ? 'bg-[#10131B]'
                : 'hover:bg-[#10131B]/60'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="kcl-sm text-[#A8A49B]">Unassigned</span>
              <span
                className={`kcl-body tabular-nums ${
                  filter === 'unassigned' ? 'text-[#C9A45C]' : 'text-[#F5F3EE]'
                }`}
              >
                {stats.unassignedPlayers}
              </span>
            </div>
            <p className="kcl-sm tabular-nums mt-1.5 text-[#A8A49B]/80">
              {unassignedSlots} slots
            </p>
            <p className="kcl-sm tabular-nums text-[#A8A49B]/70">
              {unassignedGm} GM, {unassignedProspect} Prospect
            </p>
          </button>

          {houses.map((house, idx) => {
            const counts = stats.byHouse[house.id];
            const isActive = filter === house.id;
            const responsiveBorders = [
              'border-b border-r-0 sm:border-r lg:border-b-0 lg:border-r',
              'border-b border-r sm:border-r-0 lg:border-b-0 lg:border-r',
              'border-b border-r-0 sm:border-b-0 sm:border-r lg:border-r',
              'col-span-2 border-b-0 border-r-0 sm:col-span-1',
            ][idx];

            return (
              <button
                key={house.id}
                type="button"
                onClick={() => setFilter(house.id)}
                className={`kcl-transition-colors cursor-pointer border-[rgba(245,243,238,0.08)] px-4 py-5 text-left ${responsiveBorders} ${
                  isActive ? 'bg-[#10131B]' : 'hover:bg-[#10131B]/60'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className="kcl-sm font-medium"
                    style={{ color: isActive ? '#C9A45C' : '#F5F3EE' }}
                  >
                    {house.name}
                  </span>
                  <span className="kcl-body tabular-nums text-[#F5F3EE]">
                    {counts.players}
                  </span>
                </div>
                <p className="kcl-sm tabular-nums mt-1.5 text-[#A8A49B]/80">
                  {counts.slots} slots
                </p>
                <p className="kcl-sm tabular-nums text-[#A8A49B]/70">
                  {counts.gm} GM, {counts.prospect} Prospect
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full max-w-sm">
            <Search
              size={15}
              strokeWidth={1.6}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A8A49B]"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search name, ID, or note"
              aria-label="Search roster"
              className="kcl-sm kcl-transition-colors w-full rounded-full border border-[rgba(245,243,238,0.16)] bg-[#10131B] py-2 pl-10 pr-4 text-[#F5F3EE] placeholder:text-[#A8A49B]/70 focus:border-[#C9A45C] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="kcl-sm tabular-nums text-[#A8A49B]">
              Showing {filteredPlayers.length} of {stats.totalPlayers}
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={onExportCsv}
                className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 text-[#A8A49B] hover:text-[#C9A45C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
              >
                <Download size={13} strokeWidth={1.6} />
                Export CSV
              </button>
              <button
                type="button"
                onClick={onExportJson}
                className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 text-[#A8A49B] hover:text-[#C9A45C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
              >
                <Download size={13} strokeWidth={1.6} />
                Export JSON
              </button>
            </div>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Filter roster"
          className="mt-6 flex w-full items-center gap-5 overflow-x-auto border-b border-[rgba(245,243,238,0.1)] pb-px"
        >
          {filterTabs.map((tab) => {
            const isSelected = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setFilter(tab.id)}
                className={`kcl-sm kcl-transition-colors shrink-0 cursor-pointer border-b-2 pb-3 whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C] ${
                  isSelected
                    ? 'border-[#C9A45C] font-medium text-[#F5F3EE]'
                    : 'border-transparent text-[#A8A49B] hover:text-[#F5F3EE]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="tabular-nums ml-1.5 text-[#A8A49B]/75">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <p className="kcl-sm mt-4 flex items-center justify-end gap-1.5 text-[#A8A49B]/85 md:hidden">
          Swipe table
          <ArrowRight size={13} strokeWidth={1.6} aria-hidden="true" />
        </p>

        <div className="relative mt-2 w-full">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#080A0F] to-transparent md:hidden"
          />
          <div className="w-full overflow-x-auto pr-4 md:pr-0">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[rgba(245,243,238,0.12)]">
                <th className="kcl-sm py-3.5 pr-4 font-medium text-[#A8A49B]">
                  Player ID
                </th>
                <th className="kcl-sm py-3.5 pr-4 font-medium text-[#A8A49B]">
                  Name
                </th>
                <th className="kcl-sm py-3.5 pr-4 font-medium text-[#A8A49B]">
                  Status
                </th>
                <th className="kcl-sm py-3.5 pr-4 font-medium text-[#A8A49B]">
                  Slots
                </th>
                <th className="kcl-sm py-3.5 pr-4 font-medium text-[#A8A49B]">
                  House
                </th>
                <th className="kcl-sm py-3.5 pr-4 font-medium text-[#A8A49B]">
                  Roll call
                </th>
                <th className="kcl-sm py-3.5 pr-4 font-medium text-[#A8A49B]">
                  Role
                </th>
                <th className="kcl-sm py-3.5 text-right font-medium text-[#A8A49B]">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(245,243,238,0.07)]">
              {filteredPlayers.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="kcl-body py-12 text-center text-[#A8A49B]"
                  >
                    No players match the current filter.
                  </td>
                </tr>
              ) : (
                filteredPlayers.map((player) => {
                  const isArmed = armedDeleteId === player.id;
                  return (
                    <tr
                      key={player.id}
                      className="kcl-transition-colors hover:bg-[#10131B]/70"
                    >
                      <td className="kcl-sm tabular-nums py-3.5 pr-4 align-top text-[#A8A49B]">
                        {player.id}
                      </td>
                      <td className="py-3.5 pr-4 align-top">
                        <p className="kcl-body text-[#F5F3EE]">{player.name}</p>
                        {player.reviewNote ? (
                          <p className="kcl-sm mt-0.5 text-[#C9A45C]/88">
                            {player.reviewNote}
                          </p>
                        ) : null}
                      </td>
                      <td className="kcl-sm py-3.5 pr-4 align-top text-[#A8A49B]">
                        {player.status}
                      </td>
                      <td className="kcl-sm tabular-nums py-3.5 pr-4 align-top text-[#F5F3EE]">
                        {player.slots}
                      </td>
                      <td className="py-2.5 pr-4 align-top">
                        <select
                          aria-label={`Assign house for ${player.name}`}
                          value={player.house ?? ''}
                          onChange={(event) => {
                            const val = event.target.value;
                            onAssignHouse(
                              player.id,
                              val ? (val as HouseId) : null
                            );
                          }}
                          className="kcl-sm kcl-transition-colors cursor-pointer rounded-md border border-[rgba(245,243,238,0.16)] bg-[#10131B] px-2.5 py-1.5 text-[#F5F3EE] hover:border-[rgba(245,243,238,0.3)] focus:border-[#C9A45C] focus:outline-none"
                        >
                          <option value="">Unassigned</option>
                          {houses.map((house) => (
                            <option key={house.id} value={house.id}>
                              {house.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-4 align-top">
                        <button
                          type="button"
                          onClick={() => onToggleRollCall(player.id)}
                          aria-pressed={player.rollCallConfirmed}
                          className={`kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C] ${
                            player.rollCallConfirmed
                              ? 'text-[#F5F3EE] hover:text-[#C9A45C]'
                              : 'text-[#A8A49B]/80 hover:text-[#F5F3EE]'
                          }`}
                        >
                          {player.rollCallConfirmed ? (
                            <>
                              <Check
                                size={13}
                                strokeWidth={1.9}
                                className="text-[#C9A45C]"
                              />
                              Confirmed
                            </>
                          ) : (
                            'Pending'
                          )}
                        </button>
                      </td>
                      <td className="kcl-sm py-3.5 pr-4 align-top">
                        {player.isCaptain ? (
                          <span className="font-medium text-[#C9A45C]">
                            Captain
                          </span>
                        ) : (
                          <span className="text-[#A8A49B]/70">Member</span>
                        )}
                      </td>
                      <td className="py-3 text-right align-top">
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(player.id)}
                          onBlur={() => {
                            if (isArmed) setArmedDeleteId(null);
                          }}
                          aria-label={
                            isArmed
                              ? `Confirm removal of ${player.name}`
                              : `Remove ${player.name}`
                          }
                          className={`kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C] ${
                            isArmed
                              ? 'bg-[#5A121C] text-[#F5F3EE]'
                              : 'text-[#A8A49B] hover:text-[#D0727A]'
                          }`}
                        >
                          <Trash2 size={14} strokeWidth={1.6} />
                          {isArmed ? 'Confirm' : null}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
        </div>
      </div>
    </section>
  );
}

export default RosterSection;
