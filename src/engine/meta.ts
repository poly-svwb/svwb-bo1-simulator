import {
  Deck, DeckPair, MetaDist, PlayerType, PairScore,
  MetaEstimationResult, MetaSummary, GameConfig,
  pairKey, makePair,
} from './types';
import {
  legalPairs, availableIndices, softmaxPairs,
  bayesianNashPairWR, computeExpectedWinRate,
} from './deckChoice';
import { computeDecksWithUsageWithinClass } from './defaults';
import { calibrateMatchupMatrix } from './calibration';

const MAX_META_ITERATIONS = 200;

export function computeEffectiveWR(config: GameConfig, isGeneral: boolean): number[][] {
  if (!isGeneral) return config.winRateSelf;
  const raw = config.winRateGeneral;
  if (!config.tournament.ratingCorrectionEnabled) return raw;
  if (config.tournament.correctionMode === 'none') return raw;
  const decks = computeDecksWithUsageWithinClass(config.decks);
  const gm = config.gamesGeneral.length > 0 ? config.gamesGeneral : undefined;
  return calibrateMatchupMatrix(decks, raw, config.classRatingBorders, config.tournament.calibration, gm).calibratedMatrix;
}

export function estimateMeta(
  config: GameConfig,
  effectiveWR: number[][],
  onProgress?: (p: number) => void
): MetaEstimationResult {
  const decks = config.decks;
  const wr = effectiveWR;
  const tc = config.tournament;
  const ratios = config.playerTypeRatios;

  const allLegal = legalPairs(decks);
  if (allLegal.length === 0) {
    return {
      meta: new Map(),
      summary: { pairs: [], decks: [], classes: [], converged: false, finalL1: 0 },
      typeDistribution: {},
    };
  }

  const expertLegal = legalPairs(decks, availableIndices('expert', decks));
  const biLegal     = legalPairs(decks, availableIndices('beginner_intermediate', decks));
  const fanWeights  = decks.map(() => 1.0 / decks.length);

  let avgMeta: MetaDist = new Map(allLegal.map(p => [pairKey(p), 1.0 / allLegal.length]));
  let finalL1 = 0;
  let converged = false;
  const convergenceThresh = 1e-3;
  const plateauWindow = 10;
  const l1History: number[] = [];

  for (let iteration = 0; iteration < MAX_META_ITERATIONS; iteration++) {
    const br: MetaDist = new Map(allLegal.map(p => [pairKey(p), 0.0]));

    if (ratios.expert > 0) {
      for (const [pair, prob] of softmaxPairs(expertLegal, avgMeta, decks, wr, wr, tc.qreTemperature)) {
        const k = pairKey(pair);
        if (br.has(k)) br.set(k, br.get(k)! + ratios.expert * prob);
      }
    }
    if (ratios.beginner_intermediate > 0) {
      for (const [pair, prob] of softmaxPairs(biLegal, avgMeta, decks, wr, wr, tc.qreTemperature)) {
        const k = pairKey(pair);
        if (br.has(k)) br.set(k, br.get(k)! + ratios.beginner_intermediate * prob);
      }
    }
    if (ratios.fan > 0) {
      addFanContribution(br, avgMeta, decks, wr, tc.qreTemperature, ratios.fan, fanWeights);
    }

    let brTotal = 0;
    for (const v of br.values()) brTotal += v;
    if (brTotal > 0) for (const [k, v] of br) br.set(k, v / brTotal);
    else for (const p of allLegal) br.set(pairKey(p), 1 / allLegal.length);

    finalL1 = allLegal.reduce((s, p) => s + Math.abs((br.get(pairKey(p)) ?? 0) - (avgMeta.get(pairKey(p)) ?? 0)), 0);
    l1History.push(finalL1);

    const t = iteration;
    const newAvg: MetaDist = new Map();
    for (const p of allLegal) {
      const k = pairKey(p);
      newAvg.set(k, ((avgMeta.get(k) ?? 0) * t + (br.get(k) ?? 0)) / (t + 1));
    }
    let newTotal = 0;
    for (const v of newAvg.values()) newTotal += v;
    if (newTotal > 0) for (const [k, v] of newAvg) newAvg.set(k, v / newTotal);
    avgMeta = newAvg;

    if (onProgress && (iteration + 1) % 25 === 0) {
      onProgress((iteration + 1) / MAX_META_ITERATIONS);
    }

    if (finalL1 < convergenceThresh) { converged = true; break; }
    if (iteration >= plateauWindow) {
      const prev = l1History[iteration - plateauWindow];
      if (prev > 0 && (prev - finalL1) / prev < 0.02) { converged = true; break; }
    }
  }

  const summary = buildSummary(avgMeta, decks, converged, finalL1);
  const typeDistribution = buildTypeDist(avgMeta, config, wr, fanWeights);

  return { meta: avgMeta, summary, typeDistribution };
}

function addFanContribution(
  br: MetaDist,
  avgMeta: MetaDist,
  decks: Deck[],
  wr: number[][],
  temperature: number,
  fanRatio: number,
  fanWeights: number[]
): void {
  for (let favIdx = 0; favIdx < decks.length; favIdx++) {
    const favWeight = fanWeights[favIdx];
    if (favWeight <= 0) continue;
    const favClass = decks[favIdx].className;
    const secondIndices = decks.map((_, i) => i).filter(i => i !== favIdx && decks[i].className !== favClass);
    if (secondIndices.length === 0) continue;
    const favLegal = secondIndices.map(i => makePair(favIdx, i));
    for (const [pair, prob] of softmaxPairs(favLegal, avgMeta, decks, wr, wr, temperature)) {
      const k = pairKey(pair);
      br.set(k, (br.get(k) ?? 0) + fanRatio * favWeight * prob);
    }
  }
}

function buildSummary(meta: MetaDist, decks: Deck[], converged: boolean, finalL1: number): MetaSummary {
  const deckUsage: Record<string, number> = {};
  const classUsage: Record<string, number> = {};

  for (const [key, prob] of meta) {
    const [i1, i2] = key.split(',').map(Number);
    for (const idx of [i1, i2]) {
      deckUsage[decks[idx].name] = (deckUsage[decks[idx].name] ?? 0) + prob;
      classUsage[decks[idx].className] = (classUsage[decks[idx].className] ?? 0) + prob;
    }
  }

  const sortedPairs = [...meta.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([key, prob]) => {
      const [i1, i2] = key.split(',').map(Number);
      return {
        pair: { idx1: i1, idx2: i2 },
        probability: prob,
        deck1Name: decks[i1].name,
        deck2Name: decks[i2].name,
        class1Name: decks[i1].className,
        class2Name: decks[i2].className,
      };
    });

  const sortedDecks = Object.entries(deckUsage)
    .sort((a, b) => b[1] - a[1])
    .map(([name, usage]) => ({
      name,
      className: decks.find(d => d.name === name)?.className ?? '',
      usage,
    }));

  const sortedClasses = Object.entries(classUsage)
    .sort((a, b) => b[1] - a[1])
    .map(([className, usage]) => ({ className, usage }));

  return { pairs: sortedPairs, decks: sortedDecks, classes: sortedClasses, converged, finalL1 };
}

function buildTypeDist(
  meta: MetaDist,
  config: GameConfig,
  wr: number[][],
  fanWeights: number[]
): Partial<Record<PlayerType, [DeckPair, number][]>> {
  const decks = config.decks;
  const tc = config.tournament;
  const result: Partial<Record<PlayerType, [DeckPair, number][]>> = {};

  for (const ptype of ['expert', 'beginner_intermediate'] as PlayerType[]) {
    const avail = availableIndices(ptype, decks);
    const leg = legalPairs(decks, avail);
    if (leg.length === 0) { result[ptype] = []; continue; }
    result[ptype] = softmaxPairs(leg, meta, decks, wr, wr, tc.qreTemperature);
  }

  const fanDist = new Map<string, number>();
  for (let favIdx = 0; favIdx < decks.length; favIdx++) {
    const favClass = decks[favIdx].className;
    const secondIndices = decks.map((_, i) => i).filter(i => i !== favIdx && decks[i].className !== favClass);
    if (secondIndices.length === 0) continue;
    const favLegal = secondIndices.map(i => makePair(favIdx, i));
    for (const [pair, prob] of softmaxPairs(favLegal, meta, decks, wr, wr, tc.qreTemperature)) {
      const k = pairKey(pair);
      fanDist.set(k, (fanDist.get(k) ?? 0) + fanWeights[favIdx] * prob);
    }
  }
  result['fan'] = [...fanDist.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([key, prob]) => {
      const [i1, i2] = key.split(',').map(Number);
      return [{ idx1: i1, idx2: i2 }, prob];
    });

  return result;
}

export function scoreAllPairs(
  config: GameConfig,
  effectiveWR: number[][],
  meta: MetaDist
): PairScore[] {
  const decks = config.decks;
  const allLegal = legalPairs(decks);
  const scored = allLegal.map(pair => ({
    pair,
    wr: computeExpectedWinRate(pair, decks, effectiveWR, effectiveWR, meta),
  })).sort((a, b) => b.wr - a.wr);

  return scored.map((e, i) => ({
    pair: e.pair,
    deck1Name: decks[e.pair.idx1].name,
    deck2Name: decks[e.pair.idx2].name,
    expectedWR: e.wr,
    rank: i + 1,
  }));
}
