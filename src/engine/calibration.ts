import { Deck, CalibrationSettings, CalibrationResult } from './types';

const CALIB_RATING_SCALE = Math.log(3) / 200;

function weightedMean(values: number[], weights: number[]): number {
  const totalW = weights.reduce((s, w) => s + w, 0);
  if (totalW <= 0) return values.length === 0 ? 0 : values.reduce((s, v) => s + v, 0) / values.length;
  return values.reduce((s, v, i) => s + v * weights[i], 0) / totalW;
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

function logit(p: number, lo: number, hi: number): number {
  const c = Math.max(lo, Math.min(hi, p));
  return Math.log(c / (1 - c));
}

export function calibrateMatchupMatrix(
  decks: Deck[],
  rawMatrix: number[][],
  borders: Record<string, number>,
  settings: CalibrationSettings,
  gamesMatrix?: number[][]
): CalibrationResult {
  const n = decks.length;
  const clipLo = settings.minWinrateClip;
  const clipHi = settings.maxWinrateClip;

  // Step 1: class scores
  const classUsage: Record<string, number> = {};
  for (const d of decks) classUsage[d.className] = (classUsage[d.className] ?? 0) + d.overallUsageRate;

  const classScore: Record<string, number> = {};
  if (Object.keys(borders).length > 0) {
    const borderValues = Object.values(borders);
    const borderWeights = Object.keys(borders).map(c => classUsage[c] ?? 0);
    const classRatingMean = weightedMean(borderValues, borderWeights);
    for (const [cls, border] of Object.entries(borders)) {
      classScore[cls] = (border - classRatingMean) * CALIB_RATING_SCALE * settings.classRatingStrength;
    }
  }

  // Step 2: deck scores
  const deckScore = new Array(n).fill(0);
  const classToDeckIndices: Record<string, number[]> = {};
  for (let i = 0; i < n; i++) {
    const cls = decks[i].className;
    (classToDeckIndices[cls] ??= []).push(i);
  }

  for (const [cls, indices] of Object.entries(classToDeckIndices)) {
    const cs = classScore[cls] ?? 0;
    const eps = settings.epsilonUsage;
    const uwcValues = indices.map(i => decks[i].usageWithinClass);
    const hasUsageData = uwcValues.some(v => v > 0);
    let centeredUsages = new Array(indices.length).fill(0);
    if (hasUsageData) {
      const logUsages = uwcValues.map(u => Math.log(u + eps));
      const weights = uwcValues.map(u => Math.max(u, 0));
      const meanLog = weightedMean(logUsages, weights);
      centeredUsages = logUsages.map(l => l - meanLog);
    }
    for (let k = 0; k < indices.length; k++) {
      const i = indices[k];
      deckScore[i] = cs + settings.usageStrength * centeredUsages[k] + settings.manualBiasStrength * decks[i].manualDeckBias;
    }
  }

  // Step 3: recenter
  const overallRates = decks.map(d => d.overallUsageRate);
  const deckScoreMean = weightedMean(deckScore, overallRates);
  const deckScoreCentered = deckScore.map(s => s - deckScoreMean);
  const deckExpectedWinrate = deckScoreCentered.map(s => sigmoid(s));

  // Step 4: symmetrize and shrink
  const shrunkLogitMatrix: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const logitIJ = logit(rawMatrix[i][j], clipLo, clipHi);
      const logitJI = logit(rawMatrix[j][i], clipLo, clipHi);
      const symLogit = (logitIJ + (-logitJI)) / 2;
      let reliability = 1.0;
      if (settings.sampleShrinkageEnabled && gamesMatrix) {
        const g = gamesMatrix[i][j] + gamesMatrix[j][i];
        const denom = g + settings.priorGames;
        reliability = denom > 0 ? g / denom : 0;
      }
      const shrunk = reliability * symLogit;
      shrunkLogitMatrix[i][j] = shrunk;
      shrunkLogitMatrix[j][i] = -shrunk;
    }
  }

  // Step 5: iterative calibration
  const totalRate = overallRates.reduce((s, r) => s + r, 0);
  const normUsage = totalRate > 0 ? overallRates.map(r => r / totalRate) : new Array(n).fill(1 / n);

  let calibration = new Array(n).fill(0);
  let converged = false;

  for (let iter = 0; iter < settings.maxIterations; iter++) {
    const predictedWR = new Array(n).fill(0);
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        predictedWR[a] += normUsage[b] * sigmoid(shrunkLogitMatrix[a][b] + calibration[a] - calibration[b]);
      }
    }
    const maxError = Math.max(...calibration.map((_, a) => Math.abs(deckExpectedWinrate[a] - predictedWR[a])));
    if (maxError < settings.tolerance) { converged = true; break; }

    const newCalibration = new Array(n).fill(0);
    for (let a = 0; a < n; a++) {
      const expLogit = logit(deckExpectedWinrate[a], clipLo, clipHi);
      const predLogit = logit(Math.max(clipLo, Math.min(clipHi, predictedWR[a])), clipLo, clipHi);
      newCalibration[a] = calibration[a] + settings.learningRate * (expLogit - predLogit);
    }
    const calMean = weightedMean(newCalibration, normUsage);
    calibration = newCalibration.map(c => c - calMean);
  }

  // Step 6: final matrix
  const calibratedMatrix: number[][] = Array.from({ length: n }, () => new Array(n).fill(0.5));
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      if (a === b) { calibratedMatrix[a][b] = 0.5; continue; }
      const adjLogit = shrunkLogitMatrix[a][b] + calibration[a] - calibration[b];
      calibratedMatrix[a][b] = Math.max(clipLo, Math.min(clipHi, sigmoid(adjLogit)));
    }
  }

  return { calibratedMatrix, deckExpectedWinrate, converged };
}
