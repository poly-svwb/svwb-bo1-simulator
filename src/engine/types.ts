export type PlayerType = 'expert' | 'beginner_intermediate' | 'fan';
export type CorrectionMode = 'none' | 'target_winrate_calibration';

export const PLAYER_TYPE_LABELS: Record<PlayerType, string> = {
  expert: '上級者',
  beginner_intermediate: '初心者/中級者',
  fan: 'ファンデッカー',
};

export interface CalibrationSettings {
  classRatingStrength: number;
  usageStrength: number;
  manualBiasStrength: number;
  sampleShrinkageEnabled: boolean;
  priorGames: number;
  epsilonUsage: number;
  learningRate: number;
  maxIterations: number;
  tolerance: number;
  minWinrateClip: number;
  maxWinrateClip: number;
}

export const defaultCalibrationSettings: CalibrationSettings = {
  classRatingStrength: 1.0,
  usageStrength: 0.10,
  manualBiasStrength: 1.0,
  sampleShrinkageEnabled: true,
  priorGames: 100.0,
  epsilonUsage: 0.001,
  learningRate: 0.2,
  maxIterations: 300,
  tolerance: 0.0001,
  minWinrateClip: 0.01,
  maxWinrateClip: 0.99,
};

export interface Deck {
  id: string;
  name: string;
  className: string;
  isBeginnerRestricted: boolean;
  ratingContributionWeight: number;
  manualDeckBias: number;
  usageRate: number;
  overallUsageRate: number;
  usageWithinClass: number;
}

// idx1 < idx2 always
export interface DeckPair {
  idx1: number;
  idx2: number;
}

export type PairKey = string; // "${idx1},${idx2}"

export function makePair(a: number, b: number): DeckPair {
  return { idx1: Math.min(a, b), idx2: Math.max(a, b) };
}

export function pairKey(p: DeckPair): PairKey {
  return `${p.idx1},${p.idx2}`;
}

export function keyToPair(k: PairKey): DeckPair {
  const [a, b] = k.split(',').map(Number);
  return { idx1: a, idx2: b };
}

export type MetaDist = Map<PairKey, number>;

export interface PlayerTypeRatios {
  expert: number;
  beginner_intermediate: number;
  fan: number;
}

export interface PlayerSkillConfig {
  expert: number;
  fan: number;
  beginner_intermediate: number;
}

export function btStrength(skill: PlayerSkillConfig, type: PlayerType): number {
  const wr = skill[type];
  const c = Math.max(1e-9, Math.min(1.0 - 1e-9, wr));
  return c / (1.0 - c);
}

export interface TournamentConfig {
  correctionMode: CorrectionMode;
  qreTemperature: number;
  ratingCorrectionEnabled: boolean;
  calibration: CalibrationSettings;
}

export interface GameConfig {
  id: string;
  name: string;
  decks: Deck[];
  winRateGeneral: number[][];
  winRateSelf: number[][];
  playerTypeRatios: PlayerTypeRatios;
  playerSkill: PlayerSkillConfig;
  tournament: TournamentConfig;
  classRatingBorders: Record<string, number>;
  gamesGeneral: number[][];
}

export interface MetaSummaryPairEntry {
  pair: DeckPair;
  probability: number;
  deck1Name: string;
  deck2Name: string;
  class1Name: string;
  class2Name: string;
}

export interface MetaSummaryDeckEntry {
  name: string;
  className: string;
  usage: number;
}

export interface MetaSummaryClassEntry {
  className: string;
  usage: number;
}

export interface MetaSummary {
  pairs: MetaSummaryPairEntry[];
  decks: MetaSummaryDeckEntry[];
  classes: MetaSummaryClassEntry[];
  converged: boolean;
  finalL1: number;
}

export interface MetaEstimationResult {
  meta: MetaDist;
  summary: MetaSummary;
  typeDistribution: Partial<Record<PlayerType, [DeckPair, number][]>>;
}

export interface PairScore {
  pair: DeckPair;
  deck1Name: string;
  deck2Name: string;
  expectedWR: number;
  rank: number;
}

export interface CalibrationResult {
  calibratedMatrix: number[][];
  deckExpectedWinrate: number[];
  converged: boolean;
}
