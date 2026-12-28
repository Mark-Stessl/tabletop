// The die on the profile page and out of the present: turns slowly, can be spun with the mouse and thrown with a click.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DieCoat } from '../../scene/dice/coat';
import { faceNormal } from '../../scene/dice/steer';
import { diceFile } from './dice';

const SPOT = 0.25;
const PIPS: [number, number][][] = [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
/** an ivory die: stands for each game's own */
function plainDie() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 5, 0.15), new THREE.MeshPhysicalMaterial({ color: '#f7f2e8', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }));
  const pip = new THREE.MeshStandardMaterial({ color: '#141110', roughness: 0.6 });
  const dot = new THREE.CircleGeometry(0.085, 28);
  body.castShadow = true;
  g.add(body);
  PIPS.forEach((spots, i) => {
    const n = faceNormal(i + 1);
    const u = Math.abs(n.y) > 0.5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const w = new THREE.Vector3().crossVectors(n, u);
    for (const [a, b] of spots) {
      const m = new THREE.Mesh(dot, pip);
      m.position.copy(n).multiplyScalar(0.502).addScaledVector(u, a * SPOT).addScaledVector(w, b * SPOT);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      g.add(m);
    }
  });
  return g;
}

/** a bought die does one flip: seconds until it lands */
const LAND = 0.6;
const smooth = (x: number) => (x = Math.max(0, Math.min(1, x))) * x * (3 - 2 * x);

export default function DiceStage({ skin, roll = 0, className }: { skin: number; /** moves whenever this changes */ roll?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = useRef<(id: number) => void>(() => undefined);
  const toss = useRef<() => void>(() => undefined);
  const perform = useRef<() => void>(() => undefined);
  /** what it starts with: its picture stands in until the die is drawn */
  const [start] = useState(skin);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const cv = canvas.current!;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let gl: THREE.WebGLRenderer;
    try {
      gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    } catch {
      return; // no 3D here: the picture behind it stays
    }
    gl.setPixelRatio(Math.min(2, devicePixelRatio));
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.shadowMap.enabled = true;
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.03);
    pm.dispose();
    scene.environment = env.texture;
    scene.environmentIntensity = 0.62;
    const key = new THREE.DirectionalLight('#fff2dc', 2.6);
    key.position.set(-3, 6, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 7;
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShadowMaterial({ opacity: 0.42 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
    camera.position.set(0, 2.9, 4.5);
    camera.lookAt(0, 0.52, 0);
    const die = new THREE.Group();
    const own = plainDie();
    const coat = new DieCoat(gl, 1, 0.15, { scene, camera });
    die.add(own, coat.group);
    scene.add(key, floor, die);
    coat.set(start, true);
    show.current = (id) => coat.set(id);

    const born = performance.now();
    let yaw = 0.62, pull = 0, thrown = -9, last = born, frame = 0, first = true;
    const up = (n: number) => new THREE.Quaternion().setFromUnitVectors(faceNormal(n), new THREE.Vector3(0, 1, 0));
    let rest = up(5);
    const axis = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    let hold: { x: number; far: number } | null = null;
    const down = (e: PointerEvent) => {
      cv.setPointerCapture(e.pointerId);
      hold = { x: e.clientX, far: 0 };
    };
    const move = (e: PointerEvent) => {
      if (!hold) return;
      const d = e.clientX - hold.x;
      hold.x = e.clientX;
      hold.far += Math.abs(d);
      yaw += pull = d * 0.012;
    };
    toss.current = () => {
      thrown = performance.now() / 1000;
      rest = up(1 + Math.floor(Math.random() * 6));
      axis.set(Math.random() * 2 - 1, (Math.random() - 0.5) * 0.8, Math.random() * 2 - 1).normalize();
    };
    // the ring it sends over the table when it lands
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 96), new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);
    let act = false, since = 0;
    const extra = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
    perform.current = () => {
      if (calm) return;
      thrown = -9;
      act = true;
      since = performance.now() / 1000;
    };
    /** where it is `s` seconds into the flip: turns it by `extra` and lifts it */
    const pose = (s: number) => {
      const v = Math.min(1, s / LAND), after = s - LAND;
      extra.setFromAxisAngle(X, v < 1 ? -Math.PI * 2 * smooth(v * 0.94 + 0.03) : 0);
      const press = after > 0 ? Math.exp(-after * 11) * Math.cos(after * 30) : 0;
      die.scale.set(1 + 0.1 * press, 1 - 0.15 * press, 1 + 0.1 * press);
      die.position.y = 0.5 * die.scale.y + 2.1 * v * (1 - v);
      const o = after > 0 ? Math.min(1, after / 0.55) : 1;
      ring.scale.setScalar(0.6 + 0.75 * (1 - (1 - o) ** 3));
      ring.material.opacity = 0.55 * (1 - o) ** 1.5;
      if (after > 0.8) act = false;
    };
    const release = (e: PointerEvent) => {
      if (hold && hold.far < 5 && e.type === 'pointerup') toss.current();
      hold = null;
    };
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', release);
    cv.addEventListener('pointercancel', release);
    const fit = new ResizeObserver(() => {
      gl.setSize(cv.clientWidth, cv.clientHeight, false);
      camera.aspect = cv.clientWidth / Math.max(1, cv.clientHeight);
      camera.updateProjectionMatrix();
    });
    fit.observe(cv);
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (first && coat.waiting && now - born < 4000) return;
      if (!hold) yaw += (pull *= Math.exp(-dt * 4)) + (calm ? 0 : dt * 0.22);
      const u = calm ? 1 : Math.min(1, (performance.now() / 1000 - thrown) / 1.1);
      const f = 1 - (1 - u) ** 2.4;
      die.position.y = 0.5 + (u < 1 ? Math.abs(Math.cos(u * Math.PI * 2.5)) * 0.62 * (1 - u) ** 1.5 + 0.18 * (1 - u) : 0);
      die.quaternion.setFromAxisAngle(Y, yaw).multiply(q.setFromAxisAngle(axis, (1 - f) * 12)).multiply(turn.copy(rest));
      if (act) {
        pose(performance.now() / 1000 - since);
        die.quaternion.setFromAxisAngle(Y, yaw).multiply(turn.copy(rest)).premultiply(extra);
      }
      coat.tick(dt);
      own.visible = coat.cover < 1;
      gl.render(scene, camera);
      if (first) {
        first = false;
        setDrawn(true);
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      fit.disconnect();
      cv.removeEventListener('pointerdown', down);
      cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', release);
      cv.removeEventListener('pointercancel', release);
      coat.dispose();
      env.dispose();
      gl.dispose();
    };
  }, [start]);
  useEffect(() => show.current(skin), [skin]);
  useEffect(() => {
    if (roll) perform.current();
  }, [roll]);

  return (
    <span className={`relative block ${className ?? ''}`} aria-hidden>
      {!drawn && <img src={diceFile(start, 'bild')} alt="" className="absolute inset-0 size-full" />}
      <canvas ref={canvas} className="relative block size-full cursor-grab touch-none active:cursor-grabbing" />
    </span>
  );
}
