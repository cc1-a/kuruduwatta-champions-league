import { useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Lock,
  LogOut,
  RotateCcw,
  Search,
  Shuffle,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import type {
  BalanceStats,
  DraftOptions,
  HouseId,
  HouseMeta,
  ImportCandidate,
  Player,
  PlayerStatus,
} from '../types/kcl';
import { parseImportText } from '../data/dedupe';
import type { AddPlayerInput, AssignmentOptions } from '../data/repository';
import { HouseMonogram } from './HouseMonogram';

const ADMIN_SESSION_KEY = 'kcl_admin_unlocked_v1';
const ADMIN_PASSWORD_SHA256 =
  '12c6a8c4adc1ab525907045d73c5e51ce84369f9c0dad53a423c8259dde4abf2';

function sha256Fallback(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const words: number[] = [];
  for (let i = 0; i < bytes.length; i += 1) {
    words[i >>> 2] = (words[i >>> 2] ?? 0) | (bytes[i] << (24 - (i % 4) * 8));
  }
  const bitLen = bytes.length * 8;
  words[bitLen >>> 5] = (words[bitLen >>> 5] ?? 0) | (0x80 << (24 - (bitLen % 32)));
  words[(((bitLen + 64) >>> 9) << 4) + 15] = bitLen;

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const rotr = (n: number, c: number) => (n >>> c) | (n << (32 - c));
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const W = new Array<number>(64).fill(0);

  for (let i = 0; i < words.length; i += 16) {
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t += 1) {
      if (t < 16) {
        W[t] = words[i + t] | 0;
      } else {
        const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
        const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
      }
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[t] + W[t]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0;
    H[1] = (H[1] + b) | 0;
    H[2] = (H[2] + c) | 0;
    H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0;
    H[5] = (H[5] + f) | 0;
    H[6] = (H[6] + g) | 0;
    H[7] = (H[7] + h) | 0;
  }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

async function verifyAdminPassword(password: string): Promise<boolean> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const digest = await window.crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(password)
      );
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return hex === ADMIN_PASSWORD_SHA256;
    } catch {
      return sha256Fallback(password) === ADMIN_PASSWORD_SHA256;
    }
  }
  return sha256Fallback(password) === ADMIN_PASSWORD_SHA256;
}

function readUnlockedSession(): boolean {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

type AdminTab = 'roster' | 'leaders' | 'import' | 'draft';
type FilterKey = 'all' | 'unassigned' | 'captains' | 'vice_captains' | 'review' | HouseId;

export interface AdminPageProps {
  players: Player[];
  houses: HouseMeta[];
  stats: BalanceStats;
  modelOverrides: Record<HouseId, string | null>;
  modelFileNames: Record<HouseId, string | null>;
  onBackToSite: () => void;
  onAssignHouse: (playerId: string, house: HouseId | null) => void;
  onSetRole: (playerId: string, role: 'member' | 'captain' | 'vice_captain') => void;
  onUpdatePlayer: (playerId: string, patch: Partial<Omit<Player, 'id'>>) => void;
  onToggleRollCall: (playerId: string) => void;
  onRemovePlayer: (playerId: string) => void;
  onAddPlayer: (input: AddPlayerInput, options: AssignmentOptions) => void;
  onBulkImport: (
    candidates: ImportCandidate[],
    options: { autoAssignHouse: boolean; updateMatchedRollCall: boolean }
  ) => { addedCount: number; mergedCount: number };
  onRunDraft: (options: DraftOptions) => void;
  onUnassignAll: () => void;
  onResetToSeed: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onSetHouseModel: (houseId: HouseId, file: File) => void;
  onClearHouseModel: (houseId: HouseId) => void;
  onCopyPrompt: (house: HouseMeta) => Promise<void> | void;
}

export function AdminPage({
  players,
  houses,
  stats,
  modelOverrides,
  modelFileNames,
  onBackToSite,
  onAssignHouse,
  onSetRole,
  onUpdatePlayer,
  onToggleRollCall,
  onRemovePlayer,
  onAddPlayer,
  onBulkImport,
  onRunDraft,
  onUnassignAll,
  onResetToSeed,
  onExportCsv,
  onExportJson,
  onSetHouseModel,
  onClearHouseModel,
  onCopyPrompt,
}: AdminPageProps) {
  const [unlocked, setUnlocked] = useState<boolean>(readUnlockedSession);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('roster');
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Add player form state
  const [newName, setNewName] = useState('');
  const [newStatus, setNewStatus] = useState<PlayerStatus>('Prospect');
  const [newSlots, setNewSlots] = useState<number>(1);
  const [newRole, setNewRole] = useState<'member' | 'captain' | 'vice_captain'>('member');
  const [newRollCall, setNewRollCall] = useState(true);
  const [newAssignMode, setNewAssignMode] = useState<'unassigned' | 'auto'>('unassigned');

  // Bulk import state
  const [importText, setImportText] = useState('');
  const [importAssignMode, setImportAssignMode] = useState<'unassigned' | 'auto'>('unassigned');
  const [updateMatchedRollCall, setUpdateMatchedRollCall] = useState(true);
  const [selectedNewIndices, setSelectedNewIndices] = useState<Record<number, boolean>>({});
  const [ambiguousPicks, setAmbiguousPicks] = useState<Record<number, string>>({});

  // Draft controls state
  const [keepExisting, setKeepExisting] = useState(true);
  const [assignLeadersFirst, setAssignLeadersFirst] = useState(true);
  const [confirmUnassign, setConfirmUnassign] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedPromptId, setCopiedPromptId] = useState<HouseId | null>(null);
  const fileInputsRef = useRef<Partial<Record<HouseId, HTMLInputElement | null>>>({});

  const parsedCandidates = useMemo(() => {
    if (!importText.trim()) return [];
    return parseImportText(importText, players);
  }, [importText, players]);

  const liveDupWarning = useMemo(() => {
    const q = newName.trim();
    if (q.length < 2) return null;
    const found = parseImportText(q, players)[0];
    if (!found || found.kind === 'new') return null;
    return found.reason ?? `Possible match with existing player.`;
  }, [newName, players]);

  const sortedPlayers = useMemo(
    () => [...players].sort((a, b) => a.name.localeCompare(b.name)),
    [players]
  );

  const reviewCount = useMemo(
    () => players.filter((player) => Boolean(player.reviewNote)).length,
    [players]
  );

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return players.filter((player) => {
      if (filter === 'unassigned' && player.house !== null) return false;
      if (filter === 'captains' && !player.isCaptain) return false;
      if (filter === 'vice_captains' && !player.isViceCaptain) return false;
      if (filter === 'review' && !player.reviewNote) return false;
      if (
        (filter === 'invictus' || filter === 'virtus' || filter === 'gloria' || filter === 'fortuna') &&
        player.house !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return `${player.id} ${player.name} ${player.reviewNote ?? ''}`.toLowerCase().includes(q);
    });
  }, [players, filter, searchQuery]);

  const handleUnlock = async (event: FormEvent) => {
    event.preventDefault();
    setChecking(true);
    setAuthError(null);
    const valid = await verifyAdminPassword(passwordInput);
    setChecking(false);
    if (valid) {
      try {
        window.sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      } catch {
        // Ignore storage restrictions.
      }
      setUnlocked(true);
      setPasswordInput('');
    } else {
      setAuthError('Incorrect password. Please try again.');
    }
  };

  const handleLock = () => {
    try {
      window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore storage restrictions.
    }
    setUnlocked(false);
    setPasswordInput('');
  };

  const handleAddSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!newName.trim()) return;
    onAddPlayer(
      {
        name: newName.trim(),
        status: newStatus,
        slots: newSlots,
        isCaptain: newRole === 'captain',
        isViceCaptain: newRole === 'vice_captain',
        rollCallConfirmed: newRollCall,
      },
      { autoAssignHouse: newAssignMode === 'auto' }
    );
    setNewName('');
    setNewSlots(1);
    setNewRole('member');
    setNewStatus('Prospect');
    setNewRollCall(true);
  };

  const handleCommitImport = () => {
    const resolved: ImportCandidate[] = [];
    parsedCandidates.forEach((candidate, idx) => {
      if (candidate.kind === 'new') {
        if (selectedNewIndices[idx] !== false) {
          resolved.push(candidate);
        }
      } else if (candidate.kind === 'duplicate') {
        resolved.push(candidate);
      } else if (candidate.kind === 'ambiguous') {
        const picked = ambiguousPicks[idx];
        if (picked) {
          resolved.push({
            ...candidate,
            kind: 'duplicate',
            matchedPlayerId: picked,
          });
        }
      }
    });
    if (resolved.length === 0) return;
    onBulkImport(resolved, {
      autoAssignHouse: importAssignMode === 'auto',
      updateMatchedRollCall,
    });
    setImportText('');
    setSelectedNewIndices({});
    setAmbiguousPicks({});
  };

  const handleAssignHouseLeader = (
    houseId: HouseId,
    role: 'captain' | 'vice_captain',
    nextPlayerId: string
  ) => {
    // Clear previous holder of this role inside this house.
    for (const player of players) {
      if (player.house !== houseId) continue;
      if (role === 'captain' && player.isCaptain && player.id !== nextPlayerId) {
        onSetRole(player.id, 'member');
      }
      if (role === 'vice_captain' && player.isViceCaptain && player.id !== nextPlayerId) {
        onSetRole(player.id, 'member');
      }
    }
    if (!nextPlayerId) return;
    onAssignHouse(nextPlayerId, houseId);
    onSetRole(nextPlayerId, role);
  };

  const handleGlbChange = (houseId: HouseId, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/\.(glb|gltf)$/i.test(file.name)) return;
    onSetHouseModel(houseId, file);
    event.target.value = '';
  };

  const handleCopy = async (house: HouseMeta) => {
    await onCopyPrompt(house);
    setCopiedPromptId(house.id);
    window.setTimeout(() => {
      setCopiedPromptId((curr) => (curr === house.id ? null : curr));
    }, 2200);
  };

  if (!unlocked) {
    return (
      <div className="kcl-grid-bg flex min-h-screen flex-col items-center justify-center bg-[#080A0F] px-4 text-[#F5F3EE]">
        <div className="w-full max-w-md border border-[rgba(245,243,238,0.12)] bg-[#10131B] p-8 sm:p-10">
          <div className="flex items-center gap-3">
            <HouseMonogram size={32} variant="gold" title="KCL crest" />
            <div>
              <h1 className="font-display text-[1.9rem] font-normal leading-tight text-[#F5F3EE]">
                KCL Admin
              </h1>
              <p className="kcl-sm text-[#A8A49B]">Organizer access required</p>
            </div>
          </div>

          <form onSubmit={handleUnlock} className="mt-8 space-y-5">
            <div>
              <label htmlFor="kcl-admin-password" className="kcl-sm block text-[#A8A49B]">
                Password
              </label>
              <input
                id="kcl-admin-password"
                type="password"
                autoFocus
                autoComplete="current-password"
                value={passwordInput}
                onChange={(event) => {
                  setPasswordInput(event.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder="Enter admin password"
                className="kcl-body kcl-transition-colors mt-2 w-full rounded-none border-b border-[rgba(245,243,238,0.22)] bg-transparent py-2.5 text-[#F5F3EE] placeholder:text-[#A8A49B]/55 focus:border-[#C9A45C] focus:outline-none"
              />
              {authError ? (
                <p className="kcl-sm mt-2 text-[#D66A77]" role="alert">
                  {authError}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={checking || !passwordInput}
              className="kcl-sm kcl-transition-colors inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#C9A45C]/80 bg-[#C9A45C]/14 px-6 py-2.5 font-medium text-[#F5F3EE] hover:border-[#C9A45C] hover:bg-[#C9A45C]/24 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Lock size={14} strokeWidth={1.7} />
              {checking ? 'Checking...' : 'Unlock admin'}
            </button>
          </form>

          <button
            type="button"
            onClick={onBackToSite}
            className="kcl-sm kcl-transition-colors mt-6 inline-flex cursor-pointer items-center gap-1.5 text-[#A8A49B] hover:text-[#F5F3EE]"
          >
            <ArrowLeft size={14} strokeWidth={1.6} />
            Back to public site
          </button>
        </div>
      </div>
    );
  }

  const newEntries = parsedCandidates
    .map((candidate, idx) => ({ candidate, idx }))
    .filter((item) => item.candidate.kind === 'new');
  const dupEntries = parsedCandidates
    .map((candidate, idx) => ({ candidate, idx }))
    .filter((item) => item.candidate.kind === 'duplicate');
  const ambigEntries = parsedCandidates
    .map((candidate, idx) => ({ candidate, idx }))
    .filter((item) => item.candidate.kind === 'ambiguous');

  return (
    <div className="kcl-grid-bg min-h-screen bg-[#080A0F] text-[#F5F3EE]">
      <header className="sticky top-0 z-30 border-b border-[rgba(245,243,238,0.1)] bg-[#080A0F]/94 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <HouseMonogram size={28} variant="gold" title="KCL crest" />
            <span className="font-display text-[1.4rem] font-normal tracking-[0.06em] text-[#F5F3EE]">
              KCL Admin
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToSite}
              className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-[#A8A49B] hover:text-[#F5F3EE]"
            >
              <ArrowLeft size={14} strokeWidth={1.6} />
              Public site
            </button>
            <button
              type="button"
              onClick={handleLock}
              className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[rgba(245,243,238,0.2)] px-3.5 py-1.5 text-[#F5F3EE] hover:border-[#C9A45C] hover:text-[#C9A45C]"
            >
              <LogOut size={13} strokeWidth={1.6} />
              Lock
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-12">
        {/* Summary Balance Strip */}
        <div className="grid grid-cols-2 divide-y divide-[rgba(245,243,238,0.08)] border border-[rgba(245,243,238,0.1)] bg-[#10131B]/60 sm:grid-cols-3 lg:grid-cols-5 lg:divide-y-0 lg:divide-x">
          <div className="p-4">
            <div className="flex items-baseline justify-between">
              <span className="kcl-sm text-[#A8A49B]">Unassigned</span>
              <span className="kcl-body tabular-nums font-medium text-[#F5F3EE]">
                {stats.unassignedPlayers}
              </span>
            </div>
            <p className="kcl-sm tabular-nums mt-1 text-[#A8A49B]">
              {stats.totalPlayers} total, {stats.totalSlots} slots
            </p>
          </div>
          {houses.map((house) => {
            const c = stats.byHouse[house.id];
            return (
              <div key={house.id} className="p-4">
                <div className="flex items-baseline justify-between">
                  <span className="kcl-sm font-medium" style={{ color: house.accentHex }}>
                    {house.name}
                  </span>
                  <span className="kcl-body tabular-nums font-medium text-[#F5F3EE]">
                    {c.players}
                  </span>
                </div>
                <p className="kcl-sm tabular-nums mt-1 text-[#A8A49B]">
                  {c.slots} slots, {c.gm} GM, {c.prospect} P
                </p>
                <p className="kcl-sm tabular-nums mt-0.5 text-[#A8A49B]">
                  {c.captains} Cap, {c.viceCaptains} VC
                </p>
              </div>
            );
          })}
        </div>

        {/* Admin Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Admin sections"
          className="mt-8 flex items-center gap-6 overflow-x-auto border-b border-[rgba(245,243,238,0.1)]"
        >
          {(
            [
              ['roster', 'Roster & houses'],
              ['leaders', 'House leaders'],
              ['import', 'Add & import'],
              ['draft', 'Draft & 3D busts'],
            ] as const
          ).map(([id, label]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`kcl-sm kcl-transition-colors shrink-0 cursor-pointer border-b-2 pb-3 font-medium whitespace-nowrap ${
                  active
                    ? 'border-[#C9A45C] text-[#F5F3EE]'
                    : 'border-transparent text-[#A8A49B] hover:text-[#F5F3EE]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ROSTER & HOUSES */}
        {activeTab === 'roster' ? (
          <div className="mt-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="relative w-full max-w-md">
                <Search
                  size={16}
                  strokeWidth={1.6}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A8A49B]"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search name, ID, or note"
                  aria-label="Filter admin roster"
                  className="kcl-sm kcl-transition-colors w-full rounded-full border border-[rgba(245,243,238,0.16)] bg-[#10131B] py-2 pr-4 pl-10 text-[#F5F3EE] placeholder:text-[#A8A49B]/60 focus:border-[#C9A45C] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <span className="kcl-sm tabular-nums text-[#A8A49B]">
                  Showing {filteredPlayers.length} of {players.length}
                </span>
                <button
                  type="button"
                  onClick={onExportCsv}
                  className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 text-[#F5F3EE] hover:text-[#C9A45C]"
                >
                  <Download size={14} strokeWidth={1.6} />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={onExportJson}
                  className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 text-[#F5F3EE] hover:text-[#C9A45C]"
                >
                  <Download size={14} strokeWidth={1.6} />
                  Export JSON
                </button>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-5 overflow-x-auto border-b border-[rgba(245,243,238,0.08)]">
              {(
                [
                  ['all', `All ${players.length}`],
                  ['unassigned', `Unassigned ${stats.unassignedPlayers}`],
                  ['captains', `Captains ${stats.captainCount}`],
                  ['vice_captains', `Vice caps ${stats.viceCaptainCount}`],
                  ['review', `Needs review ${reviewCount}`],
                  ...houses.map((h) => [h.id, `${h.name} ${stats.byHouse[h.id].players}`] as const),
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key as FilterKey)}
                  className={`kcl-sm kcl-transition-colors shrink-0 cursor-pointer border-b-2 pb-2.5 tabular-nums whitespace-nowrap ${
                    filter === key
                      ? 'border-[#C9A45C] text-[#F5F3EE]'
                      : 'border-transparent text-[#A8A49B] hover:text-[#F5F3EE]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[rgba(245,243,238,0.12)] text-[#A8A49B]">
                    <th className="kcl-sm py-3 pr-3 font-medium">ID</th>
                    <th className="kcl-sm py-3 pr-4 font-medium">Name</th>
                    <th className="kcl-sm py-3 pr-3 font-medium">Status</th>
                    <th className="kcl-sm py-3 pr-3 font-medium">Slots</th>
                    <th className="kcl-sm py-3 pr-3 font-medium">House</th>
                    <th className="kcl-sm py-3 pr-3 font-medium">Role</th>
                    <th className="kcl-sm py-3 pr-3 font-medium">Roll call</th>
                    <th className="kcl-sm py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(245,243,238,0.06)]">
                  {filteredPlayers.map((player) => {
                    const roleValue = player.isCaptain
                      ? 'captain'
                      : player.isViceCaptain
                        ? 'vice_captain'
                        : 'member';
                    return (
                      <tr key={player.id} className="hover:bg-[#10131B]/60">
                        <td className="kcl-sm tabular-nums py-3 pr-3 text-[#A8A49B]">
                          {player.id}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="kcl-body text-[#F5F3EE]">{player.name}</p>
                          {player.reviewNote ? (
                            <p className="kcl-sm mt-0.5 text-[#C9A45C]/85">{player.reviewNote}</p>
                          ) : null}
                        </td>
                        <td className="py-3 pr-3">
                          <select
                            value={player.status}
                            aria-label={`Status for ${player.name}`}
                            onChange={(event) =>
                              onUpdatePlayer(player.id, {
                                status: event.target.value as PlayerStatus,
                              })
                            }
                            className="kcl-sm rounded border border-[rgba(245,243,238,0.14)] bg-[#10131B] px-2 py-1 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                          >
                            <option value="GM">GM</option>
                            <option value="Prospect">Prospect</option>
                          </select>
                        </td>
                        <td className="py-3 pr-3">
                          <select
                            value={player.slots}
                            aria-label={`Slots for ${player.name}`}
                            onChange={(event) =>
                              onUpdatePlayer(player.id, { slots: Number(event.target.value) })
                            }
                            className="kcl-sm tabular-nums rounded border border-[rgba(245,243,238,0.14)] bg-[#10131B] px-2 py-1 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 pr-3">
                          <select
                            value={player.house ?? ''}
                            aria-label={`House for ${player.name}`}
                            onChange={(event) =>
                              onAssignHouse(
                                player.id,
                                event.target.value ? (event.target.value as HouseId) : null
                              )
                            }
                            className="kcl-sm rounded border border-[rgba(245,243,238,0.14)] bg-[#10131B] px-2.5 py-1 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                          >
                            <option value="">Unassigned</option>
                            {houses.map((h) => (
                              <option key={h.id} value={h.id}>
                                {h.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 pr-3">
                          <select
                            value={roleValue}
                            aria-label={`Role for ${player.name}`}
                            onChange={(event) =>
                              onSetRole(
                                player.id,
                                event.target.value as 'member' | 'captain' | 'vice_captain'
                              )
                            }
                            className={`kcl-sm rounded border border-[rgba(245,243,238,0.14)] bg-[#10131B] px-2.5 py-1 focus:border-[#C9A45C] focus:outline-none ${
                              roleValue === 'captain'
                                ? 'text-[#C9A45C]'
                                : roleValue === 'vice_captain'
                                  ? 'text-[#F5F3EE]'
                                  : 'text-[#A8A49B]'
                            }`}
                          >
                            <option value="member">Member</option>
                            <option value="captain">Captain</option>
                            <option value="vice_captain">Vice captain</option>
                          </select>
                        </td>
                        <td className="py-3 pr-3">
                          <button
                            type="button"
                            onClick={() => onToggleRollCall(player.id)}
                            className={`kcl-sm kcl-transition-colors cursor-pointer ${
                              player.rollCallConfirmed
                                ? 'text-[#C9A45C] hover:text-[#F5F3EE]'
                                : 'text-[#A8A49B] hover:text-[#F5F3EE]'
                            }`}
                          >
                            {player.rollCallConfirmed ? 'Confirmed' : 'Pending'}
                          </button>
                        </td>
                        <td className="py-3 text-right">
                          {pendingDeleteId === player.id ? (
                            <span className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onRemovePlayer(player.id);
                                  setPendingDeleteId(null);
                                }}
                                className="kcl-sm cursor-pointer text-[#D66A77] hover:text-[#F5F3EE]"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(null)}
                                className="kcl-sm cursor-pointer text-[#A8A49B] hover:text-[#F5F3EE]"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Remove ${player.name}`}
                              onClick={() => setPendingDeleteId(player.id)}
                              className="kcl-transition-colors cursor-pointer p-1 text-[#A8A49B] hover:text-[#D66A77]"
                            >
                              <Trash2 size={15} strokeWidth={1.6} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* TAB 2: HOUSE LEADERS */}
        {activeTab === 'leaders' ? (
          <div className="mt-8">
            <p className="kcl-body max-w-2xl text-[#A8A49B]">
              Lock each house&apos;s Captain and Vice Captain below. Assigning a leader automatically pins them to that house and updates the public showcase immediately.
            </p>
            <div className="mt-8 divide-y divide-[rgba(245,243,238,0.1)] border-y border-[rgba(245,243,238,0.1)]">
              {houses.map((house) => {
                const cap = players.find((p) => p.house === house.id && p.isCaptain) ?? null;
                const vc = players.find((p) => p.house === house.id && p.isViceCaptain) ?? null;
                return (
                  <div
                    key={house.id}
                    className="grid grid-cols-1 gap-6 py-6 md:grid-cols-12 md:items-center"
                  >
                    <div className="md:col-span-4">
                      <p
                        className="font-display text-[1.75rem] font-normal leading-tight"
                        style={{ color: house.accentHex }}
                      >
                        {house.name}
                      </p>
                      <p className="kcl-sm text-[#A8A49B]">{house.latinMeaning}</p>
                    </div>
                    <div className="md:col-span-4">
                      <label htmlFor={`cap-${house.id}`} className="kcl-sm block text-[#A8A49B]">
                        Captain
                      </label>
                      <select
                        id={`cap-${house.id}`}
                        value={cap?.id ?? ''}
                        onChange={(event) =>
                          handleAssignHouseLeader(house.id, 'captain', event.target.value)
                        }
                        className="kcl-sm mt-1.5 w-full rounded border border-[rgba(245,243,238,0.18)] bg-[#10131B] px-3 py-2 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                      >
                        <option value="">Select captain</option>
                        {sortedPlayers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.id})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-4">
                      <label htmlFor={`vc-${house.id}`} className="kcl-sm block text-[#A8A49B]">
                        Vice captain
                      </label>
                      <select
                        id={`vc-${house.id}`}
                        value={vc?.id ?? ''}
                        onChange={(event) =>
                          handleAssignHouseLeader(house.id, 'vice_captain', event.target.value)
                        }
                        className="kcl-sm mt-1.5 w-full rounded border border-[rgba(245,243,238,0.18)] bg-[#10131B] px-3 py-2 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                      >
                        <option value="">Select vice captain</option>
                        {sortedPlayers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.id})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* TAB 3: ADD & IMPORT */}
        {activeTab === 'import' ? (
          <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-12">
            <form onSubmit={handleAddSubmit} className="space-y-5 lg:col-span-5">
              <h2 className="kcl-heading text-[#F5F3EE]">Add Player</h2>
              <div>
                <label htmlFor="admin-add-name" className="kcl-sm block text-[#A8A49B]">
                  Full name
                </label>
                <input
                  id="admin-add-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="Enter player name"
                  className="kcl-body mt-1.5 w-full border-b border-[rgba(245,243,238,0.22)] bg-transparent py-2 text-[#F5F3EE] placeholder:text-[#A8A49B]/50 focus:border-[#C9A45C] focus:outline-none"
                />
                {liveDupWarning ? (
                  <p className="kcl-sm mt-1.5 text-[#C9A45C]">{liveDupWarning}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="admin-add-status" className="kcl-sm block text-[#A8A49B]">
                    Status
                  </label>
                  <select
                    id="admin-add-status"
                    value={newStatus}
                    onChange={(event) => setNewStatus(event.target.value as PlayerStatus)}
                    className="kcl-sm mt-1.5 w-full rounded border border-[rgba(245,243,238,0.18)] bg-[#10131B] px-3 py-2 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                  >
                    <option value="GM">GM</option>
                    <option value="Prospect">Prospect</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="admin-add-slots" className="kcl-sm block text-[#A8A49B]">
                    Slots
                  </label>
                  <select
                    id="admin-add-slots"
                    value={newSlots}
                    onChange={(event) => setNewSlots(Number(event.target.value))}
                    className="kcl-sm tabular-nums mt-1.5 w-full rounded border border-[rgba(245,243,238,0.18)] bg-[#10131B] px-3 py-2 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="admin-add-role" className="kcl-sm block text-[#A8A49B]">
                  Role
                </label>
                <select
                  id="admin-add-role"
                  value={newRole}
                  onChange={(event) =>
                    setNewRole(event.target.value as 'member' | 'captain' | 'vice_captain')
                  }
                  className="kcl-sm mt-1.5 w-full rounded border border-[rgba(245,243,238,0.18)] bg-[#10131B] px-3 py-2 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                >
                  <option value="member">Member</option>
                  <option value="captain">Captain</option>
                  <option value="vice_captain">Vice captain</option>
                </select>
              </div>

              <label className="kcl-sm flex cursor-pointer items-center gap-2.5 text-[#F5F3EE]">
                <input
                  type="checkbox"
                  checked={newRollCall}
                  onChange={(event) => setNewRollCall(event.target.checked)}
                  className="accent-[#C9A45C]"
                />
                Roll call confirmed
              </label>

              <fieldset className="space-y-2 pt-1">
                <legend className="kcl-sm text-[#A8A49B]">House placement</legend>
                <label className="kcl-sm flex cursor-pointer items-center gap-2.5 text-[#F5F3EE]">
                  <input
                    type="radio"
                    name="add-assign"
                    checked={newAssignMode === 'unassigned'}
                    onChange={() => setNewAssignMode('unassigned')}
                    className="accent-[#C9A45C]"
                  />
                  Leave unassigned
                </label>
                <label className="kcl-sm flex cursor-pointer items-center gap-2.5 text-[#F5F3EE]">
                  <input
                    type="radio"
                    name="add-assign"
                    checked={newAssignMode === 'auto'}
                    onChange={() => setNewAssignMode('auto')}
                    className="accent-[#C9A45C]"
                  />
                  Auto-assign randomly (even-ish balance)
                </label>
              </fieldset>

              <button
                type="submit"
                className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#C9A45C]/80 bg-[#C9A45C]/14 px-6 py-2.5 font-medium text-[#F5F3EE] hover:border-[#C9A45C] hover:bg-[#C9A45C]/24"
              >
                <UserPlus size={15} strokeWidth={1.6} />
                Add player
              </button>
            </form>

            <div className="space-y-5 lg:col-span-7">
              <h2 className="kcl-heading text-[#F5F3EE]">Import Players</h2>
              <p className="kcl-sm text-[#A8A49B]">
                Paste a numbered WhatsApp roll call or TSV/CSV spreadsheet rows. Duplicates match conservatively by ID or exact name tokens.
              </p>

              <textarea
                rows={7}
                value={importText}
                onChange={(event) => {
                  setImportText(event.target.value);
                  setSelectedNewIndices({});
                  setAmbiguousPicks({});
                }}
                placeholder={'1. Dhanushi\n2. New Player Name\n3. Abdul'}
                className="kcl-sm w-full rounded border border-[rgba(245,243,238,0.18)] bg-[#10131B] p-4 text-[#F5F3EE] placeholder:text-[#A8A49B]/55 focus:border-[#C9A45C] focus:outline-none"
              />

              {parsedCandidates.length > 0 ? (
                <div className="space-y-5 border-t border-[rgba(245,243,238,0.1)] pt-5">
                  {newEntries.length > 0 ? (
                    <div>
                      <p className="kcl-sm font-medium text-[#F5F3EE]">
                        New ({newEntries.length})
                      </p>
                      <ul className="mt-2 divide-y divide-[rgba(245,243,238,0.06)]">
                        {newEntries.map(({ candidate, idx }) => (
                          <li key={idx} className="flex items-start gap-3 py-2">
                            <input
                              type="checkbox"
                              checked={selectedNewIndices[idx] !== false}
                              onChange={(event) =>
                                setSelectedNewIndices((prev) => ({
                                  ...prev,
                                  [idx]: event.target.checked,
                                }))
                              }
                              className="mt-1 accent-[#C9A45C]"
                            />
                            <div>
                              <p className="kcl-sm text-[#F5F3EE]">{candidate.name}</p>
                              <p className="kcl-sm text-[#A8A49B]">
                                {candidate.status}, {candidate.slots}{' '}
                                {candidate.slots === 1 ? 'slot' : 'slots'}
                                {candidate.rollCallConfirmed ? ', Roll call confirmed' : ''}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {dupEntries.length > 0 ? (
                    <div>
                      <p className="kcl-sm font-medium text-[#A8A49B]">
                        Duplicate / merge ({dupEntries.length})
                      </p>
                      <ul className="mt-2 divide-y divide-[rgba(245,243,238,0.06)]">
                        {dupEntries.map(({ candidate, idx }) => (
                          <li key={idx} className="py-2">
                            <p className="kcl-sm text-[#F5F3EE]">{candidate.name}</p>
                            <p className="kcl-sm text-[#A8A49B]">{candidate.reason}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {ambigEntries.length > 0 ? (
                    <div>
                      <p className="kcl-sm font-medium text-[#C9A45C]">
                        Ambiguous ({ambigEntries.length})
                      </p>
                      <ul className="mt-2 space-y-3">
                        {ambigEntries.map(({ candidate, idx }) => (
                          <li key={idx} className="space-y-1.5">
                            <p className="kcl-sm text-[#F5F3EE]">{candidate.name}</p>
                            <p className="kcl-sm text-[#A8A49B]">{candidate.reason}</p>
                            <select
                              value={ambiguousPicks[idx] ?? ''}
                              onChange={(event) =>
                                setAmbiguousPicks((prev) => ({
                                  ...prev,
                                  [idx]: event.target.value,
                                }))
                              }
                              className="kcl-sm w-full rounded border border-[rgba(245,243,238,0.18)] bg-[#10131B] px-3 py-2 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                            >
                              <option value="">Skip this line</option>
                              {(candidate.candidateIds ?? []).map((cid) => {
                                const match = players.find((p) => p.id === cid);
                                return (
                                  <option key={cid} value={cid}>
                                    Merge with {cid} ({match?.name ?? cid})
                                  </option>
                                );
                              })}
                            </select>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <label className="kcl-sm flex cursor-pointer items-center gap-2.5 text-[#F5F3EE]">
                    <input
                      type="checkbox"
                      checked={updateMatchedRollCall}
                      onChange={(event) => setUpdateMatchedRollCall(event.target.checked)}
                      className="accent-[#C9A45C]"
                    />
                    Update roll call confirmation for matched duplicates
                  </label>

                  <fieldset className="space-y-2">
                    <legend className="kcl-sm text-[#A8A49B]">House placement for new players</legend>
                    <label className="kcl-sm flex cursor-pointer items-center gap-2.5 text-[#F5F3EE]">
                      <input
                        type="radio"
                        name="import-assign"
                        checked={importAssignMode === 'unassigned'}
                        onChange={() => setImportAssignMode('unassigned')}
                        className="accent-[#C9A45C]"
                      />
                      Leave unassigned
                    </label>
                    <label className="kcl-sm flex cursor-pointer items-center gap-2.5 text-[#F5F3EE]">
                      <input
                        type="radio"
                        name="import-assign"
                        checked={importAssignMode === 'auto'}
                        onChange={() => setImportAssignMode('auto')}
                        className="accent-[#C9A45C]"
                      />
                      Auto-assign randomly (keep houses even-ish)
                    </label>
                  </fieldset>

                  <button
                    type="button"
                    onClick={handleCommitImport}
                    className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#C9A45C]/80 bg-[#C9A45C]/14 px-6 py-2.5 font-medium text-[#F5F3EE] hover:border-[#C9A45C] hover:bg-[#C9A45C]/24"
                  >
                    <Upload size={15} strokeWidth={1.6} />
                    Commit import
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* TAB 4: DRAFT & 3D BUSTS */}
        {activeTab === 'draft' ? (
          <div className="mt-8 space-y-12">
            <div className="border-b border-[rgba(245,243,238,0.1)] pb-10">
              <h2 className="kcl-heading text-[#F5F3EE]">Random Even-ish House Draft</h2>
              <p className="kcl-body mt-2 max-w-2xl text-[#A8A49B]">
                Locks any assigned Captains and Vice Captains first, then distributes remaining players randomly by slot tier and GM/Prospect status so headcount, slots, and experience stay balanced across all four houses.
              </p>

              <div className="mt-6 space-y-3">
                <label className="kcl-sm flex cursor-pointer items-center gap-2.5 text-[#F5F3EE]">
                  <input
                    type="checkbox"
                    checked={keepExisting}
                    onChange={(event) => setKeepExisting(event.target.checked)}
                    className="accent-[#C9A45C]"
                  />
                  Keep existing assignments (lock pinned Captains, Vice Captains, and manual picks)
                </label>
                <label className="kcl-sm flex cursor-pointer items-center gap-2.5 text-[#F5F3EE]">
                  <input
                    type="checkbox"
                    checked={assignLeadersFirst}
                    onChange={(event) => setAssignLeadersFirst(event.target.checked)}
                    className="accent-[#C9A45C]"
                  />
                  Spread unassigned Captains and Vice Captains 1 per house first
                </label>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onRunDraft({
                      keepExistingAssignments: keepExisting,
                      assignCaptainsFirst: assignLeadersFirst,
                    })
                  }
                  className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#C9A45C]/80 bg-[#C9A45C]/14 px-6 py-2.5 font-medium text-[#F5F3EE] hover:border-[#C9A45C] hover:bg-[#C9A45C]/24"
                >
                  <Shuffle size={15} strokeWidth={1.6} />
                  Run random even-ish draft
                </button>

                {confirmUnassign ? (
                  <span className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUnassignAll();
                        setConfirmUnassign(false);
                      }}
                      className="kcl-sm cursor-pointer rounded-full border border-[#D66A77] px-4 py-2 text-[#D66A77] hover:text-[#F5F3EE]"
                    >
                      Confirm unassign all
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmUnassign(false)}
                      className="kcl-sm cursor-pointer text-[#A8A49B] hover:text-[#F5F3EE]"
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmUnassign(true)}
                    className="kcl-sm kcl-transition-colors cursor-pointer rounded-full border border-[rgba(245,243,238,0.2)] px-4 py-2 text-[#A8A49B] hover:border-[#F5F3EE] hover:text-[#F5F3EE]"
                  >
                    Unassign all
                  </button>
                )}

                {confirmReset ? (
                  <span className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetToSeed();
                        setConfirmReset(false);
                      }}
                      className="kcl-sm cursor-pointer rounded-full border border-[#D66A77] px-4 py-2 text-[#D66A77] hover:text-[#F5F3EE]"
                    >
                      Confirm reset seed
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="kcl-sm cursor-pointer text-[#A8A49B] hover:text-[#F5F3EE]"
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[rgba(245,243,238,0.2)] px-4 py-2 text-[#A8A49B] hover:border-[#F5F3EE] hover:text-[#F5F3EE]"
                  >
                    <RotateCcw size={13} strokeWidth={1.6} />
                    Reset to 100 seed
                  </button>
                )}
              </div>
            </div>

            <div>
              <h2 className="kcl-heading text-[#F5F3EE]">3D Busts & Prompts</h2>
              <p className="kcl-body mt-2 max-w-2xl text-[#A8A49B]">
                Upload a `.glb` or `.gltf` file to preview full 360° WebGL rotation live on any house pedestal.
              </p>

              <div className="mt-6 divide-y divide-[rgba(245,243,238,0.1)] border-y border-[rgba(245,243,238,0.1)]">
                {houses.map((house) => (
                  <div
                    key={house.id}
                    className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p
                        className="font-display text-[1.5rem] font-normal leading-tight"
                        style={{ color: house.accentHex }}
                      >
                        {house.name}
                      </p>
                      <p className="kcl-sm text-[#A8A49B]">
                        {modelOverrides[house.id]
                          ? `Live preview: ${modelFileNames[house.id]}`
                          : `Using transparent studio PNG cutout (drop .glb for 360° mesh)`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        ref={(el) => {
                          fileInputsRef.current[house.id] = el;
                        }}
                        type="file"
                        accept=".glb,.gltf"
                        className="hidden"
                        onChange={(event) => handleGlbChange(house.id, event)}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputsRef.current[house.id]?.click()}
                        className="kcl-sm kcl-transition-colors cursor-pointer rounded-full border border-[rgba(245,243,238,0.2)] px-4 py-1.5 text-[#F5F3EE] hover:border-[#C9A45C] hover:text-[#C9A45C]"
                      >
                        Upload .glb
                      </button>
                      {modelOverrides[house.id] ? (
                        <button
                          type="button"
                          onClick={() => onClearHouseModel(house.id)}
                          className="kcl-sm cursor-pointer text-[#A8A49B] hover:text-[#F5F3EE]"
                        >
                          Clear preview
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleCopy(house)}
                        className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 text-[#A8A49B] hover:text-[#C9A45C]"
                      >
                        {copiedPromptId === house.id ? (
                          <>
                            <Check size={13} strokeWidth={1.7} className="text-[#C9A45C]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy size={13} strokeWidth={1.6} />
                            Copy prompt
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}

export default AdminPage;
