// The two physical Stadtgold dice: grabbed together with the pointer (mouse or touch), rattled and
// shaken in the hand, thrown with the gesture's speed, tumbling with real physics (Rapier, simulated
// offscreen and replayed), colliding with the table, the board, the tokens and each other. The state
// machine lives in ../dice2/controller.ts; this component renders it, turns pointer input into a
// hand position and connects it to the animator (a roll step waits until both dice rest).

import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { useGLTF } from '@react-three/drei';
import diceUrl from './models/dice.glb?url';
import type { DiceThrow2 } from '@tabletop/shared';
import type { DiceRoll, SgAnimator } from './animator';
import { BOARD_HALF, DICE_COUNT, DIE_EDGE_RADIUS, DIE_HALF, DIE_SIZE as SIZE, HOLD_Y, surfaceAt } from '../dice2/constants';
import { DiceSetController, type DiceHost } from '../dice2/controller';
import { diceHold, inTray, setTray, trayAt, trayRest } from '../dice2/tray';
import { loadPhysics } from '../dice2/physics';
import { DieCoat } from '../dice/coat';
import { wornDice } from '../../ui/profile/dice';

export const DIE_SIZE = SIZE;

/** value on each box face, in BoxGeometry group order (+x, -x, +y, -y, +z, -z) = DIE_FACE_NORMALS */
const FACE_VALUES = [2, 5, 1, 6, 3, 4];

const IDLE_YAW = [0.35, -0.55];

const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [[0.27, 0.27], [0.73, 0.73]],
  3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
};

function faceTexture(value: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s * 0.4, s * 0.35, s * 0.1, s / 2, s / 2, s * 0.75);
  g.addColorStop(0, '#fffdf6');
  g.addColorStop(1, '#efe6d2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  for (const [x, y] of PIPS[value]) {
    const r = value === 1 ? s * 0.11 : s * 0.075;
    const pg = ctx.createRadialGradient(x * s - r * 0.3, y * s - r * 0.3, r * 0.1, x * s, y * s, r);
    pg.addColorStop(0, value === 1 ? '#7a1010' : '#1c1612');
    pg.addColorStop(1, value === 1 ? '#b3261e' : '#3a2e24');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(x * s, y * s, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export interface SgDiceProps {
  /** the dice skin of the player whose turn it is; 0 = this game's own dice */
  skin?: number;
  animator: SgAnimator;
  /** my player id (null = spectator / preview) */
  myId?: string | null;
  /** my seat's camera azimuth */
  azimuth?: number;
  /** seat azimuth of the player whose turn it is: the dice lie and are thrown in their tray (default: mine) */
  trayAz?: number;
  canRoll?: boolean;
  preroll?: [number, number] | null;
  /** increment to throw automatically (Roll button) */
  autoThrow?: number;
  /** dice sounds (the game, not the menu preview) */
  sounds?: boolean;
  onThrowStart?: () => void;
  /** set = interactive: the dice can be picked up (when canRoll) */
  onThrow?: (t: DiceThrow2 | null) => void;
  onDicePose?: (p: number[]) => void;
  subscribeDicePose?: (fn: (playerId: string, p: number[]) => void) => () => void;
}

/** a press shorter than this without moving is a tap: the dice throw themselves */
const TAP_MS = 220;
const TAP_PX = 10;
/** on touch the dice float a little above the finger so they stay visible */
const TOUCH_LIFT_PX = 56;

const HAND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -HOLD_Y);

export function SgDice({
  animator,
  myId = null,
  azimuth = 0,
  trayAz,
  canRoll = false,
  preroll = null,
  autoThrow = 0,
  sounds = false,
  onThrowStart,
  onThrow,
  onDicePose,
  subscribeDicePose,
  skin = 0,
}: SgDiceProps) {
  const { gl, camera, scene } = useThree();
  const coats = useMemo(() => Array.from({ length: DICE_COUNT }, () => new DieCoat(gl, DIE_SIZE, DIE_EDGE_RADIUS, { scene, camera }, false, 0.45)), [gl, scene, camera]);
  useEffect(() => () => coats.forEach((c) => c.dispose()), [coats]);
  /** at the start of a match the turn has passed on before the dice rest: they keep their thrower's skin */
  const wears = useRef<{ coats: DieCoat[]; skin: number } | null>(null);
  const own = useRef<(THREE.Group | null)[]>([]);
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  /** the camera controls' state before a grab (off in free view), restored on release */
  const wasEnabled = useRef(true);
  const interactive = !!onThrow;

  const ctl = useMemo(() => {
    animator.physicalDice = true;
    const host: DiceHost = {
      get dice() {
        return animator.dice;
      },
      get diceRolling() {
        const d = animator.dice;
        return !!d && !d.settled && animator.animating;
      },
      get animating() {
        return animator.animating;
      },
      settleDice: (roll) => animator.settleDice(roll as DiceRoll),
      seatAz: (id) => animator.seatAz(id),
    };
    setTray(trayAt(trayAz ?? azimuth));
    const rest = trayRest(trayAt(trayAz ?? azimuth), DIE_HALF).slice(0, DICE_COUNT);
    return new DiceSetController(
      {
        host,
        myId,
        azimuth,
        canRoll,
        preroll,
        sounds,
        obstacles: () => {
          const out: THREE.Vector3[] = [];
          for (const m of animator.motions.values()) {
            if (m.scale > 0.5 && Math.abs(m.pos.x) < BOARD_HALF && Math.abs(m.pos.z) < BOARD_HALF) out.push(m.pos.clone());
          }
          return out;
        },
      },
      rest,
      IDLE_YAW.map((y) => y + azimuth),
      animator.diceShown,
    );
    // one set of dice per scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animator]);
  // latest props, read by the controller every frame
  ctl.env.myId = myId;
  ctl.env.azimuth = azimuth;
  ctl.env.canRoll = canRoll && interactive;
  ctl.env.preroll = preroll;
  ctl.env.sounds = sounds;
  ctl.env.onThrowStart = onThrowStart;
  ctl.env.onThrow = onThrow;
  ctl.env.onDicePose = onDicePose;

  useEffect(() => subscribeDicePose?.((id, p) => ctl.onRemotePose(id, p)), [ctl, subscribeDicePose]);

  // fetch the physics engine early in a real game (not for the decorative preview)
  useEffect(() => {
    if (sounds || interactive) loadPhysics().catch(() => undefined);
  }, [sounds, interactive]);

  // Roll button (pressed while tokens still move: the dice go as soon as they may)
  const lastAuto = useRef(autoThrow);
  const pendingAuto = useRef(false);
  useEffect(() => {
    if (autoThrow === lastAuto.current) return;
    lastAuto.current = autoThrow;
    pendingAuto.current = !ctl.autoThrow();
  }, [autoThrow, ctl]);

  const geo = useMemo(() => new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 4, DIE_EDGE_RADIUS), []);
  const mats = useMemo(
    () =>
      FACE_VALUES.map(
        (v) =>
          new THREE.MeshPhysicalMaterial({
            map: faceTexture(v),
            roughness: 0.28,
            clearcoat: 0.6,
            clearcoatRoughness: 0.2,
            emissive: new THREE.Color('#ffd27a'),
            emissiveIntensity: 0,
          }),
      ),
    [],
  );
  // ivory with a soft lacquer; the pips are dark, slightly glossy paint in the hollows
  const bodyMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#f4ecda',
        roughness: 0.32,
        clearcoat: 0.7,
        clearcoatRoughness: 0.18,
        sheen: 0.3,
        sheenColor: new THREE.Color('#fff6e0'),
        emissive: new THREE.Color('#ffd27a'),
        emissiveIntensity: 0,
      }),
    [],
  );
  const pipMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#17120d', roughness: 0.45 }), []);
  const ringMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
    [],
  );
  const hitMat = useMemo(
    () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    [],
  );
  useEffect(
    () => () => {
      geo.dispose();
      for (const m of mats) {
        m.map?.dispose();
        m.dispose();
      }
      ringMat.dispose();
      hitMat.dispose();
    },
    [geo, mats, ringMat, hitMat],
  );

  const trayOf = useRef({ az: NaN, t: trayAt(0) });
  const bodies = useRef<(THREE.Group | null)[]>([]);
  const pips = useRef<(THREE.Group | null)[]>([]);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const glow = useRef(0);
  const hovered = useRef(false);
  const shown = useRef(animator.diceShown);

  // ---- pointer → hand ----
  const drag = useRef<{ id: number; x: number; y: number; at: number; moved: number; touch: boolean } | null>(null);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const hit = useMemo(() => new THREE.Vector3(), []);

  const handAt = (clientX: number, clientY: number, touch: boolean) => {
    const rect = gl.domElement.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - (touch ? TOUCH_LIFT_PX : 0) - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    if (raycaster.ray.intersectPlane(HAND_PLANE, hit)) ctl.setHandTarget(hit);
  };

  const endDrag = useRef<(e: PointerEvent) => void>(() => undefined);
  const moveDrag = useRef<(e: PointerEvent) => void>(() => undefined);
  moveDrag.current = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    e.preventDefault();
    d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x, e.clientY - d.y));
    handAt(e.clientX, e.clientY, d.touch);
  };
  endDrag.current = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    const el = gl.domElement;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onUp);
    if (controls) controls.enabled = wasEnabled.current;
    diceHold.held = false;
    document.body.style.cursor = '';
    const tap = performance.now() - d.at < TAP_MS && d.moved < TAP_PX;
    ctl.letGo(tap);
  };
  // stable listener identities for add/removeEventListener
  const onMove = useMemo(() => (e: PointerEvent) => moveDrag.current(e), []);
  const onUp = useMemo(() => (e: PointerEvent) => endDrag.current(e), []);

  useEffect(
    () => () => {
      const el = gl.domElement;
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      if (drag.current && controls) controls.enabled = wasEnabled.current;
      document.body.style.cursor = '';
    },
    [gl, onMove, onUp, controls],
  );

  const down = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive || drag.current) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!ctl.pickUp()) return;
    e.stopPropagation();
    const ne = e.nativeEvent;
    ne.preventDefault();
    const el = gl.domElement;
    if (controls) {
      wasEnabled.current = controls.enabled;
      controls.enabled = false;
    }
    diceHold.held = true;
    try {
      el.setPointerCapture(ne.pointerId);
    } catch {
      /* pointer already gone */
    }
    el.addEventListener('pointermove', onMove, { passive: false });
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    const touch = ne.pointerType !== 'mouse';
    drag.current = { id: ne.pointerId, x: ne.clientX, y: ne.clientY, at: performance.now(), moved: 0, touch };
    document.body.style.cursor = 'grabbing';
    handAt(ne.clientX, ne.clientY, touch);
  };
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hovered.current = true;
    if (!drag.current && ctl.canPickUp()) document.body.style.cursor = 'grab';
  };
  const out = () => {
    hovered.current = false;
    if (!drag.current) document.body.style.cursor = '';
  };

  useFrame((state, dt) => {
    // the scene learned the values after we mounted (mid-turn mount, far-behind skip): show them
    if (animator.diceShown !== shown.current) {
      shown.current = animator.diceShown;
      ctl.showValues(animator.diceShown);
    }
    if (pendingAuto.current) {
      if (!ctl.env.canRoll || ctl.mode !== 'rest') pendingAuto.current = false;
      else if (ctl.autoThrow()) pendingAuto.current = false;
    }
    // the tray of the player whose turn it is; resting dice elsewhere hop over once nothing moves
    if (ctl.mode === 'rest') {
      const az = trayAz ?? azimuth;
      if (az !== trayOf.current.az) trayOf.current = { az, t: trayAt(az) };
      setTray(trayOf.current.t);
      if (!ctl.gliding && !animator.animating && !(animator.dice && !animator.dice.settled) && ctl.pos.some((p) => !inTray(p))) {
        ctl.moveTo(trayRest(trayOf.current.t, DIE_HALF));
      }
    }
    ctl.update(state.clock.elapsedTime * 1000, dt);
    if (drag.current && document.body.style.cursor !== 'grabbing') document.body.style.cursor = 'grabbing';

    const active = ctl.canPickUp();
    glow.current += ((active ? 1 : 0) - glow.current) * (1 - Math.exp(-dt * 6));
    const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3);
    // hovering dice you may pick up: they lift a hair, as if the hand were already under them
    const lift = active && hovered.current ? 0.05 + 0.02 * Math.sin(state.clock.elapsedTime * 6) : 0;
    const roll = animator.dice;
    const wear = roll && !roll.settled && animator.animating ? wornDice(roll.player) : animator.animating && wears.current ? wears.current.skin : skin;
    if (wears.current?.coats !== coats || wears.current.skin !== wear) {
      wears.current = { coats, skin: wear };
      coats.forEach((c) => c.set(wear));
    }
    for (let i = 0; i < ctl.count; i++) {
      const g = bodies.current[i];
      if (g) {
        g.position.copy(ctl.pos[i]);
        g.position.y += lift;
        g.quaternion.copy(ctl.quat[i]);
      }
      pips.current[i]?.quaternion.copy(ctl.pip[i]);
      coats[i]!.held = ctl.carried;
      coats[i]!.tick(dt);
      const plain = own.current[i];
      if (plain) {
        plain.visible = coats[i]!.cover < 1;
        plain.scale.setScalar(coats[i]!.under);
      }
      const r = rings.current[i];
      if (r) {
        r.visible = glow.current > 0.01;
        r.position.set(ctl.pos[i].x, surfaceAt(ctl.pos[i].x, ctl.pos[i].z) + 0.006, ctl.pos[i].z);
        r.scale.setScalar(0.95 + 0.1 * pulse);
      }
    }
    const e = glow.current * (0.05 + 0.12 * pulse) + (ctl.inHand ? 0.04 : 0);
    for (const m of mats) m.emissiveIntensity = e;
    bodyMat.emissiveIntensity = e;
    ringMat.opacity = glow.current * (0.3 + 0.35 * pulse);
  });

  return (
    <>
      {Array.from({ length: DICE_COUNT }, (_, i) => (
        <group key={i} ref={(el) => void (bodies.current[i] = el)}>
          <group ref={(el) => void (pips.current[i] = el)}>
            <primitive object={coats[i]!.group} />
            <group ref={(el) => void (own.current[i] = el)}>
              {/* Blender die (bevelled ivory, recessed pips); the printed box stands in while it loads */}
              <Suspense fallback={<mesh geometry={geo} material={mats} castShadow receiveShadow />}>
                <ModelDie body={bodyMat} pip={pipMat} />
              </Suspense>
            </group>
          </group>
          {interactive && (
            // generous, invisible grab area (fingers are bigger than a die); one grab takes both dice
            <mesh material={hitMat} onPointerDown={down} onPointerOver={over} onPointerOut={out}>
              <sphereGeometry args={[0.62, 12, 8]} />
            </mesh>
          )}
        </group>
      ))}
      {Array.from({ length: DICE_COUNT }, (_, i) => (
        <mesh
          key={`ring-${i}`}
          ref={(el) => void (rings.current[i] = el)}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          material={ringMat}
        >
          <ringGeometry args={[0.4, 0.5, 40]} />
        </mesh>
      ))}
    </>
  );
}

/** the die modelled in Blender (source: assets/props.blend, collection "dice"; edge 1 -> DIE_SIZE).
 * Face values match FACE_VALUES: +y 1, -y 6, +x 2, -x 5, +z 3, -z 4 (opposite faces add up to 7). */
function ModelDie({ body, pip }: { body: THREE.Material; pip: THREE.Material }) {
  const { nodes } = useGLTF(diceUrl) as unknown as { nodes: Record<string, THREE.Mesh> };
  return (
    <group scale={DIE_SIZE}>
      <mesh geometry={nodes.die_body!.geometry} material={body} castShadow receiveShadow />
      <mesh geometry={nodes.die_pips!.geometry} material={pip} receiveShadow />
    </group>
  );
}

useGLTF.preload(diceUrl);
