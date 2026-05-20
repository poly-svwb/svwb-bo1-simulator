import { useAppState } from '../store/store';
import type { PlayerType } from '../engine/types';
import { PLAYER_TYPE_LABELS } from '../engine/types';

interface Props {
  onBack: () => void;
}

const PLAYER_TYPES: PlayerType[] = ['expert', 'beginner_intermediate', 'fan'];

export function PlayerSettingsView({ onBack }: Props) {
  const { state, updateConfig } = useAppState();
  const { config } = state;

  const ratios = config.playerTypeRatios;
  const skill = config.playerSkill;

  function setRatio(type: PlayerType, val: number) {
    updateConfig({ ...config, playerTypeRatios: { ...ratios, [type]: val } });
  }

  function setSkill(type: PlayerType, val: number) {
    updateConfig({ ...config, playerSkill: { ...skill, [type]: val } });
  }

  return (
    <>
      <header className="nav-header">
        <button className="nav-back" onClick={onBack}>‹ 戻る</button>
        <span className="nav-title">プレイヤー設定</span>
      </header>

      <div className="section mt-16">
        <div className="section-header">プレイヤー比率</div>
        <div className="card">
          {PLAYER_TYPES.map(type => (
            <div key={type} className="slider-row">
              <div className="slider-row-header">
                <span style={{ fontSize: 15 }}>{PLAYER_TYPE_LABELS[type]}</span>
                <span className="mono text-secondary" style={{ fontSize: 13 }}>
                  {(ratios[type] * 100).toFixed(0)}%
                </span>
              </div>
              <input
                type="range"
                className="slider"
                min={0}
                max={1}
                step={0.01}
                value={ratios[type]}
                onChange={e => setRatio(type, parseFloat(e.target.value))}
              />
            </div>
          ))}
          <div className="card-row">
            <span className="card-row-label text-secondary text-sm">合計</span>
            <span className="card-row-value mono">
              {(Object.values(ratios).reduce((s, v) => s + v, 0) * 100).toFixed(0)}%
            </span>
          </div>
        </div>
      </div>

      <div className="section mt-16">
        <div className="section-header">プレイヤースキル (期待勝率)</div>
        <div className="card">
          {PLAYER_TYPES.map(type => (
            <div key={type} className="slider-row">
              <div className="slider-row-header">
                <span style={{ fontSize: 15 }}>{PLAYER_TYPE_LABELS[type]}</span>
                <span className="mono text-secondary" style={{ fontSize: 13 }}>
                  {(skill[type] * 100).toFixed(0)}%
                </span>
              </div>
              <input
                type="range"
                className="slider"
                min={0.3}
                max={0.7}
                step={0.01}
                value={skill[type]}
                onChange={e => setSkill(type, parseFloat(e.target.value))}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="section mt-16">
        <div className="alert alert-info">
          <span>ℹ️</span>
          <span style={{ fontSize: 13 }}>
            比率は内部で正規化して使用されます（合計が100%でなくても比率として扱われます）。スキルは上手な相手との対戦時の推定勝率です。
          </span>
        </div>
      </div>

      <div style={{ height: 16 }} />
    </>
  );
}
