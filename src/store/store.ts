import { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import React from 'react';
import type { GameConfig, MetaEstimationResult, MetaSummary, PairScore, PlayerType, DeckPair } from '../engine/types';
import { makeDefaultConfig, resizeConfig } from '../engine/defaults';

const STORAGE_KEY = 'bo1sim_config_v1';
const HISTORY_KEY = 'bo1sim_history_v2';

export interface ConfigSnapshot {
  config: GameConfig;
  meta: MetaEstimationResult | null;
  pairScores: PairScore[];
  savedAt: string; // ISO timestamp
}

// Serializable form for localStorage (Map → array)
interface StoredSnapshot {
  config: GameConfig;
  metaArray: [string, number][] | null;
  metaSummary: MetaSummary | null;
  metaTypeDistribution: Partial<Record<PlayerType, [DeckPair, number][]>> | null;
  pairScores: PairScore[];
  savedAt: string;
}

function snapshotToStored(s: ConfigSnapshot): StoredSnapshot {
  return {
    config: s.config,
    metaArray: s.meta ? [...s.meta.meta.entries()] : null,
    metaSummary: s.meta?.summary ?? null,
    metaTypeDistribution: s.meta?.typeDistribution ?? null,
    pairScores: s.pairScores,
    savedAt: s.savedAt,
  };
}

function storedToSnapshot(s: StoredSnapshot): ConfigSnapshot {
  return {
    config: s.config,
    meta: s.metaArray ? {
      meta: new Map(s.metaArray),
      summary: s.metaSummary!,
      typeDistribution: s.metaTypeDistribution ?? {},
    } : null,
    pairScores: s.pairScores ?? [],
    savedAt: s.savedAt,
  };
}

export interface AppState {
  config: GameConfig;
  configHistory: ConfigSnapshot[];
  meta: MetaEstimationResult | null;
  pairScores: PairScore[];
  expectedWR: number | null;
  metaRunning: boolean;
  metaProgress: number;
}

type Action =
  | { type: 'SET_CONFIG'; config: GameConfig }
  | { type: 'SET_META'; meta: MetaEstimationResult; scores: PairScore[] }
  | { type: 'SET_EXPECTED_WR'; wr: number }
  | { type: 'SET_META_RUNNING'; running: boolean; progress?: number }
  | { type: 'RESTORE_SNAPSHOT'; snapshot: ConfigSnapshot }
  | { type: 'RESET' };

function loadConfig(): GameConfig {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (s) return JSON.parse(s) as GameConfig;
  } catch {}
  return makeDefaultConfig();
}

function loadHistory(): ConfigSnapshot[] {
  try {
    const s = localStorage.getItem(HISTORY_KEY);
    if (s) {
      const stored = JSON.parse(s) as StoredSnapshot[];
      return stored.map(storedToSnapshot);
    }
  } catch {}
  return [];
}

const initialState: AppState = {
  config: loadConfig(),
  configHistory: loadHistory(),
  meta: null,
  pairScores: [],
  expectedWR: null,
  metaRunning: false,
  metaProgress: 0,
};

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_CONFIG':
      return { ...state, config: action.config, meta: null, pairScores: [], expectedWR: null };
    case 'SET_META': {
      // Save snapshot of the completed run atomically
      const snapshot: ConfigSnapshot = {
        config: state.config,
        meta: action.meta,
        pairScores: action.scores,
        savedAt: new Date().toISOString(),
      };
      const newHistory = [snapshot, ...state.configHistory].slice(0, 5);
      return { ...state, meta: action.meta, pairScores: action.scores, metaRunning: false, metaProgress: 1, configHistory: newHistory };
    }
    case 'SET_EXPECTED_WR':
      return { ...state, expectedWR: action.wr };
    case 'SET_META_RUNNING':
      return { ...state, metaRunning: action.running, metaProgress: action.progress ?? state.metaProgress };
    case 'RESTORE_SNAPSHOT':
      return {
        ...state,
        config: action.snapshot.config,
        meta: action.snapshot.meta,
        pairScores: action.snapshot.pairScores,
        expectedWR: null,
      };
    case 'RESET':
      return { ...initialState, config: makeDefaultConfig(), configHistory: [] };
    default:
      return state;
  }
}

interface AppContextValue {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  updateConfig: (config: GameConfig) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.config));
    } catch {}
  }, [state.config]);

  useEffect(() => {
    try {
      const stored = state.configHistory.map(snapshotToStored);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(stored));
    } catch {}
  }, [state.configHistory]);

  const updateConfig = useCallback((config: GameConfig) => {
    dispatch({ type: 'SET_CONFIG', config: resizeConfig(config) });
  }, []);

  return React.createElement(AppContext.Provider, { value: { state, dispatch, updateConfig } }, children);
}

export function useAppState() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppState must be used within AppProvider');
  return ctx;
}
