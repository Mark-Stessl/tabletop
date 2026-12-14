import { Paper, Token } from './Materials';
import actions from '../../ui/pecunia/actions.jpg';
import { useEffect, useMemo, useRef, useLayoutEffect, useState } from 'react';
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber';
import * as T from 'three';
import { pecunia as P } from '@tabletop/shared';
import { Box, paint, Tavern } from './Tavern';

import { printGuest } from './printGuest';
import { paintCard } from './cardFace';
import { FLIGHT_TIME, handSpot, SHUFFLE_TIME } from './deal';
import { portrait } from './guests';
type Props = {
  game: P.View;
  me: number;
  focus: number;
  top: boolean;
  reset: number;
  action?: P.Trick;
  peek: (g: P.Guest | P.Trick) => void;
  inspect: (i: number) => void;
  select: (id: string) => void;
  high: string[];
  picked: string[];
  onReady?: () => void;
};
/** tells the loading screen that the table has drawn a few frames */
function Ready({ onReady }: { onReady?: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    if (++frames.current === 3) onReady?.();
  });
  return null;
}
import {
  type Seat,
  type Location,
  world,
  positions,
  origin,
  payouts,
  seatX,
  reduced,
  flightLean,
  markerProgress,
  shortest,
  smooth,
} from './motion';
const spots: Seat[] = [
  [-2.5, 3.16, 0],
  [-6.73, 0, -Math.PI / 2],
  [-2.5, -3.16, Math.PI],
  [2.5, -3.16, Math.PI],
  [6.73, 0, Math.PI / 2],
  [2.5, 3.16, 0],
  // only for two players: face to face in the middle
  [0, 3.16, 0],
  [0, -3.16, Math.PI],
];
const layouts = [
  [6, 7],
  [0, 2, 4],
  [0, 2, 3, 5],
  [0, 1, 2, 3, 4],
  [0, 1, 2, 3, 4, 5],
];
function Rig({ spot, top, reset }: { spot: Seat; top: boolean; reset: number }) {
  const { camera, gl, size } = useThree();
  const offset = useRef([0, 0, 0]),
    start = useRef(true);
  const glide = useRef<{ t: number; pos: T.Vector3; rot: T.Quaternion } | null>(null);
  useEffect(() => {
    offset.current = [0, 0, 0];
    if (!start.current) glide.current = { t: 0, pos: camera.position.clone(), rot: camera.quaternion.clone() };
  }, [spot, top, reset]);
  useEffect(() => {
    const el = gl.domElement;
    let touch: number | undefined;
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'touch') touch = e.pointerId;
    };
    const up = () => {
      touch = undefined;
    };
    const move = (e: PointerEvent) => {
      if ((e.buttons !== 2 && touch !== e.pointerId) || top) return;
      const o = offset.current;
      o[0] -= e.movementX * 0.005;
      o[1] = T.MathUtils.clamp(o[1] - e.movementY * 0.005, -0.7, 1.22);
    };
    const zoom = (e: WheelEvent) => {
      e.preventDefault();
      offset.current[2] = T.MathUtils.clamp(offset.current[2] + e.deltaY * 0.0005, -0.35, 0.4);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointermove', move);
    el.addEventListener('wheel', zoom, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('wheel', zoom);
    };
  }, [gl, top]);
  const dest = useMemo(() => new T.Vector3(), []),
    rot = useMemo(() => new T.Quaternion(), []);
  useFrame((_, dt) => {
    const [x, z, r] = spot,
      [yaw, pitch, zoom] = offset.current;
    const aspect = size.width / size.height,
      scale = Math.max(1, 1.31 / aspect) * (1 + zoom);
    const a =
      start.current || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.exp(-dt * 8);
    start.current = false;
    const reach = Math.min(4.05, 2.95 * scale);
    const height = Math.sqrt((2.46 ** 2 + 2.95 ** 2) * scale ** 2 - reach ** 2);
    // Reserve room below the front edge of the queue for the hand and the narrow-screen inspector.
    const short = size.height <= 540;
    const portrait = !short && aspect <= 1.05;
    const reserved = short
      ? 72
      : portrait
        ? size.height < 740
          ? 204
          : 255
        : Math.max(140, size.height * 0.17 + 30);
    const bottom = Math.max(0.56, 1 - reserved / size.height);
    const queueAngle = Math.atan2(height - 0.05, reach - 1.425);
    const maxDrop = Math.atan((2 * bottom - 1) * Math.tan((33 * Math.PI) / 180));
    const tilt = Math.max(Math.atan2(height, reach) - 0.133, queueAngle - maxDrop);
    if (top) dest.set(0, Math.max(11.9, 14 / aspect) * (1 + zoom), 0);
    else dest.set(x + Math.sin(r) * reach, height, z + Math.cos(r) * reach);
    rot.setFromEuler(new T.Euler(top ? -Math.PI / 2 : -tilt + pitch, top ? 0 : r + yaw, 0, 'YXZ'));
    const g = glide.current;
    if (g && !reduced()) {
      g.t = Math.min(1, g.t + Math.min(dt, 0.05) / 1.25);
      // ease in and out
      const e = g.t * g.t * g.t * (g.t * (g.t * 6 - 15) + 10);
      camera.position.lerpVectors(g.pos, dest, e);
      camera.quaternion.slerpQuaternions(g.rot, rot, e);
      if (g.t === 1) glide.current = null;
    } else {
      camera.position.lerp(dest, a);
      camera.quaternion.slerp(rot, a);
    }
  });
  return null;
}
function Tile({
  guest,
  back,
  label,
  action,
  count = 1,
  active = false,
}: {
  guest?: P.Guest;
  back?: string;
  label?: string;
  action?: P.Trick;
  count?: number;
  active?: boolean;
}) {
  const symbols = useLoader(T.TextureLoader, actions).image as HTMLImageElement;
  const atlas = useLoader(T.TextureLoader, portrait()).image as HTMLImageElement;
  const map = useMemo(
    () =>
      paint(480, 640, (c) => {
        c.scale(2, 2);
        if (guest) {
          printGuest(c, guest, atlas, active);
          return;
        }
        paintCard(c, symbols, { back, label, action, active });
      }),
    [symbols, action, atlas, guest?.id, guest?.time, guest?.fee, guest?.group, back, label, active],
  );
  useEffect(() => () => map.dispose(), [map]);
  return <Paper map={map} count={count} />;
}
// Keep the physical counters clear of both printed seals and the type line.
function markerOffset(index: number) {
  return { x: -0.32, y: 0.028 + Math.floor(index / 4) * 0.045, z: -0.111 + (index % 4) * 0.135 };
}
function Disc({
  x,
  y,
  z,
  gold = false,
  origin,
  delay = 0,
}: {
  x: number;
  y: number;
  z: number;
  gold?: boolean;
  origin?: number;
  delay?: number;
}) {
  const ref = useRef<T.Group>(null);
  const progress = useRef(origin === undefined ? 1 : -delay);
  useFrame((_, dt) => {
    if (progress.current === 1) return;
    const t = (progress.current = reduced() ? 1 : Math.min(1, progress.current + Math.min(dt, 0.092) / 0.56));
    const object = ref.current!;
    object.visible = t >= 0;
    if (t < 0) return;
    const landing = Math.min(1, t / 0.78),
      bounce = Math.max(0, (t - 0.78) / 0.22);
    const arc = 4 * landing * (1 - landing),
      u = smooth(landing);
    object.position.set(
      T.MathUtils.lerp(origin!, x, u),
      T.MathUtils.lerp(0.32, y, landing) +
        0.086 * Math.abs(Math.sin(bounce * 2 * Math.PI)) * (1 - bounce) +
        arc * (0.54 + 0.12 * delay),
      T.MathUtils.lerp(-0.72, z, u) + arc * 0.13,
    );
    object.rotation.x =
      t === 1 ? 0 : landing * Math.PI * 2 + 0.14 * Math.sin(bounce * Math.PI * 2) * (1 - bounce);
    object.rotation.z = arc * 0.34;
  });
  return (
    <group ref={ref} visible={origin === undefined || reduced()} position={[x, y, z]}>
      <Token gold={gold} />
    </group>
  );
}
function Piece({
  at,
  source,
  peek,
  active,
  choose,
  leaving = false,
}: {
  at: Location;
  peek: Props['peek'];
  source?: ReturnType<typeof origin>;
  active: boolean;
  choose: () => void;
  leaving?: boolean;
}) {
  const ref = useRef<T.Group>(null),
    over = useRef(false);
  const { guest: g, x, y, z, yaw, slot, order } = at;
  const start = useRef(source?.pose ?? at);
  const counters = useRef<T.Group>(null);
  const markerClock = useRef<number | null>(null);
  const flight = useRef({ age: 1, duration: 1, height: 0, turn: 0, delay: 0 });
  useLayoutEffect(() => {
    const obj = ref.current!;
    const placing = source?.kind === 'place';
    if (placing && !reduced()) {
      markerClock.current = -1;
      if (counters.current) counters.current.visible = false;
    }
    if (!counters.current) markerClock.current = null;
    const prev = (start.current = source
      ? source.pose
      : {
          x: obj.position.x,
          y: obj.position.y,
          z: obj.position.z,
          yaw: obj.rotation.y,
        });
    const distance = Math.hypot(x - prev.x, z - prev.z);
    const deal = source?.kind === 'deal';
    flight.current = {
      age: reduced() || distance < 0.001 ? 1 : 0,
      duration:
        source?.kind === 'exchange'
          ? 1.5
          : source?.kind === 'slide'
            ? 0.85
            : placing
              ? 0.58
              : distance > 3
                ? 0.72
                : 0.55,
      height:
        source?.kind === 'slide'
          ? distance > 1
            ? 0.235
            : 0.038
          : source?.kind === 'exchange'
            ? at.owner > source.pose.owner
              ? 1.25
              : 0.89
            : placing
              ? 0.34
              : Math.min(1.05, 0.14 + distance * 0.19),
      turn: shortest(prev.yaw, yaw),
      delay: deal ? 0.49 + 0.045 * order : at.owner === -2 ? 0.07 : slot < 0 ? 0.12 : 0,
    };
  }, [x, y, z, yaw]);
  useFrame((_, dt) => {
    const obj = ref.current!,
      f = flight.current,
      prev = start.current;
    dt = Math.min(0.103, dt);
    f.delay -= dt;
    if (!leaving) obj.visible = f.age === 1 || f.delay <= 0 || source?.kind !== 'deal';
    if (f.delay < 0) f.age = Math.min(1, f.age + dt / f.duration);
    const t = f.age,
      // smoother than smoothstep: no jolt at the start or the landing
      u = t * t * t * (t * (t * 6 - 15) + 10),
      lift = 4 * t * (1 - t);
    const lean = flightLean(lift, f.height, g.id);
    obj.position.x = T.MathUtils.lerp(prev.x, x, u);
    obj.position.z = T.MathUtils.lerp(prev.z, z, u);
    if (t < 1) obj.position.y = T.MathUtils.lerp(prev.y, y, u) + lift * f.height;
    else
      obj.position.y =
        reduced() || leaving || markerClock.current !== null
          ? y
          : T.MathUtils.damp(
              obj.position.y,
              y + (over.current && !leaving ? 0.092 : active ? 0.045 : 0),
              22,
              dt,
            );
    obj.rotation.set(-lean, prev.yaw + f.turn * u, lean * (g.id % 2 ? 1 : -1) * 0.52, 'YXZ');
    // Only advance after the actual flight finishes. A later game snapshot may
    // arrive before touchdown, so use the piece's own clock instead of game.seq.
    const group = counters.current;
    if (group && markerClock.current !== null) {
      group.visible = t === 1;
      if (t === 1) {
        const elapsed = reduced() ? Infinity : markerClock.current < 0 ? 0 : markerClock.current + dt;
        markerClock.current = elapsed;
        group.children.forEach((disc, i) => {
          const progress = markerProgress(elapsed, i);
          disc.visible = progress > 0;
          disc.position.y = markerOffset(i).y + 0.16 * (1 - progress) ** 2;
        });
        if (markerProgress(elapsed, group.children.length - 1) === 1) markerClock.current = null;
      }
    }
    if (leaving && t === 1) obj.visible = at.owner === -2;
  });
  return (
    <group
      ref={ref}
      position={useMemo<[number, number, number]>(
        () => [start.current.x, start.current.y, start.current.z],
        [],
      )}
      rotation-y={useMemo(() => start.current.yaw, [])}
      onPointerOver={(e) => {
        if (leaving || e.buttons || e.pointerType === 'touch') return;
        e.stopPropagation();
        over.current = true;
      }}
      onPointerOut={() => {
        over.current = false;
      }}
      onClick={(e) => {
        if (!leaving && e.button === 0 && e.delta < 6) {
          e.stopPropagation();
          peek(g);
          choose();
        }
      }}
    >
      <group position-y={0.004}>
        <Tile guest={g} />
        {active && !leaving && <Glow />}
      </group>
      {slot >= 0 && !leaving && (
        <group ref={counters}>
          {Array.from({ length: g.left }, (_, i) => {
            const m = markerOffset(i);
            return (
              <group key={i} position={[m.x, m.y, m.z]}>
                <Token gold={false} />
              </group>
            );
          })}
        </group>
      )}
    </group>
  );
}
/** another player's action cards: only the backs, so you see how many they hold */
function HandBacks({ count: held, seat, wait }: { count: number; seat: Seat; wait: number }) {
  const [x, z, r] = seat;
  const [count, set] = useState(held);
  useEffect(() => {
    if (held <= count || reduced()) return set(held);
    const t = setTimeout(() => set(held), wait * 1000);
    return () => clearTimeout(t);
  }, [held]);
  const step = Math.min(0.4, 2.4 / Math.max(1, count - 1));
  return (
    <group position={[x, 0, z]} rotation-y={r}>
      {Array.from({ length: count }, (_, i) => {
        const off = i - (count - 1) / 2;
        return (
          <group key={i} position={[off * step, 0.03 + i * 0.008, -2.14 + Math.abs(off) * 0.022]} rotation-y={-off * 0.09} scale={0.6}>
            <Tile back="#86201b" label="AKTION" />
          </group>
        );
      })}
    </group>
  );
}
/** a thin, softly pulsing gold outline around a card that can be picked */
function Glow() {
  const ref = useRef<T.Mesh>(null);
  const ring = useMemo(() => {
    const box = (s: T.Shape | T.Path, x: number, z: number, r: number) => {
      s.moveTo(-x + r, -z);
      s.lineTo(x - r, -z);
      s.quadraticCurveTo(x, -z, x, -z + r);
      s.lineTo(x, z - r);
      s.quadraticCurveTo(x, z, x - r, z);
      s.lineTo(-x + r, z);
      s.quadraticCurveTo(-x, z, -x, z - r);
      s.lineTo(-x, -z + r);
      s.quadraticCurveTo(-x, -z, -x + r, -z);
    };
    const shape = new T.Shape(),
      hole = new T.Path();
    box(shape, 0.428, 0.563, 0.066);
    box(hole, 0.406, 0.541, 0.05);
    shape.holes.push(hole);
    return new T.ShapeGeometry(shape, 6);
  }, []);
  useEffect(() => () => ring.dispose(), [ring]);
  useFrame(({ clock }) => {
    (ref.current!.material as T.MeshBasicMaterial).opacity = reduced() ? 0.9 : 0.65 + (Math.sin(clock.elapsedTime * 4) + 1) * 0.175;
  });
  return (
    <mesh ref={ref} geometry={ring} position-y={0.001} rotation-x={-Math.PI / 2}>
      <meshBasicMaterial color="#ffd86b" transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
// Keep card identity across seats and queues. Local coordinates would teleport on reparenting.
function Cards({ props, places, before }: { props: Props; places: Seat[]; before?: P.View }) {
  const { game, me, select, high, picked } = props;
  const here = useMemo(() => positions(game, places), [game]);
  const old = useMemo(() => (before ? positions(before, places) : null), [before]);
  const cards = [...here.values()].sort((a, b) => a.guest.id - b.guest.id);
  if (old && paid(game))
    for (const prev of old.values()) {
      if (!here.has(prev.guest.id))
        cards.push({
          ...prev,
          x: -2,
          y: 0.014,
          z: 0,
          yaw: 0,
          owner: game.lastGuest?.id === prev.guest.id ? -2 : -1,
        });
    }
  return (
    <>
      {cards.map((at) => {
        const id = 'g' + at.guest.id,
          seat = 's' + at.slot;
        const selected = high.includes(id) || picked.includes(id);
        const place = at.owner === me && high.includes(seat);
        const source = origin(at, old, before?.remaining[0] ?? 0);
        return (
          <Piece
            peek={props.action ? () => {} : props.peek}
            key={at.guest.id}
            at={at}
            source={source}
            leaving={at.owner < 0}
            active={selected || place}
            choose={() => (place ? select(seat) : selected ? select(id) : undefined)}
          />
        );
      })}
    </>
  );
}
// Draw face down so remote hands remain private. Only the public discard is shown face up.
function ActionFlight({ before, game, places }: { before: P.View; game: P.View; places: Seat[] }) {
  const draw = game.event === 'draw';
  const seat = world(places[before.current], 0, 0.21, 1.56);
  const from = draw ? { x: 1, y: 0.004 + before.remaining[1] * 0.008, z: 0, yaw: 0 } : seat;
  const to = draw ? world(places[before.current], 0, 0.05, -2.14) : { x: 2, y: 0.017, z: 0, yaw: 0 };
  // an empty deck is shuffled first
  const wait = draw && game.remaining[1] > before.remaining[1] ? SHUFFLE_TIME : 0;
  const ref = useRef<T.Group>(null),
    age = useRef(-wait);
  useFrame((_, dt) => {
    const obj = ref.current!;
    if (!obj || !obj.visible) return;
    age.current = age.current < 0 ? age.current + Math.min(0.1, dt) : Math.min(1, age.current + Math.min(0.1, dt) / (draw ? FLIGHT_TIME : 0.6));
    const t = Math.max(0, age.current),
      u = smooth(t);
    obj.position.set(
      T.MathUtils.lerp(from.x, to.x, u),
      T.MathUtils.lerp(from.y, to.y, u) + 3.6 * t * (1 - t),
      T.MathUtils.lerp(from.z, to.z, u),
    );
    obj.rotation.set(
      -0.19 * Math.sin(Math.PI * t),
      from.yaw + shortest(from.yaw, to.yaw) * u,
      0.13 * Math.sin(Math.PI * t),
      'YXZ',
    );
    if (t === 1 && draw) obj.visible = false;
  });
  if (
    reduced() ||
    (!draw && !(game.event in P.tricks)) ||
    (draw && game.players[before.current].cards <= before.players[before.current].cards)
  )
    return null;
  return (
    <group ref={ref} position={[from.x, from.y, from.z]} scale={draw ? 0.8 : 1}>
      <group position-y={0.004}>
        {draw ? (
          <Tile back="#86201b" label="AKTION" />
        ) : (
          !draw && <Tile action={game.event as P.Trick} label={P.tricks[game.event as P.Trick][0]} />
        )}
      </group>
    </group>
  );
}
function HandSpot({ seat }: { seat: Seat }) {
  const { camera, gl } = useThree();
  const at = useMemo(() => new T.Vector3(), []);
  useFrame(() => {
    const p = world(seat, 0, 0.05, -2.14);
    at.set(p.x, p.y, p.z).project(camera);
    const box = gl.domElement.getBoundingClientRect();
    handSpot.x = box.left + ((at.x + 1) / 2) * box.width;
    handSpot.y = box.top + ((1 - at.y) / 2) * box.height;
    handSpot.known = true;
  });
  return null;
}
/** stays out of sight for a moment */
function Pile({ hide, children }: { hide: number; children: React.ReactNode }) {
  const ref = useRef<T.Group>(null),
    age = useRef(0);
  useFrame((_, dt) => {
    age.current += Math.min(0.1, dt);
    ref.current!.visible = age.current >= hide;
  });
  return (
    <group ref={ref} visible={!hide}>
      {children}
    </group>
  );
}
/** the discard goes back: two halves slide apart, riffle into each other and square up as a face-down pile */
function Shuffle({ pile, count }: { pile: number; count: number }) {
  const ref = useRef<T.Group>(null),
    age = useRef(0);
  const cards = Math.min(14, Math.max(6, count));
  useFrame((_, dt) => {
    const group = ref.current!;
    age.current = Math.min(1, age.current + Math.min(0.1, dt) / SHUFFLE_TIME);
    const t = age.current;
    group.visible = t < 1;
    group.children.forEach((card, i) => {
      const side = i % 2 ? 1 : -1;
      // fly over from the discard, split, then drop in one by one from left and right
      const gather = smooth(Math.min(1, t / 0.24)),
        split = smooth(Math.min(1, Math.max(0, (t - 0.24) / 0.18))),
        drop = smooth(Math.min(1, Math.max(0, (t - 0.46 - (i / cards) * 0.34) / 0.18)));
      const apart = split * (1 - drop);
      card.position.set((1 - gather) * (pile ? 1 : -1) + side * 0.62 * apart, 0.02 + i * 0.011 + 0.34 * Math.sin(Math.PI * drop) + 0.18 * apart, 0);
      card.rotation.set(0, side * 0.16 * apart, -side * 0.34 * apart, 'YXZ');
    });
  });
  return (
    <group ref={ref} position={[pile ? 1 : -1, 0, 0]}>
      {Array.from({ length: cards }, (_, i) => (
        <group key={i}>
          <Tile back={pile ? '#86201b' : '#192849'} label={pile ? 'AKTION' : 'ROMA'} />
        </group>
      ))}
    </group>
  );
}
/** a card taken by a rumor: from its owner's place onto the discard pile, turning face up */
function LostFlight({ lost, seat }: { lost: { player: number; card: P.Trick }; seat: Seat }) {
  const from = world(seat, 0, 0.05, -2.14);
  const ref = useRef<T.Group>(null),
    age = useRef(-0.7);
  useFrame((_, dt) => {
    age.current = Math.min(1, age.current + Math.min(0.1, dt) / (age.current < 0 ? 1 : FLIGHT_TIME));
    const obj = ref.current!;
    const u = smooth(Math.max(0, age.current));
    obj.visible = age.current < 1;
    obj.position.set(T.MathUtils.lerp(from.x, 2, u), 0.03 + 1.6 * u * (1 - u), T.MathUtils.lerp(from.z, 0, u));
    obj.rotation.set(0, from.yaw * (1 - u), Math.PI * (1 - u), 'YXZ');
  });
  return (
    <group ref={ref} position={[from.x, from.y, from.z]}>
      <group position-y={0.012}>
        <Tile action={lost.card} label={P.tricks[lost.card][0]} />
      </group>
      <group position-y={-0.012} rotation-z={Math.PI}>
        <Tile back="#86201b" label="AKTION" />
      </group>
    </group>
  );
}
/** events after which a guest may have paid and left */
const paid = (g: P.View) => ['coins', 'haste', 'clean'].includes(g.event);
function ReleasedMarkers({ before, game, places }: { before: P.View; game: P.View; places: Seat[] }) {
  const ref = useRef<T.Group>(null),
    age = useRef(0);
  const removed = useMemo(() => {
    const next = positions(game, places);
    return [...positions(before, places).values()].filter((a) => {
      const b = next.get(a.guest.id);
      return a.slot >= 0 && a.guest.left > 0 && (b ? b.guest.left < a.guest.left : paid(game));
    });
  }, [game.seq]);
  useFrame((_, dt) => {
    if (!ref.current || !ref.current.visible) return;
    age.current += Math.min(0.09, dt);
    ref.current.children.forEach((node, i) => {
      const t = T.MathUtils.clamp((age.current - 0.08 * i) / 0.34, 0, 1);
      node.visible = t < 1;
      node.position.y = 0.19 * smooth(t);
    });
    if (age.current > 0.34 + 0.08 * removed.length) ref.current.visible = false;
  });
  if (!removed.length || reduced()) return null;
  return (
    <group ref={ref}>
      {removed.map((a) => {
        const offset = markerOffset(a.guest.left - 1),
          pos = world([a.x, a.z, a.yaw], offset.x, a.y + offset.y, offset.z);
        return (
          <group key={a.guest.id} position={[pos.x, 0, pos.z]}>
            <group position-y={pos.y}>
              <Disc x={0} y={0} z={0} />
            </group>
          </group>
        );
      })}
    </group>
  );
}
function Mat({
  p,
  i,
  props,
  before,
}: {
  before?: P.View;
  p: P.View['players'][number];
  i: number;
  props: Props;
}) {
  const mine = i === props.me;
  const origins = payouts(before, props.game, i);
  const oldCount = before?.players[i].coins ?? p.coins;
  const hot = (id: string) => props.high.includes(id) || props.picked.includes(id);
  const click = (id: string) => (hot(id) ? props.select(id) : props.inspect(i));
  const [leather, stone] = useMemo(
    () =>
      ['#662115', '#eed8ac'].map((col, i) =>
        paint(720, 460, (c) => {
          c.fillStyle = col;
          c.fillRect(0, 0, 720, 460);
          for (let n = 0; n < 64000; n++) {
            c.fillStyle = n % 2 ? '#ffdab51c' : '#3107001c';
            c.fillRect(Math.random() * 720, Math.random() * 460, Math.random() * 4, 2);
          }
          if (i) {
            for (let n = 0; n < 16; n++) {
              c.beginPath();
              c.moveTo(n * 57 - 200, 0);
              for (let j = 1; j <= 46; j++)
                c.lineTo(n * 57 - 200 + 4 * j + 16 * Math.sin(n + j * 0.18) + 6 * Math.sin(n * j), 10 * j);
              c.strokeStyle = n % 2 ? '#80562b21' : '#fffbea66';
              c.lineWidth = (n % 4) + 1;
              c.stroke();
            }
            c.fillStyle = '#77522d';
            for (const x of [44, 676])
              for (const y of [32, 428]) {
                c.beginPath();
                c.arc(x, y, 10, 0, Math.PI * 2);
                c.fill();
              }
          }
          c.strokeStyle = i ? '#ffe2ab' : '#ba6e35';
          c.setLineDash(i ? [] : [7, 4]);
          c.lineWidth = 2;
          c.strokeRect(8, 8, 704, 444);
          const shade = c.createLinearGradient(0, 0, 0, 460);
          shade.addColorStop(0, '#2c060326');
          shade.addColorStop(0.5, '#ffb04d0b');
          shade.addColorStop(1, '#320b064d');
          c.fillStyle = shade;
          c.fillRect(0, 0, 720, 460);
        }),
      ),
    [],
  );
  useEffect(
    () => () => {
      leather.dispose();
      stone.dispose();
    },
    [leather, stone],
  );
  const width = p.seats.length === 4 ? 0.95 : 1.1;
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta < 6) props.inspect(i);
      }}
    >
      <Box w={4.78} d={3.5} h={0.04} color="#5e2119" />
      <Box w={4.67} d={3.39} y={0.025} h={0.014} color="#ce8b40" />
      <Box w={4.63} d={3.35} y={0.035} h={0.014} map={leather} />
      <Box w={width * p.seats.length + 0.23} d={1.61} y={0.048} z={-0.68} h={0.01} color="#41180c" />
      <Box w={width * p.seats.length + 0.17} d={1.52} y={0.103} z={-0.72} h={0.125} color="#be8857" />
      {p.seats.map((slot, j) => {
        const x = seatX(p.seats.length, j),
          id = 's' + j;
        return (
          <group
            key={j}
            position={[x, 0, -0.72]}
            onClick={(e) => {
              e.stopPropagation();
              if (e.delta < 6) mine ? click(id) : props.inspect(i);
            }}
          >
            <Box
              w={width - (mine && hot(id) ? 0.03 : 0.05)}
              h={0.024}
              y={0.17}
              d={mine && hot(id) ? 1.45 : 1.42}
              color={mine && hot(id) ? '#ffbf05' : '#ac7445'}
            />
            <Box
              w={width - 0.12}
              h={0.02}
              y={0.185}
              d={1.35}
              map={stone}
            />
            <mesh position-y={0.2} rotation-x={-Math.PI / 2}>
              <ringGeometry args={[0.19, 0.254, 48]} />
              <meshStandardMaterial color="#b38149" metalness={0.3} />
            </mesh>
            <mesh position-y={0.201} rotation-x={Math.PI / 2}>
              <torusGeometry args={[0.241, 0.012, 8, 48]} />
              <meshStandardMaterial color="#e7c182" metalness={0.35} />
            </mesh>
            <mesh position-y={0.2}>
              <cylinderGeometry args={[0.194, 0.18, 0.01, 32]} />
              <meshBasicMaterial color="#31180e" />
            </mesh>
          </group>
        );
      })}

      {Array.from({ length: p.coins }, (_, j) => (
        <Disc
          gold
          origin={origins[j - oldCount]}
          delay={Math.min(0.58, Math.max(0, j - oldCount) * 0.079)}
          key={j}
          x={p.seats.length === 4 ? 2.21 : 1.99}
          y={0.068 + 0.05 * (j % 10)}
          z={-1.22 + 0.33 * Math.floor(j / 10)}
        />
      ))}
    </group>
  );
}
export default function Table(props: Props) {
  const { game, focus, top, reset } = props;
  const [history, remember] = useState<{ now: P.View; before?: P.View }>({ now: game });
  if (game.seq !== history.now.seq)
    remember({ now: game, before: game.seq === history.now.seq + 1 ? history.now : undefined });
  const before = history.before;
  // Queue actions are resolved on the mats. Update the discard in place.
  const queueChange = ['front', 'back', 'swap'].includes(game.event);
  const discard =
    before && !queueChange && !reduced() && game.event in P.tricks ? before.lastCard : game.lastCard;
  const spent = before && paid(game) ? before.lastGuest : game.lastGuest;
  const places = layouts[game.players.length - 2].map((i) => spots[i]);
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.6]}
      camera={{ fov: 66, near: 0.04, far: 65 }}
      onContextMenu={(e) => e.preventDefault()}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#34180e']} />
      <Ready onReady={props.onReady} />
      <Rig spot={places[focus]} top={top} reset={reset} />
      <Tavern />
      {before && !queueChange && <ActionFlight key={game.seq} before={before} game={game} places={places} />}
      {before && game.lost && game.event === 'rumor' && !reduced() && <LostFlight key={'lost' + game.seq} lost={game.lost} seat={places[game.lost.player]} />}
      {before && <ReleasedMarkers key={'markers' + game.seq} before={before} game={game} places={places} />}
      <Cards props={props} places={places} before={before} />
      {game.players.map((p, i) => (
        <HandBacks
          key={'hand' + p.id}
          count={p.cards}
          seat={places[i]}
          wait={FLIGHT_TIME + (before && game.remaining[1] > before.remaining[1] ? SHUFFLE_TIME : 0)}
        />
      ))}
      <HandSpot seat={places[props.me]} />
      {before &&
        [0, 1].map((i) =>
          game.remaining[i] > before.remaining[i] && !reduced() ? <Shuffle key={i + ':' + game.seq} pile={i} count={game.remaining[i]} /> : null,
        )}
      {game.players.map((p, i) => {
        const [x, z, r] = places[i];
        return (
          <group key={p.id} position={[x, 0, z]} rotation-y={r}>
            <Box z={3.04} y={-1} w={1.4} d={1.1} h={0.2} color="#8f4421" />
            {[-0.49, 0.49].flatMap((a) =>
              [-0.39, 0.39].map((b) => (
                <Box key={a + ':' + b} z={3.04 + b} x={a} y={-1.6} w={0.17} d={0.17} h={1} color="#531e0d" />
              )),
            )}
            <Mat before={before} p={p} i={i} props={props} />
          </group>
        );
      })}
      {['#192849', '#86201b'].map((color, i) => {
        const h = game.remaining[i] * 0.008;
        return (
          <group key={color} position={[i ? 1 : -1, 0, 0]}>
            {game.remaining[i] > 0 && (
              <Pile
                key={before && game.remaining[i] > before.remaining[i] ? 'fresh' + game.seq : 'pile'}
                hide={before && game.remaining[i] > before.remaining[i] && !reduced() ? SHUFFLE_TIME : 0}
              >
              <group position-y={h}>
                <Tile count={game.remaining[i]} back={color} label={i ? 'AKTION' : 'ROMA'} />
              </group>
              </Pile>
            )}
            <group
              position={[i ? 1 : -1, 0.01, 0]}
              onClick={(e) => {
                const face = i ? discard : spent;
                if (!props.action && face && e.button === 0 && e.delta < 6) {
                  e.stopPropagation();
                  props.peek(face);
                }
              }}
            >
              {i
                ? discard && <Tile action={discard} label={P.tricks[discard][0]} />
                : spent && <Tile guest={spent} />}
            </group>
          </group>
        );
      })}
    </Canvas>
  );
}
