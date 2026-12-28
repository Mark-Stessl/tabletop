// The welcome present. Two pieces, because the parcel only opens when the account has it: `shake` (1.15 s, the die rattles
// in its cardboard box) and `open` (the lid pops off, the die jumps out and settles).
import { kit } from './band.ts';
/** when the shaking parcel turns round (tailwind.css, gift-shake) */
const TURNS = [0.08, 0.16, 0.24, 0.31, 0.4, 0.48, 0.56, 0.62, 0.7, 0.77, 0.84, 0.91].map((u) => u * 1.15);
/** the walls of a stiff box, the glass die, the wood of a table */
const CARD = [[148, 5, 1], [231, 6, 0.8], [362, 6, 0.55], [540, 7, 0.4], [815, 7, 0.22]] as const, GLASS = [[2350, 34, 0.3], [3720, 40, 0.24], [5480, 44, 0.16], [7900, 46, 0.1]] as const, TABLE = [[118, 5, 1], [196, 6, 0.8], [341, 8, 0.5], [622, 9, 0.3]] as const;
type K = ReturnType<typeof kit>;
const rattle = (k: K, v: number) => TURNS.forEach((t, i) => { const g = v * (i % 4 === 3 ? 0.55 : 1) * k.R(0.8, 1.1), pan = i % 2 ? 0.3 : -0.3, at = t + 0.018; k.knock(at, CARD, g * 0.5, 0.9, pan, 0.15); k.knock(at, GLASS, g * 0.42, 0.09, pan, 0.15); const e = at + k.R(0.026, 0.044); k.knock(e, CARD, g * 0.2, 0.8, pan, 0.15); k.knock(e, GLASS, g * 0.24, 0.1, pan, 0.15); });
/** the lid comes off: the air in the box answers, like a cork but wider */
const pop = (k: K, t: number, v: number) => { k.knock(t, [[172, 7, 1], [330, 5, 0.4]], v, 0.7, 0, 0.35, 0.9); k.knock(t + 0.002, CARD, v * 0.8, 0.35, 0, 0.3); };
const land = (k: K, t: number, v: number, n = 5) => { let gap = 0.15, g = v; for (let i = 0; i < n; i++) { const pan = 0.1 * i - 0.1; k.knock(t, TABLE, g * 0.62, 0.5, pan, 0.3); k.knock(t, GLASS, g * 0.55, 0.06, pan, 0.3); t += gap; gap *= 0.62; g *= 0.58; } };
export function shake() {
  const k = kit(1.5, 11); rattle(k, 0.8);
  TURNS.forEach((t, i) => k.drum(t, i % 2 ? 128 : 108, 0.1 + 0.34 * (i / 11) ** 1.3, i % 2 ? 0.4 : -0.4, 0.3));
  return k.mix({ T: 1.5, gap: 1.5, hall: 0.8, lift: 0.9, loud: 0.78 });
}
export function open() {
  const k = kit(4, 12), D = 0.02;
  pop(k, D, 0.8); k.group(D + 0.004, 0.95, 6, 66); k.wind(D, 0.8, (u) => 0.35 * Math.exp(-u * 5), (u) => 3000 * Math.exp(-u * 2) + 300); for (const [t, v, f] of [[0.3, 0.34, 118], [0.45, 0.4, 118], [0.6, 0.48, 98], [0.9, 0.95, 60]] as const) k.group(D + t, v, 4, f); land(k, D + 0.9, 0.55, 4);
  return k.mix({ T: 0, gap: 0, hall: 1.7, lift: 0.9, loud: 0.66 });
}
/** a bought colour: a fat drop of paint falls in, the colour runs up the page (0.75 s later) and the drums nod */
export function color() {
  const k = kit(2.6, 21), T = 0.03;
  for (const [t, f, v] of [[0, 260, 1], [0.045, 410, 0.55], [0.1, 330, 0.4], [0.17, 560, 0.22], [0.26, 480, 0.14]] as const) k.knock(T + t, [[f, 11, 1], [f * 1.7, 8, 0.25]], v * 0.85, 1.1, k.R(-0.3, 0.3), 0.3, 0.55);
  for (let i = 0; i < 130; i++) { const u = k.R(0, 1) ** 1.8; k.knock(T + 0.012 + u * 0.3, [[k.R(700, 3200), k.R(3, 8), 1]], 0.13 * (1 - u) * k.R(0.3, 1), k.R(0.15, 0.4), k.R(-0.7, 0.7), 0.3, 0.3); }
  k.group(T, 0.4, 3, 78); k.wind(T + 0.1, 0.75, (u) => 0.55 * Math.sin(Math.PI * u) ** 1.6, (u) => 350 + 1900 * u);
  k.group(0.75 - 0.19, 0.36, 3, 98); k.group(0.75, 0.9, 5, 60);
  return k.mix({ T: 0, gap: 0, hall: 1.3, lift: 0.9, loud: 0.62 });
}
/** a bought die: thrown on the table, it lands three times (DiceStage: 0.22, 0.66, 1.1 s), the last time with the drums */
export function dice() {
  const k = kit(3.1, 22); k.wind(0, 0.26, (u) => 0.3 * Math.sin(Math.PI * u), (u) => 900 + 900 * u);
  for (const [t, v] of [[0.22, 0.95], [0.66, 0.7], [1.1, 0.5]] as const) { k.knock(t, TABLE, v * 0.75, 0.45, 0, 0.3); k.knock(t, GLASS, v * 0.5, 0.07, 0, 0.3); k.knock(t + 0.05, TABLE, v * 0.25, 0.5, 0.15, 0.3); k.knock(t + 0.05, GLASS, v * 0.25, 0.07, 0.15, 0.3); }
  k.group(0.22, 0.32, 3, 98); k.group(0.66, 0.42, 3, 84); k.group(1.1, 1, 6, 56); land(k, 1.17, 0.3, 4);
  return k.mix({ T: 0, gap: 0, hall: 1.5, lift: 0.9, loud: 0.62 });
}
