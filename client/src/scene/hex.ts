// The hexagon board for six, in world units on the board plane (x, z). Six arms point to the flat
// sides of the hexagon, the houses sit in the corners. Angles run clockwise seen from above.

export type Point = [number, number];

/** corner distance of the wooden hexagon, its printed face and the frame line on it */
export const HEX_R = 7.92;
export const HEX_PRINT_R = 7.68;
export const HEX_FRAME_R = 7.44;

export const at = (deg: number, r: number): Point => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r];
export const hexCorners = (r: number): Point[] => [0, 1, 2, 3, 4, 5].map((i) => at(i * 60, r));

/** direction of colour i's arm (red, blue, orange, green, yellow, purple) */
export const armAngle = (i: number) => 150 + i * 60;

/** a point t out along arm i, one field to the side */
const lane = (i: number, t: number, side: number): Point => {
  const u = at(armAngle(i), t);
  const n = at(armAngle(i) + 90, side);
  return [u[0] + n[0], u[1] + n[1]];
};

/** where the lanes of neighbouring arms meet */
const R3 = Math.sqrt(3);

/** the 60 track fields, clockwise from red's start: ten per arm; field 4 of each is the safe corner */
export const HEX_TRACK: Point[] = [0, 1, 2, 3, 4, 5].flatMap((i) => {
  const j = (i + 1) % 6;
  return [
    ...[4, 3, 2, 1, 0].map((s) => lane(i, R3 + s, 1)),
    ...[1, 2, 3, 4].map((s) => lane(j, R3 + s, -1)),
    at(armAngle(j), R3 + 4),
  ];
});

/** goal fields of colour i, from the outside in */
export const hexGoal = (i: number): Point[] => [3, 2, 1, 0].map((s) => at(armAngle(i), R3 + s));

/** the four house spots of colour i, in the corner beside its start */
export function hexBase(i: number): Point[] {
  const mid = at(armAngle(i) + 30, 5.85);
  const u = at(armAngle(i) + 30, 0.45);
  const n = at(armAngle(i) + 120, 0.45);
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [mid[0] + a! * u[0] + b! * n[0], mid[1] + a! * u[1] + b! * n[1]] as Point);
}

/** is (x, z) on the wooden hexagon? */
export function onHex(x: number, z: number, r = HEX_R): boolean {
  const apothem = (r * R3) / 2;
  return [30, 90, 150].every((deg) => {
    const [nx, nz] = at(deg, 1);
    return Math.abs(x * nx + z * nz) <= apothem;
  });
}
