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
 return `<div class="bal ${o.cls||''}" style="--c:${c};--l:${l};--rim:${o.rim||c}"><svg viewBox="0 0 240 372"><defs><clipPath id="${u}"><path d="M120 6C50 6 10 56 10 108C10 156 58 184 84 214H156C182 184 230 156 230 108C230 56 190 6 120 6Z"/></clipPath><linearGradient id="${u}s" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient></defs>
 <g stroke="#e8c080" stroke-width="4"><path d="M88 214L56 306M152 214L184 306"/></g><g clip-path="url(#${u})"><rect class="hue" width="240" height="220"/><path d="M120 0C84 40 84 160 104 220H136C156 160 156 40 120 0Z" class="lit"/><path d="M120 0C30 30 10 130 84 220H60L-10 160V0ZM120 0C210 30 230 130 156 220H180L250 160V0Z" class="lit" opacity=".55"/><rect width="240" height="220" fill="url(#${u}s)"/><path d="M0 128Q120 172 240 128" fill="none" stroke="#ffd98a" stroke-width="7"/></g><path d="M120 6C50 6 10 56 10 108C10 156 58 184 84 214H156C182 184 230 156 230 108C230 56 190 6 120 6Z" fill="none" stroke="${K}" stroke-width="6"/></svg>
 ${img?`<div class="who"><img src="${img}"></div>`:''}<svg viewBox="0 0 240 372"><path d="M48 304H192L180 358Q178 368 166 368H74Q62 368 60 358Z" fill="#e2ab52" stroke="${K}" stroke-width="6" stroke-linejoin="round"/><path d="M57 326Q66 316 75 326T93 326T111 326T129 326T147 326T165 326T183 326M60 344Q69 334 78 344T96 344T114 344T132 344T150 344T168 344T181 344" stroke="#a8702a" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="40" y="292" width="160" height="18" rx="9" class="rim" stroke="${K}" stroke-width="5"/>${o.num?`<text x="120" y="118" text-anchor="middle" font-family="Georgia" font-weight="700" font-size="92" fill="#fff" stroke="${K}" stroke-width="12" paint-order="stroke" stroke-linejoin="round">${o.num}</text>`:''}</svg>${o.in||''}</div>`}
  // the field somebody reached, as it lies on the board
  const feld=p=>`<svg class="feld" viewBox="0 0 120 84"><ellipse cx="60" cy="47" rx="57" ry="35" fill="#0b1130"/><ellipse cx="60" cy="40" rx="57" ry="37" fill="#f4d9a0" stroke="#1b0c04" stroke-width="4"/><ellipse cx="60" cy="40" rx="47" ry="28" fill="${p===100?'#f3a92c':'#1c86ee'}"/><path d="M19 33a43 24 0 0 1 82 0a50 22 0 0 0-82 0z" fill="#fff" opacity=".45"/><text x="60" y="54" text-anchor="middle" font-family="Georgia" font-weight="700" font-size="41" fill="#fff" stroke="${p===100?'#7a3d05':'#0b2a63'}" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${p}</text></svg>`;
  const puff=(seed,c1,c2,k)=>{let r=seed,rn=()=>(r=(r*16807)%2147483647)/2147483647,s='';for(let x=-60;x<1680;x+=k)s+=`<ellipse cx="${x+rn()*40}" cy="${150+rn()*50}" rx="${k*(.8+rn()*.6)}" ry="${70+rn()*55}"/>`;return `<defs><linearGradient id="w${seed}" gradientUnits="userSpaceOnUse" x1="0" y1="30" x2="0" y2="300"><stop stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><g fill="url(#w${seed})">${s}<rect x="-60" y="170" width="1800" height="200"/></g>`};
  const lobby = $('#lobby'), finale = $('#finale');
  let state = null, drawn = '', copied = 0;

  // ---------- the lobby ----------
  // Every balloon keeps its element for as long as its player sits there. Only what changed moves; the rest floats on.
  const out = 'cubic-bezier(.23,1,.32,1)', places = new Map();
  let want = null, wanting = 0;
  const put = (el, html) => { if (el.dataset.html !== html) (el.dataset.html = html), (el.innerHTML = html); };
  const play = (el, frames, o) => el.animate(frames, { easing: out, fill: 'backwards', ...o, duration: calm ? 1 : o.duration, delay: calm ? 0 : o.delay ?? 0 });

  function buildLobby() {
    places.clear();
    lobby.innerHTML = `<div class="bg" style="background-image:url(img/lobby.webp)"></div><div class="bg zwei" style="background-image:url(img/lobby-schiff.webp)"></div><div class="shade"></div><main><h1>Wolkenkurbel</h1>
      <div class="kopf"><div class="leiste"><button class="kn rot" data-do="leave">${ic('back')}Zurück</button><button class="kn" data-do="book">${ic('book')}Regeln</button><div class="code"><small>Raum</small><b></b></div><button class="kn gruen ein" data-do="invite"><span>${ic('invite')}Einladen</span><span>${ic('done')}Kopiert!</span></button></div><div class="amt"></div></div>
      <div class="flotte">${Array.from({ length: 6 }, (_, i) => `<div class="platz frei" style="--n:${i};grid-column:${i + 1}"><button class="plus" data-do="add" aria-label="Bot dazuholen">${ic('plus')}</button><div class="bob">${balloon('#8f9bb8', '#c9d2e6')}</div><div class="nm"><b>Bot</b></div></div>`).join('')}</div>
      <div class="unten"><div class="wahl"><div class="pick karte">Karte<div class="karten" role="group" aria-label="Karte">${[['inseln', 'Sterneninseln'], ['schiff', 'Sternenfähre']].map(([p, name], i) => `<button data-map="${i}"><img src="img/karte-${p}.webp" alt=""><span>${name}</span></button>`).join('')}</div></div><div class="pick">Deine Figur<div class="figs">${FIGURES.map(([name, c, l], f) => `<button data-f="${f}" style="--c:${c};--l:${l}" aria-label="${name}"><img src="${pic(f)}" alt=""></button>`).join('')}</div></div></div><div class="los"></div></div></main>`;
  }

  /** a pilot dives into the basket and the next one comes up, while the balloon takes on the new colour */
  function dress(el, f) {
    if (el.dataset.figure === '' + f) return;
    const bal = $('.bal', el), who = $('.who', el), before = [...who.children], first = !el.dataset.figure;
    el.dataset.figure = f;
    bal.style.setProperty('--c', FIGURES[f][1]), bal.style.setProperty('--l', FIGURES[f][2]), bal.style.setProperty('--rim', FIGURES[f][1]);
    if (first) return;
    const next = new Image();
    next.src = pic(f), who.append(next);
    for (const old of before) {
      const from = getComputedStyle(old).translate;
      old.getAnimations().forEach((a) => a.cancel());
      play(old, [{ translate: from === 'none' ? '0 0' : from }, { translate: '0 105%' }], { duration: 200, easing: 'ease-in-out', fill: 'both' }).finished.then(() => old.remove(), () => {});
    }
    play(next, [{ translate: '0 105%' }, { translate: '0 0' }], { duration: 420, delay: 150, easing: 'cubic-bezier(.3,1.35,.5,1)' });
  }

  function drawLobby() {
    const { seats, myId, host, hostId, code, ship } = state;
    const key = JSON.stringify([seats, myId, host, hostId, code, want, ship]);
    if (key === drawn) return;
    const first = !drawn; drawn = key;
    if (first) buildLobby();
    const fleet = $('.flotte', lobby), boss = seats.find((s) => s.id === hostId), me = seats.find((s) => s.id === myId);
    $('.code b', lobby).textContent = code;
    put($('.amt', lobby), host ? `<div class="wimpel">${crown}Du bist Host</div>` : '');
    // where everybody hangs now, so they can glide to their new place
    const was = new Map([...places].map(([id, el]) => [id, el.getBoundingClientRect().left]));
    for (const [id, el] of places) {
      if (seats.some((s) => s.id === id)) continue;
      places.delete(id), (el.inert = true);
      play(el, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 -5em' }], { duration: 380, easing: 'ease', fill: 'both' }).finished.then(() => el.remove());
    }
    seats.slice(0, 6).forEach((s, i) => {
      const own = s.id === myId, f = own && want !== null ? want : figureOf(s.color);
      let el = places.get(s.id);
      const fresh = !el;
      if (fresh) {
        el = document.createElement('div');
        el.className = 'platz da', el.style.setProperty('--n', i);
        el.innerHTML = `<div class="eck"></div><div class="bob"><i></i>${balloon(FIGURES[f][1], FIGURES[f][2], pic(f))}</div><div class="nm"><b></b><span></span></div>`;
        places.set(s.id, el), fleet.append(el);
      }
      el.style.gridColumn = i + 1, el.classList.toggle('ich', own);
      put($('.eck', el), (host && !own ? `<button class="x" data-x="${esc(s.id)}" aria-label="${esc(s.name)} entfernen">${ic('x')}</button>` : '') + (s.isBot ? '' : `<span class="on-dot ${s.connected ? '' : 'weg'}"></span>`));
      put($('.bob>i', el), s.id === hostId ? crown : '');
      $('.nm b', el).textContent = s.name, ($('.nm span', el).textContent = own ? 'Du' : s.id === hostId ? 'Host' : '');
      dress(el, f);
      if (fresh) play(el, [{ opacity: 0, translate: '0 4em' }, { opacity: 1, translate: '0 0' }], { duration: 620, delay: first ? i * 60 : 0 });
      else {
        const dx = was.get(s.id) - el.getBoundingClientRect().left;
        if (Math.abs(dx) > 1) el.getAnimations().forEach((a) => a.cancel()), play(el, [{ translate: dx + 'px 0' }, { translate: '0 0' }], { duration: 480 });
      }
    });
    fleet.querySelectorAll('.frei').forEach((el, i) => {
      el.classList.toggle('voll', i < seats.length), el.classList.toggle('offen', host && i === seats.length);
      $('.plus', el).disabled = !host || i !== seats.length;
    });
    lobby.querySelectorAll('.figs button').forEach((b) => {
      const f = +b.dataset.f, s = seats.find((x) => figureOf(x.color) === f);
      b.className = (want ?? (me ? figureOf(me.color) : -1)) === f ? 'mine' : s && s !== me && !s.isBot ? 'zu' : '';
    });
    lobby.classList.toggle('schiff', !!ship);
    lobby.querySelectorAll('.karten button').forEach((b, i) => { b.disabled = !host, b.setAttribute('aria-pressed', i === +!!ship); });
    put($('.los', lobby), host ? `<button class="kn gold gross" data-do="start">${ic('start')}Los geht’s!</button>` : `<p class="warte">${esc(boss?.name ?? 'Der Host')} startet gleich …</p>`);
    if (host) $('.los button', lobby).disabled = seats.length < 2;
  }
  /** the own balloon changes at once; the host's answer only confirms it */
  function choose(f) {
    want = f, clearTimeout(wanting), (wanting = setTimeout(() => { want = null, state.game || drawLobby(); }, 1500));
    drawLobby(), post('figure', f);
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
  let text = '', gold = 0, over = null, show = null, flight = [];
  // the dance starts this long after the balloons have begun to rise
  const RISE = 1200;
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
    show = calm ? null : { ...wk.dancer(order[0].f), from: 0 };
    if (show) $('.eins .who', finale).replaceChildren(show.canvas), finale.classList.add('tanz');
    else finale.classList.remove('tanz');
    gold = 0, feet(), wave(performance.now());
  }
  /** the camera flies up to the winner, stays for the dance and comes back */
  function dance() {
    const start = performance.now() + RISE, soft = (v) => ((v = Math.max(0, Math.min(1, v))), v * v * (3 - 2 * v));
    wkParty(start);
    if (!show) return;
    show.from = start;
    const near = Array.from({ length: 111 }, (_, i) => soft((i / 10 - 1.11) / 2.3) - soft((i / 10 - 8.55) / 2.35)), o = { duration: 11000, delay: RISE };
    flight = [$('.himmel', finale).animate(near.map((z) => ({ transform: `translateY(${(11.4 * z).toFixed(3)}vh) scale(${(1 + 1.32 * z).toFixed(4)})` })), o)];
    for (const el of [$('.zug', finale), $('.eins .band', finale)]) flight.push(el.animate(near.map((z) => ({ opacity: 1 - soft(z * 2) })), o));
  }
  /** a look at the board ends the dance; whoever comes back finds the winners as they are afterwards */
  function rest() {
    wkParty(null);
    const going = flight, now = show;
    flight = [], setTimeout(() => { going.forEach((a) => a.cancel()), now?.from && (now.from = Math.min(now.from, performance.now() - 13000)); }, 430);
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
    if (show?.from) show.draw((ms - show.from) / 1000);
    const t = calm ? 0 : ms / 1000, xs = [], set = (id, k, v) => $(id, finale).setAttribute(k, v);
    for (let x = X0; x <= X1; x += 18) xs.push(x);
    const line = (d, a = xs) => a.map((x, i) => (i ? 'L' : 'M') + x + ' ' + (lift(x, t) + d).toFixed(1)).join('');
    const inner = xs.filter((x) => x > X0 + 4 && x < X1 - 22);
    set('#t', 'd', line(-52) + `L${X1 - 38} ${lift(X1 - 38, t).toFixed(1)}` + [...xs].reverse().map((x) => 'L' + x + ' ' + (lift(x, t) + 52).toFixed(1)).join('') + 'Z');
    set('#r', 'd', line(-39, inner) + line(39, inner)), set('#l', 'd', line(21));
    set('#s', 'd', `M300 90L${X0} ${lift(X0, t) - 50}M300 90L${X0} ${lift(X0, t) + 50}`), set('#m', 'transform', `translate(1076 ${lift(1076, t)})`);
    waving = requestAnimationFrame(wave);
  }

  // ---------- who begins ----------
  const PIPS = [[5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];
  /** what shows between the round corners: the colour of the skin */
  const CORE = [, '#24216e', '#8f560f', '#d8d0da', '#4d5a52', '#1d1916', '#8a4f1e', '#1f4070', '#9ccfe8', '#e4dccb', '#9a6c24'];
  const cube = (skin) => `<span class="cube3"${skin ? ` style="--core:${CORE[skin]}"` : ''}>${PIPS.map((at, k) => `<i class="dskin s${k + 1}" data-v="${k + 1}"${skin ? ` data-skin="${skin}"` : ''}>${at.map((p) => `<b style="left:${((p - 1) % 3) * 27 + 23}%;top:${Math.floor((p - 1) / 3) * 27 + 23}%"></b>`).join('')}</i>`).join('')}</span>`;
  // how the cube has to lie so that this number faces you
  const LIE = [[0, 0], [0, -90], [-90, 0], [90, 0], [0, 90], [0, 180]];
  /** Everybody throws one die in front of their balloon; the highest begins. Resolves when the page is gone again. */
  async function lots(rounds, players, me) {
    const box = document.createElement('section'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const names = (list) => list.map((i) => (i === me ? 'Du' : players[i].name)).sort((a, b) => (b === 'Du') - (a === 'Du')).join(', ').replace(/, ([^,]*)$/, ' und $1');
    box.id = 'lots', box.className = 'page', document.body.classList.add('losen');
    box.innerHTML = `<div class="tafel"><i></i><i></i><h2>Wer beginnt?</h2><p role="status">Der höchste Wurf fängt an.</p></div><div class="reihe6">${players.map((p, i) => `<div class="los1" style="--i:${i}"><div class="hebt"><div class="bob" style="--n:${i}">${balloon(FIGURES[p.figure][1], FIGURES[p.figure][2], pic(p.figure))}</div></div><b class="wer">${i === me ? 'Du' : esc(p.name)}</b><div class="mulde"></div></div>`).join('')}</div>`;
    document.body.append(box);
    const all = [...box.querySelectorAll('.los1')], line = $('p', box);
    const tell = (t) => { line.textContent = t, play(line, [{ opacity: 0, translate: '0 .5em' }, { opacity: 1, translate: '0 0' }], { duration: 260 }); };
    play(box, [{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: 'ease' });
    await wait(900);
    for (const [r, roll] of rounds.entries()) {
      const inIt = roll.flatMap((v, i) => (v ? [i] : [])), best = Math.max(...roll), top = inIt.filter((i) => roll[i] === best);
      inIt.forEach((i, k) => {
        const bowl = $('.mulde', all[i]), old = $('.wurf', bowl), side = k % 2 ? 1 : -1, delay = k * 90;
        if (old) play(old, [{ scale: '1 1 1' }, { scale: '.01 .01 .01' }], { duration: 180, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'both' }).finished.then(() => old.remove());
        const die = document.createElement('span');
        die.className = 'wurf', die.innerHTML = cube(state.dice?.[players[i].id]), bowl.append(die);
        const [x, y] = LIE[roll[i] - 1], rest = `rotateX(${x}deg) rotateY(${y}deg)`;
        $('.cube3', die).style.transform = rest;
        parent.solidDie?.($('.cube3', die), state.dice?.[players[i].id], roll[i]);
        play($('.cube3', die), [{ transform: `rotateX(${x + 720 + 90 * side}deg) rotateY(${y - side * 540}deg)` }, { transform: rest }], { duration: 1150, delay, easing: 'cubic-bezier(.2,.65,.35,1)' });
        setTimeout(() => parent.dieBurst?.(die, state.dice?.[players[i].id]), delay + 1150 * 0.64);
        // falls, jumps twice and stays; it grows instead of fading in, see-through things are drawn flat
        play(die, [{ translate: side * 60 + 'px -13em', scale: '.01 .01 .01', easing: 'cubic-bezier(.5,0,.9,.6)' }, { scale: '1 1 1', offset: 0.14, easing: 'linear' }, { translate: side * 26 + 'px 0', scale: '1 1 1', offset: 0.3, easing: 'cubic-bezier(.2,.7,.5,1)' }, { translate: side * 12 + 'px -2.6em', offset: 0.47, easing: 'cubic-bezier(.5,0,.8,.4)' }, { translate: side * 4 + 'px 0', offset: 0.64, easing: 'cubic-bezier(.2,.7,.5,1)' }, { translate: side + 'px -.7em', offset: 0.75, easing: 'cubic-bezier(.5,0,.8,.4)' }, { translate: '0 0', offset: 0.86 }, { translate: '0 0' }], { duration: 1150, delay, easing: 'linear' });
      });
      // the sound of a real throw, moved so that its first knock meets the first touch
      const t = window.wkWurf?.throwTo([0, 1, 0], wkWurf.lying([wkWurf.at.x, 0.634, 0], [0, 0, 0, 1]));
      if (t?.hits.length) { const t0 = t.hits[0][0]; window.wkFall?.(t.hits.map((h) => [h[0] - t0 + 0.33, ...h.slice(1)]).filter((h) => h[0] < 1.2)); }
      await wait(1150 + (inIt.length - 1) * 90 + 250);
      all.forEach((el, i) => el.classList.toggle('aus', !top.includes(i)));
      if (top.length > 1 && rounds[r + 1]) { tell('Gleichstand! ' + names(top) + ' würfeln noch einmal.'), await wait(1150); continue; }
      all[top[0]].classList.add('vorn'), tell(top[0] === me ? 'Du fängst an!' : players[top[0]].name + ' fängt an!'), line.classList.add('fest');
      await wait(1600);
    }
    document.body.classList.remove('losen');
    await play(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease', fill: 'both' }).finished;
    box.remove();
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
    if (d.f) return b.className || choose(+d.f);
    if (d.map) return +d.map === +!!state.ship || post('map', d.map === '1');
    ({ leave: () => pages.away(), book: () => wkBook.open(0, b), invite: () => invite(b), add: () => post('add'), start: () => post('start'), board: () => { wk.cover(false), rest(), turn(finale, false, 420); } })[d.do]?.();
  });
  const pages = (window.wkPages = {
    lots,
    /** the newest state of the room; true while a page hides the whole board */
    sync(s) {
      state = s;
      if (want !== null && figureOf(s.seats.find((x) => x.id === s.myId)?.color) === want) want = null;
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
      turn(finale, true, 600).then(() => open(finale) && wk.cover(true)), dance(), wave(performance.now());
    },
    /** back to the winners after a look at the board */
    back() {
      over && (turn(finale, true, 420).then(() => open(finale) && wk.cover(true)), wave(performance.now()));
    },
    /** a new match: the board is in front again */
    board() {
      over = null, wkParty(null);
      if (open(finale)) turn(finale, false, 600);
    },
    /** everything closes softly, then the app goes back to the main menu */
    away() {
      const veil = document.createElement('div');
      veil.id = 'veil', document.body.append(veil), wkQuiet();
      veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 1 : 380, easing: 'ease', fill: 'both' }).finished.then(() => post('leave'));
    },
  });
};
