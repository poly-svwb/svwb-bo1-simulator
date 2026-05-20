import { useState } from 'react';
import { useAppState } from '../store/store';
import type { ConfigSnapshot } from '../store/store';
import { DeckListView } from './DeckListView';
import { WinRateMatrixView } from './WinRateMatrixView';
import { PlayerSettingsView } from './PlayerSettingsView';

type SubView = 'main' | 'decks' | 'matrix' | 'player';

function formatSnapshotTime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SettingsView() {
  const [subView, setSubView] = useState<SubView>('main');
  const { state, updateConfig, dispatch } = useAppState();
  const { config } = state;

  if (subView === 'decks')  return <DeckListView onBack={() => setSubView('main')} />;
  if (subView === 'matrix') return <WinRateMatrixView onBack={() => setSubView('main')} />;
  if (subView === 'player') return <PlayerSettingsView onBack={() => setSubView('main')} />;

  return (
    <>
      <header className="nav-header">
        <span className="nav-title">設定</span>
      </header>

      {/* Deck & Matrix */}
      <div className="section mt-16">
        <div className="section-header">デッキ・勝率</div>
        <div className="card">
          <button className="row-btn" onClick={() => setSubView('decks')}>
            <span className="card-row-label">デッキ一覧</span>
            <span className="card-row-value">{config.decks.length}デッキ</span>
            <span className="card-row-chevron">›</span>
          </button>
          <button className="row-btn" onClick={() => setSubView('matrix')}>
            <span className="card-row-label">勝率マトリクス</span>
            <span className="card-row-chevron">›</span>
          </button>
        </div>
      </div>

      {/* Player settings */}
      <div className="section mt-16">
        <div className="section-header">プレイヤー設定</div>
        <div className="card">
          <button className="row-btn" onClick={() => setSubView('player')}>
            <span className="card-row-label">プレイヤー比率・スキル</span>
            <span className="card-row-chevron">›</span>
          </button>
        </div>
      </div>

      {/* Simulation settings */}
      <div className="section mt-16">
        <div className="section-header">シミュレーション設定</div>
        <div className="card">
          <div className="card-row">
            <span className="card-row-label">補正モード</span>
            <select
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--blue)',
                fontSize: 15,
                cursor: 'pointer',
                textAlign: 'right',
              }}
              value={config.tournament.correctionMode}
              onChange={e => updateConfig({
                ...config,
                tournament: {
                  ...config.tournament,
                  correctionMode: e.target.value as 'none' | 'target_winrate_calibration',
                  ratingCorrectionEnabled: e.target.value !== 'none',
                },
              })}
            >
              <option value="none">補正なし</option>
              <option value="target_winrate_calibration">目標勝率較正</option>
            </select>
          </div>
        </div>
      </div>

      {/* Class rating borders */}
      <div className="section mt-16">
        <div className="section-header">クラスレーティング境界</div>
        <div className="card">
          {Object.entries(config.classRatingBorders).map(([cls, rating]) => (
            <div key={cls} className="card-row">
              <span className="card-row-label">{cls}</span>
              <input
                style={{ textAlign: 'right', width: 80, border: 'none', background: 'none', fontSize: 15, color: 'var(--text)' }}
                type="number"
                value={rating}
                onChange={e => {
                  const val = parseInt(e.target.value) || 0;
                  updateConfig({
                    ...config,
                    classRatingBorders: { ...config.classRatingBorders, [cls]: val },
                  });
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* History */}
      {state.configHistory.length > 0 && (
        <div className="section mt-16">
          <div className="section-header">過去の設定に戻す（メタ推定実行時に自動保存）</div>
          <div className="card">
            {state.configHistory.map((snapshot: ConfigSnapshot, i: number) => (
              <div key={snapshot.savedAt} className="card-row" style={{ gap: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>
                    {i === 0 ? '直前' : `${i + 1}回前`}の設定
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text3)' }}>
                    {formatSnapshotTime(snapshot.savedAt)} ・ {snapshot.config.decks.length}デッキ
                    {snapshot.meta && <span style={{ marginLeft: 4 }}>・メタ推定済</span>}
                  </div>
                </div>
                <button
                  className="btn btn-primary"
                  style={{ padding: '6px 14px', fontSize: 13, flexShrink: 0 }}
                  onClick={() => {
                    if (window.confirm(`${i === 0 ? '直前' : `${i + 1}回前`}の設定に戻しますか？`)) {
                      dispatch({ type: 'RESTORE_SNAPSHOT', snapshot });
                    }
                  }}
                >
                  復元
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reset */}
      <div className="section mt-16">
        <button
          className="btn btn-danger btn-full"
          onClick={() => {
            if (window.confirm('設定をリセットしますか？この操作は元に戻せません。')) {
              dispatch({ type: 'RESET' });
            }
          }}
        >
          デフォルトにリセット
        </button>
      </div>

      <div style={{ height: 16 }} />
    </>
  );
}
