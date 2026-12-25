import type { ImportCandidate, Player, PlayerStatus } from '../types/kcl';

const HEADER_PATTERNS = [
  /^id[\t,|]\s*name/i,
  /^full\s*name[\t,|]/i,
  /^name[\t,|]\s*(internal|external|affiliation|status|slots?)/i,
  /^(kcl|kuruduwatta)\b.*\b(roll\s*call|roster|list|players?|confirmed)\b/i,
  /^(roll\s*call|confirmed\s*(list|players)?|total\s*players?|updated|week\s*\d+)\s*:?\s*$/i,
  /^[-=_*~]{3,}$/,
];

const AFFILIATION_VALUES = new Set(['internal', 'external', 'int', 'ext']);

const CONFIRMED_MARKER_RE = /[✅✓☑✔]|\[\s*x\s*\]/i;
const CAPTAIN_TAG_RE = /(?:\(\s*(?:cap|captain|c)\s*\)|\[\s*(?:cap|captain|c)\s*\]|\s[-–—]\s*(?:cap|captain)\b|,\s*(?:cap|captain)\b|\s+(?:cap|captain)$)/gi;
const VICE_CAPTAIN_TAG_RE = /(?:\(\s*(?:vc|v\.c\.|vice[\s-]*captain|vice)\s*\)|\[\s*(?:vc|v\.c\.|vice[\s-]*captain|vice)\s*\]|\s[-–—]\s*(?:vc|vice[\s-]*captain)\b|,\s*(?:vc|vice[\s-]*captain)\b|\s+(?:vc|vice[\s-]*captain)$)/gi;
const SLOT_TAG_RE = /(?:\(\s*(\d+)\s*(?:slots?)?\s*\)|\[\s*(\d+)\s*(?:slots?)?\s*\]|\s[-–—]\s*(\d+)\s*slots?\b|\b(\d+)\s*slots?\b)/gi;
const STATUS_TAG_RE = /(?:\(\s*(gm|prospect)\s*\)|\[\s*(gm|prospect)\s*\]|\s[-–—]\s*(gm|prospect)\b|,\s*(gm|prospect)\b)/gi;
const LIST_PREFIX_RE = /^(?:(?:[•*·▸▪►]|[-–—]\s+)\s*|\d{1,3}\s*[.):\-–—]\s*)/;
const TRAILING_DECOR_RE = /[\s✅✓☑✔©®™*•]+$/g;
const LEADING_DECOR_RE = /^[\s✅✓☑✔*•]+/g;
const PLAYER_ID_RE = /^P\d{2,}$/i;

export function normalizeName(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.'’"`´,()\[\]{}/\\|_\-–—:;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeName(input: string): string[] {
  const normalized = normalizeName(input);
  return normalized ? normalized.split(' ') : [];
}

function parseStatusToken(token: string): PlayerStatus | null {
  const cleaned = token.trim().toLowerCase();
  if (cleaned === 'gm' || cleaned === 'general member' || cleaned === 'member') {
    return 'GM';
  }
  if (cleaned === 'prospect' || cleaned === 'new') {
    return 'Prospect';
  }
  return null;
}

function parseSlotsToken(token: string): number | null {
  const cleaned = token.trim();
  const match = cleaned.match(/^(\d{1,2})(?:\s*slots?)?$/i);
  if (!match) return null;
  const num = Number.parseInt(match[1], 10);
  if (!Number.isFinite(num) || num < 1 || num > 10) return null;
  return num;
}

interface ParsedRow {
  rawText: string;
  explicitId?: string;
  name: string;
  status: PlayerStatus;
  slots: number;
  isCaptain: boolean;
  rollCallConfirmed: boolean;
}

function isHeaderLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (HEADER_PATTERNS.some((re) => re.test(trimmed))) return true;
  if (/^total\s*[:=-]\s*\d+/i.test(trimmed)) return true;
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(trimmed)) return true;
  return false;
}

function stripInlineAnnotations(rawSegment: string): {
  name: string;
  status: PlayerStatus | null;
  slots: number | null;
  isCaptain: boolean;
  hasConfirmedMarker: boolean;
} {
  let working = rawSegment.trim();
  const hasConfirmedMarker = CONFIRMED_MARKER_RE.test(working);
  working = working.replace(/[✅✓☑✔]/g, ' ').replace(/\[\s*x\s*\]/gi, ' ');

  // Remove vice-captain annotations completely without granting captain status.
  working = working.replace(VICE_CAPTAIN_TAG_RE, ' ');

  let isCaptain = false;
  working = working.replace(CAPTAIN_TAG_RE, () => {
    isCaptain = true;
    return ' ';
  });

  let status: PlayerStatus | null = null;
  working = working.replace(STATUS_TAG_RE, (_match, g1?: string, g2?: string, g3?: string, g4?: string) => {
    const val = (g1 || g2 || g3 || g4 || '').toLowerCase();
    status = val === 'gm' ? 'GM' : 'Prospect';
    return ' ';
  });

  let slots: number | null = null;
  working = working.replace(
    SLOT_TAG_RE,
    (_match, g1?: string, g2?: string, g3?: string, g4?: string) => {
      const rawNum = g1 || g2 || g3 || g4 || '';
      const parsed = Number.parseInt(rawNum, 10);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 10) {
        slots = parsed;
      }
      return ' ';
    }
  );

  // Clean trailing status/slot separator artifacts left after stripping tags.
  working = working
    .replace(LEADING_DECOR_RE, '')
    .replace(TRAILING_DECOR_RE, '')
    .replace(/\s*[-–—,]\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  return { name: working, status, slots, isCaptain, hasConfirmedMarker };
}

function splitDelimitedLine(line: string): string[] | null {
  if (line.includes('\t')) {
    return line.split('\t').map((cell) => cell.trim());
  }
  if (line.includes('|')) {
    return line.split('|').map((cell) => cell.trim());
  }
  if (line.includes(',')) {
    const cells = line.split(',').map((cell) => cell.trim());
    // Treat as CSV only if it looks structured (header-like tokens, ID, affiliation, status, or numeric slot).
    const looksStructured =
      cells.length >= 2 &&
      cells.slice(1).some((cell) => {
        const lower = cell.toLowerCase();
        return (
          AFFILIATION_VALUES.has(lower) ||
          parseStatusToken(cell) !== null ||
          parseSlotsToken(cell) !== null
        );
      });
    const startsWithId = cells.length >= 2 && PLAYER_ID_RE.test(cells[0]);
    if (looksStructured || startsWithId) {
      return cells;
    }
  }
  return null;
}

function parseLine(rawLine: string): ParsedRow | null {
  const trimmed = rawLine.trim();
  if (!trimmed || isHeaderLine(trimmed)) {
    return null;
  }

  const cells = splitDelimitedLine(trimmed);
  if (cells && cells.length >= 2) {
    // Skip spreadsheet header rows such as "ID | Name | Internal/External | Status | Slots".
    const firstLower = cells[0].toLowerCase();
    const secondLower = (cells[1] ?? '').toLowerCase();
    if (
      (firstLower === 'id' || firstLower === 'player id' || firstLower === 'no' || firstLower === '#') &&
      (secondLower.includes('name') || secondLower.includes('player'))
    ) {
      return null;
    }
    if (firstLower === 'name' || firstLower === 'full name' || firstLower === 'player name') {
      return null;
    }

    let explicitId: string | undefined;
    let cursor = 0;
    if (PLAYER_ID_RE.test(cells[0])) {
      explicitId = cells[0].toUpperCase();
      cursor = 1;
    }

    const nameCell = cells[cursor] ?? '';
    const inline = stripInlineAnnotations(nameCell);
    let status: PlayerStatus = inline.status ?? 'Prospect';
    let slots = inline.slots ?? 1;
    let isCaptain = inline.isCaptain;
    let rollCallConfirmed = inline.hasConfirmedMarker;

    // Inspect remaining columns while completely ignoring Internal/External affiliation values.
    for (let i = cursor + 1; i < cells.length; i++) {
      const cell = cells[i].trim();
      if (!cell) continue;
      if (AFFILIATION_VALUES.has(cell.toLowerCase())) {
        continue;
      }
      if (CONFIRMED_MARKER_RE.test(cell) || cell.toLowerCase() === 'confirmed' || cell.toLowerCase() === 'yes') {
        rollCallConfirmed = true;
        continue;
      }
      const lower = cell.toLowerCase();
      if (lower === 'cap' || lower === 'captain') {
        isCaptain = true;
        continue;
      }
      if (lower === 'vc' || lower === 'vice captain' || lower === 'vice-captain') {
        continue;
      }
      const maybeStatus = parseStatusToken(cell);
      if (maybeStatus) {
        status = maybeStatus;
        continue;
      }
      const maybeSlots = parseSlotsToken(cell);
      if (maybeSlots !== null) {
        slots = maybeSlots;
      }
    }

    if (!inline.name) {
      return null;
    }

    return {
      rawText: rawLine,
      explicitId,
      name: inline.name,
      status,
      slots,
      isCaptain,
      rollCallConfirmed,
    };
  }

  // Handle numbered WhatsApp roll call or plain single-line name.
  const hadListPrefix = LIST_PREFIX_RE.test(trimmed);
  const withoutPrefix = trimmed.replace(LIST_PREFIX_RE, '').trim();
  const inline = stripInlineAnnotations(withoutPrefix);

  if (!inline.name) {
    return null;
  }

  return {
    rawText: rawLine,
    name: inline.name,
    status: inline.status ?? 'Prospect',
    slots: inline.slots ?? 1,
    isCaptain: inline.isCaptain,
    rollCallConfirmed: inline.hasConfirmedMarker || hadListPrefix,
  };
}

function allTokensContained(queryTokens: string[], targetTokenSet: Set<string>): boolean {
  if (queryTokens.length === 0) return false;
  return queryTokens.every((token) => targetTokenSet.has(token));
}

function shareAnyToken(a: string[], bSet: Set<string>): boolean {
  return a.some((token) => bSet.has(token));
}

export function parseImportText(rawText: string, existingPlayers: Player[]): ImportCandidate[] {
  if (!rawText || !rawText.trim()) {
    return [];
  }

  const indexedExisting = existingPlayers.map((player) => {
    const normalized = normalizeName(player.name);
    const tokens = tokenizeName(player.name);
    return {
      player,
      normalized,
      tokens,
      tokenSet: new Set(tokens),
    };
  });

  const existingById = new Map(indexedExisting.map((entry) => [entry.player.id.toUpperCase(), entry]));

  const lines = rawText.split(/\r?\n/);
  const candidates: ImportCandidate[] = [];
  const seenBatchKeys = new Map<string, number>();

  for (const line of lines) {
    const parsed = parseLine(line);
    if (!parsed) continue;

    const queryNormalized = normalizeName(parsed.name);
    const queryTokens = tokenizeName(parsed.name);
    if (!queryNormalized || queryTokens.length === 0) {
      continue;
    }

    const batchKey = queryTokens.join(' ');
    const earlierBatchIndex = seenBatchKeys.get(batchKey);
    const isBatchRepeat = earlierBatchIndex !== undefined;

    let kind: ImportCandidate['kind'] = 'new';
    let matchedPlayerId: string | undefined;
    let candidateIds: string[] | undefined;
    let reason: string | undefined;

    // 1. Explicit player ID match (only if at least one name token also matches so reused IDs do not false-merge).
    if (parsed.explicitId) {
      const byId = existingById.get(parsed.explicitId);
      if (byId && (byId.normalized === queryNormalized || shareAnyToken(queryTokens, byId.tokenSet))) {
        kind = 'duplicate';
        matchedPlayerId = byId.player.id;
        reason = `Matches existing player ${byId.player.id} (${byId.player.name}) by ID and name.`;
      }
    }

    // 2. Exact normalized full-name match.
    if (kind === 'new') {
      const exactMatches = indexedExisting.filter((entry) => entry.normalized === queryNormalized);
      if (exactMatches.length === 1) {
        kind = 'duplicate';
        matchedPlayerId = exactMatches[0].player.id;
        reason = `Exact match with existing player ${exactMatches[0].player.id} (${exactMatches[0].player.name}).`;
      } else if (exactMatches.length > 1) {
        kind = 'ambiguous';
        candidateIds = exactMatches.map((entry) => entry.player.id);
        reason = `Multiple existing players share the exact name "${parsed.name}".`;
      }
    }

    // 3. Exact whole-token subset match (no substring or fuzzy edit-distance matching).
    if (kind === 'new') {
      const tokenMatches = indexedExisting.filter((entry) =>
        allTokensContained(queryTokens, entry.tokenSet)
      );
      if (tokenMatches.length === 1) {
        kind = 'duplicate';
        matchedPlayerId = tokenMatches[0].player.id;
        reason = `Matches existing player ${tokenMatches[0].player.id} (${tokenMatches[0].player.name}) by exact name token.`;
      } else if (tokenMatches.length > 1) {
        kind = 'ambiguous';
        candidateIds = tokenMatches.map((entry) => entry.player.id);
        reason = `Ambiguous match for "${parsed.name}": could refer to ${candidateIds.join(', ')}.`;
      }
    }

    // 4. Duplicate check inside the pasted batch itself.
    if (isBatchRepeat) {
      const repeatNote = `Repeated entry in pasted batch (matches item #${earlierBatchIndex + 1}).`;
      if (kind === 'new') {
        kind = 'duplicate';
        reason = repeatNote;
      } else {
        reason = reason ? `${reason} ${repeatNote}` : repeatNote;
      }
    } else {
      seenBatchKeys.set(batchKey, candidates.length);
    }

    candidates.push({
      rawText: parsed.rawText,
      name: parsed.name,
      status: parsed.status,
      slots: parsed.slots,
      isCaptain: parsed.isCaptain,
      rollCallConfirmed: parsed.rollCallConfirmed,
      kind,
      ...(matchedPlayerId ? { matchedPlayerId } : {}),
      ...(candidateIds ? { candidateIds } : {}),
      ...(reason ? { reason } : {}),
    });
  }

  return candidates;
}
