// "Ansicht" dock: camera views, cinematic orbit and the separate volume sliders.

import type { SgSceneProps } from '../../scene/stadtgold/contract';
import { play, setVolume, useVolumes, type VolumeChannel } from '../../audio/sound';

export type CameraView = NonNullable<SgSceneProps['cameraView']>;

const VIEWS: { id: CameraView; label: string }[] = [
  { id: 'overview', label: 'Übersicht' },
  { id: 'topDown', label: 'Von oben' },
  { id: 'follow', label: 'Folgen' },
  { id: 'roomOverview', label: 'Raum' },
  { id: 'free', label: 'Freie Kamera' },
  { id: 'mine', label: 'Zur Figur' },
];

const CHANNELS: { id: VolumeChannel; label: string }[] = [
  { id: 'master', label: 'Gesamt' },
  { id: 'sfx', label: 'Effekte' },
  { id: 'character', label: 'Figuren' },
  { id: 'ambient', label: 'Regen (Umgebung)' },
];

export interface ViewPanelProps {
  view: CameraView;
  onView: (v: CameraView) => void;
  cinematic: boolean;
  onCinematic: (on: boolean) => void;
}

export function ViewPanel({ view, onView, cinematic, onCinematic }: ViewPanelProps) {
  const vol = useVolumes();
  return (
    <div className="sg-view">
      <h3 className="sg-view__title">Kamera</h3>
      <div className="sg-view__views" role="group" aria-label="Kameraansicht">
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
          </button>
        ))}
      </div>
      <label className="sg-view__toggle">
        <input type="checkbox" checked={cinematic} onChange={(e) => onCinematic(e.target.checked)} />
        Kinomodus (Kamera kreist langsam)
      </label>

      <h3 className="sg-view__title">Lautstärke</h3>
      {CHANNELS.map((c) => (
        <label key={c.id} className="sg-view__slider">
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
