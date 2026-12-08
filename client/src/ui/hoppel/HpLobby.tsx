// Hoppelstumpf lobby: room code + invite link, four seats (people or bots), host starts the game.

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { hoppel, HP_SEAT_COLORS, type HpSeat, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { BotIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, XIcon } from '../common';
import { RabbitIcon } from './HpIcons';
import { StumpSide } from './HpRules';
import { setHpStyle, useHpStyle, type HpStyle } from '../../scene/hoppel/hpStyle';

const LOOKS: { id: HpStyle; label: string; hint: string }[] = [
  { id: 'toon', label: 'Cartoon', hint: 'Bunt und lädt schnell' },
  { id: 'real', label: 'Realistisch', hint: 'Detailreich, lädt länger' },
];

/** how the stump looks on this device: cartoon or realistic (the board behind the lobby switches right away) */
function LookSwitch() {
  const look = useHpStyle();
  return (
    <div className="hp-look">
      <span className="hpl__label">Aussehen</span>
      <div className="hp-look__seg" role="radiogroup" aria-label="Aussehen des Baumstumpfs">
        {LOOKS.map((l) => (
          <button
            key={l.id}
            role="radio"
            aria-checked={look === l.id}
            title={l.hint}
            className="hp-look__opt"
            data-on={look === l.id || undefined}
            onClick={() => {
              if (look === l.id) return;
              play('click');
              setHpStyle(l.id);
            }}
          >
            {look === l.id && <motion.span layoutId="hp-look-thumb" className="hp-look__thumb" transition={{ type: 'spring', duration: 0.35, bounce: 0.2 }} />}
            <span className="hp-look__text">{l.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

interface Props {
  room: RoomInfo;
  seats: HpSeat[];
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

export function HpLobby({ room, seats, playerId, isHost, hostTab, onAddBot, onRemove, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= hoppel.HP_MIN_PLAYERS;
  const firstEmpty = HP_SEAT_COLORS.find((c) => !seats.some((s) => s.color === c));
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
    <div className="lobby hpl">
      <div className="lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
          <SoundToggle />
        </div>
      </div>

      <motion.section className="hpl__card" initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, ease: EASE_OUT }}>
        <header className="hpl__head">
          <span className="hpl__badge" aria-hidden>
            <RabbitIcon size={30} />
          </span>
          <h1 className="hpl__title">Hoppelstumpf</h1>
          <p className="hpl__sub">Hoppel den Baumstumpf hinauf zur goldenen Eichel – aber Vorsicht vor den Löchern!</p>
        </header>

        <div className="hpl__code-wrap">
          <p className="hpl__label">Raumcode</p>
          <div className="hpl__code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <motion.span
                key={i}
                className="hpl__block"
                style={{ ['--cc' as string]: HP_SEAT_COLORS[i % 4], ['--tilt' as string]: `${(i - 1.5) * 3}deg` }}
                initial={{ opacity: 0, y: -26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.07, type: 'spring', duration: 0.5, bounce: 0.45 }}
              >
                {ch}
              </motion.span>
            ))}
          </div>
          <button className="hp-pill" onClick={copyLink}>
            <LinkIcon size={15} /> Einladungslink kopieren
          </button>
        </div>

        <ul className="hpl__seats" aria-label="Plätze">
          {HP_SEAT_COLORS.map((color) => {
            const s = seats.find((x) => x.color === color);
            return (
              <li key={color} className="hpl__slot" style={{ ['--pc' as string]: color }}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {s ? (
                    <motion.div
                      key={s.id}
                      className="hpl__seat"
                      data-me={s.id === playerId || undefined}
                      initial={{ y: 14, opacity: 0, scale: 0.9 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      exit={{ y: -8, opacity: 0, transition: { duration: 0.15 } }}
                      transition={{ type: 'spring', duration: 0.45, bounce: 0.35 }}
                    >
                      <span className="hpl__avatar" aria-hidden>
                        {s.isBot ? <BotIcon size={16} /> : <RabbitIcon size={20} />}
                      </span>
                      <div className="hpl__seat-body">
                        <span className="truncate hpl__name">{s.name}</span>
                        <span className="hpl__tags">
                          {s.id === playerId && <span className="hpl__tag">Du</span>}
                          {s.id === room.hostId && (
                            <span className="hpl__tag">
                              <CrownIcon size={10} /> Host
                            </span>
                          )}
                          {s.isBot && <span className="hpl__tag">Bot</span>}
                        </span>
                      </div>
                      {!s.isBot && <span className="conn-dot" data-on={s.connected || undefined} title={s.connected ? 'Online' : 'Getrennt'} />}
                      {isHost && s.id !== playerId && (
                        <button className="icon-btn" onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`} title="Entfernen">
                          <XIcon />
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div key={`empty-${color}`} className="hpl__seat hpl__seat--empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                      <span className="hpl__free">Freier Platz</span>
                      {isHost && color === firstEmpty && (
                        <button className="hp-pill hp-pill--small" onClick={onAddBot} aria-label="Bot hinzufügen" title="Bot hinzufügen">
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

        <LookSwitch />

        <div className="hpl__footer">
          {isHost ? (
            <>
              <motion.button
                className="hp-pill hp-pill--go"
                disabled={!canStart}
                whileTap={canStart ? { scale: 0.96 } : undefined}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Los geht's!
              </motion.button>
              <p className="hpl__hint">{count < hoppel.HP_MIN_PLAYERS ? 'Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.' : `${count} von ${hoppel.HP_MAX_PLAYERS} Plätzen besetzt.`}</p>
            </>
          ) : (
            <div className="waiting hpl__hint">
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
      <StumpSide />
    </div>
  );
}
