// Orakel lobby: a wooden round table with a red tarot cloth, seen from above, with twelve candles, one per zodiac sign. Free signs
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
/** candle spot of sign i, clockwise from the top */
const spot = (i: number): [number, number] => {
  const a = -Math.PI / 2 + (i / N) * Math.PI * 2;
  return [CX + Math.cos(a) * RX, CY + Math.sin(a) * RY];
};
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
    if (seen.current && [...now].some((id) => !seen.current!.has(id))) play('join');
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
          <DoorIcon size={15} /> Zurück zur Spieleauswahl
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
        <p className="orl__sub">{me ? 'Zünde eine Kerze an – ihr Zeichen wird deins.' : 'Sag voraus, wie viele Stiche du holst – und triff genau.'}</p>
      </motion.header>

      {/* ---- the candle circle: twelve zodiac candles on a wooden table with a red tarot cloth ---- */}
      <div className="orl__circle" role="radiogroup" aria-label="Sternzeichen wählen">
        <svg viewBox="0 0 1000 640" className="orl__table" aria-hidden>
          <defs>
            <radialGradient id="orl-wood" cx="50%" cy="40%" r="62%">
              <stop offset="0%" stopColor="#3a2418" />
              <stop offset="70%" stopColor="#24150e" />
              <stop offset="100%" stopColor="#140b07" />
            </radialGradient>
            <radialGradient id="orl-velvet" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#8c1a2c" />
              <stop offset="55%" stopColor="#5a0c1c" />
              <stop offset="100%" stopColor="#2c0510" />
            </radialGradient>
            <linearGradient id="orl-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fbe7b0" />
              <stop offset="50%" stopColor="#c9963f" />
              <stop offset="100%" stopColor="#f3d488" />
            </linearGradient>
            <filter id="orl-nap" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
              <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.16 0" result="a" />
              <feComposite in="a" in2="SourceGraphic" operator="in" />
            </filter>
            {OR_SIGNS.map((sign) => (
              <radialGradient key={sign} id={`orl-pool-${sign}`}>
                <stop offset="0%" stopColor="#ffd27a" stopOpacity="0.55" />
                <stop offset="30%" stopColor={SIGN_COLOR[sign]} stopOpacity="0.2" />
                <stop offset="100%" stopColor="#ffb757" stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>
          {/* table: shadow, wooden top, a bevel highlight */}
          <ellipse cx={CX} cy={CY + 22} rx={RX + 66} ry={RY + 58} fill="#000" opacity="0.5" />
          <ellipse cx={CX} cy={CY + 8} rx={RX + 58} ry={RY + 50} fill="#120905" />
          <ellipse cx={CX} cy={CY} rx={RX + 56} ry={RY + 46} fill="url(#orl-wood)" />
          <ellipse cx={CX} cy={CY} rx={RX + 52} ry={RY + 42} fill="none" stroke="#6a4630" strokeOpacity="0.6" strokeWidth="1.5" />
          {/* the red tarot cloth with gold embroidery */}
          <ellipse cx={CX} cy={CY + 4} rx={RX - 76} ry={RY - 40} fill="#1a0308" opacity="0.6" />
          <ellipse cx={CX} cy={CY} rx={RX - 78} ry={RY - 44} fill="url(#orl-velvet)" />
          <ellipse cx={CX} cy={CY} rx={RX - 78} ry={RY - 44} fill="#fff" filter="url(#orl-nap)" />
          <ellipse cx={CX} cy={CY} rx={RX - 84} ry={RY - 48} fill="none" stroke="url(#orl-gold)" strokeWidth="2.5" />
          <ellipse cx={CX} cy={CY} rx={RX - 92} ry={RY - 53} fill="none" stroke="url(#orl-gold)" strokeWidth="1" strokeDasharray="2 6" />
          <path d={STAR} fill="none" stroke="url(#orl-gold)" strokeOpacity="0.55" strokeWidth="1.2" />
          <ellipse cx={CX} cy={CY} rx={RX * 0.26} ry={RY * 0.26} fill="none" stroke="url(#orl-gold)" strokeOpacity="0.7" strokeWidth="1.4" />
          <ellipse cx={CX} cy={CY} rx={RX * 0.22} ry={RY * 0.22} fill="none" stroke="url(#orl-gold)" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="1 5" />
          {/* gold tassels where the cloth meets each seat */}
          {OR_SIGNS.map((sign, i) => {
            const [x, y] = spot(i);
            const tx = CX + (x - CX) * 0.8;
            const ty = CY + (y - CY) * 0.79;
            return <circle key={sign} cx={tx} cy={ty} r="3.2" fill="url(#orl-gold)" />;
          })}
          {/* warm light on the table under every lit candle */}
          {OR_SIGNS.map((sign, i) => {
            const owner = seats.find((s) => s.color === sign);
            const [x, y] = spot(i);
            return <motion.ellipse key={sign} cx={x} cy={y} rx="130" ry="74" fill={`url(#orl-pool-${sign})`} style={{ mixBlendMode: 'screen' }} initial={false} animate={{ opacity: owner ? 1 : 0 }} transition={{ duration: 0.8 }} />;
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
              style={{ left: `${x / 10}%`, top: `${(y / 640) * 100}%`, zIndex: 10 + Math.round(depth * 20), ['--s' as string]: 0.82 + depth * 0.28, ['--sc' as string]: SIGN_COLOR[sign] }}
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
                  play('click');
                  onSign(sign);
                }}
              >
                {/* the sign rises in the smoke of a lit candle */}
                <AnimatePresence>
                  {owner && (
                    <motion.span key="smoke" className="orl__smoke" initial={{ opacity: 0, y: 14, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }} transition={{ delay: 0.25, type: 'spring', duration: 0.9, bounce: 0.3 }}>
                      <SignIcon sign={sign} />
                    </motion.span>
                  )}
                </AnimatePresence>
                <span className="orl__flame-wrap">
                  <AnimatePresence>
                    {owner && (
                      <motion.span key="f" className="orl__flame" initial={{ scaleY: 0, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} exit={{ scaleY: 0, opacity: 0, transition: { duration: 0.3 } }} transition={{ type: 'spring', duration: 0.6, bounce: 0.4 }}>
                        <i />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                <span className="orl__wax">
                  <i />
                </span>
                <span className="orl__dish" />
              </button>
              {/* brass plate in front of the candle: the sign and who holds it */}
              <span className="orl__plate">
                <span className="orl__plate-sign">
                  <SignIcon sign={sign} colored={!!owner} />
                </span>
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
            {room.code.split('').map((ch, i) => (
              <motion.span key={i} className="orl__glyph" initial={{ opacity: 0, filter: 'blur(6px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ delay: 0.4 + i * 0.09, duration: 0.5 }}>
                {ch}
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
              <motion.button
                className="or-pill or-pill--go"
                disabled={!canStart}
                whileTap={canStart ? { scale: 0.96 } : undefined}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Karten mischen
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
