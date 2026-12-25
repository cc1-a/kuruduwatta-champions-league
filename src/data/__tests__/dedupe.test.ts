import { describe, expect, it } from 'vitest';
import { computeBalanceStats, mulberry32, pickEvenRandomHouse, runEvenRandomDraft } from '../balance';
import { parseImportText } from '../dedupe';
import { CONDUCT_RULES, HOUSES, HOUSE_ORDER, SCORING_TRACKS, SPORT_EVENTS } from '../leagueContent';
import { createLocalStorageRepository } from '../repository';
import { SEED_PLAYERS, cloneSeedPlayers } from '../seedPlayers';

describe('KCL seed roster invariants', () => {
  it('contains exactly 100 unique evenly drafted players from P001 to P100', () => {
    expect(SEED_PLAYERS).toHaveLength(100);

    const ids = new Set(SEED_PLAYERS.map((p) => p.id));
    expect(ids.size).toBe(100);
    expect(SEED_PLAYERS[0].id).toBe('P001');
    expect(SEED_PLAYERS[99].id).toBe('P100');

    for (const player of SEED_PLAYERS) {
      expect(player.house).not.toBeNull();
      const keys = Object.keys(player).map((k) => k.toLowerCase());
      expect(keys).not.toContain('internal');
      expect(keys).not.toContain('external');
      expect(keys).not.toContain('affiliation');
    }

    const stats = computeBalanceStats(SEED_PLAYERS);
    expect(stats.unassignedPlayers).toBe(0);
    expect(HOUSE_ORDER.map((h) => stats.byHouse[h].players)).toEqual([25, 25, 25, 25]);
    expect(HOUSE_ORDER.map((h) => stats.byHouse[h].slots)).toEqual([43, 43, 43, 44]);
    expect(HOUSE_ORDER.map((h) => stats.byHouse[h].gm)).toEqual([15, 15, 15, 15]);
    expect(HOUSE_ORDER.map((h) => stats.byHouse[h].prospect)).toEqual([10, 10, 10, 10]);
  });

  it('locks the 4 confirmed captains and 3 confirmed vice captains (Invictus VC open)', () => {
    const byId = new Map(SEED_PLAYERS.map((p) => [p.id, p]));
    expect(byId.get('P095')).toMatchObject({ house: 'invictus', isCaptain: true, isViceCaptain: false });
    expect(byId.get('P096')).toMatchObject({ house: 'virtus', isCaptain: true, isViceCaptain: false });
    expect(byId.get('P061')).toMatchObject({ house: 'virtus', isCaptain: false, isViceCaptain: true });
    expect(byId.get('P088')).toMatchObject({ house: 'gloria', isCaptain: true, isViceCaptain: false });
    expect(byId.get('P065')).toMatchObject({ house: 'gloria', isCaptain: false, isViceCaptain: true });
    expect(byId.get('P039')).toMatchObject({ house: 'fortuna', isCaptain: true, isViceCaptain: false });
    expect(byId.get('P077')).toMatchObject({ house: 'fortuna', isCaptain: false, isViceCaptain: true });
    // Ishini (P083) is NOT a vice captain (Invictus VC still to be selected)
    expect(byId.get('P083')?.isViceCaptain).toBe(false);
    expect(byId.get('P083')?.isCaptain).toBe(false);

    const captains = SEED_PLAYERS.filter((p) => p.isCaptain);
    expect(captains.map((p) => p.id).sort()).toEqual(['P039', 'P088', 'P095', 'P096']);
    expect(captains.every((p) => p.rollCallConfirmed)).toBe(true);

    const viceCaptains = SEED_PLAYERS.filter((p) => p.isViceCaptain);
    expect(viceCaptains.map((p) => p.id).sort()).toEqual(['P061', 'P065', 'P077']);

    const contentOnly = JSON.stringify({ HOUSES, SPORT_EVENTS, SCORING_TRACKS, CONDUCT_RULES });
    expect(contentOnly).not.toMatch(/\binternal\s*\/\s*external\b/i);
    expect(contentOnly).not.toMatch(/\b(ishini|tahera|thaherah|hazik|haziq|sehath|afrah)\b/i);
  });

  it('tags exact 18 TSV roll-call matches plus 6 new players (24 total confirmed)', () => {
    const confirmedIds = SEED_PLAYERS.filter((p) => p.rollCallConfirmed).map((p) => p.id).sort();
    expect(confirmedIds).toEqual([
      'P009',
      'P012',
      'P014',
      'P019',
      'P023',
      'P025',
      'P027',
      'P039',
      'P048',
      'P050',
      'P053',
      'P056',
      'P060',
      'P063',
      'P066',
      'P074',
      'P088',
      'P092',
      'P095',
      'P096',
      'P097',
      'P098',
      'P099',
      'P100',
    ]);
  });

  it('keeps P001, P002, P043 distinct and P059, P099 distinct with proper review notes', () => {
    const p001 = SEED_PLAYERS.find((p) => p.id === 'P001')!;
    const p002 = SEED_PLAYERS.find((p) => p.id === 'P002')!;
    const p043 = SEED_PLAYERS.find((p) => p.id === 'P043')!;
    const p059 = SEED_PLAYERS.find((p) => p.id === 'P059')!;
    const p099 = SEED_PLAYERS.find((p) => p.id === 'P099')!;

    expect(p001.reviewNote).toBe("Verify whether Roll Call #16 'Abdul' refers to P001 or P002.");
    expect(p002.reviewNote).toBe("Verify whether Roll Call #16 'Abdul' refers to P001 or P002.");
    expect(p043.name).toBe('Mohamed Thariq Nilar');
    expect(p059.name).toBe('Sehath Sanvidu Perera');
    expect(p099.name).toBe('Seth');
    expect(p099.reviewNote).toContain('P059');
  });
});

describe('KCL league content', () => {
  it('defines 4 houses, 7 events without Beach Futsal, scoring tracks, conduct rules, and zero em-dashes', () => {
    expect(HOUSES).toHaveLength(4);
    expect(HOUSES.map((h) => h.id)).toEqual(HOUSE_ORDER);
    expect(HOUSES.map((h) => h.accentHex)).toEqual(['#9B2230', '#B88A44', '#C8CCD4', '#2E6F5E']);
    for (const house of HOUSES) {
      expect(house.modelPath).toBe(`/models/${house.id}.glb`);
      expect(house.bustPrompt.length).toBeGreaterThan(40);
    }

    expect(SPORT_EVENTS).toHaveLength(7);
    expect(SPORT_EVENTS.some((e) => /beach\s*futsal/i.test(e.name))).toBe(false);
    expect(CONDUCT_RULES.map((r) => r.deduction)).toEqual(['Mandatory', '-3 pts', '-10 pts', '-20 pts']);
    expect(SCORING_TRACKS).toHaveLength(3);

    const allCopy = JSON.stringify({ HOUSES, SPORT_EVENTS, SCORING_TRACKS, CONDUCT_RULES });
    expect(allCopy).not.toContain('\u2014');
  });
});

describe('parseImportText exact token matching & formats', () => {
  it('matches Aveesh to P074 and never to Thaveesha (P092)', () => {
    const [result] = parseImportText('Aveesh', SEED_PLAYERS);
    expect(result.kind).toBe('duplicate');
    expect(result.matchedPlayerId).toBe('P074');

    const [thaveesha] = parseImportText('Thaveesha', SEED_PLAYERS);
    expect(thaveesha.kind).toBe('duplicate');
    expect(thaveesha.matchedPlayerId).toBe('P092');
  });

  it('keeps Seth distinct from Sehath Sanvidu Perera (P059)', () => {
    const [withSeed] = parseImportText('Seth', SEED_PLAYERS);
    expect(withSeed.kind).toBe('duplicate');
    expect(withSeed.matchedPlayerId).toBe('P099');

    const withoutP099 = SEED_PLAYERS.filter((p) => p.id !== 'P099');
    const [asNew] = parseImportText('Seth', withoutP099);
    expect(asNew.kind).toBe('new');
    expect(asNew.matchedPlayerId).toBeUndefined();
  });

  it('marks Abdul as ambiguous with candidateIds P001 and P002 (excluding P043)', () => {
    const [result] = parseImportText('16. Abdul', SEED_PLAYERS);
    expect(result.kind).toBe('ambiguous');
    expect(result.candidateIds).toEqual(['P001', 'P002']);
    expect(result.rollCallConfirmed).toBe(true);
  });

  it('keeps Dhanuji distinct from Dhanushi (P012)', () => {
    const [withSeed] = parseImportText('Dhanuji', SEED_PLAYERS);
    expect(withSeed.kind).toBe('duplicate');
    expect(withSeed.matchedPlayerId).toBe('P011');

    const withoutP011 = SEED_PLAYERS.filter((p) => p.id !== 'P011');
    const [asNew] = parseImportText('Dhanuji', withoutP011);
    expect(asNew.kind).toBe('new');

    const [dhanushi] = parseImportText('Dhanushi', SEED_PLAYERS);
    expect(dhanushi.kind).toBe('duplicate');
    expect(dhanushi.matchedPlayerId).toBe('P012');
  });

  it('ignores Internal/External columns in pasted TSV/CSV rows', () => {
    const tsv = [
      'ID\tName\tInternal/External\tStatus\tSlots',
      'P101\tNimal Perera\tExternal\tGM\t3',
      'P074\tWickrama Arachchige Don Aveesh U Wickramaaarachchi\tInternal\tProspect\t2',
      'Kamal Silva, Internal, Prospect, 2',
    ].join('\n');

    const results = parseImportText(tsv, SEED_PLAYERS);
    expect(results).toHaveLength(3);

    expect(results[0]).toMatchObject({
      name: 'Nimal Perera',
      status: 'GM',
      slots: 3,
      kind: 'new',
    });
    expect(results[1]).toMatchObject({
      kind: 'duplicate',
      matchedPlayerId: 'P074',
      status: 'Prospect',
      slots: 2,
    });
    expect(results[2]).toMatchObject({
      name: 'Kamal Silva',
      status: 'Prospect',
      slots: 2,
      kind: 'new',
    });
  });

  it('parses numbered WhatsApp roll calls, strips captain/VC tags, and flags intra-batch duplicates', () => {
    const whatsapp = [
      'KCL Roll Call',
      '1. Dhanushi',
      '2. Pranesh (cap) ✅',
      '3. Kavindu Silva (VC) ✅',
      '4. Kavindu Silva',
      '5. Ruwan Dias (2 slots) - GM ✅',
    ].join('\n');

    const results = parseImportText(whatsapp, SEED_PLAYERS);
    expect(results).toHaveLength(5);

    expect(results[0]).toMatchObject({
      name: 'Dhanushi',
      kind: 'duplicate',
      matchedPlayerId: 'P012',
      rollCallConfirmed: true,
    });
    expect(results[1]).toMatchObject({
      name: 'Pranesh',
      kind: 'duplicate',
      matchedPlayerId: 'P095',
      isCaptain: true,
      rollCallConfirmed: true,
    });
    expect(results[2]).toMatchObject({
      name: 'Kavindu Silva',
      kind: 'new',
      isCaptain: false,
      rollCallConfirmed: true,
    });
    expect(results[3]).toMatchObject({
      name: 'Kavindu Silva',
      kind: 'duplicate',
    });
    expect(results[3].reason).toMatch(/batch/i);
    expect(results[4]).toMatchObject({
      name: 'Ruwan Dias',
      status: 'GM',
      slots: 2,
      kind: 'new',
      rollCallConfirmed: true,
    });
  });
});

describe('balanced random draft & live auto-assignment', () => {
  it('places 25 players and 1 captain in each house with slot spread <= 2 and GM spread <= 2 across 30 seeds', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const drafted = runEvenRandomDraft(SEED_PLAYERS, {
        keepExistingAssignments: false,
        assignCaptainsFirst: true,
        seed,
      });
      const stats = computeBalanceStats(drafted);

      expect(stats.unassignedPlayers).toBe(0);
      expect(stats.assignedPlayers).toBe(100);

      const playerCounts = HOUSE_ORDER.map((h) => stats.byHouse[h].players);
      const captainCounts = HOUSE_ORDER.map((h) => stats.byHouse[h].captains);
      const slotCounts = HOUSE_ORDER.map((h) => stats.byHouse[h].slots);
      const gmCounts = HOUSE_ORDER.map((h) => stats.byHouse[h].gm);

      expect(playerCounts).toEqual([25, 25, 25, 25]);
      expect(captainCounts).toEqual([1, 1, 1, 1]);
      expect(Math.max(...slotCounts) - Math.min(...slotCounts)).toBeLessThanOrEqual(2);
      expect(Math.max(...gmCounts) - Math.min(...gmCounts)).toBeLessThanOrEqual(2);
    }

    const runA = runEvenRandomDraft(SEED_PLAYERS, {
      keepExistingAssignments: false,
      assignCaptainsFirst: true,
      seed: 42,
    });
    const runB = runEvenRandomDraft(SEED_PLAYERS, {
      keepExistingAssignments: false,
      assignCaptainsFirst: true,
      seed: 42,
    });
    const runC = runEvenRandomDraft(SEED_PLAYERS, {
      keepExistingAssignments: false,
      assignCaptainsFirst: true,
      seed: 99,
    });

    expect(runA.map((p) => p.house)).toEqual(runB.map((p) => p.house));
    expect(runA.map((p) => p.house)).not.toEqual(runC.map((p) => p.house));
  });

  it('keeps existing assignments when keepExistingAssignments is true', () => {
    const base = cloneSeedPlayers().map((p) => ({
      ...p,
      house: null as typeof p.house,
    }));
    base[0].house = 'invictus';
    base[1].house = 'fortuna';

    const drafted = runEvenRandomDraft(base, {
      keepExistingAssignments: true,
      assignCaptainsFirst: true,
      seed: 7,
    });

    expect(drafted.find((p) => p.id === 'P001')?.house).toBe('invictus');
    expect(drafted.find((p) => p.id === 'P002')?.house).toBe('fortuna');
    const stats = computeBalanceStats(drafted);
    expect(stats.unassignedPlayers).toBe(0);
    expect(HOUSE_ORDER.map((h) => stats.byHouse[h].players)).toEqual([25, 25, 25, 25]);
  });

  it('keeps houses balanced across 20 random incoming player imports', () => {
    const roster = runEvenRandomDraft(SEED_PLAYERS, {
      keepExistingAssignments: false,
      assignCaptainsFirst: true,
      seed: 123,
    });
    const rng = mulberry32(456);

    for (let i = 1; i <= 20; i++) {
      const incoming = {
        status: (rng() < 0.5 ? 'GM' : 'Prospect') as 'GM' | 'Prospect',
        slots: 1 + Math.floor(rng() * 3),
        isCaptain: false,
      };
      const assignedHouse = pickEvenRandomHouse(roster, incoming, rng);
      roster.push({
        id: `P${100 + i}`,
        name: `Incoming Player ${i}`,
        status: incoming.status,
        slots: incoming.slots,
        house: assignedHouse,
        isCaptain: false,
        rollCallConfirmed: true,
      });
    }

    const stats = computeBalanceStats(roster);
    expect(stats.totalPlayers).toBe(120);
    const counts = HOUSE_ORDER.map((h) => stats.byHouse[h].players);
    const slots = HOUSE_ORDER.map((h) => stats.byHouse[h].slots);
    const gms = HOUSE_ORDER.map((h) => stats.byHouse[h].gm);

    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    expect(Math.max(...slots) - Math.min(...slots)).toBeLessThanOrEqual(3);
    expect(Math.max(...gms) - Math.min(...gms)).toBeLessThanOrEqual(2);
  });
});

describe('RosterRepository localStorage implementation', () => {
  it('supports CRUD, auto-assignment, unassignAll, resetToSeed, and clean exports', () => {
    const store = new Map<string, string>();
    const repo = createLocalStorageRepository('kcl_test_roster', {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => {
        store.set(key, value);
      },
    });

    const initial = repo.loadPlayers();
    expect(initial).toHaveLength(100);
    expect(repo.nextPlayerId()).toBe('P101');

    const withAdded = repo.addPlayer(
      { name: 'New Member One', status: 'GM', slots: 2, rollCallConfirmed: true },
      { autoAssignHouse: true, rng: mulberry32(1) }
    );
    expect(withAdded).toHaveLength(101);
    expect(withAdded[100].id).toBe('P101');
    expect(withAdded[100].house).not.toBeNull();

    const batchText = Array.from({ length: 12 }, (_, idx) => {
      const status = idx % 2 === 0 ? 'GM' : 'Prospect';
      const slots = 1 + (idx % 3);
      return `Batch Player ${idx + 1}\t${status}\t${slots}`;
    }).join('\n');
    const candidates = parseImportText(batchText, withAdded);
    repo.runDraft({ keepExistingAssignments: false, assignCaptainsFirst: true, seed: 21 });
    const afterBatch = repo.bulkImportPlayers(candidates, { autoAssignHouse: true, rng: mulberry32(77) });
    const batchStats = computeBalanceStats(afterBatch);
    expect(batchStats.totalPlayers).toBe(113);
    const bCounts = HOUSE_ORDER.map((h) => batchStats.byHouse[h].players);
    const bSlots = HOUSE_ORDER.map((h) => batchStats.byHouse[h].slots);
    const bGms = HOUSE_ORDER.map((h) => batchStats.byHouse[h].gm);
    expect(Math.max(...bCounts) - Math.min(...bCounts)).toBeLessThanOrEqual(1);
    expect(Math.max(...bSlots) - Math.min(...bSlots)).toBeLessThanOrEqual(2);
    expect(Math.max(...bGms) - Math.min(...bGms)).toBeLessThanOrEqual(2);

    const csv = repo.exportCsv();
    expect(csv.split('\n')[0]).toBe('id,name,status,slots,house,isCaptain,isViceCaptain,rollCallConfirmed,reviewNote,createdAt');
    expect(csv).not.toMatch(/internal|external|affiliation/i);

    // Confirm vice captain role is mutually exclusive with captain
    repo.setViceCaptain('P003', true);
    const p3 = repo.loadPlayers().find((p) => p.id === 'P003');
    expect(p3?.isViceCaptain).toBe(true);
    expect(p3?.isCaptain).toBe(false);
    repo.setCaptain('P003', true);
    const p3Cap = repo.loadPlayers().find((p) => p.id === 'P003');
    expect(p3Cap?.isCaptain).toBe(true);
    expect(p3Cap?.isViceCaptain).toBe(false);

    const json = repo.exportJson();
    expect(json).not.toMatch(/"(internal|external|affiliation)"/i);

    const unassigned = repo.unassignAll();
    expect(unassigned.every((p) => p.house === null)).toBe(true);

    const drafted = repo.runDraft({ keepExistingAssignments: false, assignCaptainsFirst: true, seed: 11 });
    expect(drafted.every((p) => p.house !== null)).toBe(true);

    const reset = repo.resetToSeed();
    expect(reset).toHaveLength(100);
    expect(reset.every((p) => p.house !== null)).toBe(true);
    expect(reset.find((p) => p.id === 'P095')?.house).toBe('invictus');
    expect(reset.find((p) => p.id === 'P061')?.house).toBe('virtus');
    expect(reset.find((p) => p.id === 'P065')?.house).toBe('gloria');
    expect(reset.find((p) => p.id === 'P077')?.house).toBe('fortuna');
  });
});
