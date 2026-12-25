import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import type {
  DraftOptions,
  HouseId,
  HouseMeta,
  ImportCandidate,
  Player,
} from './types/kcl';
import {
  CONDUCT_RULES,
  HOUSES,
  SCORING_TRACKS,
  SPORT_EVENTS,
} from './data/leagueContent';
import { computeBalanceStats } from './data/balance';
import {
  rosterRepository,
  type AddPlayerInput,
  type AssignmentOptions,
} from './data/repository';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { HousesOrbit } from './components/HousesOrbit';
import { GamesSection } from './components/GamesSection';
import { RulesSection } from './components/RulesSection';
import { PlayerLookupSection } from './components/PlayerLookupSection';
import { HouseDetailPage } from './components/HouseDetailPage';
import { AdminPage } from './components/AdminPage';
import { HouseMonogram } from './components/HouseMonogram';

const INITIAL_OVERRIDES: Record<HouseId, string | null> = {
  invictus: null,
  virtus: null,
  gloria: null,
  fortuna: null,
};

const INITIAL_FILE_NAMES: Record<HouseId, string | null> = {
  invictus: null,
  virtus: null,
  gloria: null,
  fortuna: null,
};

function getHouseRoute(): HouseId | null {
  if (typeof window === 'undefined') return null;
  const hashMatch = window.location.hash.match(/^#house\/(invictus|virtus|gloria|fortuna)$/i);
  if (hashMatch) return hashMatch[1].toLowerCase() as HouseId;
  const pathMatch = window.location.pathname.match(/\/house\/(invictus|virtus|gloria|fortuna)\/?$/i);
  if (pathMatch) return pathMatch[1].toLowerCase() as HouseId;
  return null;
}

function isAdminLocation(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.hash === '#admin' ||
    window.location.pathname === '/admin' ||
    window.location.pathname.endsWith('/admin')
  );
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function App() {
  const [players, setPlayers] = useState<Player[]>(() =>
    rosterRepository.loadPlayers()
  );
  const [isAdminView, setIsAdminView] = useState<boolean>(isAdminLocation);
  const [housePageId, setHousePageId] = useState<HouseId | null>(getHouseRoute);
  const [activeHouseId, setActiveHouseId] = useState<HouseId | null>(null);
  const [modelOverrides, setModelOverrides] =
    useState<Record<HouseId, string | null>>(INITIAL_OVERRIDES);
  const [modelFileNames, setModelFileNames] =
    useState<Record<HouseId, string | null>>(INITIAL_FILE_NAMES);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const overridesRef = useRef<Record<HouseId, string | null>>(INITIAL_OVERRIDES);

  useEffect(() => {
    overridesRef.current = modelOverrides;
  }, [modelOverrides]);

  useEffect(() => {
    const syncRoute = () => {
      setIsAdminView(isAdminLocation());
      setHousePageId(getHouseRoute());
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      const urls = Object.values(overridesRef.current);
      for (const url of urls) {
        if (url) URL.revokeObjectURL(url);
      }
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  const openHousePage = useCallback((houseId: HouseId) => {
    window.location.hash = `#house/${houseId}`;
    setIsAdminView(false);
    setHousePageId(houseId);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openAdmin = useCallback(() => {
    window.location.hash = '#admin';
    setHousePageId(null);
    setIsAdminView(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const backToSite = useCallback(() => {
    if (window.location.pathname === '/admin' || /\/house\//i.test(window.location.pathname)) {
      window.history.pushState(null, '', '/');
    } else if (window.location.hash === '#admin' || window.location.hash.startsWith('#house/')) {
      window.history.pushState(null, '', window.location.pathname || '/');
    }
    setIsAdminView(false);
    setHousePageId(null);
    setPlayers(rosterRepository.loadPlayers());
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const backToHouses = useCallback(() => {
    window.history.pushState(null, '', '/#houses');
    setIsAdminView(false);
    setHousePageId(null);
    setPlayers(rosterRepository.loadPlayers());
    window.setTimeout(() => {
      document.getElementById('houses')?.scrollIntoView({ behavior: 'auto' });
    }, 60);
  }, []);

  // Discrete keyboard shortcut: Shift+R opens Admin view when not typing
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.shiftKey || event.key.toLowerCase() !== 'r') return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      openAdmin();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openAdmin]);

  const stats = useMemo(() => computeBalanceStats(players), [players]);

  const activeHouse = useMemo(
    () =>
      activeHouseId
        ? HOUSES.find((house) => house.id === activeHouseId) ?? null
        : null,
    [activeHouseId]
  );

  const activeHouseCaptains = useMemo(
    () =>
      activeHouseId
        ? players.filter(
            (player) => player.isCaptain && player.house === activeHouseId
          )
        : [],
    [players, activeHouseId]
  );

  const activeHouseViceCaptains = useMemo(
    () =>
      activeHouseId
        ? players.filter(
            (player) => Boolean(player.isViceCaptain) && player.house === activeHouseId
          )
        : [],
    [players, activeHouseId]
  );

  const handleSelectHouse = useCallback((houseId: HouseId) => {
    setActiveHouseId(houseId);
  }, []);

  const handleViewSpotlight = useCallback(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: reduced ? 'auto' : 'smooth',
    });
  }, []);

  const handleExploreHouses = useCallback(() => {
    const section = document.getElementById('houses');
    if (!section) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    section.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  }, []);

  const handleCopyPrompt = useCallback(
    async (house: HouseMeta) => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(house.bustPrompt);
        } else {
          const temp = document.createElement('textarea');
          temp.value = house.bustPrompt;
          document.body.appendChild(temp);
          temp.select();
          document.execCommand('copy');
          document.body.removeChild(temp);
        }
        showToast(`Copied 3D bust prompt for ${house.name}.`);
      } catch {
        showToast(`Could not copy prompt for ${house.name}.`);
      }
    },
    [showToast]
  );

  const handleAssignHouse = useCallback(
    (playerId: string, house: HouseId | null) => {
      const updated = rosterRepository.assignHouse(playerId, house);
      setPlayers(updated);
      const houseName = house
        ? HOUSES.find((h) => h.id === house)?.name ?? house
        : 'Unassigned';
      showToast(`Updated ${playerId} to ${houseName}.`);
    },
    [showToast]
  );

  const handleSetRole = useCallback(
    (playerId: string, role: 'member' | 'captain' | 'vice_captain') => {
      let updated = rosterRepository.setCaptain(playerId, role === 'captain');
      updated = rosterRepository.setViceCaptain(playerId, role === 'vice_captain');
      setPlayers(updated);
      const label =
        role === 'captain'
          ? 'Captain'
          : role === 'vice_captain'
            ? 'Vice captain'
            : 'Member';
      showToast(`Set ${playerId} role to ${label}.`);
    },
    [showToast]
  );

  const handleUpdatePlayer = useCallback(
    (playerId: string, patch: Partial<Omit<Player, 'id'>>) => {
      const updated = rosterRepository.updatePlayer(playerId, patch);
      setPlayers(updated);
    },
    []
  );

  const handleToggleRollCall = useCallback((playerId: string) => {
    const updated = rosterRepository.toggleRollCall(playerId);
    setPlayers(updated);
  }, []);

  const handleRemovePlayer = useCallback(
    (playerId: string) => {
      const updated = rosterRepository.removePlayer(playerId);
      setPlayers(updated);
      showToast(`Removed ${playerId} from the roster.`);
    },
    [showToast]
  );

  const handleAddPlayer = useCallback(
    (input: AddPlayerInput, options: AssignmentOptions) => {
      const updated = rosterRepository.addPlayer(input, options);
      setPlayers(updated);
      showToast(`Added ${input.name.trim()} to the roster.`);
    },
    [showToast]
  );

  const handleBulkImport = useCallback(
    (
      candidates: ImportCandidate[],
      options: { autoAssignHouse: boolean; updateMatchedRollCall: boolean }
    ) => {
      const beforePlayers = players;
      const beforeIds = new Set(beforePlayers.map((p) => p.id));
      const updated = rosterRepository.bulkImportPlayers(candidates, options);
      setPlayers(updated);

      const addedCount = updated.filter((p) => !beforeIds.has(p.id)).length;
      const mergedCount = options.updateMatchedRollCall
        ? candidates.filter((c) => {
            if (c.kind !== 'duplicate' || !c.matchedPlayerId || !c.rollCallConfirmed) {
              return false;
            }
            const before = beforePlayers.find((p) => p.id === c.matchedPlayerId);
            return Boolean(before && !before.rollCallConfirmed);
          }).length
        : 0;

      showToast(
        `Imported ${addedCount} ${addedCount === 1 ? 'player' : 'players'} and confirmed ${mergedCount} roll ${mergedCount === 1 ? 'call' : 'calls'}.`
      );
      return { addedCount, mergedCount };
    },
    [players, showToast]
  );

  const handleRunDraft = useCallback(
    (options: DraftOptions) => {
      const updated = rosterRepository.runDraft(options);
      setPlayers(updated);
      showToast(
        options.keepExistingAssignments
          ? 'Drafted unassigned players evenly across houses.'
          : 'Re-drafted the full roster evenly across houses.'
      );
    },
    [showToast]
  );

  const handleUnassignAll = useCallback(() => {
    const updated = rosterRepository.unassignAll();
    setPlayers(updated);
    showToast('Cleared all house assignments.');
  }, [showToast]);

  const handleResetToSeed = useCallback(() => {
    const updated = rosterRepository.resetToSeed();
    setPlayers(updated);
    showToast('Reset roster to the 100 unassigned seed players.');
  }, [showToast]);

  const handleExportCsv = useCallback(() => {
    const csv = rosterRepository.exportCsv(players);
    triggerDownload(csv, 'kcl-roster.csv', 'text/csv;charset=utf-8');
    showToast('Exported roster CSV.');
  }, [players, showToast]);

  const handleExportJson = useCallback(() => {
    const json = rosterRepository.exportJson(players);
    triggerDownload(json, 'kcl-roster.json', 'application/json;charset=utf-8');
    showToast('Exported roster JSON.');
  }, [players, showToast]);

  const handleSetHouseModel = useCallback(
    (houseId: HouseId, file: File) => {
      const nextUrl = URL.createObjectURL(file);
      setModelOverrides((prev) => {
        const previous = prev[houseId];
        if (previous) URL.revokeObjectURL(previous);
        return { ...prev, [houseId]: nextUrl };
      });
      setModelFileNames((prev) => ({ ...prev, [houseId]: file.name }));
      const houseName = HOUSES.find((h) => h.id === houseId)?.name ?? houseId;
      showToast(`Loaded local 3D preview for ${houseName}.`);
    },
    [showToast]
  );

  const handleClearHouseModel = useCallback(
    (houseId: HouseId) => {
      setModelOverrides((prev) => {
        const previous = prev[houseId];
        if (previous) URL.revokeObjectURL(previous);
        return { ...prev, [houseId]: null };
      });
      setModelFileNames((prev) => ({ ...prev, [houseId]: null }));
      const houseName = HOUSES.find((h) => h.id === houseId)?.name ?? houseId;
      showToast(`Restored studio marble bust for ${houseName}.`);
    },
    [showToast]
  );

  if (isAdminView) {
    return (
      <>
        <AdminPage
          players={players}
          houses={HOUSES}
          stats={stats}
          modelOverrides={modelOverrides}
          modelFileNames={modelFileNames}
          onBackToSite={backToSite}
          onAssignHouse={handleAssignHouse}
          onSetRole={handleSetRole}
          onUpdatePlayer={handleUpdatePlayer}
          onToggleRollCall={handleToggleRollCall}
          onRemovePlayer={handleRemovePlayer}
          onAddPlayer={handleAddPlayer}
          onBulkImport={handleBulkImport}
          onRunDraft={handleRunDraft}
          onUnassignAll={handleUnassignAll}
          onResetToSeed={handleResetToSeed}
          onExportCsv={handleExportCsv}
          onExportJson={handleExportJson}
          onSetHouseModel={handleSetHouseModel}
          onClearHouseModel={handleClearHouseModel}
          onCopyPrompt={handleCopyPrompt}
        />
        {toastMessage ? (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-4 z-[60] max-w-sm rounded-full border border-[rgba(201,164,92,0.45)] bg-[#10131B]/95 px-5 py-2.5 backdrop-blur-md sm:left-6"
          >
            <p className="kcl-sm text-[#F5F3EE]">{toastMessage}</p>
          </div>
        ) : null}
      </>
    );
  }

  if (housePageId) {
    const houseMeta = HOUSES.find((item) => item.id === housePageId);
    if (houseMeta) {
      return (
        <HouseDetailPage
          house={houseMeta}
          allHouses={HOUSES}
          players={players}
          stats={stats}
          onSelectHousePage={openHousePage}
          onBackToSite={backToHouses}
        />
      );
    }
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#080A0F] text-[#F5F3EE]">
      <Navbar />

      <main>
        <HeroSection
          activeHouse={activeHouse}
          activeHouseCaptains={activeHouseCaptains}
          activeHouseViceCaptains={activeHouseViceCaptains}
          modelUrlOverride={activeHouse ? modelOverrides[activeHouse.id] : null}
          onClearSpotlight={() => setActiveHouseId(null)}
          onExploreHouses={handleExploreHouses}
        />

        <HousesOrbit
          houses={HOUSES}
          activeHouseId={activeHouseId}
          stats={stats}
          players={players}
          modelOverrides={modelOverrides}
          onSelectHouse={handleSelectHouse}
          onOpenHousePage={openHousePage}
          onViewSpotlight={handleViewSpotlight}
        />

        <GamesSection events={SPORT_EVENTS} />

        <RulesSection
          scoringTracks={SCORING_TRACKS}
          conductRules={CONDUCT_RULES}
          totalPlayers={stats.totalPlayers}
          captainCount={stats.captainCount}
        />

        <PlayerLookupSection
          players={players}
          houses={HOUSES}
          onOpenHousePage={openHousePage}
        />
      </main>

      <footer className="border-t border-[rgba(245,243,238,0.1)] bg-[#080A0F] py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-3.5">
            <HouseMonogram size={32} variant="muted" title="KCL crest" />
            <div>
              <p className="font-display text-[1.25rem] font-normal leading-tight tracking-[0.04em] text-[#F5F3EE]">
                Kuruduwatta Champions League
              </p>
              <p className="kcl-sm text-[#A8A49B]">
                Rotaract Club of Cinnamon Gardens, December 2026
              </p>
            </div>
          </div>

          <a
            href="#admin"
            onClick={(event) => {
              event.preventDefault();
              openAdmin();
            }}
            className="kcl-sm kcl-transition-colors inline-flex items-center gap-1.5 text-[#A8A49B]/75 hover:text-[#C9A45C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
          >
            <Lock size={13} strokeWidth={1.6} />
            Admin
          </a>
        </div>
      </footer>
    </div>
  );
}

export default App;
