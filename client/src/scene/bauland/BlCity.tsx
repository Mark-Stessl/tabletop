// The city around the board (models/city.glb): districts, rail loop, ring road, corners and plaza
// furniture, dressed with Poly Haven materials. Living parts: the Ferris wheel turns with hanging
// gondolas, the carousel spins, the sea ripples and boats bob, cars drive the ring road both ways,
// a train circles the rail loop, and the stadium screen flickers through its scoreboard.

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { animateWater, cityUrl, dress, useModel } from './assets';
import { loopLength, loopPoint, RAIL, RAIL_R, ROAD_MID, ROAD_R } from './layout';

const FERRIS_R = 22;
const RAIL_TOP = 0.55;

function screenTexture(): { tex: THREE.CanvasTexture; draw: (t: number) => void } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let last = -1;
  const draw = (t: number) => {
    const sec = Math.floor(t / 4);
    if (sec === last) return;
    last = sec;
    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, 0, 512, 192);
    ctx.textAlign = 'center';
    const mode = sec % 3;
    if (mode === 0) {
      ctx.fillStyle = '#ffd54a';
      ctx.font = '800 64px "Inter", sans-serif';
      ctx.fillText(`BAU ${(sec * 7) % 5} : ${(sec * 3) % 4} LAND`, 256, 112);
    } else if (mode === 1) {
      ctx.fillStyle = '#5ee1ff';
      ctx.font = '800 72px "Inter", sans-serif';
      ctx.fillText('ARENA', 256, 116);
    } else {
      ctx.fillStyle = '#ff6b6b';
      ctx.font = '800 54px "Inter", sans-serif';
      ctx.fillText(`${(sec % 60) + 30}'  TOR!`, 256, 112);
    }
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

export function BlCity() {
  const { scene } = useModel(cityUrl);
  const parts = useMemo(() => {
    dress(scene);
    const get = (n: string) => scene.getObjectByName(n) ?? null;
    const gondolas: THREE.Object3D[] = [];
    for (let k = 0; ; k++) {
      const g = get(`anim_gondola_${k}`);
      if (!g) break;
      gondolas.push(g);
    }
    const boats = [0, 1, 2, 3, 4].map((k) => get(`boat_${k}`)).filter((b): b is THREE.Object3D => !!b);
    const cars = [0, 1, 2, 3, 4, 5, 6].map((k) => get(`car_v${k}`)).filter((b): b is THREE.Object3D => !!b);
    const train = [0, 1, 2, 3].map((k) => get(`train_${k}`)).filter((b): b is THREE.Object3D => !!b);
    const wheel = get('anim_ferris');
    const screen = get('stadium_screen') as THREE.Mesh | null;
    return {
      wheel,
      hub: wheel?.position.clone() ?? new THREE.Vector3(),
      gondolas,
      carousel: get('anim_carousel'),
      boats: boats.map((b) => ({ o: b, base: b.position.clone(), seed: Math.random() * 10 })),
      cars,
      train,
      screen,
    };
  }, [scene]);

  const screen = useMemo(() => screenTexture(), []);
  useEffect(() => {
    const m = parts.screen;
    if (!m || !m.isMesh) return;
    // the exported UVs are in metres: stretch the picture once across the screen's face instead
    const g = m.geometry.clone();
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    const p = g.getAttribute('position')!;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      uv[i * 2] = (p.getX(i) - bb.min.x) / Math.max(1e-3, bb.max.x - bb.min.x);
      uv[i * 2 + 1] = (p.getY(i) - bb.min.y) / Math.max(1e-3, bb.max.y - bb.min.y);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    m.geometry = g;
    m.material = new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false });
    return () => screen.tex.dispose();
  }, [parts.screen, screen]);

  const roadLen = loopLength(ROAD_MID, ROAD_R);
  const railLen = loopLength(RAIL, RAIL_R);
  const tmp = useRef(new THREE.Vector3());

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    animateWater(t);
    // Ferris wheel (in the xy plane, turns about z); gondolas hang level
    if (parts.wheel) {
      const a = t * 0.06;
      parts.wheel.rotation.z = a;
      const n = parts.gondolas.length;
      parts.gondolas.forEach((g, k) => {
        const b = a + (k / n) * Math.PI * 2;
        g.position.set(parts.hub.x + Math.cos(b) * FERRIS_R, parts.hub.y + Math.sin(b) * FERRIS_R, parts.hub.z);
        g.rotation.z = Math.sin(t * 0.9 + k) * 0.04;
      });
    }
    if (parts.carousel) parts.carousel.rotation.y = t * 0.45;
    for (const b of parts.boats) {
      b.o.position.y = b.base.y + Math.sin(t * 0.9 + b.seed) * 0.25;
      b.o.rotation.z = Math.sin(t * 0.7 + b.seed) * 0.04;
      b.o.rotation.x = Math.sin(t * 0.6 + b.seed * 2) * 0.03;
    }
    // cars: alternate lanes and directions, spaced along the loop
    parts.cars.forEach((c, k) => {
      const inner = k % 2 === 0;
      const half = inner ? ROAD_MID - 2 : ROAD_MID + 2;
      const speed = (inner ? 9 : -8) / roadLen;
      const u = k / parts.cars.length + t * speed;
      const { p, yaw } = loopPoint(half, ROAD_R, u, tmp.current);
      c.position.set(p.x, 0.05, p.z);
      c.rotation.y = yaw + (inner ? 0 : Math.PI);
    });
    // the train: locomotive first, coaches 13 m behind each other
    const tu = t * (11 / railLen);
    parts.train.forEach((c, k) => {
      const { p, yaw } = loopPoint(RAIL, RAIL_R, tu - (k * 13) / railLen, tmp.current);
      c.position.set(p.x, RAIL_TOP, p.z);
      c.rotation.y = yaw;
    });
    screen.draw(t);
  });

  return <primitive object={scene} />;
}
