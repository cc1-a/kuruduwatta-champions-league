import type { BalanceStats, DraftOptions, HouseId, Player } from '../types/kcl';
import { HOUSE_ORDER } from './leagueContent';

export type RngFn = () => number;

export function mulberry32(seed: number): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: RngFn): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createEmptyHouseCounts(): BalanceStats['byHouse'] {
  return {
    invictus: { players: 0, slots: 0, gm: 0, prospect: 0, captains: 0, viceCaptains: 0 },
    virtus: { players: 0, slots: 0, gm: 0, prospect: 0, captains: 0, viceCaptains: 0 },
    gloria: { players: 0, slots: 0, gm: 0, prospect: 0, captains: 0, viceCaptains: 0 },
    fortuna: { players: 0, slots: 0, gm: 0, prospect: 0, captains: 0, viceCaptains: 0 },
  };
}

export function computeBalanceStats(players: Player[]): BalanceStats {
  const byHouse = createEmptyHouseCounts();
  let totalSlots = 0;
  let assignedPlayers = 0;
  let unassignedPlayers = 0;
  let gmCount = 0;
  let prospectCount = 0;
  let captainCount = 0;
  let viceCaptainCount = 0;

  for (const player of players) {
    totalSlots += player.slots;
    if (player.status === 'GM') {
      gmCount += 1;
    } else {
      prospectCount += 1;
    }
    if (player.isCaptain) {
      captainCount += 1;
    }
    if (player.isViceCaptain) {
      viceCaptainCount += 1;
    }

    if (player.house) {
      assignedPlayers += 1;
      const bucket = byHouse[player.house];
      bucket.players += 1;
      bucket.slots += player.slots;
      if (player.status === 'GM') {
        bucket.gm += 1;
      } else {
        bucket.prospect += 1;
      }
      if (player.isCaptain) {
        bucket.captains += 1;
      }
      if (player.isViceCaptain) {
        bucket.viceCaptains += 1;
      }
    } else {
      unassignedPlayers += 1;
    }
  }

  return {
    totalPlayers: players.length,
    totalSlots,
    assignedPlayers,
    unassignedPlayers,
    gmCount,
    prospectCount,
    captainCount,
    viceCaptainCount,
    byHouse,
  };
}

function computeSpread(values: number[]): number {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return max - min;
}

function projectedVariance(values: number[]): number {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return values.reduce((sum, v) => sum + (v - mean) * (v - mean), 0);
}

function chooseHouseFromCounts(
  byHouse: BalanceStats['byHouse'],
  incoming: Pick<Player, 'status' | 'slots' | 'isCaptain' | 'isViceCaptain'>,
  rng: RngFn
): HouseId {
  let candidateHouses = [...HOUSE_ORDER];

  // If the incoming player is a captain, prefer houses with the fewest captains first.
  if (incoming.isCaptain) {
    const minCaptains = Math.min(...candidateHouses.map((h) => byHouse[h].captains));
    candidateHouses = candidateHouses.filter((h) => byHouse[h].captains === minCaptains);
  } else if (incoming.isViceCaptain) {
    const minVcs = Math.min(...candidateHouses.map((h) => byHouse[h].viceCaptains));
    candidateHouses = candidateHouses.filter((h) => byHouse[h].viceCaptains === minVcs);
  }

  // Always keep headcount tightly even by preferring houses at the minimum player count.
  const minPlayers = Math.min(...candidateHouses.map((h) => byHouse[h].players));
  candidateHouses = candidateHouses.filter((h) => byHouse[h].players === minPlayers);

  if (candidateHouses.length === 1) {
    return candidateHouses[0];
  }

  let bestScore = Infinity;
  let tiedHouses: HouseId[] = [];

  for (const houseId of candidateHouses) {
    const slotValues = HOUSE_ORDER.map((h) => byHouse[h].slots + (h === houseId ? incoming.slots : 0));
    const gmValues = HOUSE_ORDER.map(
      (h) => byHouse[h].gm + (h === houseId && incoming.status === 'GM' ? 1 : 0)
    );
    const prospectValues = HOUSE_ORDER.map(
      (h) => byHouse[h].prospect + (h === houseId && incoming.status === 'Prospect' ? 1 : 0)
    );

    const slotSpread = computeSpread(slotValues);
    const gmSpread = computeSpread(gmValues);
    const prospectSpread = computeSpread(prospectValues);

    const score =
      projectedVariance(slotValues) * 1.4 +
      projectedVariance(gmValues) * 2.4 +
      projectedVariance(prospectValues) * 2.4 +
      Math.max(0, slotSpread - 2) * 25 +
      Math.max(0, gmSpread - 2) * 25 +
      Math.max(0, prospectSpread - 2) * 25;

    if (score < bestScore - 1e-9) {
      bestScore = score;
      tiedHouses = [houseId];
    } else if (Math.abs(score - bestScore) <= 1e-9) {
      tiedHouses.push(houseId);
    }
  }

  return tiedHouses[Math.floor(rng() * tiedHouses.length)];
}

export function pickEvenRandomHouse(
  players: Player[],
  incomingPlayer: Pick<Player, 'status' | 'slots' | 'isCaptain' | 'isViceCaptain'>,
  rng: RngFn = Math.random
): HouseId {
  const stats = computeBalanceStats(players);
  return chooseHouseFromCounts(stats.byHouse, incomingPlayer, rng);
}

function applyHouseCount(
  byHouse: BalanceStats['byHouse'],
  houseId: HouseId,
  player: Player,
  sign: 1 | -1
): void {
  const bucket = byHouse[houseId];
  bucket.players += sign;
  bucket.slots += sign * player.slots;
  if (player.status === 'GM') {
    bucket.gm += sign;
  } else {
    bucket.prospect += sign;
  }
  if (player.isCaptain) {
    bucket.captains += sign;
  }
  if (player.isViceCaptain) {
    bucket.viceCaptains += sign;
  }
}

function getDraftImbalancePenalty(byHouse: BalanceStats['byHouse']): number {
  const slots = HOUSE_ORDER.map((h) => byHouse[h].slots);
  const gms = HOUSE_ORDER.map((h) => byHouse[h].gm);
  const slotSpread = computeSpread(slots);
  const gmSpread = computeSpread(gms);
  return (
    Math.max(0, slotSpread - 2) * 100 +
    Math.max(0, gmSpread - 2) * 100 +
    projectedVariance(slots) * 1.2 +
    projectedVariance(gms) * 2.0
  );
}

function polishDraftBalance(
  drafted: Player[],
  draftableIndices: Set<number>,
  byHouse: BalanceStats['byHouse']
): void {
  const movable = drafted
    .map((player, index) => ({ player, index }))
    .filter(
      (item) =>
        draftableIndices.has(item.index) &&
        !item.player.isCaptain &&
        !item.player.isViceCaptain &&
        item.player.house !== null
    );

  for (let pass = 0; pass < 16; pass++) {
    const slotSpread = computeSpread(HOUSE_ORDER.map((h) => byHouse[h].slots));
    const gmSpread = computeSpread(HOUSE_ORDER.map((h) => byHouse[h].gm));
    if (slotSpread <= 1 && gmSpread <= 1) {
      break;
    }

    const currentPenalty = getDraftImbalancePenalty(byHouse);
    let bestSwap: { a: number; b: number; penalty: number } | null = null;

    for (let i = 0; i < movable.length; i++) {
      const first = drafted[movable[i].index];
      const h1 = first.house as HouseId;
      for (let j = i + 1; j < movable.length; j++) {
        const second = drafted[movable[j].index];
        const h2 = second.house as HouseId;
        if (h1 === h2) continue;
        if (first.slots === second.slots && first.status === second.status) continue;

        applyHouseCount(byHouse, h1, first, -1);
        applyHouseCount(byHouse, h2, second, -1);
        applyHouseCount(byHouse, h1, second, 1);
        applyHouseCount(byHouse, h2, first, 1);

        const nextPenalty = getDraftImbalancePenalty(byHouse);
        if (nextPenalty < currentPenalty - 1e-9 && (!bestSwap || nextPenalty < bestSwap.penalty - 1e-9)) {
          bestSwap = { a: movable[i].index, b: movable[j].index, penalty: nextPenalty };
        }

        // Revert trial swap.
        applyHouseCount(byHouse, h1, second, -1);
        applyHouseCount(byHouse, h2, first, -1);
        applyHouseCount(byHouse, h1, first, 1);
        applyHouseCount(byHouse, h2, second, 1);
      }
    }

    if (!bestSwap) {
      break;
    }

    const playerA = drafted[bestSwap.a];
    const playerB = drafted[bestSwap.b];
    const houseA = playerA.house as HouseId;
    const houseB = playerB.house as HouseId;

    applyHouseCount(byHouse, houseA, playerA, -1);
    applyHouseCount(byHouse, houseB, playerB, -1);
    playerA.house = houseB;
    playerB.house = houseA;
    applyHouseCount(byHouse, houseB, playerA, 1);
    applyHouseCount(byHouse, houseA, playerB, 1);
  }
}

export function runEvenRandomDraft(players: Player[], options: DraftOptions): Player[] {
  const rng = options.seed !== undefined ? mulberry32(options.seed) : Math.random;

  const result: Player[] = players.map((player) => ({
    ...player,
    house: options.keepExistingAssignments ? player.house : null,
  }));

  const byHouse = computeBalanceStats(result).byHouse;
  const unassignedIndices: number[] = [];

  for (let i = 0; i < result.length; i++) {
    if (result[i].house === null) {
      unassignedIndices.push(i);
    }
  }

  const draftableIndexSet = new Set(unassignedIndices);
  let remainingIndices = unassignedIndices;

  // Step 1: optionally shuffle and place captains and vice captains one per house first.
  if (options.assignCaptainsFirst) {
    const captainIndices = shuffle(
      remainingIndices.filter((index) => result[index].isCaptain),
      rng
    );
    const viceCaptainIndices = shuffle(
      remainingIndices.filter((index) => !result[index].isCaptain && Boolean(result[index].isViceCaptain)),
      rng
    );
    remainingIndices = remainingIndices.filter(
      (index) => !result[index].isCaptain && !result[index].isViceCaptain
    );

    for (const idx of captainIndices) {
      const player = result[idx];
      const chosenHouse = chooseHouseFromCounts(byHouse, player, rng);
      player.house = chosenHouse;
      applyHouseCount(byHouse, chosenHouse, player, 1);
    }
    for (const idx of viceCaptainIndices) {
      const player = result[idx];
      const chosenHouse = chooseHouseFromCounts(byHouse, player, rng);
      player.house = chosenHouse;
      applyHouseCount(byHouse, chosenHouse, player, 1);
    }
  }

  // Step 2: stratify remaining players by slot tier descending, shuffling GM and Prospect buckets independently.
  const tiers = new Map<number, { gm: number[]; prospect: number[] }>();
  for (const idx of remainingIndices) {
    const player = result[idx];
    const slotTier = Math.max(1, player.slots);
    let bucket = tiers.get(slotTier);
    if (!bucket) {
      bucket = { gm: [], prospect: [] };
      tiers.set(slotTier, bucket);
    }
    if (player.status === 'GM') {
      bucket.gm.push(idx);
    } else {
      bucket.prospect.push(idx);
    }
  }

  const sortedTiers = [...tiers.keys()].sort((a, b) => b - a);
  const draftOrder: number[] = [];

  for (const tier of sortedTiers) {
    const bucket = tiers.get(tier)!;
    const gmShuffled = shuffle(bucket.gm, rng);
    const prospectShuffled = shuffle(bucket.prospect, rng);
    if (rng() < 0.5) {
      draftOrder.push(...gmShuffled, ...prospectShuffled);
    } else {
      draftOrder.push(...prospectShuffled, ...gmShuffled);
    }
  }

  for (const idx of draftOrder) {
    const player = result[idx];
    const chosenHouse = chooseHouseFromCounts(byHouse, player, rng);
    player.house = chosenHouse;
    applyHouseCount(byHouse, chosenHouse, player, 1);
  }

  // Step 3: minimal swap polish only if slot or GM spread drifts above 1.
  polishDraftBalance(result, draftableIndexSet, byHouse);

  return result;
}
