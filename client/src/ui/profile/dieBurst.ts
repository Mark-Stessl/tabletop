// The sparks of a skinned die in the flat throws for who begins: a canvas over the die for about a second.
import { clockAt, handOf, markOf, sheetOf, SPARKS } from '../../scene/dice/sparkArt';

const MS = 1150;

/** `el` is the die on the page (also one inside a game's own page), `skin` whose sparks fly; 0 = none */
export function dieBurst(el: Element | null | undefined, skin: number) {
  const s = SPARKS[skin];
  const doc = el?.ownerDocument;
  if (!s || !doc?.body || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = el!.getBoundingClientRect();
  if (!box.width) return;
  const edge = box.width;
  const side = edge * 4.4;
  const dpr = Math.min(2, devicePixelRatio);
  const c = doc.createElement('canvas');
  c.width = c.height = side * dpr;
  c.style.cssText = `position:fixed;z-index:2147483000;pointer-events:none;width:${side}px;height:${side}px;left:${box.left + box.width / 2 - side / 2}px;top:${box.top + box.height / 2 - side / 2}px`;
  doc.body.append(c);
  const g = c.getContext('2d')!;
  const sheet = sheetOf(skin);
  const mark = markOf(skin);
  const hour = 1 + Math.floor(Math.random() * 12);
  const bits = Array.from({ length: s.knock + 8 }, (_, i) => {
    const a = Math.random() * 6.28;
    const v = 2 + Math.random() * 4;
    return { a, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 1.4, k: i % 4, life: 0.55 + Math.random() * 0.45, size: s.size * (0.6 + Math.random() * 0.8), spin: s.spin * (Math.random() - 0.5) * 12, turn: s.spin ? a : 0 };
  });
  const t0 = performance.now();
  const frame = () => {
    const u = (performance.now() - t0) / MS;
    if (u >= 1 || !c.isConnected) return c.remove();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(edge * dpr, 0, 0, edge * dpr, c.width / 2, c.height / 2);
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
    if (s.hands)
      clockAt(u, hour).forEach((a, i) => {
        g.save();
        g.rotate(a);
        g.drawImage(handOf(skin, i as 0 | 1), -wide, -wide, wide * 2, wide * 2);
        g.restore();
      });
    g.restore();
    const t = (u * MS) / 1000;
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
    requestAnimationFrame(frame);
  };
  frame();
}
// the games with a page of their own reach it here
if (typeof window !== 'undefined') (window as Window & { dieBurst?: typeof dieBurst }).dieBurst = dieBurst;
