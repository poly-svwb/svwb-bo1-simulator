import { useState, useCallback, useRef } from 'react';
import { AppProvider, useAppState } from './store/store';
import { HomeView } from './views/HomeView';
import { MetaView } from './views/MetaView';
import { RankingView } from './views/RankingView';
import { SettingsView } from './views/SettingsView';
import type { MetaEstimationResult, PairScore } from './engine/types';

type Tab = 'home' | 'meta' | 'ranking' | 'settings';

function AppInner() {
  const [tab, setTab] = useState<Tab>('settings');
  const [deck1Idx, setDeck1Idx] = useState<number | null>(null);
  const [deck2Idx, setDeck2Idx] = useState<number | null>(null);
  const { state, dispatch } = useAppState();

  const workerRef = useRef<Worker | null>(null);

  const runMeta = useCallback(() => {
    if (state.metaRunning) return;
    if (workerRef.current) workerRef.current.terminate();

    dispatch({ type: 'SET_META_RUNNING', running: true, progress: 0 });

    const worker = new Worker(new URL('./workers/meta.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;

    worker.onmessage = (e) => {
      const { type, progress, result, scores } = e.data;
      if (type === 'progress') {
        dispatch({ type: 'SET_META_RUNNING', running: true, progress });
      } else if (type === 'done') {
        // Restore MetaDist Map from array
        const meta: MetaEstimationResult = {
          ...result,
          meta: new Map(result.metaArray),
        };
        dispatch({ type: 'SET_META', meta, scores });
        worker.terminate();
        workerRef.current = null;
      }
    };

    worker.onerror = (err) => {
      console.error('Worker error:', err);
      dispatch({ type: 'SET_META_RUNNING', running: false });
      worker.terminate();
      workerRef.current = null;
    };

    worker.postMessage({ config: state.config });
  }, [state.metaRunning, state.config, dispatch]);

  const tabs: { id: Tab; icon: string; label: string }[] = [
    { id: 'home',     icon: '🏠', label: 'ホーム' },
    { id: 'meta',     icon: '📊', label: 'メタ' },
    { id: 'ranking',  icon: '🏆', label: 'ランキング' },
    { id: 'settings', icon: '⚙️', label: '設定' },
  ];

  return (
    <div className="app">
      <div className="content">
        {tab === 'home'     && <HomeView onRunMeta={runMeta} onTabChange={setTab} deck1Idx={deck1Idx} deck2Idx={deck2Idx} setDeck1Idx={setDeck1Idx} setDeck2Idx={setDeck2Idx} />}
        {tab === 'meta'     && <MetaView />}
        {tab === 'ranking'  && <RankingView onRunMeta={runMeta} />}
        {tab === 'settings' && <SettingsView />}
      </div>
      <nav className="tab-bar">
        {tabs.map(t => (
          <button
            key={t.id}
            className={`tab-item${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span className="tab-icon">{t.icon}</span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppInner />
    </AppProvider>
  );
}
