// The hexagon board for six, in world units on the board plane (x, z). Six arms point to the flat
// sides of the hexagon, the houses sit in the corners. Angles run clockwise seen from above.

export type Point = [number, number];

/** corner distance of the wooden hexagon and its printed face */
export const HEX_R = 7.92;
export const HEX_PRINT_R = 7.68;

export const at = (deg: number, r: number): Point => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r];
export const hexCorners = (r: number): Point[] => [0, 1, 2, 3, 4, 5].map((i) => at(i * 60, r));

/** direction of colour i's arm (red, blue, orange, green, yellow, purple) */
export const armAngle = (i: number) => 150 + i * 60;

const R3 = Math.sqrt(3);

/** is (x, z) on the wooden hexagon? */
export function onHex(x: number, z: number, r = HEX_R): boolean {
  const apothem = (r * R3) / 2;
  return [30, 90, 150].every((deg) => {
    const [nx, nz] = at(deg, 1);
    return Math.abs(x * nx + z * nz) <= apothem;
  });
}
