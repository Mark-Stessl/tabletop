// Farbblitz lobby: room code + invite link, six seats (people or bots), host starts the game.

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { FB_MAX_PLAYERS, FB_MIN_PLAYERS, FB_SEAT_COLORS, type farbblitz, type FbSeat, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { BotIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, SPRING, XIcon } from '../common';

interface Props {
  room: RoomInfo;
  seats: FbSeat[];
  mode: farbblitz.FbMode;
  onMode: (mode: farbblitz.FbMode) => void;
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

const seatStyle = (color: string) => ({ ['--pc' as string]: color });

const MODES: { id: farbblitz.FbMode; title: string; text: string }[] = [
  { id: 'classic', title: 'Klassisch', text: '108 Karten · +2/+4 stapeln · eine Karte ziehen' },
  { id: 'gnadenlos', title: 'Gnadenlos', text: '+6, +10, Alle aussetzen, Roulette, 7 & 0 tauschen · ab 25 Karten raus' },
];

export function FbLobby({ room, seats, mode, onMode, playerId, isHost, hostTab, onAddBot, onRemove, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= FB_MIN_PLAYERS;
  const firstEmpty = FB_SEAT_COLORS.find((c) => !seats.some((s) => s.color === c));
  const host = seats.find((s) => s.id === room.hostId);

  const seen = useRef<Set<string> | null>(null);
  const ids = seats.map((s) => s.id).join(',');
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

  return (
    <div className="lobby">
      <div className="lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück zur Spieleauswahl
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
          <SoundToggle />
        </div>
      </div>

      <motion.section
        className="panel lobby__panel"
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
      >
        <p className="eyebrow">Farbblitz · Raumcode</p>
        <div className="room-code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
          {room.code.split('').map((ch, i) => (
            <span key={i}>{ch}</span>
          ))}
        </div>
        <button className="btn btn--secondary btn--sm copy-btn" onClick={copyLink}>
          <LinkIcon size={15} /> Einladungslink kopieren
        </button>

        {/* the rules: the host picks, everybody sees */}
        <div className="fb-modes" role="radiogroup" aria-label="Spielmodus">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              className="fb-mode"
              data-mode={m.id}
              data-on={mode === m.id || undefined}
              disabled={!isHost}
              onClick={() => {
                if (mode === m.id) return;
                play('click');
                onMode(m.id);
              }}
            >
              {mode === m.id && <motion.span layoutId="fb-mode-pill" className="fb-mode__pill" transition={SPRING} />}
              <span className="fb-mode__title">{m.title}</span>
              <span className="fb-mode__text">{m.text}</span>
            </button>
          ))}
        </div>

        <ul className="seats" aria-label="Plätze">
          {FB_SEAT_COLORS.map((color) => {
            const s = seats.find((x) => x.color === color);
            return (
              <li key={color} className="seat-slot">
                <AnimatePresence mode="popLayout" initial={false}>
                  {s ? (
                    <motion.div
                      key={s.id}
                      className="seat"
                      data-me={s.id === playerId || undefined}
                      style={seatStyle(s.color)}
                      initial={{ opacity: 0, scale: 0.94, y: 6 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                      transition={SPRING}
                    >
                      <span className="seat__token" aria-hidden />
                      <div className="seat__body">
                        <div className="seat__name">
                          <span className="truncate">{s.name}</span>
                          {s.id === playerId && <span className="tag tag--me">Du</span>}
                        </div>
                        <div className="seat__meta">
                          {s.id === room.hostId && (
                            <span className="tag tag--host" title="Host">
                              <CrownIcon size={11} /> Host
                            </span>
                          )}
                          {s.isBot && (
                            <span className="tag">
                              <BotIcon size={11} /> Bot
                            </span>
                          )}
                        </div>
                      </div>
                      {!s.isBot && <span className="conn-dot" data-on={s.connected || undefined} title={s.connected ? 'Online' : 'Getrennt'} />}
                      {isHost && s.id !== playerId && (
                        <button className="icon-btn seat__remove" onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`} title="Entfernen">
                          <XIcon />
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div
                      key={`empty-${color}`}
                      className="seat seat--empty"
                      style={seatStyle(color)}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, transition: { duration: 0.1 } }}
                      transition={{ duration: 0.2 }}
                    >
                      <span className="seat__token seat__token--empty" aria-hidden />
                      <div className="seat__body">
                        <div className="seat__name seat__name--empty">Freier Platz</div>
                      </div>
                      {isHost && color === firstEmpty && (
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
                className="btn btn--primary btn--lg btn--shine"
                data-ready={canStart || undefined}
                disabled={!canStart}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Spiel starten
              </button>
              <p className="muted small">
                {count < FB_MIN_PLAYERS
                  ? 'Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.'
                  : `${count} von ${FB_MAX_PLAYERS} Plätzen besetzt.`}
              </p>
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
    </div>
  );
}
