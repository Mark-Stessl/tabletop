// Gemalte Karten: vier Rückseiten zur Auswahl und die echte Vorderseite für den Ablagestapel. Maße 256 x 384.
window.wkCards = (() => {
  const T = Math.PI * 2, G = '#ffd98a';
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const disc = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, T); c.fillStyle = f; c.fill(); };
  const ring = (c, x, y, r, w, s = G) => { c.beginPath(); c.arc(x, y, r, 0, T); c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
  const star = (c, x, y, r, n = 4, k = 0.36, f = G) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i % 2 ? r * k : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.closePath(); c.fillStyle = f; c.fill(); };
  const cloud = (c, x, y, s, f) => { c.fillStyle = f; c.beginPath(); for (const [a, b, r] of [[-34, 0, 15], [-16, -10, 20], [8, -16, 24], [30, -4, 17], [46, 2, 11], [-4, 4, 18]]) { c.moveTo(x + (a + r) * s, y + b * s); c.arc(x + a * s, y + b * s, r * s, 0, T); } c.fill(); };
  function base(c, inner, outer, edge) {
    c.clearRect(0, 0, 256, 384);
    c.save(); rr(c, 0, 0, 256, 384, 20); c.clip();
    c.fillStyle = edge; c.fillRect(0, 0, 256, 384);
    const g = c.createRadialGradient(128, 160, 10, 128, 190, 230); g.addColorStop(0, inner); g.addColorStop(1, outer);
    rr(c, 9, 9, 238, 366, 14); c.fillStyle = g; c.fill();
    rr(c, 9, 9, 238, 366, 14); c.clip();
  }
  function finish(c, plate, ink = '#fff3cf') {
    c.restore();
    c.strokeStyle = G; c.lineWidth = 2.5; rr(c, 16, 16, 224, 352, 10); c.stroke();
    // the plaque with the word
    c.fillStyle = plate; rr(c, 36, 296, 184, 50, 12); c.fill(); c.lineWidth = 3; c.stroke();
    c.fillStyle = ink; c.font = '700 33px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = '4px'; c.fillText('KARTEN', 130, 323); c.letterSpacing = '0px'; c.textBaseline = 'alphabetic';
  }
  const backs = [
    function rose(c) {
      base(c, '#2f62a6', '#0d1a45', '#d9a24a');
      for (let i = 0; i < 48; i++) { c.save(); c.translate(128, 154); c.rotate(i * T / 48); c.fillStyle = '#ffffff12'; c.fillRect(-1, 104, 2, 300); c.restore(); }
      ring(c, 128, 154, 98, 5); ring(c, 128, 154, 88, 1.5);
      for (let i = 0; i < 32; i++) { c.save(); c.translate(128, 154); c.rotate(i * T / 32); c.fillStyle = G; c.fillRect(-1.5, 78, 3, i % 4 ? 5 : 11); c.restore(); }
      for (const [turn, len, a, b] of [[Math.PI / 4, 58, '#d8402f', '#8f1f1c'], [0, 84, '#ffe6a6', '#c9852f']]) for (let i = 0; i < 4; i++) { c.save(); c.translate(128, 154); c.rotate(turn + i * T / 4); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 15, -17); c.lineTo(0, -len); c.fillStyle = s < 0 ? a : b; c.fill(); } c.restore(); }
      disc(c, 128, 154, 13, '#13234f'); disc(c, 128, 154, 8, G);
      cloud(c, 40, 282, 1, '#5f8fd4'); cloud(c, 214, 284, 1.05, '#5f8fd4'); cloud(c, 126, 292, 1.2, '#8fb6ea');
      finish(c, '#122050');
    },
    function balloon(c) {
      base(c, '#3f63b5', '#141a4a', '#d9a24a');
      for (const [x, y, r] of [[44, 54, 7], [210, 46, 9], [34, 150, 5], [222, 140, 6], [196, 214, 5], [58, 222, 6]]) star(c, x, y, r);
      cloud(c, 48, 196, 0.8, '#6e93d6'); cloud(c, 212, 112, 0.7, '#6e93d6');
      const hull = () => { c.beginPath(); c.moveTo(128, 36); c.bezierCurveTo(74, 36, 48, 72, 48, 112); c.bezierCurveTo(48, 152, 92, 174, 108, 204); c.lineTo(148, 204); c.bezierCurveTo(164, 174, 208, 152, 208, 112); c.bezierCurveTo(208, 72, 182, 36, 128, 36); };
      c.save(); hull(); c.fillStyle = '#d8402f'; c.fill(); c.clip();
      for (const [w, f] of [[52, '#ffc84e'], [21, '#d8402f']]) { c.beginPath(); c.ellipse(128, 118, w, 96, 0, 0, T); c.fillStyle = f; c.fill(); }
      const s = c.createLinearGradient(48, 0, 208, 0); s.addColorStop(0, '#ffffff33'); s.addColorStop(0.5, '#0000'); s.addColorStop(1, '#30083a77'); c.fillStyle = s; c.fillRect(40, 30, 180, 180); c.restore();
      hull(); c.lineWidth = 4; c.strokeStyle = '#26103a'; c.stroke();
      c.strokeStyle = '#e8bd74'; c.lineWidth = 2.5; for (const [a, b] of [[110, 112], [128, 128], [146, 144]]) { c.beginPath(); c.moveTo(a, 206); c.lineTo(b, 230); c.stroke(); }
      rr(c, 106, 229, 44, 32, 7); c.fillStyle = '#a5642b'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#26103a'; c.stroke(); rr(c, 102, 226, 52, 9, 4); c.fillStyle = '#e0a258'; c.fill(); c.stroke();
      star(c, 128, 112, 19, 5, 0.45, '#fff3cf');
      cloud(c, 48, 288, 1.15, '#8fb0ea'); cloud(c, 206, 290, 1.2, '#8fb0ea'); cloud(c, 128, 300, 1.2, '#b7cdf5');
      finish(c, '#1b2560');
    },
    function crank(c) {
      base(c, '#8a5328', '#3a1e0e', '#d9a24a');
      c.fillStyle = '#2a140955'; for (let y = 40; y < 384; y += 44) c.fillRect(0, y, 256, 3);
      const gear = (x, y, r, n, a, f, d) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = d; for (let i = 0; i < n; i++) { c.rotate(T / n); rr(c, -r * 0.14, -r * 1.2, r * 0.28, r * 0.4, 3); c.fill(); } disc(c, 0, 0, r, d); disc(c, 0, 0, r * 0.88, f); c.restore(); };
      gear(66, 238, 34, 10, 0.1, '#c9812f', '#7c4417'); disc(c, 66, 238, 12, '#3a1e0e'); gear(200, 70, 28, 9, 0.3, '#c9812f', '#7c4417'); disc(c, 200, 70, 10, '#3a1e0e');
      gear(128, 150, 72, 14, 0, '#f2bb56', '#9c5c1f'); disc(c, 128, 150, 50, '#16285f'); ring(c, 128, 150, 50, 4, '#7c4417');
      c.save(); c.beginPath(); c.arc(128, 150, 48, 0, T); c.clip(); star(c, 104, 122, 7); star(c, 152, 116, 5); star(c, 136, 134, 4); cloud(c, 122, 170, 0.95, '#e9f2ff'); c.restore();
      c.save(); c.translate(128, 150); c.rotate(0.72); c.fillStyle = '#26120a'; rr(c, -11, -112, 22, 124, 11); c.fill(); c.fillStyle = '#ffe09a'; rr(c, -7, -108, 14, 116, 7); c.fill(); disc(c, 0, 0, 13, '#26120a'); disc(c, 0, 0, 9, '#ffe09a'); disc(c, 0, -106, 21, '#26120a'); disc(c, 0, -106, 17, '#d8402f'); disc(c, -5, -112, 5, '#ff9c86'); c.restore();
      finish(c, '#4a2611');
    },
    function clock(c) {
      base(c, '#6a3fa8', '#1d1147', '#d9a24a');
      for (const [x, y, r] of [[40, 48, 8], [216, 48, 8], [36, 256, 7], [220, 256, 7], [128, 34, 6], [128, 274, 6]]) star(c, x, y, r);
      for (let i = 0; i < 20; i++) { c.save(); c.translate(128, 154); c.rotate(i * T / 20); const l = i % 2 ? 84 : 102; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, -50); c.lineTo(s * 10, -52); c.lineTo(0, -l); c.fillStyle = s < 0 ? '#ffd66e' : '#dd8a2c'; c.fill(); } c.restore(); }
      disc(c, 128, 154, 60, '#2a1409'); disc(c, 128, 154, 56, '#ffbf45');
      c.save(); c.beginPath(); c.arc(128, 154, 56, 0, T); c.clip(); c.fillStyle = '#25367f'; c.fillRect(128, 90, 70, 130); c.beginPath(); c.ellipse(128, 154, 24, 56, 0, -Math.PI / 2, Math.PI / 2); c.fillStyle = '#ffbf45'; c.fill(); star(c, 168, 128, 6); star(c, 172, 170, 5); star(c, 160, 192, 4); c.restore();
      c.strokeStyle = '#7a3c10'; c.lineWidth = 4.500; c.lineCap = 'round'; for (const x of [102, 134]) { c.beginPath(); c.arc(x, 148, 8, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); } c.beginPath(); c.arc(116, 164, 15, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke(); disc(c, 92, 166, 6, '#ff8a4a');
      finish(c, '#2b1a63');
    },
  ];
  // The front on the pile is the card of the hand itself, taken over as a picture. A browser that does not
  // hand such a picture on gets it painted.
  function face(c, i, ready) {
    const box = document.createElement('div'); box.innerHTML = wk.card(i);
    const css = [...document.styleSheets].flatMap((s) => [...s.cssRules]).filter((r) => r.selectorText?.startsWith('.tarot')).map((r) => r.cssText).join('');
    const img = new Image(), painted = () => paint(c, i, ready);
    img.onerror = painted;
    img.onload = () => {
      const p = document.createElement('canvas'); p.width = c.canvas.width; p.height = c.canvas.height;
      const x = p.getContext('2d');
      try { x.drawImage(img, 0, 0, p.width, p.height); if (!x.getImageData(p.width / 2, p.height / 2, 1, 1).data[3]) return painted(); } catch { return painted(); }
      c.clearRect(0, 0, p.width, p.height); c.drawImage(p, 0, 0); ready();
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="768" height="1152" viewBox="0 0 250 375"><foreignObject width="250" height="375"><style xmlns="http://www.w3.org/1999/xhtml">*{box-sizing:border-box;font-variant-numeric:lining-nums}' + css.replace(/[<&]/g, '') + '.tarot{box-shadow:none!important;font:15px system-ui}</style>' + new XMLSerializer().serializeToString(box.firstChild) + '</foreignObject></svg>');
  }
  function paint(c, i, ready) {
    const box = document.createElement('div'); box.innerHTML = wk.card(i);
    const hue = +box.querySelector('.tarot').style.getPropertyValue('--h'), svg = box.querySelector('svg'), name = box.querySelector('b').textContent, text = box.querySelector('span').textContent;
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', 480); svg.setAttribute('height', 408);
    const img = new Image();
    img.onload = () => {
      c.save(); c.setTransform(c.canvas.width / 256, 0, 0, c.canvas.height / 384, 0, 0);
      c.clearRect(0, 0, 256, 384); rr(c, 0, 0, 256, 384, 18); c.clip();
      let g = c.createLinearGradient(0, 0, 256, 384); [[0, '#fff6c1'], [0.28, '#d39342'], [0.49, '#fff5b5'], [0.8, '#bf7033'], [1, '#ffe4a0']].forEach((s) => g.addColorStop(...s)); c.fillStyle = g; c.fillRect(0, 0, 256, 384);
      g = c.createRadialGradient(128, 180, 8, 128, 180, 190); g.addColorStop(0, `hsl(${hue} 91% 65%)`); g.addColorStop(0.6, `hsl(${hue} 78% 39%)`); g.addColorStop(1, '#111535');
      c.save(); rr(c, 8, 8, 240, 206, [14, 14, 0, 0]); c.clip(); c.fillStyle = g; c.fillRect(8, 8, 240, 206); c.drawImage(img, 8, 9, 240, 204); c.restore();
      g = c.createLinearGradient(0, 204, 0, 252); g.addColorStop(0, `hsl(${hue} 62% 29%)`); g.addColorStop(1, '#131537'); c.fillStyle = g; c.fillRect(5, 204, 246, 48); c.strokeStyle = '#ffdb85'; c.lineWidth = 2; c.strokeRect(5, 204, 246, 48);
      c.fillStyle = '#ffedc5'; c.fillRect(9, 253, 238, 122);
      c.textAlign = 'center'; c.fillStyle = '#fff3be'; c.font = '700 31px Georgia'; c.fillText(name, 128, 239, 238);
      c.fillStyle = '#271e3e'; c.font = '700 18px system-ui';
      const rows = ['']; for (const w of text.split(' ')) { const t = (rows.at(-1) + ' ' + w).trim(); if (c.measureText(t).width > 222) rows.push(w); else rows[rows.length - 1] = t; }
      rows.forEach((r, k) => c.fillText(r, 128, 320 + (k - (rows.length - 1) / 2) * 22)); c.restore(); ready();
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.outerHTML);
  }
  return { names: ['Windrose', 'Ballon', 'Wolkenkurbel', 'Sternenuhr'], back(c, n) { c.save(); c.setTransform(c.canvas.width / 256, 0, 0, c.canvas.height / 384, 0, 0); backs[n](c); c.restore(); }, face };
})();
