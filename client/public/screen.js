// What the menu behind Esc says about the picture, for this page and the games in pages of their own. Runs before
// everything else, so each scene simply asks the browser as always: devicePixelRatio is lower with simpler graphics,
// and "prefers-reduced-motion" is true when somebody wants it calm here, whatever the computer says.
(() => {
  const KEY = 'tabletop.screen', QUERY = /^\(prefers-reduced-motion:\s*reduce\)$/;
  const read = () => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { quality: [0, 1].includes(s.quality) ? s.quality : 2, calm: s.calm === true };
    } catch {
      return { quality: 2, calm: false };
    }
  };
  let now = read();
  const ask = window.matchMedia.bind(window), calmers = new Set();
  window.matchMedia = (q) => {
    const real = ask(q);
    if (!QUERY.test(q)) return real;
    const hears = new Map(), heard = () => mq.onchange?.({ matches: mq.matches, media: q });
    const mq = {
      media: q,
      onchange: null,
      get matches() { return now.calm || real.matches; },
      addEventListener(_, f) {
        if (!f || hears.has(f)) return;
        const run = () => (f.handleEvent ? f.handleEvent({ matches: mq.matches, media: q }) : f({ matches: mq.matches, media: q }));
        hears.set(f, run), calmers.add(run), real.addEventListener('change', run);
      },
      removeEventListener(_, f) {
        const run = hears.get(f);
        run && (hears.delete(f), calmers.delete(run), real.removeEventListener('change', run));
      },
      addListener(f) { mq.addEventListener('change', f); },
      removeListener(f) { mq.removeEventListener('change', f); },
      dispatchEvent: () => (heard(), true),
    };
    return mq;
  };
  const own = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio') || Object.getOwnPropertyDescriptor(Window.prototype, 'devicePixelRatio');
  const ratio = () => own.get.call(window);
  if (own?.get) Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => (now.quality === 2 ? ratio() : now.quality === 1 ? Math.min(ratio(), 1.25) * 0.8 : Math.min(ratio(), 1) * 0.6) });
  const take = (next) => {
    const calm = next.calm !== now.calm, sharp = next.quality !== now.quality;
    now = next;
    if (calm) [...calmers].forEach((run) => run());
    // most scenes measure themselves again when the window changes
    if (sharp) dispatchEvent(new Event('resize'));
  };
  window.tabletopScreen = {
    get: () => now,
    set(part) {
      const next = { ...now, ...part };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: for this visit */ }
      take(next);
    },
  };
  // the games in frames, and other tabs, hear it from the browser
  addEventListener('storage', (e) => e.key === KEY && take(read()));
})();
