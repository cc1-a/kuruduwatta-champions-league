import type { ConductRule, HouseId, HouseMeta, SportEvent } from '../types/kcl';

export interface ScoringTrack {
  id: string;
  title: string;
  subtitle: string;
  entries: Array<{ label: string; points: string }>;
  note: string;
}

export const HOUSE_ORDER: HouseId[] = ['invictus', 'virtus', 'gloria', 'fortuna'];

export const HOUSES: HouseMeta[] = [
  {
    id: 'invictus',
    name: 'Invictus',
    latinMeaning: 'Unconquered',
    shortTag: 'Crimson & Marble',
    deityInspiration: 'Ares / Mars',
    accentHex: '#9B2230',
    auraRgba: 'rgba(155, 34, 48, 0.38)',
    marbleTint: '#EAE5DF',
    metalHex: '#B83442',
    modelPath: '/models/invictus.glb',
    description:
      'Built on relentless resolve and composure under pressure. Invictus commands the arena through discipline, sharp tactical execution, and unyielding grit.',
    bustPrompt:
      'Neoclassical Greco-Roman museum marble bust of an unconquered warrior deity, sculpted Carrara marble head and draped chlamys shoulders on a turned circular stone pedestal, carved deep crimson (#9B2230) and burnished bronze inlaid chest fracture seam, subtle studio rim lighting, clean isolated head-and-shoulders topology facing forward, PBR albedo/normal/roughness maps, under 40k triangles, origin centered at pedestal base, GLB format, no background floor plane.',
  },
  {
    id: 'virtus',
    name: 'Virtus',
    latinMeaning: 'Courage & Bravery',
    shortTag: 'Antique Gold',
    deityInspiration: 'Athena / Minerva',
    accentHex: '#B88A44',
    auraRgba: 'rgba(184, 138, 68, 0.36)',
    marbleTint: '#EFEAE0',
    metalHex: '#C9A45C',
    modelPath: '/models/virtus.glb',
    description:
      'Guided by principle, teamwork, and fearless leadership. Virtus rewards athletes who elevate every teammate and compete with honor from opening whistle to finale.',
    bustPrompt:
      'Neoclassical Greco-Roman museum marble bust representing courage and strategic wisdom, sculpted warm ivory Carrara marble wearing a minimalist classical laurel crown and draped toga over the chest, inlaid molten antique gold (#B88A44) kintsugi vein along the collar, resting on a turned circular plinth, crisp carved curls visible from all 360 degrees, PBR textures, under 40k triangles, origin centered at base, GLB export, isolated subject.',
  },
  {
    id: 'gloria',
    name: 'Gloria',
    latinMeaning: 'Glory',
    shortTag: 'Silver & Stone',
    deityInspiration: 'Apollo / Nike',
    accentHex: '#C8CCD4',
    auraRgba: 'rgba(200, 204, 212, 0.3)',
    marbleTint: '#ECEEF2',
    metalHex: '#D8DCE4',
    modelPath: '/models/gloria.glb',
    description:
      'Driven by precision, speed, and championship poise. Gloria chases spotless performances across every fixture, turning quiet preparation into lasting recognition.',
    bustPrompt:
      'Neoclassical Greco-Roman museum marble bust embodying victory and poise, cool alabaster Carrara marble sculpture with symmetrical classical locks and pleated mantle, fine brushed platinum-silver (#C8CCD4) geometric inlay across the sternum, mounted on a minimalist circular stone pedestal, clean 360-degree silhouette, PBR metallic/roughness workflow, under 40k triangles, origin at pedestal bottom center, GLB format, no background scenery.',
  },
  {
    id: 'fortuna',
    name: 'Fortuna',
    latinMeaning: 'Luck & Fortune',
    shortTag: 'Emerald & Brass',
    deityInspiration: 'Fortuna / Tyche',
    accentHex: '#2E6F5E',
    auraRgba: 'rgba(46, 111, 94, 0.36)',
    marbleTint: '#E5ECE9',
    metalHex: '#46927E',
    modelPath: '/models/fortuna.glb',
    description:
      'Sharp instinct paired with calm adaptability. Fortuna thrives in momentum swings, seizing decisive breaks when the margin between houses is razor thin.',
    bustPrompt:
      'Neoclassical Greco-Roman museum marble bust inspired by Fortuna, sculpted pale grey-veined marble head with classical braided crest and draped shoulders on a turned circular pedestal, inlaid deep emerald-verdigris (#2E6F5E) and brushed brass seam glowing softly at the heart, smooth studio-ready 360-degree geometry, PBR albedo/normal/roughness maps, under 40k triangles, pivot centered at base, GLB export, isolated subject.',
  },
];

export const SPORT_EVENTS: SportEvent[] = [
  {
    id: 'esports',
    name: 'E-Sports',
    dayLabel: 'Friday',
    dateLabel: 'Fri Dec 18',
    track: 'E-Sports',
    venueTarget: 'Club Gaming Lounge / Hybrid Setup',
    formatSummary: 'House-seeded bracket across designated competitive titles.',
    pointsSummary: '1st: 60 | 2nd: 40 | 3rd: 25 | 4th: 10',
    highlight: 'Opening night fixture setting early standings ahead of the weekend.',
  },
  {
    id: 'indoor-cricket',
    name: 'Indoor Cricket',
    dayLabel: 'Saturday',
    dateLabel: 'Sat Dec 19',
    track: 'Team Sport',
    venueTarget: 'Indoor Cricket Arena',
    formatSummary: 'Fast-format inter-house squads, league stage into knockout final.',
    pointsSummary: '1st: 100 | 2nd: 70 | 3rd: 45 | 4th: 20',
    highlight: 'High-tempo team fixture carrying major weekend championship weight.',
  },
  {
    id: 'futsal',
    name: 'Futsal',
    dayLabel: 'Saturday',
    dateLabel: 'Sat Dec 19',
    track: 'Team Sport',
    venueTarget: 'Indoor Futsal Court',
    formatSummary: '5-a-side tactical house matches with rolling substitutions.',
    pointsSummary: '1st: 100 | 2nd: 70 | 3rd: 45 | 4th: 20',
    highlight: 'Flagship turf-free showdown built around quick movement and flair.',
  },
  {
    id: 'tap-rugby',
    name: 'Tap Rugby',
    dayLabel: 'Saturday',
    dateLabel: 'Sat Dec 19',
    track: 'Team Sport',
    venueTarget: 'Main Turf / Court Pitch',
    formatSummary: 'Mixed-pace non-contact inter-house tournament with tight turnaround.',
    pointsSummary: '1st: 100 | 2nd: 70 | 3rd: 45 | 4th: 20',
    highlight: 'Endurance, spacing, and crisp captain-led transitions under pressure.',
  },
  {
    id: 'badminton',
    name: 'Badminton',
    dayLabel: 'Sunday',
    dateLabel: 'Sun Dec 20',
    track: 'Individual & Racket',
    venueTarget: 'Indoor Badminton Courts',
    formatSummary: 'Singles and doubles draws with seeded inter-house matchups.',
    pointsSummary: '1st: 60 | 2nd: 40 | 3rd: 25 | 4th: 10',
    highlight: 'Precision rallies rewarding depth across both GMs and Prospects.',
  },
  {
    id: 'table-tennis',
    name: 'Table Tennis',
    dayLabel: 'Sunday',
    dateLabel: 'Sun Dec 20',
    track: 'Individual & Racket',
    venueTarget: 'Club Indoor Hall',
    formatSummary: 'Best-of-set knockout ties featuring singles and house pairings.',
    pointsSummary: '1st: 60 | 2nd: 40 | 3rd: 25 | 4th: 10',
    highlight: 'Lightning reflexes and clutch service games in close house ties.',
  },
  {
    id: 'athletics-finale',
    name: 'Athletics Day & Night After-Party',
    dayLabel: 'Week 4 Finale',
    dateLabel: 'Week 4',
    track: 'Athletics Finale',
    venueTarget: 'Track Venue & Finale Grounds',
    formatSummary: 'Full-club track and relay finale followed by awards and after-party.',
    pointsSummary: 'Championship finale points plus participation bonuses',
    highlight: 'Crowning moment of KCL where the inaugural House Cup is lifted.',
  },
];

export const SCORING_TRACKS: ScoringTrack[] = [
  {
    id: 'team-sports',
    title: 'Team Sports',
    subtitle: 'Indoor Cricket, Futsal, Tap Rugby',
    entries: [
      { label: '1st Place', points: '100 pts' },
      { label: '2nd Place', points: '70 pts' },
      { label: '3rd Place', points: '45 pts' },
      { label: '4th Place', points: '20 pts' },
    ],
    note: 'Core weekend multipliers that shape the overall championship race.',
  },
  {
    id: 'individual-racket-esports',
    title: 'Individual, Racket & E-Sports',
    subtitle: 'Badminton, Table Tennis, E-Sports',
    entries: [
      { label: '1st Place', points: '60 pts' },
      { label: '2nd Place', points: '40 pts' },
      { label: '3rd Place', points: '25 pts' },
      { label: '4th Place', points: '10 pts' },
    ],
    note: 'Rewards specialist depth across every roster tier and weekend session.',
  },
  {
    id: 'participation',
    title: 'Participation Points',
    subtitle: 'Attendance, Check-In & Fixture Fulfillment',
    entries: [
      { label: 'Verified Roll Call & Check-In', points: 'House bonus' },
      { label: 'Full-Squad Fixture Turnout', points: 'Per event' },
      { label: 'Zero Forfeits Bonus', points: 'Season award' },
    ],
    note: 'Every confirmed member who shows up and competes adds measurable value to their house.',
  },
];

export const CONDUCT_RULES: ConductRule[] = [
  {
    tier: 'Captain-Only Protocol',
    deduction: 'Mandatory',
    description:
      'Only the four official house captains may speak to referees, contest a ruling, or lodge a fixture appeal. Unauthorized arguments from non-captains trigger an immediate review.',
  },
  {
    tier: 'Minor Infraction',
    deduction: '-3 pts',
    description:
      'Late squad check-in, minor equipment delay, or unauthorized sidetrack coaching after an official warning.',
  },
  {
    tier: 'Major Infraction',
    deduction: '-10 pts',
    description:
      'Persistent dissent toward officials, unsportsmanlike conduct, repeated breach of the Captain-Only rule, or deliberate time-wasting.',
  },
  {
    tier: 'Severe Infraction',
    deduction: '-20 pts',
    description:
      'Physical confrontation, abusive behavior, intentional injury risk, fixture walk-off, or roster manipulation.',
  },
];
