// Computed-style harness: paste into the page (javascript_tool). Drives the UI through states and keeps
// the computed style of every element, so the app before and after a CSS change can be compared exactly.
//   await __H.run(['landing','lobby'], ['Mensch','Stadtgold'])  -> stores results in window.name
//   (navigate the same tab to the other origin, run again, then)  __H.diff()
window.__H = (() => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const VOLATILE = new Set(['transform', 'opacity', 'filter', 'perspective-origin', 'transform-origin', 'translate', 'rotate', 'scale', 'clip-path', 'inline-size', 'block-size', 'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height', 'inset-inline-start', 'inset-inline-end', 'inset-block-start', 'inset-block-end', 'padding-block-start', 'padding-block-end', 'padding-inline-start', 'padding-inline-end', 'margin-block-start', 'margin-block-end', 'margin-inline-start', 'margin-inline-end', 'border-block-start-width', 'border-block-end-width', 'border-inline-start-width', 'border-inline-end-width', 'border-block-start-color', 'border-block-end-color', 'border-inline-start-color', 'border-inline-end-color', 'border-block-start-style', 'border-block-end-style', 'border-inline-start-style', 'border-inline-end-style', 'caret-color', 'z-index']);
  const probes = {};
  const defaults = (tag) => {
    if (probes[tag]) return probes[tag];
    const e = document.createElement(tag);
    e.style.cssText = 'position:absolute;left:-9999px;top:0;all:initial';
    document.body.appendChild(e);
    const cs = getComputedStyle(e);
    const o = {};
    for (const p of cs) o[p] = cs.getPropertyValue(p);
    e.remove();
    return (probes[tag] = o);
  };
  const pathOf = (e) => {
    const parts = [];
    for (let n = e; n && n !== document.body; n = n.parentElement) {
      const sibs = [...n.parentElement.children].filter((x) => x.tagName === n.tagName);
      parts.unshift(n.tagName.toLowerCase() + (sibs.length > 1 ? ':' + sibs.indexOf(n) : ''));
    }
    return parts.join('>');
  };
  const sample = () => {
    const out = {};
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
      if (/^(script|style|canvas|link|meta|noscript)$/i.test(e.tagName)) continue;
      const path = pathOf(e);
      if (!path.startsWith('div>div>div:1')) continue; // the 3D backdrop moves on its own
      const cs = getComputedStyle(e);
      const d = defaults(e.tagName.toLowerCase());
      const o = {};
      for (const p of cs) {
        if (VOLATILE.has(p)) continue;
        const v = cs.getPropertyValue(p);
        if (v !== d[p]) o[p] = v;
      }
      const r = e.getBoundingClientRect();
      o['@size'] = `${Math.round(r.width)},${Math.round(r.height)}`;
      out[path] = o;
    }
    return out;
  };
  /** wait until the DOM stopped changing and no finite animation/transition is running */
  const settle = async (max = 4500) => {
    const t0 = Date.now();
    let last = '';
    let since = Date.now();
    while (Date.now() - t0 < max) {
      const running = document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)).length;
      const sig = document.querySelectorAll('body *').length + ':' + running;
      if (sig !== last || running) { last = sig; since = Date.now(); }
      if (Date.now() - since > 700) return;
      await sleep(100);
    }
  };
  const snap = async () => {
    await settle();
    const a = sample();
    await sleep(160);
    const b = sample();
    const out = {};
    for (const k of Object.keys(a)) {
      const o = {};
      for (const p of Object.keys(a[k])) if (b[k] && a[k][p] === b[k][p]) o[p] = a[k][p];
      out[k] = o;
    }
    return out;
  };
  const click = (re, root = document) => {
    const b = [...root.querySelectorAll('button,[role=radio],a')].find((x) => re.test((x.getAttribute('aria-label') || '') + ' ' + x.textContent));
    if (!b) throw new Error('no button ' + re);
    b.click();
  };
  const setName = (v) => {
    const inp = document.querySelector('input[placeholder^="z. B."]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, v);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const GAMES = { Mensch: /Mensch/, Stadtgold: /Stadtgold/, Farbblitz: /Farbblitz/, Hoppelstumpf: /Hoppelstumpf/, Orakel: /Orakel/ };
  const run = async (states, games, save = false) => {
    const res = {};
    for (const g of games) {
      location.href.includes('?') && history.replaceState(null, '', location.pathname);
      await sleep(300);
      click(GAMES[g], document.querySelector('[role=radiogroup]'));
      await sleep(500);
      if (states.includes('landing')) res[`landing-${g}`] = await snap();
      setName('Perf');
      await sleep(300);
      if (states.includes('landing-named')) res[`landing-named-${g}`] = await snap();
      click(/Raum erstellen/);
      await sleep(3000);
      if (states.includes('lobby')) res[`lobby-${g}`] = await snap();
      try {
        click(/Bot/);
        await sleep(1200);
      } catch {}
      if (states.includes('lobby-bot')) res[`lobby-bot-${g}`] = await snap();
      if (states.includes('game')) {
        try {
          if (g === 'Orakel') { click(/Bot/); await sleep(1200); }
          if (g === 'Stadtgold') { click(/Nächste Figur/); await sleep(800); }
          click(/Spiel starten|Karten mischen|Los geht/);
          await sleep(7000);
          for (let i = 0; i < 40 && document.querySelector('.sg-loading, .sg-intro'); i++) await sleep(500);
          await sleep(1500);
          res[`game-${g}`] = await snap();
        } catch (e) {
          res[`game-${g}`] = { error: String(e) };
        }
      }
      // back to the landing page
      try {
        click(/Verlassen|Zurück zur Spiel/);
        await sleep(500);
        click(/Wirklich verlassen/);
      } catch {}
      await sleep(1500);
    }
    window.__last = { ...(window.__last || {}), ...res };
    if (save) window.name = JSON.stringify({ ...JSON.parse(window.name || '{}'), ...res });
    return Object.fromEntries(Object.entries(res).map(([k, v]) => [k, Object.keys(v).length]));
  };
  const diff = (limit = 40) => {
    const A = JSON.parse(window.name || '{}');
    const B = window.__last || {};
    const lines = [];
    let total = 0;
    for (const st of Object.keys(A)) {
      const a = A[st];
      const b = B[st];
      if (!b) { lines.push(st + ': not captured now'); continue; }
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const k of keys) {
        if (!a[k] || !b[k]) { total++; lines.push(st + ' ' + k + ': only ' + (a[k] ? 'before' : 'after')); continue; }
        const props = new Set([...Object.keys(a[k]), ...Object.keys(b[k])].filter((p) => !p.startsWith('--tw-') && p !== '--mx' && p !== '--my'));
        const d = [];
        for (const p of props) if (a[k][p] !== b[k][p] && !(p === '@size' && a[k][p] && b[k][p] && a[k][p].split(',').every((n, i) => Math.abs(n - b[k][p].split(',')[i]) <= 10))) d.push(p + ': ' + String(a[k][p]).slice(0, 60) + ' -> ' + String(b[k][p]).slice(0, 60));
        if (d.length) { total++; if (lines.length < limit) lines.push(st + ' ' + k + '\n    ' + d.slice(0, 6).join('\n    ')); }
      }
    }
    return { elementsDiffering: total, lines };
  };
  const reset = (all) => { window.__last = {}; if (all) window.name = ''; };
  return { run, snap, diff, sleep, click, reset };
})();
'ready';
