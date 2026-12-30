// Lettering, pictures and faceted surfaces shared by the map markers, the interface and the rulebook.
window.realmLook = (() => {
  const FACE = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif',
    gauge = document.createElement('canvas').getContext('2d');
  // a number as SVG: cream with a dark rim, readable on any ground
  function num(value, h = 24) {
    const t = String(value);
    gauge.font = '700 17px ' + FACE;
    const w = gauge.measureText(t).width + 5;
    return (
      '<svg class="num" role="img" aria-label="' + t + '" style="height:' + h + 'px" viewBox="0 0 ' + w.toFixed(1) + ' 16.8">' +
      '<text x="' + (w / 2).toFixed(1) + '" y="14.3" text-anchor="middle">' + t + '</text></svg>'
    );
  }
  // the same number on a canvas, for the markers on the map
  function drawNumber(c, text, cx, cy, h, maxW, ink = '#fff4d6', line = '#22110a') {
    let size = h * 1.45;
    const font = () => (c.font = '700 ' + size + 'px ' + FACE);
    font();
    while (c.measureText(text).width > maxW && size > 12) {
      size -= 2;
      font();
    }
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.lineJoin = 'round';
    c.lineWidth = h * 0.24;
    c.strokeStyle = line;
    c.strokeText(text, cx, cy + h * 0.5);
    c.fillStyle = ink;
    c.fillText(text, cx, cy + h * 0.5);
  }
  // a sheet of flat planes, like the figures: jittered triangles lit from the upper left
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const tone = (h, k) => '#' + rgb(h).map((v) => Math.round(Math.max(0, Math.min(255, k > 0 ? v + (255 - v) * k : v * (1 + k)))).toString(16).padStart(2, '0')).join('');
  function facets(color, { w = 480, h = 320, step = 74, depth = 0.1, seed = 5, to = color } = {}) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, nx = Math.ceil(w / step), ny = Math.ceil(h / step), P = [], A = rgb(color), B = rgb(to);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push([(i / nx) * w + (i % nx ? (rnd() - 0.5) * step * 0.75 : 0), (j / ny) * h + (j % ny ? (rnd() - 0.5) * step * 0.75 : 0), rnd()]);
    const tri = (a, b, d) => {
      const t = (a[1] + b[1] + d[1]) / 3 / h, l = 1 + ((b[2] - a[2]) * 0.8 + (d[2] - a[2]) * 0.6) * depth * 2;
      x.fillStyle = x.strokeStyle = 'rgb(' + A.map((v, i) => Math.min(255, Math.round((v + (B[i] - v) * t) * l))).join() + ')'; x.lineWidth = 0.8;
      x.beginPath(); for (const p of [a, b, d]) x.lineTo(p[0], p[1]); x.closePath(); x.fill(); x.stroke();
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = P[j * (nx + 1) + i], b = P[j * (nx + 1) + i + 1], d = P[(j + 1) * (nx + 1) + i + 1], e = P[(j + 1) * (nx + 1) + i]; if ((i + j) % 2) { tri(a, b, e); tri(b, d, e); } else { tri(a, b, d); tri(a, d, e); } }
    return 'url(' + c.toDataURL('image/webp', 0.95) + ')';
  }
  // a picture that failed to load is asked for again, twice at most, instead of leaving a torn frame
  addEventListener('error', (e) => {
      const img = e.target,
        tries = +(img.dataset?.tries || 0);
      if (img.tagName !== 'IMG' || tries > 1) return;
      img.dataset.tries = tries + 1;
      setTimeout(() => (img.src = img.src.split('?')[0] + '?' + (tries + 1)), 250 * (tries + 1));
    }, true);
  const pic = (n, cls = '', alt = '') => '<img class="' + cls + '" src="art/' + n + '.webp" alt="' + alt + '" draggable="false">';
  // every surface of the interface, painted once and handed to the style sheet
  async function dress(colors, breathe) {
    const css = document.documentElement.style;
    for (const [i, c] of colors.entries()) {
      css.setProperty('--cloth' + i, facets(tone(c, 0.06), { to: tone(c, -0.4), w: 420, h: 120, step: 52, depth: 0.09, seed: 7 + i }));
      await breathe?.();
    }
    const sheets = {
      gold: ['#e2ac48', '#a8701f', 300, 300, 46, 0.16],
      enamel: ['#2d4a5c', '#182a38', 300, 300, 62, 0.13],
      ruby: ['#b8382c', '#7c1f1b', 300, 300, 62, 0.12],
      paper: ['#f0e2bf', '#dcc696', 900, 420, 92, 0.035],
      night: ['#24394a', '#14222e', 700, 700, 110, 0.09],
      teal: ['#2f7f86', '#17494f', 300, 300, 62, 0.12],
    };
    for (const [k, [a, b, w, h, step, depth]] of Object.entries(sheets)) {
      css.setProperty('--' + k, facets(a, { to: b, w, h, step, depth, seed: k.length * 31 }));
      await breathe?.();
    }
    css.setProperty('--page', facets('#f7ecd0', { to: '#efdfb9', w: 900, h: 1100, step: 210, depth: 0.011, seed: 91 }));
  }
  return { num, drawNumber, facets, tone, pic, dress };
})();
