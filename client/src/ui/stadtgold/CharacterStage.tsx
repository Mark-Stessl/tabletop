// "Figurenwahl": the lobby's stage. Every seat is a tall glass card in a row; inside it the chosen
// figure stands on a stone pedestal, in front of a sunny street of town houses (the board's own
// house models). Picking a figure pops it onto the pedestal with a cheer; it idles, looks around
// and now and then celebrates. One shared <Canvas> with an orthographic camera, so the 3D pedestals
// line up exactly with the HTML cards laid over them (column i of N sits at (i + 0.5) / N).
// Loaded lazily by SgLobby. Light: dpr <= 1.5, no shadows, stops rendering while off screen.

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { AnimatePresence, motion } from 'motion/react';
import { SG_MAX_PLAYERS, type SgSeat, type SgToken } from '@tabletop/shared';
import buildingsUrl from '../../scene/stadtgold/models/buildings.glb?url';
import { profileOf } from '../../scene/stadtgold/characters/runtime/resolve';
import { newAnimState, prefersReducedMotion, safeUpdate, useCharacterInstance } from '../../scene/stadtgold/characters/runtime/useCharacter';
import { REACTION_SECONDS, type ReactionKind } from '../../scene/stadtgold/characters/types';
import { BotIcon, CrownIcon, SPRING, XIcon } from '../common';
import { pcs, TOKEN_NAME } from './sg';

export interface CharacterStageProps {
  seats: SgSeat[];
  meId: string | null;
  hostId: string;
  /** a figure the local player is hovering in the picker: shown on their pedestal as a preview */
  preview: SgToken | null;
  /** flip my figure to the previous / next free one (the arrows under my pedestal) */
  onCycle?: (dir: 1 | -1) => void;
  /** host: may this seat be removed, and remove it */
  canRemove?: (id: string) => boolean;
  onRemove?: (id: string) => void;
}

/** world units per column */
const COL_W = 1.5;
const FIG_H = 0.95;

export default function CharacterStage({ seats, meId, hostId, preview, onCycle, canRemove, onRemove }: CharacterStageProps) {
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

  // all seats plus one free place (up to the maximum), at least four columns
  const cols = Math.max(4, Math.min(SG_MAX_PLAYERS, seats.length + (seats.length < SG_MAX_PLAYERS ? 1 : 0)));
  const shown = seats.map((s) => ({ seat: s, token: s.id === meId && preview ? preview : s.token }));

  return (
    <div ref={wrap} className="sg-stage" style={{ '--cols': cols } as React.CSSProperties}>
      <div className="sg-stage__banner">
        <span>Figurenwahl</span>
      </div>
      <Canvas
        className="sg-stage__canvas"
        dpr={[1, 1.5]}
        frameloop={onScreen ? 'always' : 'never'}
        orthographic
        camera={{ position: [0, 1.6, 12], near: 0.1, far: 60, zoom: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      >
        <StageCamera cols={cols} />
        <hemisphereLight args={['#fff6e6', '#6b5a48', 1.25]} />
        <directionalLight position={[3, 6, 5]} intensity={1.9} color="#fff1dc" />
        <directionalLight position={[-4, 3, -2]} intensity={0.5} color="#b9d2ff" />
        <Street cols={cols} />
        {Array.from({ length: cols }, (_, i) => {
          const s = shown[i];
          return <Pedestal key={i} x={(i + 0.5 - cols / 2) * COL_W} token={s?.token ?? null} color={s?.seat.color ?? '#9a8f80'} />;
        })}
      </Canvas>
      <div className="sg-stage__cards">
        {Array.from({ length: cols }, (_, i) => {
          const s = seats[i];
          return (
            <div key={s?.id ?? `free-${i}`} className="sg-stage__card" data-empty={!s || undefined} data-me={s?.id === meId || undefined} style={s ? pcs(s.color) : undefined}>
              <div className="sg-stage__head">
                <span className="truncate">{s ? s.name : 'Frei'}</span>
                {s?.isBot && <BotIcon size={12} />}
                {s && s.id === hostId && <CrownIcon size={11} />}
                {s && onRemove && canRemove?.(s.id) && (
                  <button className="sg-stage__remove" onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`} title="Entfernen">
                    <XIcon />
                  </button>
                )}
              </div>
              {s && s.id === meId && onCycle && (
                <div className="sg-stage__pick">
                  <button className="sg-stage__arrow" onClick={() => onCycle(-1)} aria-label="Vorherige Figur" title="Vorherige Figur (←)">
                    <svg viewBox="0 0 24 24" aria-hidden>
                      <path d="M15 5 8 12l7 7" />
                    </svg>
                  </button>
                  <button className="sg-stage__arrow" onClick={() => onCycle(1)} aria-label="Nächste Figur" title="Nächste Figur (→)">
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
          );
        })}
      </div>
    </div>
  );
}

/** fit exactly `cols` columns across the canvas width, ground near the bottom */
function StageCamera({ cols }: { cols: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.OrthographicCamera;
    cam.zoom = size.width / (cols * COL_W);
    // keep the pedestals in the lower part of the card, the houses behind
    const h = size.height / cam.zoom;
    // a little from above (rotation about x only keeps the columns exact)
    cam.position.set(0, h / 2 - 0.62 + 3, 12);
    cam.lookAt(0, h / 2 - 0.62, 0);
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height, cols]);
  return null;
}

// ---------- the street behind ----------

const houseMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75 });
const HOUSE_STYLES = ['town', 'cottage', 'villa', 'modern', 'town', 'cottage'] as const;
const HOUSE_S = 3.1;

function Street({ cols }: { cols: number }) {
  const { nodes } = useGLTF(buildingsUrl) as unknown as { nodes: Record<string, THREE.Mesh | undefined> };
  const row = useMemo(() => {
    const out: { style: string; x: number }[] = [];
    const width = cols * COL_W + 2;
    let x = -width / 2;
    let k = 0;
    while (x < width / 2) {
      const style = HOUSE_STYLES[k % HOUSE_STYLES.length]!;
      const g = nodes[`house_${style}_walls`]?.geometry;
      if (!g) break;
      g.computeBoundingBox();
      const w = (g.boundingBox!.max.x - g.boundingBox!.min.x) * HOUSE_S + 0.08;
      out.push({ style, x: x + w / 2 });
      x += w;
      k++;
    }
    return out;
  }, [nodes, cols]);
  return (
    <group position={[0, 0, -2.6]}>
      {row.map((h, i) => (
        <group key={i} position={[h.x, 0, 0]} scale={HOUSE_S}>
          {nodes[`house_${h.style}_walls`] && <mesh geometry={nodes[`house_${h.style}_walls`]!.geometry} material={houseMat} />}
          {nodes[`house_${h.style}_detail`] && <mesh geometry={nodes[`house_${h.style}_detail`]!.geometry} material={houseMat} />}
        </group>
      ))}
      {/* pavement and kerb in front of the houses, then the plaza the pedestals stand on */}
      <mesh position={[0, -0.03, 1.4]}>
        <boxGeometry args={[cols * COL_W + 4, 0.06, 2.4]} />
        <meshStandardMaterial color="#d8d0c2" roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.02, 2.62]}>
        <boxGeometry args={[cols * COL_W + 4, 0.08, 0.08]} />
        <meshStandardMaterial color="#b3a892" roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.05, 4.2]}>
        <boxGeometry args={[cols * COL_W + 4, 0.06, 3]} />
        <meshStandardMaterial color="#9fa3a8" roughness={0.95} />
      </mesh>
    </group>
  );
}

useGLTF.preload(buildingsUrl);

// ---------- a pedestal with its figure ----------

const stoneMat = new THREE.MeshStandardMaterial({ color: '#c9c3b8', roughness: 0.55, metalness: 0.05 });
const stoneDark = new THREE.MeshStandardMaterial({ color: '#a69f93', roughness: 0.6 });
const REACTIONS: ReactionKind[] = ['celebrate', 'excited', 'victory'];

function Pedestal({ x, token, color }: { x: number; token: SgToken | null; color: string }) {
  const ring = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.35, emissive: color, emissiveIntensity: 0.15 }), [color]);
  useEffect(() => () => ring.dispose(), [ring]);
  return (
    <group position={[x, 0, 0.6]}>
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
      {token && <Figure key={token} token={token} color={color} />}
    </group>
  );
}

function Figure({ token, color }: { token: SgToken; color: string }) {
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
      g.rotation.y = reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.5 + s.seed) * 0.35;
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
