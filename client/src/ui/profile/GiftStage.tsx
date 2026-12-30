// The welcome present in 3D: a real box with walls, an inside, a lid and a bow, and the die lying in it from the start.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DieCoat } from '../../scene/dice/coat';
import { faceNormal } from '../../scene/dice/steer';
import { GIFT } from './dice';

export type GiftStep = 'shut' | 'shake' | 'untie' | 'lid' | 'open';
/** seconds after the lid came loose: the great hit, and the last one, when the die lands */
const HIT = 1.34, LAND = 2.24;
const W = 1.5, H = 1.12, T = 0.05, L = 1.6, RIM = 0.26;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => (x = clamp(x)) * x * (3 - 2 * x);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

function stars() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!, fill = g.createLinearGradient(0, 0, 0, 512);
  fill.addColorStop(0, '#4348d6');
  fill.addColorStop(1, '#20268a');
  g.fillStyle = fill;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#ffdc82';
  for (const [x, y, r] of [[60, 90, 9], [130, 210, 5], [80, 330, 7], [165, 430, 9], [45, 455, 5], [175, 75, 5], [345, 95, 7], [440, 170, 10], [360, 260, 5], [465, 330, 6], [350, 400, 10], [445, 455, 6]] as const) {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** how the light lies on the walls inside: strong at the bottom, where it comes from, weaker towards the opening */
function lit() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const g = c.getContext('2d')!, fill = g.createLinearGradient(0, 128, 0, 0);
  fill.addColorStop(0, '#ffd890');
  fill.addColorStop(0.45, '#e8943c');
  fill.addColorStop(1, '#7a3d1c');
  g.fillStyle = fill;
  g.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** a flat band along a path, `wide` across it */
function band(points: THREE.Vector3[], wide: number) {
  const path = new THREE.CatmullRomCurve3(points).getPoints(40), at: number[] = [], index: number[] = [];
  path.forEach((p, i) => {
    at.push(p.x, p.y, p.z - wide / 2, p.x, p.y, p.z + wide / 2);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const P = (...xy: [number, number][]) => xy.map(([x, y]) => new THREE.Vector3(x, y, 0));

export default function GiftStage({ step, still, className }: { step: GiftStep; still: boolean; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tell = useRef<(s: GiftStep) => void>(() => undefined);

  useEffect(() => {
    const cv = canvas.current!;
    let gl: THREE.WebGLRenderer;
    try {
      gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    } catch {
      return;
    }
    gl.setPixelRatio(Math.min(2, devicePixelRatio));
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.shadowMap.enabled = true;
    const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(gl), env = pm.fromScene(new RoomEnvironment(), 0.03);
    pm.dispose();
    scene.environment = env.texture;
    scene.environmentIntensity = 0.7;
    const key = new THREE.DirectionalLight('#fff2dc', 2.7);
    // from far enough aside that no face of the turning die mirrors it into the eye
    key.position.set(-5, 5.2, 2.7);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 6;
    Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 4, bottom: -3 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.4 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const camera = new THREE.PerspectiveCamera(25.6, 1, 0.1, 40);
    scene.add(key, floor);

    // ---- the box: every wall hangs on its lower edge, so that it can fall open
    const paint = stars(), warm = lit();
    const outside = new THREE.MeshStandardMaterial({ map: paint, roughness: 0.55 }), edge = new THREE.MeshStandardMaterial({ color: '#4d52dd', roughness: 0.6 });
    const inside = new THREE.MeshStandardMaterial({ color: '#3a2413', roughness: 1, envMapIntensity: 0.3, emissive: '#ffffff', emissiveMap: warm, emissiveIntensity: 0 });
    const gold = new THREE.MeshStandardMaterial({ color: '#ffc02e', roughness: 0.34, metalness: 0.25, side: THREE.DoubleSide });
    const solid = <G extends THREE.BufferGeometry>(g: G, m: THREE.Material | THREE.Material[], up?: THREE.Object3D) => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
      up?.add(o);
      return o;
    };
    const parcel = new THREE.Group(), tilt = new THREE.Group();
    parcel.add(tilt);
    scene.add(parcel);
    const base = solid(new THREE.BoxGeometry(W, T, W), [edge, edge, inside, edge, edge, edge], tilt);
    base.position.y = T / 2;
    const walls: THREE.Group[] = [], strips: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const wall = new THREE.Group(), a = (i * Math.PI) / 2, wide = i % 2 ? W - 2 * T : W;
      wall.position.set((Math.sin(a) * W) / 2, 0.002, (Math.cos(a) * W) / 2);
      wall.rotation.set(0, a, 0, 'YXZ');
      solid(new THREE.BoxGeometry(wide, H, T).translate(0, H / 2, -T / 2), [edge, edge, edge, edge, outside, inside], wall);
      strips.push(solid(new THREE.BoxGeometry(0.2, H, 0.014).translate(0, H / 2, 0.007), gold, wall));
      walls.push(wall);
      tilt.add(wall);
    }
    // ---- the lid is hollow: one sees it from below when it flies
    const lid = new THREE.Group(), lidTop: THREE.Mesh[] = [], lidRim: THREE.Mesh[] = [];
    const lidPaint = new THREE.MeshStandardMaterial({ color: '#4046d6', roughness: 0.8, envMapIntensity: 0.6 });
    solid(new THREE.BoxGeometry(L, 0.08, L), [lidPaint, lidPaint, lidPaint, inside, lidPaint, lidPaint], lid).position.y = 0.04;
    for (let i = 0; i < 4; i++) {
      const side = new THREE.Group();
      side.rotation.y = (i * Math.PI) / 2;
      const wide = i % 2 ? L - 2 * T : L;
      solid(new THREE.BoxGeometry(wide, RIM, T).translate(0, 0.05 - RIM / 2, L / 2 - T / 2), [lidPaint, lidPaint, lidPaint, lidPaint, lidPaint, inside], side);
      const over = solid(new THREE.BoxGeometry(0.2, 0.016, L / 2 + 0.008).translate(0, 0, -(L / 2 + 0.008) / 2), gold, side);
      over.position.set(0, 0.086, L / 2 + 0.008);
      lidTop.push(over);
      const down = solid(new THREE.BoxGeometry(0.2, RIM + 0.03, 0.014).translate(0, (RIM + 0.03) / 2, 0), gold, side);
      down.position.set(0, 0.05 - RIM, L / 2 + 0.007);
      lidRim.push(down);
      lid.add(side);
    }
    tilt.add(lid);
    // ---- the bow
    const bow = new THREE.Group();
    const knot = solid(new THREE.SphereGeometry(0.12, 24, 16).scale(1, 0.72, 1.05), gold, bow);
    const loop = band(P([0, 0], [0.2, 0.13], [0.42, 0.34], [0.58, 0.32], [0.6, 0.17], [0.42, 0.03], [0.2, -0.01], [0, 0]), 0.19);
    const tail = band(P([0, 0], [0.18, 0.02], [0.4, -0.055], [0.62, -0.05], [0.74, -0.055]), 0.17);
    const loops = [0, 1].map((i) => {
      const o = solid(loop, gold, bow);
      o.rotation.set(0.12, i ? Math.PI - 0.3 : 0.3, 0);
      return o;
    });
    const tails = [0, 1].map((i) => {
      const o = solid(tail, gold, bow);
      o.rotation.y = i ? Math.PI + 0.62 : -0.62;
      return o;
    });
    bow.position.y = 0.15;
    lid.add(bow);

    // ---- the light: the inside glows, and above the opening hangs a haze without any edge, brightest where it comes out
    const glow = new THREE.PointLight('#ffc36a', 0, 7, 1.6);
    glow.position.set(0, 0.7, 0);
    tilt.add(glow);
    const shine = { value: 0 }, tall = { value: 0.2 }, flare = { value: 0.4 }, clock = { value: 0 };
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 4).translate(0, 1.6, 0),
      new THREE.ShaderMaterial({
        uniforms: { shine, tall, flare, clock, half_: { value: W / 2 - T } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 at; void main(){ at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float shine, tall, flare, half_, clock; varying vec2 at;
void main(){
  float h = max(at.y, 0.), wide = half_ * (.8 + flare * h), x = at.x / wide;
  // soft to the sides, softer the higher it gets
  float body = exp(-x * x * mix(2.6, 1.5, clamp(h, 0., 1.))) * exp(-h / (tall * 1.05));
  // rays that drift slowly through the haze
  float a = at.x / (1. + flare * h);
  float rays = .82 + .1 * sin(a * 9. + clock * .5) + .08 * sin(a * 17. - clock * .34);
  float core = exp(-(at.x * at.x * 1.7 + at.y * at.y * 7.));
  float light = (body * rays * .5 + core * .12) * shine * smoothstep(-.42, .06, at.y);
  gl_FragColor = vec4(mix(vec3(1., .6, .2), vec3(1., .9, .66), clamp(light * 1.5, 0., 1.)), light);
}`,
      }),
    );
    beam.renderOrder = 6;
    beam.position.y = H;
    tilt.add(beam);
    const dust = Array.from({ length: 46 }, (_, i) => ({ x: Math.sin(i * 12.9) * 0.6, z: Math.cos(i * 7.7) * 0.6, p: (i * 0.618) % 1, v: 0.5 + ((i * 0.37) % 1) * 0.6 }));
    const spots = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(dust.length * 3), 3));
    const sparks = new THREE.Points(spots, new THREE.PointsMaterial({ color: '#ffe9a6', size: 0.035, transparent: true, opacity: 0, depthWrite: false }));
    sparks.frustumCulled = false;
    tilt.add(sparks);

    // ---- the die and the ring it sends over what it lands on
    const die = new THREE.Group(), coat = new DieCoat(gl, 1, 0.15, { scene, camera });
    die.add(coat.group);
    coat.set(GIFT, true);
    scene.add(die);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 96), new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
    const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), rest = new THREE.Quaternion().setFromUnitVectors(faceNormal(5), Y), flip = new THREE.Quaternion();

    let marks: Partial<Record<GiftStep, number>> = {}, now = 0;
    tell.current = (s) => {
      if (s === 'shut') marks = {};
      else marks[s] ??= performance.now() / 1000;
      // without movement it simply lies there, opened
      if (still && s === 'open') marks.lid = -99;
    };
    /** tips over one lower edge: [from, top, down, side, degrees] */
    const TIPS = [[0, 0.19, 0.38, 1, 8], [0.42, 0.64, 0.82, -1, 9.5], [0.86, 1.14, 1.38, 1, 13], [1.38, 1.44, 1.5, -1, 2]] as const;
    const since = (s: GiftStep) => (marks[s] === undefined ? -1 : now - marks[s]!);
    let coated: number | undefined, yaw = 0.62, pull = 0, held: number | null = null;

    const pose = () => {
      const sh = since('shake'), un = since('untie'), t = since('lid');
      // -- tipping
      tilt.position.set(0, 0, 0);
      tilt.rotation.z = 0;
      for (const [a, top, b, side, deg] of TIPS) {
        if (sh <= a || sh >= b) continue;
        const u = sh < top ? 1 - (1 - (sh - a) / (top - a)) ** 2 : 1 - ((sh - top) / (b - top)) ** 2, r = (side * deg * u * Math.PI) / 180, px = (-side * W) / 2;
        tilt.rotation.z = r;
        tilt.position.set(px - px * Math.cos(r), -px * Math.sin(r), 0);
      }
      // -- the bow comes undone, then the bands run down the sides
      const loose = un < 0 ? 0 : un, k = 1 - 0.95 * smooth((loose - 0.08) / 0.42);
      loops.forEach((o) => {
        o.scale.setScalar(k * (1 + 0.08 * Math.sin(clamp(loose / 0.14) * Math.PI)));
        o.visible = loose < 0.5;
      });
      knot.scale.setScalar(Math.max(0.01, 1 - smooth((loose - 0.4) / 0.12)));
      knot.visible = loose < 0.52;
      tails.forEach((o, i) => {
        const out = smooth(loose / 0.48), fall = clamp((loose - 0.46) / 0.42), dir = i ? -1 : 1;
        o.scale.set(1 + 0.35 * out, 1, 1);
        o.position.set(dir * (0.1 * out + 1.15 * fall), 0.1 * Math.sin(fall * Math.PI) - 1.5 * fall * fall, dir * 0.25 * fall);
        o.rotation.z = -1.1 * fall;
        o.visible = loose < 0.88;
      });
      const run = (a: number, b: number) => Math.max(0.001, 1 - clamp((loose - a) / (b - a)));
      for (let i = 0; i < 4; i++) {
        lidTop[i]!.scale.z = run(0.46, 0.62);
        lidTop[i]!.visible = loose < 0.62;
        lidRim[i]!.scale.y = run(0.6, 0.7);
        lidRim[i]!.visible = loose < 0.7;
        strips[i]!.scale.y = run(0.67, 0.88);
        strips[i]!.visible = loose < 0.88;
      }
      // -- light and drum roll: the lid dances on it
      const roll = clamp(t / HIT), u = clamp((t - HIT) / (LAND - HIT)), out = t > HIT;
      const flash = out ? Math.exp(-(t - HIT) * 3) : 0, stay = 0.5;
      const light = t < 0 ? 0 : out ? stay + (1.25 - stay) * flash : 0.25 * smooth(t / 0.15) + 0.75 * roll ** 1.5;
      shine.value = light;
      clock.value = now;
      // under the lid it can only get out at the sides
      const free = smooth((t - HIT) / 0.12);
      tall.value = out ? mix(0.2, 0.75, free) : 0.05 + 0.13 * roll;
      flare.value = mix(0.5, 0.36, free);
      glow.intensity = 2.6 * light;
      inside.emissiveIntensity = 1.15 * light;
      (sparks.material as THREE.PointsMaterial).opacity = Math.min(1, light);
      const p = spots.attributes.position!;
      dust.forEach((d, i) => {
        const h = (d.p + now * d.v * 0.6) % 1;
        p.setXYZ(i, d.x * (1 + (out ? 0.4 : 1.6) * h), H * 0.7 + (out ? 1.7 : 0.6) * h, d.z * (1 + (out ? 0.4 : 1.6) * h));
      });
      p.needsUpdate = true;
      const hum = out || t < 0 ? 0 : 0.4 + roll;
      if (hum) tilt.position.set(Math.sin(now * 88) * 0.007 * hum, 0, Math.sin(now * 71) * 0.005 * hum);
      const gap = t < 0 ? 0 : 0.1 * smooth(t / 0.13) + 0.3 * smooth(roll);
      const seat = H + 0.004;
      lid.position.set(0, seat + gap + Math.sin(now * 63) * 0.012 * hum, 0);
      lid.rotation.set(Math.sin(now * 57) * 0.022 * hum, 0, Math.sin(now * 49) * 0.03 * hum);
      const from = seat + 0.4, arc = 4 * u * (1 - u);
      const back = out ? smooth(u) : 0, front = out ? 0.95 * u : 0;
      if (out) {
        // it turns over in the air and comes to lie against the right side
        lid.position.set(1.18 * (1 - (1 - u) ** 2.2), mix(from, 0.8, u) + 1.75 * arc, -0.12 * u - 0.5 * arc);
        lid.rotation.set(0, 0, -(Math.PI * 2 + 1.05) * (1 - (1 - u) ** 1.5));
        const settle = t - LAND;
        if (settle > 0) lid.rotation.z += 0.05 * Math.exp(-settle * 9) * Math.sin(settle * 34);
      }
      parcel.position.z = -0.75 * back;
      // -- the die
      const lie = T + 0.5 * 0.96;
      const after = t - LAND, press = after > 0 ? Math.exp(-after * 11) * Math.cos(after * 30) : 0;
      const size = mix(0.96, 1, u);
      // it is already drawn inside the shut box, so that nothing has to be made ready when the lid comes off
      die.visible = sh < 0 || out || gap > 0;
      die.scale.set(size * (1 + 0.1 * press), size * (1 - 0.15 * press), size * (1 + 0.1 * press));
      const ground = mix(lie, 0.5, u) - 0.5 * size;
      die.position.set(0, ground + 0.5 * die.scale.y + (out ? 1.35 * arc : 0), parcel.position.z * (1 - u) + front * u * 0.65);
      die.quaternion.setFromAxisAngle(Y, yaw + 0.17 * (1 - smooth((u - 0.6) / 0.4))).multiply(rest);
      if (out && u < 1) die.quaternion.premultiply(flip.setFromAxisAngle(X, Math.PI * 2 * smooth(u)));
      // turning, a glass face would throw the lamps of the room straight into the eye
      const calm = out ? smooth((u - 0.75) / 0.25) : 0;
      coat.group.children.forEach((c) => {
        const m = (c as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>).material;
        m.envMapIntensity = mix(0.06, 0.62, calm);
        m.specularIntensity = mix(0.25, 1, calm);
        m.clearcoat = mix(0.001, coated ??= m.clearcoat, calm);
      });
      const o = after > 0 ? Math.min(1, after / 0.55) : 1;
      ring.position.set(die.position.x, 0.012, die.position.z);
      ring.scale.setScalar(0.6 + 0.75 * (1 - (1 - o) ** 3));
      ring.material.opacity = 0.55 * (1 - o) ** 1.5;
      // -- and the look at it
      const eye = smooth((t - HIT) / 1.1), aim = mix(0.98, 0.72, eye), kick = after > 0 ? 0.04 * Math.exp(-after * 9) * Math.sin(after * 55) : 0;
      camera.position.set(0, aim + 3.35, 7.25);
      camera.lookAt(0, aim + kick, 0);
    };

    const down = (e: PointerEvent) => {
      if (since('lid') < LAND) return;
      cv.setPointerCapture(e.pointerId);
      held = e.clientX;
    };
    const move = (e: PointerEvent) => {
      if (held === null) return;
      yaw += pull = (e.clientX - held) * 0.012;
      held = e.clientX;
    };
    const release = () => (held = null);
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
    let frame = 0, last = performance.now();
    const draw = (ms: number) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000));
      last = ms;
      now = performance.now() / 1000;
      if (held === null) yaw += (pull *= Math.exp(-dt * 4)) + (still || since('lid') < LAND ? 0 : dt * 0.22);
      pose();
      coat.tick(dt);
      gl.render(scene, camera);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      fit.disconnect();
      cv.removeEventListener('pointerdown', down);
      cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', release);
      cv.removeEventListener('pointercancel', release);
      scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      paint.dispose();
      warm.dispose();
      coat.dispose();
      env.dispose();
      gl.dispose();
    };
  }, [still]);
  useEffect(() => tell.current(step), [step, still]);

  return <canvas ref={canvas} aria-hidden className={className} />;
}
