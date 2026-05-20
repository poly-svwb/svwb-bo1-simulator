import { useAppState } from '../store/store';

interface Props {
  onRunMeta: () => void;
}

export function RankingView({ onRunMeta }: Props) {
  const { state } = useAppState();
  const { pairScores, meta, metaRunning, metaProgress, config } = state;

  if (metaRunning) {
    return (
      <>
        <header className="nav-header">
          <span className="nav-title">ペアランキング</span>
        </header>
        <div className="empty-state">
          <div className="empty-icon">⏳</div>
          <div>メタ推定中…</div>
          <div className="progress-bar" style={{ width: 200 }}>
            <div className="progress-fill" style={{ width: `${Math.round(metaProgress * 100)}%` }} />
          </div>
        </div>
      </>
    );
  }

  if (!meta || pairScores.length === 0) {
    return (
      <>
        <header className="nav-header">
          <span className="nav-title">ペアランキング</span>
        </header>
        <div className="empty-state">
          <div className="empty-icon">🏆</div>
          <div>ランキングなし</div>
          <div className="text-sm text-secondary">メタ推定を実行するとランキングが表示されます</div>
          <button className="btn btn-primary mt-16" onClick={onRunMeta}>
            メタ推定開始
          </button>
        </div>
      </>
    );
  }

  function getBadgeClass(rank: number) {
    if (rank === 1) return 'rank-badge gold';
    if (rank === 2) return 'rank-badge silver';
    if (rank === 3) return 'rank-badge bronze';
    return 'rank-badge';
  }

  const maxWR = pairScores[0]?.expectedWR ?? 1;
  const minWR = pairScores[pairScores.length - 1]?.expectedWR ?? 0;

  return (
    <>
      <header className="nav-header">
        <span className="nav-title">ペアランキング</span>
        <button className="nav-action" onClick={onRunMeta}>再計算</button>
      </header>

      <div className="section mt-16">
        <div className="section-header">対メタ期待勝率ランキング ({pairScores.length}件)</div>
        <div className="card">
          {pairScores.map(score => (
            <div key={`${score.pair.idx1},${score.pair.idx2}`} className="card-row" style={{ gap: 10 }}>
              <div className={getBadgeClass(score.rank)}>{score.rank}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: score.rank <= 3 ? 600 : 400 }}>
                  {score.deck1Name} / {score.deck2Name}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text3)' }}>
                  {config.decks.find(d => d.name === score.deck1Name)?.className} ×{' '}
                  {config.decks.find(d => d.name === score.deck2Name)?.className}
                </div>
                <div className="bar-wrap" style={{ marginTop: 4 }}>
                  <div
                    className="bar-fill"
                    style={{
                      width: `${((score.expectedWR - minWR) / Math.max(maxWR - minWR, 0.01)) * 100}%`,
                      background: score.expectedWR >= 0.5 ? 'var(--green)' : 'var(--red)',
                    }}
                  />
                </div>
              </div>
              <div style={{ flexShrink: 0, textAlign: 'right' }}>
                <div
                  className="mono"
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    color: score.expectedWR >= 0.5 ? 'var(--green)' : 'var(--red)',
                  }}
                >
                  {(score.expectedWR * 100).toFixed(1)}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ height: 16 }} />
    </>
  );
}
