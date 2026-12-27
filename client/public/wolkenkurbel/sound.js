// Every sound is calculated here, nothing is recorded.
// Paper rustles high and uneven; wood answers between 1 and 5 kHz, hardly below. Both follow measurements of real dice and cards.
// Wind: a calm breeze that slowly breathes; gusts only belong to a flight or a fall.
window.wkKlang = (() => {
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
  // state variable filter, gives the band around f
  const band = (sr) => { let l = 0, b = 0; return (x, f, q) => { const g = 2 * Math.sin(Math.PI * Math.min(f, sr / 6.5) / sr); l += g * b; const h = x - l - b / q; b += g * h; return b / q; }; };
  // state variable filter that stays true up to the top of the hearing range: [low, band, high]
  const svf = (sr) => { let a = 0, b = 0; return (x, f, q) => { const g = Math.tan(Math.PI * Math.min(f, sr * 0.45) / sr), k = 1 / q, h = (x - (g + k) * a - b) / (1 + g * (g + k)), m = g * h + a, l = g * m + b; a = g * h + m; b = g * m + l; return [l, m * k, h]; }; };
  // Paper on paper: a fine high rustle that is never even; the faster the card, the louder and brighter
  function swish(d, sr, at, len, loud, hz, peak = 0.7, tail = 0) {
    const n = Math.floor(len * sr), o = Math.floor(at * sr), a = svf(sr), b = svf(sr), c = svf(sr), slow = svf(sr), quick = svf(sr);
    for (let i = 0; i < n && o + i < d.length; i++) {
      const u = i / n, v = u < peak ? Math.sin(Math.PI / 2 * u / peak) ** 1.7 : tail + (1 - tail) * Math.cos(Math.PI / 2 * (u - peak) / (1 - peak)) ** 1.3 * 1, w = Math.random() * 2 - 1, f = hz * (0.72 + 0.28 * v);
      const rough = Math.exp(1.0 * Math.max(-2.2, Math.min(1.6, slow(Math.random() * 2 - 1, 38, 0.7)[0] * 22)) * 0.5 + 0.75 * Math.max(-2, Math.min(2, quick(Math.random() * 2 - 1, 420, 0.7)[0] * 7)) * 0.5);
      const top = b(a(w, f * 0.62, 0.7)[2], f * 1.35, 0.7)[0], soft = c(w, 1900, 0.6)[1] * 0.16;
      d[o + i] += (top + soft) * v * rough * loud * Math.min(1, (n - i) / (sr * 0.004));
    }
  }
  // a card hits something flat: a short clap of paper, then the pile answers low and brief
  function slap(d, sr, at, loud, { clap = 1, body = 1, hz = 2600 } = {}) {
    const o = Math.floor(at * sr), f = svf(sr), g = svf(sr), k = rnd(0.93, 1.07), low = [[128, 0.013, 0.75], [196, 0.012, 0.8], [292, 0.01, 0.62], [455, 0.007, 0.42], [760, 0.0045, 0.24]].map(([h, t, a]) => [TAU * h * k * rnd(0.98, 1.02), t, a * rnd(0.75, 1.25), rnd(-0.5, 0.5)]);
    for (let i = 0; i < sr * 0.13 && o + i < d.length; i++) {
      const t = i / sr, w = Math.random() * 2 - 1; let s = 0; const late = Math.max(0, t - 0.0025);
      for (const [h, u, a, p] of low) s += Math.sin(h * late + p) * Math.exp(-late / u) * a * Math.min(1, late / 0.0025) * 0.62 * body;
      s += (f(w, hz * k, 0.45)[1] * 1.5 + g(w, 6200, 0.6)[1] * 0.6) * (Math.exp(-t / 0.0032) + 0.1 * Math.exp(-t / 0.018)) * Math.min(1, t / 0.0004) * clap; d[o + i] += s * loud;
    }
  }
  // the card bends and springs out from under the thumb
  function flick(d, sr, at, loud) {
    const o = Math.floor(at * sr), f = svf(sr), g = svf(sr), k = rnd(0.92, 1.08);
    for (let i = 0; i < sr * 0.07 && o + i < d.length; i++) { const t = i / sr, w = Math.random() * 2 - 1, e = Math.exp(-t / 0.0026), r = 0.13 * Math.exp(-t / 0.02) * (0.55 + 0.45 * Math.sin(TAU * 92 * k * t)); d[o + i] += loud * Math.min(1, t / 0.0003) * ((f(w, 1750 * k, 0.9)[1] * 1.9 + g(w, 4600 * k, 0.6)[1] * 0.9) * (e + r)); }
  }
  // the small room around the table, so that nothing sounds glued to the ear
  function table(d, sr, wet) {
    const dry = d.slice(), near = [[0.0061, 0.3], [0.0113, 0.22], [0.0187, 0.17], [0.0279, 0.11]].map(([t, g]) => [Math.floor(t * sr), g]), combs = [0.0231, 0.0277, 0.0319, 0.0353].map((t) => { const n = Math.floor(t * sr); return { b: new Float32Array(n), n, i: 0, l: 0, g: 10 ** (-3 * t / 0.24) }; }); let y = 0;
    for (let i = 0; i < d.length; i++) { let s = 0; for (const [n, g] of near) if (i >= n) s += dry[i - n] * g; let r = 0; for (const c of combs) { const x = c.b[c.i]; c.l += 0.42 * (x - c.l); c.b[c.i] = dry[i] + c.l * c.g; c.i = (c.i + 1) % c.n; r += x; } y += 0.5 * (s + r * 0.13 - y); d[i] += y * wet; }
  }
  // A card never lands all at once: it touches with one edge, the air slips out, the rest follows in many small touches.
  // over: how long that takes, dull: upper edge of the paper sound, deep: how much the pile below answers
  function land(d, sr, at, loud, { over = 0.012, dull = 3200, deep = 1, dry = 1 } = {}) {
    const o = Math.floor(at * sr), touch = Array.from({ length: 26 }, () => [over * Math.random() ** 1.5, rnd(0.25, 1)]).map(([t, g]) => [Math.floor(t * sr), g * Math.exp(-t / over * 1.1)]), n = Math.floor(0.12 * sr), e = new Float32Array(n);
    touch.push([0, 0.8], [Math.floor(over * rnd(0.35, 0.6) * sr), 1.4]); for (const [s, g] of touch) for (let i = 0; i < sr * 0.004 && s + i < n; i++) e[s + i] += g * Math.exp(-i / sr / 0.0008);
    const a = svf(sr), b = svf(sr), air = svf(sr), low = [[138, 1.7, 1], [242, 1.8, 0.95], [410, 1.7, 0.62], [690, 1.5, 0.3]].map(([f, q, g]) => [svf(sr), f * rnd(0.92, 1.08), q, g * rnd(0.8, 1.2)]); let h = 0;
    for (let i = 0; i < n && o + i < d.length; i++) { const w = Math.random() * 2 - 1, x = e[i] * w; h += 0.35 * (e[i] * (0.45 + 0.75 * w) - h); let s = b(a(x, 1500, 0.5)[2] * 0.75 + x * 0.25, dull, 0.6)[0] * dry + air(x, 6400, 0.7)[1] * 0.4 * dry; for (const [f, z, q, g] of low) s += f(h, z, q)[1] * g * deep * 2.1; d[o + i] += s * loud * Math.min(1, (n - i) / 900); }
  }
  // uneven faint echoes, for everything that knocks: evenly spaced ones would ring
  function echo(d, sr, wet) { const dry = d.slice(), tail = new Float32Array(d.length); for (let k = 0; k < 60; k++) { const t = 0.004 + 0.11 * Math.random() ** 1.6, o = Math.floor(t * sr), g = (Math.random() < 0.5 ? -1 : 1) * 0.13 * Math.exp(-t / 0.035); for (let i = o; i < d.length; i++) tail[i] += dry[i - o] * g; } let y = 0; for (let i = 0; i < d.length; i++) { y += 0.4 * (tail[i] - y); d[i] += y * wet; } }
  const styles = { leg: 'satt', rein: 'satt' };
  // a gust that passes by: swells, changes its colour, is gone
  function gust(d, sr, len, from, top, end, peak, whirl) {
    const f = band(sr), f2 = band(sr); let p = 0, q = 0;
    for (let i = 0; i < d.length; i++) {
      const u = i / sr / len; if (u >= 1) break; const w = Math.random() * 2 - 1; p = 0.985 * p + w * 0.12; q = 0.8 * q + w * 0.4;
      const hz = u < peak ? from * (top / from) ** (u / peak) : top * (end / top) ** ((u - peak) / (1 - peak)), swell = u < peak ? Math.sin(Math.PI / 2 * u / peak) ** 1.6 : Math.cos(Math.PI / 2 * (u - peak) / (1 - peak)) ** 1.5, spin = 1 - whirl * (0.5 + 0.5 * Math.sin(TAU * (3.2 * i / sr + 1.7 * (i / sr) ** 2)));
      d[i] += (f(p + q, hz, 0.75) + 0.12 * f2(q, hz * 1.9, 1.1)) * swell * spin;
    }
  }
  // [length, loudest point, room, what is in it]
  const kinds = {
    // drawn from the pile: slides faster and faster, springs free
    zieh: [0.44, 0.14, 0.4, (d, sr) => { const l = rnd(0.17, 0.21); swish(d, sr, 0, l, 1, rnd(5600, 6400), 0.86); flick(d, sr, l * 0.95, 0.62); swish(d, sr, l * 0.97, 0.09, 0.26, 4600, 0.15); }],
    // arrives among the others in the hand
    hand: [0.26, 0.1, 0.4, (d, sr) => { swish(d, sr, 0, 0.09, 0.6, 5600, 0.7); land(d, sr, 0.075, 0.5, { deep: 0.4, dull: 3800 }); }],
    // taken out of the hand
    spiel: [0.28, 0.12, 0.4, (d, sr) => swish(d, sr, 0, rnd(0.11, 0.14), 1, 5800, 0.6)],
    // laid down: glides in, claps flat onto the pile
    leg: [0.42, 0.27, 0.4, (d, sr) => {
      const s = styles.leg, l = rnd(0.1, 0.13);
      if (s === 'sanft') { swish(d, sr, 0, l, 0.55, 5800, 0.7, 0.35); land(d, sr, l * 0.9, 0.8, { over: 0.018, dull: 3000, deep: 0.7 }); swish(d, sr, l * 0.95, 0.075, 0.2, 5000, 0.12); }
      if (s === 'satt') { swish(d, sr, 0, l, 0.36, 5600, 0.7, 0.35); land(d, sr, l * 0.92, 1.15, { over: 0.01, dull: 2600, deep: 1.25 }); swish(d, sr, l, 0.05, 0.12, 4600, 0.12); }
      if (s === 'flott') { swish(d, sr, 0, l * 0.75, 0.8, 6200, 0.85); land(d, sr, l * 0.72, 1, { over: 0.006, dull: 5200, deep: 0.6, dry: 1.3 }); swish(d, sr, l * 0.75, 0.06, 0.24, 5200, 0.12); }
    }],
    // pushed back into the pile: edge first, rustles in, a soft tap to square it
    rein: [0.55, 0.23, 0.4, (d, sr) => {
      const s = styles.rein, l = rnd(0.2, 0.24);
      if (s === 'sanft') { swish(d, sr, 0, l, 0.75, 5700, 0.45, 0.2); land(d, sr, l * 0.96, 0.6, { over: 0.016, dull: 2800, deep: 0.7 }); }
      if (s === 'satt') { swish(d, sr, 0, l * 0.55, 0.5, 5400, 0.6); swish(d, sr, l * 0.45, l * 0.6, 0.75, 6000, 0.4, 0.3); land(d, sr, l, 1, { over: 0.009, dull: 3000, deep: 1.1 }); land(d, sr, l + rnd(0.07, 0.085), 0.4, { over: 0.008, dull: 2600, deep: 0.9 }); }
    }],
    faecher: [0.72, 0.19, 0.4, (d, sr) => { for (let i = 0; i < 7; i++) { const t = i * 0.056 + rnd(0, 0.014), g = 1 - i * 0.08; swish(d, sr, t, 0.07, 0.42 * g, rnd(5000, 6200), 0.7); flick(d, sr, t + 0.058, 0.42 * g * rnd(0.7, 1.1)); } }],
    hoch: [1.75, 0.15, 0, (d, sr) => gust(d, sr, 1.7, 200, 560, 300, 0.45, 0)],
    sturz: [1.55, 0.16, 0, (d, sr) => gust(d, sr, 1.5, 560, 420, 170, 0.32, 0.25)],
    plumps: [0.34, 0.24, 0.4, (d, sr) => slap(d, sr, 0.002, 1, { clap: 0.16, body: 1.2, hz: 900 })],
  };
  function make(ctx, name) {
    const [len, top, wet, fill] = kinds[name], sr = ctx.sampleRate, b = ctx.createBuffer(1, Math.ceil(sr * len), sr), d = b.getChannelData(0); fill(d, sr); if (wet) (name === 'zieh' || name === 'faecher' ? table : echo)(d, sr, name === 'zieh' || name === 'faecher' ? wet : 0.8);
    let y = 0, p = 0; const a = 1 - Math.exp(-TAU * (name === 'zieh' ? 4800 : 11000) / sr); for (let i = 0; i < d.length; i++) { y += a * (d[i] - y); d[i] = y * Math.min(1, (d.length - i) / 600); p = Math.max(p, Math.abs(d[i])); }
    for (let i = 0; i < d.length; i++) d[i] *= top / p; return b;
  }
  // ---- wind
  function pink(ctx, sec) {
    const sr = ctx.sampleRate, x = Math.floor(sr * 0.5), n = Math.floor(sr * sec), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const t = new Float32Array(n + x), d = b.getChannelData(c); let p = 0, q = 0, r = 0; for (let i = 0; i < n + x; i++) { const w = Math.random() * 2 - 1; p = 0.99765 * p + w * 0.099046; q = 0.963 * q + w * 0.2965164; r = 0.57 * r + w * 1.0526913; t[i] = (p + q + r + w * 0.1848) * 0.16; } for (let i = 0; i < n; i++) { const k = i / x; d[i] = k < 1 ? t[i] * Math.sqrt(k) + t[n + i] * Math.sqrt(1 - k) : t[i]; } }
    return b;
  }
  const seed = Math.random() * 1000, h = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7 + seed) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const drift = (t, s) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return h(i, s) * (1 - u) + h(i + 1, s) * u; };
  const speed = (t) => { return 0.34 + 0.24 * drift(t / 9, 1) + 0.09 * drift(t / 4.5, 2); };
  function wind(ctx, out) {
    const src = ctx.createBufferSource(); src.buffer = pink(ctx, 11); src.loop = true;
    const f = (type, hz, q) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; return n; }, g = () => { const n = ctx.createGain(); n.gain.value = 0; return n; }, pan = (v) => { const n = ctx.createStereoPanner(); n.pan.value = v; return n; };
    const cut = f('highpass', 120, 0.5), low = f('lowpass', 300, 0.3), lowG = g(), mid = f('bandpass', 900, 0.6), midG = g(); src.connect(cut); cut.connect(low).connect(lowG).connect(out); cut.connect(mid).connect(f('lowpass', 750, 0.4)).connect(midG).connect(out);
    let at = null; src.start();
    return (until) => {
      if (at === null || at < ctx.currentTime - 1) at = ctx.currentTime;
      for (; at < until; at += 0.15) {
        const w = speed(at), t = at + 0.15, to = (p, v) => p.linearRampToValueAtTime(v, t);
        to(low.frequency, 210 + 260 * w); to(lowG.gain, 0.02 + 0.31 * w); to(mid.frequency, 520 + 420 * w); to(midG.gain, 0.006 + 0.3 * w * w);
      }
    };
  }
  // ---- a shooting star: a breath of air that falls, glass sparks behind it, a wide echo
  let room = null;
  function star(ctx, out, at, from = -0.7, to = 0.6) {
    if (!room || room.context !== ctx) { const n = Math.floor(ctx.sampleRate * 2.6), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l += 0.45 * (Math.random() * 2 - 1 - l); d[i] = l * Math.exp(-i / ctx.sampleRate / 0.62) * Math.min(1, i / 900); } } room = ctx.createConvolver(); room.buffer = b; }
    const all = ctx.createGain(); all.gain.value = 0.6; all.connect(out); room.disconnect(); room.connect(all);
    const p = ctx.createStereoPanner(), wet = ctx.createGain(); wet.gain.value = 0.75; p.pan.setValueAtTime(from, at); p.pan.linearRampToValueAtTime(to, at + 1.3); p.connect(all); p.connect(wet).connect(room);
    const n = ctx.createBufferSource(), b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.7), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = b;
    const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(4600, at); f.frequency.exponentialRampToValueAtTime(1300, at + 1.4); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.2, at + 0.28); g.gain.setTargetAtTime(0, at + 0.3, 0.3); n.connect(f).connect(g).connect(p); n.start(at);
    [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24].reverse().forEach((s, i) => {
      const t = at + 0.1 + i * 0.085 + rnd(0, 0.04), hz = 784 * 2 ** (s / 12), v = 0.11 * (1 - i / 15) * rnd(0.6, 1);
      for (const [m, a, len] of [[1, 1, 0.75], [2.756, 0.3, 0.3], [5.404, 0.09, 0.12]]) { if (hz * m > 11000) continue; const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.value = hz * m; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * a, t + 0.004); e.gain.setTargetAtTime(0, t + 0.004, len / 4); o.connect(e).connect(p); o.start(t); o.stop(t + len * 2); }
    });
  }
  return { styles, make, wind, star, names: Object.keys(kinds) };
})();
