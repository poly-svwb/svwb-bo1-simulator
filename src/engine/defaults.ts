import { Deck, GameConfig, defaultCalibrationSettings } from './types';
import { v4 as uuidv4 } from './uuid';

export function makeDefaultDecks(): Deck[] {
  const make = (name: string, className: string, isBeginnerRestricted: boolean, overallUsageRate: number): Deck => ({
    id: uuidv4(),
    name,
    className,
    isBeginnerRestricted,
    ratingContributionWeight: 1.0,
    manualDeckBias: 0.0,
    usageRate: 0.0,
    overallUsageRate,
    usageWithinClass: 0.0,
  });

  return [
    make('連携',      'ロイヤル',   false, 0.10),
    make('進化エルフ', 'エルフ',     false, 0.20),
    make('秘術',      'ウィッチ',   false, 0.05),
    make('ランプ',    'ドラゴン',   false, 0.15),
    make('アミュレット','ビショップ', true,  0.05),
    make('クレスト',  'ビショップ', false, 0.05),
    make('破壊',      'ネメシス',   false, 0.10),
    make('ミルティオ', 'ナイトメア', false, 0.20),
    make('進化メア',  'ナイトメア', false, 0.10),
  ];
}

// 行=自分、列=相手。デッキ順: 連携, 進化エルフ, 秘術, ランプ, アミュレット, クレスト, 破壊, ミルティオ, 進化メア
export const defaultWR: number[][] = [
  [0.50, 0.60, 0.60, 0.30, 0.40, 0.50, 0.50, 0.50, 0.40], // 連携
  [0.40, 0.50, 0.60, 0.50, 0.60, 0.60, 0.70, 0.50, 0.40], // 進化エルフ
  [0.40, 0.40, 0.50, 0.50, 0.40, 0.40, 0.40, 0.40, 0.50], // 秘術
  [0.70, 0.50, 0.50, 0.50, 0.60, 0.20, 0.60, 0.20, 0.60], // ランプ
  [0.60, 0.40, 0.60, 0.40, 0.50, 0.50, 0.30, 0.60, 0.60], // アミュレット
  [0.50, 0.40, 0.60, 0.80, 0.50, 0.50, 0.30, 0.50, 0.60], // クレスト
  [0.50, 0.30, 0.60, 0.40, 0.70, 0.70, 0.50, 0.40, 0.40], // 破壊
  [0.50, 0.50, 0.60, 0.80, 0.40, 0.50, 0.60, 0.50, 0.60], // ミルティオ
  [0.60, 0.60, 0.50, 0.40, 0.40, 0.40, 0.60, 0.40, 0.50], // 進化メア
];

export function makeDefaultConfig(): GameConfig {
  const decks = makeDefaultDecks();
  const wr = defaultWR.map(row => [...row]);
  return {
    id: uuidv4(),
    name: 'マイ設定',
    decks,
    winRateGeneral: wr,
    winRateSelf: wr.map(row => [...row]),
    playerTypeRatios: { expert: 0.40, beginner_intermediate: 0.30, fan: 0.30 },
    playerSkill: { expert: 0.60, fan: 0.50, beginner_intermediate: 0.40 },
    tournament: {
      correctionMode: 'target_winrate_calibration',
      qreTemperature: 0.05,
      ratingCorrectionEnabled: true,
      calibration: defaultCalibrationSettings,
    },
    classRatingBorders: {
      ロイヤル:   1910,
      エルフ:     1952,
      ウィッチ:   1859,
      ドラゴン:   1921,
      ビショップ: 1923,
      ネメシス:   1913,
      ナイトメア: 2010,
    },
    gamesGeneral: [],
  };
}

export function resizeMatrix(mat: number[][], n: number): number[][] {
  let m = mat.map(row => {
    const r = [...row];
    while (r.length < n) r.push(0.5);
    return r.slice(0, n);
  });
  while (m.length < n) m.push(Array(n).fill(0.5));
  return m.slice(0, n);
}

export function resizeConfig(config: GameConfig): GameConfig {
  const n = config.decks.length;
  return {
    ...config,
    winRateGeneral: resizeMatrix(config.winRateGeneral, n),
    winRateSelf: resizeMatrix(config.winRateSelf, n),
    gamesGeneral: config.gamesGeneral.length > 0 ? resizeMatrix(config.gamesGeneral, n) : [],
  };
}

export function computeDecksWithUsageWithinClass(decks: Deck[]): Deck[] {
  const classUsageTotal: Record<string, number> = {};
  const classWeightTotal: Record<string, number> = {};
  for (const d of decks) {
    classUsageTotal[d.className] = (classUsageTotal[d.className] ?? 0) + d.overallUsageRate;
    classWeightTotal[d.className] = (classWeightTotal[d.className] ?? 0) + d.ratingContributionWeight;
  }
  return decks.map(d => {
    const usageTotal = classUsageTotal[d.className] ?? 0;
    let usageWithinClass: number;
    if (usageTotal > 0) {
      usageWithinClass = d.overallUsageRate / usageTotal;
    } else {
      const weightTotal = classWeightTotal[d.className] ?? 0;
      usageWithinClass = weightTotal > 0 ? d.ratingContributionWeight / weightTotal : 0;
    }
    return { ...d, usageWithinClass };
  });
}
