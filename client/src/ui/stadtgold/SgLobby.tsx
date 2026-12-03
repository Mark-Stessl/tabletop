// Stadtgold lobby: the "Figurenwahl" stage (every seat's figure on its pedestal), room code + invite
// link, up to 8 seats, character picker, host settings, start.

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { SG_MAX_PLAYERS, SG_MIN_PLAYERS, SG_TOKENS, type RoomInfo, type SgSeat, type SgToken, type stadtgold } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { BotIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, SPRING, XIcon } from '../common';
import { TokenIcon } from './TokenIcon';
import { SettingsForm } from './SettingsForm';
import { pcs, TOKEN_NAME } from './sg';

const CharacterPreview = lazy(() => import('./CharacterPreview'));
const CharacterStage = lazy(() => import('./CharacterStage'));

interface Props {
  room: RoomInfo;
  seats: SgSeat[];
  settings: stadtgold.Settings;
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onPickToken: (token: SgToken) => void;
  onSettings: (patch: stadtgold.SettingsInput) => void;
  onRemove: (playerId: string) => void;
  /** host: add a computer player */
  onAddBot?: () => void;
  onStart: () => void;
  onLeave: () => void;
}

export function SgLobby({ room, seats, settings, playerId, isHost, hostTab, onPickToken, onSettings, onRemove, onAddBot, onStart, onLeave }: Props) {
  const count = seats.length;
  const me = seats.find((s) => s.id === playerId) ?? null;
  const missingToken = seats.filter((s) => !s.token);
  const canStart = isHost && count >= SG_MIN_PLAYERS && missingToken.length === 0;
  const host = seats.find((s) => s.id === room.hostId);
  // the figure shown in the 3D preview: the one hovered/focused, else my own pick
  const [focusTok, setFocusTok] = useState<SgToken | null>(null);
  const previewTok = focusTok ?? me?.token ?? null;
  /** host dashboard (rules): closed until opened, so the figure choice stays the focus */
  const [rulesOpen, setRulesOpen] = useState(false);

  const seen = useRef<Set<string> | null>(null);
  const ids = seats.map((p) => p.id).join(',');
  useEffect(() => {
    const now = new Set(ids ? ids.split(',') : []);
    if (seen.current && [...now].some((id) => !seen.current!.has(id))) play('join');
    seen.current = now;
  }, [ids]);

  async function copyLink() {
    const link = roomLink(room.code);
    if (await copyText(link)) toast.success('Link kopiert', { description: 'Schick ihn an deine Mitspieler.' });
    else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }

  let hint: string;
  if (count < SG_MIN_PLAYERS) hint = 'Mindestens 2 Spieler – teile den Link.';
  else if (missingToken.length) hint = `Noch ohne Figur: ${missingToken.map((s) => s.name).join(', ')}`;
  else hint = `${count} von ${SG_MAX_PLAYERS} Plätzen besetzt – alle haben eine Figur.`;

  return (
    <div className="lobby sg-lobby">
      <div className="lobby__top sg-lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück zur Spieleauswahl
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
          <SoundToggle />
        </div>
      </div>

      <Suspense fallback={<div className="sg-stage" aria-hidden />}>
        <CharacterStage seats={seats} meId={playerId} hostId={room.hostId} preview={focusTok} />
      </Suspense>

      <div className="sg-lobby__grid">
        <motion.section
          className="panel sg-lobby__main"
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
        >
          <div className="sg-lobby__head">
            <SgLogo />
            <p className="eyebrow">Raumcode</p>
            <div className="room-code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
              {room.code.split('').map((ch, i) => (
                <span key={i}>{ch}</span>
              ))}
            </div>
            <button className="btn btn--secondary btn--sm copy-btn" onClick={copyLink}>
              <LinkIcon size={15} /> Einladungslink kopieren
            </button>
          </div>

          <ul className="sg-seats" aria-label="Plätze">
            {Array.from({ length: SG_MAX_PLAYERS }, (_, i) => {
              const seat = seats[i];
              return (
                <li key={i} className="seat-slot">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {seat ? (
                      <SgSeatRow
                        key={seat.id}
                        seat={seat}
                        isMe={seat.id === playerId}
                        isHost={seat.id === room.hostId}
                        canRemove={isHost && seat.id !== playerId}
                        onRemove={() => onRemove(seat.id)}
                      />
                    ) : (
                      <motion.div
                        key={`empty-${i}`}
                        className="seat seat--empty sg-seat"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, transition: { duration: 0.1 } }}
                      >
                        <TokenIcon token={null} color="rgba(255,232,204,.3)" size={30} />
                        <span className="seat__name seat__name--empty">Freier Platz</span>
                        {isHost && onAddBot && i === seats.length && (
                          <button className="btn btn--ghost btn--sm seat__add" onClick={onAddBot} aria-label="Bot hinzufügen" title="Bot hinzufügen">
                            <PlusIcon size={14} /> Bot
                          </button>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>

          <div className="lobby__footer">
            {isHost ? (
              <>
                <button
                  className="btn btn--primary btn--lg btn--shine sg-btn-gold"
                  data-ready={canStart || undefined}
                  disabled={!canStart}
                  onClick={() => {
                    play('click');
                    onStart();
                  }}
                >
                  Spiel starten
                </button>
                <p className="muted small">{hint}</p>
              </>
            ) : (
              <div className="waiting">
                <span className="waiting__dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                Warten auf {host ? host.name : 'den Host'}…
              </div>
            )}
          </div>
        </motion.section>

        <div className="sg-lobby__side">
          <motion.section
            className="panel sg-picker"
            aria-labelledby="sg-picker-title"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT, delay: 0.04 }}
          >
            <h2 id="sg-picker-title" className="sg-panel-title">
              Wähle deine Figur
            </h2>
            {previewTok && (
              <div style={{ height: 190, margin: '0 0 10px', borderRadius: 12, overflow: 'hidden', background: 'rgba(255,232,204,.05)' }}>
                <Suspense fallback={null}>
                  <CharacterPreview token={previewTok} color={seats.find((s) => s.token === previewTok)?.color ?? me?.color ?? '#d9a521'} lang="de" />
                </Suspense>
              </div>
            )}
            <div className="sg-picker__grid" role="group" aria-labelledby="sg-picker-title" onMouseLeave={() => setFocusTok(null)}>
              {SG_TOKENS.map((t) => {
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
                    onMouseEnter={() => setFocusTok(t)}
                    onFocus={() => setFocusTok(t)}
                    style={pcs(owner?.color ?? me?.color ?? '#d9a521')}
                    onClick={() => {
                      if (mine) return;
                      play('click');
                      onPickToken(t);
                    }}
                    title={taken ? `${TOKEN_NAME[t]} – gewählt von ${owner!.name}` : TOKEN_NAME[t]}
                  >
                    <TokenIcon token={t} color={owner?.color ?? 'rgba(255,232,204,.14)'} size={36} />
                    <span className="sg-pick__name">{TOKEN_NAME[t]}</span>
                    {taken && <span className="sg-pick__owner truncate">{owner!.name}</span>}
                  </button>
                );
              })}
            </div>
          </motion.section>

          <motion.section
            className="panel sg-lobby__settings"
            aria-labelledby="sg-settings-title"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT, delay: 0.08 }}
          >
            <button
              type="button"
              id="sg-settings-title"
              className="sg-rules-toggle"
              aria-expanded={rulesOpen}
              onClick={() => (play('click'), setRulesOpen((o) => !o))}
            >
              <span aria-hidden>⚙</span> {isHost ? 'Host-Dashboard: Spielregeln' : 'Spielregeln ansehen'}
              {!isHost && <span className="muted small"> (legt der Host fest)</span>}
              <span className="sg-rules-toggle__chev" aria-hidden>{rulesOpen ? '▴' : '▾'}</span>
            </button>
            {rulesOpen && <SettingsForm settings={settings} readOnly={!isHost} onChange={onSettings} />}
          </motion.section>
        </div>
      </div>
    </div>
  );
}

function SgSeatRow({
  seat,
  isMe,
  isHost,
  canRemove,
  onRemove,
}: {
  seat: SgSeat;
  isMe: boolean;
  isHost: boolean;
  canRemove: boolean;
  onRemove: () => void;
}) {
  return (
    <motion.div
      className="seat sg-seat"
      data-me={isMe || undefined}
      style={pcs(seat.color)}
      initial={{ opacity: 0, scale: 0.94, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      transition={SPRING}
    >
      <TokenIcon token={seat.token} color={seat.color} size={34} />
      <div className="seat__body">
        <div className="seat__name">
          <span className="truncate">{seat.name}</span>
        </div>
        <div className="seat__meta">
          <span className="truncate">{seat.token ? TOKEN_NAME[seat.token] : 'wählt noch…'}</span>
          {seat.isBot && (
            <span className="tag tag--bot" title="Computer">
              <BotIcon size={12} /> Bot
            </span>
          )}
          {isHost && (
            <span className="tag tag--host" title="Host">
              <CrownIcon size={11} /> Host
            </span>
          )}
        </div>
      </div>
      <span className="conn-dot" data-on={seat.connected || undefined} title={seat.connected ? 'Online' : 'Getrennt'} />
      {canRemove && (
        <button className="icon-btn seat__remove" onClick={onRemove} aria-label={`${seat.name} entfernen`} title="Entfernen">
          <XIcon />
        </button>
      )}
    </motion.div>
  );
}

/** Wordmark: a little gold coin and "Stadtgold" in the display face. */
export function SgLogo({ small = false }: { small?: boolean }) {
  return (
    <span className="sg-logo" data-small={small || undefined}>
      <span className="sg-logo__coin" aria-hidden>
        <svg viewBox="0 0 24 24" width="62%" height="62%">
          <path d="M4 19V9l4-3 4 3 4-3 4 3v10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M10 19v-4h4v4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="sg-logo__word">Stadtgold</span>
    </span>
  );
}
