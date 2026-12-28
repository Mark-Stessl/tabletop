// The picture of an unlock: the figure as grey as in the shop, cracks run through it, it trembles, bursts, and the real one
// stands there. Drawn on one square canvas of SIZE units; `t` is the time in seconds.
import { BEAT, UNLOCK, type Tier } from './unlockTimes';

export const SIZE = 900;
/** how much of the canvas the figure's disc takes, rim included */
export const DISC = (235 + 11) * 2 / SIZE;
const TAU = Math.PI * 2, MID = SIZE / 2, RAD = 235;
type P = readonly [number, number];
const mix = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const elastic = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2 ** (-9 * t) * Math.sin((t * 9 - 0.75) * (TAU / 3.2)));

function sheet() {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  return c.getContext('2d')!;
}
function outline(points: readonly P[]) {
  const o = new Path2D();
  points.forEach(([x, y]) => o.lineTo(x, y));
  o.closePath();
  return o;
}
const circle: P[] = Array.from({ length: 90 }, (_, i) => [MID + Math.cos((i / 90) * TAU) * RAD, MID + Math.sin((i / 90) * TAU) * RAD]);

/** splits the disc into uneven shards; neighbours share the same rough edge. `lines` are the cracks, each running away from `hit` */
function shatter(count: number, hit: P) {
  const seeds: P[] = Array.from({ length: count }, (_, i) => {
    const a = i * 2.4 + mix(-0.3, 0.3), r = RAD * 1.05 * Math.sqrt((i + 0.5) / count);
    return [MID + Math.cos(a) * r, MID + Math.sin(a) * r];
  });
  const key = (p: P) => `${Math.round(p[0])}/${Math.round(p[1])}`;
  const edges = new Map<string, P[]>();
  const rough = (a: P, b: P): P[] => {
    const flip = key(a) > key(b), [u, v] = flip ? [b, a] : [a, b], id = `${key(u)}-${key(v)}`;
    let line = edges.get(id);
    if (!line) {
      const dx = v[0] - u[0], dy = v[1] - u[1], len = Math.hypot(dx, dy) || 1, k = Math.max(1, Math.round(len / 20));
      line = Array.from({ length: k + 1 }, (_, i): P => {
        const off = i && i < k ? mix(-6.5, 6.5) : 0;
        return [u[0] + (dx * i) / k - (dy / len) * off, u[1] + (dy * i) / k + (dx / len) * off];
      });
      edges.set(id, line);
    }
    return flip ? [...line].reverse() : line;
  };
  const onRim = (p: P) => Math.abs(Math.hypot(p[0] - MID, p[1] - MID) - RAD) < 1.2;
  const cells: { shape: P[]; at: P }[] = [];
  for (const s of seeds) {
    let poly: P[] = circle;
    for (const o of seeds) {
      if (o === s || !poly.length) continue;
      const mx = (s[0] + o[0]) / 2, my = (s[1] + o[1]) / 2, nx = o[0] - s[0], ny = o[1] - s[1];
      const side = (p: P) => (p[0] - mx) * nx + (p[1] - my) * ny;
      poly = poly.flatMap((a, i) => {
        const b = poly[(i + 1) % poly.length]!, u = side(a), v = side(b), out: P[] = u <= 0 ? [a] : [];
        if ((u < 0 && v > 0) || (u > 0 && v < 0)) out.push([a[0] + ((b[0] - a[0]) * u) / (u - v), a[1] + ((b[1] - a[1]) * u) / (u - v)]);
        return out;
      });
    }
    if (poly.length < 3) continue;
    const corners = poly;
    cells.push({
      shape: corners.flatMap((a, i) => {
        const b = corners[(i + 1) % corners.length]!;
        return (onRim(a) && onRim(b) ? [a, b] : rough(a, b)).slice(0, -1);
      }),
      at: [corners.reduce((n, q) => n + q[0], 0) / corners.length, corners.reduce((n, q) => n + q[1], 0) / corners.length],
    });
  }
  const from = (p: P) => Math.hypot(p[0] - hit[0], p[1] - hit[1]);
  const lines = [...edges.values()].map((l) => (from(l[0]!) < from(l.at(-1)!) ? l : [...l].reverse()));
  const far = Math.max(...lines.map((l) => from(l.at(-1)!)));
  return { cells, lines: lines.map((l) => ({ l, from: from(l[0]!) / far, to: from(l.at(-1)!) / far })) };
}

/** `face` and `grey` are square pictures of the figure, unlocked and as the shop shows it */
export function unlockShow(g: CanvasRenderingContext2D, face: CanvasImageSource, grey: CanvasImageSource, tier: Tier, tone: string) {
  const { marks, boom, hush, pulses } = UNLOCK[tier], power = tier / 2;
  const { cells, lines } = shatter(18 + tier * 5, [MID + mix(-60, 60), MID + mix(-90, -30)]);
  const disc = outline(circle);
  const put = (c: CanvasRenderingContext2D, pic: CanvasImageSource) => {
    c.save();
    c.clip(disc);
    c.drawImage(pic, MID - RAD, MID - RAD, RAD * 2, RAD * 2);
    c.restore();
  };
  const shut = sheet();
  put(shut, grey);
  const shards = cells.map(({ shape, at }) => {
    const a = Math.atan2(at[1] - MID, at[0] - MID) + mix(-0.2, 0.2), v = mix(520, 1080) * (0.85 + 0.25 * power);
    return { path: outline(shape), at, vx: Math.cos(a) * v, vy: Math.sin(a) * v - mix(140, 380), spin: mix(-6, 6) };
  });
  const rim = (glow: number) => {
    g.save();
    g.strokeStyle = tone;
    g.lineWidth = 12;
    if (glow > 0.01) {
      g.shadowColor = tone;
      g.shadowBlur = 60 * glow;
    }
    g.beginPath();
    g.arc(MID, MID, RAD + 5, 0, TAU);
    g.stroke();
    g.restore();
  };

  function before(t: number) {
    let grown = 0, push = 0, turn = 0;
    marks.forEach((m, i) => {
      const d = t - m;
      if (d <= 0) return;
      grown = (i + 1 - (1 - clamp(d / 0.3)) ** 2) / marks.length;
      if (d > 0.6) return;
      const k = Math.exp(-d * 6.5) * (0.6 + i * 0.35);
      turn += Math.sin(d * 40) * 0.07 * k;
      push += Math.sin(d * 55) * 9 * k;
    });
    const last = marks.at(-1)! + 0.2, end = clamp((t - last) / (boom - hush - last)), tremble = t > boom - hush ? 0 : end * end * (4 + 5 * power);
    g.save();
    g.translate(MID + push + Math.sin(t * 95) * tremble, MID + Math.cos(t * 83) * tremble);
    g.rotate(turn);
    g.scale(1 - 0.055 * end, 1 - 0.055 * end);
    g.translate(-MID, -MID);
    g.drawImage(shut.canvas, 0, 0);
    if (grown > 0) {
      g.save();
      g.clip(disc);
      g.lineCap = g.lineJoin = 'round';
      const cracks = new Path2D();
      for (const { l, from, to } of lines) {
        const u = clamp((grown - from) / Math.max(0.06, to - from));
        if (u <= 0) continue;
        const n = (l.length - 1) * u;
        cracks.moveTo(...l[0]!);
        for (let i = 1; i <= Math.ceil(n); i++) {
          const f = clamp(n - i + 1), a = l[i - 1]!, b = l[i]!;
          cracks.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f);
        }
      }
      for (const [style, width, blur] of [['#000000a0', 12, 0], [tone, 4 + 6 * grown + 6 * end, 18 + 34 * end], ['#fffbe6', 1.8 + 2.4 * grown + 4 * end, 0]] as const) {
        g.strokeStyle = style;
        g.lineWidth = width;
        g.shadowColor = tone;
        g.shadowBlur = blur;
        g.stroke(cracks);
      }
      g.restore();
    }
    rim(grown * 0.35 + end * 0.65);
    g.restore();
  }

  function after(d: number, leave: number) {
    /** the hits after the break: each one kicks the picture again */
    let kick = 0;
    for (const [beat, p] of pulses) if (d >= beat * BEAT) kick = Math.max(kick, p * Math.exp(-(d - beat * BEAT) * 6));
    const lastHit = pulses.at(-1)![0] * BEAT, calm = 1 - clamp((d - lastHit - 1.2) / 1.6);
    const ray = clamp(d / 0.3) * (tier === 0 ? calm * 0.25 : (0.22 + 0.78 * calm) * (0.35 + 0.4 * power)) + kick * 0.4 * (tier ? 1 : 0.4);
    if (ray * (1 - leave) > 0.01) {
      g.save();
      g.translate(MID, MID);
      g.rotate(d * 0.3);
      g.globalCompositeOperation = 'lighter';
      const n = [8, 10, 14][tier]!;
      for (let i = 0; i < n; i++) {
        g.rotate(TAU / n);
        const len = 372 + 24 * power + 34 * Math.sin(i * 2.3 + d * 3) + 46 * Math.min(1, kick), fade = g.createLinearGradient(0, -200, 0, -len);
        fade.addColorStop(0, tone + Math.round(Math.min(1, ray) * (1 - leave) * 150).toString(16).padStart(2, '0'));
        fade.addColorStop(1, `${tone}00`);
        g.fillStyle = fade;
        g.beginPath();
        g.moveTo(-17, -190);
        g.lineTo(17, -190);
        g.lineTo(54, -len);
        g.lineTo(-54, -len);
        g.fill();
      }
      g.restore();
    }
    const s = (0.82 + 0.18 * elastic(clamp(d / 0.7))) * (1 + 0.05 * kick);
    g.save();
    g.translate(MID, MID);
    g.scale(s, s);
    g.translate(-MID, -MID);
    put(g, face);
    const flash = Math.exp(-d * 8) * 0.92 + (tier === 2 ? Math.max(0, kick - 0.9) * 0.5 : 0);
    if (flash > 0.02) {
      g.fillStyle = `rgba(255,250,232,${flash})`;
      g.fill(disc);
    }
    rim(0.25 + 0.75 * Math.exp(-d * 1.6) + kick * 0.5);
    g.restore();
    // a ring runs out from the break and from every strong hit after it
    for (const [at, p] of [[0, 1], ...pulses.map(([b, p]) => [b * BEAT, p] as const).filter(([, p]) => p > 0.6)] as const) {
      const u = (d - at) / 0.65;
      if (u < 0 || u >= 1) continue;
      g.save();
      g.strokeStyle = tone;
      g.globalAlpha = (1 - u) ** 1.5 * Math.min(1, p);
      g.lineWidth = 20 * p * (1 - u) + 1;
      g.beginPath();
      g.arc(MID, MID, RAD + 10 + 185 * (1 - (1 - u) ** 3), 0, TAU);
      g.stroke();
      g.restore();
    }
    const left = clamp(1.2 - d * 1.05);
    if (left <= 0) return;
    const drag = (1 - Math.exp(-d * 1.7)) / 1.7;
    for (const { path, at, vx, vy, spin } of shards) {
      g.save();
      g.globalAlpha = left;
      g.translate(at[0] + vx * drag, at[1] + vy * drag + 760 * d * d);
      g.rotate(spin * d);
      g.scale(1, Math.cos(d * spin * 0.9) * 0.35 + 0.65);
      g.translate(-at[0], -at[1]);
      g.save();
      g.clip(path);
      g.drawImage(shut.canvas, 0, 0);
      g.restore();
      g.globalAlpha = left * Math.exp(-d * 3);
      g.strokeStyle = tone;
      g.lineWidth = 4;
      g.stroke(path);
      g.restore();
    }
  }
  /** `leave` 0–1: on its way back to its place */
  return (t: number, leave = 0) => {
    g.clearRect(0, 0, SIZE, SIZE);
    if (t < boom) before(t);
    else after(t - boom, leave);
  };
}
