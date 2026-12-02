// Ownership plaques and buildings on the board.
// - Owned space: a small two-sided plaque along the outer edge in the owner's seat colour; a
//   mortgaged space flips it over to its dark side.
// - Houses (green, up to 4) and hotels (red) stand on the colour bar, clear of the name.
// Everything pops in / out with a short springy scale animation.

import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { stadtgold } from '@tabletop/shared';
import type { SgAnimator } from './animator';
import { COLOR_BAR, PLAQUE_DEPTH, PLAQUE_INSET, PRINT_Y, SPACE_W, spaceRect } from './geometry';

// ---------- springy pop ----------

function outBack(u: number) {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2;
}
function inBack(u: number) {
  const c1 = 1.5;
  return (c1 + 1) * u * u * u - c1 * u * u;
}

/** Scale tween 0 <-> 1: overshooting pop-in, anticipating pop-out. */
export class Pop {
  private from = 0;
  private to = 0;
  private t0 = 0;
  value = 0;
  constructor(
    private readonly inMs = 380,
    private readonly outMs = 240,
  ) {}
  set(target: number, now: number, delay = 0) {
    if (target === this.to) return;
    this.from = this.value;
    this.to = target;
    this.t0 = now + delay;
  }
  /** true while animating */
  update(now: number, speed = 1): boolean {
    const up = this.to > this.from;
    const ms = (up ? this.inMs : this.outMs) * speed;
    const u = Math.min(1, Math.max(0, (now - this.t0) / ms));
    const e = up ? outBack(u) : inBack(u);
    this.value = this.from + (this.to - this.from) * e;
    if (u >= 1) this.value = this.to;
    return u < 1;
  }
  get target() {
    return this.to;
  }
}

// ---------- shared geometry ----------

let geo: {
  plaque: THREE.BufferGeometry;
  houseBody: THREE.BufferGeometry;
  houseRoof: THREE.BufferGeometry;
  hotelBody: THREE.BufferGeometry;
  hotelRoof: THREE.BufferGeometry;
} | null = null;

function prism(width: number, height: number, depth: number, overhang = 0.02): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const w = width / 2 + overhang;
  s.moveTo(-w, 0);
  s.lineTo(w, 0);
  s.lineTo(0, height);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: depth + overhang * 2, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
  g.translate(0, 0, -(depth + overhang * 2) / 2);
  g.computeVertexNormals();
  return g;
}

export const HOUSE = { w: 0.2, h: 0.15, d: 0.22, roof: 0.1 };
export const HOTEL = { w: 0.48, h: 0.22, d: 0.28, roof: 0.13 };

function geometries() {
  if (!geo) {
    // house ridge runs front to back (z), the hotel's along its long side (x)
    const houseRoof = prism(HOUSE.w, HOUSE.roof, HOUSE.d);
    geo = {
      plaque: new RoundedBoxGeometry(SPACE_W - 0.22, 0.022, PLAQUE_DEPTH, 2, 0.009),
      houseBody: new RoundedBoxGeometry(HOUSE.w, HOUSE.h, HOUSE.d, 2, 0.022),
      houseRoof,
      hotelBody: new RoundedBoxGeometry(HOTEL.w, HOTEL.h, HOTEL.d, 2, 0.028),
      hotelRoof: prism(HOTEL.d, HOTEL.roof, HOTEL.w).rotateY(Math.PI / 2),
    };
  }
  return geo;
}

const HOUSE_COLOR = '#4e9a5a';
const HOUSE_ROOF = '#2f6a3a';
const HOTEL_COLOR = '#c8453a';
const HOTEL_ROOF = '#8a2a22';

// ---------- components ----------

export interface SgPropertiesProps {
  animator: SgAnimator;
  boardId?: string;
  /** player id -> seat colour */
  colors: Record<string, string>;
}

/** All ownership markers and buildings, following the animator's (possibly lagging) view. */
export function SgProperties({ animator, boardId = 'city-gold', colors }: SgPropertiesProps) {
  const view = useSyncExternalStore(animator.subscribe, animator.getProps);
  const spaces = useMemo(() => {
    let b: stadtgold.Board;
    try {
      b = stadtgold.getBoard(boardId);
    } catch {
      b = stadtgold.CITY_GOLD_BOARD;
    }
    return b.spaces.filter(stadtgold.isOwnable);
  }, [boardId]);
  return (
    <>
      {spaces.map((s) => {
        const owner = view.owners[s.index] ?? null;
        return (
          <SpaceDecor
            key={s.index}
            index={s.index}
            animator={animator}
            color={owner ? (colors[owner] ?? '#888888') : null}
            mortgaged={!!view.mortgaged[s.index]}
            level={s.kind === 'property' ? (view.buildings[s.index] ?? 0) : 0}
          />
        );
      })}
    </>
  );
}

interface SpaceDecorProps {
  index: number;
  animator: SgAnimator;
  color: string | null;
  mortgaged: boolean;
  level: number;
}

function SpaceDecor({ index, animator, color, mortgaged, level }: SpaceDecorProps) {
  const r = spaceRect(index);
  const g = geometries();

  const plaque = useRef<THREE.Group>(null);
  const flipGroup = useRef<THREE.Group>(null);
  const topMat = useRef<THREE.MeshStandardMaterial>(null);
  const backMat = useRef<THREE.MeshStandardMaterial>(null);
  const tintMat = useRef<THREE.MeshBasicMaterial>(null);
  const frameMat = useRef<THREE.MeshBasicMaterial>(null);
  // owner marking on the whole space: soft colour wash + a bold frame (clear from straight above too)
  const frameGeo = useMemo(() => {
    const o = new THREE.Shape();
    const hw = r.w / 2 - 0.015;
    const hd = r.d / 2 - 0.015;
    const b = 0.075;
    o.moveTo(-hw, -hd).lineTo(hw, -hd).lineTo(hw, hd).lineTo(-hw, hd).closePath();
    const h = new THREE.Path();
    h.moveTo(-hw + b, -hd + b).lineTo(-hw + b, hd - b).lineTo(hw - b, hd - b).lineTo(hw - b, -hd + b).closePath();
    o.holes.push(h);
    return new THREE.ShapeGeometry(o).rotateX(-Math.PI / 2);
  }, [r.w, r.d]);
  const tintGeo = useMemo(() => new THREE.PlaneGeometry(r.w - 0.03, r.d - 0.03).rotateX(-Math.PI / 2), [r.w, r.d]);
  useEffect(() => () => {
    frameGeo.dispose();
    tintGeo.dispose();
  }, [frameGeo, tintGeo]);
  const houses = useRef<(THREE.Group | null)[]>([]);
  const hotel = useRef<THREE.Group>(null);

  const st = useRef({
    plaque: new Pop(),
    shownColor: null as string | null,
    flip: mortgaged ? 1 : 0,
    houses: [new Pop(), new Pop(), new Pop(), new Pop()],
    hotel: new Pop(420, 260),
    settled: false,
  });
  const wanted = useRef({ color, mortgaged, level });
  wanted.current = { color, mortgaged, level };

  // targets change -> wake the frame loop for this space
  useEffect(() => {
    st.current.settled = false;
  }, [color, mortgaged, level]);

  const tmpColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, dt) => {
    const s = st.current;
    if (s.settled) return;
    const now = state.clock.elapsedTime * 1000;
    const speed = animator.speed;
    const w = wanted.current;
    let busy = false;

    // plaque: when the owner changes, shrink away first, recolour, pop back
    if (w.color !== s.shownColor) {
      if (s.shownColor == null || s.plaque.value < 0.02) {
        s.shownColor = w.color;
        if (w.color && topMat.current && backMat.current) {
          topMat.current.color.set(w.color);
          backMat.current.color.copy(tmpColor.set(w.color).multiplyScalar(0.32));
          tintMat.current?.color.set(w.color);
          frameMat.current?.color.set(w.color);
        }
      } else s.plaque.set(0, now);
    }
    if (w.color === s.shownColor) s.plaque.set(w.color ? 1 : 0, now);
    busy = s.plaque.update(now, speed) || busy || w.color !== s.shownColor;
    const pv = Math.max(0, s.plaque.value);
    if (plaque.current) {
      plaque.current.visible = pv > 0.001;
      plaque.current.scale.setScalar(pv);
    }
    // mortgage flip (lifts a little while turning)
    const ft = w.mortgaged ? 1 : 0;
    s.flip += (ft - s.flip) * (1 - Math.exp(-dt * 7 / speed));
    if (Math.abs(ft - s.flip) < 0.002) s.flip = ft;
    else busy = true;
    if (tintMat.current && frameMat.current) {
      // mortgaged: the wash fades to a faint grey-ish hint, the frame dims
      tintMat.current.opacity = pv * (0.26 - 0.18 * s.flip);
      frameMat.current.opacity = Math.min(1, pv) * (0.95 - 0.55 * s.flip);
    }
    if (flipGroup.current) {
      flipGroup.current.rotation.x = s.flip * Math.PI;
      flipGroup.current.position.y = 0.012 + Math.sin(s.flip * Math.PI) * 0.16;
    }

    // buildings
    const hasHotel = w.level >= 5;
    const nHouses = hasHotel ? 0 : w.level;
    s.houses.forEach((p, i) => {
      const target = i < nHouses ? 1 : 0;
      // houses pop in left to right, leave right to left
      if (p.target !== target) p.set(target, now, (target ? i * 70 : (3 - i) * 40) * speed);
      busy = p.update(now, speed) || busy;
      const h = houses.current[i];
      if (h) {
        h.visible = p.value > 0.001;
        h.scale.setScalar(Math.max(0, p.value));
        h.position.y = PRINT_Y + (1 - Math.min(1, p.value)) * 0.25 * (p.target ? 1 : 0);
      }
    });
    // the hotel waits for the houses to leave
    if (s.hotel.target !== (hasHotel ? 1 : 0)) s.hotel.set(hasHotel ? 1 : 0, now, hasHotel ? 200 * speed : 0);
    busy = s.hotel.update(now, speed) || busy;
    if (hotel.current) {
      hotel.current.visible = s.hotel.value > 0.001;
      hotel.current.scale.setScalar(Math.max(0, s.hotel.value));
      hotel.current.position.y = PRINT_Y + (1 - Math.min(1, s.hotel.value)) * 0.3 * (s.hotel.target ? 1 : 0);
    }
    if (!busy) s.settled = true;
  });

  const barZ = -r.d / 2 + COLOR_BAR / 2;
  const plaqueZ = r.d / 2 - PLAQUE_INSET - PLAQUE_DEPTH / 2;
  return (
    <group position={[r.cx, 0, r.cz]} rotation={[0, r.yaw, 0]}>
      <mesh geometry={tintGeo} position={[0, PRINT_Y + 0.003, 0]} renderOrder={1}>
        <meshBasicMaterial ref={tintMat} color="#888" transparent opacity={0} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <mesh geometry={frameGeo} position={[0, PRINT_Y + 0.004, 0]} renderOrder={2}>
        <meshBasicMaterial ref={frameMat} color="#888" transparent opacity={0} depthWrite={false} polygonOffset polygonOffsetFactor={-3} />
      </mesh>
      <group ref={plaque} position={[0, PRINT_Y, plaqueZ]} visible={false}>
        <group ref={flipGroup}>
          <mesh geometry={g.plaque} position={[0, 0.011, 0]} castShadow>
            <meshStandardMaterial ref={topMat} color="#888" roughness={0.35} metalness={0.05} />
          </mesh>
          <mesh geometry={g.plaque} position={[0, -0.011, 0]}>
            <meshStandardMaterial ref={backMat} color="#333" roughness={0.6} />
          </mesh>
        </group>
      </group>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} ref={(el) => void (houses.current[i] = el)} position={[(i - 1.5) * 0.29, PRINT_Y, barZ]} visible={false}>
          <mesh geometry={g.houseBody} position={[0, HOUSE.h / 2, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={HOUSE_COLOR} roughness={0.55} />
          </mesh>
          <mesh geometry={g.houseRoof} position={[0, HOUSE.h - 0.004, 0]} castShadow>
            <meshStandardMaterial color={HOUSE_ROOF} roughness={0.6} />
          </mesh>
        </group>
      ))}
      <group ref={hotel} position={[0, PRINT_Y, barZ]} visible={false}>
        <mesh geometry={g.hotelBody} position={[0, HOTEL.h / 2, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={HOTEL_COLOR} roughness={0.5} />
        </mesh>
        <mesh geometry={g.hotelRoof} position={[0, HOTEL.h - 0.004, 0]} castShadow>
          <meshStandardMaterial color={HOTEL_ROOF} roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}
