// The two pages around a match: the lobby with its fleet of balloons, and the flight of the winners.
window.wkStartPages = () => {
  const { esc, post } = wk;
  const FIGURES = [
    ['Ruby', '#e33830', '#ff8a70'],
    ['Finn', '#1161ec', '#7db2ff'],
    ['Flora', '#31aa56', '#8be09c'],
    ['Vega', '#b442dc', '#dfa0f5'],
    ['Kuno', '#f2871d', '#ffc27d'],
    ['Pip', '#00a6c2', '#7fe4f2'],
  ];
  const figureOf = (color) => Math.max(0, FIGURES.findIndex((f) => f[1] === color));
  const pic = (f, pose = 'a') => `img/fig/${pose}${f}.webp`;
  const $ = (s, r = document) => r.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ICONS = {
    book: '<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>',
    invite: '<circle cx="9" cy="8" r="4"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6"/>',
    done: '<path d="M4 12.500l5.500 5.500L20 7"/>',
    back: '<path d="M10 6l-6 6 6 6M4 12h16"/>',
    x: '<path d="M5 5l14 14M19 5L5 19"/>',
    plus: '<path d="M12 4v16M4 12h16"/>',
    start: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
    again: '<path d="M20 12a8 8 0 1 1-2.500-5.800M20 3v5h-5"/>',
    board: '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>',
    home: '<path d="M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6"/>',
  };
  const ic = (n) => `<svg class="ic" viewBox="0 0 24 24">${ICONS[n]}</svg>`;
  const crown = '<svg class="crown" viewBox="0 0 48 40"><path d="M6 34L3 10L15 19L24 3L33 19L45 10L42 34Z" fill="#ffd45e" stroke="#1b0c04" stroke-width="3" stroke-linejoin="round"/><path d="M7 28H41" stroke="#b9741a" stroke-width="3"/><circle cx="24" cy="21" r="3" fill="#e33830"/></svg>';
  let uid=0;
function balloon(c,l,img,o={}){const u='g'+uid++,K='#1b0c04';
 return `<div class="bal ${o.cls||''}" style="${o.style||''}"><svg viewBox="0 0 240 372"><defs><clipPath id="${u}"><path d="M120 6C50 6 10 56 10 108C10 156 58 184 84 214H156C182 184 230 156 230 108C230 56 190 6 120 6Z"/></clipPath><linearGradient id="${u}s" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient></defs>
 <g stroke="#e8c080" stroke-width="4"><path d="M88 214L56 306M152 214L184 306"/></g><g clip-path="url(#${u})"><rect width="240" height="220" fill="${c}"/><path d="M120 0C84 40 84 160 104 220H136C156 160 156 40 120 0Z" fill="${l}"/><path d="M120 0C30 30 10 130 84 220H60L-10 160V0ZM120 0C210 30 230 130 156 220H180L250 160V0Z" fill="${l}" opacity=".55"/><rect width="240" height="220" fill="url(#${u}s)"/><path d="M0 128Q120 172 240 128" fill="none" stroke="#ffd98a" stroke-width="7"/></g><path d="M120 6C50 6 10 56 10 108C10 156 58 184 84 214H156C182 184 230 156 230 108C230 56 190 6 120 6Z" fill="none" stroke="${K}" stroke-width="6"/></svg>
 ${img?`<div class="who"><img src="${img}"></div>`:''}<svg viewBox="0 0 240 372"><path d="M48 304H192L180 358Q178 368 166 368H74Q62 368 60 358Z" fill="#e2ab52" stroke="${K}" stroke-width="6" stroke-linejoin="round"/><path d="M57 326Q66 316 75 326T93 326T111 326T129 326T147 326T165 326T183 326M60 344Q69 334 78 344T96 344T114 344T132 344T150 344T168 344T181 344" stroke="#a8702a" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="40" y="292" width="160" height="18" rx="9" fill="${o.rim||c}" stroke="${K}" stroke-width="5"/>${o.num?`<text x="120" y="118" text-anchor="middle" font-family="Georgia" font-weight="700" font-size="92" fill="#fff" stroke="${K}" stroke-width="12" paint-order="stroke" stroke-linejoin="round">${o.num}</text>`:''}</svg>${o.in||''}</div>`}
  // the field somebody reached, as it lies on the board
  const feld=p=>`<svg class="feld" viewBox="0 0 120 84"><ellipse cx="60" cy="47" rx="57" ry="35" fill="#0b1130"/><ellipse cx="60" cy="40" rx="57" ry="37" fill="#f4d9a0" stroke="#1b0c04" stroke-width="4"/><ellipse cx="60" cy="40" rx="47" ry="28" fill="${p===100?'#f3a92c':'#1c86ee'}"/><path d="M19 33a43 24 0 0 1 82 0a50 22 0 0 0-82 0z" fill="#fff" opacity=".45"/><text x="60" y="54" text-anchor="middle" font-family="Georgia" font-weight="700" font-size="41" fill="#fff" stroke="${p===100?'#7a3d05':'#0b2a63'}" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${p}</text></svg>`;
  const puff=(seed,c1,c2,k)=>{let r=seed,rn=()=>(r=(r*16807)%2147483647)/2147483647,s='';for(let x=-60;x<1680;x+=k)s+=`<ellipse cx="${x+rn()*40}" cy="${150+rn()*50}" rx="${k*(.8+rn()*.6)}" ry="${70+rn()*55}"/>`;return `<defs><linearGradient id="w${seed}" gradientUnits="userSpaceOnUse" x1="0" y1="30" x2="0" y2="300"><stop stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><g fill="url(#w${seed})">${s}<rect x="-60" y="170" width="1800" height="200"/></g>`};
  const lobby = $('#lobby'), finale = $('#finale');
  let state = null, drawn = '', copied = 0;

  // ---------- the lobby ----------
  function drawLobby() {
    const { seats, myId, host, hostId, code } = state, me = seats.find((s) => s.id === myId);
    const key = JSON.stringify([seats, myId, host, hostId, code]);
    if (key === drawn) return;
    const first = !drawn; drawn = key;
    if (first) lobby.innerHTML = `<div class="bg" style="background-image:url(img/lobby.webp)"></div><div class="shade"></div><main></main>`;
    const main = $('main', lobby), six = Array.from({ length: 6 }, (_, i) => seats[i] ?? null), boss = seats.find((s) => s.id === hostId);
    main.classList.toggle('still', !first);
    main.innerHTML = `<h1>Wolkenkurbel</h1>
      <div class="kopf"><div class="leiste"><button class="kn rot" data-do="leave">${ic('back')}Zurück</button><button class="kn" data-do="book">${ic('book')}Regeln</button><div class="code"><small>Raum</small>${esc(code)}</div><button class="kn gruen ein" data-do="invite"><span>${ic('invite')}Einladen</span><span>${ic('done')}Kopiert!</span></button></div>${host ? `<div class="wimpel">${crown}Du bist Host</div>` : ''}</div>
      <div class="flotte">${six.map((s, i) => {
        const f = s ? figureOf(s.color) : 0, own = s && s.id === myId, open = !s && host && i === seats.length;
        return `<div class="platz ${s ? (own ? 'ich' : '') : open ? 'frei offen' : 'frei'}" style="--n:${i}">${s ? `<div class="eck">${host && !own ? `<button class="x" data-x="${esc(s.id)}" aria-label="${esc(s.name)} entfernen">${ic('x')}</button>` : ''}${s.isBot ? '' : `<span class="on-dot ${s.connected ? '' : 'weg'}"></span>`}</div>` : open ? `<button class="plus" data-do="add" aria-label="Bot dazuholen">${ic('plus')}</button>` : ''}<div class="bob">${s && s.id === hostId ? crown : ''}${s ? balloon(FIGURES[f][1], FIGURES[f][2], pic(f)) : balloon('#8f9bb8', '#c9d2e6')}</div><div class="nm"><b>${s ? esc(s.name) : open ? 'Bot' : '&nbsp;'}</b><span>${own ? 'Du' : s && s.id === hostId ? 'Host' : '&nbsp;'}</span></div></div>`;
      }).join('')}</div>
      <div class="unten"><div class="pick">Deine Figur<div class="figs">${FIGURES.map(([name, c, l], f) => {
        const s = seats.find((x) => x.color === c);
        return `<button data-f="${f}" class="${s && s === me ? 'mine' : s && !s.isBot ? 'zu' : ''}" style="--c:${c};--l:${l}" aria-label="${name}"><img src="${pic(f)}" alt=""></button>`;
      }).join('')}</div></div>${host ? `<button class="kn gold gross" data-do="start" ${seats.length < 2 ? 'disabled' : ''}>${ic('start')}Los geht’s!</button>` : `<p class="warte">${esc(boss?.name ?? 'Der Host')} startet gleich …</p>`}</div>`;
  }
  async function invite(b) {
    const url = new URL(parent.location.href);
    url.searchParams.set('room', state.code);
    try {
      await navigator.clipboard.writeText(url.href);
      const now = $('[data-do=invite]', lobby) ?? b;
      now.classList.add('fertig'), clearTimeout(copied), (copied = setTimeout(() => $('[data-do=invite]', lobby)?.classList.remove('fertig'), 1800));
    } catch {
      parent.prompt('Link zum Einladen', url.href);
    }
  }

  // ---------- the winners ----------
  let text = '', gold = 0, over = null;
  function drawFinale(view) {
    over = view;
    const order = view.players.map((p) => ({ ...p, f: figureOf(p.color) })).sort((a, b) => b.pos - a.pos), n = order.length;
    const X = { 6: [50, 68, 31, 81.5, 12, 93], 5: [50, 68, 32, 85, 15], 4: [50, 71, 29, 88] }[n] ?? [50, 79, 21], size = n > 3 ? 1.95 : 2.25;
    const rank = (p) => order.findIndex((o) => o.pos === p.pos) + 1;
    text = order[0].id === state.myId ? 'Du hast gewonnen!' : order[0].name + ' gewinnt!';
    finale.innerHTML = `<div class="bg" style="background-image:url(img/sky.webp)"></div><i class="schn" style="left:12vw;top:22vh"></i><i class="schn" style="left:66vw;top:12vh;animation-delay:-4.4s"></i><div class="mond"></div>
<svg class="wolke w0" viewBox="0 0 1600 300" preserveAspectRatio="none">${puff(77, '#b9a7e6', '#6a5aa6', 120)}</svg>
<div class="zug"><svg viewBox="0 0 1280 200"><g id="tuch"></g>
 <g stroke="#1b0c04" stroke-width="5" stroke-linejoin="round"><path d="M268 62L318 22V112Z" fill="#c8352c"/><path d="M262 92L312 146L270 118Z" fill="#a3281f"/><path d="M14 90C40 40 110 24 170 26C230 30 276 60 300 90C276 122 230 150 170 152C110 154 40 138 14 90Z" fill="#f3e2bb"/><path d="M18 78C60 60 240 58 292 80L300 90L292 100C240 118 60 122 18 104L14 90Z" fill="#26408f"/><path d="M96 38C84 70 84 112 96 144M170 26C164 66 164 112 170 152M240 48C246 74 246 108 240 134" fill="none" stroke-width="4"/><path d="M112 156H206L194 184Q192 188 186 188H132Q126 188 124 184Z" fill="#e2ab52"/><g fill="#fff0a8" stroke-width="3"><circle cx="140" cy="171" r="6"/><circle cx="160" cy="171" r="6"/><circle cx="180" cy="171" r="6"/></g></g></svg></div>
<div class="himmel">${order.map((p, i) => `<div class="sp ${i ? '' : 'eins'}" style="--x:${X[i]}%;--y:${(1.5 + p.pos * (n > 3 ? 0.165 : 0.135)).toFixed(1)}vh;--k:${n - i};--s:${(i ? size * 0.76 : size).toFixed(2)}vh"><div class="steigt"><div class="bob" style="--n:${i}">${balloon(i ? FIGURES[p.f][1] : '#f3b431', i ? FIGURES[p.f][2] : '#ffeaa0', pic(p.f, i ? 'a' : 'j'), { num: rank(p), rim: FIGURES[p.f][1] })}<div class="band" style="--c:${FIGURES[p.f][1]}"><b>${esc(p.name)}</b>${feld(p.pos)}</div></div></div></div>`).join('')}</div>
<svg class="wolke w1" viewBox="0 0 1600 300" preserveAspectRatio="none">${puff(1234, '#ded3fa', '#8674c4', 90)}</svg>
<div class="fuss"></div>
${Array.from({ length: 22 }, (_, i) => `<i class="fetz" style="left:${i * 4.6 - 4}vw;background:${[...FIGURES.map((f) => f[1]), '#ffd76a'][i % 7]};animation-duration:${7 + (i % 5) * 1.4}s;animation-delay:-${i * 0.83}s"></i>`).join('')}`;
    $('#tuch', finale).innerHTML = '<path id="s" fill="none" stroke="#f0d9a4" stroke-width="4"/><path id="t" fill="#c8352c" stroke="#1b0c04" stroke-width="5" stroke-linejoin="round"/><path id="r" fill="none" stroke="#ffdf8c" stroke-width="5"/><path id="l" fill="none"/><text id="w" font-family="Georgia" font-weight="700" font-size="62" fill="#fff3cf" stroke="#5e120c" stroke-width="7" paint-order="stroke" stroke-linejoin="round"><textPath href="#l" text-anchor="middle"></textPath></text><g id="m" opacity="0"><circle r="27" fill="#ffd35c" stroke="#1b0c04" stroke-width="5"/><circle r="18" fill="none" stroke="#c9861d" stroke-width="3"/><text id="g" x="36" y="16" font-family="Georgia" font-weight="700" font-size="46" fill="#ffe08c" stroke="#5e120c" stroke-width="6" paint-order="stroke"></text></g>';
    gold = 0, feet(), wave(performance.now());
  }
  /** the buttons and the gold: both can change while the page is up */
  function feet() {
    const boss = state.seats.find((s) => s.id === state.hostId), html = (state.host ? `<button class="kn gold gross" data-do="start">${ic('again')}Revanche</button>` : `<p class="warte">${esc(boss?.name ?? 'Der Host')} kann eine Revanche starten</p>`) + `<button class="kn" data-do="board">${ic('board')}Zum Brett</button><button class="kn" data-do="leave">${ic('home')}Hauptmenü</button>`;
    const box = $('.fuss', finale);
    if (box.dataset.html !== html) (box.dataset.html = html), (box.innerHTML = html);
    const label = $('textPath', finale), words = $('#w', finale), coins = state.earned > 0;
    label.textContent = text;
    label.setAttribute('startOffset', coins ? '39%' : '49%');
    // a long name gets smaller letters
    words.setAttribute('font-size', 62), words.setAttribute('font-size', Math.min(62, (62 * (coins ? 610 : 780)) / Math.max(1, words.getComputedTextLength())));
    if (state.earned === gold) return;
    gold = state.earned, ($('#g', finale).textContent = '+' + gold), $('#m', finale).setAttribute('opacity', coins ? 1 : 0);
    if (coins && !calm) $('#m', finale).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
  }
  // the cloth behind the airship waves, and the words lie on it
  const X0 = 372, X1 = 1250, lift = (x, t) => 90 + Math.sin(x / 105 - t * 2.1) * 9 * Math.min(1, (x - 300) / 260);
  let waving = 0;
  function wave(ms) {
    cancelAnimationFrame(waving);
    if (finale.hidden) return;
    const t = calm ? 0 : ms / 1000, xs = [], set = (id, k, v) => $(id, finale).setAttribute(k, v);
    for (let x = X0; x <= X1; x += 18) xs.push(x);
    const line = (d, a = xs) => a.map((x, i) => (i ? 'L' : 'M') + x + ' ' + (lift(x, t) + d).toFixed(1)).join('');
    const inner = xs.filter((x) => x > X0 + 4 && x < X1 - 22);
    set('#t', 'd', line(-52) + `L${X1 - 38} ${lift(X1 - 38, t).toFixed(1)}` + [...xs].reverse().map((x) => 'L' + x + ' ' + (lift(x, t) + 52).toFixed(1)).join('') + 'Z');
    set('#r', 'd', line(-39, inner) + line(39, inner)), set('#l', 'd', line(21));
    set('#s', 'd', `M300 90L${X0} ${lift(X0, t) - 50}M300 90L${X0} ${lift(X0, t) + 50}`), set('#m', 'transform', `translate(1076 ${lift(1076, t)})`);
    waving = requestAnimationFrame(wave);
  }

  // ---------- coming and going ----------
  const moves = new Map();
  function fade(el, on, ms) {
    moves.get(el)?.cancel();
    const from = el.hidden ? 0 : +getComputedStyle(el).opacity;
    if (on) el.hidden = false;
    const a = el.animate([{ opacity: from }, { opacity: on ? 1 : 0 }], { duration: calm ? 1 : ms, easing: 'ease', fill: 'both' });
    moves.set(el, a);
    return a.finished.then(() => { el.hidden = !on, a.cancel(); }, () => {});
  }
  const open = (el) => !el.hidden && !el.dataset.off;
  const turn = (el, on, ms) => { on ? delete el.dataset.off : (el.dataset.off = 1); return fade(el, on, ms); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.page button');
    if (!b || b.closest('[data-off]')) return;
    const d = b.dataset;
    if (d.x) return post('remove', d.x);
    if (d.f) return b.className || post('figure', +d.f);
    ({ leave: () => pages.away(), book: () => wkBook.open(0, b), invite: () => invite(b), add: () => post('add'), start: () => post('start'), board: () => { wk.cover(false), turn(finale, false, 420); } })[d.do]?.();
  });
  const pages = (window.wkPages = {
    /** the newest state of the room; true while a page hides the whole board */
    sync(s) {
      state = s;
      if (!s.game) {
        drawLobby();
        if (!open(lobby)) turn(lobby, true, 1);
      } else if (open(lobby)) turn(lobby, false, 700).then(() => (drawn = ''));
      if (open(finale) && over) feet();
      return !s.game || (open(finale) && !moves.get(finale)?.pending && getComputedStyle(finale).opacity === '1');
    },
    finale({ view }) {
      if (over === view && open(finale)) return;
      finale.hidden = false, drawFinale(view), (finale.hidden = true);
      turn(finale, true, 600).then(() => open(finale) && wk.cover(true)), wave(performance.now());
    },
    /** back to the winners after a look at the board */
    back() {
      over && (turn(finale, true, 420).then(() => open(finale) && wk.cover(true)), wave(performance.now()));
    },
    /** a new match: the board is in front again */
    board() {
      over = null;
      if (open(finale)) turn(finale, false, 600);
    },
    /** everything closes softly, then the app goes back to the main menu */
    away() {
      const veil = document.createElement('div');
      veil.id = 'veil', document.body.append(veil);
      veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 1 : 380, easing: 'ease', fill: 'both' }).finished.then(() => post('leave'));
    },
  });
};
