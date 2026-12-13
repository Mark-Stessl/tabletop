import { guestName } from '../../scene/pecunia/guests';
import { Mark, Laurel } from './Emblems';
import { lazy, Suspense, useState, useRef, useEffect } from 'react';
import { pecunia as P, type FbSeat, type RoomInfo } from '@tabletop/shared';
import { toast } from 'sonner';
import NumberFlow from '@number-flow/react';
import { SceneBoundary } from '../LazyScene';
import { copyText, HostChip } from '../common';
import { roomLink } from '../../net/session';
import { play, useVolumes, setVolume } from '../../audio/sound';
import { DetailView, Victory, type Detail } from './Details';
import { splash, tavernMusic, cue, courtyard, readRoomLevel } from './audio';
import { Opening } from './Opening';
import { Hand, reason } from './Actions';
import { Rules } from './Rules';
import './pecunia.css';
import './forum.css';

const Table = lazy(() => import('../../scene/pecunia/Table'));
interface Props {
  room: RoomInfo;
  seats: FbSeat[];
  game: P.View | null;
  myId: string | null;
  host: boolean;
  hostTab: boolean;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onStart: () => void;
  onLeave: () => void;
  onAction: (a: P.Action) => void;
}
const phase = {
  roll: 'Startwurf',
  setup: 'Startplätze belegen',
  tick: 'Rundenmarker entfernen',
  pay: 'Sesterzen kassieren',
  seat: 'Latrine besetzen',
  gameOver: 'Spielende',
};
const colors = ['#ec5142', '#559bed', '#80b654', '#b17dcf', '#e6cbaa', '#eda12e'];
export function PecuniaScreen({
  room,
  seats,
  game: g,
  myId,
  host,
  hostTab,
  onAdd,
  onRemove,
  onStart,
  onLeave,
  onAction,
}: Props) {
  const [detail, show] = useState<Detail | null>(null);
  const [level, setLevel] = useState(readRoomLevel);
  const me = Math.max(0, g?.players.findIndex((p) => p.id === myId) ?? 0);
  const [watch, setWatch] = useState<number | null>(null),
    [top, setTop] = useState(false),
    [reset, setReset] = useState(0);
  const [handPeek, setHandPeek] = useState<P.Trick>();
  const [panel, setPanel] = useState(''),
    [list, setList] = useState(false),
    [compact, setCompact] = useState(() => matchMedia('(max-width: 820px), (max-height: 540px)').matches);
  useEffect(() => {
    const mq = matchMedia('(max-width: 820px), (max-height: 540px)');
    const onSize = () => setCompact(mq.matches);
    mq.addEventListener('change', onSize);
    return () => mq.removeEventListener('change', onSize);
  }, []);
  const [choice, setChoice] = useState<{ seq: number; card?: P.Trick; ids: string[] } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    vol = useVolumes();
  const focus = watch ?? me,
    mine = g?.current === me,
    over = g?.phase === 'gameOver',
    cur = g?.players[g.current];
  const picked = choice && choice.seq === g?.seq ? choice : null;
  const ids = picked?.ids ?? [],
    card = picked?.card;
  const options = g?.choices.filter((o) => o.card === card && ids.every((v, i) => v === o.targets[i])) ?? [];
  const high = Array.from(new Set(options.map((o) => o.targets[ids.length]).filter(Boolean)));
  const main = options.find((o) => !o.targets.length);
  const leaving = cur?.seats.flat().filter((a) => !a.left) ?? [];
  const amount = leaving.length ? leaving.reduce((sum, a) => sum + a.fee, cur?.tips ?? 0) : 0;
  const setup = g?.phase === 'setup';
  const firstGuest =
    card === 'swap' && ids.length
      ? g?.players.flatMap((p) => p.queue).find((a) => 'g' + a.id === ids[0])
      : undefined;
  const instruction = () => {
    if (!g || !cur) return '';
    if (over) return phase.gameOver;
    if (!mine)
      return g.event in P.tricks
        ? P.tricks[g.event as P.Trick][0] + ' · ' + phase[g.phase]
        : g.event === 'coins' || g.event === 'seat' || (g.event === 'setup' && cur.queue.length === 1)
          ? g.log
          : phase[g.phase];
    if (card && options.length) {
      if (card === 'swap')
        return firstGuest
          ? '2/2 · Tausche ' + guestName(firstGuest) + ' mit einem Gast aus einer anderen Schlange.'
          : '1/2 · Wähle einen wartenden Gast.';
      if (card === 'back') return 'Wer soll ans Ende seiner Warteschlange?';
      if (card === 'front') return 'Wer soll in seiner Warteschlange nach vorne?';
      if (card === 'clean')
        return ids.length
          ? '2/2 · Wähle einen weiteren eigenen Sitzgast.'
          : '1/2 · Wähle einen eigenen Gast mit Marker.';
      if (card === 'fish') return 'Wähle einen sitzenden Gast bei einem Gegner.';
      if (card === 'haste') return 'Wähle einen eigenen Sitzgast mit Marker.';
    }
    if (card)
      return !options.length
        ? reason(card, g)
        : card === 'rumor'
          ? 'Wähle links einen Gegner.'
          : ids.length
            ? 'Wähle den zweiten markierten Gast.'
            : main
              ? 'Bestätige die Aktion oder wähle eine andere Karte.'
              : 'Wähle einen gold markierten Gast.';
    if (setup)
      return ids.length
        ? high.length > 1
          ? 'Wähle links oder rechts den goldenen Platz.'
          : high[0] === 's0'
            ? 'Setze den Gast links hin.'
            : 'Setze den Gast rechts hin.'
        : cur.queue.length === 2
          ? 'Wähle eine deiner beiden Startkarten.'
          : 'Wähle die zweite Startkarte.';
    if (g.phase === 'tick') return 'Gäste ohne Marker zahlen automatisch.';
    if (g.phase === 'pay')
      return amount
        ? leaving.length + (leaving.length === 1 ? ' Gast zahlt.' : ' Gäste zahlen.')
        : 'Noch kein Gast ist fertig.';
    if (ids.length) return 'Wähle einen goldenen Platz.';
    if (high.length)
      return main
        ? 'Optional eine Römerin dazusetzen oder ziehen.'
        : 'Wähle die erste Karte links in der Warteschlange.';
    return cur.seats.some((a) => !a.length)
      ? 'Kein passender Platz. Aktion spielen oder Karte ziehen.'
      : 'Alle Plätze belegt. Aktion spielen oder Karte ziehen.';
  };
  const buttonText =
    main?.key === 'pay'
      ? amount
        ? amount + ' HS kassieren'
        : 'Weiter zur Platzwahl'
      : main?.key === 'draw'
        ? 'Karte ziehen & Zug beenden'
        : main?.label;
  const home = () => {
    setTop(false);
    setWatch(null);
    setReset((r) => r + 1);
  };
  const inspect = (i: number) => {
    setWatch(i);
    setTop(false);
    setReset((r) => r + 1);
  };
  function move(key: string) {
    if (g && mine) {
      setChoice(null);
      onAction({ seq: g.seq, key });
    }
  }
  function select(id: string) {
    if (card && g && ids.includes(id)) {
      setChoice({ seq: g.seq, card, ids: [] });
      return;
    }
    const next = options.find((o) => o.targets[ids.length] === id);
    if (!next || !g) return;
    if (next.targets.length === ids.length + 1) move(next.key);
    else {
      cue('pickup');
      setChoice({ seq: g.seq, card, ids: [...ids, id] });
    }
  }
  useEffect(() => {
    if (card === 'rumor') setCompact(false);
  }, [card]);
  const active = !!g && !over;
  useEffect(() => {
    if (active) return courtyard(level);
  }, [active, level]);
  useEffect(() => {
    show(null);
    setHandPeek(undefined);
  }, [g?.seq, panel, top, focus, list]);
  useEffect(() => {
    if (active) return tavernMusic();
  }, [active]);
  useEffect(() => {
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  }, [panel]);
  useEffect(() => {
    if (!g || g.seq === 1) return;
    if (g.event === 'roll') {
      play(g.opening?.winner === me ? 'yourTurn' : 'place');
      return;
    }
    if (g.event === 'begin') {
      toast(g.log, { duration: 1800 });
      return;
    }
    if (mine && g.event === 'setup' && (g.phase === 'tick' || cur?.queue.length === 2)) play('yourTurn');
    cue(g.event);
    if (g.event === 'coins') {
      play('coins');
      if (Math.random() < 0.24) splash();
    } else if (!['seat', 'setup'].includes(g.event))
      play(g.event === 'draw' && mine ? 'yourTurn' : g.event === 'tick' ? 'place' : 'card');
    if (over) play('finish');
    if (!['seat', 'tick', 'draw', 'pay', 'setup'].includes(g.event)) toast(g.log, { duration: 2200 });
  }, [g?.seq]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (panel || e.repeat || e.ctrlKey || e.altKey || e.metaKey || !g) return;
      if (g.phase === 'roll') return;
      if (e.key === 'Escape' && list) {
        e.preventDefault();
        setList(false);
        return;
      }
      if (e.key.toLowerCase() === 'r') {
        home();
        setList(false);
        return;
      }
      if (e.key === 'Escape' && (detail || picked || handPeek)) {
        setHandPeek(undefined);
        setChoice(null);
        show(null);
        return;
      }
      if (e.key.toLowerCase() === 't') setTop((v) => !v);
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        home();
      }
      if (e.key === 'Escape') {
        setChoice(null);
        home();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [panel, g?.phase, detail, list, picked, handPeek]);
  const msg = async (t: string) => {
    if (await copyText(t)) toast.success('Kopiert');
    else toast.error(t);
  };
  const ledger = g && (
    <section className="pn-ledger" aria-label="Kartenliste">
      <header>
        <h2>Kartenliste</h2>
        {list && (
          <button aria-label="Kartenliste schließen" onClick={() => setList(false)}>
            Zurück zum Tisch　<kbd>Esc</kbd> ×
          </button>
        )}
      </header>
      {g.players.map((p, i) => (
        <div key={p.id}>
          <strong>
            {p.name} · {p.coins} HS
          </strong>
          <small>Sitzplätze</small>
          <div>
            {p.seats.map((slot, j) => (
              <span key={j}>
                {slot.map((a) => (
                  <button key={a.id} disabled={!high.includes('g' + a.id)} onClick={() => select('g' + a.id)}>
                    {a.group} · {a.left} Rd. · {a.fee} HS
                  </button>
                ))}
                {i === me && high.includes('s' + j) && (
                  <button onClick={() => select('s' + j)}>Platz {j + 1}</button>
                )}
              </span>
            ))}
          </div>
          <small>Warteschlange</small>
          <div>
            {p.queue.map((a) => (
              <button key={a.id} disabled={!high.includes('g' + a.id)} onClick={() => select('g' + a.id)}>
                {a.group} · {a.time} / {a.fee}
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
  return (
    <main
      className="pn"
      onPointerDownCapture={(e) => {
        if (
          !compact &&
          !(e.target as Element).closest('.pn-left') &&
          matchMedia('(max-width:820px),(max-height:540px)').matches
        )
          setCompact(true);
        if (!(e.target as Element).closest('.pn-examine')) show(null);
        if (!(e.target as Element).closest('.pn-raised,.pn-hand')) setHandPeek(undefined);
      }}
    >
      {!g ? (
        <section className="pn-lobby pn-brass">
          <small>ROMA · II – VI</small>
          <h1>Pecunia non olet</h1>
          <p>Geld stinkt nicht</p>
          <button onClick={() => msg(room.code)}>Raumcode {room.code}</button>{' '}
          <button onClick={() => msg(roomLink(room.code))}>Link kopieren</button>
          {seats.map((s) => (
            <div key={s.id}>
              {s.name}
              {s.id === myId ? ' · Du' : ''}
              {host && s.id !== myId && (
                <button aria-label={s.name + ' entfernen'} onClick={() => onRemove(s.id)}>
                  ×
                </button>
              )}
            </div>
          ))}
          {host ? (
            <>
              <button disabled={seats.length >= 6} onClick={onAdd}>
                Bot hinzufügen
              </button>{' '}
              <button className="pn-gold" disabled={seats.length < 2} onClick={onStart}>
                Spiel beginnen
              </button>
            </>
          ) : (
            <p>Warte auf den Host …</p>
          )}
          <footer>
            <button onClick={() => setPanel('rules')}>Regelbuch</button>{' '}
            <button onClick={onLeave}>Verlassen</button>
          </footer>
          {hostTab && <HostChip />}
        </section>
      ) : (
        <>
          <SceneBoundary fallback={ledger}>
            <Suspense fallback={<div className="pn-lobby">Taverne wird geöffnet …</div>}>
              <Table
                {...{
                  game: g,
                  me,
                  focus,
                  top,
                  reset,
                  inspect,
                  select,
                  peek: show,
                  action: card,
                  high,
                  picked: ids,
                }}
              />
            </Suspense>
          </SceneBoundary>
          {detail && !over && !panel && <DetailView value={detail} close={() => show(null)} />}
          {list && ledger}
          <aside className="pn-left" data-fold={compact}>
            <div className="pn-brass">
              <button
                className="pn-row pn-roster"
                aria-label={'Spieler · ' + g.players[me].coins + ' von ' + g.target + ' Sesterzen'}
                aria-expanded={!compact}
                onClick={() => setCompact(!compact)}
              >
                <Mark name="users" />
                <span>Spieler</span>
                <b>Ziel {g.target}</b>
                {compact && (
                  <output className="pn-tally" aria-label="Dein Stand">
                    <em className="pn-coin" aria-hidden="true">
                      S
                    </em>
                    {g.players[me].coins} / {g.target}
                  </output>
                )}
              </button>
              {g.players.map((p, i) =>
                compact && i !== g.current ? null : (
                  <button
                    className="pn-row"
                    key={p.id}
                    title={p.cards + ' Aktionskarten · ' + p.tips + ' Trinkgeld'}
                    aria-current={i === g.current}
                    data-hot={
                      high.includes('p' + i) || !!(card && p.queue.some((a) => high.includes('g' + a.id)))
                    }
                    onClick={() => {
                      high.includes('p' + i) ? select('p' + i) : inspect(i);
                      if (matchMedia('(max-width:820px),(max-height:540px)').matches) setCompact(true);
                    }}
                  >
                    <i style={{ background: colors[i] }} />
                    <span>
                      {p.name}
                      {i === me ? ' (Du)' : ''}
                    </span>
                    <b>
                      <em className="pn-coin" aria-hidden="true">
                        S
                      </em>{' '}
                      <NumberFlow value={p.coins} />
                    </b>
                  </button>
                ),
              )}
            </div>
            <button aria-label="Regelbuch" onClick={() => setPanel('rules')}>
              <Mark name="book" />
              <span>Regelbuch</span>
            </button>
          </aside>
          {g.phase === 'roll' ? (
            <Opening game={g} me={me} move={move} />
          ) : (
            <header className="pn-turn" data-mine={mine && !over} data-phase={g.phase}>
              <div className="pn-pole" aria-hidden="true" />

              <div className="pn-brass" key={g.current + ':' + g.phase}>
                <div role="status" aria-live="polite" aria-atomic="true">
                  {!over && (
                    <div
                      className="pn-stage"
                      aria-label={
                        main?.key === 'draw' && !high.length ? 'Aktionskarte ziehen' : phase[g.phase]
                      }
                    >
                      {setup
                        ? 'Aufbau'
                        : (['tick', 'pay', 'seat', 'draw'] as const).map((step, i) => (
                            <i
                              key={step}
                              data-now={(main?.key === 'draw' && !high.length ? 'draw' : g.phase) === step}
                            >
                              {['I', 'II', 'III', 'IV'][i]}
                            </i>
                          ))}
                    </div>
                  )}
                  <strong>
                    <Laurel />
                    <span>
                      {over ? cur?.name + ' gewinnt!' : mine ? 'Du bist dran' : cur?.name + ' ist dran'}
                    </span>
                    <Laurel />
                  </strong>
                  {card && !main && <b className="pn-selected">{P.tricks[card][0]}</b>}
                  <div className="pn-guide">{instruction()}</div>
                </div>
                {card && (
                  <button
                    className="pn-undo"
                    onClick={() => {
                      setChoice(null);
                      setHandPeek(undefined);
                      show(null);
                    }}
                  >
                    ↶ Abbrechen <kbd>Esc</kbd>
                  </button>
                )}
                {firstGuest && (
                  <div className="pn-exchange">
                    {g.players.map(
                      (p, i) =>
                        p.queue.some((a) => high.includes('g' + a.id)) && (
                          <button key={p.id} aria-pressed={i === focus && !top} onClick={() => inspect(i)}>
                            {i === me ? 'Meine Schlange' : p.name}
                          </button>
                        ),
                    )}
                    <button onClick={() => select(ids[0])}>↶ Neu wählen</button>
                  </div>
                )}
                {main && (
                  <button className="pn-gold" onClick={() => move(main.key)}>
                    <Mark name={main.key === 'tick' ? 'time' : main.key === 'pay' ? 'coin' : 'cards'} />
                    {buttonText}
                    <span aria-hidden="true">›</span>
                  </button>
                )}
                {picked && !card && (
                  <button
                    className="pn-cancel"
                    aria-label="Auswahl aufheben"
                    title="Auswahl aufheben"
                    onClick={() => {
                      show(null);
                      setChoice(null);
                    }}
                  >
                    ×
                  </button>
                )}
              </div>
              {hostTab && <HostChip />}
            </header>
          )}
          <nav className="pn-nav" aria-label="Kamera und Einstellungen">
            <button
              title={top ? 'Zum Sitzplatz (T)' : 'Von oben (T)'}
              aria-label={top ? 'Sitzplatz' : 'Von oben'}
              onClick={() => setTop(!top)}
            >
              <Mark name={top ? 'seat' : 'top'} />
              <span>{top ? 'Sitzplatz' : 'Von oben'}</span>
            </button>
            <button
              aria-label="Kamera zurücksetzen"
              title="Kamera zurücksetzen (R)"
              onClick={() => {
                home();
                setList(false);
              }}
            >
              <Mark name="reset" />
            </button>
            <button
              aria-label="Ansicht und Ton"
              title="Ansicht und Ton"
              aria-expanded={panel === 'view'}
              onClick={() => setPanel('view')}
            >
              <Mark name="adjust" />
            </button>
          </nav>
          {over ? (
            <Victory
              game={g}
              host={host}
              restart={() => {
                home();
                setList(false);
                setChoice(null);
                onStart();
              }}
              leave={onLeave}
            />
          ) : (
            <>
              {!setup && g.phase !== 'roll' && (
                <Hand
                  preview={handPeek}
                  close={() => {
                    setHandPeek(undefined);
                    setChoice(null);
                  }}
                  me={me}
                  key={g.seq}
                  game={g}
                  mine={mine}
                  card={card}
                  choose={(k) => {
                    show(null);
                    setHandPeek(k);
                    if (!mine) return;
                    cue('pickup');
                    setChoice({ seq: g.seq, card: k, ids: [] });
                  }}
                />
              )}
            </>
          )}
        </>
      )}
      <dialog
        ref={dialog}
        data-page={panel}
        aria-label={panel === 'rules' ? 'Regelbuch' : 'Einstellungen'}
        onCancel={() => setPanel('')}
        className="pn-brass"
      >
        <button className="pn-close" onClick={() => setPanel('')}>
          Schließen ×
        </button>
        {panel === 'rules' ? (
          <Rules />
        ) : panel === 'leave' ? (
          <>
            <h2>Spiel verlassen?</h2>
            <button onClick={onLeave}>Verlassen</button>
          </>
        ) : (
          <>
            <h2>Ansicht und Ton</h2>
            <p>
              Karte anklicken für Details · Rechts ziehen zum Umschauen · Mausrad zum Zoomen · T für
              Draufsicht · R für deinen Platz
            </p>
            <button
              onClick={() => {
                home();
                setPanel('');
              }}
            >
              Kamera zurücksetzen
            </button>{' '}
            <button
              onClick={() => {
                setList(!list);
                setPanel('');
              }}
            >
              {list ? '3D-Tisch' : 'Kartenliste'}
            </button>
            <h3>Ton</h3>
            {(['master', 'ambient', 'sfx'] as const).map((ch, i) => (
              <label key={ch}>
                {['Gesamt', 'Musik', 'Effekte'][i]}
                <input
                  type="range"
                  min="0"
                  max="1"
                  step=".05"
                  value={vol[ch]}
                  onChange={(e) => setVolume(ch, +e.target.value)}
                />
              </label>
            ))}
            <label>
              Atmosphäre
              <input
                type="range"
                min="0"
                max="1"
                step=".05"
                value={level}
                onChange={(e) => {
                  setLevel(+e.target.value);
                  try {
                    localStorage.setItem('pecunia.room', e.target.value);
                  } catch {
                    /* session only */
                  }
                }}
              />
            </label>
            <button onClick={() => setPanel('leave')}>Spiel verlassen</button>
          </>
        )}
      </dialog>
    </main>
  );
}
