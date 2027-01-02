// The signs around the table: room, sound, the race on the left, whose turn it is and the balloon with the die.
window.wkStartUi = () => {
  const $ = (q) => document.querySelector(q), C = ['#e5402f', '#2f74ee', '#36b257', '#a955dd', '#f0912a', '#17aabd'];
  const I = { full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', vol: 'M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12', mute: 'M4 9v6h4l5 4V5L8 9zM17 9.500l5 5M22 9.500l-5 5', out: 'M14 4h5v16h-5M4 12h11M8 8l-4 4 4 4', book: 'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14' };
  const ic = (k, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${I[k]}"/></svg>`;
  const body = 'M30 2C12 2 3 15 3 28C3 42 17 51 22 60H38C43 51 57 42 57 28C57 15 48 2 30 2Z', mid = 'M30 2C21 2 17 15 17 28C17 42 24 51 26 60H34C36 51 43 42 43 28C43 15 39 2 30 2Z';
  const PIPS = { 1: [[20, 19]], 2: [[11, 10], [29, 28]], 3: [[11, 10], [20, 19], [29, 28]], 4: [[11, 10], [29, 10], [11, 28], [29, 28]], 5: [[11, 10], [29, 10], [20, 19], [11, 28], [29, 28]], 6: [[11, 9], [29, 9], [11, 19], [29, 19], [11, 29], [29, 29]] };
  const die = (n) => `<svg class="die" viewBox="-3 -3 46 48"><rect x="0" y="3" width="40" height="40" rx="10" fill="#8f97bd" stroke="#0b1130" stroke-width="3"/><rect x="0" y="-1" width="40" height="39" rx="10" fill="#fff" stroke="#0b1130" stroke-width="3"/><g fill="#101a44">${(PIPS[n] ?? PIPS[3]).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.300"/>`).join('')}</g></svg>`;
  const hull = 'M110 4C56 4 18 42 18 90C18 128 58 148 78 184H142C162 148 202 128 202 90C202 42 164 4 110 4Z';
  const ship = `<svg class="ship" viewBox="0 0 220 306"><defs><clipPath id="hu"><path d="${hull}"/></clipPath><linearGradient id="li" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1a0630" stop-opacity=".45"/></linearGradient><linearGradient id="wo" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c98142"/><stop offset="1" stop-color="#8c5021"/></linearGradient><radialGradient id="gl"><stop offset="0" stop-color="#fff2b0"/><stop offset=".45" stop-color="#ffb13d"/><stop offset="1" stop-color="#ff8a1f" stop-opacity="0"/></radialGradient></defs>
    <g clip-path="url(#hu)"><rect width="220" height="190" fill="#d8402f"/><path d="M110 4C78 4 62 46 62 90C62 126 86 150 94 186H126C134 150 158 126 158 90C158 46 142 4 110 4Z" fill="#22357c"/><rect width="220" height="190" fill="url(#li)"/></g><path d="${hull}" fill="none" stroke="#0b1130" stroke-width="4"/>
    <ellipse cx="110" cy="184" rx="33" ry="9" fill="#3a0f14" stroke="#0b1130" stroke-width="4"/><ellipse cx="110" cy="186" rx="23" ry="5" fill="#7d2417"/><circle class="glow" cx="110" cy="192" r="26" fill="url(#gl)"/>
    <g stroke="#26120a" stroke-width="6" stroke-linecap="round"><path id="ro" d="M79 187L34 238M141 187L186 238M96 192L78 238M124 192L142 238"/></g><path d="M79 187L34 238M141 187L186 238M96 192L78 238M124 192L142 238" stroke="#e8bd74" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="110" cy="238" rx="90" ry="14" fill="#2c1508" stroke="#26120a" stroke-width="4"/><ellipse cx="110" cy="243" rx="76" ry="8" fill="#54290f"/>
    <path class="flame" d="M110 194C117 206 119 212 110 222C101 212 103 206 110 194Z" fill="#ffb13d" stroke="#ff7a1f" stroke-width="2"/><rect x="101" y="221" width="18" height="20" rx="4" fill="#8d97b8" stroke="#0b1130" stroke-width="3"/>
    <path d="M20 238C22 256 198 256 200 238L190 288Q188 301 174 301H46Q32 301 30 288Z" fill="url(#wo)" stroke="#26120a" stroke-width="4" stroke-linejoin="round"/><path d="M20 238C22 256 198 256 200 238" fill="none" stroke="#f0b468" stroke-width="5" stroke-linecap="round"/></svg>`;
  const ui = document.createElement('div');
  ui.id = 'ui'; ui.hidden = true;
  ui.innerHTML = `<div class="room sign"><span>Raum<b></b></span><i></i><button data-do="book">${ic('book', 20)}Regeln</button></div>
    <div class="bar sign"><button data-do="vol" aria-label="Lautstärke" aria-expanded="false">${ic('vol')}</button><i></i><button data-do="full" aria-label="Vollbild" title="Vollbild">${ic('full')}</button><i></i><button data-do="out" class="leave" aria-label="Partie verlassen">${ic('out')}<b>Sicher?</b></button></div>
    <div class="sound sign" inert>${[['music', 'Musik', 100], ['sfx', 'Effekte', 100], ['ambient', 'Umgebung', 60]].map(([k, n, v]) => `<div class="kanal"><button data-off="${k}" aria-pressed="true" title="${n} ausschalten">${ic('vol', 20)}<span>${n}</span></button><input aria-label="${n}" type="range" min="0" max="100" value="${v}" data-vol="${k}" style="--v:${v}%"><output>${v}</output></div>`).join('')}</div>
    <div class="race"><i class="line"></i><svg class="star" viewBox="0 0 48 48"><path d="M24 2L30 17L46 18L34 28L38 44L24 35L10 44L14 28L2 18L18 17Z" fill="#ffd45e" stroke="#7a4510" stroke-width="2.500" stroke-linejoin="round"/></svg>${[25, 50, 75].map((v) => `<i class="tick" style="bottom:${v}%"></i>`).join('')}<div class="fleet"></div></div>
    <div class="say sign"><b></b><p></p></div>
    <div class="turn" aria-hidden="true"><i></i><i></i><div class="sign"><b>Du bist dran!</b><span>Spiel eine Karte oder würfle</span></div></div>
    <button class="throw" data-do="roll" aria-label="Würfeln">${ship}<span class="cube"></span><b class="word">Würfeln</b></button>
    <button class="again" data-do="result" hidden>Zum Ergebnis</button>`;
  document.body.append(ui);

  // ---- sound: calculated, nothing recorded; only the music comes from files. Starts with the first click
  const vol = { music: 1, sfx: 1, ambient: 0.6, master: 1 }; let muted = false, off = []; let ac = null, fx, wind, songs;
  const deck = {}, last = {};
  // now and then a shooting star, in the free sky beside the islands
  function schnuppe() {
    setTimeout(schnuppe, 28000 + Math.random() * 45000); if (document.hidden || !flying) return;
    const s = document.createElement('div'), right = Math.random() < 0.5, x = right ? 76 + Math.random() * 6 : 24 - Math.random() * 6, far = innerWidth * (0.2 + Math.random() * 0.06), lean = 34 + Math.random() * 10, turn = right ? lean : 180 - lean;
    s.className = 'schnuppe'; s.style.cssText = `left:${x}%;top:${2 + Math.random() * 12}%`; document.querySelector('#game').after(s);
    s.animate([{ transform: `rotate(${turn}deg) translateX(0) scaleX(.1)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `rotate(${turn}deg) translateX(${far * 0.7}px) scaleX(1)`, opacity: 1, offset: 0.65 }, { transform: `rotate(${turn}deg) translateX(${far}px) scaleX(.5)`, opacity: 0 }], { duration: 1250, easing: 'cubic-bezier(.3,.1,.5,1)' }).finished.then(() => s.remove());
    if (loud('ambient')) wkKlang.star(ac, wind, ac.currentTime + 0.02, right ? 0.15 : -0.15, right ? 0.8 : -0.8);
  }
  function wake(e) {
    // the click that leaves must not start the wind for its last half second
    if (ac || silent || e.target.closest?.('[data-do=leave], [data-do=out]')) return; removeEventListener('pointerdown', wake, true); ac = new AudioContext();
    fx = ac.createGain(); wind = ac.createGain(); songs = ac.createGain(); for (const g of [fx, wind, songs]) g.gain.value = 0, g.connect(ac.destination);
    for (const k in SONGS) load(k); tune();
    level(); const blow = wkKlang.wind(ac, wind); blow(ac.currentTime + 3); setInterval(() => blow(ac.currentTime + 3), 1000);
    wkKlang.names.forEach((k, i) => setTimeout(() => { deck[k] = Array.from({ length: 6 }, () => wkKlang.make(ac, k)); }, i * 45));
    for (let i = 0; i < 10; i++) setTimeout(() => { const d = wkWurf.step(wkWurf.style.step, ac.sampleRate, i), b = ac.createBuffer(1, d.length, ac.sampleRate); b.copyToChannel(d, 0); feet[i] = b; }, 350 + i * 30);
    // drawing a card comes from the calculated card, one after the other so that nothing stutters
    for (let i = 0; i < 6; i++) setTimeout(() => { const d = wkWurf.draw(wkWurf.style.draw, ac.sampleRate), b = ac.createBuffer(1, d.length, ac.sampleRate), o = b.getChannelData(0); for (let k = 0; k < d.length; k++) o[k] = d[k] * 0.36; (deck.zieh = i ? deck.zieh : []).push(b); }, 700 + i * 90);
    setTimeout(schnuppe, 9000);
  }
  // ---- music: one loop from the lobby to the last field, and the dance of the winner once on top of it
  const SONGS = { propellerclub: 0.2, siegerstepp: 0.4 }, tapes = {}, playing = {};
  let party = null, silent = false, flying = false;
  const load = (k) => fetch('music/' + k + '.mp3').then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((b) => { tapes[k] = b; tune(); }).catch(() => {});
  function song(k, from, fade) {
    const n = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime; n.buffer = tapes[k]; n.loop = k === 'propellerclub';
    g.gain.setValueAtTime(fade ? 0 : SONGS[k], t); if (fade) g.gain.linearRampToValueAtTime(SONGS[k], t + fade);
    n.connect(g).connect(songs); n.start(t + Math.max(0, -from), Math.max(0, from)); n.onended = () => { if (playing[k]?.n === n) delete playing[k]; };
    playing[k] = { n, g };
  }
  function hush(k, fade) { const p = playing[k]; if (!p) return; delete playing[k]; p.g.gain.cancelScheduledValues(ac.currentTime); p.g.gain.setTargetAtTime(0, ac.currentTime, fade / 4); p.n.stop(ac.currentTime + fade * 1.5); }
  /** plays what belongs to this moment; called again whenever something changes or a file has arrived */
  function tune() {
    clearTimeout(tune.next); if (!ac) return; if (silent) return Object.keys(playing).forEach((k) => hush(k, 0.35));
    const at = party === null ? Infinity : (performance.now() - party) / 1000, end = 10.8;
    if (at >= end) { party = null; hush('siegerstepp', 0.5); if (tapes.propellerclub && !playing.propellerclub) song('propellerclub', 0, 3); return; }
    hush('propellerclub', 0.9); if (tapes.siegerstepp && !playing.siegerstepp) song('siegerstepp', at, at > 0.1 ? 0.2 : 0);
    tune.next = setTimeout(tune, (end - at) * 1000 + 20);
  }
  /** the winner dances: `start` is the moment (performance.now) of the first note; null ends it early */
  window.wkParty = (start) => { party = start; tune(); };
  window.wkQuiet = () => { silent = true; tune(); level(); };
  /** what is heard of a channel: nothing while it is switched off */
  const loud = (k) => (muted || off.includes(k) ? 0 : vol[k]);
  const level = () => { if (ac) { const m = silent ? 0 : 1; fx.gain.setTargetAtTime(loud('sfx') ** 1.6 * 0.46 * m, ac.currentTime, 0.04); wind.gain.setTargetAtTime(flying ? loud('ambient') ** 1.6 * 0.57 * m : 0, ac.currentTime, flying ? 0.7 : 0.12); songs.gain.setTargetAtTime(loud('music') ** 1.6 * m, ac.currentTime, 0.06); } };
  // v: how hard it hits; a soft knock is also a duller one
  window.wkSound = (k, v = 1) => {
    if (!ac || !loud('sfx') || !deck[k]) return; const t = ac.currentTime + 0.01, all = deck[k]; let i; do i = Math.floor(Math.random() * all.length); while (i === last[k] && all.length > 1); last[k] = i;
    const n = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); n.buffer = all[i]; n.playbackRate.value = 0.95 + Math.random() * 0.1; g.gain.value = v; f.type = 'lowpass'; f.frequency.value = v < 1 ? 2600 + 13000 * v : 18000; n.connect(f).connect(g).connect(fx); n.start(t);
  };
  // worked out once in silence, so that the first roll is as quick as the others
  setTimeout(function early() { if (parent.document.querySelector('[data-passage]')) return setTimeout(early, 300); const f = wkWurf.throwTo([0, 1, 0], wkWurf.lying([wkWurf.at.x, 0.634, 0], [0, 0, 0, 1])); if (!f) return; const job = wkWurf.slices(f.hits, wkWurf.style.board, 48000); (function go() { if (!job.next().done) setTimeout(go, 30); })(); }, 900);
  // the roll as a whole: every touch of the falling die
  window.wkFall = (hits) => { if (ac && loud('sfx')) wkWurf.play(ac, fx, hits, ac.currentTime); };
  // a pilot sets down on a field; the wooden bars climb with every step of a move
  const feet = []; let walked = 0, foot = 0;
  const LOUD = { figur: 0.5, stiefel: 0.46, stabspiel: 0.2 };
  window.wkStep = () => {
    if (!ac || !loud('sfx') || !feet.length) return; const now = performance.now(), bars = wkWurf.style.step === 'stabspiel'; foot = now - walked > 1300 ? 0 : foot + 1; walked = now;
    const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = feet[bars ? foot % 10 : (foot * 3 + Math.floor(Math.random() * 2)) % feet.length]; if (!bars) n.playbackRate.value = 0.95 + Math.random() * 0.1; g.gain.value = LOUD[wkWurf.style.step] * (0.88 + Math.random() * 0.24); n.connect(g).connect(fx); n.start();
  };
  addEventListener('pointerdown', wake, true);

  const pop = ui.querySelector('.sound'), volBtn = ui.querySelector('[data-do=vol]'), leave = ui.querySelector('.leave');
  const sound = (on) => { pop.classList.toggle('open', on); pop.inert = !on; volBtn.setAttribute('aria-expanded', on); };
  let calm = 0; const ask = (on) => { clearTimeout(calm); leave.classList.toggle('sure', on); if (on) calm = setTimeout(() => ask(false), 3500); };
  const knob = (r, v) => {
    const k = r.dataset.vol, on = !muted && !off.includes(k), b = r.previousElementSibling, was = b.getAttribute('aria-pressed') === 'true';
    r.value = v; r.style.setProperty('--v', v + '%'); r.nextElementSibling.value = on ? v : 'Aus'; if (on === was) return;
    b.setAttribute('aria-pressed', on); b.title = b.textContent + (on ? ' ausschalten' : ' einschalten'); b.querySelector('svg').outerHTML = ic(on ? 'vol' : 'mute', 20);
  };
  const face = () => { volBtn.innerHTML = ic(loud('music') + loud('sfx') + loud('ambient') ? 'vol' : 'mute'); };
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-off]'); if (!b) return; const k = b.dataset.off, quiet = !(muted || off.includes(k));
    muted = false; off = quiet ? [...off, k] : off.filter((x) => x !== k); knob(b.nextElementSibling, Math.round(vol[k] * 100)); level(); face(); wk.post('off', { channel: k, off: quiet });
  });
  pop.addEventListener('input', (e) => { const r = e.target, channel = r.dataset.vol; vol[channel] = r.value / 100; muted = false; off = off.filter((x) => x !== channel); knob(r, r.value); level(); wk.post('volume', { channel, value: vol[channel] }); });
  // the app keeps the volumes; a slider that is being pulled keeps its place
  window.wkLevel = ({ volume, muted: hush, off: list, code, game }) => {
    // wind and shooting stars belong to the flight; the lobby has only its music
    flying = !!game; Object.assign(vol, volume); muted = !!hush; off = list ?? []; level();
    pop.querySelectorAll('input').forEach((r) => knob(r, Math.round(vol[r.dataset.vol] * 100)));
    face(); $('.room b').textContent = code;
  };
  addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.bar, .sound')) { sound(false); ask(false); } }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { sound(false); ask(false); } });
  ui.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.do === 'full') { const d = parent.document; (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen()).catch(() => {}); return; }
    if (b.dataset.do === 'vol') { ask(false); return sound(!pop.classList.contains('open')); }
    if (b.dataset.do === 'out') { sound(false); if (!leave.classList.contains('sure')) return ask(true); wkPages.away(); return; }
    ({ book: () => wkBook.open(0, b), roll: () => wk.roll(), result: () => wkPages.back() })[b.dataset.do]?.();
  });

  // the die in the balloon can be pulled out and thrown
  $('.throw').addEventListener('pointerdown', (e) => wkPull(e, $('.throw')));

  const fleet = $('.fleet'); let shown = '', turn = -1, second = false, said = false;
  function draw() {
    const P = wk.players, my = wk.turn === wk.me; if (!P.length) return;
    const crew = P.map((p) => p.id + p.figure).join(); if (fleet.dataset.crew !== crew) { fleet.dataset.crew = crew; fleet.innerHTML = P.map((p) => `<div class="fly" style="--c:${C[p.figure]}"><svg viewBox="0 0 60 84"><path d="${body}" fill="var(--c)"/><path d="${mid}" fill="#0b1130" opacity=".28"/><path d="${body}" fill="none" stroke="#0b1130" stroke-width="2.500" class="rim"/><ellipse cx="30" cy="60" rx="8" ry="2.500" fill="#3a0f14" stroke="#0b1130" stroke-width="1.500"/><path d="M23 61L22 68M37 61L38 68" stroke="#e8bd74" stroke-width="1.800"/><path d="M20 68L23 81H37L40 68Z" fill="#b56f32" stroke="#2c1608" stroke-width="2" stroke-linejoin="round"/><ellipse cx="30" cy="68" rx="10" ry="2.700" fill="#3b1d0c" stroke="#e0a258" stroke-width="1.500"/><text x="30" y="38"></text></svg><b></b></div>`).join(''); }
    const gap = 112 / fleet.clientHeight * 100, lanes = P.length > 4 ? [0, 2, 1] : [0, 1], low = lanes.map(() => -999); fleet.classList.toggle("three", lanes.length > 2);
    [...P.keys()].sort((a, b) => P[a].pos - P[b].pos || a - b).forEach((i) => {
      const p = P[i], el = fleet.children[i], room = low.map((l) => Math.max(p.pos, l + gap)), s = lanes.reduce((a, b) => (room[b] < room[a] ? b : a)); low[s] = room[s];
      el.style.bottom = room[s] + '%'; el.dataset.side = s; el.classList.toggle('on', i === wk.turn);
      el.querySelector('text').textContent = p.pos; el.querySelector('b').textContent = i === wk.me ? 'Du' : p.name.replace(/^Bot /, '');
    });
    $('.say b').textContent = wk.over ? (my ? 'Du hast gewonnen!' : P[wk.turn].name + ' gewinnt!') : my ? 'Du bist dran' : P[wk.turn].name + ' ist dran';
    $('.say p').textContent = wk.text || (wk.ready ? 'Spiel eine Karte oder würfle.' : ' ');
    $('.say').classList.toggle('mine', my && !wk.over);
    // the second throw of a Doppelwurf calls again
    if (wk.turn !== turn || wk.second !== second) { turn = wk.turn; second = wk.second; said = false; }
    const n = wk.pips, off = !wk.ready;
    // once per turn, as soon as you can really act
    if (my && !off && !said && !wk.over) { said = true; const s = $('.turn'); s.classList.remove('go'); void s.offsetWidth; s.classList.add('go'); }
    if (off) $('.turn').classList.remove('go');
    if (shown !== n + '') { $('.cube').innerHTML = die(n); shown = n + ''; }
    $('.throw').disabled = off; $('.throw').hidden = wk.over; $('.again').hidden = !wk.over;
  }
  // redrawn with every step; the fleet needs its height, so a hidden one waits
  window.wkUi = () => ui.hidden || draw();
};
