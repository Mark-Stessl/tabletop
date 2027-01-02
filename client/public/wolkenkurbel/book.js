// The rulebook: big, with pictures from the game and the real cards.
window.wkStartBook = () => {
  const root0 = document.createElement('div'); root0.id = 'tome'; root0.hidden = true; root0.setAttribute('role', 'dialog'); root0.setAttribute('aria-label', 'Regelbuch'); document.body.append(root0);
  const pic = (f, cls = '', alt = '') => '<img decoding="sync" src="img/' + f + '.webp" class="' + cls + '" alt="' + alt + '">';
  const photo = (f, alt) => '<figure class="photo">' + pic(f, '', alt) + '</figure>';
  const side = (f, title, text) => photo(f, title) + '<div class="cap"><h3>' + title + '</h3><p>' + text + '</p></div>';
  const field = (i, name, text) => '<li>' + pic('f' + i, 'field') + '<span><b>' + name + '</b><small>' + text + '</small></span></li>';
  const step = (n, title, text) => '<li><i class="nr">' + n + '</i><span><b>' + title + '</b><small>' + text + '</small></span></li>';
  // the picture of the real card with name and text next to it, big enough to read
  const cards = (title, list) => '<h2>' + title + '</h2><ul class="cards">' + list.map((i) => { const d = document.createElement('div'); d.innerHTML = wk.card(i); const t = d.firstChild; return '<li><i style="--h:' + t.style.getPropertyValue('--h') + '">' + t.querySelector('svg').outerHTML + '</i><span><b>' + t.querySelector('b').textContent + '</b><small>' + t.querySelector('span').textContent + '</small></span></li>'; }).join('') + '</ul>';
  // every picture is loaded and unpacked before the book is opened for the first time
  const ready = ['board', 'goal', 'dice', 'storm', 'deck', ...Array.from({ length: 9 }, (_, i) => 'f' + i)].map((f) => { const v = new Image(); v.src = 'img/' + f + '.webp'; v.decode().catch(() => {}); return v; });
  const chain = (...p) => '<div class="chain">' + p.join('<i>→</i>') + '</div>';
  const icon = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
  const chapters = [['Start', 0, 'M12 3a6 6 0 0 0-6 6c0 4 4 5 4 8h4c0-3 4-4 4-8a6 6 0 0 0-6-6zM10 21h4'], ['Ziel', 1, 'M6 21V4h12l-3 4 3 4H6'], ['Zug', 2, 'M5 5h14v14H5zM9 9h.01M15 15h.01M15 9h.01M9 15h.01'], ['Felder', 3, 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'], ['Sturm', 4, 'M4 5h16M6 10h11M9 15h7M11 20h3'], ['Karten', 5, 'M4 7l9-3 5 14-9 3zM15 4h5v13'], ['Beispiel', 8, 'M5 12l5 5 9-11']];
  const spreads = [
    ['<div class="cover">' + pic('board', '', 'Das Spielbrett') + '<div><h1>Wolkenkurbel</h1><p>Die große Ballonregatta über den Wolken</p></div></div>',
      '<h2>Darum geht es</h2><p class="lead">Ihr fliegt um die Wette über vier Inseln oder die vier Decks der Sternenfähre. Wer zuerst auf Feld 100 landet, gewinnt.</p><ul class="fields">' + field(1, 'Ballons', 'tragen dich weit nach vorne.') + field(2, 'Stürme', 'werfen dich zurück.') + field(3, 'Karten', 'helfen dir oder ärgern die anderen.') + '</ul><p class="note">Für 2 bis 6 Spieler. Blättern: ziehen, Pfeile oder A und D. Schließen: Escape.</p>'],
    [side('goal', 'Feld 100', 'Hier steht der Pokal.'),
      '<h2>Der Weg zum Ziel</h2><ol class="steps">' + step(1, 'Start', 'Alle warten auf dem Steg. Dein erster Schritt führt auf Feld 1.') + step(2, 'Den Pfeilen nach', 'Der Weg schlängelt sich Reihe für Reihe über die Insel.') + step(3, 'Über die Brücken', 'Nach Feld 25, 50 und 75 geht es auf die nächste Insel.') + step(4, 'Ins Ziel', 'Du musst Feld 100 nicht genau treffen. Was du zu viel würfelst, verfällt.') + '</ol>'],
    [side('dice', 'Der Würfel', 'Pack ihn mit der Maus und wirf ihn. Oder klick auf den Knopf unten rechts.'),
      '<h2>Dein Zug</h2><ol class="steps">' + step(1, 'Karte spielen', 'Wenn du willst: Spiel vor dem Wurf eine Karte oder wirf eine ab.') + step(2, 'Würfeln', 'Zieh so viele Felder vor, wie der Würfel zeigt.') + step(3, 'Feld auslösen', 'Das Feld, auf dem du landest, wirkt sofort.') + step(4, 'Weitergeben', 'Danach ist der Nächste dran.') + '</ol><p>Wer anfängt, entscheidet am Anfang der höchste Wurf.</p>'],
    ['<h2>Gute Felder</h2><ul class="fields big">' + field(1, 'Ballon', 'Du fliegst so viele Felder vor, wie darauf steht.') + field(3, 'Karte', 'Zieh eine Karte vom Stapel.') + field(5, 'Wahl', 'Schau dir zwei Karten an und behalte eine.') + field(4, 'Gold', 'Zieh eine seltene Goldkarte.') + '</ul>',
      '<h2>Schlechte Felder</h2><ul class="fields big">' + field(2, 'Sturm', 'Du fällst so viele Felder zurück, wie darauf steht.') + field(6, 'Gegenwind', 'Dein nächster Wurf zählt zwei weniger, aber mindestens eins.') + field(7, 'Luftzoll', 'Du verlierst eine zufällige Handkarte.') + field(0, 'Blaues Feld', 'Hier passiert nichts.') + '</ul>'],
    [side('storm', 'Kette', 'Auch das Feld, auf dem du nach einem Flug landest, wirkt.'),
      '<h2>Ballon und Sturm</h2><h3>Nach vorne</h3>' + chain('<b>Feld 4</b>', pic('f1', 'field'), '<b>Feld 17</b>') + '<h3>Zurück</h3>' + chain('<b>Feld 12</b>', pic('f2', 'field'), '<b>Feld 6</b>') + '<ul class="dots"><li>In einer Kette zählt jedes Feld nur einmal.</li><li>Stürzt du mehr als 15 Felder ab, bekommst du zum Trost eine Karte.</li><li>Mit dem Fallschirm bleibst du im Sturm einfach stehen.</li></ul>'],
    [side('deck', 'Der Stapel', 'Einzelne Karten ziehst du von selbst. Leuchtet der Stapel, klick ihn an: Dann darfst du aus zwei Karten wählen.'),
      '<h2>So bekommst du Karten</h2><ol class="steps">' + step(2, 'Zum Start', 'Jeder beginnt mit zwei Karten.') + step('+1', 'Alle drei Züge', 'Nach je drei eigenen Zügen kommt eine dazu.') + step('+1', 'Neue Insel', 'Wenn du eine Insel zum ersten Mal erreichst.') + step('+1', 'Großer Absturz', 'Nach einem Sturz über 15 Felder.') + '</ol><p class="note">Höchstens sechs Karten auf der Hand.</p>'],
    [cards('Schneller voran', [1, 15, 13, 12, 6, 5]), cards('Gegner und Ballons', [2, 7, 14, 4, 3, 9])],
    [cards('Schutz und Tausch', [0, 8, 17, 16]), cards('Gold für dich', [10, 11, 21, 22])],
    [cards('Gold gegen andere', [18, 19, 20]),
      '<h2>Ein Zug zum Mitrechnen</h2><ol class="steps">' + step(1, 'Du stehst auf Feld 36', 'und spielst die Karte Turbinen: 4 Felder extra.') + step(2, 'Du würfelst eine 4', '4 vom Würfel und 4 von den Turbinen sind 8. Du ziehst auf Feld 44.') + step(3, 'Feld 44 ist ein Ballon', 'Er trägt dich 16 Felder weiter auf Feld 60.') + '</ol>' + chain('<b>36</b>', '<b>44</b>', pic('f8', 'field'), '<b class="win">60</b>') + '<p class="note">24 Felder in einem einzigen Zug.</p>'],
  ];
  let at = 0, busy = null;
  const root = document.getElementById('tome');
  root.tabIndex = -1;
  root.innerHTML = '<div class="book"><nav>' + chapters.map(([c, i, d]) => '<button data-page="' + i + '">' + icon(d) + c + '</button>').join('') + '</nav><button class="shut" data-shut aria-label="Schließen">×</button><div class="leaves"><article class="left"></article><article class="right"></article></div><button class="prev" data-by="-1" aria-label="Zurückblättern"></button><button class="next" data-by="1" aria-label="Weiterblättern"></button></div>';
  const $ = (q) => root.querySelector(q), left = $('.left'), right = $('.right'), wrap = (html, n) => '<div class="in">' + html + '</div><small class="folio">' + n + '</small>';
  const put = (el, i, k) => (el.innerHTML = wrap(spreads[i][k], i * 2 + k + 1));
  function marks() { root.querySelectorAll('nav button').forEach((b, i) => b.classList.toggle('on', chapters[i][1] <= at && (chapters[i + 1]?.[1] ?? 99) > at)); $('.prev').hidden = at === 0; $('.next').hidden = at === spreads.length - 1; }
  /* One leaf on its way over: at 0 it lies where it was, at 1 it has turned. A click or a key sends it all the way,
     the mouse can hold it anywhere in between. */
  function lift(to) {
    busy?.();
    const fwd = to > at, from = at, leaf = document.createElement('div');
    leaf.className = 'leaf';
    leaf.innerHTML = '<article class="right">' + wrap(spreads[fwd ? from : to][1], (fwd ? from : to) * 2 + 2) + '</article><article class="left">' + wrap(spreads[fwd ? to : from][0], (fwd ? to : from) * 2 + 1) + '</article>';
    const turn = (p) => 'rotateY(' + -180 * (fwd ? p : 1 - p) + 'deg)', shade = (p) => 0.2 * Math.sin(Math.PI * p);
    let now = 0, moves = [];
    const hold = (p) => { now = p; leaf.style.transform = turn(p); leaf.style.setProperty('--shade', shade(p)); };
    hold(0);
    $('.leaves').append(leaf);
    if (fwd) put(right, to, 1); else put(left, to, 0);
    const done = () => { busy = null; for (const a of moves) a.cancel(); put(left, at, 0); put(right, at, 1); leaf.remove(); };
    busy = done;
    return {
      hold,
      settle(over, ms) {
        if (over) { at = to; marks(); }
        const end = over ? 1 : 0, opt = { duration: ms, easing: now ? 'cubic-bezier(.23,1,.32,1)' : 'cubic-bezier(.45,.05,.2,1)', fill: 'forwards' };
        moves = [leaf.animate([{ transform: turn(now) }, { transform: turn(end) }], opt)];
        for (const page of leaf.children) moves.push(page.animate([{ opacity: shade(now) }, { opacity: shade((now + end) / 2) }, { opacity: 0 }], { ...opt, pseudoElement: '::after' }));
        moves[0].onfinish = () => busy === done && done();
      },
    };
  }
  function go(to, ms = 620) {
    to = Math.max(0, Math.min(spreads.length - 1, to)); if (to === at) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { busy?.(); at = to; marks(); put(left, to, 0); put(right, to, 1); return; }
    lift(to).settle(true, ms);
  }
  // Pages are turned with the mouse as well: the leaf sticks to the pointer, a flick or half the way is enough.
  let grip = null, dragged = false;
  const leaves = $('.leaves');
  leaves.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (e.button || grip) return;
    const r = leaves.getBoundingClientRect();
    grip = { id: e.pointerId, x: e.clientX, reach: Math.max(Math.abs(e.clientX - r.left - r.width / 2), r.width * 0.2), leaf: null, way: 0, p: 0, last: e.clientX, time: e.timeStamp, speed: 0 };
  });
  leaves.addEventListener('pointermove', (e) => {
    if (!grip || e.pointerId !== grip.id) return;
    const dx = e.clientX - grip.x;
    if (!grip.way) {
      if (Math.abs(dx) < 7) return;
      grip.way = dx < 0 ? 1 : -1;
      grip.x -= 7 * grip.way;
      dragged = true;
      leaves.setPointerCapture(grip.id);
      leaves.classList.add('held');
      if (spreads[at + grip.way]) grip.leaf = lift(at + grip.way);
    }
    const pull = (grip.x - e.clientX) * grip.way, dt = e.timeStamp - grip.time;
    if (dt > 0) { grip.speed = 0.6 * ((grip.last - e.clientX) * grip.way) / dt + 0.4 * grip.speed; grip.last = e.clientX; grip.time = e.timeStamp; }
    // before the first and after the last page there is nothing to turn
    if (!grip.leaf) return;
    grip.p = Math.acos(Math.max(-1, Math.min(1, 1 - pull / grip.reach))) / Math.PI;
    grip.leaf.hold(grip.p);
  });
  const release = (e) => {
    if (!grip || e.pointerId !== grip.id) return;
    const { leaf, p, speed } = grip, still = e.timeStamp - grip.time > 90;
    grip = null;
    // the click that follows a drag is not meant for a button
    setTimeout(() => (dragged = false));
    leaves.classList.remove('held');
    if (!leaf) return;
    const over = e.type === 'pointerup' && (!still && Math.abs(speed) > 0.25 ? speed > 0 : p > 0.5);
    leaf.settle(over, 180 + 340 * (over ? 1 - p : p));
  };
  leaves.addEventListener('pointerup', release);
  leaves.addEventListener('pointercancel', release);
  root.addEventListener('dragstart', (e) => e.preventDefault());
  /* It lies closed in the middle, then its cover swings over to the left while the book slides to its place. */
  const book = $('.book'), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let leaving = null;
  let source = null;
  // where the closed book lies while it is small: on the button that opened it
  function away() {
    const b = book.getBoundingClientRect(), s = source?.getBoundingClientRect();
    if (!s) return 'translate(-25%, 40px) scale(.8)';
    return 'translate(' + (s.left + s.width / 2 - b.left - b.width / 2 - b.width * 0.25 * 0.12) + 'px,' + (s.top + s.height / 2 - b.top - b.height / 2) + 'px) scale(.12) rotate(-14deg)';
  }
  const cover = () => { const lid = document.createElement('div'); lid.className = 'lid'; lid.innerHTML = '<div class="front"><img src="img/deckel.svg" alt=""><b>Wolkenkurbel</b></div><div class="back"><article class="left">' + wrap(spreads[at][0], at * 2 + 1) + '</article></div>'; return lid; };
  const LIES = 'translate(-25%, 0px) scale(.94)', EASE = 'cubic-bezier(.45,.05,.2,1)';
  async function openTome(i = 0, from = null) {
    if (leaving) return;
    busy?.(); source = from;
    at = Math.max(0, i); put(left, at, 0); put(right, at, 1); marks();
    root.hidden = false; root.focus({ preventScroll: true });
    const veil = root.animate([{ backgroundColor: '#070c2400' }, { backgroundColor: '#070c24d9' }], { duration: 420, easing: 'ease-out' });
    if (calm()) return;
    const lid = cover(), moves = [veil];
    book.classList.add('closed'); $('.leaves').append(lid);
    const done = () => { busy = null; for (const a of moves) a.cancel(); lid.remove(); book.classList.remove('closed'); };
    busy = done;
    const start = away();
    // it flies out of the button, lies there for a breath and opens
    moves.push(book.animate([{ transform: start, opacity: 0, easing: 'cubic-bezier(.3,.6,.2,1)' }, { opacity: 1, offset: 0.12 }, { transform: LIES, opacity: 1, offset: 0.42, easing: EASE }, { transform: LIES, offset: 0.46, easing: EASE }, { transform: 'none', opacity: 1 }], { duration: 1250, fill: 'both' }));
    moves.push(lid.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], { duration: 675, delay: 575, easing: EASE, fill: 'both' }));
    moves[2].onfinish = () => busy === done && done();
  }
  function shut() {
    if (root.hidden || leaving) return;
    busy?.();
    if (calm()) { root.hidden = true; return; }
    // the same way back, quicker: the cover falls shut and the book flies into its button
    const lid = cover(); book.classList.add('closed'); $('.leaves').append(lid);
    const end = away(), T = 880, moves = [
      lid.animate([{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0deg)' }], { duration: 470, easing: EASE, fill: 'both' }),
      book.animate([{ transform: 'none', opacity: 1, easing: EASE }, { transform: LIES, opacity: 1, offset: 0.54, easing: 'cubic-bezier(.5,0,.5,1)' }, { opacity: 1, offset: 0.9 }, { transform: end, opacity: 0 }], { duration: T, fill: 'both' }),
      root.animate([{ backgroundColor: '#070c24d9' }, { backgroundColor: '#070c24d9', offset: 0.45 }, { backgroundColor: '#070c2400' }], { duration: T, fill: 'both' }),
    ];
    leaving = moves[1];
    leaving.onfinish = () => { root.hidden = true; for (const a of moves) a.cancel(); lid.remove(); book.classList.remove('closed'); leaving = null; };
  }
  root.addEventListener('click', (e) => { e.stopPropagation(); if (dragged) return; if (e.target === root) return shut(); const b = e.target.closest('button'); if (!b) return; if ('shut' in b.dataset) shut(); else if (b.dataset.by) go(at + +b.dataset.by); else go(+b.dataset.page); });
  for (const t of ['pointerdown', 'pointermove', 'wheel']) root.addEventListener(t, (e) => e.stopPropagation());
  addEventListener('keydown', (e) => { if (root.hidden) return; e.stopImmediatePropagation(); if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase(), way = key === 'd' || key === 'arrowright' ? 1 : key === 'a' || key === 'arrowleft' ? -1 : 0;
    if (key === 'escape') { e.preventDefault(); shut(); }
    // a key held down turns page after page, one at a time
    if (way && !grip && !(e.repeat && busy)) go(at + way, 420);
  }, true);
  window.wkBook = { open: openTome, go, shut, get shown() { return !root.hidden; } };
};
