import { useState } from 'react';
import { useAppState } from '../store/store';
import { v4 as uuidv4 } from '../engine/uuid';
import type { Deck } from '../engine/types';

interface Props {
  onBack: () => void;
}

export function DeckListView({ onBack }: Props) {
  const { state, updateConfig } = useAppState();
  const { config } = state;
  const [editingIdx, setEditingIdx] = useState<number | null>(null);

  const decks = config.decks;

  function updateDeck(idx: number, patch: Partial<Deck>) {
    const newDecks = decks.map((d, i) => i === idx ? { ...d, ...patch } : d);
    updateConfig({ ...config, decks: newDecks });
  }

  function deleteDeck(idx: number) {
    if (!confirm(`「${decks[idx].name}」を削除しますか？`)) return;
    const newDecks = decks.filter((_, i) => i !== idx);
    // also trim matrices
    updateConfig({ ...config, decks: newDecks });
  }

  function addDeck() {
    const newDeck: Deck = {
      id: uuidv4(),
      name: '新デッキ',
      className: decks[0]?.className ?? 'ロイヤル',
      isBeginnerRestricted: false,
      ratingContributionWeight: 1.0,
      manualDeckBias: 0.0,
      usageRate: 0.0,
      overallUsageRate: 0.05,
      usageWithinClass: 0.0,
    };
    updateConfig({ ...config, decks: [...decks, newDeck] });
    setEditingIdx(decks.length);
  }

  const editing = editingIdx !== null ? decks[editingIdx] : null;

  if (editing !== null && editingIdx !== null) {
    return (
      <>
        <header className="nav-header">
          <button className="nav-back" onClick={() => setEditingIdx(null)}>‹ 戻る</button>
          <span className="nav-title">デッキ編集</span>
        </header>

        <div className="section mt-16">
          <div className="section-header">基本情報</div>
          <div className="card">
            <div className="card-row">
              <span className="card-row-label" style={{ flexShrink: 0, fontSize: 13, color: 'var(--text3)', width: 80 }}>名前</span>
              <input
                className="input"
                value={editing.name}
                onChange={e => updateDeck(editingIdx, { name: e.target.value })}
              />
            </div>
            <div className="card-row">
              <span className="card-row-label" style={{ flexShrink: 0, fontSize: 13, color: 'var(--text3)', width: 80 }}>クラス</span>
              <input
                className="input"
                value={editing.className}
                onChange={e => updateDeck(editingIdx, { className: e.target.value })}
              />
            </div>
            <div className="toggle-row">
              <span>初心者制限</span>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={editing.isBeginnerRestricted}
                  onChange={e => updateDeck(editingIdx, { isBeginnerRestricted: e.target.checked })}
                />
                <span className="toggle-track" />
                <span className="toggle-thumb" />
              </label>
            </div>
          </div>
        </div>

        <div className="section mt-16">
          <div className="section-header">使用率</div>
          <div className="card">
            <div className="slider-row">
              <div className="slider-row-header">
                <span style={{ fontSize: 15 }}>全体使用率</span>
                <span className="mono text-secondary" style={{ fontSize: 13 }}>
                  {(editing.overallUsageRate * 100).toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                className="slider"
                min={0}
                max={0.5}
                step={0.001}
                value={editing.overallUsageRate}
                onChange={e => updateDeck(editingIdx, { overallUsageRate: parseFloat(e.target.value) })}
              />
            </div>
          </div>
        </div>

        <div className="section mt-16">
          <button
            className="btn btn-danger btn-full"
            onClick={() => { deleteDeck(editingIdx); setEditingIdx(null); }}
          >
            このデッキを削除
          </button>
        </div>
        <div style={{ height: 16 }} />
      </>
    );
  }

  return (
    <>
      <header className="nav-header">
        <button className="nav-back" onClick={onBack}>‹ 戻る</button>
        <span className="nav-title">デッキ一覧</span>
        <button className="nav-action" onClick={addDeck}>追加</button>
      </header>

      <div className="section mt-16">
        <div className="section-header">{decks.length}デッキ</div>
        <div className="card">
          {decks.map((deck, idx) => (
            <button
              key={deck.id}
              className="row-btn"
              onClick={() => setEditingIdx(idx)}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 500 }}>{deck.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text3)' }}>
                  {deck.className}
                  {deck.isBeginnerRestricted && (
                    <span className="chip badge-orange" style={{ marginLeft: 6 }}>制限</span>
                  )}
                </div>
              </div>
              <span style={{ color: 'var(--text3)', fontSize: 13 }}>
                {(deck.overallUsageRate * 100).toFixed(1)}%
              </span>
              <span className="card-row-chevron">›</span>
            </button>
          ))}
        </div>
      </div>
      <div style={{ height: 16 }} />
    </>
  );
}
