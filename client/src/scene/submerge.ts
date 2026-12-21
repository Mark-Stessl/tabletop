/** Submerge at the point of impact, then surface at the home berth. */
export function submerge(t: number) {
  const home = t >= 0.5;
  const u = Math.max(0, Math.min(1, (home ? 1 - t : t) / 0.43));
  const depth = u * u * (3 - 2 * u);
  return { home, drop: depth * 0.94, tilt: depth * 0.85 };
}

