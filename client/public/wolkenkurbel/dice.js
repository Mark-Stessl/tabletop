// The die really falls: a cube with rounded corners, gravity, friction, the floor and the rim of the tray.
// Every touch it makes on the way is kept, and exactly these touches strike a calculated wooden board.
window.wkWurf = (() => {
  // the tray: its middle and how far it reaches to the sides; every map may put it somewhere else
  const at = { x: 5.36, wx: 1.9, wz: 1.03 };
  const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  const H = 0.565, R = 0.09, C = H - R, FLOOR = 0.069, G = 42, DT = 1 / 2000, STEP = 1 / 250;
  const spin = (q, x, y, z) => { const [a, b, c, d] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); return [x + d * tx + b * tz - c * ty, y + d * ty + c * tx - a * tz, z + d * tz + a * ty - b * tx]; };
  const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  // p: place, q: turn, v: speed, w: spin. Gives back the way (place and turn every 4 ms) and the touches.
  function fall(p, q, v, w) {
    p = [...p]; q = [...q]; v = [...v]; w = [...w]; const inv = 1 / ((2 * H) ** 2 / 6), way = [], hits = [], last = new Float64Array(24).fill(-1); let landed = false, calm = 0, next = 0;
    for (let n = 0; n < 5200; n++) {
      const t = n * DT; if (t >= next) { way.push([...p, ...q]); next += STEP; }
      v[1] -= G * DT; for (let k = 0; k < 3; k++) p[k] += v[k] * DT;
      const s = Math.hypot(...w); if (s > 1e-6) { const a = s * DT / 2, m = Math.sin(a) / s; q = mul([w[0] * m, w[1] * m, w[2] * m, Math.cos(a)], q); const l = Math.hypot(...q); q = q.map((x) => x / l); }
      if (p[1] - FLOOR > 1.05 && !landed) continue;
      let low = 0;
      for (let c = 0; c < 8; c++) {
        const r = spin(q, c & 1 ? C : -C, c & 2 ? C : -C, c & 4 ? C : -C);
        for (let wall = 0; wall < 3; wall++) {
          let nx = 0, ny = 0, nz = 0, deep;
          if (!wall) { ny = 1; deep = FLOOR + R - (p[1] + r[1]); }
          else { if (!landed) break; if (wall === 1) { const x = p[0] - at.x + r[0]; nx = x > 0 ? -1 : 1; deep = Math.abs(x) + R - at.wx; } else { const z = p[2] + r[2]; nz = z > 0 ? -1 : 1; deep = Math.abs(z) + R - at.wz; } }
          if (deep <= 0) continue; if (!wall) low++;
          const a = [r[0] - nx * R, r[1] - ny * R, r[2] - nz * R], u = [v[0] + w[1] * a[2] - w[2] * a[1], v[1] + w[2] * a[0] - w[0] * a[2], v[2] + w[0] * a[1] - w[1] * a[0]], vn = u[0] * nx + u[1] * ny + u[2] * nz;
          const push = Math.min(deep * 0.2, 0.004); p[0] += nx * push; p[1] += ny * push; p[2] += nz * push;
          if (vn >= 0) continue;
          const g = [a[1] * nz - a[2] * ny, a[2] * nx - a[0] * nz, a[0] * ny - a[1] * nx], e = vn < -0.16 ? (wall ? 0.4 : vn < -1.5 ? 0.46 : 0.58) : 0, j = -(1 + e) * vn / (1 + inv * (g[0] ** 2 + g[1] ** 2 + g[2] ** 2));
          const hit = (d, f) => { for (let k = 0; k < 3; k++) v[k] += d[k] * f; w[0] += inv * (a[1] * d[2] - a[2] * d[1]) * f; w[1] += inv * (a[2] * d[0] - a[0] * d[2]) * f; w[2] += inv * (a[0] * d[1] - a[1] * d[0]) * f; };
          hit([nx, ny, nz], j);
          const tx = u[0] - vn * nx, ty = u[1] - vn * ny, tz = u[2] - vn * nz, tl = Math.hypot(tx, ty, tz);
          if (tl > 1e-5) { const d = [-tx / tl, -ty / tl, -tz / tl], b = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]; hit(d, Math.min(tl / (1 + inv * (b[0] ** 2 + b[1] ** 2 + b[2] ** 2)), (wall ? 0.2 : 0.34) * j)); }
          const id = c * 3 + wall; if (t > 0.08 && -vn > 0.1 && t - last[id] > 0.0012) hits.push([t, j, -vn, p[0] + a[0] - at.x, p[2] + a[2], wall]); last[id] = t;
          if (!wall && !landed) { landed = true; const l = Math.hypot(v[0], v[2]), m = 6.5; if (l > m) v[0] *= m / l, v[2] *= m / l; const o = Math.hypot(...w); if (o > 17) for (let k = 0; k < 3; k++) w[k] *= 17 / o; }
        }
      }
      if (landed) { const f = 1 - 0.6 * DT; for (let k = 0; k < 3; k++) w[k] *= f; }
      calm = p[1] < FLOOR + H + 0.012 && Math.hypot(...v) < 0.35 && Math.hypot(...w) < 0.5 ? calm + 1 : 0; if (calm > 40) { way.push([...p, ...q]); return { way, hits, time: way.length * STEP }; }
    }
    return null;
  }
  // Chance alone decides how it tumbles; tried again until it comes to rest on the face that was rolled.
  function throwTo(up, start) {
    let best = null;
    for (let i = 0; i < 260; i++) {
      const s = start(), f = fall(s.p, s.q, s.v, s.w); if (!f) continue; const e = f.way[f.way.length - 1], y = spin(e.slice(3), ...up)[1];
      if (y > 0.999 && f.time < 2.3) { f.tries = i + 1; return f; } best ||= f;
    }
    return null;
  }

  // ---- the sound of it
  // A board has thousands of ways to swing. They lie evenly side by side, every spot wakes a different mixture.
  // ring: time in s until 1200 Hz has dropped by 20 dB, soft: length of a touch in s, tone: loudness in dB by pitch
  const BOARDS = {
    tisch: { a: 1.1, b: 0.67, bend: 12.4, cross: 4.1, ring: 0.015, soft: 0.00007, tick: 0.75, tone: [[90, -40], [250, -29], [500, -21], [800, -11], [1250, -5], [2000, -1], [3150, 0], [5000, 0], [8000, -4], [12000, -14]] },
    tablett: { a: 0.95, b: 0.6, bend: 9.2, cross: 3.4, ring: 0.02, soft: 0.00012, tick: 0.5, tone: [[90, -36], [250, -25], [500, -14], [800, -6], [1250, -1], [2000, 0], [3150, -2], [5000, -6], [8000, -12], [12000, -24]] },
    leder: { a: 1.2, b: 0.8, bend: 8.2, cross: 4.4, ring: 0.009, soft: 0.0002, tick: 0.45, tone: [[90, -26], [160, -18], [315, -10], [630, -4], [1250, 0], [2000, -1], [3150, -3], [5000, -8], [8000, -16], [12000, -30]] },
  };
  // under the pilots: a felted playing piece on the board, a boot on planks
  const GROUND = {
    figur: { a: 0.7, b: 0.45, bend: 9.2, cross: 3.4, ring: 0.0125, soft: 0.0004, tick: 0.05, tone: [[90, -34], [200, -18], [315, -5], [470, 0], [800, -7], [1250, -15], [2000, -23], [3150, -32], [8000, -60]] },
    // a playing card swings all over at once and is quiet again after a few thousandths of a second
    karte: { a: 0.9, b: 0.62, bend: 9.2, cross: 5.1, ring: 0.0075, soft: 0.00006, tick: 0.9, tone: [[90, -40], [250, -24], [500, -15], [900, -7], [1600, -1], [2600, 0], [4200, -2], [6500, -6], [9000, -13], [12000, -24]] },
    // only the fine surface of the paper
    papier: { a: 0.8, b: 0.55, bend: 14, cross: 7, ring: 0.007, soft: 0.00004, tick: 0.5, tone: [[90, -70], [900, -34], [1800, -20], [2800, -9], [4300, -2], [6200, 0], [8500, -4], [12000, -13]] },
    seide: { a: 0.8, b: 0.55, bend: 14, cross: 7, ring: 0.007, soft: 0.00007, tick: 0.3, tone: [[90, -60], [700, -26], [1300, -13], [2200, -3], [3400, 0], [5000, -5], [7000, -13], [12000, -30]] },
    weich: { a: 0.9, b: 0.62, bend: 9.2, cross: 5.1, ring: 0.007, soft: 0.00025, tick: 0.25, tone: [[90, -30], [250, -13], [450, -3], [800, 0], [1400, -3], [2400, -9], [4200, -18], [9000, -38]] },
    stiefel: { a: 1.3, b: 0.8, bend: 9.2, cross: 3.4, ring: 0.014, soft: 0.0005, tick: 0.12, tone: [[70, -12], [150, -6], [300, -5], [560, 0], [800, -2], [1250, -10], [2000, -18], [3150, -26], [8000, -50]] },
  };
  const level = (c, f) => { let i = 1; while (i < c.length - 1 && f > c[i][0]) i++; const [a, x] = c[i - 1], [b, y] = c[i]; return 10 ** ((x + (y - x) * Math.log(f / a) / Math.log(b / a)) / 20); };
  const known = {};
  function modes(name) {
    if (known[name]) return known[name]; const B = BOARDS[name] ?? GROUND[name], all = [];
    for (let m = 1; m < 90; m++) for (let n = 1; n < 90; n++) { const x = (m / B.a) ** 2 * B.bend, y = (n / B.b) ** 2 * B.cross, f = Math.PI / 2 * Math.sqrt(x * x + y * y + 1.1 * x * y); if (f > 85 && f < 11500) all.push([f, m, n]); }
    all.sort((a, b) => a[0] - b[0]);
    // where the swings lie closer than the ear can part, some of them are enough
    const out = []; let f0 = 0, skipped = 1; for (const o of all) { if (o[0] - f0 < o[0] * 0.006) { skipped++; continue; } out.push([...o, Math.sqrt(skipped) * level(B.tone, o[0]) / Math.sqrt(o[0]) * 30, B.ring / 2.303 * (o[0] / 1200) ** -0.42]); f0 = o[0]; skipped = 1; }
    return (known[name] = out);
  }
  // done in slices, so that the picture never stutters
  function* paint(hits, name, sr, room = 1) {
    const B = BOARDS[name] ?? GROUND[name], list = modes(name), end = (hits.length ? hits[hits.length - 1][0] : 0) + 0.32, N = Math.ceil(end * sr), d = new Float32Array(N), lift = 1;
    const H1 = hits.map(([t, j, v, x, z, wall]) => ({ i: Math.floor(t * sr), f: j ** 0.95, w: B.soft * Math.max(0.7, v) ** -0.2 * rnd(0.9, 1.12), x: 0.47 + x * 0.045 + (wall === 1 ? 0.13 * Math.sign(x) : 0), y: 0.44 + z * 0.06 + (wall === 2 ? 0.17 * Math.sign(z) : 0), wall }));
    let k = 0;
    for (const [f, m, n, g, tau] of list) {
      const r = Math.exp(-1 / sr / tau), c = 2 * r * Math.cos(TAU * f / sr), r2 = r * r, s = Math.sin(TAU * f / sr); let y1 = 0, y2 = 0, h = 0, still = 0; const reach = Math.ceil(tau * 7.5 * sr);
      for (let i = H1.length ? H1[0].i : N; i < N; i++) {
        let x = 0; while (h < H1.length && H1[h].i <= i) { const o = H1[h++]; x += o.f * g * s * Math.sin(m * Math.PI * o.x) * Math.sin(n * Math.PI * o.y) / (1 + (f * o.w * 1.9) ** 2) * (o.wall ? 0.55 : 1); still = i + reach; }
        if (i > still) { if (h >= H1.length) break; i = H1[h].i - 1; y1 = y2 = 0; continue; }
        const y = c * y1 - r2 * y2 + x; y2 = y1; y1 = y; d[i] += y;
      }
      if (++k % 14 === 0) yield;
    }
    // the short dry tick of the die itself, pushed out of the way by the board
    for (const o of H1) { const n = Math.ceil(0.004 * sr); let a = 0, b = 0; const cut = 1 - Math.exp(-TAU * Math.min(9500, 0.9 / o.w) / sr); for (let i = 0; i < n && o.i + i < N; i++) { const t = i / sr, e = Math.exp(-t / (o.w * 2.2)) * Math.min(1, t / (o.w * 0.35)); a += cut * ((Math.random() * 2 - 1) * e - a); b += 0.2 * (a - b); d[o.i + i] += (a - b) * o.f * B.tick * 1.7; } }
    yield;
    // the room: a few hundred faint, uneven echoes that grow duller
    const L = Math.floor(0.2 * sr), taps = []; for (let i = 0; i < 90; i++) { const t = 0.0035 + 0.17 * Math.random() ** 1.7; taps.push([Math.floor(t * sr), (Math.random() < 0.5 ? -1 : 1) * 0.105 * room * Math.exp(-t / 0.045)]); }
    const wet = new Float32Array(N + L); let k2 = 0; for (const [o, g] of taps) { for (let i = 0; i < N; i++) wet[i + o] += d[i] * g; if (++k2 % 30 === 0) yield; }
    const out = new Float32Array(N + L); let y = 0, top = 0; for (let i = 0; i < N + L; i++) { y += 0.36 * (wet[i] - y); out[i] = ((d[i] || 0) + y) * Math.min(1, (N + L - i) / 2500); top = Math.max(top, Math.abs(out[i])); }
    for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] / top * 1.25) * 0.62 * lift;
    return out;
  }
  const style = { board: 'leder', step: 'figur', draw: 'zupfen' };
  // one step: the piece touches with its edge and settles, the boot comes down heel first, the wooden bar is tuned
  function step(name, sr, i) {
    if (name !== 'stabspiel') { const x = rnd(-1.2, 1.2), z = rnd(-0.5, 0.5), late = name === 'figur' ? rnd(0.007, 0.014) : rnd(0.034, 0.048); const h = name === 'figur' ? [[0.002, 1, 2, x, z, 0], [0.002 + late, rnd(0.45, 0.7), 1, x + 0.3, z, 0]] : [[0.002, 1, 2, x, z, 0], [0.006, 0.4, 1, x, z + 0.2, 0], [0.002 + late, rnd(0.5, 0.65), 1, x + 0.9, z, 0]]; return paint2(h, name, sr); }
    const f = 261.63 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i % 10] / 12), n = Math.floor(sr * 0.75), d = new Float32Array(n); let l = 0;
    for (let k = 0; k < n; k++) { const t = k / sr; l += 0.12 * ((Math.random() * 2 - 1) * Math.exp(-t / 0.004) - l); d[k] = (Math.sin(TAU * f * t) * Math.exp(-t / 0.15) + 0.16 * Math.sin(TAU * f * 3.93 * t) * Math.exp(-t / 0.028) + 0.04 * Math.sin(TAU * f * 9.4 * t) * Math.exp(-t / 0.01) + l * 0.7) * 0.5 * Math.min(1, t / 0.0018) * Math.min(1, (n - k) / 2000); }
    return d;
  }
  // at: when the throw began on the clock of ac
  function play(ac, out, hits, at) {
    if (!hits.length) return; const began = performance.now(), job = paint(hits, style.board, ac.sampleRate);
    (function go() {
      const t0 = performance.now(); let r; do r = job.next(); while (!r.done && performance.now() - t0 < 5); if (!r.done) return setTimeout(go, 0);
      const b = ac.createBuffer(1, r.value.length, ac.sampleRate), n = ac.createBufferSource(); b.copyToChannel(r.value, 0); n.buffer = b; n.connect(out);
      const late = ac.currentTime + 0.005 - at;  api.ready = performance.now() - began; late > 0 ? n.start(0, late) : n.start(at);
    })();
  }
  const all = (hits, name, sr, room) => { const j = paint(hits, name, sr, room); let r; do r = j.next(); while (!r.done); return r.value; };
  const paint2 = all;
  // Drawing a card, in two layers. Paper sticks and slips: the slide is a crowd of tiny touches, never two alike.
  // Then the edge springs off the thumb, all of it within a few thousandths of a second, and it is quiet again.
  const DRAWS = {
    schnipp: { rub: 'papier', slide: 0.07, many: 260, loud: 0.1, rise: 1.2, on: 'karte', flick: 0.75, wide: 0.0035, shake: [[0.011, 0.14]], under: 0.5 },
    gleiten: { rub: 'papier', slide: 0.15, many: 620, loud: 0.26, rise: 2.4, on: 'karte', flick: 0.6, wide: 0.004, shake: [[0.012, 0.16], [0.024, 0.07]], under: 0.22, after: 0.05 },
    zupfen: { lift: 0.3, rub: 'papier', slide: 0.08, many: 300, loud: 0.13, rise: 1, on: 'karte', flick: 0.65, wide: 0.003, shake: [], under: 0.45 },
    samtig: { rub: 'seide', slide: 0.14, many: 700, loud: 0.34, rise: 1.6, on: 'weich', flick: 0.5, wide: 0.007, shake: [], under: 0.45, after: 0.06 },
  };
  function draw(name, sr) {
    const D = DRAWS[name], len = D.slide * rnd(0.88, 1.14), x = rnd(-1, 1), z = rnd(-0.6, 0.6), rub = [], hard = [], put = (l, t, j) => l.push([Math.max(0.001, t), j, 1, x + rnd(-2.4, 2.4), z + rnd(-1.6, 1.6), 0]);
    let at = 0.004; if (D.lift) { for (let i = 0; i < 8; i++) put(hard, at + 0.0025 * Math.random(), D.lift * rnd(0.1, 0.35)); at += rnd(0.04, 0.052); }
    let slow = 0; for (let i = 0; i < D.many; i++) { const u = (i + Math.random()) / D.many; slow = 0.95 * slow + rnd(-0.3, 0.3); put(rub, at + u * len, (0.1 + 0.9 * u ** D.rise) * Math.exp(0.6 * slow + rnd(-0.9, 0.5))); }
    const off = at + len; if (D.after) for (let i = 0; i < 120; i++) { const u = Math.random(); put(rub, off + u * D.after, 0.5 * (1 - u) ** 2 * rnd(0.3, 1)); }
    put(hard, off, 0.9); for (let i = 0; i < 14; i++) { const u = Math.random() ** 1.5; put(hard, off + u * D.wide, rnd(0.12, 0.42) * (1 - 0.6 * u)); }
    for (const [t, g] of D.shake) for (let i = 0; i < 5; i++) put(hard, off + t * rnd(0.93, 1.07) + rnd(0, 0.002), g * rnd(0.3, 0.8));
    const order = (a, b) => a[0] - b[0], layers = [[paint2(rub.sort(order), D.rub, sr, 0.25), D.loud], [paint2(hard.sort(order), D.on, sr, 0.4), D.flick], [paint2([[off + 0.0015, 1, 1, x, z, 0]], 'figur', sr, 0.4), D.flick * D.under]], n = Math.floor((off + 0.16) * sr), d = new Float32Array(n);
    for (const [l, g] of layers) for (let i = 0; i < n && i < l.length; i++) d[i] += l[i] * g; for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / 2200); return d;
  }
  const lying = (p, q) => () => ({ p, q, v: [(at.x - p[0]) * 1.6 + rnd(-1.6, 1.6), rnd(8.2, 9.6), -p[2] * 1.6 + rnd(-0.5, 0.5)], w: [rnd(-15, 15), rnd(-4, 4), rnd(-15, 15)] });
  const api = { at, fall, throwTo, paint: all, slices: paint, step, steps: ['figur', 'stiefel', 'stabspiel'], draw, draws: Object.keys(DRAWS), play, lying, style, boards: Object.keys(BOARDS), modes, STEP, ready: 0 };
  return api;
})();
