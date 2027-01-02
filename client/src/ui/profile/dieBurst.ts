// What comes off a skinned die in the flat throws for who begins: a canvas over the die for about a second.
import { markOf, sheetOf, SPARKS } from '../../scene/dice/sparkArt';
import { diceFile } from './dice';

const MS = 1250;
/** pieces per throw and the colour of their dust */
const DUST: Record<number, string> = { 2: '255,190,96', 3: '255,242,246', 4: '150,160,150', 5: '74,64,60', 6: '255,246,234', 7: '127,163,204', 8: '228,246,255', 9: '239,232,218', 10: '200,150,80' };
const pieces = new Map<number, HTMLImageElement>();
/** the pictures, before the first throw */
export function warmBurst(skin: number) {
  if (DUST[skin] && !pieces.has(skin)) pieces.set(skin, Object.assign(new Image(), { src: diceFile(skin, 'teile') }));
}

/** `el` is the die on the page (also one inside a game's own page), `skin` what it is made of; 0 = nothing happens */
export function dieBurst(el: Element | null | undefined, skin: number) {
  const doc = el?.ownerDocument;
  if (!(skin === 1 || DUST[skin]) || !doc?.body || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = el!.getBoundingClientRect();
  if (!box.width) return;
  const edge = box.width, side = edge * 4.4, dpr = Math.min(2, devicePixelRatio);
  const c = doc.createElement('canvas');
  c.width = c.height = side * dpr;
  c.style.cssText = `position:fixed;z-index:2147483000;pointer-events:none;width:${side}px;height:${side}px;left:${box.left + box.width / 2 - side / 2}px;top:${box.top + box.height / 2 - side / 2}px`;
  doc.body.append(c);
  const g = c.getContext('2d')!;
  warmBurst(skin);
  // the real die over the folded one: its shape is cut out of the effect, so everything comes from behind it
  const solid = () => [...(el!.querySelectorAll<HTMLCanvasElement>('canvas.solid').length ? el! : el!.parentElement ?? el!).querySelectorAll<HTMLCanvasElement>('canvas.solid')].at(-1);
  const draw = skin === 1 ? stars(g) : crumbs(g, skin);
  const t0 = performance.now();
  const frame = () => {
    const u = (performance.now() - t0) / MS;
    if (u >= 1 || !c.isConnected) return c.remove();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(edge * dpr, 0, 0, edge * dpr, c.width / 2, c.height / 2);
    draw(u, (u * MS) / 1000);
    const die = solid();
    if (die?.width) {
      const r = die.getBoundingClientRect(), mine = c.getBoundingClientRect(), k = c.width / mine.width;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-out';
      g.drawImage(die, (r.x - mine.x) * k, (r.y - mine.y) * k, r.width * k, r.height * k);
      g.globalCompositeOperation = 'source-over';
    }
    requestAnimationFrame(frame);
  };
  frame();
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** pieces break off at the lower edge, fly in a bow, bounce once and lie still; lengths in edges of the die */
function crumbs(g: CanvasRenderingContext2D, skin: number) {
  const sheet = pieces.get(skin)!, FLOOR = 0.62, G = 13;
  const bits = Array.from({ length: 36 }, (_, i) => {
    const big = i < 11, size = big ? rnd(0.15, 0.27) : rnd(0.05, 0.12), a = rnd(-1, 1), y = rnd(0.25, 0.46), up = rnd(1.2, 4.2), floor = FLOOR + rnd(-0.14, 0.3);
    // when it comes down
    const land = (up + Math.sqrt(up * up + 2 * G * (floor - y))) / G;
    return { k: i % 8, size, x: a * 0.5, y, vx: a * rnd(1, 3.4), up, floor, land, turn: rnd(0, 6.3), spin: rnd(-9, 9) };
  });
  const puffs = Array.from({ length: 9 }, () => ({ x: rnd(-0.6, 0.6), v: rnd(-1.6, 1.6), s: rnd(0.3, 0.6) }));
  return (u: number, t: number) => {
    for (const p of puffs) {
      const way = (1 - Math.exp(-t * 4)) / 4, s = p.s * (0.5 + 0.9 * Math.sqrt(u)), x = p.x + p.v * way, y = 0.5 - 0.12 * t, f = g.createRadialGradient(x, y, 0, x, y, s);
      f.addColorStop(0, `rgba(${DUST[skin]},${0.3 * Math.min(1, u * 12) * (1 - u) ** 2})`);
      f.addColorStop(1, `rgba(${DUST[skin]},0)`);
      g.fillStyle = f;
      g.fillRect(x - s, y - s, s * 2, s * 2);
    }
    if (!sheet.complete || !sheet.naturalWidth) return;
    g.globalAlpha = Math.min(1, (1 - u) * 4);
    for (const b of bits) {
      const after = t - b.land, hop = b.up * 0.3, way = Math.min(t, b.land) + 0.4 * Math.min(Math.max(0, after), (2 * hop) / G);
      const y = after < 0 ? b.y - b.up * t + (G / 2) * t * t : b.floor - Math.max(0, hop * after - (G / 2) * after * after);
      g.save();
      g.translate(b.x + b.vx * way, y);
      g.rotate(b.turn + b.spin * way);
      g.drawImage(sheet, 128 * (b.k % 4), 128 * (b.k >> 2), 128, 128, -b.size / 2, -b.size / 2, b.size, b.size);
      g.restore();
    }
    g.globalAlpha = 1;
  };
}
/** the star glass: sparks and a star sign on the ground */
function stars(g: CanvasRenderingContext2D) {
  const s = SPARKS[1]!, sheet = sheetOf(1), mark = markOf(1);
  const bits = Array.from({ length: Math.round(s.knock * 1.3) + 10 }, (_, i) => {
    const a = Math.random() * 6.28, v = 2 + Math.random() * 4;
    return { a, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 1.4, k: i % 4, life: 0.55 + Math.random() * 0.45, size: s.size * (0.6 + Math.random() * 0.8), spin: s.spin * (Math.random() - 0.5) * 12, turn: s.spin ? a : 0 };
  });
  return (u: number, t: number) => {
    // the mark lies on the ground under the die, the die itself stays free of it
    const wide = 0.7 + 0.75 * (1 - (1 - Math.min(1, u * 2.6)) ** 3);
    g.save();
    g.beginPath();
    g.rect(-3, -3, 6, 6);
    g.roundRect(-0.5, -0.5, 1, 1, 0.14);
    g.clip('evenodd');
    g.globalAlpha = Math.min(1, (1 - u) * 1.8);
    g.translate(0, 0.42);
    g.scale(1, 0.42);
    g.rotate(u * 0.5);
    g.drawImage(mark, -wide, -wide, wide * 2, wide * 2);
    g.restore();
    const slow = (1 - Math.exp(-t * 2.6)) / 2.6;
    for (const b of bits) {
      const w = u / b.life;
      if (w >= 1) continue;
      g.save();
      g.globalAlpha = Math.min(1, (1 - w) * 2.2);
      g.globalCompositeOperation = s.solid[b.k]! > 0.5 ? 'source-over' : 'lighter';
      g.translate(Math.cos(b.a) * 0.45 + b.vx * slow, Math.sin(b.a) * 0.4 + b.vy * slow + (s.fall * t * t) / 5);
      g.rotate(b.turn + b.spin * t);
      const k = b.size * Math.min(1, w * 9) * (1 - 0.4 * w);
      g.drawImage(sheet, 128 * (b.k % 2), 128 * (b.k >> 1), 128, 128, -k / 2, -k / 2, k, k);
      g.restore();
    }
  };
}
// the games with a page of their own reach it here
if (typeof window !== 'undefined') (window as Window & { dieBurst?: typeof dieBurst }).dieBurst = dieBurst;
