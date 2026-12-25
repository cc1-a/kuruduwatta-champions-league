export type HouseId = 'invictus' | 'virtus' | 'gloria' | 'fortuna';

export type PlayerStatus = 'GM' | 'Prospect';

export interface Player {
  id: string;
  name: string;
  status: PlayerStatus;
  slots: number;
  house: HouseId | null;
  isCaptain: boolean;
  isViceCaptain?: boolean;
  rollCallConfirmed: boolean;
  reviewNote?: string;
  createdAt?: string;
}

export interface HouseMeta {
  id: HouseId;
  name: string;
  latinMeaning: string;
  shortTag: string;
  deityInspiration: string;
  accentHex: string;
  auraRgba: string;
  marbleTint: string;
  metalHex: string;
  modelPath: string;
  description: string;
  bustPrompt: string;
}

export interface SportEvent {
  id: string;
  name: string;
  dayLabel: string;
  dateLabel: string;
  track: 'Team Sport' | 'Individual & Racket' | 'E-Sports' | 'Athletics Finale';
  venueTarget: string;
  formatSummary: string;
  pointsSummary: string;
  highlight: string;
}

export interface ConductRule {
  tier: string;
  deduction: string;
  description: string;
}

export interface BalanceStats {
  totalPlayers: number;
  totalSlots: number;
  assignedPlayers: number;
  unassignedPlayers: number;
  gmCount: number;
  prospectCount: number;
  captainCount: number;
  viceCaptainCount: number;
  byHouse: Record<
    HouseId,
    {
      players: number;
      slots: number;
      gm: number;
      prospect: number;
      captains: number;
      viceCaptains: number;
    }
  >;
}

export interface ImportCandidate {
  rawText: string;
  name: string;
  status: PlayerStatus;
  slots: number;
  isCaptain: boolean;
  rollCallConfirmed: boolean;
  kind: 'new' | 'duplicate' | 'ambiguous';
  matchedPlayerId?: string;
  candidateIds?: string[];
  reason?: string;
}

export interface DraftOptions {
  keepExistingAssignments: boolean;
  assignCaptainsFirst: boolean;
  seed?: number;
}
