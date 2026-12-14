import type { pecunia as P } from '@tabletop/shared';
export type Seat = [number, number, number];
export type Pose = { x: number; y: number; z: number; yaw: number };
export type Location = Pose & { guest: P.Guest; owner: number; slot: number; order: number };
export function world([cx, cz, yaw]: Seat, x: number, y: number, z: number): Pose {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return { x: cx + c * x + s * z, y, z: cz + c * z - s * x, yaw };
}
export function seatX(count: number, i: number) {
  return (i - (count - 1) / 2) * (count === 4 ? 0.95 : 1.1);
}
export function positions(g: P.View, spots: Seat[]) {
  const all = new Map<number, Location>();
  g.players.forEach((p, owner) => {
    const at = spots[owner];
    p.queue.forEach((guest, order) =>
      all.set(guest.id, {
        ...world(at, (order - (p.queue.length - 1) / 2) * 0.9, 0.047, 0.89),
        guest,
        owner,
        slot: -1,
        order,
      }),
    );
    p.seats.forEach((a, slot) =>
      a.forEach((guest, order) =>
        all.set(guest.id, {
          ...world(
            at,
            seatX(p.seats.length, slot) + (a.length === 2 ? (order ? 0.12 : -0.12) : 0),
            0.218 + order * 0.055,
            -0.72 + (a.length === 2 ? order * 0.33 - 0.165 : 0),
          ),
          guest,
          owner,
          slot,
          order,
        }),
      ),
    );
  });
  return all;
}
// A seat never receives a card from the draw pile, even during a simultaneous refill.
export function origin(at: Location, old: Map<number, Location> | null, remaining: number) {
  const prior = old?.get(at.guest.id);
  if (at.slot >= 0 && at.owner >= 0 && prior?.slot === -1) return { kind: 'place' as const, pose: prior };
  if (
    at.slot === -1 &&
    prior?.slot === -1 &&
    (prior.owner !== at.owner || prior.order !== at.order || prior.x !== at.x || prior.z !== at.z)
  )
    return { kind: prior.owner === at.owner ? ('slide' as const) : ('exchange' as const), pose: prior };
  if (at.slot === -1 && old && !prior)
    return { kind: 'deal' as const, pose: { x: -1, y: 0.004 + remaining * 0.008, z: 0, yaw: 0 } };
  return undefined;
}
// One entry per paid sesterce, including tips. Restored snapshots never replay income.
export function payouts(before: P.View | undefined, after: P.View, i: number) {
  if (!before || before.seq + 1 !== after.seq || !['coins', 'haste', 'clean'].includes(after.event) || before.current !== i) return [];
  const p = before.players[i],
    origins: number[] = [];
  const remaining = new Set(after.players[i].seats.flat().map((g) => g.id));
  p.seats.forEach((slot, j) =>
    slot.forEach((g) => {
      if (!remaining.has(g.id)) for (let k = 0; k < g.fee; k++) origins.push(seatX(p.seats.length, j));
    }),
  );
  while (origins.length < after.players[i].coins - p.coins) origins.push(origins[0] ?? 0);
  return origins;
}
export function shortest(a: number, b: number) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}
export const smooth = (t: number) => t * t * (3 - 2 * t);
let preference: MediaQueryList | undefined;
export const reduced = () => (preference ??= window.matchMedia('(prefers-reduced-motion: reduce)')).matches;

// The projected edge drop is bounded by the half-length plus the rolled half-width.
// Limit pitch by the available lift so even a short queue slide clears the mat.
export function flightLean(lift: number, height: number, id: number) {
  return lift * Math.min(0.12 + (id % 4) * 0.025, (height / (0.535 + 0.4 * 0.52)) * 0.8);
}

// The first frame at the seat is always the bare card, regardless of frame rate.
export function markerProgress(secondsAfterLanding: number, index: number) {
  return Math.max(0, Math.min(1, (secondsAfterLanding - 0.09 - index * 0.115) / 0.17));
}
