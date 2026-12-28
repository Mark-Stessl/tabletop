// Mensch ärgere dich nicht on phones: the same board seen flat from above, in light wood. No three.js.
// Same props as the 3D scene (./contract.ts): it shows `state`, plays `events` as hops, reports taps.

import { useEffect, useMemo, useRef, useState } from 'react';
import { boardColors, trackLength, type Color, type GameEvent } from '@tabletop/shared';
import { ACTION_INFO, type ActionKind } from '@tabletop/shared';
import { ACTION_MS, POPUP_MS, popupText } from './buoyArt';
import type { GameSceneProps } from './contract';
import { hopPath, PAINT_COLORS, PIECE_COLORS, piecePosition, viewAzimuth } from './layout';
import { setMnClassic } from './mnMap';
import { seaChart } from './seaChart';
import { PRINT_SIZE } from './textures';
import { HEX_PRINT_R, hexCorners, HEX_R } from './hex';

const HOP_MS = 190;
/** per field while sailing */
const SAIL_MS = 170;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const key = (c: Color, i: number) => c + i;

function lastRoll(events: GameEvent[]): { value: number; color: Color } | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (e.type === 'rolled') return { value: e.value, color: e.color };
  }
  return null;
}

const PIPS: Record<number, [number, number][]> = {
  1: [[2, 2]],
  2: [[1, 1], [3, 3]],
  3: [[1, 1], [2, 2], [3, 3]],
  4: [[1, 1], [3, 1], [1, 3], [3, 3]],
  5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]],
  6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]],
};

/** the die: tap it, or grab it and flick it across the board; it flies, rattles and glides back to the middle */
function Die({ value, color, tumbling, glow, onTap }: { value: number; color: string; tumbling: boolean; glow: boolean; onTap: () => void }) {
  const [off, setOff] = useState({ x: 0, y: 0, r: 0, ms: 0 });
  const drag = useRef<{ sx: number; sy: number; dx: number; dy: number; lx: number; ly: number; lt: number; vx: number; vy: number } | null>(null);
  const flung = useRef(false);
  const was = useRef(false);
  // after the throw has come to rest the die goes back to the middle
  useEffect(() => {
    if (was.current && !tumbling && flung.current) {
      flung.current = false;
      setOff((o) => ({ x: 0, y: 0, r: o.r % 360, ms: 600 }));
    }
    was.current = tumbling;
  }, [tumbling]);
  const down = (e: React.PointerEvent) => {
    if (!glow) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, dx: 0, dy: 0, lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0 };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const now = performance.now();
    const dt = Math.max(8, now - d.lt);
    d.vx = (e.clientX - d.lx) / dt;
    d.vy = (e.clientY - d.ly) / dt;
    d.lx = e.clientX;
    d.ly = e.clientY;
    d.lt = now;
    d.dx = e.clientX - d.sx;
    d.dy = e.clientY - d.sy;
    setOff((o) => ({ x: d.dx, y: d.dy, r: o.r, ms: 0 }));
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (Math.hypot(d.dx, d.dy) < 10) {
      setOff((o) => ({ x: 0, y: 0, r: o.r, ms: 0 }));
      onTap();
      return;
    }
    // fly on in the direction of the drag, inside the board
    const reach = Math.min(innerWidth * 0.34, 130);
    const len = Math.hypot(d.dx, d.dy);
    const push = Math.min(reach, len + Math.hypot(d.vx, d.vy) * 220);
    const x = Math.max(-reach, Math.min(reach, (d.dx / len) * push));
    const y = Math.max(-reach, Math.min(reach, (d.dy / len) * push));
    flung.current = true;
    setOff((o) => ({ x, y, r: o.r + 540, ms: 650 }));
    onTap();
  };
  return (
    <button
      type="button"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && glow && onTap()}
      disabled={!glow}
      aria-label={glow ? 'Würfeln: antippen oder wegschnipsen' : `Würfel zeigt ${value}`}
      className={`pointer-events-auto absolute left-1/2 top-1/2 size-[min(14vmin,62px)] -translate-x-1/2 -translate-y-1/2 appearance-none rounded-[22%] border-0 p-0 [-webkit-tap-highlight-color:transparent] ${glow ? 'cursor-grab' : ''} ${tumbling ? '[animation:mn-tumble_0.5s_linear_infinite]' : ''} ${glow ? '[animation:mn-die-pulse_1.3s_ease-in-out_infinite]' : ''}`}
      style={{
        touchAction: 'none',
        transform: `translate(${off.x}px, ${off.y}px) rotate(${off.r}deg)`,
        transition: off.ms ? `transform ${off.ms}ms cubic-bezier(0.15,0.75,0.3,1)` : 'none',
        background: 'linear-gradient(150deg,#fffdf6,#ecdcb8)',
        boxShadow: `inset 0 -4px 0 #cdb583, 0 6px 0 ${color}, 0 12px 20px -6px rgba(40,20,0,0.7)`,
      }}
    >
      <svg viewBox="0 0 4 4" className="size-full pointer-events-none">
        {PIPS[value]!.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={0.33} fill="#2b1708" />
        ))}
      </svg>
    </button>
  );
}

export default function MnFlat({ state, events, eventsVersion, myColor, canMove, canRoll, onPieceClick, onDiceClick, onDiceSettled, autoThrow, onThrowStart, onThrow, onReady, onAnimatingChange, onAction }: GameSceneProps) {
  setMnClassic(!!state.classic);
  const board = state.board ?? 4;
  const half = board === 6 ? HEX_PRINT_R : PRINT_SIZE / 2;
  const az = viewAzimuth(myColor ?? 'red', board);
  const chart = useMemo(() => (state.classic ? null : (seaChart(board, { actions: !!state.actions, azimuth: az }).map.image as HTMLCanvasElement).toDataURL('image/webp', 0.85)), [board, az, state.classic, state.actions]);
  const cos = Math.cos(az),
    sin = Math.sin(az);
  /** world (x, z) on the board plane → what the viewer sees: their own side at the bottom */
  const view = (p: [number, number, number]): [number, number] => [p[0] * cos - p[2] * sin, p[0] * sin + p[2] * cos];
  const R = board === 6 ? HEX_R + 0.5 : 6.5;

  const colors = boardColors(board);
  const len = trackLength(board);
  const fields = useMemo(() => Array.from({ length: len }, (_, f) => view(piecePosition('red', f, 0, board))), [board, az, state.classic]);
  const homes = useMemo(
    () => colors.map((c) => ({ c, spots: [0, 1, 2, 3].map((i) => view(piecePosition(c, -1, i, board))), goal: [0, 1, 2, 3].map((g) => view(piecePosition(c, len + g, 0, board))) })),
    [board, az, state.classic],
  );

  // what is shown can lag behind the state while hops play
  const [shown, setShown] = useState<Record<string, number>>(() => Object.fromEntries(state.players.flatMap((p) => state.pieces[p.color].map((v, i) => [key(p.color, i), v]))));
  const [busy, setBusy] = useState(false);
  const truth = useRef(state);
  truth.current = state;
  const first = lastRoll(events);
  const [die, setDie] = useState<{ value: number; color: Color } | null>(state.dice != null ? { value: state.dice, color: state.players[state.turn]!.color } : first);
  const [tumbling, setTumbling] = useState(false);
  const hopKey = useRef<Record<string, number>>({});
  /** the boat that is gliding over water right now */
  const [sailing, setSailing] = useState<string | null>(null);
  /** the word over the buoy a boat has just reached */
  const [popup, setPopup] = useState<{ n: number; action: ActionKind; field: number; done: boolean } | null>(null);
  useEffect(() => {
    if (!popup) return;
    const t = setTimeout(() => setPopup(null), POPUP_MS);
    return () => clearTimeout(t);
  }, [popup]);
  const acted = useRef(onAction);
  acted.current = onAction;

  useEffect(() => onReady?.(), []);
  const animCb = useRef(onAnimatingChange);
  animCb.current = onAnimatingChange;
  const settled = useRef(onDiceSettled);
  settled.current = onDiceSettled;

  // follow the state when nothing is playing
  useEffect(() => {
    if (busy) return;
    setShown(Object.fromEntries(state.players.flatMap((p) => state.pieces[p.color].map((v, i) => [key(p.color, i), v]))));
  }, [state.version, busy]);

  // play new events one after the other
  const seen = useRef(eventsVersion);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  useEffect(() => {
    if (eventsVersion === seen.current) return;
    seen.current = eventsVersion;
    const list = events;
    if (!list.some((e) => e.type === 'rolled' || e.type === 'moved' || e.type === 'captured')) return;
    if (pending.current++ === 0) {
      setBusy(true);
      animCb.current?.(true);
    }
    chain.current = chain.current.then(async () => {
      for (const e of list) {
        if (e.type === 'rolled') {
          setTumbling(true);
          await sleep(750);
          setTumbling(false);
          setDie({ value: e.value, color: e.color });
          settled.current?.(e.value);
          await sleep(250);
        } else if (e.type === 'moved') {
          for (const p of e.from < 0 ? [e.to] : Array.from({ length: e.to - e.from }, (_, i) => e.from + 1 + i)) {
            // over water it glides, on the wooden board and the jetty it hops
            const water = !truth.current.classic && e.from >= 0 && p < trackLength(board);
            setSailing(water ? key(e.color, e.piece) : null);
            if (!water) hopKey.current[key(e.color, e.piece)] = (hopKey.current[key(e.color, e.piece)] ?? 0) + 1;
            setShown((s) => ({ ...s, [key(e.color, e.piece)]: p }));
            await sleep(water ? SAIL_MS : HOP_MS);
          }
          await sleep(120);
          setSailing(null);
        } else if (e.type === 'action') {
          setPopup((p) => ({ n: (p?.n ?? 0) + 1, action: e.action, field: e.field, done: e.done }));
          acted.current?.({ action: e.action, color: e.color, done: e.done });
          await sleep(ACTION_MS);
        } else if (e.type === 'captured') {
          setShown((s) => ({ ...s, [key(e.color, e.piece)]: -1 }));
          await sleep(550);
        }
      }
      if (--pending.current === 0) {
        setBusy(false);
        animCb.current?.(false);
      }
    });
  }, [eventsVersion]);

  // my own throw (Roll button, Space or a tap on the die): it rattles until the host's answer comes back
  const tap = () => {
    if (canRoll) onDiceClick?.();
  };
  const throws = useRef(autoThrow ?? 0);
  useEffect(() => {
    if (!autoThrow || autoThrow === throws.current) return;
    throws.current = autoThrow;
    onThrowStart?.();
    setTumbling(true);
    const t = setTimeout(() => onThrow?.(null), 450);
    return () => clearTimeout(t);
  }, [autoThrow]);
  // a die that rattles shows changing faces
  const [face, setFace] = useState(1);
  useEffect(() => {
    if (!tumbling) return;
    const t = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 110);
    return () => clearInterval(t);
  }, [tumbling]);

  const current = state.players[state.turn]?.color;
  const dieColor = die ? PIECE_COLORS[die.color] : '#999';
  const showDie = !!die || canRoll;

  return (
    <div className="absolute inset-0 overflow-hidden select-none [background:radial-gradient(90%_70%_at_50%_45%,#f3dfb4_0%,#dcb97c_60%,#b68a52_100%)]">
      <div className="absolute inset-x-0 top-[50%] mx-auto aspect-square w-[min(100vw,92vh)] -translate-y-[44%]" style={{ touchAction: 'manipulation' }}>
        <svg viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`} className="size-full overflow-visible">
          <defs>
            {([...colors] as Color[]).map((c) => (
              <radialGradient key={c} id={'mn-' + c} cx="35%" cy="30%" r="75%">
                <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
                <stop offset="0.35" stopColor={PIECE_COLORS[c]} />
                <stop offset="1" stopColor={PAINT_COLORS[c]} />
              </radialGradient>
            ))}
          </defs>
          {chart ? (
            <image href={chart} x={-half} y={-half} width={half * 2} height={half * 2} transform={`rotate(${(az * 180) / Math.PI})`} />
          ) : (
          <>
          {/* the wooden plate */}
          {board === 6 ? (
            <polygon points={hexCorners(HEX_R).map((p) => view([p[0], 0, p[1]]).join(',')).join(' ')} fill="#e9cd97" stroke="#8a5a32" strokeWidth={0.22} strokeLinejoin="round" />
          ) : (
            <rect x={-6.2} y={-6.2} width={12.4} height={12.4} rx={0.6} fill="#e9cd97" stroke="#8a5a32" strokeWidth={0.22} />
          )}
          {/* houses and goal lanes */}
          {homes.map(({ c, spots, goal }) => (
            <g key={c}>
              <circle cx={spots.reduce((a, p) => a + p[0], 0) / 4} cy={spots.reduce((a, p) => a + p[1], 0) / 4} r={1.35} fill={PAINT_COLORS[c]} opacity={0.22} />
              {spots.map((p, i) => (
                <circle key={i} cx={p[0]} cy={p[1]} r={0.42} fill="#f8ecd0" stroke={PAINT_COLORS[c]} strokeWidth={0.1} />
              ))}
              {goal.map((p, i) => (
                <circle key={i} cx={p[0]} cy={p[1]} r={0.4} fill={PAINT_COLORS[c]} opacity={0.6} stroke={PAINT_COLORS[c]} strokeWidth={0.09} />
              ))}
            </g>
          ))}
          {/* the track */}
          {fields.map((p, f) => {
            const start = f % 10 === 0 ? colors[f / 10] : undefined;
            const safe = board === 6 && f % 10 === 4;
            return (
              <g key={f}>
                <circle cx={p[0]} cy={p[1]} r={0.43} fill={start ? PAINT_COLORS[start] : '#f8ecd0'} stroke="#7a4d28" strokeWidth={0.08} />
                {safe && <circle cx={p[0]} cy={p[1]} r={0.26} fill="none" stroke="#7a4d28" strokeWidth={0.06} />}
              </g>
            );
          })}
          </>
          )}
          {/* lifebuoys lie under the boats they protect */}
          {state.ringed?.map((r) => {
            const [x, y] = view(piecePosition(r.color, shown[key(r.color, r.piece)] ?? state.pieces[r.color][r.piece]!, r.piece, board));
            return <circle key={key(r.color, r.piece)} cx={x} cy={y} r={0.5} fill="none" stroke="#f0801f" strokeWidth={0.16} strokeDasharray="0.55 0.23" />;
          })}
          {/* the pieces */}
          {state.players.flatMap((pl) =>
            [0, 1, 2, 3].map((i) => {
              const k = key(pl.color, i);
              const prog = shown[k] ?? state.pieces[pl.color][i]!;
              const [x, y] = view(piecePosition(pl.color, prog, i, board));
              const legal = canMove && !busy && pl.color === current && state.legalMoves.includes(i);
              const dim = canMove && !busy && pl.color === current && !legal;
              return (
                <g key={k} style={{ transform: `translate(${x}px, ${y}px)`, transition: sailing === k ? `transform ${SAIL_MS}ms linear` : `transform ${prog < 0 ? 520 : HOP_MS}ms cubic-bezier(0.4,0,0.2,1)` }}>
                  <ellipse cx={0.05} cy={0.2} rx={0.36} ry={0.2} fill="#000" opacity={0.28} />
                  <g key={hopKey.current[k] ?? 0} style={{ animation: 'mn-hop 190ms ease-out' }} opacity={dim ? 0.55 : 1}>
                    {legal && <circle r={0.62} fill="none" stroke="#fff6c8" strokeWidth={0.12} style={{ animation: 'mn-ring 1.1s ease-in-out infinite' }} />}
                    <circle r={0.38} fill={`url(#mn-${pl.color})`} stroke="#00000055" strokeWidth={0.05} />
                    <circle cy={-0.08} r={0.17} fill="#ffffff55" />
                  </g>
                  {/* a bigger invisible target so a thumb can hit it */}
                  {legal && <circle r={0.85} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => onPieceClick(i)} />}
                </g>
              );
            }),
          )}
          {popup && (() => {
            const [x, y] = view(piecePosition('red', popup.field, 0, board));
            const text = popupText(popup.action, popup.done);
            const w = text.length * 0.34 + 0.7;
            return (
              <g key={popup.n} transform={`translate(${x} ${y - 1.05})`} style={{ pointerEvents: 'none' }}>
                <g style={{ animation: `mn-popup ${POPUP_MS}ms ease-out both` }}>
                  <rect x={-w / 2} y={-0.45} width={w} height={0.9} rx={0.45} fill={ACTION_INFO[popup.action].color} stroke="#fff2ca" strokeWidth={0.09} />
                  <text textAnchor="middle" y={0.2} fontSize={0.58} fontWeight={700} fontFamily="Georgia, serif" fill="#fff">{text}</text>
                </g>
              </g>
            );
          })()}
        </svg>
        {showDie && (
          <div className="pointer-events-none absolute inset-0">
            <Die value={tumbling ? face : (die?.value ?? 6)} color={dieColor} tumbling={tumbling} glow={canRoll && !tumbling} onTap={tap} />
          </div>
        )}
      </div>
    </div>
  );
}
