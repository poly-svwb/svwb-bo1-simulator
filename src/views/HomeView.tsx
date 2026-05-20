import { useMemo } from 'react';
import { useAppState } from '../store/store';
import { legalPairs, computeExpectedWinRate } from '../engine/deckChoice';
import { computeEffectiveWR } from '../engine/meta';
import type { DeckPair } from '../engine/types';
import { pairKey } from '../engine/types';

type Tab = 'home' | 'meta' | 'ranking' | 'settings';

interface Props {
  onRunMeta: () => void;
  onTabChange: (tab: Tab) => void;
  deck1Idx: number | null;
  deck2Idx: number | null;
  setDeck1Idx: (v: number | null) => void;
  setDeck2Idx: (v: number | null) => void;
}

export function HomeView({ onRunMeta, onTabChange, deck1Idx, deck2Idx, setDeck1Idx, setDeck2Idx }: Props) {
  const { state } = useAppState();
  const { config, meta, metaRunning, metaProgress, pairScores } = state;

  const decks = config.decks;
  const allLegal = legalPairs(decks);

  // 自分の勝率表（補正済み）を使って対メタ期待勝率を計算
  const selfWR  = useMemo(() => computeEffectiveWR(config, false), [config]);
  const oppWR   = useMemo(() => computeEffectiveWR(config, true),  [config]);

  const selectedPair: DeckPair | null = useMemo(() => {
    if (deck1Idx === null || deck2Idx === null) return null;
    if (deck1Idx === deck2Idx) return null;
    if (decks[deck1Idx]?.className === decks[deck2Idx]?.className) return null;
    return { idx1: Math.min(deck1Idx, deck2Idx), idx2: Math.max(deck1Idx, deck2Idx) };
  }, [deck1Idx, deck2Idx, decks]);

  const selfExpectedWR = useMemo(() => {
    if (!selectedPair || !meta) return null;
    return computeExpectedWinRate(selectedPair, decks, selfWR, oppWR, meta.meta);
  }, [selectedPair, meta, decks, selfWR, oppWR]);

  const sameClass = deck1Idx !== null && deck2Idx !== null &&
    decks[deck1Idx]?.className === decks[deck2Idx]?.className;

  return (
    <>
      <header className="nav-header">
        <span className="nav-title">対メタ期待勝率</span>
      </header>

      {/* Meta run */}
      <div className="section mt-16">
        <div className="card" style={{ padding: 16 }}>
          {metaRunning ? (
            <>
              <div style={{ fontSize: 14, color: 'var(--text3)', marginBottom: 8, textAlign: 'center' }}>
                メタ推定中… {Math.round(metaProgress * 100)}%
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${Math.round(metaProgress * 100)}%` }} />
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ flex: 1 }}>
                {meta ? (
                  <span style={{ fontSize: 14, color: 'var(--green)' }}>
                    ✓ メタ推定済み
                  </span>
                ) : (
                  <span style={{ fontSize: 14, color: 'var(--text3)' }}>
                    まずメタ推定を実行してください
                  </span>
                )}
              </div>
              <button className="btn btn-primary" onClick={onRunMeta} style={{ flexShrink: 0 }}>
                {meta ? '再推定' : 'メタ推定'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Deck pair selection */}
      <div className="section mt-16">
        <div className="section-header">持ち込むデッキペア（自分の勝率表を使用）</div>
        <div className="card">
          <div className="card-row">
            <span className="card-row-label" style={{ flexShrink: 0, width: 60 }}>デッキ1</span>
            <select
              style={{
                flex: 1,
                border: 'none',
                background: 'none',
                fontSize: 15,
                color: 'var(--text)',
                textAlign: 'right',
                cursor: 'pointer',
              }}
              value={deck1Idx ?? ''}
              onChange={e => setDeck1Idx(e.target.value === '' ? null : Number(e.target.value))}
            >
              <option value="">選択してください</option>
              {decks.map((d, i) => (
                <option key={d.id} value={i}>
                  {d.name}（{d.className}）
                </option>
              ))}
            </select>
          </div>
          <div className="card-row">
            <span className="card-row-label" style={{ flexShrink: 0, width: 60 }}>デッキ2</span>
            <select
              style={{
                flex: 1,
                border: 'none',
                background: 'none',
                fontSize: 15,
                color: 'var(--text)',
                textAlign: 'right',
                cursor: 'pointer',
              }}
              value={deck2Idx ?? ''}
              onChange={e => setDeck2Idx(e.target.value === '' ? null : Number(e.target.value))}
            >
              <option value="">選択してください</option>
              {decks.map((d, i) => (
                <option key={d.id} value={i}>
                  {d.name}（{d.className}）
                </option>
              ))}
            </select>
          </div>
          {sameClass && (
            <div className="card-row">
              <span style={{ color: 'var(--red)', fontSize: 13 }}>
                ⚠ 同一クラスのデッキは選択できません
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Result */}
      {selectedPair && (
        <div className="section mt-16">
          <div className="section-header">計算結果</div>
          <div className="card" style={{ padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 14, color: 'var(--text3)', marginBottom: 4 }}>
              {decks[selectedPair.idx1]?.name} ＋ {decks[selectedPair.idx2]?.name}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 16 }}>
              自分の勝率表による対メタ期待勝率
            </div>
            {!meta ? (
              <div style={{ color: 'var(--text3)', fontSize: 15 }}>
                先にメタ推定を実行してください
              </div>
            ) : selfExpectedWR !== null ? (
              <div
                className="mono"
                style={{
                  fontSize: 48,
                  fontWeight: 700,
                  color: selfExpectedWR >= 0.5 ? 'var(--green)' : 'var(--red)',
                  lineHeight: 1,
                }}
              >
                {(selfExpectedWR * 100).toFixed(1)}%
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Pair ranking top */}
      {pairScores.length > 0 && (
        <div className="section mt-16">
          <div className="section-header">
            全ペアランキング（一般勝率表基準）
            <button
              style={{ float: 'right', background: 'none', border: 'none', color: 'var(--blue)', fontSize: 13, cursor: 'pointer' }}
              onClick={() => onTabChange('ranking')}
            >
              全件 →
            </button>
          </div>
          <div className="card">
            {pairScores.slice(0, 5).map(score => (
              <button
                key={pairKey(score.pair)}
                className="row-btn"
                onClick={() => {
                  setDeck1Idx(score.pair.idx1);
                  setDeck2Idx(score.pair.idx2);
                }}
              >
                <div style={{ width: 24, textAlign: 'center', fontSize: 13, color: 'var(--text3)', flexShrink: 0 }}>
                  #{score.rank}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>
                    {score.deck1Name} ＋ {score.deck2Name}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text3)' }}>
                    タップして選択
                  </div>
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: score.expectedWR >= 0.5 ? 'var(--green)' : 'var(--red)',
                    flexShrink: 0,
                  }}
                >
                  {(score.expectedWR * 100).toFixed(1)}%
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ height: 16 }} />
    </>
  );
}
