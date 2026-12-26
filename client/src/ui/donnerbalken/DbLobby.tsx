// Donnerbalken's lobby: four outhouse stalls in front of the tavern. A free stall is shut (the host
// puts a bot in with a knock); when somebody sits down, the door swings open on their coat of arms.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { DB_SEAT_COLORS, type FbSeat, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { play } from '../../audio/sound';
import { BackIcon, BotIcon, CheckIcon, copyText, CrownIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, SeatDot, XIcon } from '../common';
import { SeatFace, faceStyle } from '../profile/SeatFace';

const MAX = 4;
const ROMAN = ['I', 'II', 'III', 'IV'];
const ROOFS = ['#a8442e', '#23776a', '#33579a', '#93332a'];

const WOOD = '[background:repeating-linear-gradient(90deg,#0000_0_31px,#2a150a80_31px_33px),linear-gradient(180deg,#8d5526,#633614)]';
/** a wooden sign hanging from the stalls */
const SIGN = 'relative grid h-[138px] content-center justify-items-center gap-[12px] rounded-[12px] p-[14px_16px] [border:4px_solid_#3a1f0c] [background:repeating-linear-gradient(0deg,#0000_0_33px,#2a150a88_33px_35px),linear-gradient(#8d5526,#5d3012)] [box-shadow:0_22px_30px_-16px_#000]';
const BTN =
  'inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-[8px] rounded-[12px] [border:2px_solid_#d9a94a88] px-[16px] [background:#2c1a0d] [color:#ffebb0] [font:800_13px/1_var(--font-sans)] [box-shadow:0_4px_0_#160b04] [transition:translate_0.14s_cubic-bezier(0.23,1,0.32,1),border-color_0.15s_ease] hover:[border-color:#ffd779] active:[translate:0_3px] active:[box-shadow:0_1px_0_#160b04]';

const REMOVE = 'absolute !p-0 grid size-[24px] cursor-pointer place-items-center rounded-full [border:2px_solid_#ffd779] [background:#2c1a0d] [color:#ffebb0] [box-shadow:0_3px_6px_#0009] [transition:background-color_0.15s_ease,scale_0.14s_ease] hover:[background:#8f2b22] active:[scale:0.92]';

/** the two ropes a sign hangs on */
function Ropes() {
  return ['left-[24px]', 'right-[24px]'].map((at) => <i key={at} aria-hidden className={`absolute ${at} top-[-44px] h-[42px] w-[4px] [background:repeating-linear-gradient(#d9a94a_0_5px,#5a3a14_5px_8px)]`} />);
}

interface Props {
  room: RoomInfo;
  seats: FbSeat[];
  myId: string | null;
  host: boolean;
  hostTab: boolean;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onStart: () => void;
  onLeave: () => void;
  /** opens the rule book (unset while it is being fetched) */
  onRules?: () => void;
}

function Heart() {
  return (
    <svg viewBox="0 0 40 36" className="mx-auto w-[38%]" aria-hidden>
      <path d="M20 34C2 22 4 6 13 5Q19 5 20 11Q21 5 27 5C36 6 38 22 20 34Z" fill="#160a04" stroke="#3c1f0b" strokeWidth="3" />
    </svg>
  );
}

export function DbLobby({ room, seats, myId, host, hostTab, onAdd, onRemove, onStart, onLeave, onRules }: Props) {
  const count = seats.length;
  const canStart = host && count >= 2;
  const hostSeat = seats.find((s) => s.id === room.hostId);

  const seen = useRef<Set<string> | null>(null);
  const ids = seats.map((s) => s.id).join(',');
  useEffect(() => {
    const now = new Set(ids ? ids.split(',') : []);
    if (seen.current && [...now].some((id) => !seen.current!.has(id))) play('place');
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
      toast.success('Link kopiert', { description: 'Schick ihn an deine Mitspieler.' });
    } else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }

  return (
    <div className="absolute inset-0 overflow-y-auto [background:radial-gradient(90%_70%_at_50%_40%,#160b0666,#0d0603e6)] [color:#ffebb0]">
      <div className="flex min-h-full flex-col items-center justify-center gap-[clamp(14px,3vh,30px)] px-[16px] py-[18px]">
        <motion.header className="text-center" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE_OUT }}>
          <h1 className="![margin:0] !text-[clamp(34px,6vw,76px)] !leading-[1.05] !font-bold [font-family:Georgia,serif] [color:#ffe9a8] [text-shadow:0_4px_0_#7f421d,0_10px_22px_#000c]">Donnerbalken</h1>
          <p className="![margin:6px_0_0] text-[13px] uppercase [letter-spacing:0.4em] [color:#ffcf7a]">Das Burgturnier der stillen Örtchen</p>
          <p className="![margin:8px_0_0] hidden text-[13px] [color:#ffdf9c] max-[860px]:block">Am schönsten spielt es sich am Computer.</p>
        </motion.header>

        <ul className="relative z-[2] ![margin:0] !p-0 grid w-[min(860px,100%)] list-none grid-cols-4 gap-[clamp(8px,2vw,24px)] max-[620px]:grid-cols-2" aria-label="Sitzplätze">
          {Array.from({ length: MAX }, (_, i) => {
            const seat = seats[i];
            const mine = !!seat && seat.id === myId;
            const color = seat?.color ?? DB_SEAT_COLORS[i]!;
            const knock = !seat && host;
            return (
              <motion.li key={i} className="relative hover:z-[5]" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 + i * 0.06, duration: 0.45, ease: EASE_OUT }}>
                {/* the roof */}
                <div aria-hidden className="relative z-[2] mx-[-6%] h-[clamp(34px,6vh,58px)] [clip-path:polygon(50%_0,100%_100%,0_100%)]" style={{ background: ROOFS[i] }}>
                  <span className="absolute inset-x-0 bottom-[6px] text-center text-[14px] [font-family:Georgia,serif] font-bold [color:#ffdf8a]">{ROMAN[i]}</span>
                </div>
                <div className={`relative aspect-[3/4.4] [perspective:900px] p-[8px] [border:4px_solid_#3a1f0c] [box-shadow:0_22px_30px_-18px_#000] ${WOOD}`}>
                  {/* inside: who sits there */}
                  <div className="relative grid size-full place-content-center justify-items-center gap-[10px] overflow-hidden [background:radial-gradient(80%_60%_at_50%_38%,#ffcf6a66,#2a1207_75%)]">
                    {seat && (
                      <>
                        <span className="relative">
                          <span
                            className="grid size-[clamp(54px,7vw,84px)] place-items-center rounded-full text-[28px] font-[900] [color:#fff] [text-shadow:0_2px_3px_#0009]"
                            style={{ '--pc': color, background: color, ...faceStyle(room.looks?.[seat.id], 4) } as CSSProperties}
                          >
                            <SeatFace look={room.looks?.[seat.id]}>{seat.isBot ? <BotIcon size={28} /> : seat.name.slice(0, 1).toUpperCase()}</SeatFace>
                          </span>
                        </span>
                        <span className="flex max-w-full items-center gap-[5px] rounded-full px-[10px] py-[6px] [font:800_13px/1.1_var(--font-sans)] [color:#fff]" style={{ background: color }}>
                          {seat.id === room.hostId && !(mine && hostTab) && <CrownIcon size={12} />}
                          <span className="max-w-[9ch] truncate">{mine ? 'Du' : seat.name}</span>
                        </span>
                      </>
                    )}
                  </div>
                  {/* the door swings open when somebody sits down */}
                  <motion.button
                    type="button"
                    className={`absolute inset-[8px] flex origin-left flex-col items-center justify-start gap-[14%] pt-[22%] [border:3px_solid_#3c1f0b] [color:#ffebb0] [backface-visibility:hidden] ${WOOD} ${knock ? 'cursor-pointer hover:[filter:brightness(1.18)]' : 'cursor-default'} ${seat ? 'pointer-events-none' : ''}`}
                    initial={false}
                    animate={{ rotateY: seat ? -118 : 0 }}
                    whileTap={knock ? { scale: 0.97 } : undefined}
                    transition={{ type: 'spring', duration: 0.75, bounce: 0.25 }}
                    onClick={knock ? onAdd : undefined}
                    disabled={!knock}
                    aria-label={knock ? `Bot in Häuschen ${ROMAN[i]} setzen` : `Häuschen ${ROMAN[i]} frei`}
                    aria-hidden={!!seat}
                    tabIndex={seat ? -1 : 0}
                  >
                    <Heart />
                    <span className="flex items-center gap-[6px] rounded-full [background:#160a04b3] px-[11px] py-[6px] [font:800_12px/1_var(--font-sans)]">
                      {knock ? (
                        <>
                          <PlusIcon size={12} /> Bot
                        </>
                      ) : (
                        'frei'
                      )}
                    </span>
                    <span aria-hidden className="absolute right-[10%] top-[54%] size-[11px] rounded-full [background:radial-gradient(circle_at_35%_30%,#fff0b0,#c8842b)]" />
                  </motion.button>
                  {mine && hostTab && (
                    <span className="db-host absolute inset-x-0 bottom-[20px] z-[3] flex justify-center">
                      <HostChip />
                    </span>
                  )}
                  {seat && !seat.isBot && <SeatDot on={seat.connected} className="z-[3] top-[18px] right-[18px] [--dot-rim:#b9f29a] [--dot-bg:#3b9a2f] [--dot-lip:0_3px_6px_#0009]" />}
                  {/* a bot has no online dot: its ✕ takes that corner */}
                  {host && seat && !mine && (
                    <button type="button" className={`${REMOVE} top-[16px] z-[3] ${seat.isBot ? 'right-[16px]' : 'right-[42px]'}`} onClick={() => onRemove(seat.id)} aria-label={`${seat.name} entfernen`}>
                      <XIcon size={11} />
                    </button>
                  )}
                </div>
              </motion.li>
            );
          })}
        </ul>

        <motion.section
          className="grid w-[min(860px,100%)] grid-cols-[200px_1fr_200px] gap-[26px] max-[760px]:grid-cols-1 max-[760px]:gap-[14px]"
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.45, ease: EASE_OUT }}
        >
          <div className={SIGN}>
            <Ropes />
            <button className={`${BTN} w-full ![border-color:#f0a58c] ![background:linear-gradient(#c23f2c,#8f2419)] ![color:#fff1e2] hover:![border-color:#ffd9c9]`} onClick={onLeave} aria-label="Zurück zur Spieleauswahl">
              <BackIcon size={16} /> Zurück
            </button>
            <button className={`${BTN} w-full disabled:opacity-50`} onClick={onRules} disabled={!onRules}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden>
                <path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14" />
              </svg>
              Regeln
            </button>
          </div>
          <div className={SIGN}>
            <Ropes />
            {host ? (
            <motion.button
              className="min-h-[62px] w-full cursor-pointer rounded-[14px] [border:2px_solid_#fff0b0] px-[30px] [background:linear-gradient(180deg,#ffd779,#c8842b)] [color:#2a1207] [font:800_22px/1_Georgia,serif] [box-shadow:0_5px_0_#7f421d] disabled:cursor-default disabled:opacity-45"
              disabled={!canStart}
              whileHover={canStart ? { y: -2 } : undefined}
              whileTap={canStart ? { y: 4, scale: 0.98 } : undefined}
              onClick={onStart}
            >
              Turnier beginnen
            </motion.button>
            ) : (
              <p className="![margin:0] text-center [font:700_18px/1.3_Georgia,serif] [color:#ffebb0]">Warten auf {hostSeat?.name ?? 'den Gastgeber'} …</p>
            )}
            <p className="![margin:0] [font:700_13px/1.3_var(--font-sans)] [color:#ffdf9c]">{host && count < 2 ? 'Mindestens 2 Spieler' : `${count} von ${MAX} Häuschen besetzt`}</p>
          </div>
          <div className={SIGN}>
            <Ropes />
            <div className="flex gap-[5px]" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
              {room.code.split('').map((ch, i) => (
                <b key={i} className="grid h-[44px] w-[36px] place-items-center rounded-[8px] [border:2px_solid_#d9a94a] [background:linear-gradient(180deg,#8d5526,#4c2711)] text-[25px] uppercase [font-family:Georgia,serif] [color:#ffdf8a] [box-shadow:0_4px_0_#160b04]">
                  {ch}
                </b>
              ))}
            </div>
            <button className={`${BTN} w-full`} onClick={copyLink}>
              {copied ? <CheckIcon size={14} /> : <LinkIcon size={14} />}
              {copied ? 'Kopiert' : 'Einladen'}
            </button>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
