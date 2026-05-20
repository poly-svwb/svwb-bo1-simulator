import { Deck, DeckPair, MetaDist, PlayerType, pairKey, makePair } from './types';
import { solveNash2x2 } from './nash';
import { SeededRNG } from './rng';

export function legalPairs(decks: Deck[], available?: number[]): DeckPair[] {
  const indices = available ?? decks.map((_, i) => i);
  const pairs: DeckPair[] = [];
  for (let i = 0; i < indices.length; i++) {
    for (let j = i + 1; j < indices.length; j++) {
      const a = indices[i], b = indices[j];
      if (decks[a].className !== decks[b].className) {
        pairs.push(makePair(a, b));
      }
    }
  }
  return pairs;
}

export function availableIndices(type: PlayerType, decks: Deck[]): number[] {
  if (type === 'expert' || type === 'fan') return decks.map((_, i) => i);
  return decks.map((_, i) => i).filter(i => !decks[i].isBeginnerRestricted);
}

export function buildClassSlotBeliefs(
  meta: MetaDist,
  decks: Deck[],
  class0: string,
  class1: string
): [Map<number, number>, Map<number, number>] {
  const belief0 = new Map<number, number>();
  const belief1 = new Map<number, number>();
  let total = 0;

  for (const [key, prob] of meta) {
    const [i1, i2] = key.split(',').map(Number);
    const d0 = decks[i1], d1 = decks[i2];
    if (d0.className === class0 && d1.className === class1) {
      belief0.set(i1, (belief0.get(i1) ?? 0) + prob);
      belief1.set(i2, (belief1.get(i2) ?? 0) + prob);
      total += prob;
    } else if (d0.className === class1 && d1.className === class0) {
      belief0.set(i2, (belief0.get(i2) ?? 0) + prob);
      belief1.set(i1, (belief1.get(i1) ?? 0) + prob);
      total += prob;
    }
  }

  if (total <= 0) {
    const c0 = decks.map((_, i) => i).filter(i => decks[i].className === class0);
    const c1 = decks.map((_, i) => i).filter(i => decks[i].className === class1);
    const b0 = new Map<number, number>();
    const b1 = new Map<number, number>();
    if (c0.length > 0) c0.forEach(i => b0.set(i, 1 / c0.length));
    if (c1.length > 0) c1.forEach(i => b1.set(i, 1 / c1.length));
    return [b0, b1];
  }

  for (const [k, v] of belief0) belief0.set(k, v / total);
  for (const [k, v] of belief1) belief1.set(k, v / total);
  return [belief0, belief1];
}

export function bayesianNashPairWR(
  myPair: DeckPair,
  oppPair: DeckPair,
  meta: MetaDist,
  decks: Deck[],
  myWR: number[][],
  oppWR: number[][]
): number {
  const { idx1: a, idx2: b } = myPair;
  const { idx1: c, idx2: d } = oppPair;

  const oppClass0 = decks[oppPair.idx1].className;
  const oppClass1 = decks[oppPair.idx2].className;
  const myClass0  = decks[myPair.idx1].className;
  const myClass1  = decks[myPair.idx2].className;

  const [myBelief0, myBelief1]   = buildClassSlotBeliefs(meta, decks, oppClass0, oppClass1);
  const [oppBelief0, oppBelief1] = buildClassSlotBeliefs(meta, decks, myClass0,  myClass1);

  let m00 = 0, m01 = 0, m10 = 0, m11 = 0;
  for (const [k, v] of myBelief0) { m00 += v * myWR[a][k]; m10 += v * myWR[b][k]; }
  for (const [k, v] of myBelief1) { m01 += v * myWR[a][k]; m11 += v * myWR[b][k]; }

  let n00 = 0, n01 = 0, n10 = 0, n11 = 0;
  for (const [k, v] of oppBelief0) { n00 += v * oppWR[c][k]; n10 += v * oppWR[d][k]; }
  for (const [k, v] of oppBelief1) { n01 += v * oppWR[c][k]; n11 += v * oppWR[d][k]; }

  const [pSelf] = solveNash2x2(m00, m01, m10, m11);
  const [pOpp]  = solveNash2x2(n00, n01, n10, n11);

  return pSelf * pOpp * m00 + pSelf * (1 - pOpp) * m01
       + (1 - pSelf) * pOpp * m10 + (1 - pSelf) * (1 - pOpp) * m11;
}

export function chooseDeck(
  myPair: DeckPair,
  oppClasses: [string, string],
  meta: MetaDist,
  decks: Deck[],
  winRate: number[][],
  rng: SeededRNG
): number {
  const { idx1: a, idx2: b } = myPair;
  const [belief0, belief1] = buildClassSlotBeliefs(meta, decks, oppClasses[0], oppClasses[1]);
  let m00 = 0, m01 = 0, m10 = 0, m11 = 0;
  for (const [k, v] of belief0) { m00 += v * winRate[a][k]; m10 += v * winRate[b][k]; }
  for (const [k, v] of belief1) { m01 += v * winRate[a][k]; m11 += v * winRate[b][k]; }
  const [p] = solveNash2x2(m00, m01, m10, m11);
  return rng.nextDouble() < p ? a : b;
}

export function softmaxPairs(
  legal: DeckPair[],
  meta: MetaDist,
  decks: Deck[],
  myWR: number[][],
  oppWR: number[][],
  temperature: number
): [DeckPair, number][] {
  if (legal.length === 0) return [];
  const scored: [DeckPair, number][] = legal.map(pair => {
    let wr = 0;
    for (const [key, prob] of meta) {
      if (prob <= 0) continue;
      const oppPair = { idx1: parseInt(key), idx2: parseInt(key.split(',')[1]) };
      wr += prob * bayesianNashPairWR(pair, oppPair, meta, decks, myWR, oppWR);
    }
    return [pair, wr] as [DeckPair, number];
  }).sort((a, b) => (b[1] as number) - (a[1] as number));

  const maxWR = scored[0][1];
  const rawWeights = scored.map(([, w]) => Math.exp((w - maxWR) / temperature));
  const total = rawWeights.reduce((s, w) => s + w, 0);
  return scored.map(([pair], i) => [pair, rawWeights[i] / total]);
}

export function computeExpectedWinRate(
  selfPair: DeckPair,
  decks: Deck[],
  myWR: number[][],
  oppWR: number[][],
  meta: MetaDist
): number {
  let acc = 0;
  for (const [key, prob] of meta) {
    if (prob <= 0) continue;
    const [i1, i2] = key.split(',').map(Number);
    const oppPair: DeckPair = { idx1: i1, idx2: i2 };
    acc += prob * bayesianNashPairWR(selfPair, oppPair, meta, decks, myWR, oppWR);
  }
  return acc;
}
