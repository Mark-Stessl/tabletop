// Orakel lobby: a night-sky star map around the glowing orb. Each seat is a constellation that lights
// up (lines drawn star to star, the player's sky sign in its middle) when somebody sits down. Beside
// it: room code, invite link, the sign picker and the start button.

import { useEffect, useMemo, useRef } from 'react';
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

/** six small constellations (local coordinates around their centre, viewBox units) */
const SHAPES: [number, number][][] = [
  [[-70, -20], [-30, -45], [10, -25], [45, -50], [70, -10], [30, 30]],
  [[-60, 30], [-40, -30], [0, -55], [40, -30], [60, 30], [0, 10]],
  [[-75, 0], [-35, -35], [0, 0], [35, -35], [75, 0], [0, 45]],
  [[-60, -45], [-20, -10], [-50, 35], [20, 20], [60, 45], [55, -30]],
  [[-70, 25], [-30, 40], [10, 15], [40, -25], [70, -45], [0, -40]],
  [[-55, -40], [0, -60], [55, -40], [40, 25], [-40, 25], [0, 50]],
];
const R = 330;
const CX = 500;
const CY = 500;
/** constellation centre for seat i (clockwise from the top) */
const centre = (i: number): [number, number] => {
  const a = -Math.PI / 2 + (i / OR_SIGNS.length) * Math.PI * 2;
  return [CX + Math.cos(a) * R, CY + Math.sin(a) * R * 0.86];
};

/** deterministic background stars */
function useSky(n: number) {
  return useMemo(() => {
    let x = 12345;
    const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: n }, () => ({ x: rnd() * 1000, y: rnd() * 1000, r: 0.6 + rnd() * 1.8, d: rnd() * 4 }));
  }, [n]);
}

export function OrLobby({ room, seats, playerId, isHost, hostTab, onAddBot, onRemove, onSign, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= orakel.OR_MIN_PLAYERS;
  const host = seats.find((s) => s.id === room.hostId);
  const me = seats.find((s) => s.id === playerId);
  const sky = useSky(140);
  const firstFree = OR_SIGNS.length > count ? count : -1;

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
      <div className="orl__sky" aria-hidden />
      <div className="lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück zur Spieleauswahl
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
          <SoundToggle />
        </div>
      </div>

      <div className="orl__layout">
        {/* ---- the star map: one constellation per seat ---- */}
        <div className="orl__map">
          <svg viewBox="0 0 1000 1000" className="orl__svg" aria-hidden>
            <defs>
              <radialGradient id="orl-orb" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#bfe1ff" />
                <stop offset="45%" stopColor="#4a8df0" />
                <stop offset="100%" stopColor="#13306d" />
              </radialGradient>
              <filter id="orl-glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="6" />
              </filter>
            </defs>
            {sky.map((s, i) => (
              <circle key={i} className="orl__twinkle" cx={s.x} cy={s.y} r={s.r} style={{ animationDelay: `${s.d}s` }} />
            ))}
            <circle cx={CX} cy={CY} r={R} className="orl__ring" />
            <circle cx={CX} cy={CY} r={R * 0.58} className="orl__ring orl__ring--inner" />
            {/* the orb in the middle */}
            <g className="orl__orb">
              <circle cx={CX} cy={CY} r="86" fill="#4a8df0" opacity="0.35" filter="url(#orl-glow)" />
              <circle cx={CX} cy={CY} r="62" fill="url(#orl-orb)" />
              <ellipse cx={CX} cy={CY} rx="104" ry="26" fill="none" stroke="#e9c77b" strokeWidth="4" transform={`rotate(-16 ${CX} ${CY})`} />
              <circle cx={CX - 20} cy={CY - 22} r="14" fill="#fff" opacity="0.35" />
            </g>
            {OR_SIGNS.map((_, i) => {
              const s = seats[i];
              const [x, y] = centre(i);
              const pts = SHAPES[i]!.map(([dx, dy]) => [x + dx, y + dy] as const);
              const col = s ? SIGN_COLOR[s.color] : '#8da0d8';
              const d = pts.map((p, k) => `${k ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
              return (
                <g key={i} style={{ color: col }}>
                  <AnimatePresence>
                    {s && (
                      <motion.path
                        key={s.id}
                        d={d}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 0.75 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 1.1, ease: EASE_OUT }}
                      />
                    )}
                  </AnimatePresence>
                  {pts.map(([px, py], k) => (
                    <motion.circle
                      key={k}
                      cx={px}
                      cy={py}
                      fill="currentColor"
                      animate={{ r: s ? (k === 0 ? 7 : 5) : 3, opacity: s ? 1 : 0.35 }}
                      transition={{ delay: s ? k * 0.12 : 0, duration: 0.4 }}
                    />
                  ))}
                </g>
              );
            })}
          </svg>
          {/* labels and buttons sit over the map in % of its box */}
          {OR_SIGNS.map((_, i) => {
            const s = seats[i];
            const [x, y] = centre(i);
            return (
              <div key={i} className="orl__seat" style={{ left: `${x / 10}%`, top: `${y / 10}%` }} data-me={s?.id === playerId || undefined}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {s ? (
                    <motion.div
                      key={s.id}
                      className="orl__star"
                      style={{ ['--sc' as string]: SIGN_COLOR[s.color] }}
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.15 } }}
                      transition={{ type: 'spring', duration: 0.5, bounce: 0.35 }}
                    >
                      <span className="orl__sign">
                        <SignIcon sign={s.color} />
                      </span>
                      <span className="orl__name">
                        <span className="truncate">{s.name}</span>
                        {s.id === room.hostId && <CrownIcon size={11} />}
                        {s.isBot && <BotIcon size={12} />}
                        {!s.isBot && <span className="conn-dot" data-on={s.connected || undefined} title={s.connected ? 'Online' : 'Getrennt'} />}
                      </span>
                      {isHost && s.id !== playerId && (
                        <button className="orl__kick" onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`} title="Entfernen">
                          <XIcon />
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div key="free" className="orl__free" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      {isHost && i === firstFree ? (
                        <button className="or-pill or-pill--small" onClick={onAddBot}>
                          <PlusIcon size={13} /> Bot
                        </button>
                      ) : (
                        <span>frei</span>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* ---- the card: code, link, sign, start ---- */}
        <motion.section className="orl__card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE_OUT }}>
          <header className="orl__head">
            <span className="orl__logo" aria-hidden>
              <OrakelOrb />
            </span>
            <h1 className="orl__title">Orakel</h1>
            <p className="orl__sub">Sag voraus, wie viele Stiche du holst – und triff genau.</p>
          </header>

          <div className="orl__code-wrap">
            <p className="orl__label">Raumcode</p>
            <div className="orl__code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
              {room.code.split('').map((ch, i) => (
                <motion.span key={i} className="orl__glyph" initial={{ opacity: 0, filter: 'blur(6px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ delay: 0.15 + i * 0.09, duration: 0.5 }}>
                  {ch}
                </motion.span>
              ))}
            </div>
            <button className="or-pill" onClick={copyLink}>
              <LinkIcon size={15} /> Einladungslink kopieren
            </button>
          </div>

          {me && (
            <div className="orl__signs">
              <p className="orl__label">Dein Sternzeichen</p>
              <div className="orl__sign-row" role="radiogroup" aria-label="Sternzeichen wählen">
                {OR_SIGNS.map((sign) => {
                  const owner = seats.find((s) => s.color === sign);
                  const mine = owner?.id === playerId;
                  const taken = !!owner && !mine;
                  return (
                    <button
                      key={sign}
                      role="radio"
                      aria-checked={mine}
                      className="orl__sign-btn"
                      style={{ ['--sc' as string]: SIGN_COLOR[sign] }}
                      data-on={mine || undefined}
                      disabled={taken}
                      title={taken ? `${SIGN_LABEL[sign]} – ${owner!.name}` : SIGN_LABEL[sign]}
                      onClick={() => {
                        if (mine) return;
                        play('click');
                        onSign(sign);
                      }}
                    >
                      {mine && <motion.span layoutId="orl-sign" className="orl__sign-thumb" transition={{ type: 'spring', duration: 0.4, bounce: 0.25 }} />}
                      <span className="orl__sign-ico">
                        <SignIcon sign={sign} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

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
                <p className="orl__hint">
                  {count < orakel.OR_MIN_PLAYERS
                    ? `Mindestens ${orakel.OR_MIN_PLAYERS} Spieler – lade jemanden ein oder füge Bots hinzu.`
                    : `${count} von ${orakel.OR_MAX_PLAYERS} Plätzen · ${orakel.roundsFor(count)} Runden`}
                </p>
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
    </div>
  );
}
