// Bauland lobby. Character selection comes first (3D preview + all 16 figures, taken ones marked);
// below it the room code, seats and start. The host dashboard (house rules) is closed by default.

import { lazy, Suspense, useState } from 'react';
import { toast } from 'sonner';
import { BL_TOKENS, SG_MAX_PLAYERS, SG_MIN_PLAYERS, bauland, type BlSeat, type BlToken, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { BotIcon, copyText, CrownIcon, DoorIcon, HostChip, LinkIcon, PlusIcon, XIcon } from '../common';
import { pcs } from '../stadtgold/sg';
import { BlTokenIcon } from './BlTokenIcon';
import { BL_TOKEN_NAME, money } from './bl';

const BlCharacterPreview = lazy(() => import('./BlCharacterPreview'));

interface Props {
  room: RoomInfo;
  seats: BlSeat[];
  settings: bauland.Settings;
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onPickToken: (t: BlToken) => void;
  onSettings: (s: bauland.SettingsInput) => void;
  onRemove: (id: string) => void;
  onAddBot: () => void;
  onStart: () => void;
  onLeave: () => void;
}

export function BlLobby(p: Props) {
  const { room, seats, settings, playerId, isHost } = p;
  const me = seats.find((s) => s.id === playerId) ?? null;
  const [hover, setHover] = useState<BlToken | null>(null);
  const [dashOpen, setDashOpen] = useState(false);
  const preview = hover ?? me?.token ?? null;
  const missing = seats.filter((s) => !s.token);
  const canStart = isHost && seats.length >= SG_MIN_PLAYERS && missing.length === 0;

  async function copyLink() {
    const link = roomLink(room.code);
    if (await copyText(link)) toast.success('Link kopiert');
    else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }

  return (
    <div className="lobby sg-lobby bl-lobby">
      <div className="lobby__top sg-lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={p.onLeave}>
          <DoorIcon size={15} /> Zurück zur Spieleauswahl
        </button>
        <div className="lobby__top-end">
          {p.hostTab && <HostChip />}
          <SoundToggle />
        </div>
      </div>

      {/* 1 · character selection */}
      <section className="panel sg-picker bl-picker" aria-labelledby="bl-pick-title">
        <h2 id="bl-pick-title" className="sg-panel-title">
          Wähle deine Figur
        </h2>
        <div className="bl-picker__body">
          <div className="bl-picker__preview">
            {preview ? (
              <Suspense fallback={null}>
                <BlCharacterPreview token={preview} color={seats.find((s) => s.token === preview)?.color ?? me?.color ?? '#d9a521'} />
              </Suspense>
            ) : (
              <p className="muted small">Fahr über eine Figur</p>
            )}
            {preview && <p className="bl-picker__name">{BL_TOKEN_NAME(preview)}</p>}
          </div>
          <div className="sg-picker__grid" role="group" aria-labelledby="bl-pick-title" onMouseLeave={() => setHover(null)}>
            {BL_TOKENS.map((t) => {
              const owner = seats.find((s) => s.token === t);
              const mine = !!me && owner?.id === me.id;
              const taken = !!owner && !mine;
              return (
                <button
                  key={t}
                  type="button"
                  className="sg-pick"
                  data-mine={mine || undefined}
                  data-taken={taken || undefined}
                  aria-pressed={mine}
                  disabled={taken || !me}
                  style={pcs(owner?.color ?? me?.color ?? '#d9a521')}
                  onMouseEnter={() => setHover(t)}
                  onFocus={() => setHover(t)}
                  onClick={() => {
                    if (mine) return;
                    play('click');
                    p.onPickToken(t);
                  }}
                  title={taken ? `${BL_TOKEN_NAME(t)} – gewählt von ${owner!.name}` : BL_TOKEN_NAME(t)}
                >
                  <BlTokenIcon token={t} color={owner?.color ?? 'rgba(255,232,204,.14)'} size={36} />
                  <span className="sg-pick__name">{BL_TOKEN_NAME(t)}</span>
                  {taken && <span className="sg-pick__owner truncate">{owner!.name}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2 · room, seats, start */}
      <section className="panel bl-room">
        <div className="bl-room__head">
          <span className="bl-logo">Bauland</span>
          <div className="room-code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <span key={i}>{ch}</span>
            ))}
          </div>
          <button className="btn btn--secondary btn--sm" onClick={copyLink}>
            <LinkIcon size={15} /> Einladungslink kopieren
          </button>
        </div>
        <ul className="sg-seats" aria-label="Plätze">
          {seats.map((s) => (
            <li key={s.id} className="seat sg-seat" data-me={s.id === playerId || undefined} style={pcs(s.color)}>
              <BlTokenIcon token={s.token} color={s.color} size={34} />
              <div className="seat__body">
                <div className="seat__name">
                  <span className="truncate">{s.name}</span>
                </div>
                <div className="seat__meta">
                  <span className="truncate">{s.token ? BL_TOKEN_NAME(s.token) : 'wählt noch…'}</span>
                  {s.isBot && (
                    <span className="tag tag--bot">
                      <BotIcon size={12} /> Bot
                    </span>
                  )}
                  {s.id === room.hostId && (
                    <span className="tag tag--host">
                      <CrownIcon size={11} /> Host
                    </span>
                  )}
                </div>
              </div>
              <span className="conn-dot" data-on={s.connected || undefined} />
              {isHost && s.id !== playerId && (
                <button className="icon-btn seat__remove" onClick={() => p.onRemove(s.id)} aria-label={`${s.name} entfernen`}>
                  <XIcon />
                </button>
              )}
            </li>
          ))}
          {isHost && seats.length < SG_MAX_PLAYERS && (
            <li className="seat seat--empty sg-seat">
              <button className="btn btn--ghost btn--sm" onClick={p.onAddBot}>
                <PlusIcon size={14} /> Bot hinzufügen
              </button>
            </li>
          )}
        </ul>
        <div className="lobby__footer">
          {isHost ? (
            <>
              <button className="btn btn--primary btn--lg btn--shine" disabled={!canStart} onClick={() => (play('click'), p.onStart())}>
                Spiel starten
              </button>
              <p className="muted small">
                {seats.length < SG_MIN_PLAYERS ? 'Mindestens 2 Spieler.' : missing.length ? `Noch ohne Figur: ${missing.map((s) => s.name).join(', ')}` : 'Alle bereit.'}
              </p>
            </>
          ) : (
            <p className="muted">Warten auf den Host…</p>
          )}
        </div>
      </section>

      {/* 3 · host dashboard, closed by default */}
      <section className="panel sg-lobby__settings">
        <button type="button" className="sg-rules-toggle" aria-expanded={dashOpen} onClick={() => setDashOpen((o) => !o)}>
          <span aria-hidden>⚙</span> {isHost ? 'Host-Dashboard' : 'Spielregeln ansehen'}
          <span className="sg-rules-toggle__chev" aria-hidden>
            {dashOpen ? '▴' : '▾'}
          </span>
        </button>
        {dashOpen && <BlSettings settings={settings} readOnly={!isHost} onChange={p.onSettings} />}
      </section>
    </div>
  );
}

const NUMS: { key: keyof bauland.Settings; label: string; choices: number[]; fmt: (v: number, c: string) => string }[] = [
  { key: 'startingMoney', label: 'Startgeld', choices: [1000, 1500, 2000, 2500, 3000], fmt: money },
  { key: 'goSalary', label: 'Geld über Los', choices: [100, 200, 300, 400], fmt: money },
  { key: 'jailFine', label: 'Kaution', choices: [0, 50, 100], fmt: money },
  { key: 'turnTimerSeconds', label: 'Zugzeit', choices: [0, 30, 60, 90, 120], fmt: (v) => (v ? `${v} Sek.` : 'Aus') },
  { key: 'auctionSeconds', label: 'Bietzeit Versteigerung', choices: [8, 12, 20, 30], fmt: (v) => `${v} Sek.` },
  { key: 'timeLimitMinutes', label: 'Zeitlimit', choices: [0, 30, 60, 90, 120], fmt: (v) => (v ? `${v} Min.` : 'Aus') },
];
const BOOLS: { key: keyof bauland.Settings; label: string }[] = [
  { key: 'optionalAuction', label: 'Versteigerung freiwillig (Kaufen / Versteigern / Überspringen)' },
  { key: 'freeBuilding', label: 'Frei bauen: bis zu 4 Häuser auf einer Straße' },
  { key: 'requireFullGroup', label: 'Bauen nur mit ganzer Farbgruppe' },
  { key: 'noRentInJail', label: 'Im Gefängnis keine Miete kassieren' },
];

function BlSettings({ settings, readOnly, onChange }: { settings: bauland.Settings; readOnly: boolean; onChange: (s: bauland.SettingsInput) => void }) {
  return (
    <div className="sg-settings" data-readonly={readOnly || undefined}>
      {NUMS.map(({ key, label, choices, fmt }) => {
        const v = settings[key] as number;
        const list = choices.includes(v) ? choices : [...choices, v].sort((a, b) => a - b);
        return (
          <div key={key} className="sg-settings__row">
            <label className="sg-settings__label" htmlFor={`bl-${key}`}>
              {label}
            </label>
            {readOnly ? (
              <span className="sg-settings__value">{fmt(v, settings.currency)}</span>
            ) : (
              <select id={`bl-${key}`} className="sg-select" value={v} onChange={(e) => onChange({ [key]: Number(e.target.value) })}>
                {list.map((c) => (
                  <option key={c} value={c}>
                    {fmt(c, settings.currency)}
                  </option>
                ))}
              </select>
            )}
          </div>
        );
      })}
      <div className="sg-settings__row">
        <label className="sg-settings__label" htmlFor="bl-speed">
          Animationstempo
        </label>
        <select
          id="bl-speed"
          className="sg-select"
          disabled={readOnly}
          value={settings.animationSpeed}
          onChange={(e) => onChange({ animationSpeed: e.target.value as bauland.Settings['animationSpeed'] })}
        >
          <option value="slow">Gemütlich</option>
          <option value="normal">Normal</option>
          <option value="fast">Schnell</option>
        </select>
      </div>
      {BOOLS.map(({ key, label }) => (
        <div key={key} className="sg-settings__row">
          <span className="sg-settings__label" id={`bl-${key}`}>
            {label}
          </span>
          <button
            type="button"
            role="switch"
            className="sg-switch"
            aria-checked={!!settings[key]}
            aria-labelledby={`bl-${key}`}
            disabled={readOnly}
            onClick={() => onChange({ [key]: !settings[key] })}
          >
            <span className="sg-switch__thumb" />
          </button>
        </div>
      ))}
    </div>
  );
}
