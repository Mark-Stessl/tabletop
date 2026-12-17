// "Ansicht" dock: the camera modes (follow the active figure / from above / free), the camera on one
// player's figure, and the volume sliders.

import { useState } from 'react';
import type { SgToken } from '@tabletop/shared';
import { DRAG_FLIP_KEY } from '../../scene/stadtgold/camConsts';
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
  // only a finger drag can be turned round: with a mouse the free camera looks where the mouse goes
  const touch = window.matchMedia('(hover: none)').matches;
  const [flip, setFlip] = useState(() => localStorage.getItem(DRAG_FLIP_KEY) === '1');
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

      {touch && (
      <button
        type="button"
        role="switch"
        aria-checked={flip}
        // dressed like the camera buttons above; only the knob moves (a whole card dipping looked like a wobble)
        className="group flex w-full items-center justify-between gap-[10px] min-h-[38px] p-[6px_12px] rounded-[10px] text-left text-[12.5px] font-[600] cursor-pointer [background:#13203a] [border:1px_solid_rgb(224_174_58_/_0.55)] [color:#f7d98a] [transition:background-color_160ms_var(--ease-out)] hover:[background:#22355a]"
        onClick={() => {
          play('click');
          localStorage.setItem(DRAG_FLIP_KEY, flip ? '0' : '1');
          setFlip(!flip);
        }}
      >
        Freie Kamera: Ziehen umkehren
        <span className="relative flex-none w-[38px] h-[22px] rounded-full [background:rgb(160_190_255_/_0.25)] [transition:background_160ms] group-aria-checked:[background:#e0ae3a]" aria-hidden>
          <i className="absolute top-[3px] left-[3px] size-[16px] rounded-full [background:#fff8ec] [transition:transform_180ms_var(--ease-out)] group-aria-checked:[transform:translateX(16px)]" />
        </span>
      </button>
      )}

      {/* watching someone else is easy to miss: its own headline, and every row says what a tap does */}
      {players.length > 0 && (
        <section className="rounded-[12px] p-[10px] [border:1px_solid_rgb(160_190_255_/_0.28)] [background:rgb(120_160_255_/_0.08)]">
          <h3 className="flex items-center gap-[7px] m-[0] text-[14px] [color:#fff8ec]">
            <Eye size={16} />
            Bei anderen zuschauen
          </h3>
          <p className="m-[2px_0_8px] text-[12px] [color:rgb(255_248_236_/_0.65)]">Tippe auf einen Spieler, die Kamera folgt der Figur.</p>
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
                    <span className="inline-flex items-center gap-[5px] [flex:none] rounded-[999px] p-[3px_10px] text-[11.5px] font-[700] [color:#dbe6ff] [background:rgb(160_190_255_/_0.16)] [transition:background_0.18s_var(--ease-out),_color_0.18s] group-hover:[background:rgb(160_190_255_/_0.3)] group-aria-pressed:[background:#fff8ec] group-aria-pressed:[color:#131d36]">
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
            step={1}
            value={Math.round(vol[c.id] * 100)}
            style={{ '--p': `${Math.round(vol[c.id] * 100)}%` } as React.CSSProperties}
            onChange={(e) => setVolume(c.id, Number(e.target.value) / 100)}
            onPointerUp={() => play(c.id === 'character' ? 'cheer' : 'click')}
            aria-valuetext={`${Math.round(vol[c.id] * 100)} %`}
          />
          <output className="tabular-nums text-right">{Math.round(vol[c.id] * 100)}</output>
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
