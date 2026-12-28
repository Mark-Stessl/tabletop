// Unlocking a figure: the stone cracks to drums, a roll, a short nothing, then the hit. Common, rare and legendary differ in
// how often it cracks, how long it holds and what comes after the hit.
import { bruch } from './stone.ts';
import { kit } from './band.ts';
import { BEAT, UNLOCK, type Tier } from '../../client/src/ui/profile/unlockTimes.ts';
const MEN = [38, 45, 50, 57].map((note) => ({ note, male: true }));

export function unlock(tier: Tier) {
  const { marks, boom: T, hush } = UNLOCK[tier], end = [1.9, 3.6, 5.4][tier]!, power = tier / 2, gap = T - hush, last = marks.at(-1)!;
  const { R, drum, group, sing, wind, mix } = kit(T + end, 5 + tier);
  // every crack is answered, each one by more drums
  marks.forEach((t, i) => group(t, 0.3 + i * 0.15 + tier * 0.03, 2 + i + tier, 64 - tier * 4));
  // the roll towards the end: hardly there for a common one, long and with deep drums for a legendary one
  { const a = last + 0.17; let t = a, k = 0; while (t < gap - 0.03) { const u = (t - a) / (gap - a); drum(t + R(-0.003, 0.003), (k % 2 ? 92 : 80) * R(0.99, 1.01), (0.1 + 0.42 * u ** 1.5) * [0.6, 1, 1.15][tier]!, k % 2 ? 0.45 : -0.45, 0.3); if (tier === 2 && k % 4 === 0) drum(t, 55, 0.16 + 0.4 * u, 0, 0.4); t += 0.082 - (tier === 2 ? 0.038 : 0.03) * u; k++; } }
  group(T, [0.85, 1.15, 1.35][tier]!, [4, 8, 12][tier]!, [58, 47, 41][tier]!); group(T + 0.004, [0.5, 0.75, 0.95][tier]!, 4, 105);
  const at = (n: number) => T + BEAT * n;
  if (tier === 0) group(at(2), 0.34, 3, 76); // one short nod and done
  if (tier === 1) { group(at(2), 0.42, 3, 84); group(at(3), 0.52, 3, 74); group(at(4), 1.05, 8, 45); sing(MEN, T + 0.01, T + 2, 3, (x) => 0.5 * (1 - Math.exp(-(x - T) / 0.12)) * Math.exp(-Math.max(0, x - T - 1) / 0.7), () => 0.8, 0.8, 0.05); }
  if (tier === 2) {
    // ta-dam — DAM · tatata-dam — DAM · and the last one from everybody, where the voices open into the full chord
    group(at(2), 0.42, 3, 84); group(at(3), 0.52, 3, 74); group(at(4), 1.05, 8, 45);
    for (const [n, v] of [[6, 0.36], [6.5, 0.4], [7, 0.46], [7.5, 0.52]] as const) group(at(n), v, 3, 84 - (n - 6) * 6); group(at(8), 1.1, 9, 43);
    for (let k = 0; k < 16; k++) drum(at(10 + k / 8) + R(-0.003, 0.003), (k % 2 ? 96 : 82) * R(0.99, 1.01), 0.14 + 0.36 * (k / 16) ** 1.4, k % 2 ? 0.5 : -0.5, 0.35); const F = at(12); group(F, 1.5, 14, 39); group(F + 0.005, 1, 5, 105);
    sing(MEN, T + 0.01, F - 0.02, 4, (x) => 0.44 * (1 - Math.exp(-(x - T) / 0.12)) * (0.75 + 0.35 * ((x - T) / (F - T))), () => 0.75, 0.8, 0.05);
    const v = (x: number) => 0.5 * (1 + 0.35 * Math.exp(-(x - F) / 0.3)) * Math.exp(-Math.max(0, x - F - 0.9) / 0.6);
    sing([...MEN, { note: 62, male: true }], F, F + 2.4, 4, v, () => 0.95, 0.9, 0.04); sing([66, 69, 74, 78].map((note) => ({ note, male: false })), F + 0.005, F + 2.4, 3, (x) => v(x) * 0.62, () => 0.95, 1, 0.06);
  }
  wind(last + 0.12, gap - last - 0.12, (u) => 0.5 * u ** 3 * (u > 0.985 ? (1 - u) / 0.015 : 1), (u) => 300 + 2600 * u * u); wind(T, 1.1, (u) => (0.3 + 0.12 * tier) * Math.exp(-u * 5), (u) => 3800 * Math.exp(-u * 2.2) + 250);
  return mix({ T, gap, hall: [1.3, 2, 2.7][tier]!, lift: 0.85, crack: 2.7, loud: [0.62, 0.7, 0.56][tier]!, under: bruch('stein', power, [...marks], T) });
}
