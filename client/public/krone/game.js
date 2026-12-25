window.boot = function (T, K, offline = false) {
  const $ = (s) => document.getElementById(s),
    F = K.factions;
  const esc = (v) =>
    String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const btn = (a, t, c = '', off = false) =>
    '<button data-do="' + a + '" class="' + c + '" ' + (off ? 'disabled' : '') + '>' + t + '</button>';
  const seal = (f) => '<i class="seal" style="--ink:' + F[f][1] + '">' + F[f][4] + '</i>';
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
  const audio = Object.fromEntries(['hall', 'win', 'dice', 'hit', 'march'].map((n) => [n, new Audio(n + '.mp3')]));
  audio.hall.loop = true;
  let muted = false,
    music = false,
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
    jobs = [],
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
  }
  function play(name) {
    let a = audio[name];
    if (name !== 'hall') a.currentTime = 0;
    if (name === 'hall' && (!music || s?.phase === 'gameOver')) return;
    a.play().catch(() => {});
  }
  // Some embedded previews block WebGL. Keep every move playable on the same axial map.
  function mapOnly() {
    const board = document.createElement('div');
    board.id = 'paper';
    document.body.prepend(board);
    const cells = K.map.map(({ i, x, z }) => {
      const cell = document.createElement('button');
      cell.style.left = 50 + x * 15 + '%';
      cell.style.top = 50 + z * 13.1 + '%';
      cell.onclick = () => pick(i);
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
  const scene = document.createElement('canvas').getContext('webgl2') ? window.realmScene(T, K, pick) : mapOnly();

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
      if (!updated) return;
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
    if ($('book').open || !offline || !local || busy || local.phase === 'gameOver' || !room.seats[local.current].isBot)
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
      '<small>Übung ' +
        (i + 1) +
        ' / ' +
        lessons.length +
        ' · Ohne Taktik oder Boni</small>' +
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
          : '<div class="row">' + [0, 1, 2, 3].map((x) => btn('guess' + i + x, String(x), 'primary')).join('') + '</div>') +
        '<div class="row">' +
        btn('guide', 'Symbolhilfe') +
        (answered
          ? i + 1 < lessons.length
            ? btn('train' + (i + 1), 'Nächster Wurf ›', 'primary')
            : btn('close', 'Training abschließen', 'primary')
          : '') +
        '</div>',
    );
  }
  function guide() {
    modal(
      'Die sechs Würfelseiten',
      btn('train0', 'Würfeltraining starten', 'primary') +
        '<p>Gold würfelt für den Angriff, Türkis für die Abwehr. Ein Block stoppt einen gegnerischen Treffer. Beide Seiten schlagen gleichzeitig zu.</p>' +
        '<div class="guide"><small>Symbol</small><small>Angriff</small><small>Abwehr</small>' +
        meaning
          .map(([name, a, d], i) => '<b>' + face(i) + name + '</b><span>' + a + '</span><span>' + d + '</span>')
          .join('') +
        '</div><p>Banner und Schädel zählen nur auf der eigenen Seite. Ein einzelnes Symbol davon hat keine Wirkung. Verluste durch Schädel lassen sich nicht blocken.</p>' +
        '<div class="sample"><small>Beispiel ohne Taktik</small><div class="dice">' +
        face(3) +
        face(0) +
        ' gegen ' +
        face(1, true) +
        face(2, true) +
        '</div>Die goldene Krone trifft und blockt den Pfeil. Die Schwerter treffen ebenfalls. Der türkise Schild hält einen der zwei Treffer auf. <b>Die Abwehr verliert eine Truppe.</b></div>' +
        (reports.length ? btn('report0', 'Letzten Wurf ansehen', 'primary') : ''),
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
          ? '<div class="reason">' + face(v, def) + '<span><b>' + meaning[v][0] + '</b> ' + effect + '</span></div>'
          : '<button data-do="report0" class="rolled" title="' +
              hint +
              '" aria-label="' +
              hint +
              '">' +
              face(v, def) +
              '<span>' +
              meaning[v][0] +
              '</span></button>';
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
    if (!item) return guide();
    const { e, af, df, name, turn } = item,
      d = e.detail;
    const wood = ['Schrein', 'Wald'].includes(K.map[e.to].terrain);
    const skull = (r) => Number(r.filter((x) => x === 5).length >= 2);
    let left = [],
      right = [];
    if (d?.firstStrike) left.push('Orks · erster Angriff +1 Treffer');
    if (af === 1 && wood) left.push('Elfen · +2 Würfel');
    if (df === 1 && wood) right.push('Elfen · +1 Block');
    left.push(
      ['Sturm · +1 Treffer', 'Flanke · +1 Block, umgeht 1 Block', 'Belagerung · +1 Block, entfernt Befestigung'][e.attack],
    );
    if (e.attack === e.guard) right.push('Passender Konter · +1 Block');
    if (e.guard === 2 || (e.guard === 1 && e.attack === 1)) right.push(K.guards[e.guard] + ' · +1 Gegentreffer');
    if (d?.fort) right.push(e.attack === 2 ? 'Befestigung zerstört' : 'Befestigung · +1 Block');
    if (!right.length) right.push('Keine zusätzlichen Boni');
    modal(
      K.map[e.to].name,
      '<small>Runde ' +
        turn +
        ' · ' +
        (e.taken ? 'Erobert' : e.kills === e.right ? 'Verwaist' : 'Abwehr hält') +
        '</small>' +
        '<div class="ledger">' +
        [false, true]
          .map(
            (def) =>
              '<section><small>' +
              (def ? 'Abwehr · ' + K.guards[e.guard] : 'Angriff · ' + K.tactics[e.attack]) +
              '</small><h3>' +
              name[+def] +
              '</h3>' +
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
              ' verbleiben</strong></section>',
          )
          .join('') +
        '</div>' +
        (e.revive >= 0 ? '<p>Eine untote Truppe kehrt zur Burg zurück.</p>' : '') +
        '<div class="row">' +
        btn('guide', 'Symbolhilfe') +
        btn('log', 'Alle Würfe') +
        btn('close', 'Verstanden', 'primary') +
        '</div>',
    );
  }
  function controls() {
    $('nav').innerHTML =
      btn('guide', 'Würfel') +
      btn('rules', 'Regeln') +
      (s ? btn('log', 'Chronik') + (reports.length && !busy ? btn('report0', 'Letzter Wurf') : '') : '') +
      btn('music', music ? '♫ An' : '♫ Aus') +
      btn('sound', muted ? 'Ton aus' : 'Ton an') +
      (s ? btn('fast', quick ? 'Kurz' : 'Film') : '') +
      (s || !offline ? btn('exit', offline ? 'Menü' : 'Verlassen') : '');
  }
  function sync(data) {
    let old = s;
    room = data;
    s = data.game;
    volumes();
    if (!s) {
      scene.setView('Halle');
      scene.update(K.createGame(room.seats, rng));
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
      scene.setView((view = 'Tisch'));
      play('hall');
    }
    const keep = old && s.current === old.current && s.round === old.round && sel >= 0 && s.tiles[sel]?.owner === s.current;
    sel = keep ? (s.battle?.taken ? s.battle.to : to >= 0 && s.tiles[to].owner === s.current ? to : sel) : -1;
    to = -1;
    plan = 0;
    guard = s.players[myIndex()]?.guard ?? 0;
    if (sel < 0 && mine() && s.ap && s.pool > 0) sel = s.players[s.current].home;
    if (s.phase === 'gameOver') {
      $('book').close();
      audio.hall.pause();
      play('win');
    }
    if (s.battle && old && s.seq > old.seq) startFight(s.battle);
    else {
      if (old && s.current === old.current && s.phase === 'play') play('march');
      render();
      bot();
    }
  }
  function showLobby() {
    controls();
    $('panel').replaceChildren();
    $('panel').hidden = $('scores').hidden = $('camera').hidden = true;
    $('heading').innerHTML = '<small>Die Halle der sechs Eide</small>Die zersplitterte Krone';
    let f = faction(room.seats[myIndex()] || room.seats[0]);
    $('lobby').hidden = false;
    $('lobby').innerHTML =
      '<small>' +
      (offline ? 'Einzelspiel · 2 bis 6 Plätze' : 'Raum ' + esc(room.code) + ' · ' + btn('invite', 'Link kopieren')) +
      '</small><h2>Wähle dein Volk</h2><div class="grid">' +
      F.map(([name], j) =>
        btn(
          'f' + j,
          '<span class="portrait" style="--x:' + (j % 3) * 50 + '%;--y:' + Math.floor(j / 3) * 100 + '%"></span>' + name,
          j === f ? 'chosen' : '',
          room.seats.some((v) => !v.isBot && v.id !== room.myId && faction(v) === j),
        ),
      ).join('') +
      '</div><h3>' +
      F[f][2] +
      '</h3><p>' +
      F[f][3] +
      '</p><hr><small>Am Tisch · ' +
      room.seats.length +
      ' / 6</small>' +
      room.seats
        .map(
          (v) =>
            '<div class="seat">' +
            seal(faction(v)) +
            '<b>' +
            esc(v.name) +
            '</b><span>' +
            F[faction(v)][0] +
            '</span>' +
            (room.host && v.id !== room.myId ? btn('kick' + room.seats.indexOf(v), '×') : '') +
            '</div>',
        )
        .join('') +
      '<div class="controls">' +
      (room.host
        ? btn('add', '+ Bot', '', room.seats.length === 6) + btn('start', 'Partie starten', 'primary', room.seats.length < 2)
        : 'Der Gastgeber startet die Partie.') +
      '</div>';
  }
  function pick(i) {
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
  function inspect(i) {
    let t = s.tiles[i],
      a = K.map[i];
    modal(
      a.name,
      '<p>' +
        a.terrain +
        ' · ' +
        esc(s.players[t.owner]?.name || 'Neutral') +
        ' · ' +
        t.n +
        ' Truppen' +
        (t.fort ? ' · Befestigt' : '') +
        '</p><p>' +
        (s.players.some((p) => p.home === i)
          ? 'Eine besetzte Heimatburg ist geschützt.'
          : 'Wähle ein benachbartes eigenes Gebiet mit mindestens zwei Truppen. Goldene Markierungen zeigen die erreichbaren Ziele.') +
        '</p>',
    );
  }
  function render() {
    controls();
    $('lobby').hidden = true;
    $('lobby').replaceChildren();
    const p = s.players[s.current],
      end = s.phase === 'gameOver';
    $('heading').innerHTML =
      '<small>Runde ' +
      s.round +
      ' / ' +
      K.limit +
      ' · Ziel ' +
      K.target +
      ' ◆</small>' +
      (end ? 'Die Krönung' : esc(p.name) + ' · ' + F[p.f][0]);
    $('scores').hidden = busy || end;
    $('scores').innerHTML = s.players
      .map(
        (v, i) =>
          '<div title="Splitter und Ertrag am Rundenende" class="seat ' +
          (s.current === i ? 'active' : '') +
          '">' +
          seal(v.f) +
          '<b>' +
          esc(v.name) +
          '</b><span>' +
          v.score +
          ' ◆ +' +
          K.income(s, i) +
          '</span></div>',
      )
      .join('');
    $('camera').hidden = busy || end;
    $('camera').innerHTML =
      (scene.flat ? ['Karte'] : ['Tisch', 'Karte', 'Halle']).map((v) => btn(v, v, v === view ? 'on' : '')).join('') +
      btn('in', '＋') +
      btn('out', '−');
    scene.update(s, sel, goals(), to);
    let a = $('panel');
    a.hidden = busy;
    a.className = end ? 'winner' : '';
    if (end) {
      let sorted = s.players.map((v, i) => ({ ...v, i, r: K.rank(s, i) })).sort((a, b) => b.r - a.r);
      a.innerHTML =
        '<small>Die zersplitterte Krone</small><h2>' +
        sorted
          .filter((v) => v.r === sorted[0].r)
          .map((v) => esc(v.name))
          .join(' & ') +
        ' · Sieg</h2>' +
        sorted
          .map(
            (v) =>
              '<div class="seat">' +
              (1 + sorted.findIndex((t) => t.r === v.r)) +
              '. ' +
              seal(v.f) +
              esc(v.name) +
              '<span>' +
              K.owned(s, v.i).length +
              (K.owned(s, v.i).length === 1 ? ' Gebiet · ' : ' Gebiete · ') +
              v.score +
              ' ◆</span></div>',
          )
          .join('') +
        '<p>' +
        (room.earned ? '+' + room.earned + ' Münzen' : 'Die Krone ist wieder vereint.') +
        '</p>' +
        (room.host ? btn('start', 'Revanche', 'primary') : '') +
        btn('leave', offline ? 'Zur Auswahl' : 'Verlassen');
      return;
    }
    if (!mine()) {
      a.innerHTML =
        '<div class="row">' +
        seal(p.f) +
        esc(p.name) +
        ' plant den Zug · ' +
        s.ap +
        ' Befehle</div><p>' +
        esc(s.log[0]) +
        '</p>';
      return;
    }
    let state = '<small>' + s.ap + ' Befehle · ' + s.pool + ' Rekruten</small>';
    let line = '',
      hint = '';
    if (to !== -1) {
      let atk = s.tiles[to].owner !== s.current && s.tiles[to].n > 0;
      let max = Math.min(s.tiles[sel].n - 1, atk ? 19 : 20 - s.tiles[to].n);
      line =
        '<h3>' +
        K.map[to].name +
        '</h3><input aria-label="Truppen" type="range" min="1" max="' +
        Math.max(max, 1) +
        '" value="' +
        n +
        '" id="count"><b id="num">' +
        n +
        '</b>' +
        (atk
          ? '<select aria-label="Angriff" id="tactic">' +
            K.tactics
              .map((v, i) => '<option value="' + i + '" ' + (plan === i ? 'selected' : '') + '>' + v + '</option>')
              .join('') +
            '</select>'
          : '') +
        btn('march', atk ? 'Angreifen' : 'Marschieren', 'primary', n < 1) +
        btn('cancel', 'Zurück');
      hint =
        'Ziel: ' +
        s.tiles[to].n +
        ' Truppen · ' +
        K.map[to].terrain +
        ' · ' +
        K.distance(sel, to) +
        ' Befehl(e) · ' +
        (atk
          ? ['+1 Treffer, weniger Schutz.', 'Ignoriert einen Block.', 'Zerstört die Befestigung.'][plan]
          : 'Eine Truppe bleibt zurück.');
    } else {
      if (sel !== -1) {
        let v = s.tiles[sel];
        line =
          '<h3>' +
          K.map[sel].name +
          ' · ' +
          v.n +
          '</h3>' +
          btn('recruit', '+' + Math.min(s.pool, 20 - v.n) + ' Rekrutieren', s.pool ? 'primary' : '', !s.pool || v.n === 20) +
          btn('fort', v.fort ? 'Befestigt' : 'Befestigen', '', v.fort || s.built || (!s.ap && p.f !== 2));
        hint = s.ap && v.n > 1 ? 'Goldenes Ziel wählen oder Auswahl aufheben.' : 'Ein Krieger muss zur Wache bleiben.';
      } else hint = 'Eigenes Gebiet wählen, verstärken und zu einem goldenen Ziel ziehen.';
      if (!s.ap) hint = 'Befehle verbraucht. Wähle deine geheime Abwehr und beende den Zug.';
      line += btn('end', 'Zug beenden', s.ap ? '' : 'primary');
    }
    a.innerHTML = '<div class="row">' + state + line + '</div><p>' + hint + '</p>';
    if ($('count'))
      $('count').oninput = (e) => {
        $('num').textContent = n = +e.target.value;
      };
    if ($('tactic'))
      $('tactic').onchange = (e) => {
        plan = +e.target.value;
        render();
      };
  }
  function stopFight() {
    jobs.forEach(clearTimeout);
    jobs = [];
    scene.finish();
    busy = false;
    $('battle').hidden = true;
  }
  function done() {
    stopFight();
    render();
    bot();
  }
  function startFight(e) {
    busy = true;
    render();
    const time = quick ? 850 : 3150;
    if (!quick) scene.duel(e, time);
    const af = s.players[e.att].f,
      df = s.players[e.def]?.f ?? -1;
    const name = [F[af][0], F[df]?.[0] || 'Wache'];
    reports.unshift({ e, af, df, name, turn: s.round });
    reports.splice(10);
    $('battle').hidden = false;
    $('battle').innerHTML =
      '<div class="fight"><div class="duelGrid">' +
      [false, true]
        .map(
          (def) =>
            '<section><small>' +
            name[+def] +
            ' · ' +
            (def ? K.guards[e.guard] : K.tactics[e.attack]) +
            '</small><div class="dice">' +
            diceRow(def ? e.dd : e.ad, def) +
            '</div></section>',
        )
        .join('') +
      '</div><div class="row"><h3 id="result">Die Würfel fallen</h3>' +
      btn('report0', 'Wurf erklären') +
      btn('skip', 'Weiter ›') +
      '</div></div>';
    play('dice');
    const at = (p, fn) => jobs.push(setTimeout(fn, p * time));
    at(0.24, () => {
      $('result').textContent =
        (e.blocked ? e.blocked + ' geblockt · ' : '') + 'Angriff −' + e.lost + ' · Abwehr −' + e.kills;
    });
    if (e.kills || e.blocked || e.lost) at(0.435, () => play('hit'));
    at(0.69, () => {
      $('result').textContent =
        (e.taken ? 'Gebiet erobert' : e.kills === e.right ? 'Gebiet verwaist' : 'Abwehr hält') +
        (e.revive >= 0 ? ' · Rückkehr zur Burg' : '');
    });
    at(1, done);
  }
  $('book').addEventListener('close', bot);
  function modal(title, html) {
    clearTimeout(timer);
    $('book').innerHTML = btn('close', '×', 'close') + '<h2>' + title + '</h2>' + html;
    $('book').scrollTop = 0;
    if (!$('book').open) $('book').showModal();
  }
  function rules() {
    modal(
      'Der Rat der Sechs',
      `<p>Am Ende einer Runde mit mindestens ${K.target} Splittern oder nach Runde 8 gewinnt das reichste Volk. Bei Gleichstand zählen zuerst Gebiete, dann Truppen. Bei völligem Gleichstand teilt ihr den Sieg.</p>
<h3>Die Krone schmieden</h3><p>Je drei Gebiete geben 1 ◆. Jeder Schrein mit blauem Kristall gibt 1 ◆ zusätzlich, der Thron in der Mitte 2 ◆. Alle erhalten ihre Splitter nach der gesamten Runde. Der Startplatz wandert dann einen Sitz weiter.</p>
<h3>Dein Zug</h3><p>Wähle ein eigenes Gebiet. Setze dort deine drei kostenlosen Rekruten ein. Verteile sie bei Platzmangel weiter, bis zu 20 pro Gebiet. Unbenutzte Rekruten verfallen. Du hast drei Befehle, im Duell beim allerersten Zug zwei. Wer im Duell als Zweites zieht, beginnt dafür mit zwei Splittern.</p>
<p>Ein Marsch oder Angriff kostet einen Befehl. Wähle ein goldenes Ziel und stelle die Truppenzahl ein. Eine Wache bleibt zurück. Die Heimatburgen der Mitspieler sind geschützt. Einmal pro Zug kannst du für einen Befehl befestigen. Das blockt einen Treffer pro Schlacht.</p>
<h3>Symbolwürfel</h3><p>Bis zu vier Angreifer und drei Verteidiger würfeln je einmal. ⚔ und ➶ treffen, ⛨ blockt. ♛ gibt einen Block und beim Angriff zusätzlich einen Treffer. Zwei ⚑ ergeben einen Block und im Angriff einen Treffer. Ab zwei ☠ verliert die eigene Seite zusätzlich eine Einheit.</p>
<h3>Angriff und geheime Abwehr</h3><p>Sturm bringt einen Treffer. Flanke umgeht einen Block. Belagerung zerstört die Befestigung vor dem Wurf. Flanke und Belagerung geben außerdem einen Block gegen Gegenangriffe.</p>
<p>Lege zum Zugende eine verdeckte Abwehr fest. Der erste Befehl und neutrale Wachen sind zufällig. Schildwall kontert Sturm, Hinterhalt kontert Flanke, Ausfall kontert Belagerung. Ein Konter blockt einen Treffer. Hinterhalt trifft beim Konter zusätzlich, Ausfall immer.</p>
<p>Verluste gelten gleichzeitig. Sind alle Verteidiger besiegt, rücken die Überlebenden ein. Sonst bleiben die Truppen auf ihren Seiten. Du kannst erneut angreifen.</p>
<h3>Die Völker</h3>` +
        F.map((f, i) => '<p>' + seal(i) + ' <b>' + f[0] + '</b> · ' + f[3] + '</p>').join('') +
        '<hr><p>Ziehen dreht den Tisch, das Mausrad zoomt. „Kurz“ verkürzt die Schlachten. Über „Tisch“ setzt du die Ansicht zurück.</p>',
    );
  }
  document.onclick = async (e) => {
    const b = e.target.closest('button[data-do]');
    if (!b) return;
    const v = b.dataset.do;
    if (v === 'close') return $('book').close();
    if (v.startsWith('train')) return train(+v[5]);
    if (v.startsWith('guess')) return train(+v[5], +v[6]);
    if (v === 'guide') return guide();
    if (v.startsWith('report')) return report(+v.slice(6));
    if (v === 'rules') return rules();
    if (v === 'music') {
      music = !music;
      if (music) play('hall');
      else audio.hall.pause();
      controls();
      return;
    }
    if (v === 'sound') {
      muted = !muted;
      volumes();
      controls();
      return;
    }
    if (v === 'fast') {
      quick = !quick;
      controls();
      return;
    }
    if (v === 'invite') {
      const url = new URL(parent.location.href);
      url.searchParams.set('room', room.code);
      try {
        await navigator.clipboard.writeText(url.href);
        b.textContent = 'Kopiert';
      } catch {
        modal('Einladung', '<p style="word-break:break-all">' + esc(url.href) + '</p>');
      }
      return;
    }
    if (v === 'log')
      return modal(
        'Chronik',
        (reports.length
          ? '<h3>Würfe nachlesen</h3>' +
            reports
              .map(({ e, name, turn }, j) =>
                btn(
                  'report' + j,
                  'R' + turn + ' · ' + K.map[e.to].name + ' · ' + name[0] + ' −' + e.lost + ' / ' + name[1] + ' −' + e.kills,
                  'entry',
                ),
              )
              .join('') +
            '<hr>'
          : '') + s.log.map((l) => '<p>' + esc(l) + '</p>').join(''),
      );
    if (v === 'exit')
      return modal(
        'Partie verlassen?',
        (offline ? '<p>Die laufende Partie geht verloren.</p>' : '<p>Du verlässt den Tisch.</p>') +
          btn('leave', 'Verlassen', 'primary'),
      );
    if (v === 'leave') {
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
      render();
      return;
    }
    if (v === 'in' || v === 'out') return scene.scale(v === 'in' ? 0.84 : 1.2);
    if (v === 'skip') return done();
    if (!mine()) return;
    if (v === 'cancel') {
      to = -1;
      render();
      return;
    }
    if (v === 'end')
      return modal(
        'Geheime Abwehr',
        '<p>Noch ' +
          s.ap +
          ' Befehle und ' +
          s.pool +
          ' Rekruten. Nicht genutzte verfallen. Wähle deine Abwehr bis zum nächsten Zug.</p>' +
          K.guards
            .map(
              (g, i) =>
                '<p>' +
                btn('g' + i, g, i === guard ? 'on' : '') +
                ' · kontert ' +
                K.tactics[i] +
                ['', ' · Konter trifft', ' · immer +1 Treffer'][i] +
                '</p>',
            )
            .join(''),
      );
    if (/^g\d$/.test(v)) {
      $('book').close();
      send('action', { seq: s.seq, type: 'end', plan: +v.slice(1) });
      return;
    }
    if (['fort', 'recruit', 'march'].includes(v)) send('action', { seq: s.seq, type: v, from: sel, to, n, plan });
  };
  if (offline) sync(room);
  else {
    addEventListener('message', (e) => {
      if (e.source === parent && e.origin === location.origin && e.data?.kr === 'sync') sync(e.data);
    });
    post('drawn');
  }
};
