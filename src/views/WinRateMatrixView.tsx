import { useState } from 'react';
import { useAppState } from '../store/store';

interface Props {
  onBack: () => void;
}

interface EditModal {
  row: number;
  col: number;
  value: number;
}

const PCT_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];

export function WinRateMatrixView({ onBack }: Props) {
  const { state, updateConfig } = useAppState();
  const { config } = state;
  const [matrixType, setMatrixType] = useState<'general' | 'self'>('general');
  const [modal, setModal] = useState<EditModal | null>(null);
  // 一般勝率はデフォルトON、自己勝率はデフォルトOFF
  const [mirrorGeneral, setMirrorGeneral] = useState(true);
  const [mirrorSelf, setMirrorSelf] = useState(false);

  const decks = config.decks;
  const matrix = matrixType === 'general' ? config.winRateGeneral : config.winRateSelf;
  const mirrorEnabled = matrixType === 'general' ? mirrorGeneral : mirrorSelf;
  const setMirror = matrixType === 'general' ? setMirrorGeneral : setMirrorSelf;

  function setCell(row: number, col: number, value: number) {
    const newMatrix = matrix.map(r => [...r]);
    newMatrix[row][col] = value;
    if (mirrorEnabled) {
      newMatrix[col][row] = 1 - value;
    }
    if (matrixType === 'general') {
      updateConfig({ ...config, winRateGeneral: newMatrix });
    } else {
      updateConfig({ ...config, winRateSelf: newMatrix });
    }
  }

  function getCellClass(row: number, col: number, val: number): string {
    if (row === col) return 'cell-diag';
    if (val > 0.55) return 'cell-win';
    if (val < 0.45) return 'cell-lose';
    return '';
  }

  const mirrorLabel = `対称入力（${decks[modal?.col ?? 0]?.name ?? '相手'} vs ${decks[modal?.row ?? 0]?.name ?? '自分'} → ${modal ? 100 - Math.round(modal.value * 100) : 50}%）`;

  return (
    <>
      <header className="nav-header">
        <button className="nav-back" onClick={onBack}>‹ 戻る</button>
        <span className="nav-title">勝率マトリクス</span>
      </header>

      {/* Matrix type toggle */}
      <div style={{ padding: '12px 16px 0', display: 'flex', gap: 8 }}>
        {(['general', 'self'] as const).map(t => (
          <button
            key={t}
            onClick={() => setMatrixType(t)}
            style={{
              flex: 1,
              padding: '8px 4px',
              borderRadius: 8,
              border: 'none',
              background: matrixType === t ? 'var(--blue)' : 'var(--card)',
              color: matrixType === t ? '#fff' : 'var(--text)',
              fontWeight: matrixType === t ? 600 : 400,
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            {t === 'general' ? '一般勝率' : '自分の勝率'}
          </button>
        ))}
      </div>

      {/* Mirror toggle + copy button */}
      <div style={{ padding: '8px 16px 0' }}>
        <div className="card">
          <div className="toggle-row">
            <span style={{ fontSize: 14 }}>対称入力（入力時に対称セルを自動補完）</span>
            <label className="toggle">
              <input
                type="checkbox"
                checked={mirrorEnabled}
                onChange={e => setMirror(e.target.checked)}
              />
              <span className="toggle-track" />
              <span className="toggle-thumb" />
            </label>
          </div>
          {matrixType === 'self' && (
            <div className="card-row">
              <span style={{ fontSize: 14, flex: 1 }}>一般勝率からコピー</span>
              <button
                className="btn btn-primary"
                style={{ padding: '6px 14px', fontSize: 13 }}
                onClick={() => {
                  if (window.confirm('一般勝率の値を自分の勝率にコピーしますか？現在の入力は上書きされます。')) {
                    updateConfig({ ...config, winRateSelf: config.winRateGeneral.map(r => [...r]) });
                  }
                }}
              >
                コピー
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="section mt-16">
        <div className="section-header">
          行=自分, 列=相手。値=自分の勝率(%)。セルをタップして編集
        </div>
        <div className="matrix-wrap">
          <table className="matrix-table">
            <thead>
              <tr>
                <th>↓自\相→</th>
                {decks.map(d => (
                  <th key={d.id} title={d.name}>{d.name.slice(0, 5)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((row, ri) => (
                <tr key={decks[ri]?.id ?? ri}>
                  <td>{decks[ri]?.name.slice(0, 5) ?? ri}</td>
                  {row.map((val, ci) => (
                    <td key={ci} className={getCellClass(ri, ci, val)}>
                      {ri === ci ? (
                        <div className="matrix-cell-btn">—</div>
                      ) : (
                        <button
                          className="matrix-cell-btn"
                          onClick={() => setModal({ row: ri, col: ci, value: val })}
                        >
                          {Math.round(val * 100)}%
                        </button>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">
                {decks[modal.row]?.name} vs {decks[modal.col]?.name}
              </span>
              <button className="modal-close" onClick={() => setModal(null)}>閉じる</button>
            </div>
            <div className="modal-body">
              <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 8, textAlign: 'center' }}>
                {decks[modal.row]?.name} の勝率
              </div>
              {mirrorEnabled && (
                <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 12, textAlign: 'center' }}>
                  {mirrorLabel}
                </div>
              )}
              <div className="pct-picker">
                {PCT_OPTIONS.map(pct => (
                  <button
                    key={pct}
                    className={`pct-option${Math.round(modal.value * 100) === pct ? ' selected' : ''}`}
                    onClick={() => {
                      setCell(modal.row, modal.col, pct / 100);
                      setModal(null);
                    }}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={{ height: 16 }} />
    </>
  );
}
