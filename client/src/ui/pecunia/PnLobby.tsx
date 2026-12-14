// Pecunia lobby: a Roman latrine bench in marble with six holes. Every player takes a seat on it as a
// bust; below it the room code on stone tiles, invite link, bots and the start button.

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import type { FbSeat, RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { play } from '../../audio/sound';
import { BotIcon, CheckIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, XIcon } from '../common';
import { chapters } from './Rules';
import { BTN, CHISEL, CLOSE, COLORS, PRIMARY, LABEL, Laurel, Meander, PANEL, SERIF } from './marble';

const MAX = 6;
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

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
  /** opens the rule book at a chapter */
  onRules: (chapter: number) => void;
}

/** a bust with a laurel wreath, in the player's colour */
export function Bust({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 60 70" className="w-full h-full overflow-visible" aria-hidden>
      <path d="M4 70C4 50 15 41 30 41S56 50 56 70Z" fill={color} />
      <path d="M16 47L38 70H26L9 55Z" fill="#fff" opacity="0.22" />
      <rect x="24" y="33" width="12" height="11" rx="4" fill="#e3c4a0" />
      <circle cx="30" cy="22" r="15" fill="#efd3ae" />
      <path d="M15 22C13 9 22 4 30 4S47 9 45 22C40 14 36 17 30 12C24 17 20 14 15 22Z" fill="#6b4a2a" />
      <g fill="#d9a935" stroke="#8a6412" strokeWidth="0.6">
        {[-1, 1].map((side) =>
          [0, 1, 2, 3].map((i) => (
            <ellipse
              key={side + ':' + i}
              cx={30 + side * (16 - i * 3.4)}
              cy={20 - i * 4.2}
              rx="4.4"
              ry="2"
              transform={`rotate(${side * (68 - i * 17)} ${30 + side * (16 - i * 3.4)} ${20 - i * 4.2})`}
            />
          )),
        )}
      </g>
    </svg>
  );
}

export function PnLobby({ room, seats, myId, host, hostTab, onAdd, onRemove, onStart, onLeave, onRules }: Props) {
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
    <div className="lobby relative [isolation:isolate] [color:#3a170c] gap-[22px] max-[860px]:gap-[16px] [--tip-bg:#fbeccb] [--tip-ink:#4a1a0c] [--tip-line:#8c2a1b] [--coin:#d9a935] [--coin-ink:#2a1c04] [--glow:242_190_118] [--lip:0_2px_0_#8c2a1b]">
      <div
        aria-hidden
        className="fixed inset-0 z-[-1] [background:radial-gradient(80%_55%_at_50%_0%,rgba(255,236,190,0.55),transparent_70%),linear-gradient(180deg,#8c2a1b_0_9%,#f2be76_9%_calc(9%+5px),#dfa56c_calc(9%+5px),#d4935f_58%,#f2be76_58%_calc(58%+5px),#922f20_calc(58%+5px),#5a150c)]"
      >
        {/* two red pilasters with a gold line, like on the wall */}
        {['left-[2vw]', 'right-[2vw]'].map((side) => (
          <span
            key={side}
            className={`absolute ${side} top-[10px] bottom-0 w-[clamp(34px,5vw,74px)] rounded-t-[6px] [background:linear-gradient(90deg,#8c301d_0_18%,#f1c474_18%_23%,#8c301d_23%_77%,#f1c474_77%_82%,#8c301d_82%)] [box-shadow:0_10px_30px_-10px_rgba(46,12,4,0.7)] max-[760px]:hidden`}
          />
        ))}
        <Meander className="absolute inset-x-0 top-0" />
        <Meander className="absolute inset-x-0 bottom-0" />
      </div>

      <div className="my-auto flex w-full flex-col items-center gap-[26px] pb-[40px] max-[860px]:gap-[16px] max-[860px]:pb-0">
      <div className="lobby__top !w-[min(900px,100%)] !mb-0 flex-wrap">
        <button className={BTN} onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="max-[640px]:hidden"> zur Spieleauswahl</span>
        </button>
        {hostTab && <HostChip />}
      </div>

      <motion.header
        className="grid justify-items-center gap-[6px]"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE_OUT }}
      >
        <div className="flex items-center justify-center gap-[14px]">
          <Laurel className="w-[56px] [scale:-1_1] max-[640px]:w-[34px]" />
          <h1 className={`![margin:0] text-center !text-[clamp(24px,4.6vw,52px)] !leading-[1.05] !font-bold ${CHISEL}`}>Pecunia non olet</h1>
          <Laurel className="w-[56px] max-[640px]:w-[34px]" />
        </div>
        <p className={`![margin:0] text-[13px] [letter-spacing:0.42em] uppercase [color:#9a4a1c] ${SERIF}`}>Geld stinkt nicht</p>
      </motion.header>

      {/* ---- the latrine bench ---- */}
      <ul className="![margin:0] !p-0 list-none grid grid-cols-6 w-[min(900px,100%)] max-[700px]:grid-cols-3 max-[700px]:gap-y-[18px]" aria-label="Sitzplätze">
        {Array.from({ length: MAX }, (_, i) => {
          const seat = seats[i];
          const color = COLORS[i]!;
          const mine = !!seat && seat.id === myId;
          return (
            <li key={i} className="relative grid justify-items-center">
              <div className="relative w-[min(92px,80%)] h-[108px] flex items-end justify-center mb-[-14px] z-[2]">
                <AnimatePresence mode="popLayout">
                  {seat ? (
                    <motion.div
                      key={seat.id}
                      className="w-[78px] h-[92px] [filter:drop-shadow(0_8px_6px_rgba(46,12,4,0.35))] max-[420px]:w-[64px] max-[420px]:h-[76px]"
                      initial={{ y: -90, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -40, opacity: 0, transition: { duration: 0.2 } }}
                      transition={{ type: 'spring', duration: 0.6, bounce: 0.35 }}
                    >
                      <Bust color={color} />
                    </motion.div>
                  ) : (
                    host && (
                      <motion.button
                        key="add"
                        className="pn-press mb-[26px] grid place-items-center size-[46px] rounded-full [border:2px_dashed_#c07a28] [background:rgba(255,255,255,0.55)] ![color:#9a4a1c] cursor-pointer [transition:scale_0.15s_ease,background_0.15s_ease] hover:[background:#fbeccb] hover:[scale:1.08] active:[scale:0.9] active:[translate:0_3px]"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onAdd}
                        aria-label="Bot auf diesen Platz setzen"
                      >
                        <PlusIcon size={18} />
                      </motion.button>
                    )
                  )}
                </AnimatePresence>
              </div>
              {/* the slab with its hole */}
              <div
                aria-hidden
                className="relative w-full h-[46px] [background:linear-gradient(180deg,#fbeccb,#e6c38a)] [border-top:2px_solid_#fff] [box-shadow:inset_0_-2px_0_#c99a63,0_12px_14px_-8px_rgba(46,12,4,0.5)]"
              >
                <span className="absolute left-1/2 top-[7px] w-[54%] h-[24px] -translate-x-1/2 rounded-[50%] [background:radial-gradient(ellipse_at_50%_20%,#1c140a,#4a3a24_75%)] [box-shadow:0_1px_0_#fff,inset_0_3px_6px_rgba(0,0,0,0.6)]" />
                <span className="absolute left-1/2 top-[24px] w-[8px] h-[18px] -translate-x-1/2 rounded-b-[6px] [background:#4a3a24]" />
              </div>
              <div aria-hidden className="w-full h-[30px] [background:linear-gradient(180deg,#c07a48,#8c2a1b)] [box-shadow:inset_0_6px_8px_-6px_rgba(46,12,4,0.6)]">
                <span className={`block text-center text-[13px] leading-[30px] [color:#ffe2ab] ${SERIF}`}>{NUMERALS[i]}</span>
              </div>
              {/* name plate */}
              <div className="mt-[8px] min-h-[30px] flex justify-center">
                {seat ? (
                  <span
                    className="inline-flex items-center gap-[5px] max-w-[130px] px-[11px] py-[6px] rounded-[999px] [background:#fbeccb] [box-shadow:0_0_0_2px_var(--c),0_6px_12px_-8px_rgba(46,12,4,0.8)] [font:700_12.5px/1.1_var(--font-sans)] whitespace-nowrap"
                    style={{ ['--c' as string]: color }}
                  >
                    {seat.id === room.hostId && <CrownIcon size={11} />}
                    {seat.isBot && <BotIcon size={12} />}
                    <span className="truncate">{mine ? 'Du' : seat.name}</span>
                  </span>
                ) : (
                  <span className="self-center [font:600_12px/1_var(--font-sans)] [color:#7a4a2c]">frei</span>
                )}
              </div>
              {host && seat && !mine && (
                <button
                  className={`absolute z-[3] top-[14px] right-[8%] size-[26px] [&>svg]:size-[11px] ${CLOSE}`}
                  onClick={() => onRemove(seat.id)}
                  aria-label={`${seat.name} entfernen`}
                >
                  <XIcon />
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {/* ---- code, link, bots, start ---- */}
      <motion.section
        className={`relative grid grid-cols-[1fr_1.25fr_2fr] items-center gap-[14px] w-[min(900px,100%)] p-[22px_26px] max-[760px]:grid-cols-1 max-[760px]:justify-items-center max-[760px]:p-[18px] ${PANEL}`}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.45, ease: EASE_OUT }}
      >
        <div className="grid justify-items-start gap-[8px] max-[760px]:justify-items-center">
          <p className={LABEL}>Raumcode</p>
          <div className="flex gap-[6px]" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <motion.b
                key={i}
                className={`grid place-items-center w-[50px] h-[62px] rounded-[9px] [border:2px_solid_#f2be76] [background:linear-gradient(180deg,#b9452c,#8c2a1b_65%,#751f12)] [box-shadow:0_5px_0_#4d130a,0_10px_14px_-8px_rgba(30,6,2,0.8)] text-[38px] uppercase [color:#ffdf8a] [text-shadow:0_2px_0_#4d130a] ${SERIF}`}
                initial={{ opacity: 0, rotateX: 90 }}
                animate={{ opacity: 1, rotateX: 0 }}
                transition={{ delay: 0.3 + i * 0.09, type: 'spring', duration: 0.7, bounce: 0.3 }}
              >
                {ch}
              </motion.b>
            ))}
          </div>
        </div>

        <div className="grid justify-items-center gap-[10px] px-[10px] [border-inline:2px_solid_rgba(192,122,40,0.45)] max-[760px]:w-full max-[760px]:px-0 max-[760px]:py-[14px] max-[760px]:[border-inline:0] max-[760px]:[border-block:2px_solid_rgba(192,122,40,0.45)]">
          <p className={LABEL}>
            Spieler · <NumberFlow value={count} /> / {MAX}
          </p>
          <div className="flex flex-wrap justify-center gap-[8px]">
            <button className={BTN} onClick={copyLink}>
              {copied ? <CheckIcon size={14} /> : <LinkIcon size={14} />}
              {copied ? 'Kopiert' : 'Einladen'}
            </button>
            {host && count < MAX && (
              <button className={BTN} onClick={onAdd}>
                <PlusIcon size={14} /> Bot
              </button>
            )}
          </div>
        </div>

        <div className="grid justify-items-center gap-[10px] px-[18px] max-[760px]:w-full max-[760px]:px-0">
          {host ? (
            <>
              <motion.button
                className={`relative w-full overflow-hidden !min-h-[58px] !text-[19px] ${PRIMARY}`}
                disabled={!canStart}
                whileTap={canStart ? { scale: 0.96 } : undefined}
                onClick={() => {
                  onStart();
                }}
              >
                Spiel beginnen
                {canStart && (
                  <span aria-hidden className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-[34%] [background:linear-gradient(90deg,transparent,rgba(255,255,255,0.6),transparent)]" />
                )}
              </motion.button>
              {count < 2 && <p className="![margin:0] [font:600_12px/1.3_var(--font-sans)] [color:#7a4a2c]">Mindestens 2 Spieler</p>}
            </>
          ) : (
            <p className="![margin:0] [font:600_13px/1.3_var(--font-sans)] [color:#7a4a2c]">Warten auf {hostSeat?.name ?? 'den Host'}…</p>
          )}
        </div>

      </motion.section>

      <motion.section
        aria-label="Regelbuch"
        className={`grid w-[min(900px,100%)] justify-items-center gap-[12px] p-[16px_26px_18px] max-[760px]:p-[14px] ${PANEL}`}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.45, ease: EASE_OUT }}
      >
        <button className="flex items-center gap-[12px] cursor-pointer [border:0] [background:none] p-0" onClick={() => onRules(0)}>
          <Laurel className="w-[30px] [scale:-1_1]" />
          <span className={`text-[20px] ${CHISEL}`}>Regelbuch</span>
          <Laurel className="w-[30px]" />
        </button>
        <div className="grid w-full grid-cols-4 gap-[9px] max-[700px]:grid-cols-2">
          {chapters.map((name, i) => (
            <motion.button
              key={name}
              className="pn-press flex items-center justify-center gap-[6px] rounded-[999px] px-[13px] py-[9px] cursor-pointer [border:1px_solid_#c99a63] [background:#fbeccb] ![color:#6e2a14] ![font:700_13px/1_var(--font-sans)] [box-shadow:0_3px_0_#c99a63] [transition:background_0.2s,box-shadow_0.1s] hover:[background:#fff3d6] active:[box-shadow:0_0_0_#c99a63]"
              whileHover={{ y: -2 }}
              whileTap={{ y: 3, scale: 0.96 }}
              onClick={() => onRules(i)}
            >
              <i className="not-italic opacity-55">{['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][i]}</i>
              {name}
            </motion.button>
          ))}
        </div>
      </motion.section>
      </div>
    </div>
  );
}
