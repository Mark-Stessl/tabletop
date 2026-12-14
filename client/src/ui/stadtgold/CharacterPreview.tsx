// Live 3D preview of one Stadtgold character for the lobby picker: a small turntable in one shared
// <Canvas>. Drag (or swipe) sideways to spin it, drag up/down with a mouse to look from above; it
// idles, then walks/hops/floats on the spot and cheers, in a loop. Light on phones: dpr ≤ 1.5, no
// shadows, the frame loop stops while the preview is off screen or the tab is hidden, and with
// reduced motion it only renders on demand (no auto-spin, no loop).
// Loaded lazily by SgLobby (it pulls in three.js and the character builders).

import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type RefObject } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { SgToken } from '@tabletop/shared';
import { characterDef, profileOf } from '../../scene/stadtgold/characters/runtime/resolve';
import { newAnimState, prefersReducedMotion, safeUpdate, useCharacterInstance } from '../../scene/stadtgold/characters/runtime/useCharacter';
import { REACTION_SECONDS, type ReactionKind } from '../../scene/stadtgold/characters/types';

export interface CharacterPreviewProps {
  token: SgToken;
  /** seat colour applied to the figure's accent and the pedestal ring */
  color: string;
  lang: 'de' | 'en';
  /** only the figure, filling its box (no name underneath) */
  bare?: boolean;
}

interface DragState {
  active: boolean;
  id: number;
  x: number;
  y: number;
  yaw: number;
  yawVel: number;
  tilt: number;
  lastInput: number;
}

const CANVAS_STYLE = { width: '100%', height: '100%' } as const;

export default function CharacterPreview({ token, color, lang, bare }: CharacterPreviewProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  const [reduced] = useState(prefersReducedMotion);
  const drag = useRef<DragState>({ active: false, id: -1, x: 0, y: 0, yaw: -0.5, yawVel: 0, tilt: 0.2, lastInput: -1e9 });
  const kick = useRef<() => void>(() => {});

  // stop rendering while scrolled away or in a background tab
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let inView = true;
    const sync = () => setOnScreen(inView && document.visibilityState === 'visible');
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => ((inView = e.isIntersecting), sync())) : null;
    io?.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const def = characterDef(token);

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    d.active = true;
    d.id = e.pointerId;
    d.x = e.clientX;
    d.y = e.clientY;
    d.yawVel = 0;
    d.lastInput = performance.now();
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.active || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    const w = wrap.current?.clientWidth || 300;
    const dyaw = (dx / w) * Math.PI * 1.6;
    d.yaw += dyaw;
    d.yawVel = d.yawVel * 0.5 + (dyaw / (1 / 60)) * 0.5;
    if (e.pointerType === 'mouse') d.tilt = Math.min(0.75, Math.max(-0.05, d.tilt + (dy / w) * 1.4));
    d.lastInput = performance.now();
    kick.current();
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (e.pointerId !== d.id) return;
    d.active = false;
    d.lastInput = performance.now();
    kick.current();
  };

  return (
    <div
      ref={wrap}
      className={bare ? 'h-full w-full cursor-grab touch-none' : 'sg-preview__stage'}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      role="img"
      aria-label={`${def.name[lang]} – 3D-Vorschau, zum Drehen ziehen`}
    >
      <Canvas
        dpr={[1, 1.5]}
        frameloop={!onScreen ? 'never' : reduced ? 'demand' : 'always'}
        camera={{ fov: 30, near: 0.1, far: 30, position: [0, 1, 2.8] }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        style={CANVAS_STYLE}
      >
        <PreviewScene token={token} color={color} drag={drag} reduced={reduced} kick={kick} bare={bare} />
      </Canvas>
      {!bare && (
        <div className="flex flex-col items-center gap-[2px] text-center p-[4px_8px_8px]" aria-live="polite">
          <strong className="[font-family:var(--font-display)] text-[1.05rem]">{def.name[lang]}</strong>
          <span className="text-[0.85rem] opacity-[0.75]">{def.tagline[lang]}</span>
        </div>
      )}
    </div>
  );
}

// ---------- scene ----------

const LOOP_S = 8;
const MOVE_FROM = 2.4;
const MOVE_TO = 4.4;
const REACTIONS: ReactionKind[] = ['celebrate', 'excited', 'victory'];
const TARGET_HEIGHT = 0.95;
const LOOK_Y = 0.46;

let blobTex: THREE.Texture | null = null;
function blobTexture() {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.25)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  blobTex = new THREE.CanvasTexture(c);
  return blobTex;
}

function easeOutBack(u: number) {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2;
}

function PreviewScene({
  token,
  color,
  drag,
  reduced,
  kick,
  bare,
}: {
  bare?: boolean;
  token: SgToken;
  color: string;
  drag: RefObject<DragState>;
  reduced: boolean;
  kick: RefObject<() => void>;
}) {
  const turntable = useRef<THREE.Group>(null);
  const figure = useRef<THREE.Group>(null);
  const holder = useRef<THREE.Group>(null);
  const { inst, markBroken } = useCharacterInstance(holder, token, color);
  const anim = useMemo(newAnimState, []);
  const loop = useRef({ t: 0, dist: 0, pop: 0, cycle: 0 });
  const profile = profileOf(token);
  const norm = Math.min(1.5, TARGET_HEIGHT / profile.height);
  const { camera, invalidate } = useThree();

  useEffect(() => {
    kick.current = () => invalidate();
  }, [kick, invalidate]);

  // new character: pop in and start the loop from the top
  useEffect(() => {
    loop.current = { t: 0, dist: 0, pop: 0, cycle: 0 };
    // reduced motion renders on demand: draw a few frames so the pop-in settles
    if (reduced) {
      let n = 0;
      const id = window.setInterval(() => {
        invalidate();
        if (++n > 30) window.clearInterval(id);
      }, 16);
      return () => window.clearInterval(id);
    }
  }, [token, color, reduced, invalidate]);

  const ringMat = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.3 }), [color]);
  useEffect(() => () => ringMat.dispose(), [ringMat]);

  useFrame((st, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const L = loop.current;
    L.t += dt;
    L.pop = Math.min(1, L.pop + dt / (reduced ? 0.01 : 0.38));

    // turntable: drag with inertia, then a slow auto-spin
    const d = drag.current;
    if (!d.active) {
      d.yaw += d.yawVel * dt;
      d.yawVel *= Math.exp(-dt * 3.5);
      if (!reduced && performance.now() - d.lastInput > 1800) d.yaw += 0.42 * dt;
    }
    if (turntable.current) turntable.current.rotation.y = d.yaw;
    // the winner screen stands further back so the whole stand and every jump stay in the picture
    const r = bare ? 3.3 : 2.75;
    const look = bare ? 0.38 : LOOK_Y;
    camera.position.set(0, look + Math.sin(d.tilt) * r, Math.cos(d.tilt) * r);
    camera.lookAt(0, look, 0);

    // idle -> travel on the spot -> reaction -> idle
    const phase = L.t % LOOP_S;
    const cycle = Math.floor(L.t / LOOP_S);
    let moving = false;
    let env = 0;
    if (!reduced && phase >= MOVE_FROM && phase < MOVE_TO) {
      moving = true;
      const a = Math.min(phase - MOVE_FROM, MOVE_TO - phase);
      env = Math.min(1, a / 0.35);
      env = env * env * (3 - 2 * env);
      L.dist += env * 2.2 * dt;
    } else L.dist = 0;
    const stepPhase = (L.dist / 1.3) % 1;
    let lift = 0;
    let air = 0;
    if (moving && profile.locomotion === 'hop') {
      air = 4 * stepPhase * (1 - stepPhase) * env;
      lift = air * 0.2;
    } else if (moving && profile.locomotion === 'float') {
      lift = env * (0.14 + Math.sin(st.clock.elapsedTime * 7) * 0.02);
    }
    let reaction: CharacterAnimStateReaction = null;
    if (!reduced && phase >= MOVE_TO + 0.25) {
      const kind = REACTIONS[cycle % REACTIONS.length];
      const t = (phase - MOVE_TO - 0.25) / REACTION_SECONDS[kind];
      if (t < 1) reaction = { kind, t };
    }

    if (figure.current) {
      figure.current.position.y = lift;
      figure.current.scale.setScalar(norm * Math.max(0.01, easeOutBack(L.pop)));
    }
    anim.time = st.clock.elapsedTime;
    anim.moving = moving;
    anim.stepPhase = moving ? stepPhase : 0;
    anim.airborne = air;
    anim.speed = moving ? env * 0.6 : 0;
    anim.turnRate = 0;
    anim.reaction = reaction;
    anim.active = true;
    anim.opacity = 1;
    anim.reducedMotion = reduced;
    const i = inst.current;
    if (i) safeUpdate(i, dt, anim, markBroken);
    if (reduced && (d.active || Math.abs(d.yawVel) > 0.01 || L.pop < 1)) invalidate();
  });

  return (
    <>
      <hemisphereLight args={['#fff2dc', '#3b2b1d', 1.1]} />
      <directionalLight position={[2.2, 3.2, 2.4]} intensity={1.7} color="#fff1dc" />
      <directionalLight position={[-2.4, 1.6, -2]} intensity={0.55} color="#a9c6ff" />
      <group ref={turntable}>
        <mesh position={[0, -0.045, 0]}>
          <cylinderGeometry args={[0.64, 0.68, 0.09, 48]} />
          <meshStandardMaterial color="#6b4a2f" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.0, 0]} rotation={[Math.PI / 2, 0, 0]} material={ringMat}>
          <torusGeometry args={[0.64, 0.014, 8, 64]} />
        </mesh>
        <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.75, 0.75]} />
          <meshBasicMaterial map={blobTexture()} transparent depthWrite={false} />
        </mesh>
        <group ref={figure}>
          <group ref={holder} />
        </group>
      </group>
    </>
  );
}

type CharacterAnimStateReaction = { kind: ReactionKind; t: number } | null;
