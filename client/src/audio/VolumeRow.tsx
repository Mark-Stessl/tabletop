// One line of a sound panel: the name switches the channel off and on again, the slider keeps its place meanwhile.
// The slider is drawn by us (.vol-range in styles.css), so that it looks the same in every browser.
import type { CSSProperties } from 'react';
import { play, setOff, setVolume, useOff, useSoundMuted, useVolumes, type VolumeChannel } from './sound';

const LABEL: Record<VolumeChannel, string> = { master: 'Gesamt', music: 'Musik', sfx: 'Effekte', ambient: 'Umgebung', character: 'Figuren' };

export function VolumeRow({ channel: c, className = '' }: { channel: VolumeChannel; className?: string }) {
  const value = Math.round(useVolumes()[c] * 100);
  const muted = useSoundMuted();
  const off = useOff().includes(c) || muted;
  const heard = () => (c === 'sfx' ? play('click') : c === 'character' && play('cheer'));
  return (
    <div className={`vol-row ${className}`} data-off={off || undefined}>
      <button
        type="button"
        className="vol-name"
        aria-pressed={!off}
        title={off ? `${LABEL[c]} einschalten` : `${LABEL[c]} ausschalten`}
        onClick={() => {
          setOff(c, !off);
          if (off) heard();
        }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M11 5 6 9H3v6h3l5 4V5z" />
          <path className="on" d="M15.5 8.5a5 5 0 0 1 0 7M18.6 5.4a9 9 0 0 1 0 13.2" />
          <path className="no" d="m22 9-6 6M16 9l6 6" />
        </svg>
        {LABEL[c]}
      </button>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        aria-label={LABEL[c]}
        aria-valuetext={`${value} %`}
        onChange={(e) => setVolume(c, Number(e.target.value) / 100)}
        onPointerUp={heard}
        className="vol-range"
        style={{ '--v': `${value}%` } as CSSProperties}
      />
      <output>{off ? 'Aus' : value}</output>
    </div>
  );
}
