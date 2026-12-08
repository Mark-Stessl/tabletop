// Farbblitz lobby: room code + invite link, six seats (people or bots), host starts the game.

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { FB_MAX_PLAYERS, FB_MIN_PLAYERS, FB_SEAT_COLORS, type farbblitz, type FbSeat, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { BotIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, SPRING, XIcon } from '../common';
import { TokenStart } from '../tokens';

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

  const harsh = mode === 'gnadenlos';
  const CODE_COLORS = ['#e0413a', '#f2b51d', '#2f9e5b', '#2f6fd6'];

  return (
    <div className="lobby fbl" data-mode={mode}>
      <div className="lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
          <SoundToggle />
        </div>
      </div>

      <motion.section
        className="fbl__table"
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
      >
        {/* header: the lightning band with the game name */}
        <header className="fbl__head">
          <svg className="fbl__band" viewBox="0 0 600 90" preserveAspectRatio="none" aria-hidden>
            <path d="M0 30 L250 22 L238 44 L600 34 L600 60 L330 66 L342 46 L0 58 Z" />
          </svg>
          <h1 className="fbl__title">
            <svg viewBox="0 0 48 48" aria-hidden>
              <path d="M28 4 10 27h12l-4 17 20-25H26Z" />
            </svg>
            Farbblitz
          </h1>
        </header>

        {/* the room code as four cards */}
        <div className="fbl__code-wrap">
          <p className="fbl__label">Raumcode</p>
          <div className="fbl__code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <motion.span
                key={i}
                className="fbl__code-card"
                style={{ ['--cc' as string]: CODE_COLORS[i % 4], ['--tilt' as string]: `${(i - 1.5) * 4}deg` }}
                initial={{ opacity: 0, y: -30, rotateY: 90 }}
                animate={{ opacity: 1, y: 0, rotateY: 0 }}
                transition={{ delay: 0.1 + i * 0.07, type: 'spring', duration: 0.5, bounce: 0.35 }}
              >
                <i aria-hidden>{ch}</i>
                {ch}
                <i aria-hidden>{ch}</i>
              </motion.span>
            ))}
          </div>
          <button className="fb-pill-btn fbl__copy" onClick={copyLink}>
            <LinkIcon size={15} /> Einladungslink kopieren
          </button>
        </div>

        {/* the rules: the host picks, everybody sees */}
        <div className="fbl__modes" role="radiogroup" aria-label="Spielmodus">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              className="fbl__mode"
              data-mode={m.id}
              data-on={mode === m.id || undefined}
              disabled={!isHost}
              onClick={() => {
                if (mode === m.id) return;
                play('click');
                onMode(m.id);
              }}
            >
              <span className="fbl__mode-art" aria-hidden>
                {m.id === 'classic' ? (
                  <>
                    <b style={{ background: '#e0413a' }} />
                    <b style={{ background: '#f2b51d' }} />
                    <b style={{ background: '#2f9e5b' }} />
                    <b style={{ background: '#2f6fd6' }} />
                  </>
                ) : (
                  <span className="fbl__mode-ten">+10</span>
                )}
              </span>
              <span className="fbl__mode-title">{m.title}</span>
              <span className="fbl__mode-text">{m.text}</span>
              {mode === m.id && (
                <motion.span layoutId="fbl-mode-check" className="fbl__mode-check" transition={SPRING}>
                  Gewählt
                </motion.span>
              )}
            </button>
          ))}
        </div>

        {/* six seats: card backs that flip over when somebody sits down */}
        <ul className="fbl__seats" aria-label="Plätze">
          {FB_SEAT_COLORS.map((color) => {
            const s = seats.find((x) => x.color === color);
            return (
              <li key={color} className="fbl__slot" style={seatStyle(color)}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {s ? (
                    <motion.div
                      key={s.id}
                      className="fbl__seat"
                      data-me={s.id === playerId || undefined}
                      initial={{ rotateY: -90, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      exit={{ rotateY: 90, opacity: 0, transition: { duration: 0.15 } }}
                      transition={{ type: 'spring', duration: 0.45, bounce: 0.25 }}
                    >
                      <span className="fbl__avatar" aria-hidden>
                        {s.isBot ? <BotIcon size={16} /> : s.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="fbl__seat-body">
                        <div className="fbl__seat-name">
                          <span className="truncate">{s.name}</span>
                        </div>
                        <div className="fbl__seat-tags">
                          {s.id === playerId && <span className="fbl__tag" data-tone="me">Du</span>}
                          {s.id === room.hostId && (
                            <span className="fbl__tag" data-tone="host">
                              <CrownIcon size={10} /> Host
                            </span>
                          )}
                          {s.isBot && <span className="fbl__tag">Bot</span>}
                        </div>
                      </div>
                      {!s.isBot && <span className="conn-dot" data-on={s.connected || undefined} title={s.connected ? 'Online' : 'Getrennt'} />}
                      {isHost && s.id !== playerId && (
                        <button className="icon-btn fbl__remove" onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`} title="Entfernen">
                          <XIcon />
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div
                      key={`empty-${color}`}
                      className="fbl__seat fbl__seat--empty"
                      initial={{ rotateY: 90, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      exit={{ rotateY: -90, opacity: 0, transition: { duration: 0.12 } }}
                      transition={{ duration: 0.25, ease: EASE_OUT }}
                    >
                      <span className="fbl__back" aria-hidden>
                        <svg viewBox="0 0 48 48">
                          <path d="M28 4 10 27h12l-4 17 20-25H26Z" />
                        </svg>
                      </span>
                      <span className="fbl__free">Freier Platz</span>
                      {isHost && color === firstEmpty && (
                        <button className="fb-pill-btn fbl__add" onClick={onAddBot} aria-label="Bot hinzufügen" title="Bot hinzufügen">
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

        <div className="fbl__footer">
          {isHost ? (
            <>
              <TokenStart
                game="farbblitz"
                variant={harsh ? 'harsh' : undefined}
                ready={canStart}
                icon={
                  <svg viewBox="0 0 48 48">
                    <path d="M28 4 10 27h12l-4 17 20-25H26Z" fill="currentColor" />
                  </svg>
                }
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                {harsh ? 'Gnadenlos starten' : 'Spiel starten'}
              </TokenStart>
              <p className="fbl__hint">
                {count < FB_MIN_PLAYERS
                  ? 'Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.'
                  : `${count} von ${FB_MAX_PLAYERS} Plätzen besetzt.`}
              </p>
            </>
          ) : (
            <div className="waiting fbl__hint">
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
