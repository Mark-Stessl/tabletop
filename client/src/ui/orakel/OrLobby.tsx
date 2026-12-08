// Orakel lobby: a dark round table seen from above with twelve candles, one per zodiac sign. Free signs
// are unlit candles with their sign faint above the wick; taking one lights it, the sign rises in the
// smoke and warm light spreads on the table. Below it a frosted-glass panel holds the room code, invite
// link, bots and the start button.

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { orakel, OR_SIGNS, type OrSeat, type OrSign, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { BotIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, XIcon } from '../common';
import { TokenStart } from '../tokens';
import { OrakelOrb, SIGN_COLOR, SIGN_LABEL, SignIcon } from './OrIcons';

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

  async function copyLink() {
    const link = roomLink(room.code);
    if (await copyText(link)) toast.success('Link kopiert', { description: 'Schick ihn an deine Mitspieler.' });
    else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }

  return (
    <div className="lobby orl">
      <div className="orl__sky" aria-hidden>
        <span className="orl__aurora" />
      </div>
      <div className="lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
          <SoundToggle />
        </div>
      </div>

      <motion.header className="orl__head" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE_OUT }}>
        <span className="orl__logo" aria-hidden>
          <OrakelOrb />
        </span>
        <h1 className="orl__title">Orakel</h1>

      </motion.header>

      {/* ---- the candle circle: twelve zodiac candles around a dark table ---- */}
      <div className="orl__circle" role="radiogroup" aria-label="Sternzeichen wählen">
        <svg viewBox="0 0 1000 640" className="orl__table" aria-hidden>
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
          <ellipse cx={CX} cy={CY} rx={RX + 56} ry={RY + 44} fill="url(#orl-wood)" stroke="#3b2a2a" strokeWidth="3" />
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
              className="orl__candle"
              style={{ left: `${x / 10}%`, top: `${(y / 640) * 100}%`, zIndex: 10 + Math.round(depth * 20), ['--s' as string]: 0.8 + depth * 0.3, ['--sc' as string]: SIGN_COLOR[sign] }}
              data-lit={!!owner || undefined}
              data-mine={mine || undefined}
            >
              <button
                className="orl__wick"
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
                <span className="orl__flame-wrap">
                  <AnimatePresence>
                    {owner && (
                      <motion.span key="f" className="orl__flame" initial={{ scaleY: 0, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} exit={{ scaleY: 0, opacity: 0, transition: { duration: 0.3 } }} transition={{ type: 'spring', duration: 0.6, bounce: 0.4 }}>
                        <i />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                <span className="orl__wax" />
              </button>
              <span className="orl__plate">
                {owner ? (
                  <span className="orl__who">
                    {owner.id === room.hostId && <CrownIcon size={10} />}
                    {owner.isBot && <BotIcon size={11} />}
                    <span className="truncate">{mine ? 'Du' : owner.name}</span>
                    {!owner.isBot && <span className="conn-dot" data-on={owner.connected || undefined} title={owner.connected ? 'Online' : 'Getrennt'} />}
                  </span>
                ) : (
                  <span className="orl__sign-name">{SIGN_LABEL[sign]}</span>
                )}
              </span>
              {isHost && owner && owner.id !== playerId && (
                <button className="orl__kick" onClick={() => onRemove(owner.id)} aria-label={`${owner.name} entfernen`} title="Entfernen">
                  <XIcon />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* ---- glass panel: code, link, bots, start ---- */}
      <motion.section className="orl__panel" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.45, ease: EASE_OUT }}>
        <div className="orl__code-wrap">
          <p className="orl__label">Raumcode</p>
          <div className="orl__code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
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
                <span className="orl__tarot-num">{['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][i]}</span>
                <b className="orl__tarot-ch">{ch}</b>
                <span className="orl__tarot-star" aria-hidden>
                  ✦
                </span>
              </motion.span>
            ))}
          </div>
        </div>

        <div className="orl__seats">
          <p className="orl__label">
            Spieler · {count} / {orakel.OR_MAX_PLAYERS}
          </p>
          <div className="orl__dots" aria-hidden>
            {Array.from({ length: orakel.OR_MAX_PLAYERS }, (_, i) => {
              const s = seats[i];
              return (
                <span key={i} className="orl__dot" data-on={!!s || undefined} style={s ? { ['--sc' as string]: SIGN_COLOR[s.color] } : undefined}>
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
          <div className="orl__actions">
            <button className="or-pill or-pill--small" onClick={copyLink}>
              <LinkIcon size={13} /> Einladen
            </button>
            {isHost && !full && (
              <button className="or-pill or-pill--small" onClick={onAddBot}>
                <PlusIcon size={13} /> Bot
              </button>
            )}
          </div>
        </div>

        <div className="orl__footer">
          {isHost ? (
            <>
              <TokenStart
                game="orakel"
                ready={canStart}
                icon={<span className="tk-start__glyph">✦</span>}
                onClick={() => {
                  play('orClick');
                  onStart();
                }}
              >
                Karten mischen
              </TokenStart>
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
