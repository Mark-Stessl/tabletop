// Ei-Alarm: the lobby and the table in one. Hildegard's crate (./stage.ts) is always there; the egg box at the bottom is
// the room before the match and the row of players during it.
import dance from './Scheunentanz.mp3?inline';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { crocodoc as rules, CR_SEAT_COLORS, type CrSeat } from '@tabletop/shared';
import { toast } from 'sonner';
import { usePageUp, useTableUp } from '../../net/loading';
import { roomLink } from '../../net/session';
import { play, useOff, useSoundMuted, useVolumes } from '../../audio/sound';
import { SoundToggle } from '../../audio/SoundToggle';
import { Avatar, AVATARS } from '../profile/avatars';
import type { Look } from '../profile/SeatFace';
import { CoinLine } from '../MatchCoins';
import { copyText } from '../common';
import { stage, type Board, type Move } from './stage';
import { useNestSound } from './sound';
import { Rules } from './Rules';
import { say } from './lines';
import './eialarm.css';

interface Props {
  seats: CrSeat[];
  game: rules.View | null;
  events: rules.GameEvent[];
  code?: string;
  /** the profile pictures of signed-in players */
  looks?: Record<string, Look>;
  myId: string | null;
  host: boolean;
  add: () => void;
  remove: (id: string) => void;
  start: () => void;
  leave: () => void;
  send: (action: rules.Action) => void;
}
const COL = CR_SEAT_COLORS as readonly string[];
const SIDES = ['Vorne', 'Rechts', 'Hinten', 'Links'];

const SHELL = 'M50 4C78 4 96 46 96 77C96 105 76 121 50 121C24 121 4 105 4 77C4 46 22 4 50 4Z';
/** a player as an egg: signed-in people show their portrait in it, bots a painted face; whoever is out leaves the broken shell */
function Egg({ s, look, out }: { s: CrSeat; look: Look; out?: boolean }) {
  const id = 'egg' + s.color.slice(1);
  return (
    <div className="egg">
    <svg className="egg" viewBox="0 0 100 124" aria-hidden>
      <defs>
        <radialGradient id={id} cx=".36" cy=".26" r=".85">
          <stop offset="0" stopColor={`color-mix(in srgb,${s.color} 45%,#fff)`} />
          <stop offset=".45" stopColor={s.color} />
          <stop offset="1" stopColor={`color-mix(in srgb,${s.color} 55%,#1c0d1f)`} />
        </radialGradient>
      </defs>
      {out ? (
        <>
          <ellipse cx="50" cy="78" rx="44" ry="13" fill="#2b1418" />
          <path d="M4 77L15 88L26 74L38 90L50 76L62 90L74 74L85 88L96 77C96 105 76 121 50 121C24 121 4 105 4 77Z" fill={`url(#${id})`} />
          <path d="M4 77L15 88L26 74L38 90L50 76L62 90L74 74L85 88L96 77" fill="none" stroke="#fff6dd" strokeWidth="3" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <path d={SHELL} fill={`url(#${id})`} />
          {!look && (
            <g>
              <ellipse cx="33" cy="70" rx="10.5" ry="12" fill="#fffaf0" /><ellipse cx="67" cy="70" rx="10.5" ry="12" fill="#fffaf0" />
              <circle className="pup" cx="35" cy="72" r="5.6" fill="#26121b" /><circle className="pup" cx="65" cy="72" r="5.6" fill="#26121b" />
              <circle cx="37" cy="69.6" r="1.8" fill="#fff" /><circle cx="67" cy="69.6" r="1.8" fill="#fff" />
              <path d="M41 84Q50 78 59 84Q50 97 41 84Z" fill="#ffb22e" stroke="#a65312" strokeWidth="1.5" />
              {[[26, 42], [70, 34], [80, 92], [22, 98], [56, 22], [62, 106]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.1" fill="#2b101855" />)}
            </g>
          )}
          <path d="M27 24C33 14 41 11 47 11" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="5" strokeLinecap="round" />
        </>
      )}
    </svg>
      {look && !out && <span className={'portrait' + (AVATARS[look[0]]?.round ? ' rund' : '')}><Avatar index={look[0]} className="size-full" /></span>}
    </div>
  );
}
const Ico = ({ d }: { d: string }) => <svg className="ico" viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>;
const I = {
  back: 'M15 5L8 12L15 19', out: 'M14 4h5v16h-5M4 12h11M11 8l4 4-4 4', x: 'M6 6L18 18M18 6L6 18', plus: 'M12 5V19M5 12H19', check: 'M5 13L10 18L19 7',
  link: 'M10 14L14 10M8 12L5.5 14.5A3.5 3.5 0 0 0 10.5 19.5L13 17M11 7L13.5 4.5A3.5 3.5 0 0 1 18.5 9.5L16 12',
  book: 'M12 6C9 4 6 4 3 5V19C6 18 9 18 12 20C15 18 18 18 21 19V5C18 4 15 4 12 6V20', turnL: 'M4 9H14A6 6 0 0 1 14 21H9M8 4.5L3.5 9L8 13.5', turnR: 'M20 9H10A6 6 0 0 0 10 21H15M16 4.5L20.5 9L16 13.5',
};


interface Api {
  seats: CrSeat[]; view: rules.View | null; looks: Props['looks']; me: string | null; host: boolean; cur?: string;
  add(): void; remove(id: string): void; leaving: string[]; out(id: string): boolean;
}
/** one player place, the same everywhere: online dot top right, the cross left of it */
function Marks({ s, api }: { s: CrSeat; api: Api }) {
  if (api.view) return null;
  return (
    <>
      {!s.isBot && <i className="dot" data-off={!s.connected || undefined} title={s.connected ? 'online' : 'offline'} />}
      {api.host && s.id !== api.me && <button className={'weg' + (s.isBot ? ' bot' : '')} aria-label={s.name + ' entfernen'} onClick={() => api.remove(s.id)}><Ico d={I.x} /></button>}
    </>
  );
}
const state = (s: CrSeat, api: Api) => (api.leaving.includes(s.id) ? ' geht' : '') + (api.out(s.id) ? ' out' : '') + (api.cur === s.id ? ' dran' : '');
const places = (api: Api) => COL.map((c) => api.seats.find((s) => s.color === c) ?? c);
const firstFree = (api: Api) => (api.host ? COL.find((c) => !api.seats.some((s) => s.color === c)) : undefined);
const name = (s: CrSeat, api: Api) => (s.id === api.me ? s.name + ' (Du)' : s.name);

/** the bulbs of the glowing box: one line around the frame, a dot at every full step, so the corners come out even */
function Birnen({ w, h }: { w: number; h: number }) {
  const d = `M12 ${h}V36A24 24 0 0 1 36 12H${w - 36}A24 24 0 0 1 ${w - 12} 36V${h}`, n = Math.round((2 * (h - 36) + w - 72 + 24 * Math.PI) / 24);
  return <svg className="birnen" viewBox={`0 0 ${w} ${h}`} aria-hidden>{['#ffb43a55', '#ffc247', '#fff6cf'].map((c, i) => <path key={c} d={d} pathLength={n} stroke={c} strokeWidth={[15, 9, 6][i]} strokeDasharray="0 1" strokeDashoffset="-.5" />)}</svg>;
}

function Karton({ api, head }: { api: Api; head: ReactNode }) {
  const list = api.view ? api.seats : places(api);
  const W = list.length * 132 + 40;
  const dip = list.map((_, i) => `L${20 + i * 132 + 10} 34C${20 + i * 132 + 22} 74 ${20 + i * 132 + 110} 74 ${20 + i * 132 + 122} 34`).join('');
  return (
    <div className={'karton' + (api.view ? ' klein' : '')} style={{ width: W }}>
      <div className="deckel">{!api.view && <Birnen w={W - 20} h={352} />}{head}</div>
      <svg className="hinten" viewBox={`0 0 ${W} 60`}><path d={`M8 16Q${W / 2} 2 ${W - 8} 16L${W - 4} 60H4Z`} fill="#7d6d5c" /></svg>
      <ul>
        {list.map((s) => typeof s === 'string' ? (
          <li key={s} className="leer" style={{ '--c': s } as CSSProperties}>
            <svg className="egg" viewBox="0 0 100 124"><path d={SHELL} /></svg>
            {s === firstFree(api) && <button className="plus" onClick={api.add}><Ico d={I.plus} />Bot</button>}
          </li>
        ) : (
          <li key={s.id} className={'platz' + state(s, api)} style={{ '--c': s.color } as CSSProperties}><Egg s={s} look={api.looks?.[s.id]} out={api.out(s.id)} /><Marks s={s} api={api} /></li>
        ))}
      </ul>
      <svg className="vorne" viewBox={`0 0 ${W} 118`}>
        <defs>
          <linearGradient id="pulp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d5c4ab" /><stop offset=".55" stopColor="#b9a58a" /><stop offset="1" stopColor="#8e7a63" /></linearGradient>
          <filter id="korn" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".55 .7" numOctaves="3" seed="4" /><feColorMatrix values="0 0 0 0 .25  0 0 0 0 .16  0 0 0 0 .09  0 0 0 1.5 -.72" /><feComposite in2="SourceGraphic" operator="in" /><feMerge><feMergeNode in="SourceGraphic" /><feMergeNode /></feMerge></filter>
        </defs>
        <path filter="url(#korn)" d={`M6 30${dip}L${W - 6} 30L${W - 22} 104Q${W - 25} 114 ${W - 40} 114H40Q25 114 22 104Z`} fill="url(#pulp)" />
        <path d={`M6 30${dip}L${W - 6} 30`} fill="none" stroke="#f1e4cd" strokeWidth="4" strokeLinejoin="round" />
        {list.slice(1).map((_, i) => <path key={i} d={`M${20 + (i + 1) * 132} 40V108`} stroke="#6f5d4955" strokeWidth="5" strokeLinecap="round" />)}
      </svg>
      <ul className="namen">{list.map((s) => <li key={typeof s === 'string' ? s : s.id} className={typeof s === 'string' ? '' : state(s, api)}>{typeof s === 'string' ? null : <span style={{ '--c': s.color } as CSSProperties}>{name(s, api)}</span>}</li>)}</ul>
    </div>
  );
}

/** leaving a running game asks once, in the button itself, like in the other games */
function Raus({ go }: { go(): void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 3500); return () => clearTimeout(t); }, [sure]);
  return <button className="knopf weggehen" data-sure={sure} onClick={() => (sure ? go() : setSure(true))} aria-label={sure ? 'Wirklich verlassen' : 'Verlassen'}><Ico d={I.out} /><b>Sicher?</b></button>;
}

/** what Hildegard says: bubble and tail are one outline, drawn to the size of the words; while she flies it has no tail */
function Bubble({ text, loud }: { text: string; loud?: boolean }) {
  const box = useRef<HTMLDivElement>(null), [[w, h], size] = useState([0, 0]);
  useLayoutEffect(() => size([box.current!.offsetWidth, box.current!.offsetHeight]), []);
  const r = 24, y = h - r;
  return (
    <div className={'blase' + (loud ? ' laut' : '')} ref={box} role="status">
      {w > 0 && <svg width={w} height={h} aria-hidden><path d={`M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${y}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${y}${loud ? '' : `Q-12 ${y + 7} -34 ${y + 9}Q-12 ${y - 4} 0 ${y - 19}`}V${r}Q0 0 ${r} 0Z`} /></svg>}
      <p>{text}</p>
    </div>
  );
}

/** the 24 compartments on a board at the left, the arrows beside the crate */
function Sides({ view, side, busy, turn, free }: { view: rules.View; side: number; busy: boolean; turn(d: number): void; free: number }) {
  const arrow = (d: number) => <button className={'pfeil ' + (d < 0 ? 'l' : 'r')} disabled={busy} aria-label={d < 0 ? 'Nach links drehen' : 'Nach rechts drehen'} onClick={() => turn(d)}><Ico d={d < 0 ? I.turnL : I.turnR} /></button>;
  return (
    <>
      <div className="brett">
        <b className="frei">{free} {free === 1 ? 'Fach' : 'Fächer'} frei</b>
        {SIDES.map((label, i) => (
          <button key={i} className="seite" aria-pressed={side === i} aria-label={label} disabled={busy} onClick={() => turn(((i - side + 6) % 4) - 2)}>
            <em>{label}</em><span>{Array.from({ length: 6 }, (_, j) => { const c = view.pegs?.[i * 6 + j]; return <i key={j} className={c ? 'voll' : ''} style={c ? ({ '--k': c } as CSSProperties) : undefined} />; })}</span>
          </button>
        ))}
      </div>
      {arrow(-1)}{arrow(1)}
    </>
  );
}

/** the invitation: the words change places softly, the stub turns green for a moment */
function Invite({ code }: { code: string }) {
  const [done, setDone] = useState(0);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(0), 1900); return () => clearTimeout(t); }, [done]);
  async function copy() {
    const link = roomLink(code);
    if (await copyText(link)) setDone((n) => n + 1);
    else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }
  return (
    <button className="einladen" data-done={done > 0} onClick={() => void copy()} aria-label={done ? 'Link kopiert' : 'Einladen'}>
      <u />
      <span className="wechsel" data-on={!done} aria-hidden><Ico d={I.link} />Einladen</span>
      <span className="wechsel" data-on={done > 0} aria-hidden><svg className="ico haken" viewBox="0 0 24 24"><path pathLength="1" d={I.check} /></svg>Link kopiert</span>
    </button>
  );
}

const LEAVE_MS = 420;
/** the seats as they are shown: whoever goes stays a moment longer to hop out */
function useSeats(seats: CrSeat[], tell: (t: string) => void) {
  const [shown, show] = useState(seats), last = useRef(seats);
  useEffect(() => {
    const before = last.current;
    last.current = seats;
    const gone = before.filter((s) => !seats.some((x) => x.id === s.id)), come = seats.filter((s) => !before.some((x) => x.id === s.id));
    if (come.length) { play('join'); tell(say('komm', come[0]!.name)); } else if (gone.length) tell(say('geh', gone[0]!.name));
    // a place taken again at once belongs to the newcomer
    const stay = gone.filter((g) => !seats.some((s) => s.color === g.color));
    show([...seats, ...stay]);
    if (!stay.length) return;
    const t = setTimeout(() => show(seats), LEAVE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seats]);
  return { shown, leaving: shown.filter((s) => !seats.some((x) => x.id === s.id)).map((s) => s.id) };
}

/** one screen leaves before the next one comes */
const OUT_MS = 340;

export default function Game({ seats, game, events, code, looks, myId, host, add, remove, start, leave, send }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [spin, setSpin] = useState(0), [side, setSide] = useState(0), [help, setHelp] = useState(false);
  const [move, setMove] = useState<Move | null>(null), [pending, wait] = useState(false);
  const before = useRef(game), [view, show] = useState(game);
  const [line, setLine] = useState(''), hush = useRef(0);
  const tell = (t: string) => { setLine(t); clearTimeout(hush.current); hush.current = window.setTimeout(() => setLine(''), 2600); };
  const { shown, leaving } = useSeats(seats, tell);
  const cur = view?.players[view.current];
  const ended = view?.phase === 'gameOver';
  const sound = useNestSound(move, !!view && !ended);
  const laid = useRef(0), gold = useRef<number[]>([]);

  // ---- the end: her dance for the winners ----
  const [award, setAward] = useState(0);
  useLayoutEffect(() => setAward(ended ? performance.now() : 0), [ended]);
  const vol = useVolumes(), off = useOff(), muted = useSoundMuted();
  const loud = muted || off.includes('music') ? 0 : vol.music, music = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!award) return;
    const track = (music.current = new Audio(dance));
    track.volume = 0.65 * loud;
    void track.play().catch(() => {});
    return () => { track.pause(); music.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [award]);
  useEffect(() => { if (music.current) music.current.volume = 0.65 * loud; }, [loud]);

  // the barn stands since the lobby: nobody has to wait for this table
  const [up, setUp] = useState(false);
  useTableUp(!!view && up);

  // ---- moves ----
  const mine = !!view && !ended && !pending && !move && myId === cur?.id && !help;
  function pick(slot: number) {
    if (!mine || !view || view.used[slot]) return;
    wait(true);
    send({ type: 'press', tooth: slot, seq: view.seq });
  }
  useEffect(() => { if (!pending) return; const t = setTimeout(() => wait(false), 4200); return () => clearTimeout(t); }, [pending]);

  // the lobby leaves, then the table comes (and back)
  const [raus, setRaus] = useState(false), [neu, setNeu] = useState(false);
  const timer = useRef(0), entry = useRef(0);
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(entry.current); clearTimeout(hush.current); }, []);
  useLayoutEffect(() => {
    const prev = before.current;
    before.current = game;
    if (game?.seq === prev?.seq && prev?.phase === game?.phase) return;
    wait(false);
    clearTimeout(timer.current);
    const ev = events.find((e) => e.type === 'pressed');
    if (!game || !prev || !ev || game.seq !== prev.seq + 1) {
      laid.current = 0;
      gold.current = [];
      setMove(null);
      if (!game === !prev) return show(game);
      setRaus(true);
      timer.current = window.setTimeout(() => { setRaus(false); setNeu(true); show(game); clearTimeout(entry.current); entry.current = window.setTimeout(() => setNeu(false), 750); }, OUT_MS);
      return;
    }
    const actor = prev.players[prev.current]!;
    show(prev);
    setRaus(false);
    setMove({ slot: ev.tooth, launch: ev.bite, name: actor.name, color: actor.color, at: performance.now(), gag: ev.gag ?? 0, gold: ev.gold });
    timer.current = window.setTimeout(() => {
      if (prev.round !== game.round) { laid.current = 0; gold.current = []; }
      else if (!ev.bite && ev.gag === 4) { if (ev.gold) gold.current = [...gold.current, laid.current]; laid.current++; }
      show(game);
      setMove(null);
    }, rules.eggDuration(ev.bite));
  }, [game, events]);

  const turn = (d: number) => setSpin((s) => { let n = side + d; while (n <= s) n += 4; return n; });
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!view || ended || move || e.repeat || help || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role=dialog]')) return;
      if (e.key === 'a' || e.key === 'ArrowLeft') turn(-1);
      if (e.key === 'd' || e.key === 'ArrowRight') turn(1);
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  });

  const board = useRef<Board>({ pegs: [], move: null, enabled: false, spin: 0, pick, side: setSide });
  const lobby = !view;
  useLayoutEffect(() => {
    board.current = {
      pegs: view?.pegs ?? [COL[0]!, null, null, null, null, COL[2]!, ...Array<null>(13).fill(null), COL[1]!],
      move, eggs: laid.current, gold: gold.current, enabled: mine, spin, pick, side: setSide,
      view: lobby !== raus ? [0, 0.115, 0.86] : [0, 0.045, 0.96],
      onNudge: view && !help ? sound.nudge : undefined,
      awards: ended && award ? { names: [...view.players].sort((a, b) => (b.outRank ?? 99) - (a.outRank ?? 99)).map((p) => p.name), at: award } : undefined,
    };
  });
  useEffect(() => stage(el.current!, () => board.current, () => setUp(true)), []);
  usePageUp(up);

  const free = view ? rules.teethUp(view).length : 24;
  const word = useMemo(
    () => !view || ended || !cur ? '' : move ? (move.launch ? say('alarm', move.name) : move.gold ? say('gold') : say(`gag${move.gag}` as 'gag0')) : myId === cur.id ? say('ich') : free <= 8 ? say('knapp', cur.name, free) : say('andere', cur.name),
    // one line for each moment
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [move?.at, view?.seq, view?.round, cur?.id, ended, !view],
  );
  const list = view ? seats.filter((s) => view.players.some((p) => p.id === s.id)) : shown;
  const api: Api = { seats: list, view, looks, me: myId, host, cur: ended ? undefined : cur?.id, add, remove, leaving, out: (id) => !!view?.players.find((p) => p.id === id)?.out };
  const boss = seats.length < 2 ? 'Noch ein Ei fehlt' : host ? 'Los geht’s!' : 'Gleich geht’s los …';
  const letters = [...(code ?? 'TEST')].map((c, i) => <i key={i}>{c}</i>);
  const rulesBtn = <button className="knopf" onClick={() => setHelp(true)}><Ico d={I.book} />Regeln</button>;
  const head = (
    <>
      <div className="leiste"><div><button className="knopf zurueck" onClick={leave}><Ico d={I.back} />Zurück</button>{rulesBtn}</div><h1>Ei-Alarm</h1><div className="ton"><SoundToggle bare className="knopf" /></div></div>
      <div className="zeile">
        <div className="ticket"><div><small>Raumcode</small><strong aria-label={code}>{letters}</strong></div>{code && <Invite code={code} />}</div>
        <button className="los" disabled={!host || seats.length < 2} onClick={start}><span>{boss}</span></button>
      </div>
    </>
  );
  return (
    <div
      className={`ea${lobby ? ' ei-lobby' : ' ei-spiel'}${raus ? ' ei-raus' : ''}`}
      onPointerDownCapture={sound.unlock}
      onKeyDownCapture={sound.unlock}
    >
      <div className="bild" ref={el} />
      {!lobby && <div className="plakette"><small>Raum</small><b aria-label={code}>{letters}</b><s />{rulesBtn}</div>}
      {!lobby && <nav className="oben"><SoundToggle bare className="knopf" /><Raus go={leave} /></nav>}
      {!ended && <Karton api={api} head={head} />}
      {lobby && line && <Bubble key={line} text={line} />}
      {view && !ended && (
        <>
          {!neu && <Bubble key={word} text={word} loud={move?.launch} />}
          <Sides view={view} side={side} busy={!!move} turn={turn} free={free} />
        </>
      )}
      {ended && (
        <div className="sieg">
          <div><b>{view.players.find((p) => p.id === view.winner)?.name} gewinnt!</b><CoinLine /></div>
          {host && <button className="los" onClick={start}><span>Nochmal</span></button>}
          <button className="knopf" onClick={leave}>Hauptmenü</button>
        </div>
      )}
      {help && <Rules close={() => setHelp(false)} />}
    </div>
  );
}
