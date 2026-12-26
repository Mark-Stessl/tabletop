window.boot = async function (T, K, offline = false) {
  const $ = (s) => document.getElementById(s),
    F = K.factions;
  const esc = (v) =>
    String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const btn = (a, t, c = '', off = false) =>
    '<button data-do="' + a + '" class="' + c + '" ' + (off ? 'disabled' : '') + '>' + t + '</button>';
  const { num, pic, dress } = window.realmLook;
  dress(['#2b62ad', '#1f8059', '#b8731c', '#b5461f', '#6a45a8', '#a82a4c']);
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
  const TAKES = { swipe: 3, parry: 3, iron: 3, dice: 3, buckler: 2, chop: 2, bow: 1, arrow: 1, fire: 1 };
  for (const [n, takes] of Object.entries(TAKES))
    for (let i = 0; i < takes; i++) audio[n + i] = new Audio('sound/' + n + i + '.mp3');
  for (const a of Object.values(audio)) a.preload = 'auto';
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
  function volumes() {
    for (let [k, a] of Object.entries(audio)) {
      let v = room.volume || { master: 1, music: 1, sfx: 1 };
      a.volume =
        (k === 'hall' ? 0.26 : k === 'win' ? 0.55 : 0.68) * v.master * (k === 'hall' || k === 'win' ? v.music : v.sfx);
      a.muted = muted || !!room.muted;
    }
    if (!audio.hall.volume) audio.hall.pause();
    else if (s && audio.hall.paused) play('hall');
  }
  function play(name) {
    let a = audio[name];
    if (name !== 'hall') a.currentTime = 0;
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
  // a heavy weapon moves more air, and moves it slower
  const heavy = (f) => f === 2 || f === 3;
  function sweep(f) {
    strikeSound(f === 1 ? 'bow' : f === 5 ? 'fire' : 'swipe', heavy(f) ? 0.78 : 1);
  }
  function contact(f, blocked) {
    if (f === 5) return;
    if (f === 1) return strikeSound(blocked ? 'buckler' : 'arrow', blocked ? 1.35 : 1);
    strikeSound(blocked ? (heavy(f) ? 'buckler' : 'parry') : heavy(f) ? 'chop' : 'iron', f === 2 ? 0.92 : 1);
  }
  // Some embedded previews block WebGL. Keep every move playable on the same axial map.
  function mapOnly() {
    const board = document.createElement('div');
    board.id = 'paper';
    document.body.prepend(board);
    const cells = K.map.map(({ i, x, z }) => {
      const cell = document.createElement('button');
      cell.style.left = 50 + x * 12.2 + '%';
      cell.style.top = 50 + z * 10.6 + '%';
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
  const folk = document.createElement('canvas').getContext('webgl2') && (await window.realmFigures(T).catch(() => null)),
    scene = folk ? window.realmScene(T, K, pick, inspect, folk) : mapOnly(),
    tome = window.realmTome(K, () => train(0));

  const post = (kr, data) => parent.postMessage({ kr, data }, location.origin);
  const myIndex = () => room.seats.findIndex((x) => x.id === room.myId);
  const faction = (x) => K.colors.indexOf(x.color);
  const mine = () => s && s.phase === 'play' && s.current === myIndex() && !busy;
  const goals = () => (sel >= 0 && mine() && s.ap && s.tiles[sel].n > 1 ? K.reachable(s, sel) : []);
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
    if (kr === 'start') {
      local = K.createGame(seats, rng);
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
      quick ? 195 : 625,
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
  function diceRow(roll, def, details = false) {
    return roll
      .map((v, i) => {
        const count = roll.filter((k) => k === v).length;
        const nth = roll.slice(0, i + 1).filter((k) => k === v).length;
        let effect = meaning[v][def ? 2 : 1];
        if (v === 4) effect = nth % 2 === 0 ? effect.slice(8) : nth < count ? 'Teil eines Paars' : 'Ohne Paar · 0';
        if (v === 5)
          effect =
            nth === 2
              ? '1 eigener Verlust'
              : nth === 1 && count > 1
                ? 'Erster Schädel'
                : nth === 1
                  ? 'Allein · 0'
                  : 'Keine weitere Strafe';
        const hint = meaning[v][0] + ' · ' + effect;
        return details
          ? '<div class="reason">' + pic('i-' + (def ? 'v' : 'w') + v) + '<span><b>' + meaning[v][0] + '</b> ' + effect + '</span></div>'
          : '<span class="rolled" title="' + hint + '">' + face(v, def) + '<small>' + meaning[v][0] + '</small></span>';
      })
      .join('');
  }
  function sumLine(h, b, penalty, limit) {
    const dmg = Math.max(0, h - b) + penalty;
    return (
      h +
      ' Treffer − ' +
      Math.min(h, b) +
      ' geblockt' +
      (penalty ? ' + 1 Schädelverlust' : '') +
      ' = ' +
      dmg +
      '<br>Verluste: ' +
      Math.min(dmg, limit) +
      ' von ' +
      limit
    );
  }
  function report(idx) {
    const item = reports[idx];
    if (!item) return tome.open(5);
    const { e, af, df, name, turn } = item,
      d = e.detail;
    const wood = ['Schrein', 'Wald'].includes(K.map[e.to].terrain);
    const skull = (r) => Number(r.filter((x) => x === 5).length >= 2);
    let left = [],
      right = [];
    if (d?.siege) left.push('Große Schar gegen die Wächter: +' + d.siege + ' Treffer');
    if (d?.firstStrike) left.push('Orks, erster Angriff: +1 Treffer');
    if (af === 0 && e.left >= 3) left.push('Menschen: +1 Würfel');
    if (af === 1 && wood) left.push('Elfen: +2 Würfel');
    if (e.def >= 0 && K.map[e.to].terrain === 'Berg') right.push('Berg: +1 Block');
    if (e.to === 0) right.push('Mauern von Kronenfels: +1 Block');
    if (e.to === 0 && e.def < 0) right.push('Wächter: 5 Würfel, +1 Gegentreffer');
    if (df === 1 && wood) right.push('Elfen: +1 Block');
    left.push(
      ['Sturm: +1 Treffer', 'Flanke: +1 Block, umgeht 1 Block', 'Belagerung: +1 Block, entfernt die Mauer'][
        e.attack
      ],
    );
    if (e.attack === e.guard) right.push('Passender Konter: +1 Block');
    if (e.guard === 2 || (e.guard === 1 && e.attack === 1)) right.push(K.guards[e.guard] + ': +1 Gegentreffer');
    if (d?.fort) right.push(e.attack === 2 ? 'Befestigung zerstört' : 'Befestigung: +1 Block');
    if (!right.length) right.push('Keine zusätzlichen Boni');
    modal(
      K.map[e.to].name,
      '<p>Runde ' +
        turn +
        ' · ' +
        (e.taken
          ? K.map[e.to].name + ' erobert · ' + benefit(e.to, true)
          : e.kills === e.right
            ? 'Verwaist'
            : 'Die Abwehr hält') +
        '</p>' +
        '<div class="ledger">' +
        [false, true]
          .map(
            (def) =>
              '<section class="' + (def ? 'def' : '') + '"><h3>' +
              name[+def] +
              '</h3><small>' +
              (def ? 'Abwehr: ' + K.guards[e.guard] : 'Angriff: ' + K.tactics[e.attack]) +
              '</small>' +
              diceRow(def ? e.dd : e.ad, def, true) +
              '<p>' +
              (def ? right : left).join('<br>') +
              '</p>' +
              (d
                ? '<div class="math">' +
                  (def
                    ? sumLine(d.hits, d.blocks, skull(e.dd), e.right)
                    : sumLine(d.retaliation, d.cover, skull(e.ad), e.left)) +
                  '</div>'
                : '') +
              '<strong>' +
              (def ? e.right - e.kills : e.left - e.lost) +
              ' von ' +
              (def ? e.right : e.left) +
              ' bleiben</strong></section>',
          )
          .join('') +
        '</div>' +
        (e.revive >= 0 ? '<p>Eine untote Truppe kehrt zur Burg zurück.</p>' : '') +
        '<div class="row">' +
        btn('guide', 'Was zeigen die Würfel?') +
        btn('log', 'Alle Kämpfe') +
        btn('close', 'Verstanden', 'primary') +
        '</div>',
    );
  }
  /* ───── the interface around the map ───── */
  const land = { Dorf: 'i-dorf', Wald: 'i-wald', Berg: 'i-berg', Ebene: 'i-ebene', Burg: 'i-festung', Schrein: 'i-schrein', Thron: 'i-thron' };
  const icon = (i) => (K.map[i].terrain === 'Dorf' && s?.tiles[i].fort ? 'i-stadt' : land[K.map[i].terrain]);
  const tactics = [
      ['i-sturm', 'Sturm', '+1 Treffer'],
      ['i-flanke', 'Flanke', 'umgeht 1 Block'],
      ['i-belagerung', 'Belagerung', 'bricht Mauern'],
    ],
    guards = [
      ['i-schildwall', 'Schildwall', 'kontert Sturm'],
      ['i-hinterhalt', 'Hinterhalt', 'kontert Flanke und schlägt dann zurück'],
      ['i-ausfall', 'Ausfall', 'kontert Belagerung, schlägt immer zurück'],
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
  let deckKind = '';
  function setDeck(kind, html) {
    const box = $('deck');
    if (box.innerHTML === html || box.dataset.html === html) return;
    const before = [...box.querySelectorAll('.orders i')].map((v) => v.className);
    box.innerHTML = html;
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
    const [a, d] = K.diceCount(s.players[s.current].f, to, n, t.n, to === 0 && t.owner < 0);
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
          (away ? 'Ein Bot spielt weiter.' : esc(s.log[0] || '').replace(/ · /g, ', ')) + '</small></div></div>',
      );
    }
    const end = piece('end', 'i-horn', 'Zug beenden', '', s.ap ? '' : 'main');
    if (to >= 0) {
      const t = s.tiles[to],
        foe = t.owner !== s.current && t.n > 0,
        max = Math.max(1, Math.min(s.tiles[sel].n - 1, foe ? 19 : 20 - t.n));
      const big = foe && to === 0 && t.owner < 0;
      setDeck(
        'to' + to,
        orders(K.distance(sel, to)) +
          '<div class="row">' +
          where(to, foe ? count(t.n, big ? 'Wächter' : 'Gegner', big ? 'Wächter' : 'Gegner') + (t.fort ? ' hinter Mauern' : ' in Stellung') : benefit(to, true)) +
          '<div class="muster"><div class="step"><button data-step="-1" aria-label="Eine weniger">−</button><output id="much">' + num(n, 46) +
          '</output><button data-step="1" aria-label="Eine mehr">+</button></div><input id="count" type="range" min="1" max="' + max + '" value="' + n +
          '" style="--v:' + share(n, max) + '" aria-label="Truppen"></div>' +
          (foe
            ? '<div class="tactics">' +
              tactics.map(([i, l, d], k) => piece('tactic' + k, i, l, d, k === plan ? 'on' : '')).join('') +
              '</div>'
            : '') +
          piece('cancel', 'i-zurueck', 'Zurück', '', 'back') +
          piece('march', foe ? 'i-angriff' : 'i-marsch', foe ? 'Angreifen' : 'Marschieren', '<span id="odds">' + odds() + '</span>', 'main', n < 1) +
          '</div>',
      );
      return;
    }
    if (sel >= 0) {
      const v = s.tiles[sel],
        room_ = Math.min(20 - v.n, s.pool),
        cost = K.fortCost(s, sel);
      return setDeck(
        'own' + sel,
        orders() +
          '<div class="row">' +
          where(sel) +
          (room_ > 1 ? piece('single', 'i-rekrut', 'Rekrut', 'einen', 'one') : '') +
          piece('recruit', 'i-rekrut', 'Rekruten', room_ > 0 ? 'alle ' + room_ : s.pool ? 'Land ist voll' : 'verteilt', '', room_ < 1) +
          piece(
            'fort',
            'i-burg',
            v.fort ? 'Befestigt' : K.map[sel].terrain === 'Dorf' ? 'Stadt bauen' : 'Befestigen',
            v.fort ? 'steht schon' : s.built ? 'nächster Zug' : cost ? '1 Befehl' : 'kostenlos',
            '',
            v.fort || s.built || s.ap < cost,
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

  // the houses on the left, the room top left and the way to the crown
  function table() {
    $('place').innerHTML =
      '<div><b>' + (offline ? 'Die Krone' : 'Raum ' + esc(room.code)) + '</b><small>Runde ' + s.round + ' von ' + K.limit + '</small></div>' +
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
      el.classList.toggle('away', away);
      el.querySelector('small').innerHTML = away ? '<i class="offline">Offline</i> Bot' : count(lands, 'Land', 'Länder');
      el.title = (away ? 'Offline. Ein Bot spielt weiter. ' : '') + '+' + K.income(s, i) + ' Splitter am Ende der Runde';
      const points = el.querySelector('.score');
      if (points.dataset.v !== String(v.score)) {
        points.dataset.v = v.score;
        points.innerHTML = num(v.score, 30) + pic('i-splitter');
      }
    });
    const W = $('way');
    if (W.dataset.key !== names) {
      W.dataset.key = names;
      W.innerHTML =
        '<div class="path">' +
        Array.from(
          { length: K.target + 1 },
          (_, k) => '<i class="s' + (k % 3 ? '' : ' third') + '" style="--k:' + k + '">' + (k && k % 3 === 0 && k < K.target ? num(k, 13) : '') + '</i>',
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
    '<label class="vol"><span>' + label + '</span><input type="range" min="0" max="100" data-vol="' + k + '" value="' + loud(k) + '" style="--v:' + loud(k) + '%"><output>' + loud(k) + '</output></label>';
  function paintMenu() {
    menu.innerHTML =
      '<h2>Einstellungen</h2><section><h3>Ton</h3>' + slider('music', 'Musik') + slider('sfx', 'Geräusche') + '</section><section><h3>Ansicht</h3><div class="views">' +
      (scene.flat ? ['Karte'] : ['Tisch', 'Karte', 'Halle'])
        .map((v) => '<button data-do="' + v + '" aria-pressed="' + (v === view) + '">' + (v === 'Halle' ? 'Meer' : v) + '</button>')
        .join('') +
      '</div>' +
      toggle('army', 'Alle Truppenzahlen', $('labels').classList.contains('all')) +
      toggle('fast', 'Kurze Kämpfe', quick) +
      (scene.flat ? '' : toggle('eco', 'Sparmodus', scene.economy)) +
      '</section><section><h3>Nachschlagen</h3><div class="links"><button data-do="guide">' + pic('i-w3') + 'Würfel</button><button data-do="log">' + pic('i-marsch') + 'Chronik</button>' +
      (scene.flat ? '' : '<button data-do="sites">' + pic('i-stadt') + 'Orte</button>') +
      (reports.length ? '<button data-do="report0">' + pic('i-angriff') + 'Letzter Kampf</button>' : '') +
      '</div></section>' + leaver;
  }
  // The same button asks and leaves; both words share one spot. It calms down after four seconds.
  const leaver = '<button class="leave" data-do="leave"><span>' + (offline ? 'Zum Menü' : 'Partie verlassen') + '</span><span>Sicher?</span></button>';
  let sure = 0;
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
    room.volume = { master: 1, music: 1, sfx: 1, ...room.volume, [k]: v / 100 };
    volumes();
    if (!offline) post('volume', { channel: k, value: v / 100 });
  });
  menu.addEventListener('change', (e) => e.target.dataset.vol === 'sfx' && strikeSound('parry'));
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
  function sync(data) {
    if (site >= 0 && data.game?.seq !== s.seq) leaveSite(false);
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
        room = data;
        s = q;
        c.e = q.battle;
        sel = q.battle.taken ? c.e.to : c.e.from;
        to = -1;
        plan = 0;
        reveal(c);
        return;
      }
      if (q.seq > s.seq && (!c.order || c.phase === 'roll' || c.phase === 'strike')) {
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
      scene.setView('Halle');
      scene.update(K.createGame(room.seats, rng), -1, [], -1, null);
      scene.display?.(faction(room.seats[myIndex()] || room.seats[0]));
      showLobby();
      return;
    }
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
    plan = 0;
    guard = s.players[myIndex()]?.guard ?? 0;
    if (sel < 0 && mine() && s.ap && s.pool > 0) sel = s.players[s.current].home;
    if (s.battle && old && s.seq > old.seq) startFight(s.battle);
    else {
      if (old && s.current === old.current && s.phase === 'play') play('march');
      render();
      bot();
    }
  }
  function showLobby() {
    $('hud').hidden = $('finale').hidden = true;
    openMenu(false);
    clearTimeout(crowning);
    const f = faction(room.seats[myIndex()] || room.seats[0]);
    $('lobby').hidden = false;
    const html =
      '<div class="plate room"><div><b>' + (offline ? 'Die Krone' : 'Raum ' + esc(room.code)) + '</b></div><button data-do="rules">' + pic('i-buch') + 'Regeln</button>' +
      (offline ? '' : '<button class="invite" data-do="invite">Link kopieren</button>') +
      '</div><h1>Die zersplitterte Krone</h1>' +
      '<div class="hall"><h2>Wähle dein Haus</h2><div class="folk">' +
      F.map(([name], j) => {
        const taken = room.seats.some((v) => !v.isBot && v.id !== room.myId && faction(v) === j);
        return (
          '<button data-do="f' + j + '" class="' + (j === f ? 'chosen' : '') + '" aria-pressed="' + (j === f) + '" style="--cloth:var(--cloth' + j + ')"' + (taken ? ' disabled' : '') + '><i>' +
          pic('p' + j) + '</i><b>' + name + '</b></button>'
        );
      }).join('') +
      '</div><div class="gift"><b>' + F[f][2] + '</b><p>' + F[f][3] + '</p></div>' +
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
      '</div>' +
      (room.host
        ? '<button class="big" data-do="start"' + (room.seats.length < 2 ? ' disabled' : '') + '>Partie starten</button>'
        : '<p class="hold">Der Gastgeber startet die Partie.</p>') +
      '</div>';
    if ($('lobby').dataset.html !== html) $('lobby').innerHTML = $('lobby').dataset.html = html;
  }
  function pick(i) {
    if (site >= 0) return;
    if (!s || busy || s.phase !== 'play') return;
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
      n = Math.min(s.tiles[sel].n - 1, s.tiles[i].owner === s.current ? 20 - s.tiles[i].n : 19);
    } else if (s.tiles[i].owner === s.current) {
      sel = sel === i ? -1 : i;
      to = -1;
    } else {
      inspect(i);
      return;
    }
    play('march');
    render();
  }

  let site = -1;
  const viewer = document.createElement('div');
  viewer.id = 'siteView';
  viewer.hidden = true;
  document.body.append(viewer);
  function benefit(i, after = false) {
    return {
      Dorf: s.tiles[i].fort && !after ? 'Stadt: +1 Splitter je Runde und +1 Rekrut' : '+1 Rekrut je Zug. Befestigt wird es zur Stadt',
      Ebene: '+1 Rekrut je Zug',
      Wald: 'Mauern kosten hier nichts',
      Berg: '+1 Block für die Abwehr',
      Schrein: '+1 Splitter je Runde',
      Thron:
        '+' + K.throneIncome + ' Splitter je Runde' + (K.protectedThrone(s) ? '. Geschützt bis Ende Runde ' + s.throneUntil : ''),
      Burg: s.players.some((p) => p.home === i) ? 'Heimatburg, niemand kann sie angreifen' : '+1 Splitter je Runde',
    }[K.map[i].terrain];
  }
  function leaveSite(resume = true) {
    site = -1;
    scene.setSite(-1);
    viewer.hidden = true;
    document.body.classList.remove('exploring');
    if (resume) {
      render();
      bot();
    }
  }
  let spanIndex = -1;
  function visit(i, preview = false, span = -1) {
    spanIndex = span;
    const pair = scene.connections?.[span];
    if (pair) i = pair[0];
    if (busy || scene.flat || !s || s.phase !== 'play') return;
    clearTimeout(timer);
    site = i;
    $('book').close();
    if (view === 'Halle') scene.setView((view = 'Tisch'));
    document.body.classList.add('exploring');
    viewer.hidden = false;
    const t = s.tiles[i],
      a = K.map[i],
      owner = s.players[t.owner];
    scene.setSite(i, preview, span);
    const order = ['Dorf', 'Wald', 'Berg', 'Ebene', 'Burg', 'Schrein', 'Thron'];
    viewer.innerHTML =
      '<div class="atlas"><select id="where" aria-label="Ort wählen">' +
      order
        .map(
          (kind) =>
            '<optgroup label="' +
            kind +
            '">' +
            K.map
              .filter((m) => m.terrain === kind)
              .map((m) => '<option value="' + m.i + '">' + m.name + '</option>')
              .join('') +
            '</optgroup>',
        )
        .join('') +
      '<optgroup label="Brücken">' +
      (scene.connections || [])
        .map(([a, b], n) => '<option value="b' + n + '">' + K.map[a].name + ' – ' + K.map[b].name + '</option>')
        .join('') +
      '</optgroup></select>' +
      btn('backMap', 'Zurück ×') +
      '</div><div class="legend"><small>' +
      (pair
        ? 'Flussübergang ' + (span + 1) + ' / ' + scene.connections.length
        : esc(owner?.name || 'Neutral') +
          ' · ' +
          t.n +
          (t.n === 1 ? ' Truppe' : ' Truppen') +
          (t.fort ? ' · Befestigt' : '')) +
      '</small><h3>' +
      (pair
        ? pair.map((id) => K.map[id].name).join(' · ')
        : preview
          ? 'So sähe hier eine Stadt aus: +1 Splitter je Runde'
          : benefit(i)) +
      '</h3><div class="row">' +
      btn('leftSite', '↶') +
      order.map((kind) => btn('kind' + kind, kind, !pair && a.terrain === kind ? 'on' : '')).join('') +
      (scene.connections ? btn('span', 'Brücke', pair ? 'on' : '') : '') +
      btn('rightSite', '↷') +
      (!pair && a.terrain === 'Dorf' && !t.fort
        ? btn(preview ? 'village' : 'town', preview ? 'Zurück zum Dorf' : 'Stadtvorschau', 'primary')
        : '') +
      '</div></div>';
    $('where').value = pair ? 'b' + span : i;
    $('where').onchange = (e) =>
      e.target.value.startsWith('b') ? visit(site, false, +e.target.value.slice(1)) : visit(+e.target.value);
  }
  // Your own country next door that could strike a place, the strongest one first.
  function striker(i) {
    if (!mine() || !s.ap) return -1;
    return K.owned(s, s.current)
      .filter((j) => s.tiles[j].n > 1 && K.reachable(s, j).includes(i))
      .sort((a, b) => K.distance(a, i) - K.distance(b, i) || s.tiles[b].n - s.tiles[a].n)[0] ?? -1;
  }
  function inspect(i) {
    const t = s.tiles[i],
      a = K.map[i],
      owner = s.players[t.owner],
      from = t.owner === s.current ? -1 : striker(i),
      home = s.players.findIndex((p) => p.home === i),
      throne = i === 0 && !owner;
    const facts = [
      [icon(i), benefit(i)],
      ...(t.fort && a.terrain !== 'Burg' ? [['i-burg', 'Mauern: +1 Block für die Abwehr']] : []),
      ...(i === 0 ? [['i-schildwall', throne ? 'Wächter: 5 Würfel, 1 Block und 1 Gegenschlag mehr' : 'Hohe Mauern: +1 Block für die Abwehr']] : []),
      ...(throne ? [['i-rekrut', 'Jede Runde kommen 2 Wächter nach'], ['i-belagerung', 'Je 4 Angreifer +1 Treffer, höchstens 3']] : []),
    ];
    const reason =
      from >= 0 || !mine() || t.owner === s.current || (home >= 0 && t.owner === home) || (i === 0 && K.protectedThrone(s))
        ? ''
        : s.ap
          ? 'Du brauchst ein Gebiet daneben mit mindestens 2 Truppen.'
          : 'Du hast in diesem Zug keine Befehle mehr.';
    modal(
      '',
      '<div class="view" style="--cloth:' + (owner ? 'var(--cloth' + owner.f + ')' : 'var(--enamel)') + '"><i class="sun"></i>' + pic(icon(i), 'scene', a.terrain) +
        '<div class="title"><small>' + (a.terrain === 'Dorf' && t.fort ? 'Stadt' : a.terrain) + '</small><h2>' + a.name + '</h2></div>' +
        '<div class="owner">' + (owner ? pic('p' + owner.f, '', F[owner.f][0]) : '') + '<b>' + (owner ? esc(owner.name) : throne ? 'Königliche Wache' : 'Freies Land') + '</b></div>' +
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
  function render() {
    const end = s.phase === 'gameOver';
    $('lobby').hidden = true;
    $('hud').hidden = end;
    scene.update(s, sel, goals(), to, myIndex());
    if (end) return finale();
    watched = true;
    table();
    deck();
    if (!menu.hidden && !menu.querySelector('input:active, input:focus, .sure')) paintMenu();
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
      '<div class="omen"><small>Die Splitter finden zusammen</small><button data-do="crown">Überspringen</button></div>' +
      '<div class="crownee" style="--cloth:var(--cloth' + order[0].f + ')"><small>' + (winners.length > 1 ? 'Sie teilen sich die Krone' : 'Die Krone gehört') + '</small><h1>' +
      winners.map((v) => esc(v.name)).join(' und ') + '</h1></div>' +
      '<div class="board"><h2>Ergebnis</h2><ol>' +
      order
        .map(
          (v, k) =>
            '<li style="--cloth:var(--cloth' + v.f + ');--k:' + k + '"><em>' + num(1 + order.findIndex((o) => o.r === v.r), 30) + '</em>' + pic('p' + v.f, '', F[v.f][0]) +
            '<span><b>' + esc(v.name) + '</b><small>' + count(K.owned(s, v.i).length, 'Land', 'Länder') + '</small></span><strong>' + num(v.score, 32) + pic('i-splitter') + '</strong></li>',
        )
        .join('') +
      '</ol>' + (room.earned ? '<p class="coins">+' + room.earned + ' Münzen</p>' : '') + '<div class="row">' + leaver +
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
    document.body.classList.remove('cinema');
    stage.className = '';
  }
  function done() {
    stopFight();
    render();
    while (!busy && pending.length) sync(pending.shift());
    bot();
  }
  // Two banners face each other; whatever is thrown or decided stands between them.
  const side = (c, k) => {
    const n = k ? c.e.right : c.e.left,
      f = k ? c.df : c.af,
      plan = k ? (c.e.guard === undefined ? null : guards[c.e.guard]) : tactics[c.e.attack];
    return (
      '<div class="host ' + (k ? 'def' : 'atk') + '" style="--cloth:' + (f < 0 ? 'var(--enamel)' : 'var(--cloth' + f + ')') + '"><i class="cloth"></i>' + (f < 0 ? pic('i-schildwall', 'who') : pic('p' + f, 'who')) +
      '<div><b>' + esc(s.players[k ? c.e.def : c.e.att]?.name || (c.e.to ? 'Freie Wache' : 'Wächter')) + '</b><small>' + (plan ? pic(plan[0]) + plan[1] : 'Abwehr geheim') + '</small></div>' +
      '<div class="men">' + num(n, 42) + '</div></div>'
    );
  };
  function caption(c, text) {
    stage.innerHTML =
      '<div class="location">' + pic(icon(c.e.to)) + '<h2>' + K.map[c.e.to].name + '</h2></div><div class="fight">' + side(c, 0) + '<div class="ring">' + text + '</div>' + side(c, 1) + '</div>';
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
  function startFight(e, order) {
    busy = true;
    const af = s.players[e.att].f,
      df = s.players[e.def]?.f ?? -1;
    const c = (film = {
      e,
      order,
      af,
      df,
      name: [F[af][0], F[df]?.[0] || 'Wache'],
      fast: quick || (!order && e.def !== myIndex()),
      phase: 'approach',
    });
    document.body.classList.add('cinema');
    stage.hidden = false;
    stage.style.opacity = '1';
    caption(c, '<p class="say">Truppen im Anmarsch</p>');
    if (!c.fast) scene.duel(e);
    play('march');
    sequence(
      c,
      c.fast ? 240 : 1390,
      (k) => scene.pose?.(k * 0.34, e),
      () => {
        if (!order) return reveal(c);
        if (c.fast) return release(c);
        c.phase = 'ready';
        const [a, d] = K.diceCount(af, e.to, e.left, e.right, e.to === 0 && e.def < 0);
        caption(
          c,
          '<div class="count"><b>' + a + '</b>' + pic('i-w0') + '<i>gegen</i><b>' + d + '</b>' + pic('i-v1') + '</div><div class="row">' + btn('retreat', 'Zurück') + btn('roll', 'Würfeln', 'primary') + '</div>',
        );
      },
    );
  }
  function release(c) {
    c.phase = 'sent';
    caption(c, '<p class="say">Der Befehl ist erteilt</p>');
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
  function cube(v, def, i) {
    return (
      '<span class="cubeSlot"><span class="cube" style="--delay:' +
      i * 31 +
      'ms">' +
      Array.from({ length: 6 }, (_, j) => face((v + j) % 6, def)).join('') +
      '</span></span>'
    );
  }
  function reveal(c) {
    c.phase = 'roll';
    const { e, af, df, name } = c;
    const dice = (settled) =>
      '<div class="throws">' +
      [e.ad, e.dd]
        .map((roll, i) => '<div class="dice">' + (settled ? diceRow(roll, !!i) : roll.map((v, j) => cube(v, !!i, j)).join('')) + '</div>')
        .join('<i></i>') +
      '</div><div id="verdict" aria-live="polite"></div>';
    caption(c, dice(false));
    $('verdict').textContent = 'Die Würfel fallen';
    strikeSound('dice', c.fast ? 1.8 : 1);
    sequence(
      c,
      c.fast ? 520 : 1250,
      () => scene.pose?.(0.34, e),
      () => {
        reports.unshift({ e, af, df, name, turn: s.round });
        reports.splice(10);
        caption(c, dice(true));
        $('verdict').textContent = K.tactics[e.attack] + ' gegen ' + K.guards[e.guard];
        const men = (k, n) => {
          const el = stage.querySelectorAll('.men')[k];
          el.innerHTML = num(n, 42);
          el.classList.add('hurt');
        };
        c.phase = 'strike';
        let swung = false,
          returned = false,
          hit = false,
          counter = false;
        sequence(
          c,
          c.fast ? 900 : 3000,
          (u) => {
            const k = 0.34 + u * 0.52;
            scene.pose?.(k, e);
            if (!swung && k >= (c.fast ? 0.396 : 0.445)) {
              swung = true;
              sweep(af);
            }
            if (!returned && !c.fast && k >= 0.586 && (e.detail?.retaliation || e.lost)) {
              returned = true;
              sweep(df);
            }
            if (k >= 0.489 && !hit) {
              hit = true;
              if (e.detail?.hits || e.blocked) contact(af, !!e.blocked && !e.kills);
              if (e.kills) men(1, e.right - e.kills);
              $('verdict').textContent = e.kills ? count(e.kills, 'Verteidiger fällt', 'Verteidiger fallen') : 'Alles geblockt';
            }
            if (k >= 0.626 && !counter) {
              counter = true;
              if (e.detail?.retaliation) contact(df, !e.lost);
              if (e.lost) men(0, e.left - e.lost);
              if (e.lost) $('verdict').textContent = 'Gegenschlag: ' + count(e.lost, 'Angreifer fällt', 'Angreifer fallen');
            }
          },
          () => result(c),
        );
      },
    );
  }
  // The outcome stands until you go on. Only fights you just watch move on by themselves.
  function result(c) {
    const { e, af, df } = c,
      own = e.att === myIndex() || e.def === myIndex(),
      won = !!e.taken,
      empty = !won && e.kills === e.right,
      good = own && (e.def === myIndex()) !== (won || empty);
    c.phase = 'result';
    stage.className = 'result';
    const fell = (n, f, def) =>
      '<span class="' + (def ? 'def' : '') + '">' + (f < 0 ? pic('i-schildwall') : pic('p' + f)) + (n ? '−' + n : '0') + '</span>';
    stage.querySelector('.ring').insertAdjacentHTML(
      'beforeend',
      '<div class="outcome' + (own && !good ? ' lost' : '') + '"><h3>' + (won ? K.map[e.to].name + ' ist erobert' : empty ? 'Das Land steht leer' : 'Die Abwehr hält') + '</h3><div class="fallen"><small>Verluste</small>' +
        fell(e.lost, af) + fell(e.kills, df, true) + '</div><div class="row">' + btn('report0', 'Kampf nachrechnen') + btn('skip', 'Weiter', 'primary') + '</div></div>',
    );
    $('verdict')?.remove();
    if (own) return stage.querySelector('[data-do=skip]').focus({ preventScroll: true });
    sequence(c, 1900, () => {}, () => depart(c));
  }
  // back to the table: the camera flies out while the banners fade
  function depart(c) {
    if (film !== c || c.phase === 'depart') return;
    cancelAnimationFrame(frame);
    c.phase = 'depart';
    stage.className = 'leaving';
    if (c.fast) return sequence(c, 160, () => {}, done);
    sequence(c, 950, (u) => scene.pose?.(0.86 + 0.14 * u, c.e), done);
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
    if (e.key === 'Escape' && !menu.hidden) return sure ? calm() : openMenu(false);
    if (e.code === 'Space' && film?.phase === 'result') {
      e.preventDefault();
      return depart(film);
    }
    if (e.key === 'Escape') {
      if (film?.phase === 'ready') stage.querySelector('[data-do=retreat]')?.click();
      else if (mine() && to !== -1) {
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
      if (v === 'span') return visit(site, false, (spanIndex + 1) % scene.connections.length);
      if (v === 'backMap') return leaveSite();
      if (v === 'town' || v === 'village') return visit(site, v === 'town');
      if (v.startsWith('kind'))
        return visit(
          K.map.find((m) => m.terrain === v.slice(4) && m.i > site)?.i ?? K.map.find((m) => m.terrain === v.slice(4)).i,
        );
      if (v === 'leftSite' || v === 'rightSite') scene.rotateSite(v === 'leftSite' ? -0.62 : 0.62);
      return;
    }
    if (v === 'close') return $('book').close();
    if (v.startsWith('train')) return train(+v[5]);
    if (v.startsWith('guess')) return train(+v[5], +v[6]);
    if (v === 'guide') {
      $('book').close();
      return tome.open(5);
    }
    if (v.startsWith('report')) return report(+v.slice(6));
    if (v === 'rules') return tome.open(0);
    if (v === 'crown') return toPodium();
    if (v.startsWith('strike')) {
      const i = +v.slice(6),
        from = striker(i);
      $('book').close();
      if (from < 0) return;
      sel = from;
      to = i;
      n = Math.min(s.tiles[sel].n - 1, 19);
      play('march');
      return render();
    }
    if (/^tactic\d$/.test(v)) {
      plan = +v[6];
      return deck();
    }
    if (v === 'fast') {
      quick = !quick;
      paintMenu();
      return;
    }
    if (v === 'invite') {
      const url = new URL(parent.location.href);
      url.searchParams.set('room', room.code);
      try {
        await navigator.clipboard.writeText(url.href);
        b.textContent = 'Kopiert';
        setTimeout(() => (b.textContent = 'Link kopieren'), 1800);
      } catch {
        modal('Einladung', '<p style="word-break:break-all">' + esc(url.href) + '</p>');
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
    if (v === 'leave') {
      if (!sure) {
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
      stage.className = 'leaving';
      return sequence(c, 810, (u) => scene.pose?.(0.34 * (1 - u), c.e), done);
    }
    if (v === 'skip' && film?.phase === 'result') return depart(film);
    if (!mine()) return;
    if (v === 'single' || v === 'recruit')
      return send('action', { seq: s.seq, type: 'recruit', from: sel, ...(v === 'single' ? { n: 1 } : {}) });
    if (v === 'cancel') {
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
      $('book').close();
      send('action', { seq: s.seq, type: 'end', plan: +v.slice(1) });
      return;
    }
    if (v === 'march' && to >= 0 && s.tiles[to].owner !== s.current && s.tiles[to].n > 0)
      return formation({ seq: s.seq, type: 'march', from: sel, to, n, plan });
    if (['fort', 'march'].includes(v)) send('action', { seq: s.seq, type: v, from: sel, to, n, plan });
  };
  if (offline) sync(room);
  else {
    addEventListener('message', (e) => {
      if (e.source === parent && e.origin === location.origin && e.data?.kr === 'sync') sync(e.data);
    });
    post('drawn');
  }
};
