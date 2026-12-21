import { FLAT_VIEW } from '../../scene/quality';
import { lazy, Suspense, useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { pecunia as P, type FbSeat, type RoomInfo } from '@tabletop/shared';
import NumberFlow from '@number-flow/react';
import { guestName } from '../../scene/pecunia/guests';
import { resetTopDown, toggleTopDown, useTopDown } from '../../scene/topDownState';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { CodeTip, HostChip, RULES_CARD, RULES_VEIL, XIcon } from '../common';
import { LeaveButton } from '../Game';
import { play, useVolumes, setVolume, toggleMuted, useSoundMuted } from '../../audio/sound';
import { Mark } from './Emblems';
import { DetailView, prewarm, Victory, type Detail } from './Details';
import { splash, cue, courtyard, readRoomLevel } from './audio';
import { startTrack } from '../../audio/track';
import { playTriumphus } from './triumphus';
import musicUrl from '../../audio/pecunia/music.mp3?url';

/** the tavern music sits softly under the table talk */
const MUSIC_GAIN = 0.42;
import { Opening } from './Opening';
import { Hand, reason, type Target } from './Actions';
import { PlayFx } from './PlayFx';
import { Rules } from './Rules';
import { PnLobby } from './PnLobby';
import { BTN, CHISEL, CLOSE, Coin, COLORS, PRIMARY, LABEL, Laurel, PANEL } from './marble';
import { BAR_ICON, BAR_LINE, BAR_THEME, CornerBar } from '../CornerBar';

const Table = lazy(() => (FLAT_VIEW ? import('./PnFlat').then((m) => ({ default: m.PnFlat })) : import('../../scene/pecunia/Table')));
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
    [reset, setReset] = useState(0);
  const top = useTopDown().on;
  const [ready, onReady] = useSceneReady();
  const leaveTop = () => {
    if (top) toggleTopDown();
  };
  useEffect(() => () => resetTopDown(), []);
  const [handPeek, setHandPeek] = useState<P.Trick>();
  const [rulesStart, setRulesStart] = useState(0);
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
  const vol = useVolumes(),
    muted = useSoundMuted();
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
  const automatic = g?.phase === 'tick' || g?.phase === 'pay';
  const setup = g?.phase === 'setup';
  const firstGuest =
    card === 'swap' && ids.length
      ? g?.players.flatMap((p) => p.queue).find((a) => 'g' + a.id === ids[0])
      : undefined;
  const instruction = () => {
    if (!g || !cur) return '';
    if (over) return phase.gameOver;
    if (!mine)
      return g.event in P.tricks || g.event === 'coins' || g.event === 'seat' || (g.event === 'setup' && cur.queue.length === 1)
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
          ? 'Wähle einen Gegner.'
          : ids.length
            ? 'Wähle den zweiten Gast.'
            : main
              ? 'Bestätige die Aktion oder wähle eine andere Karte.'
              : 'Wähle einen Gast.';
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
    if (automatic) return 'Marker werden entfernt und Sesterzen kassiert …';
    if (ids.length) return 'Wähle einen goldenen Platz.';
    if (high.length)
      return main
        ? 'Optional eine Römerin dazusetzen oder ziehen.'
        : 'Wähle die erste Karte links in der Warteschlange.';
    return cur.seats.some((a) => !a.length)
      ? 'Kein passender Platz. Aktion spielen oder Karte ziehen.'
      : 'Alle Plätze belegt. Aktion spielen oder Karte ziehen.';
  };
  const buttonText = main?.key === 'draw' ? 'Karte ziehen & Zug beenden' : main?.label;
  const home = () => {
    leaveTop();
    setWatch(null);
    setReset((r) => r + 1);
  };
  const inspect = (i: number) => {
    setWatch(i);
    leaveTop();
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
  const finalists = over ? g.players.length : 0;
  useEffect(() => {
    if (g) return prewarm(g.players.flatMap((p) => [...p.seats.flat(), ...p.queue]));
  }, [g?.seq]);
  useEffect(() => {
    if (active) return courtyard(level);
  }, [active, level]);
  // the card you are looking at stays open while the game moves on (a new state); it closes when the view changes
  useEffect(() => {
    show(null);
  }, [panel, top, focus, list]);
  useEffect(() => {
    setHandPeek(undefined);
  }, [g?.seq, panel, top, focus, list]);
  useEffect(() => {
    if (active) return startTrack(musicUrl, MUSIC_GAIN, 4);
  }, [active]);
  useEffect(() => {
    if (finalists) return playTriumphus(finalists);
  }, [finalists]);
  useEffect(() => {
    if (!g || g.seq === 1) return;
    if (g.event === 'roll') {
      play(g.opening?.winner === me ? 'yourTurn' : 'place');
      return;
    }
    if (g.event === 'begin') return;
    if (mine && g.event === 'setup' && (g.phase === 'tick' || cur?.queue.length === 2)) play('yourTurn');
    cue(g.event);
    if (g.event === 'coins') {
      play('coins');
      if (Math.random() < 0.24) splash();
    } else if (!['seat', 'setup'].includes(g.event))
      play(g.event === 'draw' && mine ? 'yourTurn' : g.event === 'tick' ? 'place' : 'card');
  }, [g?.seq]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (panel && e.key === 'Escape') {
        setPanel('');
        return;
      }
      if ((panel === 'rules' && e.key !== 'Escape') || e.repeat || e.ctrlKey || e.altKey || e.metaKey || !g) return;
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
      if (e.key.toLowerCase() === 't') toggleTopDown();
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
  }, [panel, g?.phase, detail, list, picked, handPeek, top]);
  /** a target of the chosen card, with just what is needed to choose it */
  function target(id: string): Target {
    const who = (i: number) => ({ owner: i, ownerName: i === me ? 'Bei dir' : g!.players[i]!.name, color: COLORS[i]! });
    if (id[0] === 'p') {
      const i = +id.slice(1);
      return { id, ...who(i), cards: g!.players[i]!.cards };
    }
    for (const [i, p] of g!.players.entries()) {
      const sits = p.seats.flat().find((a) => 'g' + a.id === id);
      if (sits) return { id, ...who(i), guest: sits, note: sits.left === 1 ? 'noch 1 Runde' : 'noch ' + sits.left + ' Runden' };
      const at = p.queue.findIndex((a) => 'g' + a.id === id);
      if (at >= 0) return { id, ...who(i), guest: p.queue[at]!, note: 'Platz ' + (at + 1) };
    }
    return { id, ...who(me) };
  }
  const chip =
    'rounded-[8px] px-[9px] py-[5px] cursor-pointer [border:1px_solid_#c07a28] [background:#fbeccb] ![color:#4a1a0c] ![font:600_12px/1.2_var(--font-sans)] disabled:cursor-default disabled:[border-color:#c99a63] disabled:[background:#e9d0a2] enabled:[box-shadow:0_0_10px_#ffd66e]';
  const ledger = g && (
    <section
      className={`absolute left-1/2 top-1/2 z-[15] grid max-h-[82vh] w-[min(560px,94vw)] -translate-x-1/2 -translate-y-1/2 gap-[12px] overflow-y-auto p-[18px] ${PANEL}`}
      aria-label="Kartenliste"
    >
      <header className="flex items-center justify-between gap-[10px]">
        <h2 className={`![margin:0] !text-[20px] ${CHISEL}`}>Kartenliste</h2>
        {list && (
          <button className={BTN} aria-label="Kartenliste schließen" onClick={() => setList(false)}>
            Zurück zum Tisch ×
          </button>
        )}
      </header>
      {g.players.map((p, i) => (
        <div key={p.id} className="grid gap-[5px] pt-[8px] [border-top:1px_solid_#c99a63]">
          <strong style={{ color: COLORS[i] }}>
            {p.name} · {p.coins} HS
          </strong>
          <small className={LABEL}>Sitzplätze</small>
          <div className="flex flex-wrap gap-[6px]">
            {p.seats.map((slot, j) => (
              <span key={j} className="contents">
                {slot.map((a) => (
                  <button className={chip} key={a.id} disabled={!high.includes('g' + a.id)} onClick={() => select('g' + a.id)}>
                    {a.group} · {a.left} Rd. · {a.fee} HS
                  </button>
                ))}
                {i === me && high.includes('s' + j) && (
                  <button className={chip} onClick={() => select('s' + j)}>
                    Platz {j + 1}
                  </button>
                )}
              </span>
            ))}
          </div>
          <small className={LABEL}>Warteschlange</small>
          <div className="flex flex-wrap gap-[6px]">
            {p.queue.map((a) => (
              <button className={chip} key={a.id} disabled={!high.includes('g' + a.id)} onClick={() => select('g' + a.id)}>
                {a.group} · {a.time} / {a.fee}
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
  const sliders: [string, number, (v: number) => void][] = [
    ['Gesamt', vol.master, (v) => setVolume('master', v)],
    ['Musik', vol.ambient, (v) => setVolume('ambient', v)],
    ['Effekte', vol.sfx, (v) => setVolume('sfx', v)],
    [
      'Atmosphäre',
      level,
      (v) => {
        setLevel(v);
        try {
          localStorage.setItem('pecunia.room', String(v));
        } catch {
          /* session only */
        }
      },
    ],
  ];
  useEffect(() => {
    if (!panel) setRulesStart(0);
  }, [panel]);
  const sheet = (
    <AnimatePresence>
      {panel === 'rules' && (
        <motion.div
          key="veil"
          className="fixed inset-0 z-[40] grid place-items-center p-[14px] [background:rgba(28,8,3,0.66)]"
          {...RULES_VEIL}
          onPointerDown={(e) => e.target === e.currentTarget && setPanel('')}
        >
          <motion.div
            className={`relative flex h-[720px] max-h-[90dvh] w-full max-w-[720px] flex-col gap-[12px] p-[22px] max-[560px]:p-[14px] ${PANEL}`}
            role="dialog"
            aria-modal="true"
            aria-label="Regelbuch"
            {...RULES_CARD}
          >
            <button
              className={`absolute right-[12px] top-[12px] z-[2] size-[36px] ${CLOSE}`}
              aria-label="Regelbuch schließen"
              onClick={() => setPanel('')}
            >
              <XIcon />
            </button>
            <Rules start={rulesStart} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
  const item = `${BTN} w-full !rounded-[10px]`;
  const rise = { shut: { opacity: 0, y: -8 }, open: { opacity: 1, y: 0 } };
  const viewMenu = (
    <AnimatePresence>
      {panel === 'view' && (
        <motion.div
          className={`absolute right-0 top-[54px] z-[2] grid w-[250px] max-h-[calc(100dvh-90px)] origin-top-right gap-[9px] overflow-y-auto p-[14px] ${PANEL}`}
          role="dialog"
          aria-label="Ansicht"
          initial="shut"
          animate="open"
          exit="shut"
          variants={{
            shut: { opacity: 0, scale: 0.85, y: -14, transition: { duration: 0.22, ease: 'easeIn' } },
            open: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', duration: 0.55, bounce: 0.2, staggerChildren: 0.05, delayChildren: 0.08 } },
          }}
        >
          <motion.button variants={rise} className={item + (FLAT_VIEW ? " !hidden" : "")} aria-pressed={top} onClick={toggleTopDown}>
            <Mark name={top ? 'seat' : 'top'} />
            {top ? 'Zum Sitzplatz' : 'Von oben'}
          </motion.button>
          <motion.button
            variants={rise}
            className={item + (FLAT_VIEW ? " !hidden" : "")}
            onClick={() => {
              home();
              setList(false);
            }}
          >
            <Mark name="reset" />
            Kamera zurücksetzen
          </motion.button>
          {sliders.map(([name, value, change]) => (
            <motion.label variants={rise} key={name} className="grid grid-cols-[84px_1fr] items-center gap-[8px] text-[12.5px] font-semibold">
              {name}
              <input
                className="w-full h-[8px] cursor-pointer appearance-none rounded-full [box-shadow:inset_0_1px_3px_rgba(60,10,4,0.4)] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:[background:#8c2a1b] [&::-webkit-slider-thumb]:[border:2px_solid_#f2be76] [&::-webkit-slider-thumb]:[transition:scale_0.18s_ease,box-shadow_0.18s_ease] [&:hover::-webkit-slider-thumb]:[scale:1.18] [&:active::-webkit-slider-thumb]:[scale:1.3] [&:active::-webkit-slider-thumb]:[box-shadow:0_0_0_7px_rgba(140,42,27,0.2)] [&::-moz-range-thumb]:size-[14px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:[background:#8c2a1b] [&::-moz-range-thumb]:[border:2px_solid_#f2be76]"
                style={{ background: `linear-gradient(90deg,#8c2a1b ${value * 100}%,#dcb884 ${value * 100}%)` }}
                type="range"
                min="0"
                max="1"
                step="0.005"
                value={value}
                onChange={(e) => {
                  if (muted) toggleMuted();
                  change(+e.target.value);
                }}
              />
            </motion.label>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (!g)
    return (
      <>
        <PnLobby
          {...{ room, seats, myId, host, hostTab, onAdd, onRemove, onStart, onLeave }}
          onRules={(chapter) => {
            setRulesStart(chapter);
            setPanel('rules');
          }}
        />
        {sheet}
      </>
    );

  return (
    <main
      className="fixed inset-0 overflow-hidden select-none [background:#34180e] [color:#3a170c] [--tip-bg:#fbeccb] [--tip-ink:#4a1a0c] [--tip-line:#8c2a1b] [--coin:#d9a935] [--coin-ink:#2a1c04] [--glow:242_190_118] [--lip:0_2px_0_#8c2a1b]"
      onPointerDownCapture={(e) => {
        const at = e.target as Element;
        if (!compact && !at.closest('[data-pn="plate"]') && matchMedia('(max-width:820px),(max-height:540px)').matches)
          setCompact(true);
        if (panel === 'view' && !at.closest('[data-pn="view"]')) setPanel('');
        if (!at.closest('[data-pn="examine"]')) show(null);
        if (!at.closest('[data-pn="hand"]')) setHandPeek(undefined);
      }}
    >
      <div className="absolute inset-0">
        <SceneBoundary fallback={ledger}>
          <Suspense fallback={null}>
            <Table
              {...{
                game: g,
                me,
                focus,
                top,
                reset,
                inspect,
                select,
                onReady,
                peek: show,
                action: card,
                high,
                picked: ids,
              }}
            />
          </Suspense>
        </SceneBoundary>
        <GameLoading game="pecunia" show={!ready} />
      </div>
      {detail && !over && !panel && <DetailView value={detail} close={() => show(null)} />}
      {list && ledger}

      {/* ---- players and rules ---- */}
      <aside
        data-pn="plate"
        className={`absolute left-[calc(var(--safe-l)+14px)] top-[calc(var(--safe-t)+14px)] z-[13] grid w-[236px] gap-[5px] p-[10px] max-[820px]:left-[calc(var(--safe-l)+8px)] max-[820px]:top-[calc(var(--safe-t)+10px)] max-[820px]:w-[min(206px,calc(100vw-72px-var(--safe-l)))] max-[820px]:p-[12px] max-[820px]:p-[7px] ${PANEL}`}
      >
        <div className="flex items-center gap-[6px] pb-[6px] [border-bottom:1px_solid_#c99a63] max-[820px]:flex-wrap">
        <button
          className="flex flex-1 items-center gap-[7px] cursor-pointer [border:0] [background:none] p-[2px_4px] ![font:800_11px/1_var(--font-sans)] [letter-spacing:0.14em] uppercase ![color:#9a4a1c]"
          aria-label={'Spieler · ' + g.players[me]!.coins + ' von ' + g.target + ' Sesterzen'}
          aria-expanded={!compact}
          onClick={() => setCompact(!compact)}
        >
          <Mark name="users" />
          <span>Spieler</span>
        </button>
        <span className="group relative inline-block cursor-help" tabIndex={0}>
          <span className="block rounded-[8px] px-[8px] py-[5px] [border:1px_solid_#8c2a1b] [background:#fbeccb] [color:#6e1d10] [font:800_12px/1_var(--font-sans)] [letter-spacing:0.12em]">
            {room.code}
          </span>
          <CodeTip playing className="z-[30] [--code-bg:linear-gradient(170deg,#f6e2b8,#e6c38a)] [--code-ink:#3a170c] [--code-line:#8c2a1b] [--code-head:#8c2a1b]" />
        </span>
        </div>
        {/* whoever has the most coins is on top */}
        {g.players
          .map((p, i) => ({ p, i }))
          .sort((a, b) => b.p.coins - a.p.coins)
          .map(({ p, i }) =>
          compact && i !== g.current ? null : (
            <motion.button
              layout
              transition={{ layout: { duration: 0.6, ease: [0.65, 0, 0.35, 1] } }}
              data-watched={(watch === i && i !== me) || undefined}
              className="flex items-center gap-[8px] rounded-[9px] p-[7px_9px] cursor-pointer [border:1px_solid_transparent] [background:transparent] ![color:#3a170c] ![font:600_13px/1.1_var(--font-sans)] [transition:background_0.2s_ease] hover:[background:#f0d6a4] aria-[current=true]:[background:#8c2a1b] aria-[current=true]:![color:#ffefc9] aria-[current=true]:[border-color:#d9a935] data-[hot]:[box-shadow:0_0_0_2px_#d9a935,0_0_14px_#ffd66e] data-[watched]:[border-color:#8c2a1b] data-[watched]:[border-style:dashed] max-[820px]:p-[5px_7px] max-[820px]:!text-[12px]"
              key={p.id}
              title={p.cards + ' Aktionskarten · ' + p.tips + ' Trinkgeld'}
              aria-current={i === g.current}
              data-hot={high.includes('p' + i) || !!(card && p.queue.some((a) => high.includes('g' + a.id))) || undefined}
              onClick={() => {
                high.includes('p' + i) ? select('p' + i) : inspect(i);
                if (matchMedia('(max-width:820px),(max-height:540px)').matches) setCompact(true);
              }}
            >
              <i className="size-[10px] flex-none rounded-full [box-shadow:0_0_0_1.5px_#fff]" style={{ background: COLORS[i] }} />
              <span className="truncate">
                {p.name}
                {i === me ? ' (Du)' : ''}
              </span>
              {watch === i && i !== me && (
                <motion.svg initial={{ scale: 0 }} animate={{ scale: 1 }} className="size-[15px] flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-label="angesehen">
                  <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="2.6" />
                </motion.svg>
              )}
              <b className="ml-auto flex items-center gap-[5px] [font-variant-numeric:tabular-nums]">
                <Coin className="size-[16px]" />
                <NumberFlow value={p.coins} />
              </b>
            </motion.button>
          ),
        )}
        <p className="![margin:2px_0] flex items-center justify-center gap-[6px] rounded-[9px] p-[7px_6px] whitespace-nowrap [background:#8c2a1b] [color:#ffefc9] [font:800_13px/1_var(--font-sans)] max-[820px]:![font-size:11.5px]">
          Ziel: {g.target}
          <Coin className="size-[15px]" />
          <span className="max-[820px]:hidden">Sesterzen</span>
        </p>
        <button className={`${BTN} w-full !min-h-[34px]`} onClick={() => setPanel('rules')}>
          <Mark name="book" />
          Regeln
        </button>
      </aside>

      {/* ---- top right: host, view menu, leave ---- */}
      <header className="absolute right-[calc(var(--safe-r)+14px)] top-[calc(var(--safe-t)+14px)] z-[13] flex justify-end max-[820px]:right-[calc(var(--safe-r)+8px)] max-[820px]:top-[calc(var(--safe-t)+10px)]">
        <CornerBar className={BAR_THEME.pecunia}>
          {hostTab && (
            <>
              <HostChip compact />
              <i className={BAR_LINE} aria-hidden />
            </>
          )}
          <div className="relative inline-flex" data-pn="view">
            <button type="button" className={BAR_ICON} aria-expanded={panel === 'view'} aria-label="Ansicht" onClick={() => setPanel(panel === 'view' ? '' : 'view')}>
              <Mark name="adjust" />
            </button>
            {viewMenu}
          </div>
          <i className={BAR_LINE} aria-hidden />
          <LeaveButton onLeave={onLeave} confirm={!over} compact />
        </CornerBar>
      </header>

      {/* ---- whose turn ---- */}
      {g.phase === 'roll' ? (
        <Opening game={g} me={me} move={move} />
      ) : (
        <header
          className="absolute inset-x-0 top-[calc(var(--safe-t)+10px)] z-[11] flex justify-center px-[8px] pointer-events-none max-[1500px]:top-[calc(var(--safe-t)+68px)] max-[820px]:top-[calc(var(--safe-t)+66px)] max-[820px]:pl-[172px] max-[560px]:top-[calc(var(--safe-t)+200px)] max-[560px]:pl-[8px] [@media(max-height:540px)]:top-[calc(var(--safe-t)+56px)] [@media(max-height:540px)]:px-[180px]"
          data-phase={g.phase}
        >
          <motion.div
            key={g.current + ':' + g.phase}
            className={`grid w-[min(460px,100%)] justify-items-center gap-[8px] p-[12px_18px_14px] text-center pointer-events-auto max-[820px]:w-[min(340px,100%)] max-[820px]:p-[8px_10px] [@media(max-height:540px)]:gap-[4px] [@media(max-height:540px)]:p-[6px_10px] ${PANEL} ${mine && !over ? '![box-shadow:0_0_0_3px_#f7f3ea,0_0_0_5px_#d9a935,0_0_28px_4px_rgba(255,214,110,0.6)]' : ''}`}
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: 'spring', duration: 0.5, bounce: 0.3 }}
          >
            <div role="status" aria-live="polite" aria-atomic="true" className="grid w-full justify-items-center gap-[6px]">
              {!over && (
                <div
                  className={`flex gap-[5px] ${LABEL}`}
                  aria-label={main?.key === 'draw' && !high.length ? 'Aktionskarte ziehen' : phase[g.phase]}
                >
                  {setup
                    ? 'Aufbau'
                    : (['tick', 'pay', 'seat', 'draw'] as const).map((step, i) => (
                        <i
                          key={step}
                          className="grid h-[18px] min-w-[26px] place-items-center rounded-[4px] not-italic [letter-spacing:0] [background:#dcb884] data-[now]:[background:#c07a28] data-[now]:[color:#fff]"
                          data-now={(main?.key === 'draw' && !high.length ? 'draw' : g.phase) === step || undefined}
                        >
                          {['I', 'II', 'III', 'IV'][i]}
                        </i>
                      ))}
                </div>
              )}
              <strong
                className={`flex w-full items-center justify-center gap-[8px] rounded-[8px] px-[10px] py-[9px] !text-[22px] max-[820px]:!text-[17px] ${CHISEL} [letter-spacing:0.07em] [text-shadow:none] ${mine && !over ? '[background:#8c2a1b] [color:#ffefc9]' : ''}`}
              >
                <Laurel className="w-[34px] [scale:-1_1]" />
                <span className="truncate">{over ? cur?.name + ' gewinnt!' : mine ? 'Du bist dran' : cur?.name + ' ist dran'}</span>
                <Laurel className="w-[34px]" />
              </strong>
              {card && !main && <b className="[font:800_13px/1_var(--font-sans)] [color:#8c2a1b]">{P.tricks[card][0]}</b>}
              <div className="text-[14px] leading-[1.4] max-[820px]:text-[12px]">{instruction()}</div>
            </div>
            {card && (
              <button
                className={`${BTN} !min-h-[32px]`}
                onClick={() => {
                  setChoice(null);
                  setHandPeek(undefined);
                  show(null);
                }}
              >
                ↶ Abbrechen
              </button>
            )}
            {main && !card && (
              <button className={`${PRIMARY} !min-h-[40px] [@media(max-height:540px)]:!min-h-[32px]`} onClick={() => move(main.key)}>
                <Mark name="cards" />
                {buttonText}
              </button>
            )}
            {picked && !card && (
              <button
                className={`${BTN} !min-h-[30px]`}
                onClick={() => {
                  show(null);
                  setChoice(null);
                }}
              >
                Auswahl aufheben
              </button>
            )}
          </motion.div>
        </header>
      )}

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
        !setup &&
        g.phase !== 'roll' && (
          <Hand
            preview={card ?? handPeek}
            targets={card && mine ? high.map(target) : []}
            hint={instruction()}
            back={card && ids.length ? () => setChoice({ seq: g.seq, card, ids: [] }) : undefined}
            first={card && ids.length ? g.players.flatMap((p) => [...p.seats.flat(), ...p.queue]).find((a) => 'g' + a.id === ids[0]) : undefined}
            pick={select}
            play={() => main && move(main.key)}
            close={() => {
              setHandPeek(undefined);
              setChoice(null);
            }}
            me={me}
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
        )
      )}
      <PlayFx game={g} me={me} aside={!!(card ?? handPeek) || !!detail} />
      {sheet}
    </main>
  );
}
