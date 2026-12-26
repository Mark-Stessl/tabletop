// The Drachenhort table: the ruin on screen. Whoever is at work (the player on turn, or the host for a bot)
// runs the physics, sends the moving stones and, once the ruin rests, the result. Everybody else only watches
// the stones arrive.

import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { drachenhort } from '@tabletop/shared';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createNight, createSkins, dragonMesh, loadDragon, pieceMesh, type Dragon } from './look';
import { crash, grinder, growl, knock, startWind } from './sound';
import { DT, addPiece, createWorld, hold, isOut, pull, reach, rotate } from './tower';

const { POSE, FOOT } = drachenhort;
type View = drachenhort.View;

export type Role = 'mine' | 'bot' | 'watch';
/** what the one at work is busy with, for the text on screen */
export type Doing = 'idle' | 'holding' | 'placing' | 'settling' | 'falling';

export interface Hooks {
  onMove(p: number[], d: number, seq: number): void;
  onSettle(seq: number, poses: number[], taken: number | null): void;
  onDoing(doing: Doing): void;
  onNoise(noise: number): void;
}

interface Item {
  body: RAPIER.RigidBody | null;
  mesh: THREE.Object3D;
}

const round = (n: number) => Math.round(n * 1e4) / 1e4;
const ORBIT_START = 6;

export interface Table {
  /** the newest state from the room, and what this browser is in it */
  update(game: View, role: Role, players: number): void;
  remote(p: number[], d: number, seq: number): void;
  /** turn the piece in hand a step to the right (1) or the left (-1) (Klassisch) */
  turn(way: 1 | -1): void;
  resetCamera(): void;
  /** the result did not arrive or was refused: start this turn again */
  restart(): void;
  dispose(): void;
}

export async function createTable(el: HTMLElement, hooks: Hooks): Promise<Table> {
  const [, dragonModel] = await Promise.all([RAPIER.init(), loadDragon()]);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  el.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  // something for gold and iron to mirror
  const mirror = new THREE.PMREMGenerator(renderer);
  scene.environment = mirror.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  mirror.dispose();
  const skins = createSkins();
  const flicker = createNight(skins, scene);
  const stopWind = startWind();

  /** in Klassisch the dragon watches from a rock beside the ruin; it keeps its place and fades while it stands in front */
  const perch = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5), skins.floor.clone());
  rock.position.y = 0.5;
  rock.scale.set(1.2, 0.75, 1.2);
  rock.castShadow = rock.receiveShadow = true;
  const sitter = dragonMesh(dragonModel);
  sitter.group.position.y = 1.95;
  perch.add(rock, sitter.group);
  const PERCH = -0.55;
  perch.position.set(Math.sin(PERCH) * 4.6, 0, Math.cos(PERCH) * 4.6);
  perch.rotation.y = 0.45;
  scene.add(perch);
  const veils = new Map<THREE.Material, THREE.Material>();
  perch.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const own = (m: THREE.Material) => {
      if (!veils.has(m)) veils.set(m, m.clone());
      return veils.get(m)!;
    };
    o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material as THREE.Material);
  });
  let seen = 1;

  // Klassisch: where the piece in the hand would come to lie
  const ghostFill = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.22, depthWrite: false });
  const ghostEdge = new THREE.LineBasicMaterial({ color: '#ffd27a' });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const ghost = new THREE.Mesh(box, ghostFill);
  ghost.add(new THREE.LineSegments(new THREE.EdgesGeometry(box), ghostEdge));
  ghost.visible = false;
  scene.add(ghost);

  let world: RAPIER.World | null = null;
  let pieces: drachenhort.Piece[] = [];
  let items: (Item | null)[] = [];
  let dragon: Dragon = sitter;
  let game: View | null = null;
  let role: Role = 'watch';
  let players = 2;

  /** the ruin as this turn began */
  let before: number[] = [];
  /** where the watcher's stones are heading */
  let targets: number[] = [];
  let allowed = new Set<number>();
  let grab: { i: number; local: drachenhort.Vec; target: THREE.Vector3; last: THREE.Vector3; plane: THREE.Plane } | null = null;
  /** the piece last let go of without being out yet: it may still slide out on its own */
  let probed: number | null = null;
  let placing: { i: number; target: THREE.Vector3; angle: number } | null = null;
  let taken: number | null = null;
  let settling: { time: number; calm: number } | null = null;
  let falling: number | null = null;
  /** the result of this turn is on its way */
  let done = false;
  let noise = 0;
  let shownNoise = -1;
  let doing: Doing = 'idle';
  let sent: number[] = [];
  let sentNoise = 0;
  let sendIn = 0;
  let knocks = 0;
  const bot = { wait: 1.4, time: 0, from: new THREE.Vector3(), dir: new THREE.Vector3(), tries: 0, not: [] as number[], nerve: 0.15, desperate: false, seen: [] as number[] };
  const scrape = grinder();
  /** taken pieces on their way off the table */
  const flying: { mesh: THREE.Object3D; t: number }[] = [];
  const vanish = (item: Item) => {
    if (item.mesh.visible && !flying.some((f) => f.mesh === item.mesh)) flying.push({ mesh: item.mesh, t: 0 });
  };

  const working = () => role !== 'watch' && !!game && game.phase === 'play' && !done;
  const tell = (d: Doing) => {
    if (d !== doing) hooks.onDoing((doing = d));
  };

  // ---------- the stones ----------

  function poses(): number[] {
    return items.flatMap((item, i) => {
      if (!item?.body) return before.slice(i * POSE, i * POSE + POSE);
      const t = item.body.translation();
      const q = item.body.rotation();
      return [t.x, t.y, t.z, q.x, q.y, q.z, q.w].map(round);
    });
  }

  function setMesh(mesh: THREE.Object3D, list: number[], i: number, ease = 1) {
    const o = i * POSE;
    const p = new THREE.Vector3(list[o], list[o + 1], list[o + 2]);
    const q = new THREE.Quaternion(list[o + 3], list[o + 4], list[o + 5], list[o + 6]).normalize();
    mesh.position.lerp(p, ease);
    mesh.quaternion.slerp(q, ease);
  }

  /** the bodies take over a set of poses and stand still there */
  function load(list: number[]) {
    items.forEach((item, i) => {
      if (!item?.body) return;
      const o = i * POSE;
      item.body.setBodyType(RAPIER.RigidBodyType.Dynamic, false);
      item.body.setTranslation({ x: list[o]!, y: list[o + 1]!, z: list[o + 2]! }, true);
      item.body.setRotation({ x: list[o + 3]!, y: list[o + 4]!, z: list[o + 5]!, w: list[o + 6]! }, true);
      item.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      item.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      hold(item.body, false);
      item.body.collider(0).setSensor(false);
    });
  }

  function clear() {
    flying.length = 0;
    for (const item of items) {
      if (!item) continue;
      scene.remove(item.mesh);
      item.mesh.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) (m as THREE.Material).dispose();
        }
      });
    }
    items = [];
    world?.free();
    world = null;
  }

  function build(g: View) {
    clear();
    world = createWorld(RAPIER);
    pieces = drachenhort.layout(g.mode, g.seed);
    dragon = sitter;
    items = pieces.map((piece, i) => {
      let mesh: THREE.Object3D;
      if (piece.kind === 'drache') {
        const d = dragonMesh(dragonModel);
        dragon = d;
        mesh = d.group;
      } else mesh = pieceMesh(skins, piece, i);
      mesh.userData.piece = i;
      mesh.position.set(piece.pos.x, piece.pos.y, piece.pos.z);
      scene.add(mesh);
      return { mesh, body: addPiece(RAPIER, world!, piece) };
    });
    perch.visible = g.mode === 'klassisch';
    if (g.poses) load(g.poses);
    else for (let i = 0; i < 1.5 / DT; i++) world.step();
    items.forEach((item, i) => item && setMesh(item.mesh, poses(), i));
  }

  /** a new turn: everybody's ruin is the one in the state */
  function begin(g: View) {
    const list = drachenhort.posesOf(g);
    for (const i of g.gone) {
      const item = items[i];
      if (item?.body) world!.removeRigidBody(item.body);
      if (item) {
        item.body = null;
        vanish(item);
      }
    }
    if (g.poses) load(list);
    before = g.poses ? list : poses();
    targets = [...before];
    sent = [...before];
    allowed = new Set(drachenhort.takable(g.mode, pieces, before, g.gone));
    grab = placing = null;
    probed = taken = null;
    settling = null;
    falling = null;
    done = false;
    noise = sentNoise = 0;
    Object.assign(bot, { wait: 1.4, time: 0, tries: 0, not: [], desperate: false });
    scrape.move(0);
    glow(null);
    tell('idle');
  }

  function update(g: View, next: Role, count: number) {
    const was = role;
    const old = game;
    role = next;
    players = count;
    if (!old || old.seed !== g.seed || old.mode !== g.mode) {
      build(g);
      game = g;
      yaw = 0.7;
      begin(g);
    } else if (old.seq !== g.seq) {
      const fell = !old.loser && !!g.loser;
      game = g;
      begin(g);
      if (fell && was === 'watch') crash();
    } else {
      game = g;
      // somebody has to take over (or the player on turn is back): start the turn afresh from the state
      if (was !== next && (was === 'watch' || next === 'watch')) begin(g);
    }
  }

  // ---------- the camera ----------

  let yaw = 0.7;
  let pitch = 0.42;
  let dist = 21;
  let lookY = 3.2;
  const topOfRuin = () => Math.max(1, ...items.map((item, i) => (item && item.mesh.visible && pieces[i]!.layer >= 0 ? item.mesh.position.y : 0))) + 0.4;
  function aim(dt: number) {
    const wide = Math.max(1, 1.25 / camera.aspect);
    lookY += (topOfRuin() * 0.52 + 0.7 - lookY) * Math.min(1, dt * 2);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist * wide, lookY + Math.sin(pitch) * dist * wide, Math.cos(yaw) * Math.cos(pitch) * dist * wide);
    camera.lookAt(0, lookY, 0);
    const clear = Math.cos(yaw - PERCH) > 0.6 ? 0.1 : 1;
    if (seen !== clear) {
      seen = Math.abs(clear - seen) < 0.01 ? clear : seen + (clear - seen) * Math.min(1, dt * 7);
      for (const m of veils.values()) {
        if (m.transparent !== seen < 1) m.needsUpdate = true;
        m.transparent = seen < 1;
        m.opacity = seen;
      }
    }
  }
  const size = () => {
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const watch = new ResizeObserver(size);
  watch.observe(el);
  size();

  // ---------- the hand ----------

  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  function point(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
  }
  function pick(e: PointerEvent): { i: number; at: THREE.Vector3 } | null {
    point(e);
    const hit = ray.intersectObjects(
      items.flatMap((item) => (item && item.mesh.visible ? [item.mesh] : [])),
      true,
    )[0];
    if (!hit) return null;
    let o: THREE.Object3D | null = hit.object;
    while (o && o.userData.piece === undefined) o = o.parent;
    const i = o?.userData.piece as number | undefined;
    return i !== undefined && allowed.has(i) && items[i]?.body ? { i, at: hit.point } : null;
  }

  let hover: number | null = null;
  function glow(i: number | null) {
    const set = (k: number | null, v: number) => {
      const mesh = k === null ? null : items[k]?.mesh;
      if (mesh instanceof THREE.Mesh) for (const m of [mesh.material].flat()) (m as THREE.MeshStandardMaterial).emissive.setScalar(v);
    };
    if (hover !== i) set(hover, 0);
    hover = i;
    set(i, 0.1);
  }

  function take(i: number, at: THREE.Vector3) {
    const body = items[i]!.body!;
    hold(body, false);
    grab = null;
    probed = null;
    scrape.move(0);
    const g = game!;
    if (g.mode === 'klassisch') {
      body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
      // in the air it touches nothing: on its way up it must not catch what is left standing
      body.collider(0).setSensor(true);
      items.forEach((item) => item?.body?.wakeUp());
      const p = pieces[i]!.size;
      // it arrives over the ruin lying the way the storey below it does not
      placing = { i, target: new THREE.Vector3(THREE.MathUtils.clamp(at.x, -1, 1), 0, THREE.MathUtils.clamp(at.z, -1, 1)), angle: p.x > p.z ? Math.PI / 2 : 0 };
      if (role === 'bot') {
        const spot = botSpot(i, placing.angle);
        placing.angle = spot.angle;
        // not quite dead on, like a hand
        bot.from.set(spot.x + (Math.random() - 0.5) * 0.03, 0, spot.z + (Math.random() - 0.5) * 0.03);
      }
      tell('placing');
    } else {
      taken = i;
      world!.removeRigidBody(body);
      items[i]!.body = null;
      vanish(items[i]!);
      settling = { time: 0, calm: 0 };
      tell('settling');
    }
    knock(0.6);
  }

  function release() {
    if (!grab) return;
    const { i } = grab;
    const body = items[i]!.body!;
    if (isOut(body, pieces[i]!.size)) {
      const t = body.translation();
      take(i, new THREE.Vector3(t.x, t.y, t.z));
      return;
    }
    hold(body, false);
    grab = null;
    probed = i;
    scrape.move(0);
    tell('idle');
  }

  const placeHeight = () => {
    let top = 0;
    items.forEach((item, i) => {
      if (!item?.body || i === placing?.i || pieces[i]!.layer < 0) return;
      top = Math.max(top, item.body.translation().y + reach(item.body.rotation(), pieces[i]!.size).y);
    });
    return top + 1.1;
  };
  const QUARTER = Math.PI / 2;
  const UP = new THREE.Vector3(0, 1, 0);
  const turned = (angle: number) => new THREE.Quaternion().setFromAxisAngle(UP, angle);
  /** it can lie at any angle, but close to straight it lies straight */
  const settled = (angle: number) => {
    const straight = Math.round(angle / QUARTER) * QUARTER;
    return Math.abs(angle - straight) < 0.07 ? straight : angle;
  };

  /** where a piece let go over (x, z) comes down, and whether something is under its middle there */
  function landing(i: number, x: number, z: number, angle: number) {
    const size = pieces[i]!.size;
    const from = placeHeight() + size.y;
    // a hair smaller all round, so it slips past a neighbour it only touches
    const shape = new RAPIER.Cuboid(size.x / 2 - 0.03, size.y / 2, size.z / 2 - 0.03);
    const hit = world!.castShape({ x, y: from, z }, turned(angle), { x: 0, y: -1, z: 0 }, shape, 0, from, true, undefined, undefined, undefined, items[i]!.body!);
    const under = Math.max(0, from - (hit?.time_of_impact ?? from) - size.y / 2);
    const held = under > 0.1 && items.some((item, k) => {
      if (!item?.body || k === i) return false;
      const t = item.body.translation();
      const q = item.body.rotation();
      if (t.y + reach(q, pieces[k]!.size).y < under - 0.05) return false;
      const at = rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, { x: x - t.x, y: under - t.y, z: z - t.z });
      return Math.abs(at.x) < pieces[k]!.size.x / 2 - 0.1 && Math.abs(at.z) < pieces[k]!.size.z / 2 - 0.1;
    });
    return { under, held, half: size.y / 2 };
  }

  /** let go of the piece over the ruin: it is set down just above whatever lies under it */
  function drop() {
    if (!placing) return;
    const { i, target } = placing;
    const angle = settled(placing.angle);
    const body = items[i]!.body!;
    const q = turned(angle);
    const { under, half } = landing(i, target.x, target.z, angle);
    body.collider(0).setSensor(false);
    body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    body.setTranslation({ x: target.x, y: under + half + 0.03, z: target.z }, true);
    body.setRotation(q, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    placing = null;
    taken = i;
    settling = { time: 0, calm: 0 };
    tell('settling');
    knock(1);
  }

  function showGhost() {
    ghost.visible = !!placing && role === 'mine';
    if (!placing || role !== 'mine') return;
    const angle = settled(placing.angle);
    const { size } = pieces[placing.i]!;
    const { under, held, half } = landing(placing.i, placing.target.x, placing.target.z, angle);
    ghost.position.set(placing.target.x, under + half, placing.target.z);
    ghost.quaternion.copy(turned(angle));
    ghost.scale.set(size.x, size.y, size.z);
    ghostFill.color.set(held ? '#ffd27a' : '#ff5a3c');
    ghostEdge.color.copy(ghostFill.color);
  }

  /** on to the next straight position */
  function quarterTurn() {
    if (placing && role === 'mine') placing.angle = (Math.floor(placing.angle / QUARTER + 0.1) + 1) * QUARTER;
  }
  /** by hand: the wheel, a held key or the buttons */
  function turnBy(angle: number) {
    if (placing && role === 'mine') placing.angle += angle;
  }
  /** which way a held key turns it */
  let turning = 0;

  let press: { x: number; y: number; lastX: number; lastY: number; button: number; orbit: boolean } | null = null;
  const mine = () => role === 'mine' && working() && falling === null && !settling;
  const onDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId);
    if (e.button === 0 && mine() && !placing) {
      const hit = pick(e);
      if (hit) {
        const body = items[hit.i]!.body!;
        const t = body.translation();
        const q = body.rotation();
        const local = rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, { x: hit.at.x - t.x, y: hit.at.y - t.y, z: hit.at.z - t.z });
        grab = { i: hit.i, local, target: hit.at.clone(), last: hit.at.clone(), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.at.y) };
        probed = null;
        hold(body, true);
        canvas.style.cursor = 'grabbing';
        tell('holding');
        return;
      }
    }
    press = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, button: e.button, orbit: false };
  };
  const onMovePointer = (e: PointerEvent) => {
    if (press) {
      press.orbit ||= Math.hypot(e.clientX - press.x, e.clientY - press.y) > ORBIT_START;
      if (press.orbit) {
        yaw -= (e.clientX - press.lastX) * 0.007;
        pitch = THREE.MathUtils.clamp(pitch + (e.clientY - press.lastY) * 0.005, 0.16, 1.2);
        press.lastX = e.clientX;
        press.lastY = e.clientY;
        return;
      }
      press.lastX = e.clientX;
      press.lastY = e.clientY;
    }
    if (grab) {
      point(e);
      const at = ray.ray.intersectPlane(grab.plane, new THREE.Vector3());
      if (at) grab.target.copy(at.clampLength(0, 11));
      return;
    }
    if (placing && role === 'mine') {
      point(e);
      const at = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(placeHeight() - 1.1)), new THREE.Vector3());
      if (at) placing.target.set(THREE.MathUtils.clamp(at.x, -FOOT, FOOT), 0, THREE.MathUtils.clamp(at.z, -FOOT, FOOT));
      return;
    }
    const hit = mine() ? pick(e) : null;
    glow(hit?.i ?? null);
    canvas.style.cursor = hit ? 'grab' : '';
  };
  const onUp = () => {
    const p = press;
    press = null;
    canvas.style.cursor = '';
    if (grab && role === 'mine') return release();
    if (!p || p.orbit || !placing || role !== 'mine') return;
    if (p.button === 2) quarterTurn();
    else drop();
  };
  const onWheel = (e: WheelEvent) => {
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : 1);
    if (placing && role === 'mine') return turnBy(px * 0.0022);
    dist = THREE.MathUtils.clamp(dist + px * 0.012, 12, 30);
  };
  const onKey = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    if (key === 'r' && !e.repeat) quarterTurn();
    if (key === 'q' || key === 'arrowleft') turning = 1;
    if (key === 'e' || key === 'arrowright') turning = -1;
  };
  const onKeyUp = () => (turning = 0);
  const noMenu = (e: Event) => e.preventDefault();
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMovePointer);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: true });
  canvas.addEventListener('contextmenu', noMenu);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onKeyUp);

  // ---------- the bot ----------

  const SPOTS = [-1, -0.75, -0.5, 0, 0.5, 0.75, 1];
  /** where a bot lays its piece in Klassisch: something under its middle, as low as it gets, so the storeys fill */
  function botSpot(i: number, angle: number) {
    let best = { x: 0, z: 0, angle, score: -Infinity };
    for (const q of [angle, QUARTER - angle]) {
      const mine = reach(turned(q), pieces[i]!.size);
      for (const x of SPOTS) {
        for (const z of SPOTS) {
          if (Math.abs(x) + mine.x > FOOT + 0.1 || Math.abs(z) + mine.z > FOOT + 0.1) continue;
          const { under, held } = landing(i, x, z, q);
          // outside in, so the next one still finds room beside it
          const score = (held ? 0 : -100) - under * 10 + Math.hypot(x, z) - (q === angle ? 0 : 0.2);
          if (score > best.score) best = { x, z, angle: q, score };
        }
      }
    }
    return best;
  }

  function botStep(dt: number) {
    const g = game!;
    if (settling || falling !== null) return;
    if (placing) {
      bot.time += dt;
      placing.target.lerp(bot.from, Math.min(1, dt * 3));
      if (bot.time > 1.5) drop();
      return;
    }
    if (!grab) {
      bot.wait -= dt;
      if (bot.wait > 0) return;
      const choice = drachenhort.botPick({ ...g, poses: before }, { int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)), shuffle: (a) => [...a] }, bot.not);
      if (!choice || !items[choice.piece]?.body) {
        // nothing comes out quietly: the next try has to go through with it
        bot.not = [];
        bot.desperate = true;
        bot.wait = 1;
        return;
      }
      const i = choice.piece;
      const body = items[i]!.body!;
      const p = pieces[i]!;
      const along = p.size.x >= p.size.z ? 'x' : 'z';
      const t = body.translation();
      // the corner blocks only come out away from the middle
      const sign = p.kind === 'quader' ? Math.sign(t[along]) || 1 : bot.tries % 2 ? -choice.sign : choice.sign;
      const local = { x: 0, y: 0, z: 0 };
      local[along] = (sign * p.size[along]) / 2;
      const offset = rotate(body.rotation(), local);
      const start = new THREE.Vector3(t.x + offset.x, t.y + offset.y, t.z + offset.z);
      bot.from.copy(start);
      bot.dir.set(offset.x, 0, offset.z).normalize();
      bot.time = 0;
      bot.seen = poses();
      // how far the others may move before the bot lets go; now and then it dares it anyway
      bot.nerve = bot.desperate || Math.random() < 0.1 ? 9 : 0.15;
      grab = { i, local, target: start.clone(), last: start.clone(), plane: new THREE.Plane() };
      probed = null;
      hold(body, true);
      glow(i);
      tell('holding');
      return;
    }
    bot.time += dt;
    const side = new THREE.Vector3(-bot.dir.z, 0, bot.dir.x).multiplyScalar(Math.sin(bot.time * 7) * 0.05);
    grab.target.copy(bot.from).addScaledVector(bot.dir, Math.min(5, 1.15 * bot.time)).add(side);
    const i = grab.i;
    const shoved = items.some((item, k) => {
      if (k === i || !item?.body) return false;
      const t = item.body.translation();
      return Math.hypot(t.x - bot.seen[k * POSE]!, t.z - bot.seen[k * POSE + 2]!) > bot.nerve;
    });
    if (isOut(items[i]!.body!, pieces[i]!.size)) {
      release();
      glow(null);
      bot.time = 0;
    } else if (shoved || bot.time > 5) {
      release();
      glow(null);
      bot.tries++;
      if (shoved || bot.tries % 2 === 0) bot.not.push(i);
      bot.wait = 0.7;
    }
  }

  // ---------- every frame ----------

  /** a jerky hand disturbs the dragon; when its rest is gone it stirs and the ruin shakes */
  function stir(dt: number) {
    if (grab && role === 'mine') {
      const speed = grab.target.distanceTo(grab.last) / dt;
      if (speed > 3.5) noise += Math.min(speed - 3.5, 14) * dt * 0.22;
    }
    noise = Math.max(0, noise - dt * 0.12);
    if (noise < 1) return;
    noise = 0.25;
    items.forEach((item, i) => {
      if (!item?.body || i === placing?.i) return;
      const m = item.body.mass();
      item.body.applyImpulse({ x: (Math.random() - 0.5) * m * 1.6, y: 0, z: (Math.random() - 0.5) * m * 1.6 }, true);
    });
    growl(0.8);
  }

  function finish() {
    const g = game!;
    const list = poses();
    const piece = taken;
    if (falling !== null && !drachenhort.collapsed('schatz', pieces, before, list, g.gone, piece ?? probed)) {
      // it only wobbled
      falling = null;
      tell(settling ? 'settling' : 'idle');
      return;
    }
    done = true;
    hooks.onSettle(g.seq, list, piece);
  }

  function work(dt: number) {
    const g = game!;
    if (role === 'bot') botStep(dt);
    if (grab) {
      const speed = grab.target.distanceTo(grab.last) / dt;
      scrape.move(speed);
    }
    stir(dt);
    if (turning) turnBy(turning * dt * 1.9);
    if (grab) grab.last.copy(grab.target);

    owed += dt;
    const h = placing ? placeHeight() : 0;
    while (owed >= DT) {
      if (grab) pull(items[grab.i]!.body!, grab.local, grab.target);
      if (placing) {
        const body = items[placing.i]!.body!;
        const t = body.translation();
        const k = Math.min(1, DT * 12);
        // straight up first: going sideways below the rim would plough through the ruin
        const side = t.y > h - 0.3 ? k : 0;
        body.setNextKinematicTranslation({ x: t.x + (placing.target.x - t.x) * side, y: t.y + (h - t.y) * k, z: t.z + (placing.target.z - t.z) * side });
        const r = body.rotation();
        body.setNextKinematicRotation(new THREE.Quaternion(r.x, r.y, r.z, r.w).slerp(turned(settled(placing.angle)), side));
      }
      world!.step();
      owed -= DT;
    }
    items.forEach((item) => {
      if (!item?.body) return;
      item.mesh.position.copy(item.body.translation() as THREE.Vector3);
      item.mesh.quaternion.copy(item.body.rotation() as THREE.Quaternion);
    });

    // a piece that slid out after being let go counts as pulled
    if (probed !== null && !grab && falling === null && !settling && items[probed]?.body && isOut(items[probed]!.body!, pieces[probed]!.size)) {
      const t = items[probed]!.body!.translation();
      take(probed, new THREE.Vector3(t.x, t.y, t.z));
    }

    if (falling === null) {
      const inHand = grab?.i ?? placing?.i ?? probed ?? taken;
      if (drachenhort.collapsed('schatz', pieces, before, poses(), g.gone, inHand)) {
        falling = 0;
        if (grab) {
          hold(items[grab.i]!.body!, false);
          grab = null;
          scrape.move(0);
        }
        if (placing) {
          items[placing.i]!.body!.collider(0).setSensor(false);
          items[placing.i]!.body!.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
          taken = placing.i;
          placing = null;
        }
        glow(null);
        tell('falling');
        crash();
      }
    }
    if (falling !== null) {
      falling += dt;
      if (falling > 2.8 && !done) finish();
    } else if (settling) {
      settling.time += dt;
      const calm = items.every((item) => {
        if (!item?.body) return true;
        const v = item.body.linvel();
        return Math.hypot(v.x, v.y, v.z) < 0.08;
      });
      settling.calm = calm ? settling.calm + dt : 0;
      if ((settling.calm > 0.7 && settling.time > 1) || settling.time > 5) finish();
    }

    stream(dt);
  }

  function stream(dt: number) {
    sendIn -= dt;
    if (sendIn > 0 || done) return;
    const list = poses();
    const out: number[] = [];
    for (let i = 0; i < items.length; i++) {
      const o = i * POSE;
      if (!items[i]?.body) continue;
      for (let k = 0; k < POSE; k++) {
        if (Math.abs(list[o + k]! - sent[o + k]!) > 0.004) {
          out.push(i, ...list.slice(o, o + POSE));
          sent.splice(o, POSE, ...list.slice(o, o + POSE));
          break;
        }
      }
    }
    if (!out.length && Math.abs(noise - sentNoise) < 0.05) return;
    // the host passes this on to every other player: slower with a full table
    sendIn = Math.max(0.1, 0.04 * players);
    sentNoise = noise;
    hooks.onMove(out, Math.round(Math.min(1, noise) * 100) / 100, game!.seq);
  }

  function remote(p: number[], d: number, seq: number) {
    if (role !== 'watch' || !game || seq !== game.seq) return;
    let moved = 0;
    for (let k = 0; k + 7 < p.length; k += 8) {
      const i = p[k]!;
      if (!items[i]) continue;
      const o = i * POSE;
      moved = Math.max(moved, Math.hypot(p[k + 1]! - targets[o]!, p[k + 2]! - targets[o + 1]!, p[k + 3]! - targets[o + 2]!));
      targets.splice(o, POSE, ...p.slice(k + 1, k + 8));
    }
    scrape.move(moved * 10);
    knocks = 0.3;
    if (noise - d > 0.5) growl(0.8);
    noise = d;
  }

  let owed = 0;
  let last = performance.now();
  let time = 0;
  // a hidden or covered tab draws no frames, and a bot's turn would freeze for everybody: a worker keeps the
  // stones moving until frames come back
  const tickerUrl = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }));
  const ticker = new Worker(tickerUrl);
  ticker.onmessage = () => {
    if (performance.now() - last > 250 && world && working()) work(0.05);
  };

  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (dt <= 0) return;
    time += dt;
    if (game && world) {
      if (working()) work(dt);
      else {
        const ease = 1 - Math.exp(-dt * 14);
        items.forEach((item, i) => item?.body && setMesh(item.mesh, targets, i, ease));
        if (knocks > 0 && (knocks -= dt) <= 0) scrape.move(0);
      }
      // the dragon opens its eyes as its rest runs out
      const open = game.loser || falling !== null ? 1 : Math.max(0.12, Math.min(1, noise * 1.6));
      dragon.update(open, time, dt);
      if (Math.abs(noise - shownNoise) > 0.02 || (noise === 0 && shownNoise !== 0)) hooks.onNoise((shownNoise = noise));
    }
    for (let k = flying.length - 1; k >= 0; k--) {
      const f = flying[k]!;
      f.t += dt;
      f.mesh.position.y += dt * 3.5 * f.t;
      f.mesh.scale.setScalar(Math.max(0.01, 1 - (f.t / 0.7) ** 2));
      if (f.t < 0.7) continue;
      f.mesh.visible = false;
      flying.splice(k, 1);
    }
    showGhost();
    flicker(time);
    aim(dt);
    renderer.render(scene, camera);
  });

  return {
    update,
    remote,
    turn: (way) => turnBy((way * Math.PI) / 12),
    restart() {
      if (!game) return;
      // the ruin may be half taken apart: build it again as the state has it
      build(game);
      begin(game);
    },
    resetCamera() {
      yaw = 0.7;
      pitch = 0.42;
      dist = 21;
    },
    dispose() {
      renderer.setAnimationLoop(null);
      ticker.terminate();
      URL.revokeObjectURL(tickerUrl);
      watch.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onKeyUp);
      scrape.stop();
      stopWind();
      clear();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.LineSegments) o.geometry.dispose();
      });
      ghostFill.dispose();
      ghostEdge.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
