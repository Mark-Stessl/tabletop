// The Drachenhort table: the ruin on screen. Whoever is at work (the player on turn, or the host for a bot)
// runs the physics, sends the moving stones and, once the ruin rests, the result. Everybody else only watches
// the stones arrive.

import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { drachenhort } from '@tabletop/shared';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CHEST, CHEST_HALF, createChest } from './chest';
import { GROUND, STAND } from './yard';
import { createNight, createSkins, dragonMesh, loadDragon, pieceMesh, type Dragon } from './look';
import { grinder, growl, hit, pulledOut, refuse, roar, rumble, setDown, stare, startWind } from './sound';
import { GRIP, DT, addPiece, createWorld, hold, isOut, pull, reach, rotate } from './tower';

const { POSE, FOOT } = drachenhort;
type View = drachenhort.View;

export type Role = 'mine' | 'bot' | 'watch';
/** what the one at work is busy with, for the text on screen */
export type Doing = 'idle' | 'holding' | 'placing' | 'settling' | 'falling' | 'caught' | 'building';

export interface Hooks {
  onMove(p: number[], d: number, seq: number): void;
  onSettle(seq: number, poses: number[], taken: number | null): void;
  onDoing(doing: Doing): void;
  onLook(look: Look): void;
  /** Schatzjagd: the hand moved while the dragon looked */
  onCaught(seq: number, poses: number[], held: number | null): void;
  /** Schatzjagd: enough, and the ruin stands */
  onSecure(seq: number): void;
}

/** the dragon: 0 asleep, 1 its eyes are opening, 2 it looks */
export type Look = 0 | 1 | 2;

/** a place below the top that a piece fits into (Klassisch); `way` leads out of its open end */
interface Gap {
  at: THREE.Vector3;
  angle: number;
  way: THREE.Vector3;
  box: THREE.Box3;
}

interface Item {
  body: RAPIER.RigidBody | null;
  mesh: THREE.Object3D;
}

const round = (n: number) => Math.round(n * 1e4) / 1e4;
const ORBIT_START = 6;
/** a new night: how long one stone flies back, and by when the last one has taken off, in seconds */
const FLIGHT = 0.95;
const TAKE_OFF = 2;
/** how far away the camera starts */
const START = 31;
/** and how far above the horizon: low enough to see the castle wall and the sky */
const PITCH = 0.25;
/** how long the dragon looks, in seconds */
const LOOK = 2.2;
/** the ruin has to stand still this long before it is the next one's turn, or the end of the wait if it never quite does */
const STEADY = 1.4;
const PATIENCE = 12;

export interface Table {
  /** the newest state from the room, and what this browser is in it */
  update(game: View, role: Role, players: number): void;
  remote(p: number[], d: number, seq: number): void;
  /** this ruin comes next: it is made ready bit by bit */
  prepare(game: View): void;
  /** turn the piece in hand a step to the right (1) or the left (-1) (Klassisch) */
  /** the player has enough: once the ruin stands still the haul goes home */
  secure(): void;
  turn(way: 1 | -1): void;
  /** the dragon wakes and blows the ruin apart */
  wake(): void;
  /** Schatzjagd: what a piece brought goes into the chest */
  took(piece: number, points: number, find?: { find: drachenhort.Find; name: string; text: string }): void;
  /** the open haul belongs to its player now; `goal` is their place on the screen */
  secured(goal: () => DOMRect | undefined): void;
  /** the open haul is gone */
  lost(): void;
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
  const chest = createChest(skins, scene, camera, el);
  renderer.compile(chest.samples, camera, scene);
  /** the turn whose haul has already left the chest while its ruin is still on screen */
  let emptied = -1;

  // Klassisch: where the piece in the hand would come to lie
  const ghostFill = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false });
  const ghostEdge = new THREE.LineBasicMaterial({ color: '#ffd27a', toneMapped: false });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const ghost = new THREE.Mesh(box, ghostFill);
  ghost.add(new THREE.LineSegments(new THREE.EdgesGeometry(box), ghostEdge));
  ghost.visible = false;
  scene.add(ghost);
  /** the gaps it would fit into as well */
  const ghostMark = new THREE.LineBasicMaterial({ color: '#4dff86', transparent: true, toneMapped: false });
  const marks = Array.from({ length: 8 }, () => {
    const m = new THREE.LineSegments(new THREE.EdgesGeometry(box), ghostMark);
    m.visible = false;
    scene.add(m);
    return m;
  });

  let world: RAPIER.World | null = null;
  let pieces: drachenhort.Piece[] = [];
  let items: (Item | null)[] = [];
  /** only the treasure hunt has one: it sleeps on top of the ruin */
  let dragon: Dragon | null = null;
  /** what falls comes to rest on the chest and its stand; as long as nothing falls they are in nobody's way */
  let bumps: RAPIER.Collider[] = [];
  let bulk: RAPIER.Collider | null = null;
  const bump = (on: boolean) => {
    bumps.forEach((c) => c.setEnabled(on));
    if (!on && bulk) {
      world!.removeCollider(bulk, true);
      bulk = null;
    }
  };
  /** the dragon goes down with its ruin: from then on it takes up as much room as one sees */
  function crash() {
    bump(true);
    const body = items[pieces.findIndex((p) => p.kind === 'drache')]?.body;
    body?.setAngularDamping(2.5);
    if (body) bulk = world!.createCollider(RAPIER.ColliderDesc.roundCuboid(0.75, 0.85, 0.75, 0.2).setTranslation(0, 0.4, 0).setDensity(0.05).setFriction(0.8), body);
  }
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
  let placing: { i: number; target: THREE.Vector3; angle: number; gap: Gap | null } | null = null;
  let taken: number | null = null;
  /** `mark`: where everything was when it last moved */
  let settling: { time: number; calm: number; mark?: number[] } | null = null;
  /** the haul goes home as soon as the ruin stands */
  let securing = false;
  /** nobody has touched a stone since the turn began: whatever happens is not their fault */
  let touched = false;
  /** the dragon looked as the ruin gave way, and this piece was in the hand */
  let seen: { held: number } | null = null;
  let falling: number | null = null;
  /** the result of this turn is on its way */
  let done = false;
  /** Schatzjagd: the dragon dozes (0), its eyes are opening (1), it looks (2) */
  let look: Look = 0;
  let shownLook: Look = 0;
  /** seconds left of this state; asleep it only runs while a piece is in the hand */
  let lookIn = 8;
  /** how far the hand moved under its eyes */
  let moved = 0;
  /** Klassisch: gaps below the top that the piece in the hand would fit into */
  let gaps: Gap[] = [];
  /** the piece on its way from the hand to where it will lie */
  let laying: { i: number; path: THREE.CatmullRomCurve3; from: THREE.Quaternion; to: THREE.Quaternion; t: number; time: number } | null = null;
  /** the dragon has woken and blows the ruin apart: only for show, the night is already over */
  let rage: number | null = null;
  /** a new night: the stones rise from the rubble and find their places again, from the bottom to the top */
  let rising: { t: number; way: { path: THREE.CatmullRomCurve3; from: THREE.Quaternion; to: THREE.Quaternion; wait: number; grow: boolean; landed: boolean }[] } | null = null;
  let doing: Doing = 'idle';
  let sent: number[] = [];
  let sentLook: Look = 0;
  let sendIn = 0;
  const bot = { wait: 1.4, time: 0, from: new THREE.Vector3(), dir: new THREE.Vector3(), tries: 0, not: [] as number[], nerve: 0.15, desperate: false, asleep: false, seen: [] as number[] };
  const scrape = grinder();
  /** taken pieces on their way off the table */
  const flying: { mesh: THREE.Object3D; t: number; /** it falls to dust at once */ burst?: boolean }[] = [];
  const vanish = (item: Item) => {
    if (item.mesh.visible && !flying.some((f) => f.mesh === item.mesh)) flying.push({ mesh: item.mesh, t: 0 });
  };

  const working = () => role !== 'watch' && !!game && game.phase === 'play' && !done && !rising;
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

  function scrap(mesh: THREE.Object3D) {
    mesh.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) (m as THREE.Material).dispose();
    });
  }
  function clear() {
    rage = rising = null;
    heard.length = 0;
    flying.length = 0;
    for (const item of items) {
      if (!item) continue;
      scene.remove(item.mesh);
      scrap(item.mesh);
    }
    items = [];
    world?.free();
    world = null;
  }

  /** makes a ruin in small bites, so that it can also be done beside the game */
  function* assemble(g: View) {
    const world = createWorld(RAPIER);
    const pieces = drachenhort.layout(g.mode, g.seed);
    const bumps: RAPIER.Collider[] = [];
    let dragon: Dragon | null = null;
    if (g.mode === 'schatz') {
      const block = (shape: RAPIER.ColliderDesc, y: number) => bumps.push(world.createCollider(shape.setTranslation(CHEST.x, y, CHEST.z).setFriction(0.8)));
      block(RAPIER.ColliderDesc.cuboid(CHEST_HALF.x, CHEST_HALF.y, CHEST_HALF.z), CHEST.y + CHEST_HALF.y);
      block(RAPIER.ColliderDesc.cylinder(1, STAND.half), STAND.top - 1);
      block(RAPIER.ColliderDesc.cylinder(1, STAND.half + STAND.ledge), STAND.top - STAND.step - 1);
      bumps.forEach((c) => c.setEnabled(false));
    }
    const items: Item[] = [];
    for (const [i, piece] of pieces.entries()) {
      let mesh: THREE.Object3D;
      if (piece.kind === 'drache') {
        dragon = dragonMesh(dragonModel);
        mesh = dragon.group;
      } else mesh = pieceMesh(skins, piece, i);
      mesh.userData.piece = i;
      mesh.position.set(piece.pos.x, piece.pos.y, piece.pos.z);
      items.push({ mesh, body: addPiece(RAPIER, world, piece) });
      yield;
    }
    if (!g.poses)
      for (let i = 0; i < 1.5 / DT; i++) {
        world.step();
        yield;
      }
    return { world, pieces, items, dragon, bumps };
  }
  type Ruin = ReturnType<typeof assemble>;
  const whole = (r: Ruin) => {
    for (;;) {
      const step = r.next();
      if (step.done) return step.value;
    }
  };
  /** the next night's ruin, made while the last one still lies there */
  let ahead: { seed: number; ruin: Ruin; ready?: ReturnType<typeof whole> } | null = null;
  function workAhead() {
    if (!ahead || ahead.ready) return;
    const until = performance.now() + 2.5;
    while (performance.now() < until) {
      const step = ahead.ruin.next();
      if (step.done) return void (ahead.ready = step.value);
    }
  }
  function dropAhead() {
    if (!ahead) return;
    const r = ahead.ready ?? whole(ahead.ruin);
    ahead = null;
    r.items.forEach((item) => scrap(item.mesh));
    r.world.free();
  }

  function build(g: View) {
    const next = ahead?.seed === g.seed && !g.poses ? (ahead.ready ?? whole(ahead.ruin)) : null;
    if (next) ahead = null;
    else dropAhead();
    clear();
    chest.show(g.mode === 'schatz');
    chest.reset(g.haul);
    emptied = -1;
    bulk = null;
    ({ world, pieces, items, dragon, bumps } = next ?? whole(assemble(g)));
    items.forEach((item) => scene.add(item!.mesh));
    if (g.poses) load(g.poses);
    items.forEach((item, i) => item && setMesh(item.mesh, poses(), i));
  }

  /** the ruin of the next night is built out of what lies about; `rubble` is what was on screen until now */
  function rebuild(g: View) {
    const rubble = items.flatMap((item, i) => (item?.mesh.visible ? [{ kind: pieces[i]!.kind, at: item.mesh.position.clone(), turn: item.mesh.quaternion.clone() }] : []));
    build(g);
    const high = Math.max(...pieces.map((p) => p.pos.y));
    rising = {
      t: 0,
      way: items.map((item, i) => {
        const { mesh } = item!;
        const to = mesh.position.clone();
        const piece = pieces[i]!;
        const k = rubble.findIndex((r) => r.kind === piece.kind);
        const old = k < 0 ? undefined : rubble.splice(k, 1)[0]!;
        const a = i * 2.4;
        const at = old?.at ?? new THREE.Vector3(Math.cos(a) * 3.6, GROUND - 0.6, Math.sin(a) * 3.6);
        // out and up round the ruin, then down onto its place from above
        const out = new THREE.Vector3(at.x, 0, at.z);
        if (out.length() < 0.5) out.set(Math.cos(a), 0, Math.sin(a));
        const swing = out.normalize().applyAxisAngle(UP, 0.7).multiplyScalar(2.9);
        const path = new THREE.CatmullRomCurve3([at, new THREE.Vector3(swing.x, Math.max(at.y, to.y * 0.75) + 0.9, swing.z), new THREE.Vector3(to.x, to.y + 0.8, to.z), to], false, 'centripetal');
        const wait = piece.kind === 'drache' ? TAKE_OFF + 0.15 : 0.1 + (TAKE_OFF - 0.1) * (piece.pos.y / high) + (i % 4) * 0.035;
        const from = old?.turn ?? new THREE.Quaternion().setFromAxisAngle(UP, a);
        const flight = { path, from, to: mesh.quaternion.clone(), wait, grow: !old, landed: false };
        mesh.position.copy(at);
        mesh.quaternion.copy(from);
        if (!old) mesh.scale.setScalar(0.01);
        return flight;
      }),
    };
  }
  function rise(dt: number) {
    const r = rising!;
    r.t += dt;
    let left = 0;
    r.way.forEach((w, i) => {
      const mesh = items[i]!.mesh;
      const u = Math.min(1, Math.max(0, (r.t - w.wait) / FLIGHT));
      if (u < 1) left++;
      if (w.landed || u <= 0) return;
      const k = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2;
      mesh.position.copy(w.path.getPoint(k));
      mesh.quaternion.slerpQuaternions(w.from, w.to, Math.min(1, k * 1.25));
      if (w.grow) mesh.scale.setScalar(Math.min(1, 0.01 + u * 3));
      if (u < 1) return;
      w.landed = true;
      if (i % 3 === 0) hit(pieces[i]!.kind, 0.32, pieces[i]!.size.x * pieces[i]!.size.y * pieces[i]!.size.z);
    });
    if (left) return;
    rising = null;
    heard.length = 0;
    tell('idle');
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
    // it rests until somebody touches it
    items.forEach((item) => item?.body?.sleep());
    securing = touched = false;
    seen = null;
    before = g.poses ? list : poses();
    targets = [...before];
    sent = [...before];
    allowed = new Set(drachenhort.takable(g.mode, pieces, before, g.gone));
    grab = placing = laying = null;
    gaps = [];
    probed = taken = null;
    settling = null;
    falling = null;
    bump(false);
    done = false;
    look = sentLook = 0;
    moved = 0;
    // the more restless it is, the more often it looks
    if (!g.drawn) lookIn = 9;
    lookIn = Math.min(lookIn, 3 + Math.random() * (9 - g.wake * 0.05));
    Object.assign(bot, { wait: 1.4, time: 0, tries: 0, not: [], desperate: false, asleep: false });
    scrape.move(0);
    glow(null);
    tell(rising ? 'building' : 'idle');
  }

  /** the hand is off everything */
  function letGo() {
    if (grab) hold(items[grab.i]!.body!, false);
    grab = null;
    scrape.move(0);
    glow(null);
  }

  function update(g: View, next: Role, count: number) {
    const was = role;
    const old = game;
    role = next;
    players = count;
    if (old && old.seed !== g.seed && old.mode === g.mode && g.night > 1 && !document.hidden) {
      rebuild(g);
      game = g;
      begin(g);
    } else if (!old || old.seed !== g.seed || old.mode !== g.mode) {
      build(g);
      game = g;
      yaw = 0.7;
      begin(g);
    } else if (old.seq !== g.seq) {
      game = g;
      // the last night is over: the ruin stays as the dragon left it
      if (rage === null) begin(g);
    } else {
      game = g;
      // somebody has to take over (or the player on turn is back): start the turn afresh from the state
      if (was !== next && (was === 'watch' || next === 'watch')) begin(g);
    }
  }

  // ---------- the camera ----------

  let yaw = 0.7;
  let pitch = PITCH;
  /** while a piece is laid down it looks from further above, so the top of the ruin lies open to the hand */
  let raised = 0;
  let dist = START;
  let lookY = 3.2;
  const topOfRuin = () => Math.max(1, ...items.map((item, i) => (item && item.mesh.visible && pieces[i]!.layer >= 0 ? item.mesh.position.y : 0))) + 0.4;
  function aim(dt: number) {
    const wide = Math.max(1, 1.25 / camera.aspect);
    raised += ((placing && role === 'mine' ? Math.max(0, 0.45 - pitch) : 0) - raised) * Math.min(1, dt * 4);
    const tilt = pitch + raised;
    lookY += (topOfRuin() * 0.52 + 0.7 - lookY) * Math.min(1, dt * 2);
    // the ground trembles under the dragon
    const shake = rage === null ? 0 : Math.max(0, 1 - rage / 1.6) * 0.22;
    const sway = Math.sin(time * 47) * shake;
    camera.position.set(Math.sin(yaw) * Math.cos(tilt) * dist * wide + sway, lookY + Math.sin(tilt) * dist * wide + Math.sin(time * 61) * shake, Math.cos(yaw) * Math.cos(tilt) * dist * wide - sway);
    camera.lookAt(sway * 0.5, lookY, 0);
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
  /** the piece under the pointer, `free` if it may be pulled */
  function pieceAt(e: PointerEvent): { i: number; at: THREE.Vector3; free: boolean } | null {
    point(e);
    const hit = ray.intersectObjects(
      items.flatMap((item) => (item && item.mesh.visible ? [item.mesh] : [])),
      true,
    )[0];
    if (!hit) return null;
    let o: THREE.Object3D | null = hit.object;
    while (o && o.userData.piece === undefined) o = o.parent;
    const i = o?.userData.piece as number | undefined;
    return i !== undefined && items[i]?.body ? { i, at: hit.point, free: allowed.has(i) } : null;
  }
  function pick(e: PointerEvent) {
    const hit = pieceAt(e);
    return hit?.free ? hit : null;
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
    pulledOut(pieces[i]!.kind);
    const g = game!;
    if (g.mode === 'klassisch') {
      body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
      // in the air it touches nothing: on its way up it must not catch what is left standing
      body.collider(0).setSensor(true);
      items.forEach((item) => item?.body?.wakeUp());
      const p = pieces[i]!.size;
      // it arrives over the ruin lying the way the storey below it does not
      placing = { i, target: new THREE.Vector3(THREE.MathUtils.clamp(at.x, -1, 1), 0, THREE.MathUtils.clamp(at.z, -1, 1)), angle: p.x > p.z ? Math.PI / 2 : 0, gap: null };
      if (role === 'mine') gaps = findGaps(i);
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
    return { under, held: carried(i, x, under, z, angle), half: size.y / 2 };
  }

  /** does it lie safely there: what is under it reaches to both sides of its middle, however it is turned */
  function carried(i: number, x: number, under: number, z: number, angle: number) {
    const { x: w, z: d } = pieces[i]!.size;
    const spots: [number, number][] = [];
    for (let a = -3; a <= 3; a++) {
      for (let b = -3; b <= 3; b++) {
        const p = rotate(turned(angle), { x: (a * (w - 0.12)) / 6, y: 0, z: (b * (d - 0.12)) / 6 });
        if (supported(i, x + p.x, under, z + p.z)) spots.push([p.x, p.z]);
      }
    }
    return Array.from({ length: 16 }, (_, k) => (k * Math.PI) / 8).every((t) => spots.some(([px, pz]) => px * Math.cos(t) + pz * Math.sin(t) > 0.06));
  }

  /** is there something right under this spot */
  function supported(i: number, x: number, under: number, z: number) {
    return under > 0.1 && items.some((item, k) => {
      if (!item?.body || k === i) return false;
      const t = item.body.translation();
      const q = item.body.rotation();
      const top = t.y + reach(q, pieces[k]!.size).y;
      if (top < under - 0.05 || top > under + 0.3) return false;
      const at = rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, { x: x - t.x, y: under - t.y, z: z - t.z });
      return Math.abs(at.x) < pieces[k]!.size.x / 2 - 0.02 && Math.abs(at.z) < pieces[k]!.size.z / 2 - 0.02;
    });
  }

  /**
   * Where piece i would fit in below the top: beside other pieces with something lying over it, so it cannot come
   * down from above. It has to rest on something and be free to slide in from one end.
   */
  function findGaps(i: number): Gap[] {
    const body = items[i]!.body!;
    const { x: sx, y: sy, z: sz } = pieces[i]!.size;
    const long = Math.max(sx, sz);
    const wide = Math.min(sx, sz);
    const tops: number[] = [];
    let highest = 0;
    items.forEach((item, k) => {
      if (!item?.body || k === i) return;
      const y = item.body.translation().y;
      highest = Math.max(highest, y);
      const up = y + reach(item.body.rotation(), pieces[k]!.size).y;
      if (!tops.some((t) => Math.abs(t - up) < 0.04)) tops.push(up);
    });
    const shape = new RAPIER.Cuboid(sx / 2 - 0.03, sy / 2 - 0.035, sz / 2 - 0.03);
    const free = (x: number, y: number, z: number, q: THREE.Quaternion) => !world!.intersectionWithShape({ x, y, z }, q, shape, undefined, undefined, undefined, body);
    const out: Gap[] = [];
    for (const top of tops) {
      const y = top + sy / 2 + 0.004;
      if (y < highest - drachenhort.LAID + 0.3 || y > highest) continue;
      for (const alongX of [true, false]) {
        const angle = alongX === sx > sz ? 0 : QUARTER;
        const q = turned(angle);
        const at = (across: number, along: number) => (alongX ? { x: along, z: across } : { x: across, z: along });
        let run: number[] = [];
        for (let u = -FOOT + wide / 2; u <= FOOT - wide / 2 + 0.06; u += 0.05) {
          const p = at(u, 0);
          const over = () => world!.castShape({ x: p.x, y, z: p.z }, q, { x: 0, y: 1, z: 0 }, shape, 0, 3, true, undefined, undefined, undefined, body);
          const fits = u <= FOOT - wide / 2 + 0.001 && free(p.x, y, p.z, q) && carried(i, p.x, top, p.z, angle) && over();
          if (fits) run.push(u);
          else if (run.length) {
            const mid = run[Math.floor(run.length / 2)]!;
            run = [];
            const way = [1, -1].find((s) => [0.25, 0.5, 0.75, 1].every((k) => {
              const o = at(mid, s * k * (long + 0.2));
              return free(o.x, y, o.z, q);
            }));
            if (!way) continue;
            const p = at(mid, 0);
            const o = at(0, way * (long + 0.6));
            const half = new THREE.Vector3(alongX ? long / 2 : wide / 2, sy / 2, alongX ? wide / 2 : long / 2);
            const centre = new THREE.Vector3(p.x, y, p.z);
            out.push({ at: centre, angle, way: new THREE.Vector3(o.x, 0, o.z), box: new THREE.Box3(centre.clone().sub(half), centre.clone().add(half)) });
          }
        }
      }
    }
    return out;
  }

  /** the gap the mouse points at, if nothing stands in front of it */
  function gapAt(): Gap | null {
    let best: { gap: Gap; far: number } | null = null;
    for (const gap of gaps) {
      const hit = ray.ray.intersectBox(gap.box, new THREE.Vector3());
      const far = hit ? hit.distanceTo(ray.ray.origin) : Infinity;
      if (far < (best?.far ?? Infinity)) best = { gap, far };
    }
    if (!best) return null;
    const solid = ray.intersectObjects(items.flatMap((item, k) => (item?.body && k !== placing?.i ? [item.mesh] : [])), true)[0];
    return solid && solid.distance < best.far - 0.08 ? null : best.gap;
  }

  /** the piece goes from the hand to its place: straight down onto whatever lies there, or round and into a gap from its open end */
  function drop() {
    if (!placing) return;
    const { i, target, gap } = placing;
    const angle = gap ? gap.angle : settled(placing.angle);
    const body = items[i]!.body!;
    const { under, held, half } = landing(i, target.x, target.z, angle);
    // over thin air it stays in the hand
    if (!gap && !held && role === 'mine') return refuse();
    const t = body.translation();
    const from = new THREE.Vector3(t.x, t.y, t.z);
    const to = gap ? gap.at.clone() : new THREE.Vector3(target.x, under + half + 0.02, target.z);
    const points = [from, to];
    if (gap) {
      const out = to.clone().add(gap.way);
      points.splice(1, 0, out.clone().setY(from.y), out.clone().lerp(to, 0.12));
    }
    const r = body.rotation();
    laying = { i, path: new THREE.CatmullRomCurve3(points, false, 'centripetal'), from: new THREE.Quaternion(r.x, r.y, r.z, r.w), to: turned(angle), t: 0, time: gap ? 1.15 : 0.26 };
    placing = null;
    gaps = [];
    taken = i;
    tell('settling');
  }

  /** it has arrived: from here on the physics has it */
  function laid() {
    const { i, path, to } = laying!;
    const body = items[i]!.body!;
    const end = path.getPoint(1);
    laying = null;
    body.collider(0).setSensor(false);
    body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    body.setTranslation(end, true);
    body.setRotation(to, true);
    body.setLinvel({ x: 0, y: -0.6, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    settling = { time: 0, calm: 0 };
    setDown(pieces[i]!.kind, under(i, end));
  }

  /** what the piece came to lie on */
  function under(i: number, at: THREE.Vector3): drachenhort.Kind {
    let best: drachenhort.Kind = 'stein';
    let y = -1;
    items.forEach((item, k) => {
      const t = item?.body?.translation();
      if (!t || k === i || t.y > at.y - 0.2 || t.y < y || Math.hypot(t.x - at.x, t.z - at.z) > 1.6) return;
      y = t.y;
      best = pieces[k]!.kind;
    });
    return best;
  }

  function showGhost() {
    ghost.visible = !!placing && role === 'mine';
    marks.forEach((m, k) => {
      const gap = ghost.visible && placing!.gap !== gaps[k] ? gaps[k] : undefined;
      m.visible = !!gap;
      if (!gap) return;
      gap.box.getCenter(m.position);
      gap.box.getSize(m.scale);
    });
    ghostMark.opacity = 0.7 + Math.sin(time * 4) * 0.3;
    if (!placing || role !== 'mine') return;
    if (placing.gap) {
      const { size } = pieces[placing.i]!;
      ghost.position.copy(placing.gap.at);
      ghost.quaternion.copy(turned(placing.gap.angle));
      ghost.scale.set(size.x, size.y, size.z);
      ghostFill.color.set('#4dff86');
      ghostEdge.color.copy(ghostFill.color);
      return;
    }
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
  const mine = () => role === 'mine' && working() && falling === null && !settling && !laying;
  const onDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId);
    if (e.button === 0 && mine() && !placing) {
      const hit = pick(e);
      if (hit) {
        const body = items[hit.i]!.body!;
        const t = body.translation();
        const q = body.rotation();
        const local = rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, { x: hit.at.x - t.x, y: hit.at.y - t.y, z: hit.at.z - t.z });
        touched = true;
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
        pitch = THREE.MathUtils.clamp(pitch + (e.clientY - press.lastY) * 0.005, 0.05, 1.2);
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
      placing.gap = gapAt();
      return;
    }
    const hit = mine() ? pick(e) : null;
    glow(hit?.i ?? null);
    canvas.style.cursor = hit ? 'grab' : '';
  };
  const onUp = (e: PointerEvent) => {
    const p = press;
    press = null;
    canvas.style.cursor = '';
    if (grab && role === 'mine') return release();
    if (!p || p.orbit || role !== 'mine') return;
    if (!placing) {
      // a click on a piece that has to stay
      if (e.type === 'pointerup' && p.button === 0 && mine() && pieceAt(e)?.free === false) refuse();
      return;
    }
    if (p.button === 2) quarterTurn();
    else drop();
  };
  const onWheel = (e: WheelEvent) => {
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : 1);
    if (placing && role === 'mine') return turnBy(px * 0.0022);
    dist = THREE.MathUtils.clamp(dist + px * 0.014, 13, 36);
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
    if (settling || laying || falling !== null) return;
    // under the dragon's eyes a bot holds still too, unless it was not paying attention
    if (look && !bot.asleep) return;
    if (placing) {
      bot.time += dt;
      placing.target.lerp(bot.from, Math.min(1, dt * 3));
      if (bot.time > 1.5) drop();
      return;
    }
    if (!grab) {
      bot.wait -= dt;
      if (bot.wait > 0) return;
      const rng = { int: (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1)), shuffle: <T,>(a: T[]) => [...a] };
      if (!drachenhort.botDares(g, rng)) {
        done = true;
        hooks.onSecure(g.seq);
        return;
      }
      const choice = drachenhort.botPick({ ...g, poses: before }, rng, bot.not);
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
      touched = true;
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

  /** now and then the dragon opens its eyes: whoever moves then is caught */
  function looks(next: Look) {
    look = next;
    if (next === 1) growl();
    if (next === 2) stare();
  }
  function watchHand(dt: number) {
    if (!dragon || falling !== null || settling) return;
    if (look || grab) lookIn -= dt;
    if (look === 2 && grab && role === 'mine' && lookIn < LOOK - 0.3) moved += grab.target.distanceTo(grab.last);
    if (look === 2 && bot.asleep && lookIn < LOOK - 0.5) moved = 1;
    if (moved > 0.3) return caught();
    if (lookIn > 0) return;
    moved = 0;
    if (look === 0) {
      bot.asleep = role === 'bot' && Math.random() < 0.07;
      looks(1);
      lookIn = 0.95;
    } else if (look === 1) {
      looks(2);
      lookIn = LOOK;
    } else {
      looks(0);
      bot.asleep = false;
      lookIn = 5 + Math.random() * (9 - game!.wake * 0.05);
    }
  }

  /** the night is over because the dragon woke: it beats its wings and the ruin flies apart */
  function wake() {
    if (rage !== null || !world) return;
    if (rising) rise(9);
    letGo();
    done = true;
    placing = laying = null;
    look = 0;
    if (role === 'watch') load(items.flatMap((item, i) => (item ? [...item.mesh.position.toArray(), ...item.mesh.quaternion.toArray()] : targets.slice(i * POSE, i * POSE + POSE))));
    rage = 0;
    crash();
    roar();
  }
  /** the pieces lose their hold on each other and are pushed apart, or half of the ruin would stay up */
  function burst(strength: number) {
    items.forEach((item, i) => {
      // the ground goes from under the dragon: it comes down with the stones instead of being flung away
      if (!item?.body || pieces[i]!.kind === 'drache') return;
      const t = item.body.translation();
      const m = item.body.mass() * strength;
      item.body.collider(0).setFriction(0.08);
      const a = Math.atan2(t.z, t.x) + (Math.random() - 0.5) * 1.6;
      const force = m * (4.6 + t.y * 0.3) * (0.7 + Math.random() * 0.6);
      item.body.applyImpulse({ x: Math.cos(a) * force, y: m * Math.random() * 3, z: Math.sin(a) * force }, true);
      item.body.applyTorqueImpulse({ x: (Math.random() - 0.5) * m, y: (Math.random() - 0.5) * m, z: (Math.random() - 0.5) * m }, true);
    });
  }
  const settleDown = () => items.forEach((item) => item?.body?.collider(0).setFriction(GRIP));
  function storm(dt: number) {
    const was = rage!;
    rage = was + dt;
    if (was < 0.55 && rage >= 0.55) {
      rumble();
      burst(1);
    }
    if (was < 1.5 && rage >= 1.5) settleDown();
    owed += dt;
    while (owed >= DT) {
      world!.step();
      owed -= DT;
    }
    items.forEach((item) => {
      if (!item?.body) return;
      item.mesh.position.copy(item.body.translation() as THREE.Vector3);
      item.mesh.quaternion.copy(item.body.rotation() as THREE.Quaternion);
    });
  }

  let tumbled = -1;
  /** every stone is heard: what stops dead knocks, what slides out of the ruin grinds */
  const heard: { p: THREE.Vector3; v: THREE.Vector3 }[] = [];
  function listen(dt: number) {
    const loose = grab?.i ?? placing?.i ?? laying?.i;
    let slide = 0;
    let dropping = 0;
    let kind: drachenhort.Kind = 'stein';
    items.forEach((item, i) => {
      if (!item) return;
      const h = (heard[i] ??= { p: item.mesh.position.clone(), v: new THREE.Vector3() });
      const v = item.mesh.position.clone().sub(h.p).divideScalar(dt);
      h.p.copy(item.mesh.position);
      const free = placing?.i === i || (laying?.i === i && laying.t < 0.55);
      const was = h.v.length();
      if (item.body && v.y < -3) dropping++;
      const jolt = h.v.distanceTo(v);
      if (!free && item.body && was > 0.9 && was < 40 && jolt > 0.9 && v.length() < was) hit(pieces[i]!.kind, Math.min(1, jolt / 9), pieces[i]!.size.x * pieces[i]!.size.y * pieces[i]!.size.z);
      h.v.copy(v);
      // sideways and not falling: it grinds along its neighbours
      const flat = Math.hypot(v.x, v.z);
      if (item.body && !free && rage === null && falling === null && flat > slide && Math.abs(v.y) < 0.8 && (role !== 'watch' || flat < 12) && (loose === undefined || loose === i)) {
        slide = flat;
        kind = pieces[i]!.kind;
      }
    });
    scrape.move(slide > 0.05 ? slide : 0, kind);
    // somebody else's ruin comes down
    if (role === 'watch' && dropping > 5 && tumbled !== game!.seq) {
      tumbled = game!.seq;
      if (rage === null) rumble();
    }
  }

  function caught() {
    const held = grab?.i ?? probed;
    letGo();
    done = true;
    const list = poses();
    targets = [...before];
    look = 0;
    hooks.onCaught(game!.seq, list, held);
  }

  function finish() {
    const g = game!;
    const list = poses();
    const piece = taken;
    if (falling !== null && !drachenhort.collapsed('schatz', pieces, before, list, g.gone, piece ?? probed)) {
      // it only wobbled
      falling = null;
      seen = null;
      bump(false);
      if (settling) settling = { time: 0, calm: 0 };
      tell(settling ? 'settling' : 'idle');
      return;
    }
    done = true;
    targets = list;
    if (seen) hooks.onCaught(g.seq, list, seen.held);
    else if (securing && falling === null) hooks.onSecure(g.seq);
    else hooks.onSettle(g.seq, list, piece);
  }

  function work(dt: number) {
    const g = game!;
    if (role === 'bot') botStep(dt);
    watchHand(dt);
    if (done) return;
    if (turning) turnBy(turning * dt * 1.9);
    if (grab) grab.last.copy(grab.target);

    owed += dt;
    const h = placing ? placeHeight() : 0;
    while (owed >= DT) {
      if (grab) pull(items[grab.i]!.body!, grab.local, grab.target);
      if (laying) {
        laying.t = Math.min(1, laying.t + DT / laying.time);
        const k = laying.t * laying.t * (3 - 2 * laying.t);
        const body = items[laying.i]!.body!;
        body.setNextKinematicTranslation(laying.path.getPoint(k));
        body.setNextKinematicRotation(laying.from.clone().slerp(laying.to, Math.min(1, k * 2)));
        if (laying.t === 1) laid();
      }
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
    if (probed !== null && !grab && !laying && falling === null && !settling && items[probed]?.body && isOut(items[probed]!.body!, pieces[probed]!.size)) {
      const t = items[probed]!.body!.translation();
      take(probed, new THREE.Vector3(t.x, t.y, t.z));
    }

    if (falling === null) {
      const inHand = grab?.i ?? placing?.i ?? probed ?? taken;
      if (drachenhort.collapsed('schatz', pieces, before, poses(), g.gone, inHand)) {
        if (!touched) return begin(g);
        falling = 0;
        if (look === 2 && grab) seen = { held: grab.i };
        crash();
        if (grab) {
          hold(items[grab.i]!.body!, false);
          grab = null;
          scrape.move(0);
        }
        const aloft = placing?.i ?? laying?.i;
        if (aloft !== undefined) {
          items[aloft]!.body!.collider(0).setSensor(false);
          items[aloft]!.body!.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
          taken = aloft;
          placing = laying = null;
          gaps = [];
        }
        // where the dragon sits, everything comes down with it
        if (g.mode === 'schatz') burst(0.6);
        glow(null);
        tell(seen ? 'caught' : 'falling');
        rumble();
      }
    }
    if (falling !== null) {
      if (falling < 1.2 && falling + dt >= 1.2) settleDown();
      falling += dt;
      if (falling > 2.8 && !done) finish();
    } else if (settling) {
      settling.time += dt;
      // measured against where it was, not by its speed: a ruin that tips over starts very slowly
      const now = poses();
      const { mark } = settling;
      if (!mark || now.some((n, k) => Math.abs(n - mark[k]!) > (k % POSE < 3 ? 0.012 : 0.005))) {
        settling.mark = now;
        settling.calm = 0;
      } else settling.calm += dt;
      if (settling.calm > STEADY || settling.time > PATIENCE) finish();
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
    if (!out.length && look === sentLook) return;
    // the host passes this on to every other player: slower with a full table
    sendIn = Math.max(0.1, 0.04 * players);
    sentLook = look;
    hooks.onMove(out, look, game!.seq);
  }

  function remote(p: number[], d: number, seq: number) {
    if (role !== 'watch' || !game || seq !== game.seq) return;
    for (let k = 0; k + 7 < p.length; k += 8) {
      const i = p[k]!;
      if (!items[i]) continue;
      const o = i * POSE;
      targets.splice(o, POSE, ...p.slice(k + 1, k + 8));
    }
    if (d !== look) looks(d as Look);
  }

  let owed = 0;
  let last = performance.now();
  let time = 0;
  // a hidden or covered tab draws no frames, and a bot's turn would freeze for everybody: a worker keeps the
  // stones moving until frames come back
  const tickerUrl = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }));
  const ticker = new Worker(tickerUrl);
  ticker.onmessage = () => {
    if (document.hidden && world && rising) rise(9);
    if (performance.now() - last > 250 && world && working()) work(0.05);
  };

  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (dt <= 0) return;
    time += dt;
    workAhead();
    if (game && world) {
      if (rising) rise(dt);
      else if (working()) work(dt);
      else {
        const ease = 1 - Math.exp(-dt * 14);
        items.forEach((item, i) => item?.body && setMesh(item.mesh, targets, i, ease));
      }
      if (rage !== null) storm(dt);
      if (!rising) listen(dt);
      // the more restless it is, the less it sleeps
      const open = rage !== null || falling !== null || look === 2 ? 1 : look === 1 ? 0.55 : 0.1 + game.wake * 0.002;
      dragon?.update(open, time, dt, (rage ?? falling ?? 9) < 1.6);
      if (look !== shownLook) hooks.onLook((shownLook = look));
    }
    for (let k = flying.length - 1; k >= 0; k--) {
      const f = flying[k]!;
      f.t += f.burst ? dt * 4 : dt;
      if (!f.burst) f.mesh.position.y += dt * 3.5 * f.t;
      f.mesh.scale.setScalar(Math.max(0.01, 1 - (f.t / 0.7) ** 2));
      if (f.t < 0.7) continue;
      f.mesh.visible = false;
      flying.splice(k, 1);
    }
    showGhost();
    aim(dt);
    flicker(time, camera.position);
    camera.updateMatrixWorld();
    if (game) chest.step(dt, time, role === 'mine' ? 'offene Beute' : `offen bei ${game.players[game.current]!.name}`, emptied === game.seq || falling !== null || rage !== null ? null : game.haul);
    renderer.render(scene, camera);
  });

  return {
    update,
    prepare(g) {
      if (g.seed === game?.seed || g.seed === ahead?.seed) return;
      dropAhead();
      ahead = { seed: g.seed, ruin: assemble(g) };
    },
    remote,
    took(piece, points, find) {
      const mesh = items[piece]?.mesh;
      if (!mesh) return;
      const k = flying.findIndex((f) => f.mesh === mesh);
      if (k >= 0) flying.splice(k, 1);
      const at = mesh.position.clone();
      flying.push({ mesh, t: 0, burst: true });
      if (find) chest.find(at, find.find, find, points);
      else chest.coins(at, pieces[piece]!.kind, points);
    },
    secured(goal) {
      emptied = game?.seq ?? -1;
      chest.secure(goal);
    },
    lost() {
      emptied = game?.seq ?? -1;
      chest.lose();
    },
    secure() {
      if (!mine() || grab || placing) return;
      if (!touched) return hooks.onSecure(game!.seq);
      securing = true;
      settling = { time: 0, calm: 0 };
      tell('settling');
    },
    turn: (way) => turnBy((way * Math.PI) / 12),
    wake,
    restart() {
      if (!game) return;
      // the ruin may be half taken apart: build it again as the state has it
      build(game);
      begin(game);
    },
    resetCamera() {
      yaw = 0.7;
      pitch = PITCH;
      dist = START;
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
      chest.dispose();
      dropAhead();
      clear();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.LineSegments) o.geometry.dispose();
      });
      ghostFill.dispose();
      ghostEdge.dispose();
      ghostMark.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
