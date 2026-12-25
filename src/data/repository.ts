import type { DraftOptions, HouseId, ImportCandidate, Player, PlayerStatus } from '../types/kcl';
import { pickEvenRandomHouse, runEvenRandomDraft, type RngFn } from './balance';
import { cloneSeedPlayers } from './seedPlayers';

export const STORAGE_KEY = 'kcl_roster_v2';

export interface AddPlayerInput {
  name: string;
  status: PlayerStatus;
  slots: number;
  house?: HouseId | null;
  isCaptain?: boolean;
  isViceCaptain?: boolean;
  rollCallConfirmed?: boolean;
  reviewNote?: string;
}

export interface AssignmentOptions {
  autoAssignHouse?: boolean;
  rng?: RngFn;
}

export interface BulkImportOptions extends AssignmentOptions {
  updateMatchedRollCall?: boolean;
}

export interface RosterRepository {
  loadPlayers(): Player[];
  savePlayers(players: Player[]): void;
  addPlayer(input: AddPlayerInput, options?: AssignmentOptions): Player[];
  bulkImportPlayers(candidates: ImportCandidate[], options?: BulkImportOptions): Player[];
  assignHouse(playerId: string, house: HouseId | null): Player[];
  setCaptain(playerId: string, isCaptain: boolean): Player[];
  setViceCaptain(playerId: string, isViceCaptain: boolean): Player[];
  toggleRollCall(playerId: string, confirmed?: boolean): Player[];
  updatePlayer(playerId: string, patch: Partial<Omit<Player, 'id'>>): Player[];
  removePlayer(playerId: string): Player[];
  runDraft(options: DraftOptions): Player[];
  unassignAll(): Player[];
  resetToSeed(): Player[];
  exportJson(players?: Player[]): string;
  exportCsv(players?: Player[]): string;
  nextPlayerId(players?: Player[]): string;
}

const VALID_HOUSES = new Set<HouseId>(['invictus', 'virtus', 'gloria', 'fortuna']);

function sanitizePlayer(raw: unknown): Player | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.id !== 'string' || typeof candidate.name !== 'string') {
    return null;
  }

  const status: PlayerStatus = candidate.status === 'GM' ? 'GM' : 'Prospect';
  const rawSlots = typeof candidate.slots === 'number' ? Math.round(candidate.slots) : 1;
  const slots = Math.max(1, Math.min(10, Number.isFinite(rawSlots) ? rawSlots : 1));
  const rawHouse = candidate.house;
  const house: HouseId | null =
    typeof rawHouse === 'string' && VALID_HOUSES.has(rawHouse as HouseId)
      ? (rawHouse as HouseId)
      : null;

  const isCaptain = Boolean(candidate.isCaptain);
  const isViceCaptain = !isCaptain && Boolean(candidate.isViceCaptain);

  const cleaned: Player = {
    id: candidate.id.trim(),
    name: candidate.name.trim(),
    status,
    slots,
    house,
    isCaptain,
    isViceCaptain,
    rollCallConfirmed: Boolean(candidate.rollCallConfirmed),
  };

  if (typeof candidate.reviewNote === 'string' && candidate.reviewNote.trim().length > 0) {
    cleaned.reviewNote = candidate.reviewNote;
  }
  if (typeof candidate.createdAt === 'string' && candidate.createdAt.trim().length > 0) {
    cleaned.createdAt = candidate.createdAt;
  }

  return cleaned;
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function computeNextPlayerId(players: Player[]): string {
  let maxNumber = 0;
  for (const player of players) {
    const match = player.id.match(/^P(\d+)$/i);
    if (match) {
      const value = Number.parseInt(match[1], 10);
      if (Number.isFinite(value) && value > maxNumber) {
        maxNumber = value;
      }
    }
  }
  const next = maxNumber + 1;
  return `P${String(next).padStart(3, '0')}`;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createLocalStorageRepository(
  storageKey: string = STORAGE_KEY,
  customStorage?: StorageLike
): RosterRepository {
  let memoryFallback: string | null = null;

  const readRaw = (): string | null => {
    const storage = customStorage ?? getBrowserStorage();
    if (storage) {
      try {
        return storage.getItem(storageKey);
      } catch {
        return memoryFallback;
      }
    }
    return memoryFallback;
  };

  const writeRaw = (value: string): void => {
    memoryFallback = value;
    const storage = customStorage ?? getBrowserStorage();
    if (storage) {
      try {
        storage.setItem(storageKey, value);
      } catch {
        // Quota or restricted storage errors stay isolated in memory fallback.
      }
    }
  };

  const loadPlayers = (): Player[] => {
    const raw = readRaw();
    if (!raw) {
      const seeded = cloneSeedPlayers();
      savePlayers(seeded);
      return seeded;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw new Error('Stored roster is not an array.');
      }
      const cleaned = parsed
        .map((item) => sanitizePlayer(item))
        .filter((item): item is Player => item !== null);
      if (cleaned.length === 0) {
        const seeded = cloneSeedPlayers();
        savePlayers(seeded);
        return seeded;
      }
      return cleaned;
    } catch {
      const seeded = cloneSeedPlayers();
      savePlayers(seeded);
      return seeded;
    }
  };

  const savePlayers = (players: Player[]): void => {
    const sanitized = players
      .map((item) => sanitizePlayer(item))
      .filter((item): item is Player => item !== null);
    writeRaw(JSON.stringify(sanitized));
  };

  const commit = (players: Player[]): Player[] => {
    savePlayers(players);
    return players.map((player) => ({ ...player }));
  };

  const nextPlayerId = (players?: Player[]): string => {
    return computeNextPlayerId(players ?? loadPlayers());
  };

  const addPlayer = (input: AddPlayerInput, options?: AssignmentOptions): Player[] => {
    const current = loadPlayers();
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      return current;
    }

    const status: PlayerStatus = input.status === 'GM' ? 'GM' : 'Prospect';
    const slots = Math.max(1, Math.min(10, Math.round(input.slots || 1)));
    const isCaptain = Boolean(input.isCaptain);
    const isViceCaptain = !isCaptain && Boolean(input.isViceCaptain);
    let house: HouseId | null = input.house ?? null;

    if (house === null && options?.autoAssignHouse) {
      house = pickEvenRandomHouse(current, { status, slots, isCaptain, isViceCaptain }, options.rng);
    }

    const newPlayer: Player = {
      id: computeNextPlayerId(current),
      name: trimmedName,
      status,
      slots,
      house,
      isCaptain,
      isViceCaptain,
      rollCallConfirmed: Boolean(input.rollCallConfirmed),
      createdAt: new Date().toISOString(),
    };

    if (input.reviewNote && input.reviewNote.trim()) {
      newPlayer.reviewNote = input.reviewNote.trim();
    }

    return commit([...current, newPlayer]);
  };

  const bulkImportPlayers = (candidates: ImportCandidate[], options?: BulkImportOptions): Player[] => {
    const current = loadPlayers().map((player) => ({ ...player }));
    const now = new Date().toISOString();

    const addedIndices: number[] = [];

    for (const candidate of candidates) {
      if (candidate.kind === 'new') {
        const trimmedName = candidate.name.trim();
        if (!trimmedName) continue;
        const status: PlayerStatus = candidate.status === 'GM' ? 'GM' : 'Prospect';
        const slots = Math.max(1, Math.min(10, Math.round(candidate.slots || 1)));
        const isCaptain = Boolean(candidate.isCaptain);

        addedIndices.push(current.length);
        current.push({
          id: computeNextPlayerId(current),
          name: trimmedName,
          status,
          slots,
          house: null,
          isCaptain,
          rollCallConfirmed: Boolean(candidate.rollCallConfirmed),
          createdAt: now,
        });
      } else if (
        options?.updateMatchedRollCall &&
        candidate.kind === 'duplicate' &&
        candidate.matchedPlayerId &&
        candidate.rollCallConfirmed
      ) {
        const existing = current.find((player) => player.id === candidate.matchedPlayerId);
        if (existing) {
          existing.rollCallConfirmed = true;
        }
      }
    }

    if (options?.autoAssignHouse && addedIndices.length > 0) {
      // Assign captains and higher-slot tiers first so a pasted batch balances tightly across houses.
      const sortedIndices = [...addedIndices].sort((a, b) => {
        const playerA = current[a];
        const playerB = current[b];
        if (playerA.isCaptain !== playerB.isCaptain) {
          return playerA.isCaptain ? -1 : 1;
        }
        return playerB.slots - playerA.slots;
      });
      for (const idx of sortedIndices) {
        const player = current[idx];
        player.house = pickEvenRandomHouse(
          current,
          { status: player.status, slots: player.slots, isCaptain: player.isCaptain },
          options.rng
        );
      }
    }

    return commit(current);
  };

  const assignHouse = (playerId: string, house: HouseId | null): Player[] => {
    const current = loadPlayers().map((player) =>
      player.id === playerId ? { ...player, house } : { ...player }
    );
    return commit(current);
  };

  const setCaptain = (playerId: string, isCaptain: boolean): Player[] => {
    const current = loadPlayers().map((player) =>
      player.id === playerId
        ? { ...player, isCaptain, isViceCaptain: isCaptain ? false : Boolean(player.isViceCaptain) }
        : { ...player }
    );
    return commit(current);
  };

  const setViceCaptain = (playerId: string, isViceCaptain: boolean): Player[] => {
    const current = loadPlayers().map((player) =>
      player.id === playerId
        ? { ...player, isViceCaptain, isCaptain: isViceCaptain ? false : player.isCaptain }
        : { ...player }
    );
    return commit(current);
  };

  const toggleRollCall = (playerId: string, confirmed?: boolean): Player[] => {
    const current = loadPlayers().map((player) =>
      player.id === playerId
        ? { ...player, rollCallConfirmed: confirmed !== undefined ? confirmed : !player.rollCallConfirmed }
        : { ...player }
    );
    return commit(current);
  };

  const updatePlayer = (playerId: string, patch: Partial<Omit<Player, 'id'>>): Player[] => {
    const current = loadPlayers().map((player) => {
      if (player.id !== playerId) return { ...player };
      const merged: Player = {
        ...player,
        ...patch,
        id: player.id,
      };
      const cleaned = sanitizePlayer(merged);
      return cleaned ?? player;
    });
    return commit(current);
  };

  const removePlayer = (playerId: string): Player[] => {
    const current = loadPlayers().filter((player) => player.id !== playerId);
    return commit(current);
  };

  const runDraft = (options: DraftOptions): Player[] => {
    const current = loadPlayers();
    const drafted = runEvenRandomDraft(current, options);
    return commit(drafted);
  };

  const unassignAll = (): Player[] => {
    const current = loadPlayers().map((player) => ({ ...player, house: null }));
    return commit(current);
  };

  const resetToSeed = (): Player[] => {
    return commit(cloneSeedPlayers());
  };

  const exportJson = (players?: Player[]): string => {
    const source = (players ?? loadPlayers())
      .map((item) => sanitizePlayer(item))
      .filter((item): item is Player => item !== null);
    return JSON.stringify(source, null, 2);
  };

  const exportCsv = (players?: Player[]): string => {
    const source = (players ?? loadPlayers())
      .map((item) => sanitizePlayer(item))
      .filter((item): item is Player => item !== null);
    const header = [
      'id',
      'name',
      'status',
      'slots',
      'house',
      'isCaptain',
      'isViceCaptain',
      'rollCallConfirmed',
      'reviewNote',
      'createdAt',
    ].join(',');
    const rows = source.map((player) =>
      [
        escapeCsvCell(player.id),
        escapeCsvCell(player.name),
        escapeCsvCell(player.status),
        escapeCsvCell(player.slots),
        escapeCsvCell(player.house ?? ''),
        escapeCsvCell(player.isCaptain),
        escapeCsvCell(Boolean(player.isViceCaptain)),
        escapeCsvCell(player.rollCallConfirmed),
        escapeCsvCell(player.reviewNote ?? ''),
        escapeCsvCell(player.createdAt ?? ''),
      ].join(',')
    );
    return [header, ...rows].join('\n');
  };

  return {
    loadPlayers,
    savePlayers,
    addPlayer,
    bulkImportPlayers,
    assignHouse,
    setCaptain,
    setViceCaptain,
    toggleRollCall,
    updatePlayer,
    removePlayer,
    runDraft,
    unassignAll,
    resetToSeed,
    exportJson,
    exportCsv,
    nextPlayerId,
  };
}

export const rosterRepository: RosterRepository = createLocalStorageRepository(STORAGE_KEY);
