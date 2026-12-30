// "Figurenwahl": the lobby's stage. Every seat is a tall glass card in a row; inside it the chosen
// figure stands on a stone pedestal, in a night-blue art-deco hall with a gilded sunburst
// arch and a soft spotlight behind every pedestal. Picking a figure pops it onto the pedestal with a cheer; it idles, looks around
// and now and then celebrates. One shared <Canvas> with an orthographic camera, so the 3D pedestals
// line up exactly with the HTML cards laid over them (column i of N sits at (i + 0.5) / N).
// Loaded lazily by SgLobby. Light: dpr <= 1.5, no shadows, stops rendering while off screen.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AnimatePresence, motion } from 'motion/react';
import { SG_MAX_PLAYERS, type RoomInfo, type SgSeat, type SgToken } from '@tabletop/shared';
import { profileOf } from '../../scene/stadtgold/characters/runtime/resolve';
import { newAnimState, prefersReducedMotion, safeUpdate, useCharacterInstance } from '../../scene/stadtgold/characters/runtime/useCharacter';
import { REACTION_SECONDS, type ReactionKind } from '../../scene/stadtgold/characters/types';
import { BotIcon, CrownIcon, PlusIcon, SPRING, XIcon, SeatDot } from '../common';
import { usePageUp } from '../../net/loading';
import { faceStyle, SeatFace } from '../profile/SeatFace';
import { pcs, TOKEN_NAME } from './sg';

export interface CharacterStageProps {
  /** got ready behind the menu: drawn, then still until there is a room */
  asleep?: boolean;
  seats: SgSeat[];
  /** the signed-in players' profile pictures */
  looks?: RoomInfo['looks'];
  meId: string | null;
  hostId: string;
  /** a figure the local player is hovering in the picker: shown on their pedestal as a preview */
  preview: SgToken | null;
  /** flip my figure to the previous / next free one (the arrows under my pedestal) */
  onCycle?: (dir: 1 | -1) => void;
  /** host: may this seat be removed, and remove it */
  canRemove?: (id: string) => boolean;
  onRemove?: (id: string) => void;
  /** host: put a bot on an empty podium (the button sits right on it) */
  onAddBot?: () => void;
}

/** narrowest column in world units; a wide row spreads its columns further apart */
const COL_W = 1.5;
/** world units a row must at least show in height (figure, pedestal, air above) */
const VIEW_H = 2.6;
/** places side by side; from the fifth player on a second row opens underneath */
const PER_ROW = 4;
const FIG_H = 0.95;

export default function CharacterStage(props: CharacterStageProps) {
  // two rows of four keep every figure large and on screen, also with eight players
  const rows = props.seats.length >= PER_ROW && SG_MAX_PLAYERS > PER_ROW ? 2 : 1;
  // the second row's scene is built in the background a moment after the lobby has settled (collapsed,
  // drawn once), so opening it only slides: creating a WebGL scene while it unfolds is what stuttered
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWarm(true), 900);
    return () => clearTimeout(t);
  }, []);
  const second = rows === 2;
  return (
    <div className="sg-stage relative w-[min(1080px,_100%)] m-[0_0_16px] rounded-[18px] overflow-hidden [background:linear-gradient(180deg,_#0a1124,_#16264a_60%,_#0c1530)] [box-shadow:0_18px_40px_-18px_rgba(0,_0,_0,_0.7),_inset_0_0_0_1px_rgba(255,_255,_255,_0.25)]" data-rows={rows}>
      <AnimatePresence initial={false}>
      {rows === 1 && (
        <motion.div key="banner" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }} className="sg-stage__banner absolute z-[3] top-[12px] left-[-8px] p-[6px_26px_6px_24px] [background:linear-gradient(180deg,_#e2483c,_#b8322a)] [clip-path:polygon(0_0,_100%_0,_calc(100%_-_14px)_100%,_0_100%)] [box-shadow:0_6px_14px_-6px_rgba(0,_0,_0,_0.5)] pointer-events-none">
          <span>Figurenwahl</span>
        </motion.div>
      )}
      </AnimatePresence>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
        <Row {...props} seats={props.seats.slice(0, PER_ROW)} single={rows === 1} />
      </motion.div>
      {/* the second row unfolds instead of popping in */}
      {(warm || second) && (
        <motion.div
          className="sg-stage__more overflow-hidden"
          inert={!second}
          initial={false}
          animate={second ? { height: 'auto', opacity: 1 } : { height: 0, opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.32, 0.72, 0, 1] }}
        >
          <Row {...props} seats={props.seats.slice(PER_ROW)} single={false} idle={!second} />
        </motion.div>
      )}
    </div>
  );
}

function Row({ seats, looks, meId, hostId, preview, onCycle, canRemove, onRemove, onAddBot, single, idle = false, asleep }: CharacterStageProps & { single: boolean; idle?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let inView = true;
    const sync = () => setOnScreen(inView && document.visibilityState === 'visible');
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => ((inView = e!.isIntersecting), sync())) : null;
    io?.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const cols = PER_ROW;
  // the camera shows at least VIEW_H in height; what is left of the width goes between the columns
  const [box, setBox] = useState({ w: 1080, h: 400 });
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const zoom = Math.max(1, Math.min(box.w / (cols * COL_W), box.h / VIEW_H));
  const colW = box.w / (cols * zoom);
  // mine is always "me", so my figure stays where it is when the room comes
  const keyOf = (s: SgSeat | undefined, i: number) => (!s ? `free-${i}` : s.id === meId ? 'me' : s.id);
  const shown = seats.map((s) => ({ seat: s, token: s.id === meId && preview ? preview : s.token }));

  // one pedestal per column, known by who stands on it: it slides when the others move up,
  // and a removed one stays a moment longer to sink into the floor
  const list = Array.from({ length: cols }, (_, i) => ({
    id: keyOf(shown[i]?.seat, i),
    x: (i + 0.5 - cols / 2) * colW,
    token: shown[i]?.token ?? null,
    color: shown[i]?.seat.color ?? '#9a8f80',
  }));
  const [last, setLast] = useState(list);
  const [gone, setGone] = useState<typeof list>([]);
  if (list.map((p) => p.id + p.x).join() !== last.map((p) => p.id + p.x).join()) {
    setLast(list);
    const left = last.filter((p) => p.token && !list.some((q) => q.id === p.id));
    if (left.length) setGone([...gone, ...left]);
  }
  useEffect(() => {
    if (!gone.length) return;
    const t = setTimeout(() => setGone([]), 450);
    return () => clearTimeout(t);
  }, [gone]);

  const [drawn, setDrawn] = useState(false);
  usePageUp(drawn);
  return (
    <div ref={wrap} className="sg-stage__row relative" style={{ '--cols': cols } as React.CSSProperties}>
      <Canvas
        className="sg-stage__canvas"
        dpr={[1, 1.5]}
        resize={{ scroll: false, debounce: 0 }}
        frameloop={asleep && drawn ? 'never' : onScreen ? 'always' : idle ? 'demand' : 'never'}
        orthographic
        camera={{ position: [0, 1.6, 12], near: 0.1, far: 60, zoom: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        // asking after every shader makes the page wait for the graphics card, just while the window opens
        onCreated={({ gl }) => void (gl.debug.checkShaderErrors = false)}
      >
        <Drawn onDrawn={setDrawn} />
        <StageCamera zoom={zoom} />
        <hemisphereLight args={['#b9c6ff', '#140f1c', 0.75]} />
        <directionalLight position={[2, 6, 6]} intensity={1.7} color="#ffe6c0" />
        <directionalLight position={[-3, 4, -4]} intensity={0.9} color="#e3b54e" />
        <DecoHall cols={cols} colW={colW} colors={Array.from({ length: cols }, (_, i) => shown[i]?.seat.color ?? null)} />
        {[...list, ...gone.filter((g) => !list.some((p) => p.id === g.id))].map((p) => (
          <Pedestal key={p.id} x={p.x} token={p.token} color={p.color} leaving={!list.some((q) => q.id === p.id)} />
        ))}
      </Canvas>
      <div className={`absolute ${single ? '[inset:54px_0_10px]' : '[inset:10px_0_8px]'} [transition:inset_0.55s_cubic-bezier(0.32,0.72,0,1)] z-[2] grid [grid-template-columns:repeat(var(--cols),_minmax(0,_1fr))] pointer-events-none`}>
        <AnimatePresence mode="popLayout" initial={false}>
        {Array.from({ length: cols }, (_, i) => {
          const s = seats[i];
          return (
            <Slot key={keyOf(s, i)}>
            <div className="sg-stage__card [--c:#9a8f80] relative min-w-0 m-[0_6px] flex flex-col justify-between rounded-[14px] [background:linear-gradient(180deg,_rgba(227,_181,_78,_0.07),_transparent_35%)] [box-shadow:inset_0_0_0_1px_rgba(227,_181,_78,_0.35),_0_10px_24px_-14px_rgba(0,_0,_0,_0.7)] [transition:transform_0.25s_cubic-bezier(0.23,_1,_0.32,_1),_box-shadow_0.25s] data-[me]:[box-shadow:inset_0_0_0_2px_var(--gold,_#e0ae3a),_0_0_22px_-4px_rgba(246,_214,_117,_0.45),_0_14px_30px_-14px_rgba(0,_0,_0,_0.7)] data-[me]:[transform:translateY(-3px)] data-[empty]:[background:transparent] data-[empty]:[box-shadow:inset_0_0_0_1px_rgba(227,_181,_78,_0.16)] max-[640px]:m-[0_3px]" data-empty={!s || undefined} data-me={s?.id === meId || undefined} style={s ? pcs(s.color) : undefined}>
              <div data-rm={(s && onRemove && canRemove?.(s.id)) || undefined} data-seat={!!s || undefined} className="sg-stage__head relative data-[seat]:min-h-[36px] min-[641px]:data-[seat]:![padding-inline:46px] flex items-center justify-center gap-[5px] p-[7px_8px] rounded-[8px] [background:linear-gradient(180deg,_#24365a,_#121e38)] [color:#f6d675] [font:700_13px/1.2_var(--font-display)] [text-shadow:none] max-[640px]:text-[11px] max-[640px]:p-[5px_4px] m-[8px_8px_0] [border:1px_solid_var(--gold,_#e0ae3a)] [letter-spacing:0.04em] [box-shadow:inset_0_-3px_0_var(--c),_0_4px_10px_-4px_rgba(0,_0,_0,_0.6)] max-[480px]:relative max-[480px]:[padding-inline:3px]">
                {s && (
                  <span className="absolute left-[-6px] top-[50%] [translate:0_-50%] z-[4] grid [place-items:center] size-[46px] rounded-full overflow-hidden [background:#1b2947] [color:#f6d675] max-[640px]:size-[30px]" style={faceStyle(looks?.[s.id])} aria-hidden>
                    <SeatFace look={looks?.[s.id]}>{s.isBot ? <BotIcon size={25} /> : <b className="[font:700_21px/1_var(--font-display)]">{s.name.slice(0, 1).toUpperCase()}</b>}</SeatFace>
                  </span>
                )}
                <span className="truncate">{s ? s.name : 'Frei'}</span>
                {s && !s.isBot && <SeatDot on={s.connected} className="top-[5px] right-[6px] [--dot:16px] [--dot-w:1px] [--dot-rim:#b9f29a] [--dot-bg:#3b9a2f] [--dot-lip:none]" />}
                {s && s.id === hostId && <CrownIcon size={11} />}
                {s && onRemove && canRemove?.(s.id) && (
                  <button className={`sg-stage__remove absolute ${s.isBot ? 'right-[6px]' : 'right-[27px]'} top-[calc(50%_-_12.5px)] z-[3] grid place-items-center size-[22px] p-0 rounded-full cursor-pointer pointer-events-auto [border:1px_solid_#f7d98a] [color:#fff5d6] [background:#b8322a] hover:[background:#e2483c] [transition:background-color_0.15s] [&>svg]:[stroke-width:3]`} onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`} title="Entfernen">
                    <XIcon size={12} />
                  </button>
                )}
              </div>
              {!s && onAddBot && (
                <button type="button" className="sg-stage__arrow absolute left-[50%] top-[42%] [transform:translateX(-50%)] inline-flex items-center gap-[6px] h-[36px] p-[0_16px] [border:2px_solid_var(--gold,_#e0ae3a)] rounded-[999px] [background:linear-gradient(180deg,_#2c4170,_#13203a)] [color:#f7d98a] [font:700_14px/1_var(--font-display)] cursor-pointer pointer-events-auto whitespace-nowrap [box-shadow:0_3px_0_#0b1426,_0_8px_16px_-8px_rgba(0,_0,_0,_0.7)] [transition:transform_0.15s_var(--ease-out),_background_0.15s] hover:[transform:translateX(-50%)_scale(1.1)] hover:[background:linear-gradient(180deg,_#3a5590,_#1a2c50)] active:[transform:translateX(-50%)_scale(0.92)] max-[640px]:h-[30px] max-[640px]:p-[0_10px] max-[640px]:text-[12px]" onClick={onAddBot} aria-label="Bot hinzufügen" title="Bot hinzufügen">
                  <PlusIcon size={14} /> Bot
                </button>
              )}
              {s && s.id === meId && onCycle && (
                <div className="absolute [inset:42%_-4px_auto] flex justify-between pointer-events-none">
                  <button className="sg-stage__arrow grid [place-items:center] w-[36px] h-[36px] p-[0] [border:2px_solid_var(--gold,_#e0ae3a)] rounded-[50%] [background:linear-gradient(180deg,_#2c4170,_#13203a)] [color:#f7d98a] cursor-pointer pointer-events-auto [box-shadow:0_3px_0_#0b1426,_0_8px_16px_-8px_rgba(0,_0,_0,_0.7)] [transition:transform_0.15s_var(--ease-out),_background_0.15s] hover:[transform:scale(1.1)] hover:[background:linear-gradient(180deg,_#3a5590,_#1a2c50)] active:[transform:scale(0.92)] max-[640px]:w-[30px] max-[640px]:h-[30px]" onClick={() => onCycle(-1)} aria-label="Vorherige Figur" title="Vorherige Figur (←)">
                    <svg viewBox="0 0 24 24" aria-hidden>
                      <path d="M15 5 8 12l7 7" />
                    </svg>
                  </button>
                  <button className="sg-stage__arrow grid [place-items:center] w-[36px] h-[36px] p-[0] [border:2px_solid_var(--gold,_#e0ae3a)] rounded-[50%] [background:linear-gradient(180deg,_#2c4170,_#13203a)] [color:#f7d98a] cursor-pointer pointer-events-auto [box-shadow:0_3px_0_#0b1426,_0_8px_16px_-8px_rgba(0,_0,_0,_0.7)] [transition:transform_0.15s_var(--ease-out),_background_0.15s] hover:[transform:scale(1.1)] hover:[background:linear-gradient(180deg,_#3a5590,_#1a2c50)] active:[transform:scale(0.92)] max-[640px]:w-[30px] max-[640px]:h-[30px]" onClick={() => onCycle(1)} aria-label="Nächste Figur" title="Nächste Figur (→)">
                    <svg viewBox="0 0 24 24" aria-hidden>
                      <path d="m9 5 7 7-7 7" />
                    </svg>
                  </button>
                </div>
              )}
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={(s?.id === meId && preview) || s?.token || 'none'}
                  className="sg-stage__foot"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4, transition: { duration: 0.1 } }}
                  transition={SPRING}
                >
                  {!s ? 'Leer' : s.id === meId && preview && preview !== s.token ? `${TOKEN_NAME[preview]}?` : s.token ? TOKEN_NAME[s.token] : 'wählt…'}
                </motion.div>
              </AnimatePresence>
            </div>
            </Slot>
          );
        })}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** a card's place in the row: slides along when one leaves, and drops away itself */
function Slot({ children, ref }: { children: ReactNode; ref?: React.Ref<HTMLDivElement> }) {
  return (
    <motion.div
      ref={ref}
      layout="position"
      className="grid min-w-0"
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.85, y: 40, transition: { duration: 0.3, ease: 'easeIn' } }}
      transition={SPRING}
    >
      {children}
    </motion.div>
  );
}

/** fit exactly `cols` columns across the canvas width, ground near the bottom */
function StageCamera({ zoom }: { zoom: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.OrthographicCamera;
    cam.zoom = zoom;
    // keep the pedestals in the lower part of the card, the houses behind
    const h = size.height / cam.zoom;
    // a little from above (rotation about x only keeps the columns exact)
    cam.position.set(0, h / 2 - 0.62 + 3, 12);
    cam.lookAt(0, h / 2 - 0.62, 0);
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height, zoom]);
  return null;
}

// ---------- the hall behind: night-blue wall with a gilded sunburst arch behind every pedestal ----------

/** backdrop: navy wall, one deco arch with rays per column, a gilded frieze; spans the canvas width */
function backdropTexture(cols: number): THREE.CanvasTexture {
  const W = cols * 256;
  const H = 576;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a1124');
  bg.addColorStop(0.55, '#16264a');
  bg.addColorStop(1, '#0c1530');
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);
  // faint pinstripes
  x.fillStyle = 'rgba(227, 181, 78, 0.05)';
  for (let px = 0; px < W; px += 16) x.fillRect(px, 0, 1, H);
  const gold = (a: number) => `rgba(227, 181, 78, ${a})`;
  for (let i = 0; i < cols; i++) {
    const cx = (i + 0.5) * 256;
    const cy = H * 0.72;
    // rays fanning up from behind the figure
    for (let k = 0; k < 15; k++) {
      const a = -Math.PI / 2 + (k / 14 - 0.5) * 2.3;
      const ex = cx + Math.cos(a) * 300;
      const ey = cy + Math.sin(a) * 300;
      const g = x.createLinearGradient(cx, cy, ex, ey);
      g.addColorStop(0, gold(0.32));
      g.addColorStop(1, gold(0));
      x.strokeStyle = g;
      x.lineWidth = k % 2 ? 2 : 4;
      x.beginPath();
      x.moveTo(cx, cy);
      x.lineTo(ex, ey);
      x.stroke();
    }
    // two nested arches
    for (const [rw, a] of [
      [104, 0.75],
      [92, 0.35],
    ] as const) {
      x.strokeStyle = gold(a);
      x.lineWidth = rw > 100 ? 3 : 1.5;
      x.beginPath();
      x.moveTo(cx - rw, H);
      x.lineTo(cx - rw, H * 0.42);
      x.ellipse(cx, H * 0.42, rw, rw * 1.05, 0, Math.PI, 0);
      x.lineTo(cx + rw, H);
      x.stroke();
    }
    // keystone diamond
    const ky = H * 0.42 - 104 * 1.05;
    x.fillStyle = gold(0.85);
    x.beginPath();
    x.moveTo(cx, ky - 12);
    x.lineTo(cx + 8, ky);
    x.lineTo(cx, ky + 12);
    x.lineTo(cx - 8, ky);
    x.fill();
  }
  // stepped frieze along the top
  x.fillStyle = gold(0.9);
  x.fillRect(0, 26, W, 3);
  x.fillRect(0, 36, W, 1.5);
  for (let px = 0; px < W; px += 32) {
    x.fillRect(px + 10, 14, 12, 4);
    x.fillRect(px + 13, 8, 6, 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** polished night-blue floor with gilded inlay lines */
function floorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#0d1630';
  x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#121d3c';
  x.beginPath();
  x.moveTo(128, 0);
  x.lineTo(256, 128);
  x.lineTo(128, 256);
  x.lineTo(0, 128);
  x.fill();
  x.strokeStyle = 'rgba(227, 181, 78, 0.55)';
  x.lineWidth = 2;
  x.strokeRect(1, 1, 254, 254);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** soft round glow (pools of light on the floor) */
function poolTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** vertical fade for the light shafts (bright at the bottom) */
function shaftTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#000000');
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(c);
}

function DecoHall({ cols, colW, colors }: { cols: number; colW: number; colors: (string | null)[] }) {
  const back = useMemo(() => backdropTexture(cols), [cols]);
  const { floor, pool, shaft } = useMemo(() => ({ floor: floorTexture(), pool: poolTexture(), shaft: shaftTexture() }), []);
  useEffect(() => () => back.dispose(), [back]);
  useEffect(() => () => (floor.dispose(), pool.dispose(), shaft.dispose()), [floor, pool, shaft]);
  const w = cols * colW;
  floor.repeat.set((w + 4) / 1.2, 6 / 1.2);
  return (
    <group>
      <mesh position={[0, 3, -2.2]}>
        <planeGeometry args={[w, 9]} />
        <meshBasicMaterial map={back} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.8]}>
        <planeGeometry args={[w + 4, 6]} />
        <meshStandardMaterial map={floor} roughness={0.28} metalness={0.35} />
      </mesh>
      {/* gilded edge where the floor meets the wall */}
      <mesh position={[0, 0.03, -2.15]}>
        <boxGeometry args={[w + 4, 0.06, 0.08]} />
        <meshStandardMaterial color="#c99a4a" metalness={0.85} roughness={0.3} />
      </mesh>
      {colors.map((col, i) => {
        const px = (i + 0.5 - cols / 2) * colW;
        return (
          <group key={i} position={[px, 0, 0.6]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} renderOrder={1}>
              <circleGeometry args={[0.95, 40]} />
              <meshBasicMaterial map={pool} color={col ?? '#e3b54e'} transparent opacity={col ? 0.55 : 0.22} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
            </mesh>
            <mesh position={[0, 2.1, 0]} renderOrder={2}>
              <cylinderGeometry args={[0.3, 0.75, 4.2, 32, 1, true]} />
              <meshBasicMaterial color="#ffe2a0" alphaMap={shaft} transparent opacity={col ? 0.16 : 0.06} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}


// ---------- a pedestal with its figure ----------

// night-blue marble with gilded fluting
const stoneMat = new THREE.MeshStandardMaterial({ color: '#1d2c52', roughness: 0.3, metalness: 0.25 });
const stoneDark = new THREE.MeshStandardMaterial({ color: '#c99a4a', roughness: 0.3, metalness: 0.85 });
const REACTIONS: ReactionKind[] = ['celebrate', 'excited', 'victory'];

function Pedestal({ x, token, color, leaving }: { x: number; token: SgToken | null; color: string; leaving: boolean }) {
  const root = useRef<THREE.Group>(null);
  const [start] = useState<[number, number, number]>(() => [x, 0, 0.6]);
  const sunk = useRef(0);
  useFrame((_, rawDt) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(0.05, rawDt);
    g.position.x = THREE.MathUtils.damp(g.position.x, x, 12, dt);
    sunk.current = leaving ? Math.min(1, sunk.current + dt / 0.4) : 0;
    const u = sunk.current * sunk.current;
    g.position.y = -1.3 * u;
    g.scale.setScalar(1 - 0.6 * u);
  });
  const ring = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.35, emissive: color, emissiveIntensity: 0.15 }), [color]);
  useEffect(() => () => ring.dispose(), [ring]);
  // drag sideways over the pedestal to turn the figure; it keeps a little spin and stays where it was left
  const spin = useRef<Spin>({ a: 0, v: 0, drag: null });
  const gl = useThree((t) => t.gl);
  return (
    <group ref={root} position={start}>
      {token && (
        <mesh
          position={[0, 1.1, 0]}
          material={hitMat}
          onPointerDown={(e) => {
            e.stopPropagation();
            (e.target as Element).setPointerCapture?.(e.pointerId);
            spin.current.drag = { x: e.clientX, t: performance.now() };
            spin.current.v = 0;
            gl.domElement.style.cursor = 'grabbing';
          }}
          onPointerMove={(e) => {
            const sp = spin.current;
            if (!sp.drag) return;
            const now = performance.now();
            const d = (e.clientX - sp.drag.x) * 0.013;
            sp.a += d;
            sp.v = d / Math.max(0.008, (now - sp.drag.t) / 1000);
            sp.drag = { x: e.clientX, t: now };
          }}
          onPointerUp={(e) => {
            (e.target as Element).releasePointerCapture?.(e.pointerId);
            spin.current.drag = null;
            gl.domElement.style.cursor = 'grab';
          }}
          onPointerOver={() => {
            if (!spin.current.drag) gl.domElement.style.cursor = 'grab';
          }}
          onPointerOut={() => {
            if (!spin.current.drag) gl.domElement.style.cursor = '';
          }}
        >
          <cylinderGeometry args={[0.55, 0.55, 2.2, 12]} />
        </mesh>
      )}
      {/* fluted stone column: base, shaft with grooves, top plate with the seat-colour band */}
      <mesh position={[0, 0.06, 0]} material={stoneDark}>
        <cylinderGeometry args={[0.5, 0.54, 0.12, 40]} />
      </mesh>
      <mesh position={[0, 0.3, 0]} material={stoneMat}>
        <cylinderGeometry args={[0.38, 0.42, 0.36, 20]} />
      </mesh>
      {Array.from({ length: 20 }, (_, k) => {
        const a = (k / 20) * Math.PI * 2;
        return (
          <mesh key={k} position={[Math.cos(a) * 0.4, 0.3, Math.sin(a) * 0.4]} rotation={[0, -a, 0]} material={stoneDark}>
            <boxGeometry args={[0.02, 0.34, 0.05]} />
          </mesh>
        );
      })}
      <mesh position={[0, 0.51, 0]} material={stoneMat}>
        <cylinderGeometry args={[0.48, 0.44, 0.06, 40]} />
      </mesh>
      <mesh position={[0, 0.545, 0]} material={ring}>
        <cylinderGeometry args={[0.47, 0.47, 0.012, 40]} />
      </mesh>
      {token && <Figure key={token} token={token} color={color} spin={spin} />}
    </group>
  );
}

type Spin = { a: number; v: number; drag: { x: number; t: number } | null };
/** invisible grab zone around a figure */
const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });

function Figure({ token, color, spin }: { token: SgToken; color: string; spin: React.MutableRefObject<Spin> }) {
  const holder = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const { inst, markBroken } = useCharacterInstance(holder, token, color);
  const anim = useMemo(newAnimState, []);
  const st = useRef({ t: 0, seed: Math.random() * 10 });
  const norm = Math.min(1.5, FIG_H / profileOf(token).height);
  useFrame((state, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const s = st.current;
    s.t += dt;
    const reduced = prefersReducedMotion();
    // pop onto the pedestal (overshoot), then idle; a cheer right after the pick and now and then
    const u = Math.min(1, s.t / 0.45);
    const pop = reduced ? 1 : 1 + 2.5 * (u - 1) ** 3 + 1.5 * (u - 1) ** 2;
    const g = body.current;
    if (g) {
      g.scale.setScalar(norm * Math.max(0.01, pop));
      g.position.y = 0.55 + (reduced ? 0 : (1 - u) * 0.6);
      const sp = spin.current;
      if (!sp.drag && sp.v !== 0) {
        sp.a += sp.v * dt;
        sp.v *= Math.exp(-dt * 3.5);
        if (Math.abs(sp.v) < 0.05) sp.v = 0;
      }
      // the idle sway pauses while someone has turned the figure by hand
      const sway = reduced || sp.a !== 0 ? 0 : Math.sin(state.clock.elapsedTime * 0.5 + s.seed) * 0.35;
      g.rotation.y = sp.a + sway;
    }
    let reaction: { kind: ReactionKind; t: number } | null = null;
    if (!reduced) {
      const first = (s.t - 0.4) / REACTION_SECONDS.celebrate;
      if (first >= 0 && first < 1) reaction = { kind: 'celebrate', t: first };
      else {
        const cyc = (s.t + s.seed) % 11;
        const kind = REACTIONS[Math.floor((s.t + s.seed) / 11) % REACTIONS.length]!;
        const t = (cyc - 7) / REACTION_SECONDS[kind];
        if (t >= 0 && t < 1) reaction = { kind, t };
      }
    }
    anim.time = state.clock.elapsedTime;
    anim.moving = false;
    anim.stepPhase = 0;
    anim.airborne = 0;
    anim.speed = 0;
    anim.turnRate = 0;
    anim.reaction = reaction;
    anim.active = true;
    anim.opacity = 1;
    anim.reducedMotion = reduced;
    const i = inst.current;
    if (i) safeUpdate(i, dt, anim, markBroken);
  });
  return (
    <group ref={body}>
      <group ref={holder} />
    </group>
  );
}

/** the window from the menu opens once the first pictures are drawn */
function Drawn({ onDrawn }: { onDrawn: (yes: true) => void }) {
  const n = useRef(0);
  useFrame(() => {
    if (++n.current === 2) onDrawn(true);
  });
  return null;
}
