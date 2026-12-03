// The 28 purchasable lots (models/lots.glb). Unowned: a fenced construction site that hints at
// what will be built (house plot, mid-rise frame, tower crane, rail yard, utility). Bought: the site
// turns into that field's unique building in four stages (foundation → structure → façade → roof)
// plus its forecourt, with dust; the crane swings while it builds. Houses appear on the forecourt
// (2 × 2) dropping into place; a hotel replaces them. The owner's colour flies on a flag; a
// mortgaged lot gets a banner.

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { bauland } from '@tabletop/shared';
import { dress, lotsUrl, useModel } from './assets';
import { lotFrame } from './layout';
import type { BlView } from './view';
import { play } from '../../audio/sound';

const OWNABLE = bauland.FIELDS.filter(bauland.isOwnable).map((f) => f.index);
const BUILD_MS = 3400;
const HOUSE_SLOTS: [number, number][] = [
  [-2.4, 2.6],
  [2.4, 2.6],
  [-2.4, 7.4],
  [2.4, 7.4],
];

const easeOutBack = (x: number) => {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const win = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

const dustGeo = new THREE.SphereGeometry(1, 10, 8);
const dustMat = new THREE.MeshStandardMaterial({ color: '#cbbfa8', transparent: true, opacity: 0.5, depthWrite: false, roughness: 1 });
const poleGeo = new THREE.CylinderGeometry(0.08, 0.08, 7, 6);
const flagGeo = new THREE.PlaneGeometry(2.2, 1.4);
const bannerGeo = new THREE.PlaneGeometry(6, 1.4);

function bannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 120;
  const x = c.getContext('2d')!;
  x.fillStyle = '#b3261e';
  x.fillRect(0, 0, 512, 120);
  x.fillStyle = '#fff';
  x.font = '800 64px "Inter", sans-serif';
  x.textAlign = 'center';
  x.fillText('HYPOTHEK', 256, 84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let banner: THREE.MeshStandardMaterial | null = null;
const bannerMat = () => (banner ??= new THREE.MeshStandardMaterial({ map: bannerTexture(), side: THREE.DoubleSide, roughness: 0.8 }));

export function BlLots({ view }: { view: BlView }) {
  const { nodes, scene } = useModel(lotsUrl);
  useMemo(() => dress(scene), [scene]);
  return (
    <>
      {OWNABLE.map((i) => (
        <Lot key={i} i={i} view={view} nodes={nodes} />
      ))}
    </>
  );
}

function cloneNode(n: THREE.Object3D | undefined): THREE.Object3D | null {
  if (!n) return null;
  const c = n.clone();
  c.position.copy(n.position);
  return c;
}

interface LotParts {
  root: THREE.Group;
  site: THREE.Object3D | null;
  jib: THREE.Object3D | null;
  stages: (THREE.Object3D | null)[];
  yard: THREE.Object3D | null;
  houses: THREE.Object3D[];
  hotel: THREE.Object3D | null;
  dust: THREE.Mesh[];
  flag: THREE.Group;
  flagMat: THREE.MeshStandardMaterial;
  banner: THREE.Mesh;
}

function Lot({ i, view, nodes }: { i: number; view: BlView; nodes: Record<string, THREE.Object3D> }) {
  const parts = useMemo<LotParts>(() => {
    const { pos, yaw } = lotFrame(i);
    const root = new THREE.Group();
    root.position.copy(pos);
    root.rotation.y = yaw;
    const add = (o: THREE.Object3D | null) => {
      if (o) root.add(o);
      return o;
    };
    const site = add(cloneNode(nodes[`site_${i}`]));
    const jib = add(cloneNode(nodes[`site_${i}_jib`]));
    const stages = [0, 1, 2, 3].map((k) => add(cloneNode(nodes[`bld_${i}_s${k}`])));
    const yard = add(cloneNode(nodes[`bld_${i}_yard`]));
    const houses = HOUSE_SLOTS.map(([x, z], k) => {
      const h = cloneNode(nodes[`house_${(i + k * 3) % 8}`]) ?? new THREE.Group();
      h.position.set(x, 0, z);
      // houses face the board like the lot
      h.visible = false;
      root.add(h);
      return h;
    });
    const hotel = cloneNode(nodes[`hotel_${i % 3}`]);
    if (hotel) {
      hotel.position.set(0, 0, 5);
      hotel.visible = false;
      root.add(hotel);
    }
    const dust = Array.from({ length: 6 }, (_, k) => {
      const m = new THREE.Mesh(dustGeo, dustMat.clone());
      m.position.set(Math.cos(k) * 4, 1, -5 + Math.sin(k * 1.7) * 4);
      m.visible = false;
      root.add(m);
      return m;
    });
    const flag = new THREE.Group();
    flag.position.set(4.4, 0, 9.4);
    const pole = new THREE.Mesh(poleGeo, new THREE.MeshStandardMaterial({ color: '#d9d9d9', metalness: 0.8, roughness: 0.3 }));
    pole.position.y = 3.5;
    flag.add(pole);
    const flagMat = new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: 0.7 });
    const cloth = new THREE.Mesh(flagGeo, flagMat);
    cloth.position.set(-1.15, 6.2, 0);
    cloth.castShadow = true;
    flag.add(cloth);
    flag.visible = false;
    root.add(flag);
    const ban = new THREE.Mesh(bannerGeo, bannerMat());
    ban.position.set(0, 3.2, 0.3);
    ban.visible = false;
    root.add(ban);
    return { root, site, jib, stages, yard, houses, hotel, dust, flag, flagMat, banner: ban };
  }, [i, nodes]);

  // level changes (houses / hotel) → per-slot animation start times
  const level = useRef<number | null>(null);
  const levelAt = useRef(-1e9);
  const prevLevel = useRef(0);
  const owned = useRef<boolean | null>(null);
  const soundAt = useRef(-1);

  useFrame((state) => {
    const g = view.game;
    const now = performance.now();
    const owner = g ? g.owners[i] : null;
    const lvl = g && owner ? g.buildings[i]! : 0;
    if (owned.current === null) owned.current = !!owner;
    if (level.current === null) {
      level.current = lvl;
      prevLevel.current = lvl;
    }
    if (lvl !== level.current) {
      prevLevel.current = level.current;
      level.current = lvl;
      levelAt.current = now;
      play(lvl > prevLevel.current ? 'build' : 'sigh', { note: lvl === 5 ? 1 : 0 });
    }
    // construction progress (0..1; 1 = finished, also for lots owned before the scene opened)
    const started = view.construction.get(i);
    let u = owner ? 1 : 0;
    if (owner && started !== undefined) {
      u = Math.min(1, (now - started) / BUILD_MS);
      if (u >= 1) view.construction.delete(i);
      if (soundAt.current !== started) {
        soundAt.current = started;
        play('build');
      }
    }
    const t = state.clock.elapsedTime;

    // site: full until the structure rises, then sinks away
    const siteK = owner ? 1 - win(u, 0.55, 0.9) : 1;
    if (parts.site) {
      parts.site.visible = siteK > 0.01;
      parts.site.scale.set(1, Math.max(0.01, siteK), 1);
    }
    if (parts.jib) {
      parts.jib.visible = siteK > 0.01;
      const busy = owner && u < 1 ? 1 : 0;
      parts.jib.rotation.y = Math.sin(t * (0.18 + busy * 0.8) + i) * (0.9 + busy * 0.6);
      parts.jib.scale.setScalar(Math.max(0.01, siteK));
    }
    // stages grow out of the ground one after the other
    const windows: [number, number][] = [
      [0.05, 0.3],
      [0.2, 0.6],
      [0.45, 0.8],
      [0.65, 0.95],
    ];
    parts.stages.forEach((s, k) => {
      if (!s) return;
      const w = owner ? win(u, windows[k]![0], windows[k]![1]) : 0;
      s.visible = w > 0.001;
      const e = w >= 1 ? 1 : Math.max(0.001, easeOutBack(w));
      s.scale.set(1, e, 1);
    });
    if (parts.yard) {
      const w = owner ? win(u, 0.8, 1) : 0;
      parts.yard.visible = w > 0.001;
      parts.yard.scale.setScalar(Math.max(0.001, w >= 1 ? 1 : easeOutBack(w)));
    }
    // dust while building
    const dusty = owner && u > 0 && u < 1;
    parts.dust.forEach((d, k) => {
      d.visible = !!dusty;
      if (!dusty) return;
      const p = (u * 3 + k / 6) % 1;
      d.scale.setScalar(1 + p * 3.5);
      d.position.y = 0.8 + p * 3;
      (d.material as THREE.MeshStandardMaterial).opacity = 0.45 * (1 - p);
    });

    // houses: 1..4 on the forecourt; 5 = hotel
    const dt = (now - levelAt.current) / 700;
    const houses = lvl === 5 ? 0 : lvl;
    parts.houses.forEach((h, k) => {
      const want = k < houses;
      const was = k < (prevLevel.current === 5 ? 0 : prevLevel.current);
      if (want) {
        h.visible = true;
        const fresh = !was && dt < 1;
        const d = Math.min(1, dt);
        h.position.y = fresh ? (1 - d) * (1 - d) * 14 : 0;
        const sq = fresh && d > 0.85 ? 1 - Math.sin(((d - 0.85) / 0.15) * Math.PI) * 0.12 : 1;
        h.scale.set(1, sq, 1);
      } else if (was && dt < 1 && prevLevel.current !== 5) {
        // sold / replaced: shrinks into the ground
        h.visible = true;
        h.scale.setScalar(Math.max(0.01, 1 - dt));
        h.position.y = 0;
      } else if (prevLevel.current < 5 && lvl === 5 && dt < 1 && k < 4) {
        h.visible = true;
        h.scale.setScalar(Math.max(0.01, 1 - dt));
      } else h.visible = false;
    });
    if (parts.hotel) {
      const want = lvl === 5;
      const d = Math.min(1, (now - levelAt.current) / 1200);
      if (want) {
        parts.hotel.visible = true;
        const fresh = prevLevel.current !== 5 && d < 1;
        parts.hotel.scale.set(1, fresh ? Math.max(0.01, easeOutBack(win(d, 0.3, 1))) : 1, 1);
      } else if (prevLevel.current === 5 && d < 1) {
        parts.hotel.visible = true;
        parts.hotel.scale.set(1, Math.max(0.01, 1 - d), 1);
      } else parts.hotel.visible = false;
    }

    // owner flag, mortgage banner
    parts.flag.visible = !!owner;
    if (owner) {
      const c = view.colors.get(owner) ?? '#ffffff';
      if (parts.flagMat.userData.c !== c) {
        parts.flagMat.color.set(c);
        parts.flagMat.userData.c = c;
      }
      parts.flag.children[1]!.rotation.y = Math.sin(t * 2 + i) * 0.25;
    }
    parts.banner.visible = !!owner && !!g?.mortgaged[i];
  });

  return <primitive object={parts.root} />;
}
