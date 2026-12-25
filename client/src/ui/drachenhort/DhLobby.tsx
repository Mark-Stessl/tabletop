// Drachenhort lobby: room code + invite link, the two modes, six seats (people or bots), the host starts.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { drachenhort, DH_SEAT_COLORS, type DhSeat, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { play } from '../../audio/sound';
import { SeatFace, faceStyle } from '../profile/SeatFace';
import { CheckIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, XIcon, SeatDot } from '../common';
import { Crest, DragonHead, seatOf } from './DhIcons';
import { EMBER, LABEL, PANEL, PILL, TITLE } from './dhStyle';
import { DhNight } from './DhNight';

interface Props {
  room: RoomInfo;
  seats: DhSeat[];
  mode: drachenhort.Mode;
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onMode: (m: drachenhort.Mode) => void;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

const MODES: { id: drachenhort.Mode; name: string; text: string }[] = [
  { id: 'schatz', name: 'Schatzjagd', text: 'Jedes Teil ist Beute. Goldsteine bringen am meisten.' },
  { id: 'klassisch', name: 'Klassisch', text: 'Herausziehen und oben wieder auflegen.' },
];

export function DhLobby({ room, seats, mode, playerId, isHost, hostTab, onMode, onAddBot, onRemove, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= drachenhort.DH_MIN_PLAYERS;
  const firstEmpty = DH_SEAT_COLORS.find((c) => !seats.some((s) => s.color === c));
  const host = seats.find((s) => s.id === room.hostId);

  const seen = useRef<Set<string> | null>(null);
  const ids = seats.map((s) => s.id).join(',');
  useEffect(() => {
    const now = new Set(ids ? ids.split(',') : []);
    if (seen.current && [...now].some((id) => !seen.current!.has(id))) play('join');
    seen.current = now;
  }, [ids]);

  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  async function copyLink() {
    const link = roomLink(room.code);
    if (await copyText(link)) {
      setCopied(true);
      toast('Link kopiert', { id: 'dh-link', description: 'Schick ihn an deine Mitspieler.' });
    } else toast('Link zum Teilen', { id: 'dh-link', description: link, duration: 10_000 });
  }

  return (
    <div className="lobby justify-center select-none [-webkit-user-select:none]">
      <DhNight />
      <div className="lobby__top">
        <button className={PILL} onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
        </button>
        <div className="lobby__top-end">{hostTab && <HostChip />}</div>
      </div>

      <motion.section className={`relative w-[min(640px,100%)] m-[auto_0] p-[24px_28px_26px] rounded-[30px] max-[520px]:p-[20px_16px_22px] ${PANEL}`} initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, ease: EASE_OUT }}>
        <header className="text-center">
          <DragonHead className="inline-block size-[62px]" />
          <h1 className={`m-[4px_0_4px] text-[36px] leading-[1.05] ${TITLE}`}>Drachenhort</h1>
          <p className="m-0 text-[14px] [color:#c9b9a0]">Stiehl Steine aus der Ruine – aber bring sie nicht zum Einsturz.</p>
        </header>

        <div className="grid justify-items-center gap-[10px] m-[16px_0]">
          <p className={`m-0 ${LABEL}`}>Raumcode</p>
          <div className="flex gap-[8px]" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <motion.span
                key={i}
                className={`grid place-items-center w-[52px] h-[60px] rounded-[12px] text-[34px] [border:2px_solid_#a98a5c] [background:linear-gradient(#6f6a78,#47424f)] [box-shadow:inset_0_2px_0_#ffffff33,0_5px_0_#0d0a17] ${TITLE}`}
                initial={{ opacity: 0, y: -26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.07, type: 'spring', duration: 0.5, bounce: 0.4 }}
              >
                {ch}
              </motion.span>
            ))}
          </div>
          <button className={PILL} onClick={copyLink}>
            {copied ? <CheckIcon size={15} /> : <LinkIcon size={15} />}
            {copied ? 'Link kopiert' : 'Einladungslink kopieren'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-[10px] m-[0_0_16px]" role="radiogroup" aria-label="Spielweise">
          {MODES.map((m) => (
            <button
              key={m.id}
              role="radio"
              aria-checked={mode === m.id}
              disabled={!isHost}
              onClick={() => {
                play('click');
                onMode(m.id);
              }}
              className="rounded-[18px] p-[10px_14px] text-left cursor-pointer disabled:cursor-default [border:2px_solid_#a98a5c44] [background:#0d0a1788] [color:#c9b9a0] [transition:transform_160ms_var(--ease-out),border-color_200ms,background-color_200ms] enabled:active:[transform:scale(0.98)] aria-checked:[border-color:#ffc46b] aria-checked:[background:#4a2a2088] aria-checked:[color:#fbeed2]"
            >
              <b className="block [font:900_17px/1.2_Georgia,serif]">{m.name}</b>
              <span className="block mt-[3px] text-[12.5px] leading-[1.35]">{m.text}</span>
            </button>
          ))}
        </div>

        <ul className="grid [grid-template-columns:repeat(2,minmax(0,1fr))] gap-[10px] m-0 p-0 list-none max-[520px]:[grid-template-columns:1fr]" aria-label="Plätze">
          {DH_SEAT_COLORS.map((color) => {
            const s = seats.find((x) => x.color === color);
            return (
              <li key={color} className="min-h-[60px]">
                <AnimatePresence mode="popLayout" initial={false}>
                  {s ? (
                    <motion.div
                      key={s.id}
                      className="relative flex items-center gap-[10px] min-h-[60px] rounded-full p-[8px_40px_8px_10px] has-[button]:pr-[68px] [background:#0d0a17cc] [border:1.5px_solid_#a98a5c66] data-[me]:[border-color:#ffc46b]"
                      data-me={s.id === playerId || undefined}
                      initial={{ y: 14, opacity: 0, scale: 0.9 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      exit={{ y: -8, opacity: 0, transition: { duration: 0.15 } }}
                      transition={{ type: 'spring', duration: 0.45, bounce: 0.35 }}
                    >
                      <span className="grid place-items-center size-[42px] flex-none rounded-full" style={faceStyle(room.looks?.[s.id])} aria-hidden>
                        <SeatFace look={room.looks?.[s.id]}>
                          <Crest seat={seatOf(s.color)} className="size-[40px]" />
                        </SeatFace>
                      </span>
                      <div className="grid min-w-0 flex-1">
                        <span className="truncate font-[800]">{s.name}</span>
                        <span className="flex gap-[4px]">
                          {s.id === playerId && <Tag>Du</Tag>}
                          {s.id === room.hostId && (
                            <Tag gold>
                              <CrownIcon size={10} /> Host
                            </Tag>
                          )}
                          {s.isBot && <Tag>Bot</Tag>}
                        </span>
                      </div>
                      {!s.isBot && <SeatDot on={s.connected} />}
                      {isHost && s.id !== playerId && (
                        <button className="absolute top-1/2 -mt-[14px] right-[36px] grid place-items-center size-[28px] [&>svg]:size-[12px] [&>svg]:block leading-none p-0 rounded-full cursor-pointer [border:1.5px_solid_#a98a5c] [background:#2f2844] [color:#f6ead2] [transition:transform_200ms_var(--ease-out),filter_150ms] hover:brightness-125 active:scale-90" onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`}>
                          <XIcon />
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div key={`empty-${color}`} className="flex items-center justify-between gap-[8px] min-h-[60px] p-[8px_12px_8px_18px] rounded-full [border:2px_dashed_#a98a5c66] [color:#c9b9a0]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                      <span className="font-[700]">Freier Platz</span>
                      {isHost && color === firstEmpty && (
                        <button className={`${PILL} !h-[32px] !p-[0_12px]`} onClick={onAddBot} aria-label="Bot hinzufügen">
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

        <div className="grid justify-items-center gap-[8px] mt-[20px]">
          {isHost ? (
            <>
              <button
                className={`${EMBER} !h-[58px] !p-[0_56px] !text-[22px]`}
                disabled={!canStart}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Los geht's!
              </button>
              {count < drachenhort.DH_MIN_PLAYERS && <p className="m-0 text-[13px] [color:#c9b9a0]">Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.</p>}
            </>
          ) : (
            <div className="waiting m-0 text-[13px] [color:#c9b9a0]">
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

function Tag({ children, gold = false }: { children: ReactNode; gold?: boolean }) {
  return <span className={`inline-flex items-center gap-[3px] h-[16px] p-[0_6px] rounded-full text-[10px] font-[800] uppercase [letter-spacing:0.06em] ${gold ? '[background:#ffc46b] [color:#2a1002]' : '[background:#a98a5c44] [color:#f6ead2]'}`}>{children}</span>;
}
