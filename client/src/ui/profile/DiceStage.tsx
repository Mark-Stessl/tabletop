// The die on the profile page and out of the present: turns slowly, can be spun with the mouse and thrown with a click.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DieCoat, roomOf } from '../../scene/dice/coat';
import { faceNormal } from '../../scene/dice/steer';
import { DICE, diceFile } from './dice';
import type { Tray } from './DiceTray';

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

/** the plain die shows above the edge of the skin that is drawn over it */
function skirted(own: THREE.Object3D, coat: DieCoat) {
  own.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (m) m.clippingPlanes = [coat.skirt];
  });
}

/** a bought die does one flip: seconds until it lands */
const LAND = 0.6;
/** a click throws it: seconds, how far it turns, and its three hops */
const THROW = 1.1, SPIN = 11;
const hop = (u: number) => {
  const [a, b, h] = u < 0.54 ? [0, 0.54, 0.72] : u < 0.83 ? [0.54, 0.83, 0.2] : [0.83, 1, 0.05];
  const v = (u - a!) / (b! - a!);
  return 4 * h! * v * (1 - v);
};
const smooth = (x: number) => (x = Math.max(0, Math.min(1, x))) * x * (3 - 2 * x);

interface Table {
  canvas: HTMLCanvasElement;
  /** `now`: without fading over */
  skin(id: number, now?: boolean): void;
  flip(): void;
  /** a picture of how it lies right now */
  still(): HTMLCanvasElement;
  /** Draws from here on; `on`: goes on from where it stopped. True: the wanted die is in the picture already; otherwise `seen` tells once it is. */
  start(seen: () => void, on?: boolean): boolean;
  stop(): void;
  /** the tray to throw it in, on the same canvas (stop the table first) */
  tray(): Promise<Tray>;
}
/** a pause between two steps, so that no step holds up a frame of the page for long */
const breath = () => new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 300 }) : setTimeout(r, 30)));
let table: Promise<Table | null> | undefined, ready: Table | null = null;
/** There is one table for the whole visit. Building one takes a quarter of a second, which was felt at every change to the dice. */
export const prepareTable = (skin: number) => (table ??= build(skin).then((t) => (ready = t), () => null));

async function build(start: number): Promise<Table | null> {
  const cv = document.createElement('canvas');
  cv.className = 'relative block size-full cursor-grab touch-none active:cursor-grabbing';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); // no 3D here: the picture stays
  gl.setPixelRatio(Math.min(2, devicePixelRatio));
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  await breath();
  scene.environment = roomOf(gl);
  await breath();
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
  const coat = new DieCoat(gl, 1, 0.15, { scene, camera }, true);
  die.add(own, coat.group);
  skirted(own, coat);
  scene.add(key, floor, die);
  coat.set(start, true);
  let born = performance.now(), seen: (() => void) | null = null;
  let yaw = 0.62, pull = 0, thrown = -9, last = born, frame = 0, on = false;
  const up = (n: number) => new THREE.Quaternion().setFromUnitVectors(faceNormal(n), new THREE.Vector3(0, 1, 0));
  let rest = up(5);
  const axis = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  let hold: { x: number; far: number } | null = null;
  const down = (e: PointerEvent) => {
    if (!on) return;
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
  // a throw starts from exactly how it lies or flies now; anything else looks like a skipped frame
  const from = new THREE.Quaternion(), way = new THREE.Quaternion();
  let lift = 0;
  const toss = () => {
    from.copy(die.quaternion);
    lift = die.position.y - 0.5;
    act = false;
    die.scale.setScalar(1);
    ring.material.opacity = 0;
    thrown = last / 1000;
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
  const flip = () => {
    if (calm) return;
    thrown = -9;
    act = true;
    since = last / 1000;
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
    if (hold && hold.far < 5 && e.type === 'pointerup') toss();
    hold = null;
  };
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  let wide = 0, high = 0;
  const fit = () => {
    // setting the size empties the picture: only when it is another one
    if (!cv.clientWidth || (cv.clientWidth === wide && cv.clientHeight === high)) return;
    gl.setSize((wide = cv.clientWidth), (high = cv.clientHeight), false);
    camera.aspect = wide / Math.max(1, high);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(fit).observe(cv);
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    paint(now);
  };
  const paint = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (seen && coat.waiting && now - born < 4000) return;
    if (!hold) yaw += (pull *= Math.exp(-dt * 4)) + (calm ? 0 : dt * 0.22);
    const u = calm ? 1 : Math.min(1, (now / 1000 - thrown) / THROW);
    const f = 1 - (1 - u) ** 2.4;
    die.position.y = 0.5 + (u < 1 ? hop(u) + lift * (1 - smooth(u * 4)) : 0);
    die.quaternion.setFromAxisAngle(Y, yaw).multiply(turn.copy(rest));
    // both ends of the way turn along, and it passes from one into the other
    if (u < 1) {
      die.quaternion.premultiply(q.setFromAxisAngle(axis, (f - 1) * SPIN));
      way.setFromAxisAngle(axis, f * SPIN).multiply(from);
      die.quaternion.slerpQuaternions(way, turn.copy(die.quaternion), smooth(f));
    }
    if (act) {
      pose(now / 1000 - since);
      die.quaternion.setFromAxisAngle(Y, yaw).multiply(turn.copy(rest)).premultiply(extra);
    }
    coat.tick(dt);
    own.visible = coat.cover < 1;
    gl.render(scene, camera);
    seen?.();
    seen = null;
  };
  // everything it needs is made ready now, piece by piece, and drawn once out of sight
  await gl.compileAsync(scene, camera);
  await breath();
  gl.setSize(64, 64, false);
  for (let i = 0; coat.waiting && i < 80; i++) await new Promise((r) => setTimeout(r, 50));
  await breath();
  coat.tick(0.05);
  gl.render(scene, camera);
  // the other dice, one after the other: later a change only has to fade
  void (async () => {
    for (let id = 1; id < DICE.length; id++) {
      await breath();
      await coat.prepare(id).catch(() => undefined);
    }
  })();
  let tray: Promise<Tray> | undefined;
  return {
    canvas: cv,
    tray: () => {
      tray ??= import('./DiceTray').then((m) => m.buildTray(gl, cv, fit, plainDie));
      tray.catch(() => (tray = undefined));
      return tray;
    },
    skin: (id, now) => coat.set(id, now),
    flip,
    still() {
      gl.render(scene, camera);
      const c = document.createElement('canvas');
      c.width = cv.width;
      c.height = cv.height;
      c.getContext('2d')!.drawImage(cv, 0, 0);
      c.className = 'absolute inset-0 size-full';
      return c;
    },
    start(tell, again) {
      cancelAnimationFrame(frame);
      on = true;
      born = performance.now();
      if (again) {
        // a throw in the air flies on
        const gap = (born - last) / 1000;
        thrown += gap;
        since += gap;
      } else {
        thrown = -9;
        act = false;
        die.scale.setScalar(1);
        ring.material.opacity = 0;
      }
      last = born;
      fit();
      frame = requestAnimationFrame(draw);
      const there = !coat.waiting;
      if (there) paint(born);
      else {
        // its picture is shown until then: the die takes over in the same pose
        seen = tell;
        if (!again) {
          yaw = 0.62;
          pull = 0;
          rest = up(5);
        }
      }
      return there;
    },
    stop() {
      on = false;
      cancelAnimationFrame(frame);
      hold = null;
      seen = null;
    },
  };
}

export default function DiceStage({ skin, roll = 0, away = false, className }: { skin: number; /** moves whenever this changes */ roll?: number; /** the die is in the tray: only its picture stays */ away?: boolean; className?: string }) {
  const place = useRef<HTMLSpanElement>(null);
  const wanted = useRef(skin);
  wanted.current = skin;
  const leaving = useRef(away);
  leaving.current = away;
  const thrown = useRef(roll);
  /** what it starts with: its picture stands in until the die is drawn */
  const [start] = useState(skin);
  const [drawn, setDrawn] = useState(false);
  /** how it lay when it left for the tray: stays in its place until it is back */
  const still = useRef<HTMLCanvasElement | null>(null);

  useLayoutEffect(() => {
    if (away) return setDrawn(!!still.current);
    const host = place.current!;
    let mine: Table | null = null, gone = false;
    const back = () => {
      still.current?.remove();
      still.current = null;
      setDrawn(true);
    };
    const put = (t: Table | null) => {
      if (!t || gone) return;
      mine = t;
      host.append(t.canvas);
      t.canvas.style.transition = 'none';
      t.canvas.style.opacity = '0';
      t.skin(wanted.current, true);
      const there = t.start(() => {
        t.canvas.style.transition = 'opacity 0.22s ease-out';
        t.canvas.style.opacity = '1';
        // the picture stays below until the die has faded in over it
        setTimeout(() => !gone && back(), 240);
      }, !!still.current);
      if (!there) return;
      t.canvas.style.opacity = '1';
      back();
    };
    if (ready) put(ready);
    else void prepareTable(skin).then(put);
    return () => {
      gone = true;
      // the next one may have taken it over already
      if (mine?.canvas.parentNode !== host) return;
      mine.stop();
      if (leaving.current) {
        still.current?.remove();
        host.append((still.current = mine.still()));
      }
      mine.canvas.remove();
    };
  }, [away]); // eslint-disable-line react-hooks/exhaustive-deps
  // the tray is laid out in a quiet moment, so that its window opens at once
  useEffect(() => {
    const t = setTimeout(() => void prepareTable(skin).then((x) => x?.tray()).catch(() => undefined), 700);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => ready?.skin(skin), [skin]);
  useEffect(() => {
    if (roll !== thrown.current) ready?.flip();
    thrown.current = roll;
  }, [roll]);

  return (
    <span ref={place} className={`relative block ${className ?? ''}`} aria-hidden>
      {!drawn && <img src={diceFile(away ? skin : start, 'bild')} alt="" className="absolute inset-0 size-full" />}
    </span>
  );
}
