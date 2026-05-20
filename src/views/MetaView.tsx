import { useState } from 'react';
import { useAppState } from '../store/store';

type MetaTab = 'pairs' | 'decks' | 'classes';

export function MetaView() {
  const { state } = useAppState();
  const { meta, metaRunning } = state;
  const [subTab, setSubTab] = useState<MetaTab>('pairs');

  if (metaRunning) {
    return (
      <>
        <header className="nav-header">
          <span className="nav-title">メタ分布</span>
        </header>
        <div className="empty-state">
          <div className="empty-icon">⏳</div>
          <div>メタ推定中…</div>
          <div className="progress-bar" style={{ width: 200 }}>
            <div className="progress-fill" style={{ width: `${Math.round(state.metaProgress * 100)}%` }} />
          </div>
        </div>
      </>
    );
  }

  if (!meta) {
    return (
      <>
        <header className="nav-header">
          <span className="nav-title">メタ分布</span>
        </header>
        <div className="empty-state">
          <div className="empty-icon">📊</div>
          <div>メタ推定が未実行です</div>
          <div className="text-sm text-secondary">ホームタブからメタ推定を実行してください</div>
        </div>
      </>
    );
  }

  const tabs: { id: MetaTab; label: string }[] = [
    { id: 'pairs',   label: 'ペア' },
    { id: 'decks',   label: 'デッキ' },
    { id: 'classes', label: 'クラス' },
  ];

  const maxPairProb = meta.summary.pairs[0]?.probability ?? 1;
  const maxDeckUsage = meta.summary.decks[0]?.usage ?? 1;
  const maxClassUsage = meta.summary.classes[0]?.usage ?? 1;

  return (
    <>
      <header className="nav-header">
        <span className="nav-title">メタ分布</span>
      </header>

      {/* Sub-tab */}
      <div style={{ padding: '12px 16px 0', display: 'flex', gap: 8 }}>
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            style={{
              flex: 1,
              padding: '8px 4px',
              borderRadius: 8,
              border: 'none',
              background: subTab === t.id ? 'var(--blue)' : 'var(--card)',
              color: subTab === t.id ? '#fff' : 'var(--text)',
              fontWeight: subTab === t.id ? 600 : 400,
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'pairs' && (
        <div className="section mt-16">
          <div className="section-header">デッキペア採用分布 (上位50)</div>
          <div className="card">
            {meta.summary.pairs.slice(0, 50).map((entry, i) => (
              <div key={`${entry.pair.idx1},${entry.pair.idx2}`} className="card-row" style={{ gap: 8 }}>
                <div style={{ width: 24, textAlign: 'center', fontSize: 12, color: 'var(--text3)', flexShrink: 0 }}>
                  {i + 1}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>
                    {entry.deck1Name} / {entry.deck2Name}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text3)' }}>
                    {entry.class1Name} × {entry.class2Name}
                  </div>
                  <div className="bar-wrap" style={{ marginTop: 4 }}>
                    <div className="bar-fill" style={{ width: `${(entry.probability / maxPairProb) * 100}%` }} />
                  </div>
                </div>
                <div className="mono" style={{ fontSize: 13, flexShrink: 0 }}>
                  {(entry.probability * 100).toFixed(1)}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'decks' && (
        <div className="section mt-16">
          <div className="section-header">デッキ採用率</div>
          <div className="card">
            {meta.summary.decks.map((entry, i) => (
              <div key={entry.name} className="card-row" style={{ gap: 8 }}>
                <div style={{ width: 24, textAlign: 'center', fontSize: 12, color: 'var(--text3)', flexShrink: 0 }}>
                  {i + 1}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>{entry.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text3)' }}>{entry.className}</div>
                  <div className="bar-wrap" style={{ marginTop: 4 }}>
                    <div className="bar-fill" style={{ width: `${(entry.usage / maxDeckUsage) * 100}%` }} />
                  </div>
                </div>
                <div className="mono" style={{ fontSize: 13, flexShrink: 0 }}>
                  {(entry.usage * 100).toFixed(1)}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'classes' && (
        <div className="section mt-16">
          <div className="section-header">クラス採用率</div>
          <div className="card">
            {meta.summary.classes.map((entry, i) => (
              <div key={entry.className} className="card-row" style={{ gap: 8 }}>
                <div style={{ width: 24, textAlign: 'center', fontSize: 12, color: 'var(--text3)', flexShrink: 0 }}>
                  {i + 1}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 500 }}>{entry.className}</div>
                  <div className="bar-wrap" style={{ marginTop: 4 }}>
                    <div className="bar-fill" style={{ width: `${(entry.usage / maxClassUsage) * 100}%` }} />
                  </div>
                </div>
                <div className="mono" style={{ fontSize: 14, flexShrink: 0 }}>
                  {(entry.usage * 100).toFixed(1)}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ height: 16 }} />
    </>
  );
}
