import { comet, TAKEOFF, AIR_TIME, drift, height, depthAt, sizeAt } from './comet';
import { podium } from './podium';
import * as T from 'three';
import { buildModel, PI } from './model';
export const CORN_SEATED = 0.53;
export type Move = { slot: number; launch: boolean; at: number; color: string; name: string; gag: number; /** she lays a golden egg */ gold?: boolean };
export type Board = {
  pegs: (string | null)[];
  move: Move | null;
  enabled: boolean;
  spin: number;
  eggs?: number;
  /** which of the eggs in the bowl are golden */
  gold?: number[];
  /** moves the picture: share of the window to the right / up, and how far back the camera stands */
  view?: [number, number, number];
  onNudge?: () => void;
  awards?: { names: string[]; at: number };
  pick: (slot: number) => void;
  side: (n: number) => void;
};
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
/** the flight from the lobby to the table, ms */
const RIDE = 2600;
const diff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export function stage(host: HTMLDivElement, read: () => Board) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.05, 60);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(1.7, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.setClearColor('#100e22');
  host.appendChild(renderer.domElement);
  const sun = new T.DirectionalLight('#ffd3ab', 1.83);
  sun.position.set(-4, 7, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, bottom: -6, top: 6, near: 0.1, far: 24 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.018;
  const rim = new T.DirectionalLight('#93baff', 3.5);
  rim.position.set(4, 5, -4);
  scene.add(sun, rim, new T.HemisphereLight('#a8bbfb', '#bd715b', 0.97));
  scene.fog = new T.FogExp2('#131335', 0.018);
  const sky = comet(scene);
  const m = buildModel(scene),
    canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const size = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    camera.aspect = w / h;
    const distance = 11.2;
    camera.position.set(0, 5.55, distance);
    camera.lookAt(0, camera.aspect > 1 ? 1.55 : 2.52, 0);
    camera.fov = (2 * Math.atan(Math.max(0.417, 0.547 / camera.aspect)) * 180) / PI;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  const observer = new ResizeObserver(size);
  observer.observe(host);
  size();
  let show: ReturnType<typeof podium> | undefined;
  let lastNudge = -1;
  let rotation = 0.315,
    goal = rotation,
    lastSpin = read().spin,
    pressed = false,
    startX = 0,
    startY = 0,
    base = 0,
    hover = -1,
    moved = false,
    side = 0;
  const ray = new T.Raycaster(),
    mouse = new T.Vector2();
  function aim(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(mouse, camera);
    const hits = ray.intersectObjects(m.handles, false);
    for (const h of hits) {
      const i = h.object.userData.id as number;
      const a = rotation + (Math.floor(i / 6) * PI) / 2;
      if (Math.cos(a) > 0.34) return i;
    }
    return -1;
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || read().move) return;
    canvas.setPointerCapture(e.pointerId);
    pressed = true;
    startX = e.clientX;
    startY = e.clientY;
    base = rotation;
    moved = false;
  };
  canvas.onpointermove = (e) => {
    if (!e.isPrimary) return;
    if (pressed && Math.hypot(e.clientX - startX, e.clientY - startY) > 6) moved = true;
    if (pressed && moved) {
      rotation = goal = base + ((e.clientX - startX) * 5) / canvas.clientWidth;
      hover = -1;
    } else hover = aim(e);
    canvas.style.cursor = pressed
      ? 'grabbing'
      : hover >= 0 && read().enabled && !read().pegs[hover]
        ? 'pointer'
        : 'grab';
  };
  canvas.onpointerleave = () => {
    hover = -1;
  };
  canvas.onpointercancel = () => {
    pressed = false;
  };
  canvas.onpointerup = (e) => {
    if (!pressed || !e.isPrimary) return;
    pressed = false;
    const i = aim(e),
      b = read();
    if (!moved && i >= 0 && b.enabled && !b.pegs[i]) b.pick(i);
    if (e.pointerType === 'touch') hover = -1;
  };
  let last = performance.now(),
    seen: Move | null = null;
  let gaze = 0,
    turn = 0,
    lean = 0,
    tilt = 0;
  const sin = Math.sin;
  const at = [0, 0, 1];
  let goalView = [0, 0, 1],
    ride = { from: [...at], t0: -1e9, way: 0 },
    first = true,
    swing = 0,
    orbit = 0;
  const spot = new T.Vector3();
  let beside = -9;
  function shift() {
    const v = read().view ?? [0, 0, 1], w = host.clientWidth, h = host.clientHeight;
    // from the lobby to the table and back: one long glide, so that the picture never jumps
    if (v.some((n, i) => n !== goalView[i])) {
      ride = { from: [...at], t0: first ? -1e9 : performance.now(), way: v[2]! > goalView[2]! ? 1 : 0 };
      goalView = [...v];
      first = false;
    }
    const p = Math.min(1, (performance.now() - ride.t0) / (reduced.matches ? 300 : RIDE)), e = p * p * p * (p * (6 * p - 15) + 10);
    v.forEach((n, i) => (at[i] = ride.from[i]! + (n - ride.from[i]!) * e));
    // into the game she is flown around: down to her face from the left, and back up over the crate
    swing = ride.way && !reduced.matches ? Math.sin(PI * p) ** 2 * (1 - 0.25 * p) : 0;
    orbit = swing * (1 - 0.35 * p);
    camera.zoom = at[2]!;
    camera.setViewOffset(w, h, -at[0]! * w, at[1]! * h, w, h);
  }
  // the golden egg, once in a long while: another coat for the same egg, and a few sparks around it
  const coat = new T.MeshStandardMaterial({ color: '#ffc22e', metalness: 0.15, roughness: 0.2, emissive: '#e08a00', emissiveIntensity: 0.6 });
  function gild(egg: T.Object3D, on: boolean) {
    if (!!egg.userData.gold === on) return;
    egg.userData.gold = on;
    egg.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.userData.plain ??= o.material;
      o.material = on ? coat : o.userData.plain;
    });
  }
  const sparkGeo = new T.OctahedronGeometry(0.062), sparkMat = new T.MeshBasicMaterial({ color: '#ffe08a', transparent: true, depthWrite: false });
  const sparks = Array.from({ length: 12 }, () => {
    const o = new T.Mesh(sparkGeo, sparkMat);
    o.visible = false;
    m.smallEgg.parent!.add(o);
    return o;
  });
  function frame(now: number) {
    const b = read(),
      move = b.move,
      dt = T.MathUtils.clamp((now - last) / 1000, 0, 0.1);
    last = now;

    m.bowl.visible = m.toy.visible = !b.awards;
    const count = b.eggs ?? 0;
    m.collected.forEach((egg, i) => {
      egg.visible = i < count;
      gild(egg, !!b.gold?.includes(i));
    });

    if (show && show.root.userData.at !== b.awards?.at) {
      show.dispose();
      show = undefined;
    }

    if (b.awards) {
      const { names, at } = b.awards;
      if (!show) {
        show = podium(scene, m, names);
        show.root.userData.at = at;
      }
      const age = Math.max(0, (now - at) / 1000);
      sky.root.visible = false;

      m.evening(reduced.matches ? 0 : now / 1000);
      camera.zoom = 1;
      camera.clearViewOffset();
      camera.position.set(0, 4.65, 10.4);
      camera.lookAt(0, 2.38, 0);
      show.frame(reduced.matches ? 2.45 : age, camera);
      renderer.render(scene, camera);
      return;
    }
    shift();
    // further round and closer during the flight into the game, otherwise the one fixed place
    const round = -0.72 * orbit, near = 11.2 - 3.1 * swing;
    camera.position.set(near * sin(round), 5.55 - 2.1 * swing, near * Math.cos(round));
    const t = now / 1000,
      u = move ? (now - move.at) / 1000 : 10;
    if (move && move !== seen) {
      seen = move;
      pressed = false;
      hover = -1;
      goal = rotation + diff((-Math.floor(move.slot / 6) * PI) / 2 + 0.11, rotation);
    }
    if (lastSpin !== b.spin) {
      goal = rotation + diff((-b.spin * PI) / 2 + 0.12, rotation);
      lastSpin = b.spin;
    }
    rotation += (goal - rotation) * (1 - Math.exp(-dt * 12));
    m.toy.rotation.y = rotation;
    const current = ((Math.round(-rotation / (PI / 2)) % 4) + 4) % 4;
    if (current !== side) {
      side = current;
      b.side(current);
    }
    const explode = !!move?.launch;
    const flight = explode ? Math.max(0, u - TAKEOFF) : 0;
    // The spine, wing roots, eyes and soft parts all sample the same continuous pose.
    // Time constants are in seconds, independent of display refresh rate.
    const calm = reduced.matches;
    const pulse = (time: number, start: number, width: number) => {
      const x = Math.min(1, Math.max(0, (time - start) / width));
      return Math.sin(x * PI) ** 2;
    };
    const gag = move?.gag ?? -1,
      flap = gag === 2 || gag === 5;
    const action = pulse(u, 0.018, 1.128);
    const squeeze = explode ? pulse(u, 0.497, 0.471) : pulse(u, 0.458, 0.444);
    const recoil = explode ? 0 : pulse(u, 0.735, 0.39);

    const descending = explode && u > 3.52;
    const fall = T.MathUtils.clamp((u - 3.52) / 0.419, 0, 1);
    const land = pulse(u, 3.911, 0.295);
    const launch = explode ? T.MathUtils.smoothstep(u, 0.82, 0.994) * (1 - fall) : 0;
    const idle = calm ? 0 : 1 - action;
    const sleep = pulse(t % 21, 17.4, 3.55) * idle;
    const blink = calm ? 0 : Math.max(pulse(t % 6.73, 2.38, 0.214), pulse(t % 6.73, 5.91, 0.197));
    const breath = calm ? 0 : sin(t * 2.39) + 0.21 * sin(t * 4.78 - 0.84);
    const survey = (pulse(t % 12, 1.16, 2.33) - pulse(t % 12, 5.14, 2.76)) * idle;
    const nudge = idle * pulse(t % 12, 7.25, 1.36);
    if (!move && nudge > 0.72 && lastNudge !== Math.floor(t / 12)) {
      lastNudge = Math.floor(t / 12);
      b.onNudge?.();
    }
    const target = move ? move.slot : hover;
    const focus = target < 0 ? 0 : ((target % 3) - 1) * 0.86;
    const interest = move ? action : target < 0 ? 0 : 1;
    const aimYaw = focus * interest + 0.86 * survey * (1 - interest);
    const follow = (current: number, desired: number, speed: number) =>
      current + (desired - current) * -Math.expm1(-speed * dt);
    gaze = follow(gaze, aimYaw, 22);
    tilt = follow(tilt, interest, 13);
    turn = follow(turn, gaze, 13);
    lean = follow(lean, turn, 9);
    const surprise = explode || flap ? squeeze : 0.44 * squeeze;
    const hiccup = gag === 3 ? pulse(u, 0.61, 0.255) : 0;
    const stretch = gag === 1 ? recoil : 0;
    const fan = flap ? pulse(u, 0.382, 0.752) * (0.72 + 0.28 * sin(u * 28)) : squeeze * 0.183;
    const sideEye = gag === 0 ? action : 0;
    const shake = gag === 5 ? action * sin(26 * u) : 0;
    const dip = tilt * 0.088 + sleep * 0.236 + nudge * 0.126 + squeeze * 0.1 - recoil * 0.084;
    const sway = lean * 0.067 + idle * 0.018 * sin(t * 1.35);
    m.rig.time.value = calm ? 0 : t;
    m.rig.ruffle.value = calm ? 0 : Math.min(1, fan + 0.62 * recoil + 0.9 * land + 0.69 * launch);
    const { chest, neck, tail, tips } = m.rig;
    const lay = !explode && gag === 4;
    const hop = lay ? T.MathUtils.smoothstep(u, 0.346, 0.607) * (1 - T.MathUtils.smoothstep(u, 0.887, 1.148)) : 0;
    // Follow the jump into the moonlit background, then settle back on the shell.
    const followFlight = explode
      ? T.MathUtils.smoothstep(u, 0.53, 1.053) * (1 - T.MathUtils.smoothstep(u, 1.246, 1.944))
      : 0;
    const rise = calm ? 0 : 1.55 * followFlight + 0.742 * hop;
    camera.lookAt(0, (camera.aspect > 1 ? 1.55 : 2.52) + rise + 0.95 * swing, 0);
    const away = T.MathUtils.clamp(flight / AIR_TIME, 0, 1);
    const distant = explode && !descending;
    const lateral = distant ? drift(away) : 0,
      depth = distant ? depthAt(away) : 0;
    sky.frame(explode ? u : 0, m.hen.parent!, calm);
    m.hen.visible = flight < AIR_TIME || descending;
    m.hen.position.set(
      lateral * Math.cos(rotation) - depth * sin(rotation),
      descending ? 7 * (1 - fall * fall) : 1.53 * hop + height(away),
      lateral * sin(rotation) + depth * Math.cos(rotation),
    );
    m.hen.scale.setScalar(distant ? sizeAt(away) : 1);
    m.hen.rotation.set(
      descending ? 0.18 * (1 - fall) : -0.39 * away,
      -rotation + 0.099 * sin(rotation) + 0.76 * away * (descending ? 0 : 1),
      descending ? -0.18 * (1 - fall) : away * 0.53 - 0.163 * hop,
    );

    chest.position.y = 0.53 + 0.021 * breath - 0.135 * squeeze - 0.102 * land + 0.084 * recoil + 0.117 * launch;
    chest.scale.set(
      1 + 0.018 * breath + 0.062 * squeeze,
      1 + 0.012 * breath - 0.089 * squeeze - 0.106 * land + 0.079 * launch,
      1 + 0.026 * breath + 0.067 * squeeze,
    );
    chest.rotation.set(0.29 * dip - 0.066 * launch, 0.137 * lean, -sway + 0.052 * hiccup);
    neck.rotation.set(0.38 * dip - 0.081 * launch, 0.153 * turn + 0.036 * shake, -0.048 * turn + 0.094 * sideEye);
    neck.position.y = 0.697 + 0.014 * breath - 0.054 * sleep + 0.094 * stretch + 0.092 * hiccup;
    m.head.rotation.set(
      0.39 * dip - 0.145 * launch + 0.033 * survey,
      0.171 * turn + 0.11 * shake,
      0.201 * sideEye + 0.099 * nudge - 0.112 * survey,
    );
    tail.rotation.x = -0.19 * breath + 0.37 * squeeze - 0.28 * recoil;
    m.comb.rotation.z = 0.066 * turn + 0.087 * shake + 0.175 * hiccup - 0.181 * recoil;
    m.comb.rotation.x = -0.051 * breath + 0.23 * squeeze - 0.38 * launch;
    const gape =
      (lay ? 0.68 * T.MathUtils.smoothstep(u, 0.43, 0.518) * (1 - T.MathUtils.smoothstep(u, 0.667, 0.793)) : 0) +
      0.51 * surprise +
      0.26 * hiccup +
      0.61 * launch +
      0.091 * recoil;
    m.beak.position.y = -0.274 - 0.04 * gape;
    m.beak.rotation.x = gape;
    for (let j = 0; j < 2; j++) {
      const s = j * 2 - 1;
      const beat = launch * (1.71 + 0.28 * sin(flight * 42)) + 0.31 * land;
      m.wings[j].rotation.set(
        0.068 * breath - 0.15 * fan,
        s * 0.099 * turn,
        s * (-0.076 + 0.037 * breath + 1.54 * fan + beat + 0.17 * nudge),
      );
      tips[j].rotation.z = s * (0.084 * breath - 0.369 * fan + 0.23 * launch * sin(flight * 42 - 0.75));
      const lift = surprise * 0.69 + 0.29 * launch;
      m.brows[j].rotation.z = s * (0.262 - 0.541 * lift + 0.043 * sleep);
      m.brows[j].position.y = 0.487 + 0.147 * lift - 0.139 * sleep + 0.081 * s * sideEye + 0.015 * breath;
      const closed = Math.max(sleep, blink * (1 - action));
      m.lids[j].rotation.x = -0.078 + 0.057 * s + 0.035 * breath - lift * 1.08 + closed * 1.71;
      m.pupils[j].rotation.y = -s * 0.264 + 0.253 * gaze + 0.073 * idle * sin(t * 1.33);
      m.pupils[j].rotation.x = 0.091 + 0.17 * tilt - 0.287 * launch;
    }

    for (let i = 0; i < 24; i++) {
      const active = move?.slot === i,
        color = active ? move.color : b.pegs[i],
        peg = m.corn[i];
      peg.visible = !!color && (!active || u > 0.21);
      if (color) {
        const kernels = peg.getObjectByName('corn') as T.Mesh;
        const colored = m.mat(color);
        colored.vertexColors = true;
        kernels.material = colored;

        const progress = active ? T.MathUtils.smoothstep(u, 0.21, CORN_SEATED) : 1;
        peg.position.z = 1.64 * (1 - progress);
        peg.rotation.z = 0.51 * (1 - Math.min(1, progress / 0.67));
        peg.position.y = 0.16 * sin(Math.min(1, progress / 0.67) * PI);
        peg.scale.setScalar(active ? ease((u - 0.21) / 0.145) : 1);
      }
      m.lights[i].emissive.setHex(0xffa100);
      m.lights[i].emissiveIntensity = active && u < 0.86 ? 1.5 : b.enabled && !color && i === hover ? 1 : 0;
    }

    const hatch = u - 1.89;
    const clamp = (n: number) => T.MathUtils.clamp(n, 0, 1);
    const smooth = T.MathUtils.smoothstep;

    m.egg.visible = explode && u > 1.055 && hatch < 0.086;
    m.smallEgg.visible = lay && u > 0.513;
    gild(m.smallEgg, lay && !!move?.gold);
    m.crack.visible = explode && u > 1.76 && hatch < 0;
    if (m.smallEgg.visible) {
      const destination = m.collected[count % m.collected.length];
      const drop = clamp((u - 0.61) / 0.151);
      const arc = clamp((u - 0.761) / 0.286);
      const settle = clamp((u - 1.047) / 0.101);
      const scale = destination.scale.x * smooth(u, 0.513, 0.61);
      const origin = m.smallEgg.parent!;
      const end = origin.worldToLocal(destination.getWorldPosition(new T.Vector3()));
      const launch = 0.72 * clamp((u - 0.54) / 0.221);
      const start = new T.Vector3(
        -launch * sin(rotation),
        0.19 + 0.702 * scale + 0.685 * (1 - drop * drop),
        launch * Math.cos(rotation),
      );
      m.smallEgg.position.lerpVectors(start, end, arc);
      // Pass in front of the little house when the back panel faces the camera.
      const bend = 2.63 * smooth(-Math.cos(rotation), 0.61, 0.95) * sin(PI * arc);
      m.smallEgg.position.x -= bend * sin(rotation);
      m.smallEgg.position.z += bend * Math.cos(rotation);
      m.smallEgg.position.y += 6.15 * arc * (1 - arc) + 0.018 * sin(PI * settle);
      m.smallEgg.scale.setScalar(scale);
      m.smallEgg.rotation.set(0, -rotation, 0);

      m.smallEgg.rotateY(destination.rotation.y * arc);
      m.smallEgg.rotateZ(
        -2 * PI * arc + destination.rotation.z * arc - 0.18 * arc * (1 - settle) * Math.cos(6 * settle),
      );
    }
    sparks.forEach((o, i) => {
      const q = (u - 0.56 - (i % 4) * 0.05) / 0.55;
      o.visible = lay && !!move?.gold && !calm && q > 0 && q < 1;
      if (!o.visible) return;
      const a = i * 2.4, r = 0.25 + 0.75 * (1 - (1 - q) ** 3);
      o.position.copy(m.smallEgg.position).add(new T.Vector3(r * sin(a), 0.15 + 0.55 * sin(i * 1.7) * r + 0.3 * q, r * Math.cos(a)));
      o.scale.set(1, 1.9, 1).multiplyScalar(sin(PI * q) * (0.6 + 0.2 * (i % 3)));
    });
    if (m.egg.visible) {
      const drop = clamp((u - 1.163) / 0.241);
      const scale = smooth(u, 1.055, 1.163) * (1 - smooth(hatch, 0, 0.086));
      const tilt = 0.22 * (1 - drop) + 0.102 * sin(u * 49) * pulse(u, 1.46, 0.444);
      const radius = scale * Math.hypot(0.702 * Math.cos(tilt), 0.49 * sin(tilt));
      const bounce = pulse(u, 1.404, 0.174) * 0.126 + pulse(u, 1.578, 0.093) * 0.037;
      m.egg.position.set(0, 0.18 + radius + 0.679 * (1 - drop * drop) + bounce, 0);
      m.egg.scale.setScalar(scale);
      m.egg.rotation.set(0, -rotation, tilt);
    }
    m.chick.visible = explode && hatch >= 0 && u < 3.795;
    const peep = pulse(u, 2.13, 0.14) + pulse(u, 2.305, 0.131) + pulse(u, 2.86, 0.137) + pulse(u, 3.051, 0.15);
    m.chick.scale.setScalar(ease(hatch / 0.189) * (1 - T.MathUtils.smoothstep(u, 3.453, 3.795)));
    m.chick.rotation.set(0.093 * peep, -rotation + sin(t * 4) * 0.11, 0.07 * peep);
    // The lower half-shell extends 0.085 below the chick origin.
    m.chick.position.y = 0.18 + 0.085 * m.chick.scale.y + 0.071 * peep + 0.18 * pulse(u, 1.96, 0.36);

    m.feathers.forEach((f, i) => {
      const a = i * 2.4,
        minor = !explode && flap && i < 4;
      const v = explode ? flight - (i % 5) * 0.017 : minor ? u - 0.604 : 0;
      const duration = minor ? 0.52 : 1.42 + 0.048 * (i % 13);
      f.visible = v > 0 && v < duration;
      if (!f.visible) return;
      const q = v / duration;
      const r = 1.35 + (minor ? 0.52 : 1.19 + (i % 6) * 0.344) * (1 - Math.exp(-4 * q));
      const height = minor ? 0.85 : 1.76 + 0.276 * (i % 7);
      const y = 0.869 + height * (1 - Math.exp(-12 * q)) - (height + 0.56) * q ** 1.38;
      f.scale.setScalar(
        (0.67 + (0.49 * ((i * 17) % 23)) / 23) * smooth(q, 0, 0.061) * (1 - smooth(q, 0.69, 0.952)),
      );
      f.position.set(r * sin(a) + 0.246 * sin(a + 8 * v), y, r * Math.cos(a) + 0.19 * sin(7 * v + a));
      f.rotation.set(0.69 * sin(7 * v + a), a + v * 2.8, 1.36 * sin(4 * v + i) + v * 1.72);
    });

    // her speech bubble (.blase) hangs beside her head, wherever the crate has turned her
    if (!explode && !b.awards) {
      const x = Math.round(((m.head.getWorldPosition(spot).project(camera).x + 1) / 2) * host.clientWidth);
      if (Math.abs(x - beside) > 1) host.parentElement?.style.setProperty('--huhn', `${(beside = x)}px`);
    }
    m.evening(reduced.matches ? 0 : t);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);
  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    show?.dispose();
    sky.dispose();
    m.dispose();
    renderer.dispose();
    canvas.remove();
  };
}
