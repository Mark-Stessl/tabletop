// Zinnenwacht lobby: room code + invite link, four seats (people or bots), host starts the game.

import { SeatFace, faceStyle } from '../profile/SeatFace';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { zinnenwacht, ZW_SEAT_COLORS, type ZwSeat, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { play } from '../../audio/sound';
import { CardTop, CheckIcon, copyText, CrownIcon, EASE_OUT, LinkIcon, PlusIcon, SeatDot, XIcon } from '../common';
import { GO, LABEL, PANEL, PILL, TITLE } from './zwStyle';
import { Shield, houseName, zwToast } from './ZwParts';

interface Props {
  room: RoomInfo;
  seats: ZwSeat[];
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  /** move into another house */
  onHouse: (house: number) => void;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

export function ZwLobby({ room, seats, playerId, isHost, hostTab, onHouse, onAddBot, onRemove, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= zinnenwacht.ZW_MIN_PLAYERS;
  const firstEmpty = zinnenwacht.HOUSE_ORDER.map((h) => ZW_SEAT_COLORS[h]).find((c) => !seats.some((s) => s.color === c));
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

  const take = (house: number) => {
    play('click');
    onHouse(house);
  };

  async function copyLink() {
    const link = roomLink(room.code);
    if (await copyText(link)) {
      setCopied(true);
      zwToast('Link kopiert', 'Schick ihn an deine Mitspieler.');
    } else zwToast('Link zum Teilen', link, 3500);
  }

  return (
    <div className="lobby justify-center select-none [-webkit-user-select:none]">

      <motion.section className={`relative w-[min(640px,100%)] m-[auto_0] p-[26px_28px_28px] rounded-[18px] max-[520px]:p-[20px_16px_22px] ${PANEL}`} initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, ease: EASE_OUT }}>
        <CardTop onLeave={onLeave} hostTab={hostTab} />
        <header className="text-center">
          <Shield house={0} size="w-[46px]" />
          <h1 className={`m-[10px_0_4px] ${TITLE}`}>ZINNENWACHT</h1>
          <p className="m-0 text-[14px] [letter-spacing:0.05em] [color:#aab0b6]">Das Rennen zur Feste – bring einen Ritter zum Burgtor.</p>
        </header>

        <div className="grid justify-items-center gap-[10px] m-[20px_0]">
          <p className={`m-0 ${LABEL}`}>Raumcode</p>
          <div className="flex gap-[8px]" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <motion.span key={i} className="mt-[8px] grid place-items-center w-[46px] h-[54px] rounded-[8px] [background:linear-gradient(#4a5057,#363b41)] [border:2px_solid_#8a929a] [box-shadow:inset_0_2px_0_rgba(255,255,255,0.18),0_4px_0_#0c0e10] [font:900_34px/1_Georgia,serif] [color:#eceef0] [text-shadow:0_2px_0_#000]" initial={{ opacity: 0, y: -26 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.07, type: 'spring', duration: 0.5, bounce: 0.4 }}>
                {ch}
              </motion.span>
            ))}
          </div>
          <button className={PILL} onClick={copyLink}>
            <span className="relative inline-grid size-[15px] place-items-center">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span key={copied ? 'ok' : 'link'} className="inline-grid place-items-center" initial={{ opacity: 0, scale: 0.4, rotate: -30 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.4, rotate: 30 }} transition={{ type: 'spring', stiffness: 500, damping: 26 }}>
                  {copied ? <CheckIcon size={15} /> : <LinkIcon size={15} />}
                </motion.span>
              </AnimatePresence>
            </span>
            {copied ? 'Link kopiert' : 'Einladungslink kopieren'}
          </button>
        </div>

        <ul className="grid [grid-template-columns:repeat(2,minmax(0,1fr))] gap-[10px] m-0 p-0 list-none max-[520px]:[grid-template-columns:1fr]" aria-label="Plätze">
          {ZW_SEAT_COLORS.map((color, house) => {
            const s = seats.find((x) => x.color === color);
            return (
              <li key={color} className="min-h-[64px]">
                <AnimatePresence mode="popLayout" initial={false}>
                  {s ? (
                    <motion.div
                      key={s.id}
                      className="relative flex items-center gap-[10px] min-h-[64px] rounded-[12px] p-[8px_40px_8px_10px] has-[button]:pr-[68px] [background:#1a1d20dd] [border:1.5px_solid_#6c747c] data-[me]:[border-color:#aab0b6] data-[me]:[box-shadow:0_0_16px_rgba(190,196,202,0.35)]"
                      data-me={s.id === playerId || undefined}
                      initial={{ y: 14, opacity: 0, scale: 0.9 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      exit={{ y: -8, opacity: 0, transition: { duration: 0.15 } }}
                      transition={{ type: 'spring', duration: 0.45, bounce: 0.35 }}
                    >
                      <span className="grid place-items-center size-[44px] flex-none rounded-full" style={{ ...faceStyle(room.looks?.[s.id]) }} aria-hidden>
                        <SeatFace look={room.looks?.[s.id]}>
                          <Shield house={house} size="w-[34px]" />
                        </SeatFace>
                      </span>
                      <div className="grid min-w-0 flex-1">
                        <span className="truncate font-[800]">{s.name}</span>
                        <span className="flex flex-wrap gap-[4px] items-center">
                          <span className="inline-flex items-center gap-[4px] text-[11px] font-[700] [color:#aab0b6]"><Shield house={house} size="w-[13px]" />{houseName(house)}</span>
                          {s.id === playerId && <Tag>Du</Tag>}
                          {s.id === room.hostId && (
                            <Tag gold>
                              <CrownIcon size={10} /> Host
                            </Tag>
                          )}
                                                    {s.isBot && <button className="h-[18px] rounded-[5px] p-[0_7px] text-[11px] font-[800] leading-none cursor-pointer [border:1px_solid_#8a929a] [background:#3a4046] [color:#f0e6cf] [transition:filter_160ms,transform_160ms] hover:brightness-130 active:scale-95" title="Mit diesem Bot das Haus tauschen" onClick={() => take(house)}>Tauschen</button>}
                        </span>
                      </div>
                      {!s.isBot && <SeatDot on={s.connected} className="top-[9px] right-[12px] [--dot-r:6px]" />}
                      {isHost && s.id !== playerId && (
                        <button className={`absolute top-1/2 -mt-[14px] ${s.isBot ? 'right-[16px]' : 'right-[36px]'} grid place-items-center size-[28px] [&>svg]:size-[12px] [&>svg]:block leading-none p-0 rounded-[8px] cursor-pointer [border:2px_solid_#8a929a] [background:linear-gradient(#4a5057,#2f3438)] [box-shadow:0_2px_0_#0c0e10] [color:#f0e6cf] [transition:transform_240ms_cubic-bezier(0.3,1.6,0.5,1),filter_150ms] hover:scale-[1.12] hover:brightness-110 active:scale-90`} onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`}>
                          <XIcon />
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div key={`empty-${color}`} className="flex items-center justify-between gap-[8px] min-h-[64px] p-[10px_12px] rounded-[12px] [border:2px_dashed_#6c747c] [color:#aeb2b6]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                      <button className="group/h flex min-w-0 flex-1 items-center gap-[10px] border-0 bg-transparent p-0 text-left [color:inherit] cursor-pointer" onClick={() => take(house)}>
                        <span className="grid size-[44px] flex-none place-items-center opacity-45 [transition:opacity_160ms,transform_220ms_cubic-bezier(0.23,1,0.32,1)] group-hover/h:opacity-100 group-active/h:scale-95">
                          <Shield house={house} size="w-[34px]" />
                        </span>
                        <span className="grid">
                          <b className="font-[800] [transition:color_160ms] group-hover/h:[color:#f0e6cf]">{houseName(house)}</b>
                          <small className="text-[12px] font-[600]">Haus wählen</small>
                        </span>
                      </button>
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

        <div className="grid justify-items-center gap-[8px] mt-[22px]">
          {isHost ? (
            <>
              <button
                className={`${PILL} ${GO} !h-[60px] !p-[0_52px] !text-[22px] [font-family:Georgia,serif] [letter-spacing:0.08em]`}
                disabled={!canStart}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                ZUR FESTE!
              </button>
              {count < zinnenwacht.ZW_MIN_PLAYERS && <p className="m-0 text-[13px] [color:#c9c3b2]">Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.</p>}
            </>
          ) : (
            <div className="waiting m-0 text-[13px] [color:#c9c3b2]">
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
  return <span className={`inline-flex items-center gap-[3px] h-[16px] p-[0_6px] rounded-[5px] text-[10px] font-[800] uppercase [letter-spacing:0.06em] ${gold ? '[background:linear-gradient(180deg,#dfe3e6,#aab0b6)] [color:#15181a]' : '[background:#6c747c66] [color:#f0e6cf]'}`}>{children}</span>;
}
