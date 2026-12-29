// The rulebook: big and readable, with a picture for every rule.
window.realmTome = function (K, train) {
  const { num, pic } = window.realmLook;
  const isles = K.bridges.length > 0;
  const F = K.factions, chapters = ['Anfang', 'Ziel', 'Dein Zug', 'Länder', 'Ausbau', 'Angriff', 'Würfel', 'Taktik', 'Beispiel', 'Kronenfels', 'Häuser', ...(isles ? ['Inseln'] : [])];
  const fig = (n, cls, alt) => '<figure class="' + cls + '">' + pic(n, '', alt) + '</figure>';
  let coin = 'i-splitter';
  const worth = (img, text, n, sub = '') => '<li>' + pic(img) + '<span><b>' + text + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span><em>+' + n + pic(coin) + '</em></li>';
  const step = (n, img, title, text) => '<li><i class="nr">' + num(n, 24) + '</i>' + pic(img) + '<span><b>' + title + '</b><small>' + text + '</small></span></li>';
  const place = (img, title, text) => '<li>' + pic(img) + '<span><b>' + title + '</b><small>' + text + '</small></span></li>';
  const face = (i, name, a, d) => '<tr><th>' + pic('i-w' + i) + pic('i-v' + i) + '<b>' + name + '</b></th><td>' + a + '</td><td>' + d + '</td></tr>';
  const versus = (a, an, at, d, dn, dt) => '<div class="versus"><div>' + pic(a) + '<b>' + an + '</b><small>' + at + '</small></div><i>wird gekontert von</i><div class="def">' + pic(d) + '<b>' + dn + '</b><small>' + dt + '</small></div></div>';
  const house = (f, text) => '<li style="--cloth:var(--cloth' + f + ')"><div>' + pic('p' + f, '', F[f][0]) + '</div><span><b>' + F[f][0] + '</b><i>' + F[f][2] + '</i><small>' + text + '</small></span></li>';
  const row = (side, dice) => '<div class="roll">' + dice.map((i) => pic('i-' + side + i)).join('') + '</div>';
  // war: the conquest, where nobody counts splinters
  const write = (war) => [
    ['<div class="cover">' + fig('gruppe', 'full', 'Die sechs Häuser') + '<h1>Die zersplitterte Krone</h1><p>Sechs Häuser. ' + (isles ? 'Sieben Inseln' : 'Eine Insel') + '. Ein Thron.</p></div>',
      '<h2>Worum es geht</h2><p class="lead">' + (war ? 'Die Krone ist zerbrochen. Sie gehört dem Haus, das alle anderen besiegt.' : 'Die Krone ist zerbrochen. Wer genug Splitter sammelt, setzt sie sich wieder auf.') + '</p><p>Du eroberst Länder, baust Burgen und Städte und kämpfst mit Würfeln und geheimen Plänen gegen die anderen Häuser.</p><p>Am Anfang würfelt jedes Haus. Der höchste Wurf beginnt.</p><ol class="toc">' + chapters.slice(1).map((c, i) => '<li><button data-page="' + (i + 1) + '">' + pic(['i-krone', 'i-befehl', 'i-wald', 'i-burg', 'i-angriff', 'i-w3', 'i-sturm', 'i-v1', 'i-thron', 'i-schildwall', 'i-hafen'][i]) + '<b>' + c + '</b></button></li>').join('') + '</ol>'],
    war
      ? ['<h2>So gewinnst du</h2>' + fig('k-karte', 'wide', 'Die Insel') + '<div class="goals"><div>' + pic('i-krone') + '<p>Ihr spielt <b>Eroberung</b>. Wer als Letzter noch Land hat, gewinnt sofort.</p></div><div>' + pic('i-festung') + '<p>Wer <b>kein Land</b> mehr hat, scheidet aus. Freie Länder musst du nicht einnehmen.</p></div></div><p class="note">Splitter gibt es hier nicht. In den Ruinen liegen immer Truppen.</p>',
        '<h2>Was Rekruten bringt</h2><p>Dafür bekommst du in jedem deiner Züge zusätzliche Truppen.</p><ul class="worth">' + ((coin = 'i-rekrut'), worth('i-ebene', 'Je 3 Länder', 1, 'Egal welche')) + worth('i-schrein', 'Schrein', 1) + worth('i-stadt', 'Stadt', 1, 'Zusätzlich zum Dorf') + worth('i-thron', 'Kronenfels', 4, 'Und 1 für jede eroberte Burg') + '</ul><div class="extra"><h3>Nur in der Eroberung</h3><div>' + pic('i-marsch') + '<p>Nimmst du einem Haus ein Land ab, bekommst du den Befehl zurück.</p></div><div>' + pic('i-angriff') + '<p>Je 5 Truppen kostet jeder Treffer eine Truppe mehr.</p></div></div>']
      : ['<h2>So gewinnst du</h2>' + fig('k-karte', 'wide', 'Die Insel') + '<div class="goals"><div>' + pic('i-krone') + '<p><b>' + K.target + ' Splitter</b> beenden die Partie. Gezählt wird immer erst am Ende der Runde.</p></div><div>' + pic('i-festung') + '<p>Wer <b>kein Land</b> mehr hat, scheidet aus. Der Letzte, der noch Land hat, gewinnt sofort.</p></div></div><p class="note">Eine letzte Runde gibt es nicht. Haben mehrere genug, gewinnt, wer mehr hat. Danach zählen Länder und Truppen.</p>',
      '<h2>Woher die Splitter kommen</h2><p>Am Ende jeder Runde bekommen alle Splitter für das, was sie gerade besitzen.</p><ul class="worth">' + ((coin = 'i-splitter'), worth('i-ebene', 'Je 3 Länder', 1, 'Egal welche')) + worth('i-schrein', 'Schrein', 1) + worth('i-stadt', 'Stadt', 1, 'Ein befestigtes Dorf') + worth('i-festung', 'Eroberte Burg', 1, 'Leer oder einem Gegner abgenommen') + worth('i-thron', 'Kronenfels', 4, 'Der Thron in der Mitte') + '</ul>'],
    ['<h2>Dein Zug</h2><ol class="steps">' + step(1, 'i-rekrut', 'Rekruten verteilen', 'Du bekommst 3 Truppen und stellst sie in deine Länder.') + step(2, 'i-befehl', 'Befehle geben', 'Du hast 3 Befehle zum Angreifen und Bauen. Einmal darfst du gratis verschieben.') + step(3, 'i-schildwall', 'Abwehr wählen', 'Zum Schluss legst du geheim fest, wie sich deine Länder wehren.') + '</ol>' + fig('k-burg', 'wide', 'Eine Burg') + '<p class="note">In einem Land stehen höchstens ' + K.maxMen + ' Truppen.</p>',
      '<h2>Was du tun kannst</h2><ul class="orders3 four"><li>' + pic('i-angriff') + '<span><b>Angreifen</b><small>1 Befehl. Zieh ins Nachbarland und würfle. Eine Truppe bleibt immer als Wache zurück.</small></span></li><li>' + pic('i-burg') + '<span><b>Befestigen</b><small>1 Befehl, einmal je Zug. Mauern geben der Abwehr einen Block.</small></span></li><li>' + pic('i-stadt') + '<span><b>Ausbauen</b><small>Statt zu befestigen: Dörfer, Minen, Häfen und Burgen werden besser. Das kostet zusätzlich Truppen.</small></span></li><li>' + pic('i-marsch') + '<span><b>Verschieben</b><small>Einmal je Zug gratis, so weit deine Länder zusammenhängen. Danach 1 Befehl und nur ins Nachbarland.</small></span></li></ul><div class="extra"><h3>Mehr Rekruten</h3><div>' + pic('i-dorf') + '<p>+1, wenn du ein Dorf hast</p></div><div>' + pic('i-ebene') + '<p>+1, wenn du eine Ebene hast</p></div><div>' + pic('i-mine') + '<p>+1 für jede Mine</p></div></div>'],
    ['<h2>Die Länder</h2><ul class="places five">' + place('i-ebene', 'Ebene', 'Ein Rekrut mehr je Zug. Nur die erste zählt.') + place('i-dorf', 'Dorf', 'Ein Rekrut mehr je Zug. Nur das erste zählt.') + place('i-stadt', 'Stadt', 'Ein ausgebautes Dorf. ' + (war ? 'Noch ein Rekrut mehr je Zug.' : 'Bringt jede Runde einen Splitter.')) + place('i-wald', 'Wald', 'Befestigen kostet hier keinen Befehl.') + place('i-berg', 'Berg', 'Blockt in der Abwehr einen Treffer mehr.') + '</ul><p class="note">In freien Ländern steht 1 Truppe, in manchen stehen 2.</p>',
      '<ul class="places top five">' + place('i-mine', 'Mine', 'Ein Rekrut mehr je Zug, und jede Mine zählt. Ausbaubar.') + place('i-hafen', 'Hafen', 'Schiffe bringen dich in jeden anderen Hafen, zuerst mit ' + K.berths[0] + ' Truppen. Ausbaubar.') + place('i-ruine', 'Ruine', '3 Wachen. Wer sie zuerst erobert, findet ' + (war ? 'bis zu 3 Truppen.' : '2 Splitter oder bis zu 3 Truppen.')) + place('i-schrein', 'Schrein', (war ? 'Ein Rekrut mehr je Zug. ' : 'Ein Splitter je Runde. ') + (isles ? 'Die' : 'Zwei') + ' Tempelritter würfeln immer mit ' + K.shrineDice + ' Würfeln.') + place('i-festung', 'Burg', 'Heimatburgen sind erst ab Runde ' + K.homesOpen + ' angreifbar. Verlierst du deine, kannst du sie zurückholen. In einer Burg ohne Spieler stehen ' + K.capitalGuards + ' Wachen.') + '</ul><p class="note">' + (isles ? 'Die Länder der Mitte gehören den Tempelrittern. Mehr dazu im Kapitel Inseln.' : 'In der Lobby gibt es noch eine zweite, größere Karte: die sieben Inseln.') + '</p>'],
    ['<h2>Orte ausbauen</h2><p class="lead">Jeder Ausbau kostet 1 Befehl und Truppen, die dort bleiben. Einmal je Zug.</p><ul class="orders3"><li>' + pic('i-stadt') + '<span><b>Dorf wird Stadt</b><small>' + K.cityMen + ' Truppen. ' + (war ? 'Ein Rekrut mehr je Zug.' : 'Bringt jede Runde einen Splitter.') + '</small></span></li><li>' + pic('i-mine') + '<span><b>Mine, 3 Stufen</b><small>Je ' + K.siteMen + ' Truppen. Jede Stufe bringt einen Rekruten mehr je Zug.</small></span></li><li>' + pic('i-hafen') + '<span><b>Hafen, 3 Stufen</b><small>Je ' + K.siteMen + ' Truppen. Auf ein Schiff passen ' + K.berths[1] + ', dann ' + K.berths[2] + ' statt ' + K.berths[0] + ' Truppen, zuletzt eine ganze Armee.</small></span></li></ul><p class="note">Wer einen Ort erobert, übernimmt ihn eine Stufe niedriger. Eine Stadt wird wieder zum Dorf.</p>',
      '<h2>Die Burg, 5 Stufen</h2><ol class="steps">' + [['Vorwerk', 'i-burg'], ['Kaserne', 'i-rekrut'], ['Ecktürme', 'i-burg'], ['Waffenhof', 'i-rekrut'], ['Königsfeste', 'i-burg']].map(([name, img], k) => step(k + 1, img, name, k + 2 + ' Truppen. ' + (k % 2 ? 'Ein Rekrut mehr je Zug.' : 'Ein Block mehr in der Abwehr.'))).join('') + '</ol><p class="note">Belagerung hebt bis zu zwei dieser Blocks auf.</p>'],
    [fig('schlacht', 'tall', 'Ritter gegen Ork') + '<h3 class="center">Zwei Heere, ein Wurf</h3><p class="center">Jeder Angriff ist genau ein Wurf. Danach kannst du mit dem nächsten Befehl nachsetzen.</p>',
      '<h2>So läuft ein Angriff</h2><ol class="steps">' + step(1, 'i-rekrut', 'Truppen und Taktik', 'Wähle, wie viele angreifen und mit welcher Taktik.') + step(2, 'i-w0', 'Würfeln', 'Angriff: ein Würfel je Truppe, höchstens 4. Abwehr: höchstens 3.') + step(3, 'i-v1', 'Treffer gegen Blocks', 'Jeder Treffer ohne Block kostet die Abwehr eine Truppe' + (war ? ', bei großen Heeren mehr.' : '.')) + step(4, 'i-angriff', 'Gegenschlag', 'Beide Seiten schlagen im selben Moment zu. Schwerter und Pfeile der Abwehr treffen dich also auch dann, wenn sie fällt.') + step(5, 'i-marsch', 'Einziehen', 'Fällt die letzte Wache, ziehen deine Überlebenden ein. Lebt keiner mehr, steht das Land leer.') + '</ol>'],
    ['<h2>Was die Würfel zeigen</h2><table><thead><tr><th></th><th>' + pic('i-angriff') + 'Angriff</th><th>' + pic('i-schildwall') + 'Abwehr</th></tr></thead><tbody>' + face(0, 'Schwerter', '1 Treffer', '1 Gegenschlag') + face(2, 'Pfeil', '1 Treffer', '1 Gegenschlag') + face(1, 'Schild', 'schützt vor 1 Gegenschlag', '1 Block') + '</tbody></table><p class="note">Gold greift an, Türkis verteidigt.</p>' + '<button class="drill" data-train>' + pic('i-w3') + '<b>Würfel üben</b></button>',
      '<h2>Die besonderen Seiten</h2><table><tbody>' + face(3, 'Krone', '1 Treffer und 1 Schutz', '1 Block') + face(4, 'Banner', 'zwei Banner: 1 Treffer und 1 Schutz', 'zwei Banner: 1 Block') + face(5, 'Schädel', 'ab zwei: du verlierst 1 Truppe', 'ab zwei: 1 Verteidiger fällt') + '</tbody></table><div class="hint">' + pic('i-w4') + pic('i-w4') + '<p>Ein einzelnes Banner bewirkt nichts. Erst das Paar zählt.</p></div>'],
    ['<h2>Taktik gegen Abwehr</h2><p>Du siehst nie, welche Abwehr dich erwartet. Triffst du auf den passenden Konter, blockt die Abwehr einen Treffer mehr.</p>' + versus('i-sturm', 'Sturm', '+1 Treffer', 'i-schildwall', 'Schildwall', '+1 Block') + versus('i-flanke', 'Flanke', 'umgeht 1 Block', 'i-hinterhalt', 'Hinterhalt', '+1 Block, +1 Gegenschlag') + versus('i-belagerung', 'Belagerung', 'bricht die Mauern', 'i-ausfall', 'Ausfall', '+1 Block'),
      '<h2>Wann was hilft</h2><ul class="orders3"><li>' + pic('i-sturm') + '<span><b>Sturm</b><small>Der härteste Schlag. Dafür fehlt dir der eine Schutz, den die anderen Taktiken mitbringen.</small></span></li><li>' + pic('i-flanke') + '<span><b>Flanke</b><small>Gut gegen Berge und Mauern: Ein Block fällt weg.</small></span></li><li>' + pic('i-belagerung') + '<span><b>Belagerung</b><small>Befestigungen zählen nicht und sind danach zerstört.</small></span></li><li>' + pic('i-ausfall') + '<span><b>Ausfall als Abwehr</b><small>Schlägt immer einmal mehr zu, egal womit du angegriffen wirst.</small></span></li></ul>'],
    ['<h2>Ein Kampf zum Mitrechnen</h2><p class="lead">4 Ritter stürmen einen Wald mit 2 Orks.</p><div class="sum"><h3>Der Angriff würfelt</h3>' + row('w', [0, 0, 2, 3, 1]) + '<p>Menschen bekommen beim ersten Angriff im Zug einen fünften Würfel.</p><div class="calc"><span>' + num(4, 30) + 'aus Würfeln</span><i>+</i><span>' + num(1, 30) + 'für Sturm</span><i>=</i><strong>' + num(5, 44) + 'Treffer</strong></div></div><div class="sum def"><h3>Die Abwehr würfelt</h3>' + row('v', [1, 0]) + '<div class="calc"><span>' + num(1, 30) + 'Block</span><i>und</i><span>' + num(1, 30) + 'Gegenschlag</span></div><p>Ihre geheime Abwehr war Hinterhalt. Gegen Sturm hilft sie nicht.</p></div>',
      '<h2>Das Ergebnis</h2>' + fig('f0', 'hero', 'Ritter') + '<ul class="result"><li>' + pic('p3') + '<span><b>5 Treffer, 1 Block</b><small>4 Treffer kommen durch. Beide Orks fallen.</small></span></li><li>' + pic('p0') + '<span><b>1 Gegenschlag, 2 Schutz</b><small>Krone und Schild fangen ihn ab. Kein Ritter fällt.</small></span></li><li>' + pic('i-wald') + '<span><b>Der Wald gehört dir</b><small>Alle 4 Ritter ziehen ein.</small></span></li></ul>'],
    [fig('k-thron', 'tall', 'Kronenfels') + '<h3 class="center">Kronenfels</h3><p class="center">Der Thron bringt ' + (war ? '4 Rekruten je Zug' : '4 Splitter je Runde') + ', mehr als jedes andere Land.</p>',
      '<h2>Den Thron erobern</h2><ul class="orders3"><li>' + pic('p8') + '<span><b>Die Himmelsgarde</b><small>' + K.throneMen + ' Wächter. Sie würfeln mit 5 Würfeln, schlagen einmal mehr zu und bekommen jede Runde 2 neue Männer.</small></span></li><li>' + pic('i-burg') + '<span><b>Hohe Mauern</b><small>Kronenfels blockt immer einen Treffer mehr, egal wem es gehört.</small></span></li><li>' + pic('i-belagerung') + '<span><b>Mit vielen kommen</b><small>Gegen die Himmelsgarde bringen je 4 Angreifer einen Treffer extra, höchstens 3.</small></span></li><li>' + pic('i-thron') + '<span><b>Zwei Runden Schutz</b><small>Nach der Eroberung kann dich dort bis zum Ende der übernächsten Runde niemand angreifen.</small></span></li></ul>'],
    ['<h2>Die sechs Häuser</h2><ul class="houses6">' + house(0, 'Ein Rekrut mehr je Zug. Beim ersten Angriff im Zug ab 3 Angreifern ein Würfel mehr.') + house(1, 'In Wäldern und an Schreinen: 2 Angriffswürfel mehr und 1 Block mehr.') + house(2, isles ? 'Befestigen kostet keinen Befehl. Einmal je Zug.' : 'Befestigen und Ausbauen kosten keinen Befehl. Einmal je Zug.') + '</ul>',
      '<ul class="houses6 top">' + house(3, 'Beim ersten Angriff im Zug ein Treffer mehr.') + house(4, 'Nach eigenen Verlusten kehrt mit Glück (1 zu 3) ein Krieger in die Burg zurück.') + house(5, 'Fliegen für zwei Befehle über einen Berg hinweg.') + '</ul>'],
    ...(isles
      ? [['<h2>Die sieben Inseln</h2><p class="lead">Jedes Haus hat eine eigene Insel mit 9 Ländern. In der Mitte liegt das Land der weißen Ritter.</p><ul class="places top">' + place('i-bruecke', 'Eine Brücke', 'Von jeder Insel führt genau eine Brücke in die Mitte. Einen anderen Weg zu Fuß gibt es nicht.') + place('i-hafen', 'Ein Hafen', 'Zu den anderen Inseln kommst du nur mit dem Schiff, von Hafen zu Hafen. Auch die anderen landen dort bei dir.') + place('i-festung', 'Inseln ohne Haus', 'Spielt ein Haus nicht mit, bewachen freie Wachen seine Insel und ' + K.capitalGuards + ' davon die Burg.') + '</ul>',
          '<h2>Die weißen Ritter</h2><ul class="places top">' + place('p7', 'Tempelritter', 'Sie halten alle 36 Länder um den Thron: 4 Ritter am Ufer, dahinter 6 und rund um Kronenfels 8. Sie würfeln immer mit ' + K.shrineDice + ' Würfeln.') + place('i-rekrut', 'Sie rücken nach', 'Jede Runde kommt in jedes ihrer Länder ein Ritter dazu, bis es wieder voll ist. Auch in ein leeres nebenan.') + place('i-schildwall', 'Sie greifen nie an', 'Die Ritter verteidigen nur. Was du ihnen abnimmst, gehört dir.') + place('i-schrein', 'Darum lohnt es sich', 'Alle 6 Schreine und der Thron liegen in der Mitte.') + '</ul>']]
      : []),
  ];
  let mode = false, spreads = write(mode), at = 0, busy = null;
  const root = document.getElementById('tome');
  root.tabIndex = -1;
  root.innerHTML = '<div class="book"><nav>' + chapters.map((c, i) => '<button data-page="' + i + '">' + c + '</button>').join('') + '</nav><button class="shut" data-shut aria-label="Schließen">×</button><div class="leaves"><article class="left"></article><article class="right"></article></div><button class="prev" data-by="-1" aria-label="Zurückblättern"></button><button class="next" data-by="1" aria-label="Weiterblättern"></button></div>';
  const $ = (q) => root.querySelector(q), left = $('.left'), right = $('.right'), wrap = (html, n) => '<div class="in">' + html + '</div><small class="folio">' + n + '</small>';
  const put = (el, i, k) => (el.innerHTML = wrap(spreads[i][k], i * 2 + k + 1));
  function marks() { root.querySelectorAll('nav button').forEach((b, i) => b.classList.toggle('on', i === at)); $('.prev').hidden = at === 0; $('.next').hidden = at === spreads.length - 1; }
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
  async function openTome(i = 0, war = false) {
    if (mode !== !!war) spreads = write((mode = !!war));
    busy?.(); leaving?.cancel(); leaving = null;
    at = Math.max(0, i); put(left, at, 0); put(right, at, 1); marks();
    root.hidden = false; root.focus({ preventScroll: true });
    const veil = root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
    if (calm()) return;
    veil.pause();
    const lid = document.createElement('div'), moves = [];
    lid.className = 'lid';
    lid.innerHTML = '<div class="front">' + pic('i-krone') + '<b>Die zersplitterte Krone</b></div><div class="back"><article class="left">' + wrap(spreads[at][0], at * 2 + 1) + '</article></div>';
    book.classList.add('closed'); $('.leaves').append(lid);
    const done = () => { busy = null; for (const a of moves) a.cancel(); lid.remove(); book.classList.remove('closed'); };
    busy = done;
    // the pictures of the first pages are ready before anything moves, or it would stutter
    await Promise.race([Promise.all([...root.querySelectorAll('article img, .front img')].map((v) => v.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 350))]);
    veil.play();
    if (busy !== done || root.hidden) return;
    const swing = { duration: 820, delay: 130, easing: 'cubic-bezier(.6,.04,.2,1)', fill: 'both' };
    moves.push(book.animate([{ transform: 'translateX(-25%) translateY(26px) scale(.9)' }, { transform: 'none' }], swing), lid.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], swing));
    moves[1].onfinish = () => busy === done && done();
  }
  const shut = () => { if (root.hidden || leaving) return; leaving = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 190, easing: 'ease-out', fill: 'forwards' }); leaving.onfinish = () => { busy?.(); root.hidden = true; leaving.cancel(); leaving = null; }; };
  root.addEventListener('click', (e) => { e.stopPropagation(); if (dragged) return; if (e.target === root) return shut(); const b = e.target.closest('button'); if (!b) return; if ('train' in b.dataset) { shut(); train(); } else if ('shut' in b.dataset) shut(); else if (b.dataset.by) go(at + +b.dataset.by); else go(+b.dataset.page); });
  for (const t of ['pointerdown', 'pointermove', 'wheel']) root.addEventListener(t, (e) => e.stopPropagation());
  addEventListener('keydown', (e) => { if (root.hidden) return; e.stopImmediatePropagation(); if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase(), way = key === 'd' || key === 'arrowright' ? 1 : key === 'a' || key === 'arrowleft' ? -1 : 0;
    if (key === 'escape') { e.preventDefault(); shut(); }
    // a key held down turns page after page, one at a time
    if (way && !grip && !(e.repeat && busy)) go(at + way, 420);
  }, true);
  return { open: openTome, get shown() { return !root.hidden; } };
};
