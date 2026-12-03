// Plaza props: the big piggy bank (props.glb) that swallows bank payments, every player's money
// tray with their cash lying flat in aligned stacks per denomination (1 coins; 5/10/100/200 notes),
// notes flying along an arc whenever money moves (bank ↔ player through the piggy, player ↔ player
// directly), and the two card decks.

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BANK_ID, DENOMS, breakdown } from './money';
import { dress, propsUrl, useModel } from './assets';
import { DECK_POS, PIGGY_POS, trayFrame } from './layout';
import type { BlView } from './view';
import { play } from '../../audio/sound';

const NOTE_W = 2.6;
const NOTE_D = 1.3;
const LAYER = 0.07;
const MAX_LAYERS = 30;
const NOTE_COLORS: Record<number, string> = { 1: '#c9a43a', 5: '#7d9cc4', 10: '#c46a5a', 100: '#5f9a63', 200: '#d7a83c' };

function noteTexture(v: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = NOTE_COLORS[v]!;
  x.fillRect(0, 0, 256, 128);
  x.strokeStyle = 'rgba(255,255,255,0.7)';
  x.lineWidth = 6;
  x.strokeRect(8, 8, 240, 112);
  x.fillStyle = '#fff';
  x.font = '800 64px "Inter", sans-serif';
  x.textAlign = 'center';
  x.fillText(String(v), 128, 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const noteGeo = new THREE.BoxGeometry(NOTE_W, 1, NOTE_D);
const coinGeo = new THREE.CylinderGeometry(0.55, 0.55, 1, 20);
const mats = new Map<number, THREE.Material[]>();
function noteMats(v: number): THREE.Material[] {
  let m = mats.get(v);
  if (!m) {
    if (v === 1) {
      const gold = new THREE.MeshStandardMaterial({ color: '#d9b44a', metalness: 0.9, roughness: 0.3 });
      m = [gold, gold, gold];
    } else {
      const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(NOTE_COLORS[v]!).lerp(new THREE.Color('#f5efe0'), 0.4), roughness: 0.9 });
      const top = new THREE.MeshStandardMaterial({ map: noteTexture(v), roughness: 0.8 });
      // box groups: +x −x +y −y +z −z
      m = [side, side, top, side, side, side];
    }
    mats.set(v, m);
  }
  return m;
}

// ---------- piggy ----------
function Piggy({ view }: { view: BlView }) {
  const { nodes, scene } = useModel(propsUrl);
  useMemo(() => dress(scene), [scene]);
  const body = useRef<THREE.Group>(null);
  const piggy = useMemo(() => nodes.piggy?.clone() ?? null, [nodes]);
  const plat = useMemo(() => nodes.piggy_platform?.clone() ?? null, [nodes]);
  useFrame((st) => {
    const g = body.current;
    if (!g) return;
    const now = performance.now();
    const u = (now - view.piggyIn) / 600;
    const hit = u >= 0 && u < 1 ? Math.sin(u * Math.PI) * (1 - u) : 0;
    const v = (now - view.piggyOut) / 450;
    const hop = v >= 0 && v < 1 ? Math.sin(v * Math.PI) * 1.2 : 0;
    const breathe = 1 + Math.sin(st.clock.elapsedTime * 1.6) * 0.012;
    g.scale.set(1 + hit * 0.12, breathe - hit * 0.14, 1 + hit * 0.12);
    g.position.y = 1.45 + hop;
  });
  return (
    <group position={PIGGY_POS}>
      {plat && <primitive object={plat} />}
      <group ref={body}>{piggy && <primitive object={piggy} />}</group>
    </group>
  );
}

// ---------- money trays ----------
function Tray({ view, id, seat }: { view: BlView; id: string; seat: number }) {
  const { pos, yaw } = trayFrame(seat);
  const stacks = useRef<(THREE.Mesh | null)[]>([]);
  const rim = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const p = view.game?.players.find((x) => x.id === id);
    const counts = breakdown(p && !p.eliminated ? p.cash : 0);
    DENOMS.forEach((d, k) => {
      const m = stacks.current[k];
      if (!m) return;
      const n = Math.min(MAX_LAYERS, counts[d] ?? 0);
      m.visible = n > 0;
      m.scale.y = Math.max(1e-3, n * LAYER);
      m.position.y = 0.5 + (n * LAYER) / 2;
    });
    const c = view.colors.get(id);
    if (rim.current && c && rim.current.userData.c !== c) {
      rim.current.color.set(c);
      rim.current.userData.c = c;
    }
  });
  return (
    <group position={pos} rotation-y={yaw}>
      <mesh position={[0, 0.25, 0]} receiveShadow castShadow>
        <boxGeometry args={[16, 0.5, 4.4]} />
        <meshStandardMaterial ref={rim} color="#888" roughness={0.6} />
      </mesh>
      {DENOMS.map((d, k) => (
        <mesh
          key={d}
          ref={(el) => void (stacks.current[k] = el)}
          geometry={d === 1 ? coinGeo : noteGeo}
          material={noteMats(d)}
          position={[-6 + k * 3, 0.5, 0]}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
}

// ---------- flying money ----------
interface Flight {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  start: number;
  dur: number;
  toBank: boolean;
  fromBank: boolean;
  landed: boolean;
}
const FLY_POOL = 24;

function Flights({ view }: { view: BlView }) {
  const group = useRef<THREE.Group>(null);
  const pool = useMemo(
    () =>
      Array.from({ length: FLY_POOL }, () => {
        const m = new THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>(noteGeo, noteMats(100));
        m.scale.y = LAYER;
        m.visible = false;
        m.castShadow = true;
        return m;
      }),
    [],
  );
  const flights = useRef<Flight[]>([]);
  useEffect(() => {
    const g = group.current!;
    pool.forEach((m) => g.add(m));
    return () => pool.forEach((m) => g.remove(m));
  }, [pool]);

  useEffect(
    () =>
      view.onEvents((events) => {
        let delay = 0;
        for (const e of events) {
          if (e.type !== 'paid' || e.amount <= 0) continue;
          const at = (id: string) => (id === BANK_ID ? PIGGY_POS.clone().setY(13) : trayFrame(view.seatOf.get(id) ?? 0).pos.clone().setY(1));
          const from = at(e.from);
          const to = at(e.to);
          const counts = breakdown(e.amount);
          const notes = DENOMS.flatMap((d) => Array(Math.min(3, counts[d] ?? 0)).fill(d) as number[]).slice(0, 6);
          play('coins', { strength: Math.min(1, e.amount / 400) });
          notes.forEach((d, k) => {
            const m = pool.find((p) => !p.visible);
            if (!m) return;
            m.material = noteMats(d);
            m.geometry = d === 1 ? coinGeo : noteGeo;
            m.visible = true;
            flights.current.push({
              mesh: m,
              from: from.clone().add(new THREE.Vector3((k % 3) - 1, 0, 0)),
              to,
              start: performance.now() + delay + k * 110,
              dur: 900,
              toBank: e.to === BANK_ID,
              fromBank: e.from === BANK_ID,
              landed: false,
            });
          });
          delay += 250;
        }
      }),
    [view, pool],
  );

  useFrame(() => {
    const now = performance.now();
    flights.current = flights.current.filter((f) => {
      const u = (now - f.start) / f.dur;
      if (u < 0) {
        f.mesh.position.copy(f.from);
        return true;
      }
      if (u >= 1) {
        if (f.toBank) view.piggyIn = now;
        f.mesh.visible = false;
        return false;
      }
      const e = u * u * (3 - 2 * u);
      f.mesh.position.lerpVectors(f.from, f.to, e);
      f.mesh.position.y += Math.sin(Math.PI * u) * 9;
      f.mesh.rotation.set(Math.sin(u * 6) * 0.3, u * 4, Math.cos(u * 5) * 0.2);
      if (f.fromBank && !f.landed) {
        f.landed = true;
        view.piggyOut = now;
      }
      return true;
    });
  });
  return <group ref={group} />;
}

// ---------- card decks ----------
function Deck({ deck }: { deck: 'zufall' | 'stadtkasse' }) {
  const color = deck === 'zufall' ? '#e9762b' : '#2b78b8';
  return (
    <group position={DECK_POS[deck]}>
      <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[6, 1.6, 9]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.62, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[5.4, 8.4]} />
        <meshStandardMaterial color="#fffaf0" roughness={0.7} />
      </mesh>
    </group>
  );
}

export function BlBank({ view, ids }: { view: BlView; ids: string[] }) {
  return (
    <>
      <Piggy view={view} />
      {ids.map((id, k) => (
        <Tray key={id} view={view} id={id} seat={k} />
      ))}
      <Flights view={view} />
      <Deck deck="zufall" />
      <Deck deck="stadtkasse" />
    </>
  );
}
