import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  RotateCcw,
  Shuffle,
  Upload,
  X,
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
import { normalizeName, parseImportText, tokenizeName } from '../data/dedupe';
import type { AddPlayerInput, AssignmentOptions } from '../data/repository';

export type ManageDrawerTab = 'add' | 'import' | 'draft';

export interface ManageDrawerProps {
  isOpen: boolean;
  activeTab: ManageDrawerTab;
  onTabChange: (tab: ManageDrawerTab) => void;
  onClose: () => void;
  players: Player[];
  houses: HouseMeta[];
  stats: BalanceStats;
  modelOverrides: Record<HouseId, string | null>;
  modelFileNames: Record<HouseId, string | null>;
  onAddPlayer: (input: AddPlayerInput, options: AssignmentOptions) => void;
  onBulkImport: (
    candidates: ImportCandidate[],
    options: { autoAssignHouse: boolean; updateMatchedRollCall: boolean }
  ) => { addedCount: number; mergedCount: number };
  onRunDraft: (options: DraftOptions) => void;
  onUnassignAll: () => void;
  onResetToSeed: () => void;
  onSetHouseModel: (houseId: HouseId, file: File) => void;
  onClearHouseModel: (houseId: HouseId) => void;
  onCopyPrompt: (house: HouseMeta) => Promise<void> | void;
}

const DRAWER_TABS: Array<{ id: ManageDrawerTab; label: string }> = [
  { id: 'add', label: 'Add player' },
  { id: 'import', label: 'Import players' },
  { id: 'draft', label: 'Draft & 3D busts' },
];

export function ManageDrawer({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
  players,
  houses,
  stats,
  modelOverrides,
  modelFileNames,
  onAddPlayer,
  onBulkImport,
  onRunDraft,
  onUnassignAll,
  onResetToSeed,
  onSetHouseModel,
  onClearHouseModel,
  onCopyPrompt,
}: ManageDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRefs = useRef<Partial<Record<HouseId, HTMLInputElement | null>>>({});

  // Add player state
  const [name, setName] = useState('');
  const [status, setStatus] = useState<PlayerStatus>('Prospect');
  const [slots, setSlots] = useState(1);
  const [isCaptain, setIsCaptain] = useState(false);
  const [rollCallConfirmed, setRollCallConfirmed] = useState(false);
  const [addAssignMode, setAddAssignMode] = useState<'unassigned' | 'auto'>('unassigned');
  const [addFeedback, setAddFeedback] = useState<string | null>(null);

  // Bulk import state
  const [importText, setImportText] = useState('');
  const [importAssignMode, setImportAssignMode] = useState<'unassigned' | 'auto'>('unassigned');
  const [updateMatchedRollCall, setUpdateMatchedRollCall] = useState(true);
  const [skippedNewIndices, setSkippedNewIndices] = useState<Set<number>>(new Set());
  const [ambiguousChoices, setAmbiguousChoices] = useState<Record<number, string>>({});
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  // Draft & 3D busts state
  const [keepExisting, setKeepExisting] = useState(true);
  const [assignCaptainsFirst, setAssignCaptainsFirst] = useState(true);
  const [confirmUnassign, setConfirmUnassign] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [dragHouseId, setDragHouseId] = useState<HouseId | null>(null);
  const [copiedHouseId, setCopiedHouseId] = useState<HouseId | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const playerById = useMemo(() => {
    const map = new Map<string, Player>();
    for (const player of players) {
      map.set(player.id, player);
    }
    return map;
  }, [players]);

  const duplicateWarnings = useMemo(() => {
    const norm = normalizeName(name);
    const tokens = tokenizeName(name);
    if (!norm || tokens.length === 0) return [];
    return players.filter((player) => {
      const pNorm = normalizeName(player.name);
      if (pNorm === norm) return true;
      const pTokenSet = new Set(tokenizeName(player.name));
      return tokens.every((token) => pTokenSet.has(token));
    });
  }, [name, players]);

  const parsedCandidates = useMemo(
    () => parseImportText(importText, players),
    [importText, players]
  );

  const groupedImport = useMemo(() => {
    const fresh: Array<{ index: number; item: ImportCandidate }> = [];
    const duplicates: Array<{ index: number; item: ImportCandidate }> = [];
    const ambiguous: Array<{ index: number; item: ImportCandidate }> = [];

    parsedCandidates.forEach((item, index) => {
      if (item.kind === 'new') fresh.push({ index, item });
      else if (item.kind === 'duplicate') duplicates.push({ index, item });
      else ambiguous.push({ index, item });
    });

    return { fresh, duplicates, ambiguous };
  }, [parsedCandidates]);

  const handleAddSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    onAddPlayer(
      {
        name: trimmed,
        status,
        slots,
        isCaptain,
        rollCallConfirmed,
        house: null,
      },
      { autoAssignHouse: addAssignMode === 'auto' }
    );

    setAddFeedback(
      addAssignMode === 'auto'
        ? `Added ${trimmed} and assigned to a balanced house.`
        : `Added ${trimmed} as unassigned.`
    );
    setName('');
    setSlots(1);
    setIsCaptain(false);
    setRollCallConfirmed(false);
  };

  const handleImportTextChange = (value: string) => {
    setImportText(value);
    setSkippedNewIndices(new Set());
    setAmbiguousChoices({});
    setImportFeedback(null);
  };

  const toggleNewIndex = (index: number) => {
    setSkippedNewIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const handleCommitImport = () => {
    const toCommit: ImportCandidate[] = [];

    for (const { index, item } of groupedImport.fresh) {
      if (!skippedNewIndices.has(index)) {
        toCommit.push(item);
      }
    }

    for (const { item } of groupedImport.duplicates) {
      if (item.matchedPlayerId) {
        toCommit.push(item);
      }
    }

    for (const { index, item } of groupedImport.ambiguous) {
      const choice = ambiguousChoices[index] ?? 'skip';
      if (choice === 'new') {
        toCommit.push({ ...item, kind: 'new', matchedPlayerId: undefined });
      } else if (choice !== 'skip') {
        toCommit.push({
          ...item,
          kind: 'duplicate',
          matchedPlayerId: choice,
        });
      }
    }

    const summary = onBulkImport(toCommit, {
      autoAssignHouse: importAssignMode === 'auto',
      updateMatchedRollCall,
    });

    setImportFeedback(
      `Imported ${summary.addedCount} new ${summary.addedCount === 1 ? 'player' : 'players'} and updated ${summary.mergedCount} roll call ${summary.mergedCount === 1 ? 'confirmation' : 'confirmations'}.`
    );
    setImportText('');
    setSkippedNewIndices(new Set());
    setAmbiguousChoices({});
  };

  const handleFileSelection = (houseId: HouseId, files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!/\.(glb|gltf)$/i.test(file.name)) return;
    onSetHouseModel(houseId, file);
  };

  const handleDrop = (houseId: HouseId, event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragHouseId(null);
    handleFileSelection(houseId, event.dataTransfer.files);
  };

  const handleCopyHousePrompt = async (house: HouseMeta) => {
    await onCopyPrompt(house);
    setCopiedHouseId(house.id);
    window.setTimeout(() => {
      setCopiedHouseId((current) => (current === house.id ? null : current));
    }, 2200);
  };

  const pendingCommitCount =
    groupedImport.fresh.filter(({ index }) => !skippedNewIndices.has(index)).length +
    groupedImport.ambiguous.filter(({ index }) => (ambiguousChoices[index] ?? 'skip') !== 'skip').length +
    (updateMatchedRollCall
      ? groupedImport.duplicates.filter(({ item }) => Boolean(item.matchedPlayerId && item.rollCallConfirmed)).length
      : 0);

  return (
    <div
      className={`kcl-transition-colors fixed inset-0 z-50 flex justify-end ${
        isOpen ? 'visible pointer-events-auto' : 'invisible pointer-events-none'
      }`}
      aria-hidden={!isOpen}
    >
      <div
        onClick={onClose}
        className={`kcl-transition-colors fixed inset-0 bg-[#040508]/75 backdrop-blur-sm ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Manage roster"
        className={`kcl-transition-panel relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[rgba(245,243,238,0.12)] bg-[#0C0F16] ${
          isOpen ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[rgba(245,243,238,0.1)] px-6 py-5">
          <h2 className="font-display text-[1.65rem] font-normal leading-none tracking-[0.02em] text-[#F5F3EE]">
            Manage Roster
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close organizer drawer"
            className="kcl-transition-colors inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[rgba(245,243,238,0.16)] text-[#A8A49B] hover:border-[#C9A45C] hover:text-[#F5F3EE] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
          >
            <X size={16} strokeWidth={1.6} />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Organizer actions"
          className="flex items-center gap-6 overflow-x-auto border-b border-[rgba(245,243,238,0.1)] px-6 pt-3 pb-px"
        >
          {DRAWER_TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onTabChange(tab.id)}
                className={`kcl-sm kcl-transition-colors shrink-0 cursor-pointer border-b-2 pb-3 whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C] ${
                  isSelected
                    ? 'border-[#C9A45C] font-medium text-[#F5F3EE]'
                    : 'border-transparent text-[#A8A49B] hover:text-[#F5F3EE]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {activeTab === 'add' ? (
            <form onSubmit={handleAddSubmit} className="flex flex-col gap-5">
              <div>
                <label
                  htmlFor="add-player-name"
                  className="kcl-sm block font-medium text-[#F5F3EE]"
                >
                  Full name
                </label>
                <input
                  id="add-player-name"
                  type="text"
                  required
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    setAddFeedback(null);
                  }}
                  placeholder="Enter player name"
                  className="kcl-body kcl-transition-colors mt-2 w-full rounded-lg border border-[rgba(245,243,238,0.16)] bg-[#10131B] px-3.5 py-2.5 text-[#F5F3EE] placeholder:text-[#A8A49B]/65 focus:border-[#C9A45C] focus:outline-none"
                />

                {duplicateWarnings.length > 0 ? (
                  <div className="mt-3 flex items-start gap-2.5 border-l-2 border-[#C9A45C] pl-3">
                    <AlertCircle
                      size={15}
                      strokeWidth={1.7}
                      className="mt-0.5 shrink-0 text-[#C9A45C]"
                    />
                    <p className="kcl-sm text-[#A8A49B]">
                      Possible match already on roster:{' '}
                      <span className="text-[#F5F3EE]">
                        {duplicateWarnings
                          .slice(0, 4)
                          .map((p) => `${p.id} ${p.name}`)
                          .join(', ')}
                      </span>
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="add-player-status"
                    className="kcl-sm block font-medium text-[#F5F3EE]"
                  >
                    Status
                  </label>
                  <select
                    id="add-player-status"
                    value={status}
                    onChange={(event) => setStatus(event.target.value as PlayerStatus)}
                    className="kcl-body kcl-transition-colors mt-2 w-full cursor-pointer rounded-lg border border-[rgba(245,243,238,0.16)] bg-[#10131B] px-3 py-2.5 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                  >
                    <option value="GM">GM</option>
                    <option value="Prospect">Prospect</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="add-player-slots"
                    className="kcl-sm block font-medium text-[#F5F3EE]"
                  >
                    Slots
                  </label>
                  <select
                    id="add-player-slots"
                    value={slots}
                    onChange={(event) => setSlots(Number(event.target.value))}
                    className="kcl-body tabular-nums kcl-transition-colors mt-2 w-full cursor-pointer rounded-lg border border-[rgba(245,243,238,0.16)] bg-[#10131B] px-3 py-2.5 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                  >
                    {[1, 2, 3, 4].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-y border-[rgba(245,243,238,0.08)] py-4">
                <label className="kcl-sm flex cursor-pointer items-center gap-3 text-[#F5F3EE]">
                  <input
                    type="checkbox"
                    checked={isCaptain}
                    onChange={(event) => setIsCaptain(event.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-[#C9A45C]"
                  />
                  Mark as house captain
                </label>

                <label className="kcl-sm flex cursor-pointer items-center gap-3 text-[#F5F3EE]">
                  <input
                    type="checkbox"
                    checked={rollCallConfirmed}
                    onChange={(event) => setRollCallConfirmed(event.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-[#C9A45C]"
                  />
                  Roll call confirmed
                </label>
              </div>

              <fieldset className="flex flex-col gap-2.5">
                <legend className="kcl-sm font-medium text-[#F5F3EE]">
                  House placement
                </legend>
                <label className="kcl-sm mt-1 flex cursor-pointer items-center gap-3 text-[#A8A49B]">
                  <input
                    type="radio"
                    name="add-assign-mode"
                    value="unassigned"
                    checked={addAssignMode === 'unassigned'}
                    onChange={() => setAddAssignMode('unassigned')}
                    className="h-4 w-4 cursor-pointer accent-[#C9A45C]"
                  />
                  <span className={addAssignMode === 'unassigned' ? 'text-[#F5F3EE]' : ''}>
                    Leave unassigned
                  </span>
                </label>
                <label className="kcl-sm flex cursor-pointer items-center gap-3 text-[#A8A49B]">
                  <input
                    type="radio"
                    name="add-assign-mode"
                    value="auto"
                    checked={addAssignMode === 'auto'}
                    onChange={() => setAddAssignMode('auto')}
                    className="h-4 w-4 cursor-pointer accent-[#C9A45C]"
                  />
                  <span className={addAssignMode === 'auto' ? 'text-[#F5F3EE]' : ''}>
                    Auto-assign randomly (even-ish)
                  </span>
                </label>
              </fieldset>

              <div className="pt-2">
                <button
                  type="submit"
                  className="kcl-sm kcl-transition-colors w-full cursor-pointer rounded-full border border-[#C9A45C]/80 bg-[#C9A45C]/16 px-6 py-2.5 font-medium text-[#F5F3EE] hover:border-[#C9A45C] hover:bg-[#C9A45C]/26 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
                >
                  Add player
                </button>
              </div>

              {addFeedback ? (
                <p className="kcl-sm flex items-center gap-2 text-[#C9A45C]">
                  <Check size={14} strokeWidth={1.8} />
                  {addFeedback}
                </p>
              ) : null}
            </form>
          ) : null}

          {activeTab === 'import' ? (
            <div className="flex flex-col gap-6">
              <div>
                <label
                  htmlFor="bulk-import-textarea"
                  className="kcl-sm block font-medium text-[#F5F3EE]"
                >
                  Paste roll call or spreadsheet rows
                </label>
                <p className="kcl-sm mt-1 text-[#A8A49B]">
                  Supports numbered WhatsApp roll calls and TSV or CSV rows. Duplicates are matched conservatively by ID or exact name tokens.
                </p>
                <textarea
                  id="bulk-import-textarea"
                  rows={6}
                  value={importText}
                  onChange={(event) => handleImportTextChange(event.target.value)}
                  placeholder={'1. Kasun Perera (GM, 2 slots) ✅\n2. Nethmi Silva'}
                  className="kcl-sm kcl-transition-colors mt-3 w-full rounded-lg border border-[rgba(245,243,238,0.16)] bg-[#10131B] p-3.5 text-[#F5F3EE] placeholder:text-[#A8A49B]/55 focus:border-[#C9A45C] focus:outline-none"
                />
              </div>

              {parsedCandidates.length > 0 ? (
                <div className="flex flex-col gap-6">
                  {groupedImport.fresh.length > 0 ? (
                    <div>
                      <h3 className="kcl-sm font-medium text-[#F5F3EE]">
                        New ({groupedImport.fresh.length})
                      </h3>
                      <div className="mt-2 divide-y divide-[rgba(245,243,238,0.08)] border-y border-[rgba(245,243,238,0.1)]">
                        {groupedImport.fresh.map(({ index, item }) => {
                          const included = !skippedNewIndices.has(index);
                          return (
                            <label
                              key={`${index}-${item.name}`}
                              className="flex cursor-pointer items-start justify-between gap-3 py-3"
                            >
                              <div className="flex items-start gap-3">
                                <input
                                  type="checkbox"
                                  checked={included}
                                  onChange={() => toggleNewIndex(index)}
                                  className="mt-1 h-4 w-4 cursor-pointer accent-[#C9A45C]"
                                />
                                <div>
                                  <p className="kcl-sm text-[#F5F3EE]">
                                    {item.name}
                                    {item.isCaptain ? (
                                      <span className="ml-2 text-[#C9A45C]">
                                        Captain
                                      </span>
                                    ) : null}
                                  </p>
                                  <p className="kcl-sm tabular-nums text-[#A8A49B]">
                                    {item.status}, {item.slots}{' '}
                                    {item.slots === 1 ? 'slot' : 'slots'}
                                    {item.rollCallConfirmed ? ', Roll call confirmed' : ''}
                                  </p>
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {groupedImport.duplicates.length > 0 ? (
                    <div>
                      <h3 className="kcl-sm font-medium text-[#F5F3EE]">
                        Duplicate (merge) ({groupedImport.duplicates.length})
                      </h3>
                      <div className="mt-2 divide-y divide-[rgba(245,243,238,0.08)] border-y border-[rgba(245,243,238,0.1)]">
                        {groupedImport.duplicates.map(({ index, item }) => {
                          const matched = item.matchedPlayerId
                            ? playerById.get(item.matchedPlayerId)
                            : null;
                          return (
                            <div key={`${index}-${item.rawText}`} className="py-3">
                              <p className="kcl-sm text-[#F5F3EE]">{item.name}</p>
                              <p className="kcl-sm mt-0.5 text-[#A8A49B]">
                                {matched
                                  ? `Matches ${matched.id} (${matched.name})`
                                  : item.reason ?? 'Repeated entry inside pasted batch'}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {groupedImport.ambiguous.length > 0 ? (
                    <div>
                      <h3 className="kcl-sm font-medium text-[#C9A45C]">
                        Ambiguous (select match) ({groupedImport.ambiguous.length})
                      </h3>
                      <div className="mt-2 divide-y divide-[rgba(245,243,238,0.08)] border-y border-[rgba(245,243,238,0.1)]">
                        {groupedImport.ambiguous.map(({ index, item }) => (
                          <div key={`${index}-${item.rawText}`} className="py-3">
                            <p className="kcl-sm text-[#F5F3EE]">{item.name}</p>
                            {item.reason ? (
                              <p className="kcl-sm mt-0.5 text-[#A8A49B]">
                                {item.reason}
                              </p>
                            ) : null}
                            <select
                              aria-label={`Resolve ambiguous import for ${item.name}`}
                              value={ambiguousChoices[index] ?? 'skip'}
                              onChange={(event) => {
                                const val = event.target.value;
                                setAmbiguousChoices((prev) => ({
                                  ...prev,
                                  [index]: val,
                                }));
                              }}
                              className="kcl-sm mt-2 w-full cursor-pointer rounded-md border border-[rgba(245,243,238,0.18)] bg-[#10131B] px-3 py-1.5 text-[#F5F3EE] focus:border-[#C9A45C] focus:outline-none"
                            >
                              <option value="skip">Skip this line</option>
                              <option value="new">Add as new player</option>
                              {(item.candidateIds ?? []).map((cid) => {
                                const candidate = playerById.get(cid);
                                return (
                                  <option key={cid} value={cid}>
                                    Merge roll call with {cid}
                                    {candidate ? ` (${candidate.name})` : ''}
                                  </option>
                                );
                              })}
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="flex flex-col gap-3 border-t border-[rgba(245,243,238,0.1)] pt-5">
                <label className="kcl-sm flex cursor-pointer items-center gap-3 text-[#F5F3EE]">
                  <input
                    type="checkbox"
                    checked={updateMatchedRollCall}
                    onChange={(event) =>
                      setUpdateMatchedRollCall(event.target.checked)
                    }
                    className="h-4 w-4 cursor-pointer accent-[#C9A45C]"
                  />
                  Update roll call confirmation for matched duplicates
                </label>

                <fieldset className="mt-2 flex flex-col gap-2">
                  <legend className="kcl-sm font-medium text-[#F5F3EE]">
                    Assignment for newly imported players
                  </legend>
                  <label className="kcl-sm mt-1 flex cursor-pointer items-center gap-3 text-[#A8A49B]">
                    <input
                      type="radio"
                      name="import-assign-mode"
                      value="unassigned"
                      checked={importAssignMode === 'unassigned'}
                      onChange={() => setImportAssignMode('unassigned')}
                      className="h-4 w-4 cursor-pointer accent-[#C9A45C]"
                    />
                    <span className={importAssignMode === 'unassigned' ? 'text-[#F5F3EE]' : ''}>
                      Leave unassigned
                    </span>
                  </label>
                  <label className="kcl-sm flex cursor-pointer items-center gap-3 text-[#A8A49B]">
                    <input
                      type="radio"
                      name="import-assign-mode"
                      value="auto"
                      checked={importAssignMode === 'auto'}
                      onChange={() => setImportAssignMode('auto')}
                      className="h-4 w-4 cursor-pointer accent-[#C9A45C]"
                    />
                    <span className={importAssignMode === 'auto' ? 'text-[#F5F3EE]' : ''}>
                      Auto-assign randomly (keep houses even-ish)
                    </span>
                  </label>
                </fieldset>

                <button
                  type="button"
                  disabled={parsedCandidates.length === 0 || pendingCommitCount === 0}
                  onClick={handleCommitImport}
                  className="kcl-sm kcl-transition-colors mt-3 w-full cursor-pointer rounded-full border border-[#C9A45C]/80 bg-[#C9A45C]/16 px-6 py-2.5 font-medium text-[#F5F3EE] hover:border-[#C9A45C] hover:bg-[#C9A45C]/26 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
                >
                  {pendingCommitCount > 0
                    ? `Commit ${pendingCommitCount} ${pendingCommitCount === 1 ? 'change' : 'changes'}`
                    : 'Commit import'}
                </button>
              </div>

              {importFeedback ? (
                <p className="kcl-sm flex items-center gap-2 text-[#C9A45C]">
                  <Check size={14} strokeWidth={1.8} />
                  {importFeedback}
                </p>
              ) : null}
            </div>
          ) : null}

          {activeTab === 'draft' ? (
            <div className="flex flex-col gap-8">
              <div>
                <h3 className="font-display text-[1.35rem] font-normal text-[#F5F3EE]">
                  Random Even-ish Draft
                </h3>
                <p className="kcl-sm mt-1.5 text-[#A8A49B]">
                  Balances player counts, total slots, and GM/Prospect split across all four houses while keeping every house assignment fair.
                </p>

                <dl className="mt-4 grid grid-cols-3 gap-4 border-y border-[rgba(245,243,238,0.08)] py-3.5">
                  <div>
                    <dt className="kcl-sm text-[#A8A49B]">Assigned</dt>
                    <dd className="kcl-body tabular-nums text-[#F5F3EE]">
                      {stats.assignedPlayers}
                    </dd>
                  </div>
                  <div>
                    <dt className="kcl-sm text-[#A8A49B]">Unassigned</dt>
                    <dd className="kcl-body tabular-nums text-[#F5F3EE]">
                      {stats.unassignedPlayers}
                    </dd>
                  </div>
                  <div>
                    <dt className="kcl-sm text-[#A8A49B]">Captains</dt>
                    <dd className="kcl-body tabular-nums text-[#C9A45C]">
                      {stats.captainCount}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-col gap-3">
                  <label className="kcl-sm flex cursor-pointer items-center gap-3 text-[#F5F3EE]">
                    <input
                      type="checkbox"
                      checked={keepExisting}
                      onChange={(event) => setKeepExisting(event.target.checked)}
                      className="h-4 w-4 cursor-pointer accent-[#C9A45C]"
                    />
                    Keep existing assignments
                  </label>
                  <label className="kcl-sm flex cursor-pointer items-center gap-3 text-[#F5F3EE]">
                    <input
                      type="checkbox"
                      checked={assignCaptainsFirst}
                      onChange={(event) =>
                        setAssignCaptainsFirst(event.target.checked)
                      }
                      className="h-4 w-4 cursor-pointer accent-[#C9A45C]"
                    />
                    Assign 1 captain per house first
                  </label>
                </div>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onRunDraft({
                        keepExistingAssignments: keepExisting,
                        assignCaptainsFirst,
                      })
                    }
                    className="kcl-sm kcl-transition-colors inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#C9A45C]/80 bg-[#C9A45C]/16 px-6 py-2.5 font-medium text-[#F5F3EE] hover:border-[#C9A45C] hover:bg-[#C9A45C]/26 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
                  >
                    <Shuffle size={14} strokeWidth={1.6} />
                    Run random draft
                  </button>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (confirmUnassign) {
                          onUnassignAll();
                          setConfirmUnassign(false);
                        } else {
                          setConfirmUnassign(true);
                          setConfirmReset(false);
                        }
                      }}
                      onBlur={() => setConfirmUnassign(false)}
                      className={`kcl-sm kcl-transition-colors cursor-pointer rounded-full border px-4 py-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C] ${
                        confirmUnassign
                          ? 'border-[#9B2230] bg-[#5A121C] text-[#F5F3EE]'
                          : 'border-[rgba(245,243,238,0.16)] text-[#A8A49B] hover:border-[rgba(245,243,238,0.3)] hover:text-[#F5F3EE]'
                      }`}
                    >
                      {confirmUnassign ? 'Confirm unassign' : 'Unassign all'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (confirmReset) {
                          onResetToSeed();
                          setConfirmReset(false);
                        } else {
                          setConfirmReset(true);
                          setConfirmUnassign(false);
                        }
                      }}
                      onBlur={() => setConfirmReset(false)}
                      className={`kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 py-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C] ${
                        confirmReset
                          ? 'border-[#9B2230] bg-[#5A121C] text-[#F5F3EE]'
                          : 'border-[rgba(245,243,238,0.16)] text-[#A8A49B] hover:border-[rgba(245,243,238,0.3)] hover:text-[#F5F3EE]'
                      }`}
                    >
                      <RotateCcw size={13} strokeWidth={1.6} />
                      {confirmReset ? 'Confirm reset' : 'Reset seed'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-[rgba(245,243,238,0.1)] pt-7">
                <h3 className="font-display text-[1.35rem] font-normal text-[#F5F3EE]">
                  House 3D Bust Previews
                </h3>
                <p className="kcl-sm mt-1.5 text-[#A8A49B]">
                  Drop a local .glb or .gltf sculpture to preview it live across the hero stage and house orbit arc. Files stay in your browser session only.
                </p>

                <div className="mt-4 divide-y divide-[rgba(245,243,238,0.08)] border-y border-[rgba(245,243,238,0.1)]">
                  {houses.map((house) => {
                    const hasOverride = Boolean(modelOverrides[house.id]);
                    const fileName = modelFileNames[house.id];
                    const isDraggingOver = dragHouseId === house.id;

                    return (
                      <div key={house.id} className="py-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div>
                            <p className="kcl-body font-medium text-[#F5F3EE]">
                              {house.name}
                            </p>
                            <p className="kcl-sm text-[#A8A49B]">
                              {hasOverride
                                ? `Previewing ${fileName ?? 'local model'}`
                                : 'Procedural marble sculpture active'}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCopyHousePrompt(house)}
                            className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-1.5 text-[#A8A49B] hover:text-[#C9A45C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
                          >
                            {copiedHouseId === house.id ? (
                              <>
                                <Check size={13} strokeWidth={1.7} className="text-[#C9A45C]" />
                                Copied prompt
                              </>
                            ) : (
                              <>
                                <Copy size={13} strokeWidth={1.6} />
                                Copy prompt
                              </>
                            )}
                          </button>
                        </div>

                        <div
                          onDragOver={(event) => {
                            event.preventDefault();
                            setDragHouseId(house.id);
                          }}
                          onDragLeave={() => setDragHouseId(null)}
                          onDrop={(event) => handleDrop(house.id, event)}
                          className={`kcl-transition-colors mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed px-3.5 py-3 ${
                            isDraggingOver
                              ? 'border-[#C9A45C] bg-[#C9A45C]/10'
                              : 'border-[rgba(245,243,238,0.18)] bg-[#10131B]/60'
                          }`}
                        >
                          <input
                            ref={(node) => {
                              fileInputRefs.current[house.id] = node;
                            }}
                            type="file"
                            accept=".glb,.gltf"
                            className="hidden"
                            onChange={(event) => {
                              handleFileSelection(house.id, event.target.files);
                              event.target.value = '';
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => fileInputRefs.current[house.id]?.click()}
                            className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-2 text-[#F5F3EE] hover:text-[#C9A45C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C9A45C]"
                          >
                            <Upload size={14} strokeWidth={1.6} />
                            Drop or choose .glb / .gltf
                          </button>

                          {hasOverride ? (
                            <button
                              type="button"
                              onClick={() => onClearHouseModel(house.id)}
                              className="kcl-sm kcl-transition-colors cursor-pointer text-[#A8A49B] underline decoration-[rgba(245,243,238,0.22)] underline-offset-4 hover:text-[#F5F3EE] hover:decoration-[#C9A45C]"
                            >
                              Clear preview
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

export default ManageDrawer;
