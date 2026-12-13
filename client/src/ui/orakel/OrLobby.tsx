// Orakel lobby: a dark round table seen from above with twelve candles, one per zodiac sign. Free signs
// are unlit candles with their sign faint above the wick; taking one lights it, the sign rises in the
// smoke and warm light spreads on the table. Below it a frosted-glass panel holds the room code, invite
// link, bots and the start button.

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import { orakel, OR_SIGNS, type OrSeat, type OrSign, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { play } from '../../audio/sound';
import { BotIcon, CheckIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, XIcon } from '../common';
import { OrakelOrb, SIGN_COLOR, SIGN_LABEL, SignIcon } from './OrIcons';
import { BRASS, BRASS_BTN, CornerStars } from './brass';

interface Props {
  room: RoomInfo;
  seats: OrSeat[];
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onSign: (sign: OrSign) => void;
  onStart: () => void;
  onLeave: () => void;
}

const N = OR_SIGNS.length;
/** the candle ring (viewBox 1000 × 640) */
const CX = 500;
const CY = 330;
const RX = 410;
const RY = 215;
/** candle spots clockwise from the top, evenly spaced along the ellipse (equal arc length, not equal angle) */
const SPOTS: [number, number][] = (() => {
  const steps = 2400;
  const pts: [number, number][] = [];
  const len: number[] = [0];
  for (let k = 0; k <= steps; k++) {
    const a = -Math.PI / 2 + (k / steps) * Math.PI * 2;
    pts.push([CX + Math.cos(a) * RX, CY + Math.sin(a) * RY]);
    if (k) len.push(len[k - 1]! + Math.hypot(pts[k]![0] - pts[k - 1]![0], pts[k]![1] - pts[k - 1]![1]));
  }
  const total = len[steps]!;
  return Array.from({ length: N }, (_, i) => {
    const want = (i / N) * total;
    let k = 0;
    while (len[k]! < want) k++;
    return pts[k]!;
  });
})();
const spot = (i: number): [number, number] => SPOTS[i % N]!;
/** a star line joining every fifth candle */
const STAR = Array.from({ length: N + 1 }, (_, k) => {
  const [x, y] = spot((k * 5) % N);
  const sx = CX + (x - CX) * 0.8;
  const sy = CY + (y - CY) * 0.8;
  return `${k ? 'L' : 'M'}${sx.toFixed(1)} ${sy.toFixed(1)}`;
}).join(' ');

export function OrLobby({ room, seats, playerId, isHost, hostTab, onAddBot, onRemove, onSign, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= orakel.OR_MIN_PLAYERS;
  const full = count >= orakel.OR_MAX_PLAYERS;
  const host = seats.find((s) => s.id === room.hostId);
  const me = seats.find((s) => s.id === playerId);

  const seen = useRef<Set<string> | null>(null);
  const ids = seats.map((s) => s.id).join(',');
  useEffect(() => {
    const now = new Set(ids ? ids.split(',') : []);
    if (seen.current && [...now].some((id) => !seen.current!.has(id))) play('orJoin');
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
    }
    else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }

  return (
    <div className="lobby orl relative [isolation:isolate] [color:#e6ecff] gap-[18px] max-[860px]:gap-[10px]">
      <div className="fixed inset-0 z-[-1] overflow-hidden [background:radial-gradient(1px_1px_at_12%_18%,_#fff8,_transparent),_radial-gradient(1px_1px_at_72%_12%,_#fff9,_transparent),_radial-gradient(1.5px_1.5px_at_88%_46%,_#fffa,_transparent),_radial-gradient(1px_1px_at_33%_76%,_#fff7,_transparent),_radial-gradient(1.5px_1.5px_at_58%_88%,_#fff8,_transparent),_radial-gradient(1px_1px_at_6%_62%,_#fff6,_transparent),_radial-gradient(70%_55%_at_50%_110%,_rgba(150,_90,_220,_0.3),_transparent_70%),_radial-gradient(60%_45%_at_50%_30%,_rgba(58,_98,_200,_0.22),_transparent_70%),_linear-gradient(180deg,_#08091f,_#120c2c_55%,_#0b0a1f)]" aria-hidden>
        <span className="absolute [inset:-20%] [background:conic-gradient(from_0deg_at_50%_60%,_transparent_0_20%,_rgba(233,_199,_123,_0.08)_28%,_transparent_36%_60%,_rgba(120,_150,_255,_0.1)_70%,_transparent_80%)] [filter:blur(40px)] [animation:orl-aurora_40s_linear_infinite] motion-reduce:[animation:none]" />
      </div>
      <div className="lobby__top [&_:is(.btn,.host-chip)]:![border:1px_solid_#e9c77b] [&_:is(.btn,.host-chip)]:![background:radial-gradient(130%_130%_at_50%_0%,_#2c2364,_#100c29_72%)] [&_:is(.btn,.host-chip)]:![color:#f6dc98] [&_:is(.btn,.host-chip)]:![box-shadow:0_0_0_3px_#0c0a22,_0_0_0_4px_rgba(233,199,123,0.6),_0_12px_22px_-12px_#000] [&_.btn:hover]:![box-shadow:0_0_0_3px_#0c0a22,_0_0_0_4px_#f6dc98,_0_0_22px_0_rgba(246,220,152,0.7)]">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
        </div>
      </div>

      <motion.header className="orl__head" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE_OUT }}>
        <span className="grid [place-items:center] w-[48px] h-[48px] rounded-[50%] [color:#9cc8ff] [background:radial-gradient(circle_at_40%_35%,_#23408a,_#0b1230)] [box-shadow:0_0_0_1px_rgba(233,_199,_123,_0.5),_0_0_30px_-4px_rgba(90,_150,_255,_0.7)]" aria-hidden>
          <OrakelOrb />
        </span>
        <h1 className="orl__title">Orakel</h1>

      </motion.header>

      {/* ---- the candle circle: twelve zodiac candles around a dark table ---- */}
      <div className="relative w-[min(1000px,_100%)] [aspect-ratio:1000_/_640] m-[10px_0_6px]" role="radiogroup" aria-label="Sternzeichen wählen">
        <svg viewBox="0 0 1000 640" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden>
          <defs>
            <radialGradient id="orl-wood" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#2a1d2e" />
              <stop offset="70%" stopColor="#1a121f" />
              <stop offset="100%" stopColor="#0f0a14" />
            </radialGradient>
            {OR_SIGNS.map((sign) => (
              <radialGradient key={sign} id={`orl-pool-${sign}`}>
                <stop offset="0%" stopColor={SIGN_COLOR[sign]} stopOpacity="0.5" />
                <stop offset="35%" stopColor="#ffb757" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#ffb757" stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>
          <ellipse cx={CX} cy={CY + 14} rx={RX + 60} ry={RY + 50} fill="#000" opacity="0.45" />
          <ellipse cx={CX} cy={CY} rx={RX + 56} ry={RY + 44} fill="url(#orl-wood)" stroke="#e9c77b" strokeOpacity="0.75" strokeWidth="2.5" />
          <ellipse cx={CX} cy={CY} rx={RX + 46} ry={RY + 35} fill="none" stroke="#e9c77b" strokeOpacity="0.35" strokeWidth="1.2" />
          <ellipse cx={CX} cy={CY} rx={RX - 70} ry={RY - 42} fill="none" stroke="#e0344f" strokeOpacity="0.75" strokeWidth="1.6" />
          <ellipse cx={CX} cy={CY} rx={RX - 86} ry={RY - 52} fill="none" stroke="#e0344f" strokeOpacity="0.5" strokeWidth="1.1" strokeDasharray="3 9" />
          {/* a twelve-pointed star line between the seats */}
          <path d={STAR} fill="none" stroke="#e0344f" strokeOpacity="0.5" strokeWidth="1.3" style={{ filter: "drop-shadow(0 0 4px rgba(224, 52, 79, 0.6))" }} />
          {/* warm light on the table under every lit candle */}
          {OR_SIGNS.map((sign, i) => {
            const owner = seats.find((s) => s.color === sign);
            const [x, y] = spot(i);
            return <motion.ellipse key={sign} cx={x} cy={y + 18} rx="120" ry="70" fill={`url(#orl-pool-${sign})`} initial={false} animate={{ opacity: owner ? 1 : 0 }} transition={{ duration: 0.8 }} />;
          })}
        </svg>


        {OR_SIGNS.map((sign, i) => {
          const owner = seats.find((s) => s.color === sign);
          const mine = !!owner && owner.id === playerId;
          const taken = !!owner && !mine;
          const [x, y] = spot(i);
          const depth = (y - (CY - RY)) / (2 * RY); // 0 at the back, 1 at the front
          return (
            <div
              key={sign}
              className="orl__candle [--cw:clamp(16px,_2.4vw,_24px)] absolute grid [justify-items:center] [translate:-50%_-88%] [scale:var(--s)] [transform-origin:50%_100%] max-[860px]:[--cw:13px]"
              style={{ left: `${x / 10}%`, top: `${(y / 640) * 100}%`, zIndex: 10 + Math.round(depth * 20), ['--s' as string]: 0.8 + depth * 0.3, ['--sc' as string]: SIGN_COLOR[sign] }}
              data-lit={!!owner || undefined}
              data-mine={mine || undefined}
            >
              <button
                className="orl__wick relative grid [justify-items:center] p-[0_8px] [border:0] [background:none] cursor-pointer disabled:cursor-default"
                role="radio"
                aria-checked={mine}
                aria-label={owner ? `${SIGN_LABEL[sign]} – ${owner.name}` : `${SIGN_LABEL[sign]} – frei, anzünden`}
                disabled={!me || taken}
                onClick={() => {
                  if (mine || !me) return;
                  play('orClick');
                  onSign(sign);
                }}
              >
                <motion.span className="orl__glyph-float" initial={false} animate={owner ? { y: -8, opacity: 1, scale: 1 } : { y: 0, opacity: 0.35, scale: 0.85 }} transition={{ type: 'spring', duration: 0.8, bounce: 0.3 }}>
                  <SignIcon sign={sign} colored={!!owner} />
                </motion.span>
                <span className="relative block w-[var(--cw)] [height:calc(var(--cw)_*_1.25)] after:content-[''] after:absolute after:left-[50%] after:bottom-[0] after:w-[2px] after:h-[28%] after:[translate:-50%_0] after:rounded-[2px] after:[background:#2a2420]">
                  <AnimatePresence>
                    {owner && (
                      <motion.span key="f" className="orl__flame" initial={{ scaleY: 0, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} exit={{ scaleY: 0, opacity: 0, transition: { duration: 0.3 } }} transition={{ type: 'spring', duration: 0.6, bounce: 0.4 }}>
                        <i />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                <span className="orl__wax block w-[var(--cw)] [height:calc(var(--cw)_*_2.3)] [border-radius:4px_4px_3px_3px] [background:linear-gradient(90deg,_#b9a98a,_#efe4c8_35%,_#fff8e6_50%,_#d9caa6_80%,_#a8987a)] [box-shadow:0_6px_10px_-4px_rgba(0,_0,_0,_0.7)] [transition:filter_0.4s_ease]" />
              </button>
              <span className="mt-[6px] grid [justify-items:center]">
                {owner ? (
                  <span className="orl__who inline-flex items-center gap-[3px] max-w-[120px] p-[3px_7px] rounded-[999px] [border:1px_solid_rgba(233,_199,_123,_0.25)] [background:rgba(10,_8,_26,_0.72)] [color:#fff] [font:600_11px/1.1_var(--font-sans)] whitespace-nowrap max-[860px]:text-[9.5px] max-[860px]:p-[2px_5px]">
                    {owner.id === room.hostId && <CrownIcon size={10} />}
                    {owner.isBot && <BotIcon size={11} />}
                    <span className="truncate">{mine ? 'Du' : owner.name}</span>
                    {!owner.isBot && <span className="conn-dot" data-on={owner.connected || undefined} title={owner.connected ? 'Online' : 'Getrennt'} />}
                  </span>
                ) : (
                  <span className="[color:rgba(214,_200,_160,_0.55)] [font:700_9.5px/1_var(--font-display)] [letter-spacing:0.12em] uppercase max-[860px]:text-[7.5px]">{SIGN_LABEL[sign]}</span>
                )}
              </span>
              {isHost && owner && owner.id !== playerId && (
                <button className="orl__kick absolute z-[4] grid [place-items:center] size-[20px] p-[0] rounded-[50%] [border:1px_solid_#7a5a1c] [background:linear-gradient(180deg,_#f6dc98,_#d9a94a)] [color:#1b1405] cursor-pointer [box-shadow:0_4px_12px_-2px_rgba(233,_180,_80,_0.6),_inset_0_1px_0_rgba(255,_255,_255,_0.6)] [transition:transform_0.15s_var(--ease-out),_background_0.15s,_color_0.15s] hover:[background:#1b1405] hover:[color:#f6dc98] active:[transform:scale(0.9)] [&>svg]:size-[10px]" onClick={() => onRemove(owner.id)} aria-label={`${owner.name} entfernen`} title="Entfernen">
                  <XIcon />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* ---- glass panel: code, link, bots, start ---- */}
      <motion.section className={`orl__panel relative ${BRASS}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.45, ease: EASE_OUT }}>
        <CornerStars />
        <div className="orl__code-wrap">
          <p className="orl__label m-[0_0_8px] [color:rgba(214,_224,_255,_0.6)] [font:700_11px/1_var(--font-sans)] [letter-spacing:0.14em] uppercase">Raumcode</p>
          <div className="flex gap-[6px] p-[6px_4px_10px] [perspective:700px]" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {/* every letter a small tarot card, turned over one after another and laid out as a fan */}
            {room.code.split('').map((ch, i, all) => (
              <motion.span
                key={i}
                className="orl__tarot"
                style={{ ['--r' as string]: `${(i - (all.length - 1) / 2) * 5}deg`, ['--y' as string]: `${Math.abs(i - (all.length - 1) / 2) * 3}px` }}
                initial={{ rotateY: 180, opacity: 0 }}
                animate={{ rotateY: 0, opacity: 1 }}
                transition={{ delay: 0.45 + i * 0.13, type: 'spring', duration: 0.9, bounce: 0.25 }}
              >
                <span className="mt-[3px] [color:rgba(233,_199,_123,_0.8)] [font:700_7.5px/1_var(--font-display)] [letter-spacing:0.12em]">{['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][i]}</span>
                <b className="orl__tarot-ch">{ch}</b>
                <span className="mb-[3px] [color:#e9c77b] text-[8px] [line-height:1] opacity-[0.85]" aria-hidden>
                  ✦
                </span>
              </motion.span>
            ))}
          </div>
        </div>

        <div className="grid [justify-items:center]">
          <p className="orl__label m-[0_0_8px] [color:rgba(214,_224,_255,_0.6)] [font:700_11px/1_var(--font-sans)] [letter-spacing:0.14em] uppercase">
            Spieler · <NumberFlow value={count} /> / {orakel.OR_MAX_PLAYERS}
          </p>
          <div className="flex gap-[8px] mb-[10px]" aria-hidden>
            {Array.from({ length: orakel.OR_MAX_PLAYERS }, (_, i) => {
              const s = seats[i];
              return (
                <span key={i} className="orl__dot grid [place-items:center] w-[28px] h-[28px] rounded-[50%] [border:1px_dashed_rgba(214,_224,_255,_0.22)] data-[on]:[border:1px_solid_var(--sc)] data-[on]:[background:rgba(8,_8,_28,_0.6)] data-[on]:[box-shadow:0_0_14px_-3px_var(--sc)]" data-on={!!s || undefined} style={s ? { ['--sc' as string]: SIGN_COLOR[s.color] } : undefined}>
                  <AnimatePresence>
                    {s && (
                      <motion.i key={s.id} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', duration: 0.4, bounce: 0.4 }}>
                        <SignIcon sign={s.color} />
                      </motion.i>
                    )}
                  </AnimatePresence>
                </span>
              );
            })}
          </div>
          <div className="flex gap-[8px]">
            <button className={`or-pill or-pill--small !min-h-[34px] ${BRASS_BTN}`} onClick={copyLink}>
              <span className="relative inline-grid size-[13px] [place-items:center]">
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={copied ? 'ok' : 'link'}
                    className="inline-grid [place-items:center]"
                    initial={{ opacity: 0, scale: 0.4, rotate: -30 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.4, rotate: 30 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 26 }}
                  >
                    {copied ? <CheckIcon size={13} /> : <LinkIcon size={13} />}
                  </motion.span>
                </AnimatePresence>
              </span>
              {copied ? 'Kopiert' : 'Einladen'}
            </button>
            {isHost && !full && (
              <button className={`or-pill or-pill--small !min-h-[34px] ${BRASS_BTN}`} onClick={onAddBot}>
                <PlusIcon size={13} /> Bot
              </button>
            )}
          </div>
        </div>

        <div className="grid [justify-items:center] gap-[8px]">
          {isHost ? (
            <>
              <motion.button
                className="or-pill or-pill--go relative overflow-hidden [box-shadow:0_0_0_3px_#0c0a22,_0_0_0_4px_#f6dc98,_0_0_26px_-4px_rgba(246,220,152,0.8)]! disabled:[box-shadow:0_0_0_3px_#0c0a22,_0_0_0_4px_rgba(233,199,123,0.45)]!"
                disabled={!canStart}
                whileTap={canStart ? { scale: 0.96 } : undefined}
                onClick={() => {
                  play('orClick');
                  onStart();
                }}
              >
                Karten mischen
                {canStart && <span aria-hidden className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-[34%] [background:linear-gradient(90deg,transparent,rgba(255,_255,_255,_0.5),transparent)]" />}
              </motion.button>
              <p className="orl__hint">{count < orakel.OR_MIN_PLAYERS ? `Mindestens ${orakel.OR_MIN_PLAYERS} Spieler` : `${orakel.roundsFor(count)} Runden`}</p>
            </>
          ) : (
            <div className="waiting orl__hint">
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
