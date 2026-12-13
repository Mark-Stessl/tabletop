// "Ansicht" dock: the camera modes (follow the active figure / from above / free), the camera on one
// player's figure, and the volume sliders.

import type { SgToken } from '@tabletop/shared';
import type { SgSceneProps } from '../../scene/stadtgold/contract';
import { play, setVolume, useVolumes, type VolumeChannel } from '../../audio/sound';
import { TokenIcon } from './TokenIcon';

export type CameraView = NonNullable<SgSceneProps['cameraView']>;

const VIEWS: { id: CameraView; label: string; key: string }[] = [
  { id: 'follow', label: 'Folgen', key: 'F' },
  { id: 'overview', label: 'Übersicht', key: 'O' },
  { id: 'topDown', label: 'Von oben', key: 'T' },
  { id: 'free', label: 'Freie Kamera', key: 'C' },
];

const CHANNELS: { id: VolumeChannel; label: string }[] = [
  { id: 'master', label: 'Gesamt' },
  { id: 'sfx', label: 'Effekte' },
  { id: 'character', label: 'Figuren' },
  { id: 'ambient', label: 'Regen (Umgebung)' },
];

export interface ViewPlayer {
  id: string;
  name: string;
  color: string;
  token: SgToken | null;
}

export interface ViewPanelProps {
  view: CameraView;
  /** 'player' view: whose figure */
  player?: string | null;
  players?: ViewPlayer[];
  myId?: string | null;
  onView: (v: CameraView, player?: string) => void;
}

export function ViewPanel({ view, player = null, players = [], myId = null, onView }: ViewPanelProps) {
  const vol = useVolumes();
  return (
    <div className="grid gap-[10px]">
      <h3 className="sg-view__title">Kamera</h3>
      <div className="sg-view__views grid [grid-template-columns:repeat(3,_1fr)] gap-[6px]" role="group" aria-label="Kameraansicht">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            className="btn btn--sm"
            data-active={view === v.id || undefined}
            aria-pressed={view === v.id}
            onClick={() => {
              play('click');
              onView(v.id);
            }}
          >
            {v.label}
            {v.key && <kbd className="sg-view__key">{v.key}</kbd>}
          </button>
        ))}
      </div>

      {/* watching someone else is easy to miss: its own gold box, and every row says what a tap does */}
      {players.length > 0 && (
        <section className="rounded-[14px] p-[10px] [border:2px_solid_var(--gold,_#e0ae3a)] [background:linear-gradient(180deg,_rgb(224_174_58_/_0.2),_rgb(224_174_58_/_0.06))] [box-shadow:0_0_14px_-2px_rgb(247_217_138_/_0.35)]">
          <div className="flex items-center gap-[10px] mb-[8px]">
            <span className="grid [place-items:center] [flex:none] size-[32px] rounded-[50%] [background:var(--gold,_#e0ae3a)] [color:#2a1c00]" aria-hidden>
              <Eye size={18} />
            </span>
            <div>
              <h3 className="m-[0] text-[15px] [color:var(--gold-hi,_#f7d98a)]">Bei anderen zuschauen</h3>
              <p className="m-[0] text-[12px] [color:rgb(255_248_236_/_0.8)]">Tippe auf einen Spieler, die Kamera folgt der Figur.</p>
            </div>
          </div>
          <ul className="grid gap-[6px] m-[0] p-[0] [list-style:none]" aria-label="Kamera auf einen Spieler">
            {players.map((p) => {
              const on = view === 'player' && player === p.id;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    className="sg-view__player group"
                    data-active={on || undefined}
                    aria-pressed={on}
                    style={{ '--c': p.color } as React.CSSProperties}
                    onClick={() => {
                      play('click');
                      onView('player', p.id);
                    }}
                  >
                    <TokenIcon token={p.token} color={p.color} size={22} />
                    <span className="truncate">{p.id === myId ? `${p.name} (du)` : p.name}</span>
                    <span className="inline-flex items-center gap-[5px] [flex:none] rounded-[999px] p-[3px_10px] text-[11.5px] font-[800] [border:1px_solid_var(--gold,_#e0ae3a)] [color:var(--gold-hi,_#f7d98a)] [transition:background_0.18s_var(--ease-out),_color_0.18s] group-hover:[background:var(--gold,_#e0ae3a)] group-hover:[color:#2a1c00] group-aria-pressed:[background:var(--gold,_#e0ae3a)] group-aria-pressed:[color:#2a1c00]">
                      <Eye size={13} />
                      {on ? 'Aktiv' : 'Ansehen'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <h3 className="sg-view__title">Lautstärke</h3>
      {CHANNELS.map((c) => (
        <label key={c.id} className="sg-view__slider grid [grid-template-columns:1fr_2fr_2.2em] items-center gap-[8px] text-[0.9rem] max-[640px]:[grid-template-columns:1fr_1.6fr_2em]">
          <span>{c.label}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(vol[c.id] * 100)}
            onChange={(e) => setVolume(c.id, Number(e.target.value) / 100)}
            onPointerUp={() => c.id !== 'ambient' && play(c.id === 'character' ? 'cheer' : 'click')}
            aria-valuetext={`${Math.round(vol[c.id] * 100)} %`}
          />
          <output>{Math.round(vol[c.id] * 100)}</output>
        </label>
      ))}
    </div>
  );
}

function Eye({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
