// Seeschlacht lobby: room code + invite link, two seats (a person or a bot), the bot's strength, the host starts.

import { SeatFace, faceStyle } from '../profile/SeatFace';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { seToast } from './seToast';
import { seeschlacht, SE_SEAT_COLORS, type FbSeat, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { play } from '../../audio/sound';
import { BotIcon, CheckIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, XIcon } from '../common';
import { AnchorIcon, ShipIcon } from './SeIcons';
import { GO, LABEL, PANEL, PILL } from './seStyle';

interface Props {
  room: RoomInfo;
  seats: FbSeat[];
  level: seeschlacht.BotLevel;
  onLevel: (l: seeschlacht.BotLevel) => void;
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

const LEVEL_NAMES: Record<seeschlacht.BotLevel, string> = { easy: 'Leicht', medium: 'Mittel', hard: 'Schwer' };

export function SeLobby({ room, seats, level, onLevel, playerId, isHost, hostTab, onAddBot, onRemove, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= seeschlacht.SE_PLAYERS;
  const hasBot = seats.some((s) => s.isBot);
  const firstEmpty = SE_SEAT_COLORS.find((c) => !seats.some((s) => s.color === c));
  const host = seats.find((s) => s.id === room.hostId);

  // the host's last bot strength comes back
  const savedLevel = useRef(true);
  useEffect(() => {
    if (!savedLevel.current || !isHost) return;
    savedLevel.current = false;
    const l = localStorage.getItem('se-level') as seeschlacht.BotLevel | null;
    if (l && seeschlacht.BOT_LEVELS.includes(l) && l !== level) onLevel(l);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost]);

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
      seToast('Link kopiert', 'Schick ihn an deinen Gegner.');
    } else seToast('Link zum Teilen', link, 10_000);
  }

  return (
    <div className="lobby justify-center select-none [-webkit-user-select:none] [background:radial-gradient(90%_70%_at_50%_30%,#0d3260,#071a33_60%,#020a16)]">
      <Sweep />
      <div className="lobby__top">
        <button className={PILL} onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
        </button>
        <div className="lobby__top-end">{hostTab && <HostChip />}</div>
      </div>

      <motion.section className={`relative w-[min(560px,100%)] m-[auto_0] p-[26px_28px_28px] rounded-[22px] max-[520px]:p-[20px_16px_22px] ${PANEL}`} initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, ease: EASE_OUT }}>
        <header className="text-center">
          <span className="inline-grid place-items-center w-[62px] h-[62px] rounded-[16px] [color:#46b8ff] [background:linear-gradient(135deg,#0d3f78,#071a33)] [box-shadow:0_4px_0_#020a16,inset_0_0_0_2px_#3f9bff]" aria-hidden>
            <AnchorIcon size={38} />
          </span>
          <h1 className="m-[10px_0_4px] [font:900_30px/1.1_system-ui,sans-serif] [letter-spacing:0.02em] uppercase [color:#8fd3ff] [text-shadow:0_3px_0_#04234a]">Seeschlacht</h1>
          <p className="m-0 text-[14px] [color:#a9c7e6]">Versenke die Flotte des Gegners, bevor er deine findet.</p>
        </header>

        <div className="grid justify-items-center gap-[10px] m-[20px_0]">
          <p className={`m-0 ${LABEL}`}>Raumcode</p>
          <div className="flex gap-[8px]" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <motion.span
                key={i}
                className="grid place-items-center size-[54px] rounded-[12px] [font:900_28px/1_ui-monospace,monospace] [color:#8cc8ff] [background:linear-gradient(#071a33,#030c1a)] [border:2px_solid_#3f9bff] [box-shadow:inset_0_0_16px_rgba(70,170,255,0.25),0_6px_0_#020a16] max-[520px]:size-[44px] max-[520px]:text-[22px]"
                initial={{ opacity: 0, y: -26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.07, type: 'spring', duration: 0.5, bounce: 0.4 }}
              >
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
          {SE_SEAT_COLORS.map((color, i) => {
            const s = seats.find((x) => x.color === color);
            return (
              <li key={color} className="min-h-[62px]" style={{ ['--pc' as string]: color }}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {s ? (
                    <motion.div
                      key={s.id}
                      className="relative flex items-center gap-[10px] min-h-[62px] rounded-[14px] p-[10px_52px_10px_10px] [background:rgba(70,170,255,0.07)] [border:1.5px_solid_rgba(140,200,255,0.4)] data-[me]:[border-color:#8fd3ff] data-[me]:[box-shadow:0_0_18px_rgba(70,150,255,0.3)]"
                      data-me={s.id === playerId || undefined}
                      initial={{ y: 14, opacity: 0, scale: 0.9 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      exit={{ y: -8, opacity: 0, transition: { duration: 0.15 } }}
                      transition={{ type: 'spring', duration: 0.45, bounce: 0.35 }}
                    >
                      <span className="grid place-items-center size-[42px] flex-none rounded-[12px] [background:var(--pc)] [color:#031326] [box-shadow:inset_0_-3px_0_rgba(0,0,0,0.25)]" style={faceStyle(room.looks?.[s.id])} aria-hidden>
                        <SeatFace look={room.looks?.[s.id]}>{s.isBot ? <BotIcon size={28} /> : <ShipIcon size={26} />}</SeatFace>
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
                          {s.isBot && <Tag>Bot · {LEVEL_NAMES[level]}</Tag>}
                        </span>
                      </div>
                      {!s.isBot && <span className={isHost && s.id !== playerId ? 'conn-dot !absolute !top-[8px] !right-[8px]' : 'conn-dot !absolute !top-[8px] !right-[8px]'} data-on={s.connected || undefined} title={s.connected ? 'Online' : 'Getrennt'} />}
                      {isHost && s.id !== playerId && (
                        <button className="absolute top-1/2 -mt-[14px] right-[12px] grid place-items-center size-[28px] [&>svg]:size-[11px] p-0 rounded-full cursor-pointer [border:1.5px_solid_rgba(70,150,255,0.8)] [background:rgba(70,170,255,0.12)] [color:#e3f2ff] [transition:transform_240ms_cubic-bezier(0.3,1.6,0.5,1),background-color_150ms] hover:scale-[1.18] hover:[background:rgba(233,96,79,0.6)] active:scale-90" onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`}>
                          <XIcon />
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div key={`empty-${color}`} className="flex items-center justify-between gap-[8px] min-h-[62px] p-[10px_12px] rounded-[14px] [border:2px_dashed_rgba(140,200,255,0.4)] [color:#8cc8ff]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                      <span className="font-[700]">{i === 0 ? 'Kapitän' : 'Gegner gesucht'}</span>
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

        <AnimatePresence initial={false}>
          {hasBot && (
            <motion.div className="flex items-center justify-center gap-[12px] mt-[16px]" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: EASE_OUT }}>
              <span className={LABEL}>Bot</span>
              <div className="relative grid grid-cols-3 p-[4px] rounded-[12px] [background:rgba(0,0,0,0.4)] [box-shadow:inset_0_0_0_1.5px_rgba(70,150,255,0.55)]" role="radiogroup" aria-label="Stärke des Bots">
                <span aria-hidden className={`absolute top-[4px] bottom-[4px] left-[4px] w-[calc(33.333%_-_2.7px)] rounded-[9px] [background:linear-gradient(#8fd3ff,#3f9bff)] [box-shadow:0_3px_10px_-3px_rgba(70,150,255,0.7)] [transition:translate_320ms_cubic-bezier(0.32,0.72,0,1)] motion-reduce:[transition:none] ${level === 'medium' ? 'translate-x-full' : level === 'hard' ? 'translate-x-[200%]' : ''}`} />
                {seeschlacht.BOT_LEVELS.map((l) => (
                  <button
                    key={l}
                    role="radio"
                    aria-checked={level === l}
                    disabled={!isHost}
                    className="relative m-0 border-0 bg-transparent rounded-[9px] p-[7px_16px] text-[14px] font-[800] [color:#e3f2ff] cursor-pointer [transition:transform_120ms_var(--ease-out),color_320ms] active:enabled:[transform:scale(0.96)] disabled:cursor-default aria-checked:[color:#04162e]"
                    onClick={() => {
                      if (level === l) return;
                      play('click');
                      localStorage.setItem('se-level', l);
                      onLevel(l);
                    }}
                  >
                    {LEVEL_NAMES[l]}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid justify-items-center gap-[8px] mt-[22px]">
          {isHost ? (
            <>
              <motion.button
                className={`${PILL} ${GO} relative overflow-hidden !h-[60px] !p-[0_52px] !text-[22px] !rounded-[16px]`}
                disabled={!canStart}
                whileTap={canStart ? { scale: 0.96 } : undefined}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Auslaufen!
                {canStart && <span aria-hidden className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-[34%] [background:linear-gradient(90deg,transparent,rgba(255,255,255,0.55),transparent)]" />}
              </motion.button>
              {count < seeschlacht.SE_PLAYERS && <p className="m-0 text-[13px] [color:#a9c7e6]">Es braucht zwei Kapitäne – lade jemanden ein oder füge einen Bot hinzu.</p>}
            </>
          ) : (
            <div className="waiting m-0 text-[13px] [color:#a9c7e6]">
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
  return (
    <span className={`inline-flex items-center gap-[3px] h-[16px] p-[0_6px] rounded-[6px] text-[10px] font-[800] uppercase [letter-spacing:0.06em] ${gold ? '[background:linear-gradient(180deg,#bfe3ff,#4aa3ff)] [color:#04162e]' : '[background:rgba(70,170,255,0.2)] [color:#d6e8ff]'}`}>{children}</span>
  );
}

/** a slow radar sweep behind the lobby */
function Sweep() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div className="absolute left-1/2 top-1/2 size-[140vmax] -ml-[70vmax] -mt-[70vmax] rounded-full [background:conic-gradient(from_0deg,rgba(70,170,255,0.16),transparent_18%)]" animate={{ rotate: 360 }} transition={{ duration: 9, repeat: Infinity, ease: 'linear' }} />
      <div className="absolute inset-0 [background:repeating-radial-gradient(circle_at_50%_50%,transparent_0,transparent_9vmax,rgba(70,170,255,0.07)_9vmax,rgba(70,170,255,0.07)_9.1vmax)]" />
    </div>
  );
}
