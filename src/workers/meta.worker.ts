import { estimateMeta, scoreAllPairs, computeEffectiveWR } from '../engine/meta';
import type { GameConfig } from '../engine/types';

self.onmessage = (e: MessageEvent<{ config: GameConfig }>) => {
  const { config } = e.data;
  const effectiveWR = computeEffectiveWR(config, true);
  const result = estimateMeta(config, effectiveWR, (p) => {
    self.postMessage({ type: 'progress', progress: p });
  });
  const scores = scoreAllPairs(config, effectiveWR, result.meta);
  // MetaDist (Map) can't be transferred directly; convert to array
  const metaArray = [...result.meta.entries()];
  self.postMessage({ type: 'done', result: { ...result, metaArray }, scores });
};
