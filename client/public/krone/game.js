window.boot = async function (T, K, offline = false) {
  const $ = (s) => document.getElementById(s),
    F = K.factions,
    // the seven islands instead of the one
    isles = K.bridges.length > 0;
  const esc = (v) =>
    String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const btn = (a, t, c = '', off = false) =>
    '<button data-do="' + a + '" class="' + c + '" ' + (off ? 'disabled' : '') + '>' + t + '</button>';
  const { num, pic, dress } = window.realmLook;
  // the menu starts this page while you still look at the game: between the frames then, at once when somebody waits
  await dress(['#2b62ad', '#1f8059', '#b8731c', '#b5461f', '#6a45a8', '#a82a4c'], () => offline || parent.document.querySelector('[data-passage]') ? 0 : new Promise((r) => setTimeout(r, 20)));
  // a small house banner with its hero
  const crest = (f, c = '') =>
    '<i class="crest ' + c + '" style="--cloth:var(--cloth' + f + ')">' + pic('p' + f, '', F[f][0]) + '</i>';
  const symbols = [
    'M5 2L22 19 25 16 28 19 24 23 30 28 27 31 21 25 18 28 15 25 18 22 2 6 2 2ZM30 2V6L21 15 17 11 26 2ZM10 18L15 23 11 26 6 31 2 27Z',
    'M3 6L16 2 29 6V14Q29 24 16 31Q3 24 3 14ZM16 7V25Q24 20 24 10Z',
    'M3 28L21 10 18 7 31 1 25 15 23 12 5 30ZM1 26V20L7 14 8 20ZM12 25L18 26 12 32 6 31Z',
    'M2 8L10 15 16 3 22 15 30 8 26 24H6ZM6 26H26V29H6Z',
    'M5 31V2H8V4Q14 0 20 5Q25 8 29 3V19Q24 23 19 19Q13 15 8 19V31Z',
    'M5 21Q-3 3 16 2Q35 3 27 21L23 23V29H19V25H17V29H15V25H13V29H9V23ZM7 12V18H13V12ZM19 12V18H25V12Z',
  ].map(
    (d) =>
      '<svg viewBox="0 0 32 32" width="70%" height="70%"><path fill="currentColor" fill-rule="evenodd" d="' +
      d +
      '"/></svg>',
  );
  const audio = Object.fromEntries(
    ['hall', 'win', 'march'].map((n) => [n, new Audio(n + '.mp3')]),
  );
  // client/art/krone/sounds.mjs builds these; several takes each, so no two blows sound the same
  const TAKES = { swipe: 3, parry: 3, iron: 3, buckler: 2, chop: 2, bow: 3, pull: 1, arrow: 2, stuck: 1, fire: 1, blaze: 1, inhale: 1, wing: 2, lift: 2, count: 3, block: 2, sift: 2, tally: 1, walk: 1, build: 1, pick: 6, muster: 6, charge: 6, cry: 6, tactic: 3, guard: 3, smash: 2, dent: 2, death: 9, drop: 4, fade: 4, reap: 2, rend: 2 };
  for (const [n, takes] of Object.entries(TAKES))
    for (let i = 0; i < takes; i++) audio[n + i] = new Audio('sound/' + n + i + '.mp3');
  // one recording of a throw per die, twice over for a big fight
  for (let i = 0; i < 12; i++) audio['die' + i] = new Audio('sound/die' + (i % 6) + '.mp3');
  for (const a of Object.values(audio)) a.preload = offline ? 'auto' : 'none';
  audio.hall.loop = true;
  let muted = false,
    quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let room = {
    myId: 'me',
    code: '',
    host: true,
    seats: [
      { id: 'me', name: 'Du', color: K.colors[3] },
      { id: 'bot1', name: 'Lyra', color: K.colors[1], isBot: true },
      { id: 'bot2', name: 'Thorin', color: K.colors[2], isBot: true },
    ],
    game: null,
  };
  let s = null,
    local = null,
    sel = -1,
    to = -1,
    n = 1,
    plan = 0,
    guard = 0,
    busy = false,
    view = 'Tisch',
    timer,
    focusId = 0;
  const rng = { int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)) };
  /** a channel can be off for now while its slider keeps its place */
  const silent = (k) => !!room.muted || !!room.off?.includes(k);
  function volumes() {
    for (let [k, a] of Object.entries(audio)) {
      let v = room.volume || { master: 1, music: 1, sfx: 1 };
      a.volume = a.loud =
        (k === 'hall' ? 0.15 : k === 'win' ? 0.42 : 0.68) * (k === 'hall' || k === 'win' ? (silent('music') ? 0 : v.music) : silent('sfx') ? 0 : v.sfx);
      a.muted = muted || !!room.muted;
    }
    if (!audio.hall.volume) audio.hall.pause();
    else if (s && audio.hall.paused) play('hall');
  }
  function play(name, share = 1) {
    let a = audio[name];
    if (name !== 'hall') a.currentTime = 0;
    a.volume = a.loud * share;
    if (name === 'hall' && (!a.volume || s?.phase === 'gameOver')) return;
    a.play().catch(() => {});
  }
  // Which take comes next is counted, not drawn, to keep sound out of the match RNG.
  let take = 0;
  function strikeSound(name, rate = 1) {
    const key = name + (take % TAKES[name]),
      a = audio[key];
    a.preservesPitch = false;
    a.playbackRate = rate * [1, 0.976, 1.033, 0.992, 1.018][take++ % 5];
    play(key);
  }
  let thrown = 0;
  function dieSound(total) {
    const key = 'die' + (thrown++ % 12),
      a = audio[key];
    a.preservesPitch = false;
    a.playbackRate = (quick ? 1.8 : 1) * [1, 1.03, 0.975, 1.015, 0.99][thrown % 5];
    // many dice are louder than one, but not that much
    play(key, 1 / Math.max(1, total / 3) ** 0.5);
  }
  // Choosing, recruiting and attacking sound like the house that does it; what the others do is heard from further off.
  const houseSound = (name, player) => play(name + s.players[player].f, player === myIndex() ? 1 : 0.55);
  function deed(old) {
    const share = s.current === myIndex() ? 1 : 0.55,
      men = (g) => K.owned(g, g.current).reduce((sum, i) => sum + g.tiles[i].n, 0);
    if (s.tiles.some((v, i) => v.owner === s.current && old.tiles[i].owner !== s.current)) houseSound('cry', s.current);
    else if (s.tiles.some((v, i) => (v.fort && !old.tiles[i].fort) || (v.level || 0) > (old.tiles[i].level || 0))) play('build0', share);
    else if (men(s) > men(old)) houseSound('muster', s.current);
    else if (s.tiles.some((v, i) => v.n !== old.tiles[i].n)) play('walk0', share);
  }
  // a heavy weapon moves more air, and moves it slower
  const heavy = (f) => f === 2 || f === 3;
  function sweep(f, at) {
    // the Himmelsgarde swings burning blades
    if (f < 0 && at === 0) play('fire0', 0.4);
    strikeSound(f === 1 ? 'bow' : f === 5 ? 'blaze' : f === 4 ? 'reap' : 'swipe', heavy(f) ? 0.78 : 1);
  }
  // before a blow falls the weapon is raised: the bow creaks, a dragon draws breath, everything else sweeps through the air
  function raise(f, share = 1) {
    play(f === 1 ? 'pull0' : f === 5 ? 'inhale0' : heavy(f) ? 'lift1' : 'lift0', share);
  }
  /* What happens to the dice can be heard: each one that counts is set forward with a knock, the others are swept aside.
     Spells of silence in a fight feel like waiting. */
  const LATER = 105;
  function setDice(kind, places, idle, share) {
    if (idle) strikeSoft('sift', 0, share);
    places.forEach((_, i) => strikeSoft(kind, (idle ? 150 : 40) + i * LATER, share, 1 + 0.055 * Math.min(i, 6)));
  }
  function strikeSoft(name, wait, share, rate = 1) {
    const c = film,
      key = name + (take++ % TAKES[name]);
    setTimeout(() => {
      if (film !== c) return;
      audio[key].preservesPitch = false;
      audio[key].playbackRate = rate;
      play(key, share);
    }, wait * (quick ? 0.55 : 1));
  }
  function contact(f, blocked) {
    if (f === 5) return;
    if (f === 2) return strikeSound(blocked ? 'dent' : 'smash');
    if (f === 1) return strikeSound(blocked ? 'stuck' : 'arrow');
    if (f === 4 && !blocked) return strikeSound('rend');
    strikeSound(blocked ? (heavy(f) ? 'buckler' : 'parry') : heavy(f) ? 'chop' : 'iron');
  }
  // Whoever falls is heard: first the voice, then the body on the ground. Houses 0 to 5, freie Wache, Tempelritter, Himmelsgarde.
  const kind = (f, to) => (f >= 0 ? f : K.wardens(to)),
    lastCry = (f, share) => play('death' + f, share),
    drop = (f, share) => play('drop' + [0, 1, 0, 1, 2, 3, 0, 0, 0][f], share);
  // Some embedded previews block WebGL. Keep every move playable on the same axial map.
  function mapOnly() {
    const board = document.createElement('div');
    board.id = 'paper';
    document.body.prepend(board);
    const cells = K.map.map(({ i, x, z }) => {
      const cell = document.createElement('button');
      const far = isles ? 0.59 : 1;
      cell.style.left = 50 + x * 12.2 * far + '%';
      cell.style.top = 50 + z * 10.6 * far + '%';
      cell.onclick = () => pick(i);
      cell.oncontextmenu = (e) => {
        e.preventDefault();
        if (s && !busy) inspect(i);
      };
      board.append(cell);
      return cell;
    });
    let lobby = false,
      scale = 1;
    return {
      flat: true,
      update(s, from, goals = [], to) {
        board.hidden = lobby || s.phase === 'gameOver';
        cells.forEach((b, i) => {
          const v = s.tiles[i],
            f = s.players[v.owner]?.f;
          b.style.setProperty('--ink', f === undefined ? '#374d45' : F[f][1]);
          b.innerHTML =
            '<strong>' +
            (f === undefined ? '' : F[f][4] + ' ') +
            v.n +
            (v.fort ? ' ▥' : '') +
            '</strong><br>' +
            K.map[i].terrain;
          b.className = goals.includes(i) || from === i || to === i ? 'marked' : '';
          b.title = K.map[i].name;
        });
      },
      finish() {},
      duel() {},
      setView(v) {
        lobby = v === 'Halle';
        board.style.transform = 'translate(-50%,-50%)';
        scale = 1;
      },
      scale(x) {
        scale = Math.max(0.65, Math.min(1.35, scale / x));
        board.style.transform = 'translate(-50%,-50%) scale(' + scale + ')';
      },
    };
  }
  /* The lobby does not wait for the map: a picture of it lies there until the real one is built. While the window from the
     menu opens nothing is built at all, and if a match is waiting nothing is spared. */
  let held = null,
    since = performance.now();
  const passing = () => parent.document.querySelector(held ? '[data-passage=move]' : '[data-passage]');
  async function breathe(now) {
    if (offline || (held && !passing()) || (!now && !passing() && performance.now() - since < 6)) return;
    do await new Promise((r) => (document.hidden ? setTimeout(r, 30) : requestAnimationFrame(() => setTimeout(r))));
    while (passing());
    since = performance.now();
  }
  const nothing = () => {};
  let built = false,
    scene = Object.fromEntries(['setView', 'update', 'setSite', 'finish', 'scale', 'toggleQuality'].map((k) => [k, nothing]));
  const tome = window.realmTome(K, () => train(0));

  const post = (kr, data) => parent.postMessage({ kr, data }, location.origin);
  // choosing where the men of the selected land should go
  let moving = false;
  const myIndex = () => room.seats.findIndex((x) => x.id === room.myId);
  const faction = (x) => K.colors.indexOf(x.color);
  // once a fight is decided the board already shows what comes next, though nothing can be pressed until the camera is back
  // somebody else's fight on the map leaves the hands free to look around
  const spare = () => !busy || (!!film?.fast && !film.own);
  const mine = () => s && s.phase === 'play' && s.current === myIndex() && (!busy || film?.phase === 'result' || film?.phase === 'depart');
  const shift = () => (sel >= 0 && mine() && s.tiles[sel].n > 1 ? K.movable(s, sel).filter((i) => s.tiles[i].n < K.maxMen) : []);
  const goals = () => (moving ? shift() : sel >= 0 && mine() && s.ap && s.tiles[sel].n > 1 ? K.reachable(s, sel) : []);
  function send(kr, data) {
    if (!offline) {
      post(kr, data);
      return;
    }
    let seats = room.seats;
    if (kr === 'add' && seats.length < 6) {
      const color = K.colors.find((c) => !seats.some((x) => x.color === c));
      seats.push({
        color,
        name: ['Artus', 'Sylva', 'Borim', 'Urg', 'Nyx', 'Pyra'][K.colors.indexOf(color)],
        id: 'new' + ++focusId,
        isBot: true,
      });
    }
    if (kr === 'remove')
      seats.splice(
        seats.findIndex((x) => x.id === data),
        1,
      );
    if (kr === 'faction') {
      const other = seats.find((x) => x.color === K.colors[data]);
      if (other) other.color = seats[0].color;
      seats[0].color = K.colors[data];
    }
    if (kr === 'mode') room.conquest = data;
    if (kr === 'start') {
      local = K.createGame(seats, rng, room.conquest);
      room.game = K.viewFor(local, 'me');
    }
    if (kr === 'action') {
      const updated = K.applyAction(local, 'me', data, rng);
      if (!updated) {
        if (film) done();
        return;
      }
      local = updated;
      room.game = K.viewFor(local, 'me');
    }
    if (kr === 'leave') {
      clearTimeout(timer);
      local = room.game = null;
    }
    sync(room);
  }
  function bot() {
    clearTimeout(timer);
    if (
      site >= 0 ||
      $('book').open ||
      !offline ||
      !local ||
      busy ||
      local.phase === 'gameOver' ||
      !room.seats[local.current].isBot
    )
      return;
    timer = setTimeout(
      () => {
        let move = K.botAction(local);
        local = K.applyAction(local, local.players[local.current].id, move, rng);
        room.game = K.viewFor(local, 'me');
        sync(room);
      },
      quick ? 500 : seen ? 1500 : 2300,
    );
  }
  const reports = [];
  const meaning = [
    ['Schwerter', '1 Treffer', '1 Gegentreffer'],
    ['Schild', '1 Block', '1 Block'],
    ['Pfeil', '1 Treffer', '1 Gegentreffer'],
    ['Krone', '1 Treffer + 1 Block', '1 Block'],
    ['Banner', 'Je Paar 1 Treffer + 1 Block', 'Je Paar 1 Block'],
    ['Schädel', 'Ab 2 ein eigener Verlust', 'Ab 2 ein eigener Verlust'],
  ];
  function face(i, def = false) {
    return '<span class="die ' + (def ? 'def' : '') + '">' + symbols[i] + '</span>';
  }
  const lessons = [
    [[3], [2], 1, 'Die Krone trifft und fängt den Pfeil ab.'],
    [[0, 2], [3], 1, 'Schwerter und Pfeil treffen. Die Krone der Abwehr blockt einen Treffer.'],
    [[4], [4], 0, 'Banner zählen nur paarweise auf derselben Seite.'],
    [[4, 4], [0, 2], 1, 'Das Bannerpaar trifft und blockt einen Gegentreffer. Beide Seiten verlieren eine Truppe.'],
    [[1, 1], [5, 5, 1], 1, 'Zwei Schädel kosten die Abwehr eine eigene Truppe. Der Schild schützt davor nicht.'],
    [
      [3, 4, 4, 0],
      [1, 2],
      2,
      'Krone, Bannerpaar und Schwerter treffen. Ein Schild blockt. Der Pfeil wird von der Krone abgefangen.',
    ],
  ];
  function train(i, answer) {
    const [a, d, n, why] = lessons[i];
    const answered = answer !== undefined;
    modal(
      'Würfeltraining',
      '<p>Übung ' + (i + 1) + ' von ' + lessons.length + ', ohne Taktik und Boni</p>' +
        '<div class="sample"><small>Angriff · Gold</small><div class="dice">' +
        a.map((v) => face(v)).join('') +
        '</div><small>Abwehr · Türkis</small><div class="dice">' +
        d.map((v) => face(v, true)).join('') +
        '</div></div>' +
        '<h3>Wie viele Truppen verliert die Abwehr?</h3>' +
        (answered
          ? '<p role="status"><b>' +
            (answer === n ? 'Richtig!' : 'Dein Tipp war ' + answer + '.') +
            ' Verluste der Abwehr: ' +
            n +
            '.</b> ' +
            why +
            '</p>'
          : '<div class="row">' +
            [0, 1, 2, 3].map((x) => btn('guess' + i + x, String(x), 'primary')).join('') +
            '</div>') +
        '<div class="row">' +
        btn('guide', 'Was zeigen die Würfel?') +
        (answered
          ? i + 1 < lessons.length
            ? btn('train' + (i + 1), 'Nächster Wurf ›', 'primary')
            : btn('close', 'Training abschließen', 'primary')
          : '') +
        '</div>',
    );
  }
  // Everything that counted in a fight, as dice (their places in the roll) and extras that add up to the four sums.
  function reckon({ e, af, df }) {
    const wood = ['Schrein', 'Wald'].includes(K.map[e.to].terrain),
      crown = e.to === 0 && e.def < 0,
      counter = e.attack === e.guard,
      d = e.detail,
      gone = e.kills === e.right;
    const which = (roll, faces) => {
      let flags = 0;
      const pairs = roll.filter((v) => v === 4).length >> 1;
      return roll.flatMap((v, i) => (faces.includes(v) || (v === 4 && faces.includes(3) && ++flags <= pairs * 2) ? [i] : []));
    };
    const extra = (...list) => list.filter(([on]) => on).map(([, name, n = 1]) => ({ name, n }));
    return {
      gone,
      // men every blow brings down
      force: d.force || [1, 1],
      slipA: Number(e.ad.filter((v) => v === 5).length >= 2),
      slipD: Number(e.dd.filter((v) => v === 5).length >= 2),
      hits: {
        n: d.hits,
        dice: which(e.ad, [0, 2, 3]),
        extra: extra([e.attack === 0, 'Sturm'], [d.firstStrike, 'Erster Angriff der Orks'], [d.siege, 'Große Schar', d.siege]),
      },
      blocks: {
        n: d.blocks,
        dice: which(e.dd, [1, 3]),
        extra: extra(
          [counter, K.guards[e.guard]],
          [d.fort && e.attack !== 2, 'Mauer'],
          [d.keep, 'Burgmauern', d.keep],
          [e.def >= 0 && K.map[e.to].terrain === 'Berg', 'Berg'],
          [e.to === 0, 'Mauern von Kronenfels'],
          [df === 1 && wood, 'Elfen im Wald'],
          [e.attack === 1, 'Flanke', -1],
        ),
      },
      back: {
        n: d.retaliation,
        dice: which(e.dd, [0, 2]),
        extra: extra([e.guard === 2, 'Ausfall'], [counter && e.guard === 1, 'Hinterhalt'], [crown, 'Wächter']),
      },
      cover: { n: d.cover, dice: which(e.ad, [1, 3]), extra: extra([e.attack, K.tactics[e.attack]]) },
    };
  }
  // free lands have a plain guard, shrines and the middle of the seven islands the Tempelritter, the throne the Himmelsgarde
  const watch = (i) => ({ 7: ['Tempelritter', 'p7'], 8: ['Himmelsgarde', 'p8'] })[K.wardens(i)] || ['Freie Wache', 'i-schild'];
  const nameOf = (i, to) => (i < 0 ? watch(to)[0] : i === myIndex() ? 'Du' : s.players[i].name);
  // A fight told in two steps. In each row only the dice that count are bright, and the number at the end is their sum.
  function report(idx) {
    const item = reports[idx];
    if (!item) return tome.open(5, room.conquest);
    const { e, af, df, turn } = item,
      r = reckon(item),
      A = nameOf(e.att, e.to),
      D = nameOf(e.def, e.to),
      you = (who) => who === 'Du';
    const row = (label, roll, def, part) =>
      '<div class="tally' + (def ? ' def' : '') + '"><b>' + label + '</b><div class="counted">' +
      roll.map((v, i) => '<span class="' + (part.dice.includes(i) ? 'yes' : 'no') + '" title="' + meaning[v][0] + '">' + face(v, def) + '</span>').join('') +
      part.extra.map((x) => '<em>' + x.name + ' ' + (x.n < 0 ? '−' : '+') + Math.abs(x.n) + '</em>').join('') +
      '</div><strong>' + num(part.n, 44) + '</strong></div>';
    const sum = (through, slip, who, lost, of, f) =>
      '<div class="so"><p>' + through + (slip ? ' Zwei Schädel kosten eine Truppe extra.' : '') + '</p><div>' + (f < 0 ? pic(watch(e.to)[1]) : pic('p' + f)) +
      '<span><b>' + esc(who) + (you(who) ? ' verlierst ' : ' verliert ') + (lost ? count(lost, 'Truppe', 'Truppen') : 'nichts') + '</b><small>' + (of - lost) + ' von ' + of + ' ' + (of - lost === 1 ? 'steht' : 'stehen') + ' noch</small></span></div></div>';
    const past = (a, b, [none, all, single, several], k) => (!a ? none : a > b ? (b ? a + ' gegen ' + b + ': ' : 'Nichts hält auf: ') + count(a - b, single, several) + '.' + (r.force[k] > 1 ? ' Das kostet je ' + r.force[k] + ' Truppen.' : '') : a + ' gegen ' + b + ': ' + all);
    modal(
      K.map[e.to].name,
      '<p class="verdict ' + (e.taken || r.gone ? 'won' : '') + '"><b>' + (e.taken ? 'Erobert' : r.gone ? 'Steht leer' : 'Abwehr hält') + '</b><span>Runde ' + turn + ', ' + K.tactics[e.attack] + ' gegen ' + K.guards[e.guard] + '</span></p>' +
        '<section class="act"><h3><i>1</i>' + esc(A) + (you(A) ? ' greifst an' : ' greift an') + '</h3>' +
        row('Treffer', e.ad, false, r.hits) + row('Blocks', e.dd, true, r.blocks) +
        sum(past(r.hits.n, r.blocks.n, ['Kein Treffer.', 'alles geblockt.', 'Treffer kommt durch', 'Treffer kommen durch'], 0), r.slipD, D, e.kills, e.right, df) + '</section>' +
        '<section class="act"><h3><i>2</i>' + esc(D) + (you(D) ? ' schlägst zugleich zu' : ' schlägt zugleich zu') + '</h3>' +
        row('Schläge', e.dd, true, r.back) + row('Schutz', e.ad, false, r.cover) +
        sum(past(r.back.n, r.cover.n, ['Kein Schlag.', 'alles abgewehrt.', 'Schlag kommt durch', 'Schläge kommen durch'], 1), r.slipA, A, e.lost, e.left, af) +
        '</section>' +
        (e.revive >= 0 ? '<p>Eine untote Truppe kehrt zur Burg zurück.</p>' : '') +
        '<div class="row">' + btn('close', 'Verstanden', 'primary') + btn('guide', 'Was zeigen die Würfel?') + '</div>',
      'account',
    );
  }
  /* ───── the interface around the map ───── */
  const land = { Dorf: 'i-dorf', Wald: 'i-wald', Berg: 'i-berg', Ebene: 'i-ebene', Mine: 'i-mine', Hafen: 'i-hafen', Ruine: 'i-ruine', Burg: 'i-festung', Schrein: 'i-schrein', Thron: 'i-thron' };
  const icon = (i) => (K.map[i].terrain === 'Dorf' && s?.tiles[i].fort ? 'i-stadt' : land[K.map[i].terrain]);
  const tactics = [
      ['i-sturm', 'Sturm', '+1 Treffer'],
      ['i-flanke', 'Flanke', 'umgeht 1 Block'],
      ['i-belagerung', 'Belagerung', 'bricht Mauern'],
    ],
    guards = [
      ['i-schildwall', 'Schildwall', 'kontert Sturm'],
      ['i-hinterhalt', 'Hinterhalt', 'kontert Flanke, dann ein Schlag mehr'],
      ['i-ausfall', 'Ausfall', 'kontert Belagerung, immer ein Schlag mehr'],
    ];
  const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  // one button of the tray: a picture, its name and a short line
  const piece = (a, image, label, sub = '', c = '', off = false) =>
    '<button class="piece ' + c + '" data-do="' + a + '"' + (off ? ' disabled' : '') + '>' + pic(image, 'thing') +
    '<span><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>';
  // The three orders of a turn, on a pedestal in the middle of the tray. The next move lifts the seals it will cost.
  const orders = (cost = 0) =>
    '<div class="orders" role="img" aria-label="' + (s.ap ? count(s.ap, 'Befehl', 'Befehle') + ' übrig' : 'Keine Befehle mehr') + '"><div>' +
    Array.from({ length: Math.max(3, s.ap) }, (_, k) =>
      '<i class="' + (k >= s.ap ? 'spent' : k >= s.ap - cost ? 'due' : '') + '">' + pic('i-leer', 'socket') + pic('i-befehl', 'wax') + '</i>',
    ).join('') +
    '</div></div>';
  const where = (i, text = benefit(i)) =>
    '<div class="site">' + pic(icon(i), 'thing') + '<div><h2>' + K.map[i].name + '</h2><p>' + text + '</p></div></div>';
  const share = (n, max) => (max > 1 ? ((n - 1) / (max - 1)) * 100 : 100) + '%';
  // Brings what is on the screen up to a new markup without rebuilding it, so whatever changes can glide instead of jumping.
  function morph(box, html) {
    const next = document.createElement('template');
    next.innerHTML = html;
    const children = (a, b) => {
      if (a.childNodes.length !== b.childNodes.length) return a.replaceChildren(...b.childNodes);
      const fresh = [...b.childNodes];
      [...a.childNodes].forEach((v, k) => same(v, fresh[k]));
    };
    const same = (a, b) => {
      if (a.nodeName !== b.nodeName) return a.replaceWith(b);
      if (a.nodeType !== 1) return a.nodeValue !== b.nodeValue && (a.nodeValue = b.nodeValue);
      for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
      for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value && !(name === 'class' && a.classList.contains('done'))) a.setAttribute(name, value);
      if (a.nodeName === 'INPUT' && a.value !== b.value) a.value = b.value;
      children(a, b);
    };
    children(box, next.content);
  }
  let deckKind = '';
  function setDeck(kind, html) {
    const box = $('deck');
    if (box.innerHTML === html || box.dataset.html === html) return;
    const before = [...box.querySelectorAll('.orders i')].map((v) => v.className);
    if (deckKind === kind) morph(box, html);
    else box.innerHTML = html;
    box.dataset.html = html;
    // a seal that was just used breaks out of its socket
    box.querySelectorAll('.orders i').forEach((v, k) => {
      if (v.className === 'spent' && before[k] !== undefined && !before[k].startsWith('spent')) v.classList.add('gone');
    });
    box.classList.toggle('fresh', deckKind !== kind);
    deckKind = kind;
  }
  function odds() {
    const t = s.tiles[to],
      foe = t.owner !== s.current && t.n > 0;
    if (!foe) return count(s.tiles[sel].n - n, 'bleibt', 'bleiben') + ' hier';
    const [a, d] = K.diceCount(s, to, n);
    return '<b>' + a + '</b>' + pic('i-w0') + '<i>gegen</i><b>' + d + '</b>' + pic('i-v1');
  }
  function deck() {
    const p = s.players[s.current],
      box = $('deck');
    box.style.setProperty('--cloth', 'var(--cloth' + p.f + ')');
    if (!mine()) {
      const away = room.seats[s.current]?.away;
      return setDeck(
        'wait' + s.current,
        '<div class="wait">' + pic('p' + p.f) + '<div><b>' + esc(p.name) + (away ? ' ist offline' : ' ist am Zug') + '</b><small>' +
          (seen ? seen.text : away ? 'Ein Bot spielt weiter.' : 'überlegt …') + '</small></div></div>',
      );
    }
    const end = piece('end', 'i-horn', 'Zug beenden', '', s.ap ? '' : 'main');
    if (to >= 0) {
      const t = s.tiles[to],
        own = t.owner === s.current,
        foe = !own && t.n > 0,
        max = Math.max(1, most(sel, to)),
        ship = max < s.tiles[sel].n - 1 && K.map[sel].terrain === 'Hafen' && !K.adjacent[sel].includes(to) ? '. Das Schiff fasst ' + K.berths[K.level(s, sel)] : '';
      const big = foe && to === 0 && t.owner < 0;
      setDeck(
        'to' + to,
        orders(own ? Number(s.moved) : K.marchCost(s, sel, to)) +
          '<div class="row">' +
          where(to, foe ? count(t.n, big ? 'Wächter' : 'Gegner', big ? 'Wächter' : 'Gegner') + (t.fort || K.keepWall(s, to) ? ' hinter Mauern' : ' in Stellung') + ship : benefit(to, true) + ship) +
          '<div class="muster"><div class="step"><button data-step="-1" aria-label="Eine weniger">−</button><output id="much">' + num(n, 46) +
          '</output><button data-step="1" aria-label="Eine mehr">+</button></div><input id="count" type="range" min="1" max="' + max + '" value="' + n +
          '" style="--v:' + share(n, max) + '" aria-label="Truppen"></div>' +
          (foe
            ? '<div class="tactics">' +
              tactics.map(([i, l, d], k) => piece('tactic' + k, i, l, d, k === plan ? 'on' : '')).join('') +
              '</div>'
            : '') +
          piece('cancel', 'i-zurueck', 'Zurück', '', 'back') +
          piece('march', foe ? 'i-angriff' : 'i-marsch', foe ? 'Angreifen' : own ? 'Verschieben' : 'Marschieren', '<span id="odds">' + odds() + '</span>', 'main', n < 1) +
          '</div>',
      );
      return;
    }
    if (sel >= 0 && moving)
      return setDeck(
        'move' + sel,
        orders(Number(s.moved)) +
          '<div class="row"><div class="site wide">' + pic('i-marsch', 'thing') + '<div><h2>Wohin verschieben?</h2><p>' +
          (s.moved ? 'Noch ein Umzug kostet 1 Befehl und geht nur ins Nachbarland.' : 'Einmal je Zug gratis, so weit deine Länder zusammenhängen.') +
          '</p></div></div>' + piece('cancel', 'i-zurueck', 'Zurück', '', 'back') + '</div>',
      );
    if (sel >= 0) {
      const v = s.tiles[sel],
        room_ = Math.min(K.maxMen - v.n, s.pool),
        cost = K.fortCost(s, sel),
        men = K.fortMen(s, sel),
        done_ = K.finished(s, sel),
        stage_ = K.stages[K.map[sel].terrain] ? K.level(s, sel) + 1 : 0;
      return setDeck(
        'own' + sel,
        orders() +
          '<div class="row">' +
          where(sel) +
          (room_ > 1 ? piece('single', 'i-rekrut', 'Rekrut', 'einen', 'one') : '') +
          piece('recruit', 'i-rekrut', 'Rekruten', room_ > 0 ? 'alle ' + room_ : s.pool ? 'Land ist voll' : 'verteilt', '', room_ < 1) +
          piece('move', 'i-marsch', 'Verschieben', v.n < 2 ? 'zu wenige' : !shift().length ? 'kein Ziel' : s.moved ? '1 Befehl' : 'gratis', '', !shift().length) +
          piece(
            'fort',
            stage_ ? icon(sel) : 'i-burg',
            stage_ ? (done_ ? 'Ausgebaut' : 'Stufe ' + stage_) : done_ ? 'Befestigt' : men ? 'Stadt bauen' : 'Befestigen',
            done_ ? (stage_ ? 'höchste Stufe' : 'steht schon') : s.built ? 'nächster Zug' : men ? (v.n > men ? men + ' Truppen' : 'ab ' + (men + 1) + ' Truppen') : cost ? '1 Befehl' : 'kostenlos',
            '',
            !K.canFort(s, sel),
          ) +
          end +
          '</div>',
      );
    }
    setDeck(
      'none',
      orders() +
        '<div class="row"><div class="site">' + pic('p' + p.f, 'thing hero') + '<div><h2>Du bist am Zug</h2><p>' +
        (s.pool ? count(s.pool, 'Rekrut wartet', 'Rekruten warten') + '. Wähle eines deiner Gebiete.' : 'Wähle eines deiner Gebiete.') +
        '</p></div></div>' + end + '</div>',
    );
  }
  // how many can go from one land to another: a ship only takes what the harbour can load
  const most = (from, to) => (s.tiles[to].owner === s.current ? K.moveMax(s, from, to) : K.marchMax(s, from, to));
  function setCount(v) {
    const c = $('count');
    n = Math.max(1, Math.min(+c.max, v));
    c.value = n;
    c.style.setProperty('--v', share(n, +c.max));
    $('much').innerHTML = num(n, 46);
    $('odds').innerHTML = odds();
  }
  $('deck').addEventListener('input', (e) => e.target.id === 'count' && setCount(+e.target.value));
  $('deck').addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (b) setCount(n + +b.dataset.step);
  });

  const men = (i) => K.owned(s, i).reduce((n, j) => n + s.tiles[j].n, 0);
  // Conquest: one band over the whole realm, every house as wide as its lands. Whoever falls vanishes from it.
  function realm(W, names) {
    if (W.dataset.key !== 'war' + names) {
      W.dataset.key = 'war' + names;
      W.innerHTML =
        '<div class="realm">' +
        s.players.map((v) => '<span style="--cloth:var(--cloth' + v.f + ')">' + pic('p' + v.f) + '<b></b></span>').join('') +
        '<span class="open"></span></div>';
    }
    const parts = W.querySelectorAll('.realm span');
    let left = K.map.length;
    s.players.forEach((v, i) => {
      const n = K.owned(s, i).length;
      left -= n;
      parts[i].style.flexGrow = n;
      parts[i].classList.toggle('fallen', !n);
      parts[i].classList.toggle('turn', i === s.current);
      parts[i].title = v.name + ': ' + count(n, 'Land', 'Länder');
      if (parts[i].lastChild.dataset.n !== String(n)) parts[i].lastChild.innerHTML = num((parts[i].lastChild.dataset.n = n), 22);
    });
    parts[s.players.length].style.flexGrow = left;
    parts[s.players.length].title = 'Frei: ' + count(left, 'Land', 'Länder');
  }
  // the houses on the left, the room top left and the way to the crown
  function table() {
    $('place').innerHTML =
      '<div><b>' + (offline ? 'Die Krone' : 'Raum ' + esc(room.code)) + '</b><small>Runde ' + s.round + '</small></div>' +
      '<button data-do="rules">' + pic('i-buch') + 'Regeln</button>';
    const H = $('houses'),
      names = s.players.map((v) => v.f + v.name).join();
    if (H.dataset.key !== names) {
      H.dataset.key = names;
      H.innerHTML = s.players
        .map(
          (v) =>
            '<div class="house" style="--cloth:var(--cloth' + v.f + ')"><i class="cloth"></i><i class="stitch"></i>' + pic('p' + v.f, 'who', F[v.f][0]) +
            '<div class="name"><b>' + esc(v.name) + '</b><small></small></div><div class="score"></div></div>',
        )
        .join('');
    }
    s.players.forEach((v, i) => {
      const el = H.children[i],
        away = !!room.seats[i]?.away,
        lands = K.owned(s, i).length;
      el.classList.toggle('turn', i === s.current);
      el.classList.toggle('away', away || !!v.out);
      el.querySelector('small').innerHTML = v.out ? 'Ausgeschieden' : away ? '<i class="offline">Offline</i> Bot' : count(lands, 'Land', 'Länder');
      el.title = (away ? 'Offline. Ein Bot spielt weiter. ' : '') + '+' + K.income(s, i) + (s.conquest ? ' Rekruten je Zug für seine Länder' : ' Splitter am Ende der Runde');
      // a conquest is decided by men, everything else by splinters
      const points = el.querySelector('.score'),
        worth = s.conquest ? men(i) : v.score;
      if (points.dataset.v !== String(worth)) {
        points.dataset.v = worth;
        points.innerHTML = num(worth, 30) + pic(s.conquest ? 'i-rekrut' : 'i-splitter');
      }
    });
    const W = $('way');
    if (s.conquest) return realm(W, names);
    if (W.dataset.key !== names) {
      W.dataset.key = names;
      W.innerHTML =
        '<div class="path" style="--n:' + (K.target + 1) + '">' +
        Array.from(
          { length: K.target + 1 },
          (_, k) => '<i class="s' + (k % 5 ? '' : ' fifth') + '" style="--k:' + k + '">' + (k && k % 5 === 0 && k < K.target ? num(k, 13) : '') + '</i>',
        ).join('') +
        s.players.map((v) => '<span class="walker" style="--cloth:var(--cloth' + v.f + ')">' + pic('p' + v.f) + '</span>').join('') +
        '</div><div class="goal">' + pic('i-krone') + num(K.target, 20) + '</div>';
    }
    W.querySelectorAll('.walker').forEach((el, i) => {
      const v = s.players[i];
      el.style.setProperty('--k', Math.min(K.target, v.score));
      // houses on the same score stand side by side
      el.style.setProperty('--lift', s.players.slice(0, i).filter((o) => o.score === v.score).length);
      el.classList.toggle('turn', i === s.current);
      el.title = v.name + ': ' + count(v.score, 'Splitter', 'Splitter');
    });
  }

  /* one menu for everything else */
  const gear = $('gear'),
    menu = $('menu');
  gear.innerHTML = pic('i-menue');
  const toggle = (a, label, on) =>
    '<button role="switch" aria-checked="' + !!on + '" data-do="' + a + '"><span>' + label + '</span><i class="switch"></i></button>';
  const loud = (k) => Math.round((room.volume?.[k] ?? 1) * 100);
  const slider = (k, label) =>
    '<div class="vol' + (silent(k) ? ' off' : '') + '"><button data-off="' + k + '" aria-pressed="' + !silent(k) + '" title="' + label + (silent(k) ? ' einschalten' : ' ausschalten') + '">' + label + '</button><input type="range" min="0" max="100" aria-label="' + label + '" data-vol="' + k + '" value="' + loud(k) + '" style="--v:' + loud(k) + '%"><output>' + (silent(k) ? 'Aus' : loud(k)) + '</output></div>';
  // two or three words side by side, with one marker that glides to the chosen one
  const choice = (list, on) =>
    '<div class="views" style="--n:' + list.length + ';--i:' + Math.max(0, list.findIndex(([a]) => a === on)) + '">' +
    list.map(([a, label]) => '<button data-do="' + a + '" aria-pressed="' + (a === on) + '">' + label + '</button>').join('') + '</div>';
  let night = localStorage.getItem('krone.night') === '1';
  function paintMenu() {
    morph(
      menu,
      '<h2>Einstellungen</h2><section><h3>Ton</h3>' + slider('music', 'Musik') + slider('sfx', 'Effekte') + '</section><section><h3>Ansicht</h3>' +
      (scene.flat ? '' : choice([['Tisch', 'Tisch'], ['Karte', 'Karte'], ['Halle', 'Meer']], view) + choice([['day', 'Tag'], ['night', 'Nacht']], night ? 'night' : 'day')) +
      toggle('army', 'Alle Truppenzahlen', $('labels').classList.contains('all')) +
      toggle('fast', 'Kurze Kämpfe', quick) +
      toggle('full', 'Vollbild', parent.document.fullscreenElement) +
      (scene.flat ? '' : toggle('eco', 'Sparmodus', scene.economy)) +
      '</section><section><h3>Nachschlagen</h3><div class="links"><button data-do="guide">' + pic('i-w3') + 'Würfel</button><button data-do="log">' + pic('i-marsch') + 'Chronik</button>' +
      (scene.flat ? '' : '<button data-do="sites">' + pic('i-stadt') + 'Orte</button>') +
      (reports.length ? '<button data-do="report0">' + pic('i-angriff') + 'Letzter Kampf</button>' : '') +
      '</div></section><button class="leave" data-do="leave"><span>' + (offline ? 'Zum Menü' : 'Partie verlassen') + '</span><span>Sicher?</span></button>',
    );
  }
  // The same button asks and leaves; both words share one spot. It calms down after four seconds.
  let sure = 0,
    copied = 0;
  const calm = () => {
    clearTimeout(sure);
    sure = 0;
    document.querySelectorAll('.leave.sure').forEach((b) => b.classList.remove('sure'));
  };
  function openMenu(open) {
    if (open === !menu.hidden) return;
    calm();
    gear.setAttribute('aria-expanded', open);
    if (open) {
      paintMenu();
      menu.hidden = false;
      menu.animate([{ opacity: 0, transform: 'scale(.95) translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 190, easing: 'cubic-bezier(.23,1,.32,1)' });
    } else
      menu.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.97)' }], { duration: 120, easing: 'ease-out' }).onfinish = () => (menu.hidden = true);
  }
  gear.onclick = () => openMenu(menu.hidden);
  menu.addEventListener('input', (e) => {
    const k = e.target.dataset.vol;
    if (!k) return;
    const v = +e.target.value;
    e.target.style.setProperty('--v', v + '%');
    e.target.nextElementSibling.textContent = v;
    e.target.parentElement.classList.remove('off');
    e.target.previousElementSibling.setAttribute('aria-pressed', true);
    room.muted = false;
    room.off = (room.off ?? []).filter((x) => x !== k);
    room.volume = { master: 1, music: 1, sfx: 1, ...room.volume, [k]: v / 100 };
    volumes();
    if (!offline) post('volume', { channel: k, value: v / 100 });
  });
  menu.addEventListener('click', (e) => {
    const k = e.target.closest('[data-off]')?.dataset.off;
    if (!k) return;
    const off = !silent(k);
    room.muted = false;
    room.off = (room.off ?? []).filter((x) => x !== k).concat(off ? [k] : []);
    volumes();
    paintMenu();
    if (!offline) post('off', { channel: k, off });
  });
  // browsers let music start only after the first press
  addEventListener('pointerup', () => s && audio.hall.paused && play('hall'));
  addEventListener(
    'pointerdown',
    (e) => {
      if (!e.target.closest('.leave')) calm();
      if (!menu.hidden && !menu.contains(e.target) && !gear.contains(e.target)) openMenu(false);
    },
    true,
  );
  /* The lobby can change the map. A page holds one map, so the screen around it says what to do: 'cover' puts up a picture of
     the other map, because building it takes a moment, 'away' means the other one lies on top by now. */
  const cover = document.createElement('img'),
    lobbyPicture = (wide, f) => 'lobby/' + (wide ? 'inseln' : 'insel') + f + '.webp';
  let stageNow = 'on',
    resting = 0;
  cover.id = 'cover';
  cover.alt = '';
  if (!offline) cover.className = 'up';
  document.body.insertBefore(cover, $('labels'));
  function stageTo(to, clock) {
    const f = faction(room.seats[myIndex()] || room.seats[0]);
    if (to === 'cover' || !built) {
      const src = lobbyPicture((to === 'cover') !== isles, f);
      if (cover.getAttribute('src') !== src) cover.src = src;
      cover.decode().then(() => (stageNow === 'cover' || !built) && cover.classList.add('up'), () => {});
    } else if (!room.game && to === 'on') new Image().src = lobbyPicture(!isles, f);
    if (to === stageNow) return;
    stageNow = to;
    clearTimeout(resting);
    if (to === 'on') {
      if (clock !== undefined) scene.clock = clock;
      if (!built) return;
      scene.sleep?.(false);
      cover.classList.remove('up');
    } else resting = setTimeout(() => scene.sleep?.(true), 320);
  }
  window.kroneClock = () => scene.clock;
  function lobbyScene() {
    scene.setView('Halle');
    scene.update(K.createGame(room.seats, { int: (a) => a }, K.lands), -1, [], -1, null);
    scene.display?.(faction(room.seats[myIndex()] || room.seats[0]));
    scene.night?.(false);
  }
  function sync(data) {
    if (data.stage) {
      room = data;
      stageTo(data.stage, data.clock);
    }
    if (!built && data.game) return void (held = data);
    if (lots) {
      // what happens meanwhile waits until the dice for the first turn have been read
      if (data.game?.seq) return void pending.push(data);
      if (data.game) {
        room = data;
        return volumes();
      }
      closeLots();
    }
    if (site >= 0 && data.game?.seq !== s.seq) {
      // whoever is looking at a place stays there while the others go on
      if (data.game?.seq && data.game.phase === 'play') return overlook(data);
      leaveSite(false);
    }
    if (film && data.game && data.game.seq < s.seq && data.game.seq !== 0) return;
    if (film && data.game) {
      const q = data.game,
        c = film;
      if (q.seq === s.seq) {
        room = data;
        volumes();
        return;
      }
      if (
        c.phase === 'sent' &&
        q.seq === c.order.seq + 1 &&
        q.battle?.from === c.order.from &&
        q.battle.to === c.order.to
      ) {
        const old = s;
        room = data;
        s = q;
        news = tidings(old);
        c.e = q.battle;
        sel = q.battle.taken ? c.e.to : c.e.from;
        to = -1;
        plan = 0;
        reveal(c);
        return;
      }
      if (q.seq > s.seq && (!c.order || ['roll', 'strike', 'depart'].includes(c.phase))) {
        if (!pending.length || pending.at(-1).game.seq !== q.seq) pending.push(data);
        else pending[pending.length - 1] = data;
        return;
      }
      stopFight();
    }
    if (!data.game) {
      stopFight();
      pending = [];
    }

    let old = s;
    room = data;
    s = data.game;
    volumes();
    if (!s) {
      lobbyScene();
      showLobby();
      return;
    }
    scene.night?.(night);
    let changed = !old || s.seq !== old.seq || old.phase !== s.phase;
    if (!changed) {
      if (!busy) render();
      return;
    }
    clearTimeout(timer);
    stopFight();
    if (!old || s.seq === 0) {
      reports.length = 0;
      $('book').close();
      audio.win.pause();
      clearTimeout(crowning);
      $('finale').hidden = true;
      scene.setView((view = 'Tisch'));
      play('hall');
    }
    const keep =
      old && s.current === old.current && s.round === old.round && sel >= 0 && s.tiles[sel]?.owner === s.current;
    sel = keep ? (s.battle?.taken ? s.battle.to : to >= 0 && s.tiles[to].owner === s.current ? to : sel) : -1;
    to = -1;
    moving = false;
    plan = 0;
    guard = s.players[myIndex()]?.guard ?? 0;
    if (sel < 0 && mine() && s.ap && s.pool > 0) {
      // the own castle, or the strongest land once that is lost
      const { home } = s.players[s.current];
      sel = s.tiles[home].owner === s.current ? home : K.owned(s, s.current).sort((a, b) => s.tiles[b].n - s.tiles[a].n)[0];
    }
    seen = witness(old);
    news = tidings(old);
    if (s.phase === 'play' && s.seq && (!old || s.current !== old.current || s.round !== old.round)) callOut(old);
    if (s.phase === 'play' && !s.seq) {
      render();
      castLots();
    } else if (s.battle && old && s.seq > old.seq) startFight(s.battle, null, old);
    else {
      if (old && s.current === old.current && s.phase === 'play') deed(old);
      render();
      bot();
    }
  }
  // two links of a chain, cut like everything else here
  const LINK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="tick" pathLength="1" d="m5 12.6 4.6 4.6L19.2 7.4"/><path class="links" d="M10 14.5 14.5 10M8.6 11.2 6 13.8a3.6 3.6 0 0 0 0 5l.2.2a3.6 3.6 0 0 0 5 0l2.6-2.6M15.4 12.8 18 10.2a3.6 3.6 0 0 0 0-5L17.8 5a3.6 3.6 0 0 0-5 0l-2.6 2.6"/></svg>';
  const SIGN = Object.entries({"isle":"<path d=\"M3 17c3-2 5-2 9 0s6 2 9 0M6 13l6-8 6 8z\"/>","isles":"<path d=\"M3 20c3-2 5-2 9 0s6 2 9 0M8 7l4-5 4 5zM2 15l4-5 4 5zM14 15l4-5 4 5z\"/>","crown":"<path d=\"M3 7l4.5 4L12 4l4.500 7L21 7l-2 12H5z\"/>","swords":"<path d=\"M4 4l13 13M20 4L7 17M14 19l5-5M10 19l-5-5M18 18l2 2M6 18l-2 2\"/>"}).reduce((o, [k, d]) => ({ ...o, [k]: '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>' }), {});
  const CROWN = '<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z"/></svg>';
  function showLobby() {
    $('hud').hidden = $('finale').hidden = true;
    openMenu(false);
    clearTimeout(crowning);
    const f = faction(room.seats[myIndex()] || room.seats[0]);
    $('lobby').hidden = false;
    const html =
      '<div class="entrance"><div class="top">' +
      (offline ? '' : '<div class="corners"><button class="home" data-do="home" aria-label="Zurück zur Spielauswahl">' + pic('i-zurueck') + 'Zurück</button>' + (room.host ? '<span class="crowned" title="Das Spiel läuft in diesem Tab: schließt du ihn, endet es für alle.">' + CROWN + 'Du bist Host</span>' : '') + '</div>') +
      '<h1>Die zersplitterte Krone</h1></div><div class="plate room"><div>' + (offline ? '<b>Die Krone</b>' : '<small>Raum</small><b class="code">' + esc(room.code) + '</b>') + '</div>' +
      (offline ? '' : '<button class="invite" data-do="invite">' + LINK + '<span><span>Link kopieren</span><span>Kopiert</span></span></button>') +
      '<button data-do="rules">' + pic('i-buch') + 'Regeln</button></div>' +
      '<div class="hall"><h2>Wähle dein Haus</h2><div class="folk">' +
      F.map(([name], j) => {
        const taken = room.seats.some((v) => !v.isBot && v.id !== room.myId && faction(v) === j);
        return (
          '<button data-do="f' + j + '" class="' + (j === f ? 'chosen' : '') + '" aria-pressed="' + (j === f) + '" style="--cloth:var(--cloth' + j + ')"' + (taken ? ' disabled' : '') + '><i>' +
          pic('p' + j) + '</i><b>' + name + '</b></button>'
        );
      }).join('') +
      '</div><div class="gift"><b>' + F[f][2] + '</b><p>' + F[f][3] + '</p></div>' +
      (offline
        ? ''
        : '<div class="maps"><h2>Karte</h2>' +
          [['Klassisch', 'Eine Insel', false, 'isle'], ['Sieben Inseln', 'Größer und länger', true, 'isles']]
            .map(
              ([name, text, on, sign]) =>
                '<button data-do="map' + Number(on) + '" class="' + (on === !!room.isles ? 'chosen' : '') + '" aria-pressed="' + (on === !!room.isles) + '"' + (room.host ? '' : ' disabled') + '>' + SIGN[sign] + '<b>' + name + '</b><small>' + text + '</small></button>',
            )
            .join('') +
          '</div>') +
      '<div class="maps aim"><h2>Ziel</h2>' +
      [['Krönung', K.target + ' Splitter sammeln', false, 'crown'], ['Eroberung', 'Alle Gegner besiegen', true, 'swords']]
        .map(
          ([name, text, on, sign]) =>
            '<button data-do="mode' + Number(on) + '" class="' + (on === !!room.conquest ? 'chosen' : '') + '" aria-pressed="' + (on === !!room.conquest) + '"' + (room.host ? '' : ' disabled') + '>' + SIGN[sign] + '<b>' + name + '</b><small>' + text + '</small></button>',
        )
        .join('') +
      '</div>' +
      '<h2>Am Tisch<small>' + room.seats.length + ' von 6</small></h2><div class="seats">' +
      room.seats
        .map(
          (v, i) =>
            '<div class="seat" style="--cloth:var(--cloth' + faction(v) + ')">' + pic('p' + faction(v)) + '<b>' + esc(v.name) + '</b>' +
            (room.host && v.id !== room.myId ? '<button data-do="kick' + i + '" aria-label="' + esc(v.name) + ' entfernen">×</button>' : '') +
            (v.isBot ? '' : '<i class="dot' + (v.connected === false ? ' off' : '') + '"></i>') + '</div>',
        )
        .join('') +
      (room.host && room.seats.length < 6 ? '<button class="seat free" data-do="add">+ Bot</button>' : '') +
      '</div></div><div class="begin">' +
      (room.host
        ? '<button class="big" data-do="start"' + (room.seats.length < 2 ? ' disabled' : '') + '>Partie starten</button>'
        : '<p class="hold">Der Gastgeber startet die Partie.</p>') +
      '</div></div>';
    if ($('lobby').dataset.html !== html) morph($('lobby'), ($('lobby').dataset.html = html));
  }
  function pick(i) {
    if (site >= 0) return;
    if (!s || !spare() || s.phase !== 'play') return;
    if (view === 'Halle') {
      scene.setView((view = 'Tisch'));
      render();
      return;
    }
    if (!mine()) {
      inspect(i);
      return;
    }
    if (goals().includes(i)) {
      to = i;
      n = most(sel, i);
    } else if (s.tiles[i].owner === s.current) {
      sel = sel === i ? -1 : i;
      to = -1;
      moving = false;
    } else {
      inspect(i);
      return;
    }
    houseSound('pick', s.current);
    render();
  }

  let site = -1,
    showing = [], // what of that place: its town to come, or a bridge
    away = null; // the match as it was when the look began
  const viewer = document.createElement('div');
  viewer.id = 'siteView';
  viewer.hidden = true;
  document.body.append(viewer);
  /** what a land pays: splinters at the end of the round, or men in a conquest */
  const pays = (n) => (s.conquest ? '+' + count(n, 'Rekrut', 'Rekruten') + ' je Zug' : '+' + n + ' Splitter je Runde');
  function benefit(i, after = false) {
    const recruits = K.barracks(s, i),
      wall = K.keepWall(s, i),
      grown = [wall && '+' + count(wall, 'Block', 'Blocks'), recruits && '+' + count(recruits, 'Rekrut', 'Rekruten') + ' je Zug'].filter(Boolean).join(', '),
      home = s.players.some((p, k) => p.home === i && k === s.tiles[i].owner);
    return {
      Dorf: s.tiles[i].fort && !after ? s.conquest ? 'Stadt: +2 Rekruten je Zug' : 'Stadt: +1 Splitter je Runde und +1 Rekrut' : '+1 Rekrut je Zug. Für ' + K.cityMen + ' Truppen wird es zur Stadt',
      Ebene: '+1 Rekrut je Zug',
      Mine: '+' + count(recruits, 'Rekrut', 'Rekruten') + ' je Zug, und jede Mine zählt',
      Hafen: 'Schiffe bringen ' + (K.finished(s, i) ? 'eine ganze Armee' : 'bis zu ' + K.berths[K.level(s, i)] + ' Truppen') + ' in jeden anderen Hafen',
      Ruine: s.tiles[i].loot ? 'Hier liegt ein Schatz für den ersten Eroberer' : 'Der Schatz ist schon gehoben',
      Wald: 'Mauern kosten hier nichts',
      Berg: '+1 Block für die Abwehr',
      Schrein: pays(1),
      Thron:
        pays(K.throneIncome) + (K.protectedThrone(s) ? '. Geschützt bis Ende Runde ' + s.throneUntil : ''),
      Burg:
        (!home ? pays(1) : s.round < K.homesOpen ? 'Heimatburg, erst ab Runde ' + K.homesOpen + ' angreifbar' : 'Heimatburg, jetzt angreifbar') +
        (grown ? '. ' + grown : ''),
    }[K.map[i].terrain];
  }
  // what the next stage adds
  const gain = (i) =>
    ({ Mine: '+1 Rekrut je Zug', Hafen: 'mehr Platz auf den Schiffen', Burg: K.level(s, i) % 2 ? '+1 Rekrut je Zug' : '+1 Block für die Abwehr' })[K.map[i].terrain];
  // The others play on while somebody looks at a place: it is repainted, and a line above says what happened.
  const ticker = document.createElement('div');
  ticker.id = 'ticker';
  ticker.setAttribute('role', 'status');
  document.body.append(ticker);
  function overlook(data) {
    const old = s;
    room = data;
    s = data.game;
    volumes();
    const e = s.battle,
      me = myIndex(),
      p = s.players[s.current];
    seen = witness(old);
    let text = seen ? '<b>' + esc(p.name) + '</b>' + (/^\d/.test(seen.text) ? ': ' : ' ') + seen.text : s.current !== old.current ? (s.current === me ? '<b>Du bist am Zug</b>' : '<b>' + esc(p.name) + '</b> ist am Zug') : '';
    if (e) {
      reports.unshift({ e, af: s.players[e.att].f, df: s.players[e.def]?.f ?? -1, turn: s.round });
      reports.splice(10);
      text = '<b>' + esc(s.players[e.att].name) + '</b> ' + (e.taken ? 'erobert ' : 'scheitert an ') + '<b>' + K.map[e.to].name + '</b>' + (e.def === me ? ', dein Land' : '');
    }
    scene.update(s, -1, [], -1, me);
    visit(site, ...showing);
    if (!text) return;
    ticker.innerHTML = pic('p' + (e ? s.players[e.att].f : p.f)) + '<span>' + text + '</span>';
    ticker.className = e?.def === me || s.current === me ? 'own' : '';
    ticker.getAnimations().forEach((a) => a.cancel());
    ticker.animate(
      [
        { opacity: 0, transform: 'translateY(-10px)', easing: 'cubic-bezier(.23,1,.32,1)' },
        { opacity: 1, transform: 'none', offset: 0.07 },
        { opacity: 1, transform: 'none', offset: 0.93, easing: 'ease' },
        { opacity: 0, transform: 'none' },
      ],
      { duration: 4200, fill: 'both' },
    );
  }
  function leaveSite(resume = true) {
    const before = away;
    away = null;
    site = -1;
    ticker.getAnimations().forEach((a) => a.cancel());
    scene.setSite(-1);
    viewer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease' }).onfinish = () => (viewer.hidden = site < 0);
    document.body.classList.remove('exploring');
    if (!resume) return;
    // back on the map as if everything since then had been one move
    if (before && before.seq !== s.seq) {
      const now = { ...room, game: { ...s, battle: null } };
      s = before;
      return sync(now);
    }
    render();
    bot();
  }
  function visit(i, preview = false, span = -1) {
    const pair = scene.connections?.[span];
    if (pair) i = pair[0];
    if (!spare() || scene.flat || !s || s.phase !== 'play') return;
    clearTimeout(timer);
    if (busy) {
      const last = pending.at(-1);
      pending = [];
      stopFight();
      if (last) {
        if (last.game?.phase !== 'play') return sync(last);
        room = last;
        s = last.game;
        scene.update(s, -1, [], -1, myIndex());
      }
    }
    if (site < 0) away = s;
    site = i;
    if (s.tiles[i].fort) preview = false;
    showing = [preview, span];
    $('book').close();
    if (view === 'Halle') scene.setView((view = 'Tisch'));
    document.body.classList.add('exploring');
    viewer.hidden = false;
    viewer.getAnimations().forEach((a) => a.cancel());
    const t = s.tiles[i],
      a = K.map[i],
      owner = s.players[t.owner];
    scene.setSite(i, preview, span);
    const kind = pair ? 'Brücke' : a.terrain,
      kinds = [...Object.keys(land), 'Brücke'],
      entry = (what, id, name, on) => {
        const f = s.players[s.tiles[id]?.owner]?.f;
        return (
          '<li><button data-do="' + what + '"' + (on ? ' class="on" aria-current="true"' : '') + '>' + (id < 0 ? '' : '<i style="--cloth:' + (f === undefined ? 'linear-gradient(#a9b4bf, #7f8b98)' : 'var(--cloth' + f + ')') + '"></i>') + '<span>' + name + '</span>' +
          (s.tiles[id] ? num(s.tiles[id].n, 24) : '') + '</button></li>'
        );
      },
      names = pair
        ? scene.connections.map(([a, b], k) => entry('bridge' + k, -1, K.map[a].name + ' – ' + K.map[b].name, k === span))
        : K.map.filter((m) => m.terrain === kind).map((m) => entry('visit' + m.i, m.i, m.name, m.i === i));
    const list = viewer.querySelector('ul')?.scrollTop;
    const called = mine() && away.current !== s.current;
    const html =
      '<nav class="atlas"><h2>Orte der ' + (isles ? 'Inseln' : 'Insel') + '</h2><div class="kinds">' +
      kinds.map((k) => piece(k === 'Brücke' ? 'bridge0' : 'kind' + k, land[k] || 'i-bruecke', k, '', k === kind ? 'on' : '')).join('') +
      '</div><ul>' + names.join('') + '</ul></nav>' +
      '<button class="home' + (called ? ' called' : '') + '" data-do="backMap">' + pic('i-zurueck') + (called ? 'Du bist am Zug' : 'Zurück zur Karte') + '</button>' +
      '<div class="legend"><button class="turn" data-do="leftSite" aria-label="Nach links drehen">' + pic('i-drehen') + '</button>' +
      pic(pair ? 'i-bruecke' : preview ? 'i-stadt' : icon(i), 'sight') +
      '<div><h3>' + (pair ? K.map[pair[0]].name + ' – ' + K.map[pair[1]].name : a.name) + '</h3><p>' +
      (pair ? (pair.sea ? 'Der einzige Weg zu Fuß von dieser Insel in die Mitte' : 'Hier führt der Weg über den Fluss') : preview ? 'So sähe hier eine Stadt aus: ' + pays(1) : benefit(i)) + '</p>' +
      (pair ? '' : '<p class="held">' + (owner ? pic('p' + owner.f) + esc(owner.name) : pic(watch(i)[1]) + watch(i)[0]) + ', ' + count(t.n, 'Truppe', 'Truppen') + (t.fort ? ', befestigt' : t.level ? ', Stufe ' + t.level : '') + '</p>') +
      '</div>' +
      (!pair && a.terrain === 'Dorf' && !t.fort ? btn(preview ? 'village' : 'town', preview ? 'Wieder als Dorf' : 'Als Stadt zeigen', 'primary') : '') +
      '<button class="turn right" data-do="rightSite" aria-label="Nach rechts drehen">' + pic('i-drehen') + '</button></div>';
    if (viewer.dataset.html === html) return;
    morph(viewer, (viewer.dataset.html = html));
    if (list) viewer.querySelector('ul').scrollTop = list;
  }
  // Your own country next door that could strike a place, the strongest one first.
  function striker(i) {
    if (!mine() || !s.ap) return -1;
    return K.owned(s, s.current)
      .filter((j) => s.tiles[j].n > 1 && K.reachable(s, j).includes(i))
      .sort((a, b) => K.marchCost(s, a, i) - K.marchCost(s, b, i) || s.tiles[b].n - s.tiles[a].n)[0] ?? -1;
  }
  function inspect(i) {
    const t = s.tiles[i],
      a = K.map[i],
      owner = s.players[t.owner],
      from = t.owner === s.current ? -1 : striker(i),
      throne = i === 0 && !owner,
      temple = !owner && K.wardens(i) > 6;
    const facts = [
      [icon(i), benefit(i)],
      ...(K.stages[a.terrain] && owner && !K.finished(s, i) ? [['i-burg', 'Stufe ' + (K.level(s, i) + 1) + ' kostet ' + K.fortMen(s, i) + ' Truppen: ' + gain(i)]] : []),
      ...(t.fort ? [['i-burg', 'Mauern: +1 Block für die Abwehr']] : []),
      ...(i === 0 ? [['i-schildwall', throne ? 'Wächter: 5 Würfel, 1 Block und 1 Gegenschlag mehr' : 'Hohe Mauern: +1 Block für die Abwehr']] : []),
      ...(temple && !throne ? [['i-schildwall', 'Tempelritter würfeln immer mit ' + K.shrineDice + ' Würfeln']] : []),
      ...(temple && K.garrison(i) ? [['i-rekrut', 'Jede Runde kommt ein Ritter nach, bis hier ' + K.garrison(i) + ' stehen']] : []),
      ...(throne ? [['i-rekrut', 'Jede Runde kommen 2 Wächter nach'], ['i-belagerung', 'Je 4 Angreifer +1 Treffer, höchstens 3']] : []),
    ];
    const reason =
      from >= 0 || !mine() || t.owner === s.current || K.sealedHome(s, i) || (i === 0 && K.protectedThrone(s))
        ? ''
        : s.ap
          ? 'Du brauchst ein Gebiet daneben mit mindestens 2 Truppen.'
          : 'Du hast in diesem Zug keine Befehle mehr.';
    modal(
      '',
      '<div class="view" style="--cloth:' + (owner ? 'var(--cloth' + owner.f + ')' : 'var(--enamel)') + '"><i class="sun"></i>' + pic(icon(i), 'scene', a.terrain) +
        '<div class="title"><small>' + (a.terrain === 'Dorf' && t.fort ? 'Stadt' : a.terrain) + (t.level ? ', Stufe ' + t.level : '') + '</small><h2>' + a.name + '</h2></div>' +
        '<div class="owner">' + (owner ? pic('p' + owner.f, '', F[owner.f][0]) : temple ? pic(watch(i)[1]) : '') + '<b>' + (owner ? esc(owner.name) : temple ? watch(i)[0] : 'Freies Land') + '</b></div>' +
        '<div class="shield" role="img" aria-label="' + count(t.n, 'Truppe', 'Truppen') + '">' + num(t.n, 50) + '</div></div>' +
        '<ul class="facts">' + facts.map(([img, text]) => '<li>' + pic(img) + '<span>' + text + '</span></li>').join('') + '</ul>' +
        (reason ? '<p class="why">' + reason + '</p>' : '') +
        '<div class="row">' + (scene.flat ? '' : btn('visit' + i, 'Ort ansehen')) +
        (from >= 0 ? btn('strike' + i, (t.n ? 'Angreifen' : 'Hinziehen') + ' von ' + K.map[from].name, 'primary') : '') + '</div>',
      'place',
    );
  }
  let crowning = 0,
    watched = false; // whoever joins after the last round goes straight to the podium
  // The last thing another house did, in words and as a mark on the map.
  let seen = null;
  function witness(old) {
    if (!old || s.phase !== 'play' || s.current !== old.current || mine()) return null;
    const at = (test) => s.tiles.findIndex((v, i) => test(v, old.tiles[i])),
      grown = at((v, o) => v.n > o.n),
      left = at((v, o) => v.n < o.n && v.owner === o.owner),
      built = at((v, o) => (v.fort && !o.fort) || (v.level || 0) > (o.level || 0)),
      name = (i) => '<b>' + K.map[i].name + '</b>';
    if (built >= 0) return { i: built, text: s.tiles[built].level ? 'baut ' + name(built) + ' auf Stufe ' + s.tiles[built].level + ' aus' : 'befestigt ' + name(built) };
    if (grown < 0) return null;
    const n = s.tiles[grown].n - (s.tiles[grown].owner === old.tiles[grown].owner ? old.tiles[grown].n : 0);
    if (left < 0) return { i: grown, text: count(n, 'Rekrut', 'Rekruten') + ' für ' + name(grown) };
    return { i: grown, from: left, text: s.tiles[grown].owner === old.tiles[grown].owner ? count(n, 'Truppe zieht', 'Truppen ziehen') + ' nach ' + name(grown) : 'besetzt ' + name(grown) };
  }
  // What everybody at the table should hear about: a treasure, or a house that has lost everything.
  let news = [];
  function tidings(old) {
    if (!old || s.phase !== 'play') return [];
    const list = [];
    if (s.find) {
      const p = s.players[s.find.who];
      list.push([p.f, 'i-ruine', 'Schatz in ' + K.map[s.find.i].name, s.find.what === 'splitter' ? '+' + count(s.find.n, 'Splitter', 'Splitter') : '+' + count(s.find.n, 'Truppe', 'Truppen')]);
    }
    s.players.forEach((p, i) => p.out && !old.players[i]?.out && list.push([p.f, 'p' + p.f, 'Kein Land mehr', p.name + ' scheidet aus']));
    return list;
  }
  function tell() {
    if (!news.length) return;
    const [f, image, small, big] = news.shift();
    proclaim(f, pic(image) + '<div><small>' + esc(small) + '</small><b>' + esc(big) + '</b></div>', false).onfinish = tell;
  }
  // A new turn is called out under the way to the crown, long enough to be read.
  const herald = document.createElement('div');
  herald.id = 'herald';
  $('hud').append(herald);
  function callOut(old) {
    const p = s.players[s.current],
      fresh = !old || s.round !== old.round;
    proclaim(p.f, pic('p' + p.f) + '<div>' + (fresh ? '<small>Runde ' + s.round + '</small>' : '') + '<b>' + (mine() ? 'Du bist am Zug' : esc(p.name) + ' ist am Zug') + '</b></div>', mine());
  }
  function proclaim(f, html, own) {
    herald.style.setProperty('--cloth', 'var(--cloth' + f + ')');
    herald.className = own ? 'own' : '';
    herald.innerHTML = html;
    herald.getAnimations().forEach((a) => a.cancel());
    return herald.animate(
      [
        { opacity: 0, transform: 'translateY(-14px) scale(.96)', easing: 'cubic-bezier(.23,1,.32,1)' },
        { opacity: 1, transform: 'none', offset: 0.17 },
        { opacity: 1, transform: 'none', offset: 0.82, easing: 'cubic-bezier(.77,0,.175,1)' },
        { opacity: 0, transform: 'translateY(-8px)' },
      ],
      { duration: quick ? 1300 : 2300, fill: 'both' },
    );
  }
  const showLand = () =>
    seen && s.current !== myIndex() ? scene.update(s, seen.from ?? -1, [seen.i], seen.i, myIndex()) : scene.update(s, sel, goals(), to, myIndex());
  function render() {
    const end = s.phase === 'gameOver';
    $('lobby').hidden = true;
    $('hud').hidden = end;
    showLand();
    if (end) return finale();
    watched = true;
    table();
    deck();
    if (!busy) tell();
    if (!menu.hidden && !menu.querySelector('input:active, input:focus, .sure')) paintMenu();
  }

  /* ───── who begins: everybody throws one die, the highest goes first, equals throw again ───── */
  let lots = null;
  const pips = [[4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]].map(
    (at) => '<span class="die"><svg viewBox="0 0 30 30">' + at.map((i) => '<circle cx="' + (5 + (i % 3) * 10) + '" cy="' + (5 + Math.floor(i / 3) * 10) + '" r="3.6" fill="currentColor"/>').join('') + '</svg></span>',
  );
  function castLots() {
    const c = (lots = document.createElement('div')),
      // the host gives this SHOW.lots and SHOW.lot of time before a bot moves
      at = (ms, fn) => setTimeout(() => lots === c && fn(), ms * (quick ? 0.55 : 1)),
      names = (list) => list.map((i) => (i === myIndex() ? 'Du' : esc(s.players[i].name))).sort((a, b) => (b === 'Du') - (a === 'Du')).join(', ').replace(/, ([^,]*)$/, ' und $1');
    busy = true;
    // the turn display would give the answer away
    $('hud').inert = true;
    document.body.classList.add('casting');
    c.id = 'lots';
    c.className = quick ? 'quick' : '';
    c.innerHTML =
      '<header><h2>Wer beginnt?</h2><div class="stack" aria-live="polite"></div></header><ol>' +
      s.players.map((p, i) => '<li style="--cloth:var(--cloth' + p.f + ');--late:' + i * 55 + 'ms">' + pic('i-krone', 'won') + '<div class="flag">' + pic('p' + p.f) + '<b>' + (i === myIndex() ? 'Du' : esc(p.name)) + '</b></div><span class="slot"><i></i></span></li>').join('') +
      '</ol>';
    document.body.append(c);
    const line = c.querySelector('.stack'),
      cards = [...c.querySelectorAll('li')];
    swap(line, 'Alle würfeln. Der höchste Wurf beginnt.');
    const round = (r) => {
      const roll = s.start[r],
        inIt = roll.flatMap((v, i) => (v ? [i] : [])),
        best = Math.max(...roll),
        top = inIt.filter((i) => roll[i] === best);
      inIt.forEach((i, k) => {
        const slot = cards[i].querySelector('.slot');
        slot.querySelector('.fly')?.remove();
        const fly = document.createElement('span'),
          skin = room.dice?.[s.players[i].id];
        fly.className = 'fly';
        fly.style.cssText = '--delay:' + k * 130 + 'ms;--from:' + (k % 2 ? 60 : -60) + 'px;--spin:' + (k % 2 ? 1 : -1);
        fly.innerHTML = '<span class="cube">' + Array.from({ length: 6 }, (_, j) => pips[(roll[i] - 1 + j) % 6].replace('class="die"', 'class="die dskin" data-v="' + (((roll[i] - 1 + j) % 6) + 1) + '"' + (skin ? ' data-skin="' + skin + '"' : ''))).join('') + '</span>';
        slot.append(fly);
        parent.solidDie?.(fly.firstChild, skin, roll[i]);
        at(k * 130, () => dieSound(inIt.length));
        at(k * 130 + 1000, () => parent.dieBurst?.(slot, skin));
      });
      at((inIt.length - 1) * 130 + 1500, () => {
        cards.forEach((v, i) => v.classList.toggle('out', !top.includes(i)));
        if (top.length > 1 && s.start[r + 1]) {
          swap(line, 'Gleichstand! ' + names(top) + ' würfeln noch einmal.');
          return at(1300, () => round(r + 1));
        }
        cards[s.first].classList.add('first');
        swap(line, '<strong>' + (s.first === myIndex() ? 'Du beginnst!' : esc(s.players[s.first].name) + ' beginnt!') + '</strong>');
        at(1900, () => {
          closeLots();
          callOut(null);
          render();
          while (!busy && pending.length) sync(pending.shift());
          bot();
        });
      });
    };
    at(700, () => (s.start?.length ? round(0) : closeLots()));
  }
  function closeLots() {
    const c = lots;
    lots = null;
    busy = false;
    $('hud').inert = false;
    document.body.classList.remove('casting');
    c.animate([{ opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' }).onfinish = () => c.remove();
  }

  /* ───── the coronation ───── */
  function finale() {
    const box = $('finale');
    openMenu(false);
    const order = s.players.map((v, i) => ({ ...v, i, r: K.rank(s, i) })).sort((a, b) => b.r - a.r),
      winners = order.filter((v) => v.r === order[0].r);
    if (box.hidden) {
      $('book').close();
      audio.hall.pause();
      const show = !!scene.gather && !quick && watched;
      box.hidden = false;
      box.className = show ? 'gather' : 'podium';
      if (show) {
        play('march');
        crowning = setTimeout(toPodium, scene.gather * 1000);
      } else {
        scene.crowned?.();
        play('win');
      }
    }
    const html =
      '<div class="omen"><small>' + (s.conquest ? 'Alle anderen Häuser sind gefallen' : 'Die Splitter finden zusammen') + '</small><button data-do="crown">Überspringen</button></div>' +
      '<div class="crownee" style="--cloth:var(--cloth' + order[0].f + ')"><small>' + (winners.length > 1 ? 'Sie teilen sich die Krone' : 'Die Krone gehört') + '</small><h1>' +
      winners.map((v) => esc(v.name)).join(' und ') + '</h1></div>' +
      '<div class="board"><h2>Ergebnis</h2><ol>' +
      order
        .map(
          (v, k) =>
            '<li style="--cloth:var(--cloth' + v.f + ');--k:' + k + '"><em>' + num(1 + order.findIndex((o) => o.r === v.r), 30) + '</em>' + pic('p' + v.f, '', F[v.f][0]) +
            '<span><b>' + esc(v.name) + '</b><small>' + (v.out ? 'Ausgeschieden' : count(K.owned(s, v.i).length, 'Land', 'Länder')) + '</small></span><strong>' + (s.conquest ? (v.out ? '' : num(men(v.i), 32) + pic('i-rekrut')) : num(v.score, 32) + pic('i-splitter')) + '</strong></li>',
        )
        .join('') +
      '</ol>' + (room.earned ? '<p class="coins">+' + room.earned + ' Münzen</p>' : '') + '<div class="row"><button class="big quiet" data-do="quit">' + (offline ? 'Zum Menü' : 'Partie verlassen') + '</button>' +
      (room.host ? '<button class="big" data-do="start">Revanche</button>' : '') + '</div></div>';
    if (box.dataset.html !== html) box.innerHTML = box.dataset.html = html;
  }
  function toPodium() {
    clearTimeout(crowning);
    if ($('finale').className === 'podium') return;
    scene.crowned?.();
    $('finale').className = 'podium';
    play('win');
  }
  // Drive camera, dice, blows and sound from one frame clock. A human order
  // stays local until release. Only the authoritative response supplies faces.
  let film = null,
    pending = [],
    frame = 0;
  const stage = $('battle');
  function stopFight() {
    cancelAnimationFrame(frame);
    film = null;
    scene.finish();
    busy = false;
    stage.hidden = true;
    stage.replaceChildren();
    document.body.classList.remove('cinema', 'watching', 'landing');
    stage.className = '';
  }
  function done() {
    stopFight();
    render();
    while (!busy && pending.length) sync(pending.shift());
    bot();
  }
  // One tray for the whole fight. Every part has its fixed place and only its contents change, one fading into the next.
  const ring = {};
  function swap(box, html) {
    if (box.dataset.html === html) return;
    box.dataset.html = html;
    const ease = 'cubic-bezier(.23,1,.32,1)';
    for (const old of box.children) {
      old.inert = true;
      old.animate([{ opacity: 0, transform: 'translateY(-7px)' }], { duration: 240, easing: ease, fill: 'forwards' }).onfinish = () => old.remove();
    }
    const el = document.createElement('div');
    el.innerHTML = html;
    box.append(el);
    el.animate([{ opacity: 0, transform: 'translateY(9px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 110, easing: ease, fill: 'backwards' });
  }
  function lay(c) {
    const { e, af, df } = c,
      sizes = e.ad ? [e.ad.length, e.dd.length] : K.diceCount(s, e.to, e.left),
      total = sizes[0] + sizes[1];
    const side = (k) => {
      const f = k ? df : af,
        plan = k ? null : tactics[e.attack];
      return (
        '<div class="host ' + (k ? 'def' : 'atk') + '" style="--cloth:' + (f < 0 ? 'var(--enamel)' : 'var(--cloth' + f + ')') + '"><i class="cloth"></i>' + (f < 0 ? pic(watch(e.to)[1], watch(e.to)[1] === 'i-schild' ? 'who emblem' : 'who') : pic('p' + f, 'who')) +
        '<div class="id"><b>' + esc(nameOf(k ? e.def : e.att, e.to)) + '</b><div class="stack plan"></div></div>' +
        '<div class="men"><div class="stack">' + '</div><em></em></div></div>'
      );
    };
    const slots = (k) => '<div class="dice' + (k ? ' def' : '') + '">' + Array.from({ length: sizes[k] }, () => '<span class="slot"><i></i><small></small></span>').join('') + '</div>';
    stage.innerHTML =
      '<div class="location">' + pic(icon(e.to)) + '<h2>' + K.map[e.to].name + '</h2></div>' +
      '<div class="fight" style="--ds:' + Math.min(58, Math.floor(590 / total) - 10) + 'px">' + side(0) +
      '<div class="ring"><div class="throws">' + slots(0) + '<i></i>' + slots(1) + '</div><div class="stack line" aria-live="polite"></div><div class="stack foot"></div></div>' + side(1) + '</div>';
    Object.assign(ring, {
      dice: [...stage.querySelectorAll('.dice')],
      line: stage.querySelector('.line'),
      foot: stage.querySelector('.foot'),
      men: [...stage.querySelectorAll('.men')],
      plan: [...stage.querySelectorAll('.plan')],
    });
    [e.left, e.right].forEach((n, k) => swap(ring.men[k].firstChild, num(n, 50)));
    const mark = (k, p) => swap(ring.plan[k], '<small>' + pic(p[0]) + p[1] + '</small>');
    mark(0, tactics[e.attack]);
    if (e.guard === undefined) swap(ring.plan[1], '<small>Abwehr geheim</small>');
    else mark(1, guards[e.guard]);
    ring.mark = mark;
  }
  // brighten the dice that count right now
  const light = (k, places) => {
    ring.dice[k].classList.toggle('sift', !!places);
    [...ring.dice[k].children].forEach((v, i) => {
      const n = places ? places.indexOf(i) : -1;
      v.style.setProperty('--after', Math.max(0, n) * LATER + 'ms');
      v.classList.toggle('lit', n >= 0);
    });
  };
  function fall(k, of, n) {
    const box = ring.men[k];
    swap(box.firstChild, num(of - n, 50));
    box.lastChild.textContent = '−' + n;
    box.classList.add('hurt');
    box.closest('.host').classList.toggle('gone', of === n);
  }
  function sequence(c, ms, step, next) {
    let elapsed = 0,
      previous;
    function tick(now) {
      if (film !== c) return;
      if (!document.hidden && !$('book').open) elapsed += Math.min(160, now - (previous ?? now));
      previous = now;
      const k = Math.min(1, elapsed / ms);
      step(k);
      if (k === 1) next();
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  function formation(order) {
    const t = s.tiles[order.to];
    startFight(
      { from: order.from, to: order.to, att: s.current, def: t.owner, left: order.n, right: t.n, attack: order.plan },
      order,
    );
  }
  // a list of beats, one after the other: how long, what happens at its start, and what runs through it
  function beats(c, list, next) {
    const go = (i) => {
      if (film !== c) return;
      if (i === list.length) return next();
      const [ms, begin, step] = list[i];
      begin?.();
      sequence(c, ms * (quick ? 0.55 : 1), step || (() => {}), () => go(i + 1));
    };
    go(0);
  }
  function startFight(e, order, old) {
    busy = true;
    const af = s.players[e.att].f,
      df = s.players[e.def]?.f ?? -1;
    const c = (film = {
      e,
      order,
      af,
      df,
      fast: quick || (!order && e.def !== myIndex()),
      phase: 'approach',
    });
    c.own = e.att === myIndex() || e.def === myIndex();
    // your own fights fill the stage, the others are fought on the map while it stays in view
    document.body.classList.add(c.fast ? 'watching' : 'cinema');
    stage.hidden = false;
    stage.className = 'entering' + (c.fast ? ' small' : '') + (quick ? ' quick' : '');
    lay(c);
    void stage.offsetWidth;
    stage.classList.remove('entering');
    const you = e.att === myIndex();
    swap(ring.line, (you ? 'Du greifst ' : esc(s.players[e.att].name) + ' greift ') + '<b>' + K.map[e.to].name + '</b> an');
    if (!c.fast) scene.duel(e);
    else if (old) scene.update(old, e.from, [e.to], e.to, myIndex());
    houseSound('charge', e.att);
    sequence(
      c,
      (c.fast ? 1000 : 2100) * (quick ? 0.5 : 1),
      (k) => {
        scene.pose?.(k * 0.34, e);
        // every stroke of the dragon's wings is heard
        if (af === 5 && !c.fast) {
          const stroke = Math.floor((3.25 * (k * 0.34 - 0.01)) / 0.27);
          if (stroke > (c.stroke ?? -1) && stroke < 3) strikeSoft('wing', 60, [0.7, 0.9, 1][(c.stroke = stroke)]);
        }
      },
      () => {
        if (!order) return reveal(c);
        if (c.fast) return release(c);
        c.phase = 'ready';
        const [a, d] = ring.dice.map((v) => v.children.length);
        swap(ring.line, count(a, 'Würfel', 'Würfel') + ' gegen ' + d);
        swap(ring.foot, '<div class="row">' + btn('retreat', 'Zurück') + btn('roll', 'Würfeln', 'primary') + '</div>');
      },
    );
  }
  function release(c) {
    c.phase = 'sent';
    swap(ring.line, 'Die Würfel fallen');
    swap(ring.foot, '');
    if (!offline)
      setTimeout(() => {
        if (film === c && c.phase === 'sent') {
          done();
          modal(
            'Noch keine Antwort',
            '<p>Der Spielstand wurde noch nicht bestätigt. Prüfe die Verbindung zum Tisch.</p>',
          );
        }
      }, 12000);
    send('action', c.order);
  }
  // Every die has its own moment, and its own sound starts with it (sounds.mjs knows when throwDie touches the wood).
  function toss(c) {
    const { e } = c,
      total = e.ad.length + e.dd.length;
    [e.ad, e.dd].forEach((roll, k) =>
      roll.forEach((v, i) => {
        const slot = ring.dice[k].children[i],
          late = [0, 95, 40, 150, 70, 120][i % 6] + (k ? 55 : 0),
          fly = document.createElement('span');
        fly.className = 'fly';
        fly.style.cssText = '--delay:' + late + 'ms;--from:' + (k ? 1 : -1) * (70 + ((i * 37) % 50)) + 'px;--spin:' + (i % 2 ? 1 : -1);
        fly.innerHTML = '<span class="cube">' + Array.from({ length: 6 }, (_, j) => face((v + j) % 6, !!k)).join('') + '</span>';
        slot.append(fly);
        slot.title = meaning[v][0];
        slot.querySelector('small').textContent = meaning[v][0];
        setTimeout(() => film === c && dieSound(total), late * (quick ? 0.55 : 1));
      }),
    );
  }
  /* A dragon takes its time: a long breath, the head snaps forward, more than a second of fire, then it straightens up.
     Gives the moment in the choreography of scene.js for the seconds that have passed, and how long the fire has burned. */
  function breath(sec) {
    const way = [[0, 0.34], [1.4, 0.468], [1.6, 0.4905], [2.75, 0.519], [3.3, 0.56]];
    return [along(sec, way), sec - 1.5];
  }
  // A blow with the war hammer: a long way up, down in a flash, and the picture stands still for a moment as it lands.
  const HAMMER = [[0, 0.34], [1.2, 0.452], [1.33, 0.489], [1.45, 0.4915], [2.35, 0.56]];
  function along(sec, way) {
    const i = Math.max(1, way.findIndex(([at]) => at >= sec)),
      [t0, k0] = way[i - 1],
      [t1, k1] = way[i];
    return k0 + ((k1 - k0) * Math.min(1, (sec - t0) / (t1 - t0)));
  }
  function reveal(c) {
    c.phase = 'roll';
    const { e, af, df } = c,
      sum = reckon(c),
      strikesBack = sum.back.n > 0,
      backThrough = Math.max(0, sum.back.n - sum.cover.n),
      // the defender only raises his weapon if something gets past the shields
      ripostes = backThrough > 0,
      chip = (n, label, kind) => '<span class="' + kind + '">' + num(n, 30) + label + '</span>',
      hits = chip(sum.hits.n, 'Treffer', 'atk'),
      blocks = '<i>−</i>' + chip(Math.min(sum.hits.n, sum.blocks.n), 'geblockt', 'def'),
      each = (k) => (sum.force[k] > 1 ? ', je ' + sum.force[k] + ' Truppen' : ''),
      total = '<i>=</i>' + chip(Math.max(0, sum.hits.n - sum.blocks.n), 'durch' + each(0), 'all'),
      calc = (...parts) => '<div class="calc">' + parts.join('') + '</div>',
      why = (part) => (part.extra.length ? '<small>mit ' + part.extra.map((x) => x.name + ' ' + (x.n < 0 ? '−' : '+') + Math.abs(x.n)).join(', ') + '</small>' : '');
    swap(ring.line, 'Die Würfel fallen');
    swap(ring.foot, '');
    toss(c);
    const share = c.own ? 1 : 0.55,
      wipedD = e.kills === e.right,
      wipedA = e.lost === e.left,
      // whoever strikes in this fight, and the slowest weapon among them sets the pace
      fighters = [af, ...(ripostes ? [df] : [])],
      pace = fighters.includes(5) ? 3300 : fighters.includes(2) ? 2350 : 1900;
    const once = new Set(),
      at = (on, key, act) => on && !once.has(key) && (once.add(key), act());
    // the second in which both blows land
    const struck = pace === 3300 ? 1.59 : pace === 2350 ? 1.33 : 1.287;
    // The last cry as a figure begins to topple, the fall when it reaches the ground. after: seconds since the blow.
    // If both fall, the second cry waits until the first has faded.
    const falls = (after) => {
        for (const [dies, f, killer, late] of [[wipedD, df, af, 0], [wipedA, af, df, wipedD ? 0.4 : 0]]) {
          if (!dies) continue;
          const [wait, length] = scene.toll?.(killer) || [0, 0.6],
            cry = wait + 0.08 + late,
            ground = wait + length - 0.03 + late * 0.3;
          at(after >= cry, 'cry' + late, () => lastCry(kind(f, e.to), share));
          // the mist of the undead lets nobody fall, it swallows him; an elf leaves leaves, a dragon embers, everybody else dust
          if (killer === 4) at(after >= cry + 0.1, 'fade' + late, () => play('fade2', share));
          else {
            at(after >= ground, 'drop' + late, () => drop(kind(f, e.to), share));
            at(after >= ground + 0.2, 'fade' + late, () => play({ 5: 'fade1', 1: 'fade3' }[killer] || 'fade0', share));
          }
        }
      },
      // fights in the background have no picture to follow
      later = (f, wait) => (setTimeout(() => film === c && lastCry(kind(f, e.to), share), 90 + wait), setTimeout(() => film === c && drop(kind(f, e.to), share), 560 + wait));
    // both blows land at the same moment, and both sides count their fallen
    const blow = () =>
      at(true, 'blow', () => {
        contact(af, !e.kills);
        light(0);
        light(1);
        if (e.kills) fall(1, e.right, e.kills);
        if (c.fast && wipedD) later(df, 0);
        swap(
          ring.line,
          (e.kills && e.lost
            ? e.kills + ' Verteidiger und ' + e.lost + ' Angreifer fallen'
            : e.kills
              ? count(e.kills, 'Verteidiger fällt', 'Verteidiger fallen')
              : e.lost
                ? count(e.lost, 'Angreifer fällt', 'Angreifer fallen')
                : 'Alles geblockt') + (sum.slipA || sum.slipD ? '<small>' + (sum.slipA && sum.slipD ? 'je einer' : 'einer davon') + ' durch zwei Schädel</small>' : ''),
        );
      });
    const answer = () =>
      at(ripostes || e.lost, 'answer', () => {
        // a breath later for the ear, or the two blows would melt into one
        if (ripostes) setTimeout(() => film === c && contact(df, !e.lost), 70);
        if (e.lost) fall(0, e.left, e.lost);
        if (c.fast && wipedA) later(af, wipedD ? 420 : 0);
      });
    const settled = () => {
      reports.unshift({ e, af, df, turn: s.round });
      reports.splice(10);
      c.phase = 'strike';
      ring.dice.forEach((v) => v.classList.add('named'));
      ring.mark(1, guards[e.guard]);
      // both plans lie open: first how they attack, then how the others stand against it
      play('tactic' + e.attack, share);
      setTimeout(() => film === c && play('guard' + e.guard, share), 380 * (quick ? 0.55 : 1));
      swap(ring.line, K.tactics[e.attack] + ' gegen ' + K.guards[e.guard]);
    };
    const tally = () => play('tally0', share);
    const showHits = () => {
        light(0, sum.hits.dice);
        setDice('count', sum.hits.dice, sum.hits.dice.length < e.ad.length, share);
        swap(ring.line, count(sum.hits.n, 'Treffer', 'Treffer') + why(sum.hits));
        swap(ring.foot, calc(hits));
      },
      showBlocks = () => {
        light(1, sum.blocks.dice);
        setDice('block', sum.blocks.dice, sum.blocks.dice.length < e.dd.length, share);
        swap(ring.line, (sum.blocks.n ? count(sum.blocks.n, 'Block', 'Blocks') : 'Kein Block') + why(sum.blocks));
        swap(ring.foot, calc(hits, blocks, total));
      };
    const showBack = () => {
        light(1, sum.back.dice);
        light(0, sum.cover.dice);
        setDice('count', sum.back.dice, false, share);
        setTimeout(() => film === c && setDice('block', sum.cover.dice, false, share), 420);
        swap(ring.line, (ripostes ? 'Zugleich schlägt die Abwehr zu' : 'Die Abwehr kommt nicht zum Gegenschlag') + why(sum.back));
        swap(ring.foot, calc(chip(sum.back.n, sum.back.n === 1 ? 'Schlag' : 'Schläge', 'def'), '<i>−</i>' + chip(Math.min(sum.back.n, sum.cover.n), 'abgewehrt', 'atk'), '<i>=</i>' + chip(backThrough, 'durch' + each(1), 'all')));
      },
      // what gets through on either side
      balance = () => {
        light(0);
        light(1);
        tally();
        swap(ring.foot, strikesBack ? calc(chip(Math.max(0, sum.hits.n - sum.blocks.n), 'Treffer durch' + each(0), 'atk'), chip(backThrough, (backThrough === 1 ? 'Schlag durch' : 'Schläge durch') + each(1), 'def')) : calc(hits, blocks, total));
      };
    const list = c.fast
      ? [
          [2000, null],
          [900, settled],
          [1000, showHits],
          [1000, showBlocks],
          ...(strikesBack ? [[1000, showBack]] : []),
          [900, () => (balance(), setTimeout(() => film === c && fighters.forEach((f) => raise(f, share)), 200))],
          [230, () => (sweep(af), ripostes && sweep(df, e.to))],
          [900, () => (blow(), answer())],
        ]
      : [
          [2100, null, () => scene.pose?.(0.34, e)],
          [1300, settled],
          [1500, showHits],
          [1500, showBlocks],
          ...(strikesBack ? [[1500, showBack]] : []),
          [
            pace,
            balance,
            (u) => {
              const sec = (u * pace) / 1000,
                [k, burning] = pace === 3300 ? breath(sec) : [pace === 2350 ? along(sec, HAMMER) : 0.34 + u * 0.22];
              scene.pose?.(k, e, burning, sec - struck);
              falls(sec - struck);
              fighters.forEach((f, i) => {
                at(k >= (f === 5 ? 0.345 : 0.362) + i * 0.012, 'lift' + i, () => raise(f, share));
                at(f === 5 ? burning >= -0.06 : k >= (f === 2 ? 0.425 : 0.455), 'sweep' + i, () => sweep(f, i ? e.to : undefined));
              });
              if (af === 5 ? burning >= 0.3 : k >= 0.489) blow();
              if (ripostes && df === 5 ? burning >= 0.3 : k >= 0.489) answer();
            },
          ],
          // whoever falls gets time to vanish before the camera looks at the outcome
          [
            wipedA || wipedD ? 1500 : 1000,
            null,
            (u) => {
              const after = pace / 1000 - struck + u * (wipedA || wipedD ? 1.5 : 1);
              // the last flames burn out by themselves
              scene.pose?.(0.56 + u * 0.3, e, pace === 3300 ? 1.8 + u : undefined, after);
              falls(after);
            },
          ],
          [wipedA || wipedD ? 200 : 700, null],
        ];
    beats(c, list, () => result(c));
  }
  // The outcome stands until you go on. Only fights you just watch move on by themselves.
  function result(c) {
    const { e } = c,
      own = c.own,
      won = !!e.taken,
      empty = !won && e.kills === e.right,
      good = !own || (e.def === myIndex()) !== (won || empty);
    c.phase = 'result';
    if (won) houseSound('cry', e.att);
    light(0);
    light(1);
    // The map learns the outcome while the picture stands still, so nothing heavy is left for the way out.
    if (s.phase === 'play') showLand();
    swap(ring.line, '<strong class="' + (good ? '' : 'lost') + '">' + (won ? K.map[e.to].name + ' ist erobert' : empty ? 'Das Land steht leer' : 'Die Abwehr hält') + '</strong>');
    // only who attacked decides when it goes on; whoever was attacked reads the outcome and is taken back by himself
    if (e.att === myIndex()) {
      swap(ring.foot, '<div class="row">' + btn('report0', 'Kampf nachrechnen') + btn('skip', 'Weiter', 'primary') + '</div>');
      return ring.foot.lastChild.querySelector('[data-do=skip]').focus({ preventScroll: true });
    }
    swap(ring.foot, '');
    beats(c, [[own ? 2600 : 1700]], () => depart(c));
  }
  // back to the table: the camera flies out while the banners fade
  function depart(c) {
    if (film !== c || c.phase === 'depart') return;
    cancelAnimationFrame(frame);
    c.phase = 'depart';
    stage.classList.add('leaving');
    if (c.fast) return sequence(c, 340, () => {}, done);
    // the land changes hands during the flight, and the board fades in before it ends
    if (s.phase === 'play') {
      table();
      deck();
    }
    sequence(
      c,
      1500,
      (u) => {
        scene.pose?.(0.86 + 0.14 * u, c.e);
        if (u > 0.5 && s.phase === 'play') document.body.classList.add('landing');
      },
      done,
    );
  }
  $('book').addEventListener('close', bot);
  function modal(title, html, kind = '') {
    clearTimeout(timer);
    $('book').className = kind;
    $('book').innerHTML = '<button data-do="close" class="close" aria-label="Schließen">×</button>' + (title ? '<h2>' + title + '</h2>' : '') + html;
    $('book').scrollTop = 0;
    if (!$('book').open) $('book').showModal();
  }
  $('book').addEventListener('pointerdown', (e) => {
    // a press beside the card closes it
    const r = $('book').getBoundingClientRect();
    if (e.target === $('book') && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) $('book').close();
  });
  document.addEventListener('keydown', (e) => {
    if (site >= 0) {
      if (e.key === 'Escape') leaveSite();
      return;
    }
    if ($('book').open || e.repeat) return;
    if (e.key === 'Escape' && !menu.hidden) return e.preventDefault(), sure ? calm() : openMenu(false);
    if (e.code === 'Space' && film?.phase === 'result') {
      e.preventDefault();
      return depart(film);
    }
    if (e.key === 'Escape') {
      if (film?.phase === 'ready' || (mine() && (to !== -1 || moving))) e.preventDefault();
      if (film?.phase === 'ready') stage.querySelector('[data-do=retreat]')?.click();
      else if (mine() && (to !== -1 || moving)) {
        if (to === -1) moving = false;
        to = -1;
        render();
      }
    }
    if (e.code === 'Space' && film?.phase === 'ready' && document.activeElement?.dataset.do !== 'retreat') {
      e.preventDefault();
      release(film);
    }
  });
  document.onclick = async (e) => {
    const b = e.target.closest('button[data-do]');
    if (!b) return;
    const v = b.dataset.do;
    if (menu.contains(b) && ['guide', 'log', 'sites', 'report0'].includes(v)) openMenu(false);
    if (v === 'sites') return visit(K.map.find((m) => m.terrain === 'Dorf').i);
    if (v.startsWith('visit')) return visit(+v.slice(5));
    if (site >= 0) {
      if (v.startsWith('bridge')) return visit(site, false, +v.slice(6));
      if (v === 'backMap') return leaveSite();
      if (v === 'town' || v === 'village') return visit(site, v === 'town');
      if (v.startsWith('kind'))
        return visit(K.map.find((m) => m.terrain === v.slice(4)).i);
      if (v === 'leftSite' || v === 'rightSite') scene.rotateSite(v === 'leftSite' ? -0.62 : 0.62);
      return;
    }
    if (v === 'close') return $('book').close();
    if (v.startsWith('train')) return train(+v[5]);
    if (v.startsWith('guess')) return train(+v[5], +v[6]);
    if (v === 'guide') {
      $('book').close();
      return tome.open(5, room.conquest);
    }
    if (v.startsWith('report')) return report(+v.slice(6));
    if (v === 'rules') return tome.open(0, room.conquest);
    if (v === 'crown') return toPodium();
    if (v.startsWith('strike')) {
      const i = +v.slice(6),
        from = striker(i);
      $('book').close();
      if (from < 0) return;
      sel = from;
      to = i;
      moving = false;
      n = most(sel, to);
      houseSound('pick', s.current);
      return render();
    }
    if (/^tactic\d$/.test(v)) {
      if (plan !== +v[6]) play('tactic' + v[6]);
      plan = +v[6];
      return deck();
    }
    if (v === 'full') {
      const d = parent.document;
      (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen()).then(paintMenu, () => {});
      return;
    }
    if (v === 'fast') {
      quick = !quick;
      post('pace', quick);
      paintMenu();
      return;
    }
    if (v === 'invite') {
      const url = new URL(parent.location.href);
      url.searchParams.set('room', room.code);
      try {
        await navigator.clipboard.writeText(url.href);
        b.classList.add('done');
        clearTimeout(copied);
        copied = setTimeout(() => b.classList.remove('done'), 2000);
      } catch {
        modal('Einladung', '<p class="copy">' + esc(url.href) + '</p>');
      }
      return;
    }
    if (v === 'log')
      return modal(
        'Chronik',
        (reports.length
          ? '<h3>Die letzten Kämpfe</h3><div class="entries">' +
            reports
              .map(({ e, af, df, turn }, j) =>
                btn(
                  'report' + j,
                  crest(af) + (df < 0 ? '' : crest(df)) + '<b>' + K.map[e.to].name + '</b><small>Runde ' + turn + ', Verluste ' + e.lost + ' zu ' + e.kills + '</small>',
                  'entry',
                ),
              )
              .join('') +
            '</div>'
          : '') +
          '<h3>Was geschah</h3><div class="tale">' + s.log.map((l) => '<p>' + esc(l).replace(/ · /g, ', ') + '</p>').join('') + '</div>',
        'log',
      );
    if (/^map[01]$/.test(v)) return send('lands', v === 'map1');
    if (/^mode[01]$/.test(v)) return send('mode', v === 'mode1');
    if (['leave', 'quit', 'home'].includes(v)) {
      if (v === 'leave' && !b.classList.contains('sure')) {
        calm();
        b.classList.add('sure');
        sure = setTimeout(calm, 4000);
        b.onblur = calm;
        return;
      }
      calm();
      pending = [];
      $('book').close();
      stopFight();
      audio.win.pause();
      send('leave');
      return;
    }
    if (v === 'start' || v === 'add') {
      audio.win.pause();
      send(v);
      return;
    }
    if (/^f\d$/.test(v)) return send('faction', +v.slice(1));
    if (v.startsWith('kick')) return send('remove', room.seats[+v.slice(4)].id);
    if (['Halle', 'Karte', 'Tisch'].includes(v)) {
      scene.setView((view = v));
      paintMenu();
      render();
      return;
    }
    if (v === 'day' || v === 'night') {
      night = v === 'night';
      localStorage.setItem('krone.night', night ? '1' : '0');
      scene.night?.(night);
      return paintMenu();
    }
    if (v === 'army') {
      $('labels').classList.toggle('all');
      paintMenu();
      render();
      return;
    }
    if (v === 'eco') {
      scene.toggleQuality();
      paintMenu();
      render();
      return;
    }
    if (v === 'in' || v === 'out') return scene.scale(v === 'in' ? 0.84 : 1.2);
    if (v === 'roll' && film?.phase === 'ready') return release(film);
    if (v === 'retreat' && film?.phase === 'ready') {
      const c = film;
      c.phase = 'retreat';
      stage.classList.add('leaving');
      return sequence(c, 810, (u) => scene.pose?.(0.34 * (1 - u), c.e), done);
    }
    if (v === 'skip' && film?.phase === 'result') return depart(film);
    if (!mine() || busy) return;
    if (v === 'single' || v === 'recruit')
      return send('action', { seq: s.seq, type: 'recruit', from: sel, ...(v === 'single' ? { n: 1 } : {}) });
    if (v === 'move') {
      moving = true;
      return render();
    }
    if (v === 'cancel') {
      if (to < 0) moving = false;
      to = -1;
      render();
      return;
    }
    if (v === 'end') {
      const open = [s.ap && count(s.ap, 'Befehl', 'Befehle'), s.pool && count(s.pool, 'Rekrut', 'Rekruten')].filter(Boolean).join(' und ');
      return modal(
        'Geheime Abwehr',
        '<p>Was erwartet deine Angreifer bis zu deinem nächsten Zug? Nur du siehst die Wahl.</p><div class="cards">' +
          guards.map(([i, l, d], k) => piece('g' + k, i, l, d, k === guard ? 'last' : '')).join('') +
          '</div>' + (open ? '<p class="warn">Noch offen: ' + open + '. Beim Beenden verfällt das.</p>' : ''),
        'guards',
      );
    }
    if (/^g\d$/.test(v)) {
      play('guard' + v[1]);
      $('book').close();
      send('action', { seq: s.seq, type: 'end', plan: +v.slice(1) });
      return;
    }
    if (v === 'march' && to >= 0 && s.tiles[to].owner !== s.current && s.tiles[to].n > 0)
      return formation({ seq: s.seq, type: 'march', from: sel, to, n, plan });
    if (v === 'march' && to >= 0 && s.tiles[to].owner === s.current) return send('action', { seq: s.seq, type: 'move', from: sel, to, n });
    if (['fort', 'march'].includes(v)) send('action', { seq: s.seq, type: v, from: sel, to, n, plan });
  };
  async function build() {
    const folk = document.createElement('canvas').getContext('webgl2') && (await window.realmFigures(T).catch(() => null));
    await breathe(true);
    for (const a of Object.values(audio)) a.preload = 'auto';
    await breathe(true);
    const made = folk ? await window.realmScene(T, K, pick, inspect, folk, breathe) : mapOnly();
    if (scene.clock !== undefined) made.clock = scene.clock;
    scene = made;
    if (!held) lobbyScene();
    if (!offline) await scene.warm?.();
    built = true;
    if (held) sync(held);
    held = null;
    // a tab in the background draws no pictures
    if (stageNow === 'on') scene.sleep?.(false);
    if (offline) return;
    const done = () => {
        clearTimeout(late);
        if (stageNow === 'on') cover.classList.remove('up');
        post('built');
        new Image().src = lobbyPicture(!isles, faction(room.seats[myIndex()] || room.seats[0]));
        post('ready');
      },
      late = setTimeout(done, 1500);
    let left = 3;
    requestAnimationFrame(function next() {
      if (--left) requestAnimationFrame(next);
      else done();
    });
  }
  if (offline) build().then(() => sync(room));
  else {
    let shown = false;
    addEventListener('message', (e) => {
      if (e.source !== parent || e.origin !== location.origin || e.data?.kr !== 'sync') return;
      sync(e.data);
      if (shown) return;
      shown = true;
      // a match that already runs is shown when its table stands
      if (!e.data.game) cover.decode().catch(nothing).then(() => post('ready'));
      build();
    });
    post('drawn');
    if (quick) post('pace', true);
  }
};
