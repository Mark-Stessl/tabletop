// Hoppelstumpf game screen: the 3D stump plus a small HUD (whose turn, draw a card, pick a rabbit,
// the players' rabbits, game over). Draw / move carry game.seq; while one is in flight, or while the
// table still shows what just happened, the controls wait.

import { CoinLine } from '../MatchCoins';
import { StartDie } from '../StartDie';
import { useHolding } from '../../net/loading';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { hoppel, type RoomInfo } from '@tabletop/shared';
import type { HpRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { TopDownButton } from '../TopDownButton';
import { play } from '../../audio/sound';
import { WaldlichtPodium } from './WaldlichtPodium';
import victoryUrl from '../../audio/hoppel/eichelsprung.mp3?url';
import { prepareTrack, startTrack } from '../../audio/track';
import musicUrl from '../../audio/hoppel/music.mp3?url';

/** the music hops softly behind the race */
const MUSIC_GAIN = 0.42;
import { CodeTip, copyText, EASE_OUT, HAS_KEYS, HostChip, LinkIcon, SPRING } from '../common';
import { roomLink } from '../../net/session';
import { LeaveButton } from '../Game';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { cardUrl } from '../../scene/hoppel/cardArt';
import { afterTable } from '../../scene/hoppel/hpQueue';
import { HpRules } from './HpRules';
import { goalWord, setHpMap, theGoal } from '../../scene/hoppel/hpMap';
import { AcornIcon, RabbitIcon } from './HpIcons';
import { HpPick, HpTrap, type Option } from './HpPick';
import { HpTeam } from './HpTeam';
import { HP_FUR } from '../../scene/hoppel/fur';
import { cardHelp, cardTitle, RabbitFace, SKILLS, WHOM } from './HpSkills';
import { BAR_LINE, BAR_THEME, CornerBar } from '../CornerBar';

type View = hoppel.View;

const HpScene = lazy(() => import('../../scene/hoppel/HpScene').then((m) => ({ default: m.HpScene })));

const BUSY_TIMEOUT_MS = 6000;

interface Props {
  room: RoomInfo;
  hp: HpRoomState & { game: View };
  error: RoomError | null;
  myId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAction: (a: hoppel.Action) => void;
  onAgain: () => void;
  onLeave: () => void;
}

const asState = (g: View): hoppel.State => ({ ...g, deck: [], discard: [] });

export function HpGame({ room, hp, error, myId, isHost, hostTab, onAction, onAgain, onLeave }: Props) {
  const g = hp.game;
  setHpMap(hp.map);
  const [sceneReady, onSceneReady] = useSceneReady();
  const holding = useHolding();
  const me = g.players.find((p) => p.id === myId) ?? null;
  const meIdx = g.players.findIndex((p) => p.id === myId);
  const cur = g.players[g.current];
  const playing = g.phase !== 'gameOver';
  /** everybody chooses a team first */
  const choosing = g.phase === 'team';
  const myTurn = playing && !choosing && !!me && cur?.id === me.id;
  const [sentSeq, setSentSeq] = useState(-1);
  /** the table is still showing what just happened */
  const [showing, setShowing] = useState(false);
  const [rules, setRules] = useState(false);
  /** the dice for who starts, while they roll */
  const [intro, setIntro] = useState(() => g.seq === 0 && !!g.startRolls);
  /** a big sign for what matters to me: my turn, my rabbit fell */
  // one after the other: "my rabbit fell" stays up a good while before "my turn" follows
  const [banners, setBanners] = useState<{ id: number; kind: 'turn' | 'fell' | 'snap'; text: string; sub: string }[]>([]);
  const banner = banners[0] ?? null;
  const bannerId = useRef(0);
  const showBanner = (kind: 'turn' | 'fell' | 'snap', text: string, sub: string) =>
    setBanners((q) => (kind === 'turn' && q.some((b) => b.kind === 'turn') ? q : [...q, { id: ++bannerId.current, kind, text, sub }]));
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanners((q) => q.filter((b) => b.id !== banner.id)), banner.kind === 'turn' ? 2200 : 4200);
    return () => clearTimeout(t);
  }, [banner]);
  const busy = sentSeq === g.seq || showing || intro;
  const name = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?';
  /** which of the six kinds that player's rabbit is */
  const kindOf = (id: string, rabbit: number) => g.players.find((p) => p.id === id)?.team[rabbit] ?? 0;

  const podium = !playing && !showing;
  useEffect(() => {
    if (playing) {
      prepareTrack(victoryUrl);
      return startTrack(musicUrl, MUSIC_GAIN, 4);
    }
    if (!podium) return;
    // The final event can enqueue one last hop in the same commit.
    let stop: (() => void) | undefined;
    const cancel = afterTable(0, () => { stop = startTrack(victoryUrl, 0.53, 0.02, false); });
    return () => { cancel(); stop?.(); };
  }, [playing, podium]);
  useEffect(() => setSentSeq(-1), [error?.id]);
  useEffect(() => {
    if (sentSeq !== g.seq) return;
    const t = setTimeout(() => setSentSeq(-1), BUSY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [sentSeq, g.seq]);

  const send = (a: hoppel.Action) => {
    setSentSeq(a.seq);
    onAction(a);
  };
  const canDraw = myTurn && !busy && g.phase === 'draw';
  const draw = () => canDraw && !trapping && send({ type: 'draw', seq: g.seq });
  const canTurn = myTurn && !busy && g.phase === 'turn';
  const turn = () => canTurn && send({ type: 'turn', seq: g.seq });
  // before the card: the turner may turn, the trapper may set his trap
  const canSpin = canDraw && hoppel.canSpin(g);
  const spin = () => canSpin && send({ type: 'spin', seq: g.seq });
  const canTrap = canDraw && hoppel.trapSpaces(asState(g)).length > 0;
  const [trapping, setTrapping] = useState(false);
  useEffect(() => setTrapping(false), [g.seq, myTurn]);

  /** everything I can do with the card on the table */
  const options = useMemo<Option[]>(() => {
    if (!myTurn || busy || meIdx < 0) return [];
    const st = asState(g);
    const seq = g.seq;
    if (trapping) {
      const at = me!.rabbits[me!.team.indexOf(hoppel.TRAPPER)]!;
      return hoppel.trapSpaces(st).map((space) => ({ space, label: String(space), danger: false, note: space < at ? 'hinter ihm' : space > at ? 'vor ihm' : 'unter ihm', action: { type: 'trap', seq, space } as const }));
    }
    if (!g.card) return [];
    /** what waits for that rabbit on that space */
    const at = (player: number, rabbit: number, space: number) => {
      const p = g.players[player]!;
      const hole = g.open.includes(space);
      const kind = p.team[rabbit];
      const saves = hole && !p.used[rabbit] && (kind === hoppel.HEAVY || kind === hoppel.DIGGER);
      const hit = player === meIdx && kind === hoppel.RASCAL && space >= 1 && space <= hoppel.PATH_LEN && g.phase === 'move' && g.players.some((x, i) => i !== meIdx && x.rabbits.includes(space));
      const loose = (hoppel.TRAP_SPACES as readonly number[]).includes(space) && !g.planks.some((x) => x.space === space);
      return {
        player: p.id,
        rabbit,
        space,
        danger: hole && !saves,
        note: space >= hoppel.TOP ? 'Ziel!' : space === 0 ? 'Start' : saves ? (kind === hoppel.HEAVY ? 'hält fest' : 'gräbt') : hole ? 'Loch!' : hit ? 'schubst!' : loose ? 'wacklig' : 'Feld',
      };
    };
    if (g.phase === 'move')
      return hoppel.movable(st).flatMap((r) =>
        hoppel.stepsOf(st, r).flatMap((steps, i, all) => {
          const end = (n: number) => hoppel.hopPath(st, meIdx, r, n).at(-1);
          const to = end(steps);
          // close to the top several hops end in the same place: offer it once
          return to === undefined || (i > 0 && end(all[i - 1]!) === to) ? [] : [{ ...at(meIdx, r, to), label: to >= hoppel.TOP ? 'Ziel' : String(to), action: { type: 'move', seq, rabbit: r, steps } as const }];
        }),
      );
    if (g.phase === 'push')
      return hoppel.pushes(st).map((p) => ({
        ...at(p.player, p.rabbit, p.to),
        label: p.dir > 0 ? 'vor' : 'zurück',
        action: { type: 'push', seq, player: g.players[p.player]!.id, rabbit: p.rabbit, dir: p.dir } as const,
      }));
    if (g.phase === 'plank') return hoppel.plankSpaces(g).map((space) => ({ space, label: String(space), danger: false, note: g.open.includes(space) ? 'offen' : 'wacklig', action: { type: 'plank', seq, space } as const }));
    if (g.phase === 'rope') return me!.rabbits.flatMap((r, i) => (r === hoppel.FELL ? [{ ...at(meIdx, i, 0), label: '', action: { type: 'rope', seq, rabbit: i } as const }] : []));
    return [];
  }, [g, myTurn, busy, meIdx, trapping]);
  /** the rabbit I chose: its spaces light up, nothing moves before one of them is chosen */
  const [picked, setPicked] = useState<string | null>(null);
  const [aim, setAim] = useState<Option | null>(null);
  useEffect(() => (setPicked(null), setAim(null)), [g.seq, options.length === 0]);
  const waysOf = (key: string | null) => options.filter((o) => o.player !== undefined && `${o.player}:${o.rabbit}` === key);
  const choose = (o: Option | undefined) => {
    if (!o) return;
    setAim(null);
    send(o.action);
  };
  /** a rabbit was clicked on the board: show where it can go */
  const pickRabbit = (player: string, rabbit: number) => {
    const key = `${player}:${rabbit}`;
    if (waysOf(key).length) setPicked(picked === key ? null : key);
  };
  const picks = useMemo(() => {
    const m = new Map<string, Option | null>();
    if (g.phase === 'move' || g.phase === 'push')
      for (const o of options) {
        const key = `${o.player}:${o.rabbit}`;
        m.set(key, m.has(key) || g.phase === 'push' ? null : o);
      }
    return m;
  }, [options, g.phase]);
  const spots = g.phase === 'plank' || trapping ? options : waysOf(picked);
  /** the number keys: one of my rabbits, or a space for a plank or a trap */
  const digit = (n: number) => {
    if (g.phase === 'plank' || trapping) choose(spots[n - 1]);
    else if (me && g.phase !== 'push') g.phase === 'rope' ? choose(options.find((o) => o.rabbit === n - 1)) : pickRabbit(me.id, n - 1);
  };
  /** Q, W, E: where the chosen rabbit goes */
  const go = (n: number) => picked && choose(spots[n]);

  // Space draws (or turns the acorn), 1–8 pick a rabbit, Q W E its space, Escape lets go of the rabbit
  const back = () => (setPicked(null), setTrapping(false), picked !== null || trapping);
  const trap = () => canTrap && setTrapping(true);
  const keys = useRef({ draw, digit, go, turn, back, spin, trap });
  keys.current = { draw, digit, go, turn, back, spin, trap };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        keys.current.draw();
        keys.current.turn();
      } else if (e.code === 'KeyF') keys.current.trap();
      else if (e.code === 'KeyE') (keys.current.spin(), keys.current.go(2));
      else if (e.code === 'KeyQ') keys.current.go(0);
      else if (e.code === 'KeyW') keys.current.go(1);
      else if (/^Digit[1-8]$/.test(e.code)) keys.current.digit(Number(e.code.slice(5)));
      else if (e.code === 'Escape' && keys.current.back()) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /** heavy held on, or the digger came out again */
  const saved = (d: hoppel.Drop) => {
    const own = d.player === myId;
    const who = own ? `Dein ${SKILLS[kindOf(d.player, d.rabbit)]!.name}` : `${SKILLS[kindOf(d.player, d.rabbit)]!.name} von ${name(d.player)}`;
    toast(d.how === 'held' ? `${who} hält sich am Rand fest!` : `${who} gräbt sich ${d.to ? `bei Feld ${d.to}` : 'am Start'} wieder raus!`);
  };
  /** a trap has caught a rabbit */
  const caught = (s: hoppel.Snap, player: string, rabbit: number, after: number) => {
    const kind = kindOf(player, rabbit);
    const whose = s.owner === myId ? 'deine Falle' : `die Falle von ${name(s.owner)}`;
    setTimeout(() => (player === myId ? showBanner('snap', 'Schnapp!', `Dein ${SKILLS[kind]!.name} ist in ${whose} getappt und ${s.to === s.space ? 'kommt mit dem Schrecken davon' : `muss zurück auf Feld ${s.to}`}.`) : toast(`Schnapp! Der ${SKILLS[kind]!.name} von ${name(player)} ist in ${whose} getappt.`)), after);
    const d = s.drop;
    if (d) setTimeout(() => (d.how !== 'fell' ? saved(d) : toast(`Plumps! ${player === myId ? 'Du verlierst' : `${name(player)} verliert`} den ${WHOM[kind]}.`)), after + hoppel.HP_ANIM.snap + hoppel.HP_ANIM.hop);
  };
  /** somebody moved somebody's rabbit */
  const tell = (e: hoppel.Shove, by: string, after: number) => {
    const mine = e.player === myId;
    const kind = kindOf(e.player, e.rabbit);
    if (e.snap) caught(e.snap, e.player, e.rabbit, after + hoppel.HP_ANIM.hop);
    if (by !== myId && e.player !== by) setTimeout(() => toast(`${name(by)} schubst ${mine ? `deinen ${WHOM[kind]}` : `den ${WHOM[kind]} von ${name(e.player)}`} ${e.to > e.from ? 'nach vorn' : 'zurück'}.`), after);
    const d = e.drop;
    if (!d) return;
    setTimeout(() => {
      if (d.how !== 'fell') saved(d);
      else if (mine) showBanner('fell', 'Plumps!', `Dein ${SKILLS[kind]!.name} ist ins Loch geschubst worden.`);
      else toast(`Plumps! ${name(e.player)} verliert den ${WHOM[kind]}.`);
    }, after + hoppel.HP_ANIM.hop);
  };

  // sounds, notices and the wait while the table plays the events
  const lastSeq = useRef(hp.eventsSeq);
  const wasMyTurn = useRef(myTurn);
  useEffect(() => {
    if (myTurn && g.phase === 'draw' && !intro) showBanner('turn', 'Du bist dran!', 'Zieh eine Karte.');
    // once, when the game screen opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (lastSeq.current === hp.eventsSeq) return;
    lastSeq.current = hp.eventsSeq;
    const ms = hoppel.animTime(hp.events);
    if (ms > 0) {
      setShowing(true);
      // the HUD waits until the table has really finished (the rabbit has arrived), not just the estimate
      const stop = afterTable(ms, () => setShowing(false));
      for (const e of hp.events) {
        if (e.type === 'turned' && e.by && e.by !== myId) toast(`Der Eicheldreher von ${name(e.by)} dreht ${theGoal()}.`);
        if (e.type === 'trapSet') toast(`Deine Falle liegt auf Feld ${e.space}. Die anderen wissen nichts davon.`);
        if (e.type === 'turned') for (const d of e.saved) setTimeout(() => saved(d), hoppel.HP_ANIM.turn);
        if (e.type === 'moved') {
          const walk = e.path.length * hoppel.HP_ANIM.hop;
          if (e.drop && !e.fell) setTimeout(() => saved(e.drop!), walk);
          if (e.snap) caught(e.snap, e.player, e.rabbit, walk);
          if (e.shoved) tell(e.shoved, e.player, walk);
        }
        if (e.type === 'turned' && e.fell.length)
          setTimeout(() => {
            const mine = e.fell.filter((f) => f.player === myId).length;
            const others = e.fell.filter((f) => f.player !== myId);
            if (mine) showBanner('fell', 'Plumps!', mine === 1 ? 'Dein Hase ist ins Loch gefallen.' : `${mine} deiner Hasen sind ins Loch gefallen.`);
            if (others.length) toast(`Plumps! ${[...new Set(others.map((f) => name(f.player)))].join(', ')} verliert einen Hasen.`);
          }, hoppel.HP_ANIM.turn);
        else if (e.type === 'planked' && e.player !== myId) toast(`${name(e.player)} legt ein Brett auf Feld ${e.space}.`);
        else if (e.type === 'roped' && e.player !== myId) toast(`${name(e.player)} holt den ${WHOM[kindOf(e.player, e.rabbit)]} aus dem Loch.`);
        else if (e.type === 'pushed') tell(e, e.by, hoppel.HP_ANIM.hop);
        else if (e.type === 'moved' && e.fell)
          setTimeout(() => (e.player === myId ? showBanner('fell', 'Plumps!', 'Oh nein – dein Hase ist ins Loch gehoppelt.') : toast(`${name(e.player)} hoppelt ins Loch!`)), e.path.length * hoppel.HP_ANIM.hop + hoppel.HP_ANIM.draw);
        else if (e.type === 'out') setTimeout(() => toast(e.player === myId ? 'Du hast keine Hasen mehr – du bist raus.' : `${name(e.player)} ist raus.`), ms);
        else if (e.type === 'startRoll') setIntro(true);
        else if (e.type === 'reshuffled') toast('Der Stapel ist leer – die Karten werden neu gemischt.');
      }
      if (myTurn && !wasMyTurn.current && !hp.events.some((e) => e.type === 'startRoll'))
        afterTable(ms, () => {
          play('yourTurn');
          showBanner('turn', 'Du bist dran!', 'Zieh eine Karte.');
        });
      wasMyTurn.current = myTurn;
      return stop;
    }
    let stopTurn: (() => void) | undefined;
    if (myTurn && !wasMyTurn.current)
      stopTurn = afterTable(0, () => {
        play('yourTurn');
        showBanner('turn', 'Du bist dran!', 'Zieh eine Karte.');
      });
    wasMyTurn.current = myTurn;
    return stopTurn;
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hp.eventsSeq]);

  async function copyInvite() {
    const link = roomLink(room.code);
    if (await copyText(link)) toast.success('Link kopiert', { description: 'Schick ihn an deine Mitspieler.' });
    else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }

  const out = !!me?.out;
  /** the two lines on the turn plate */
  const [eyebrow, line] =
    showing && !myTurn
      ? ['Am Zug', cur?.name ?? '?']
      : showing && g.phase === 'draw'
        ? ['Dein Zug', 'Gleich bist du dran …']
        : myTurn
          ? ['Dein Zug', g.phase === 'turn' ? cardTitle(g.card!) : g.phase === 'draw' && !showing ? 'Zieh eine Karte' : 'Moment …']
          : [out ? 'Du bist raus' : 'Am Zug', g.phase === 'turn' ? `${cur?.name ?? '?'} dreht ${theGoal()}` : g.card && !showing ? `${cur?.name ?? '?'}: ${cardTitle(g.card)}` : (cur?.name ?? '?')];
  /** picking a rabbit: nothing over the rabbits */
  const plate = playing && !choosing && !trapping && !intro && !(myTurn && !showing && g.phase !== 'draw' && g.phase !== 'turn');
  const winner = g.players.find((p) => p.id === g.winner);
  const rabbitsLeft = (p: View['players'][number]) => p.rabbits.filter((r) => r !== hoppel.FELL);
  /** the winner first, then whoever has more rabbits left and higher up */
  const ranking = [...g.players].sort(
    (a, b) => Number(b.id === g.winner) - Number(a.id === g.winner) || rabbitsLeft(b).length - rabbitsLeft(a).length || Math.max(0, ...rabbitsLeft(b)) - Math.max(0, ...rabbitsLeft(a)),
  );

  return (
    <div className="hp-game [--hp-paper:#fffaf1] [--hp-ink:#4a3a32] [--hp-ink-2:#8a7466] [--hp-sage:#7fb08a] [--hp-coral:#ef7a5e] [--hp-shadow:0_4px_0_rgba(74,_58,_50,_0.22),_0_16px_30px_-18px_rgba(40,_30,_20,_0.55)] fixed inset-0 overflow-hidden [--hp-wood:#f4c88a] [--hp-wood-2:#e8a95e] [--hp-bark:#9a4f24] [--hp-bark-2:#6e3517] [--hp-moss:#4f8a3e] [--hp-gold:#e8b43a] [--hp-grain:repeating-linear-gradient(176deg,_transparent_0_7px,_rgba(130,_66,_22,_0.07)_7px_8px,_transparent_8px_15px,_rgba(255,_240,_210,_0.18)_15px_16px)] select-none [-webkit-user-select:none] [--hp-rings:repeating-radial-gradient(circle_at_50%_45%,_transparent_0_9px,_rgba(150,_80,_28,_0.11)_9px_10.5px,_transparent_10.5px_15px,_rgba(150,_80,_28,_0.06)_15px_16px),_radial-gradient(circle_at_50%_45%,_#fce8c3,_#f3cd91_70%,_#e8b577)] [--hp-barkface:repeating-linear-gradient(90deg,_#7a3f1c_0_6px,_#5a2c12_6px_8px,_#8e4c24_8px_13px,_#4c240e_13px_14.5px,_#7a3f1c_14.5px_19px)] [--hp-sapwood:inset_0_0_0_3px_#eab676,_inset_0_0_0_5px_#b8743c,_inset_0_0_14px_6px_rgba(160,_90,_30,_0.16)]">
      <div className="absolute inset-0">
        <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
          <Suspense fallback={null}>
            <HpScene onReady={onSceneReady} game={g} events={hp.events} eventsSeq={hp.eventsSeq} myId={myId} picks={picks} onPick={pickRabbit} picked={picked} spots={spots} onSpot={(i) => choose(spots[i])} aim={aim} canDraw={canDraw} onDraw={draw} canTurn={canTurn} onTurn={turn} />
          </Suspense>
          <GameLoading game="hoppel" show={!sceneReady} />
        </SceneBoundary>
      </div>

      <div className="hp-hud__top absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] [right:calc(var(--safe-r)_+_12px)] flex justify-between items-start pointer-events-none z-[40]">
        <span />
        <CornerBar className={BAR_THEME.hoppel}>
          {hostTab && (
            <>
              <HostChip compact />
              <i className={BAR_LINE} aria-hidden />
            </>
          )}
          <TopDownButton />
          <SoundToggle bar />
          <i className={BAR_LINE} aria-hidden />
          <LeaveButton onLeave={onLeave} confirm={playing} compact />
        </CornerBar>
      </div>

      {/* one stump slice: room code, rules and the players with the rabbits they have left */}
      <section className="hp-board absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] z-[30] w-[356px] p-[12px_12px_10px] [border:7px_solid_transparent] rounded-[30px] [background:var(--hp-rings)_padding-box,_var(--hp-barkface)_border-box] [box-shadow:var(--hp-sapwood),_0_5px_0_#3f1d0a,_0_22px_36px_-18px_rgba(20,_10,_0,_0.75)] [color:#4a2611] max-[520px]:w-[178px] max-[520px]:p-[8px_7px_6px]">
        <header className="flex justify-between gap-[6px] m-[0_0_7px] p-[0_0_9px] [border-bottom:2px_dashed_rgba(154,_79,_36,_0.32)]">
          <button
            className="hp-chip hp-top-code group relative inline-flex items-center gap-[5px] h-[36px] p-[0_14px] rounded-[999px] [border:2px_solid_var(--hp-bark)] [background:var(--hp-grain),_linear-gradient(180deg,_var(--hp-wood),_var(--hp-wood-2))] [color:#4a2611] [font:800_15px/1_system-ui,_sans-serif] [box-shadow:inset_0_1px_0_rgba(255,_245,_225,_0.6),_0_3px_0_var(--hp-bark-2)] cursor-pointer [transition:transform_0.16s_cubic-bezier(0.23,_1,_0.32,_1),_box-shadow_0.16s] hover:[transform:translateY(-1px)] active:[transform:translateY(2px)] active:[box-shadow:inset_0_1px_0_rgba(255,_245,_225,_0.6),_0_1px_0_var(--hp-bark-2)] aria-[disabled]:cursor-default aria-[disabled]:[transform:none] max-[520px]:h-[27px] max-[520px]:p-[0_8px] max-[520px]:text-[12px] [letter-spacing:0.18em]"
            aria-disabled={playing || undefined}
            onClick={playing ? undefined : copyInvite}
          >
            {!playing && <LinkIcon size={13} />}
            {room.code}
            <CodeTip playing={playing} className="[--code-bg:var(--hp-grain),_linear-gradient(180deg,_var(--hp-wood),_var(--hp-wood-2))] [--code-ink:#4a2611] [--code-line:var(--hp-bark)] [--code-head:#4a2611]" />
          </button>
          <button className="hp-chip inline-flex items-center gap-[5px] h-[36px] p-[0_14px] rounded-[999px] [border:2px_solid_var(--hp-bark)] [background:var(--hp-grain),_linear-gradient(180deg,_var(--hp-wood),_var(--hp-wood-2))] [color:#4a2611] [font:800_15px/1_system-ui,_sans-serif] [box-shadow:inset_0_1px_0_rgba(255,_245,_225,_0.6),_0_3px_0_var(--hp-bark-2)] cursor-pointer [transition:transform_0.16s_cubic-bezier(0.23,_1,_0.32,_1),_box-shadow_0.16s] hover:[transform:translateY(-1px)] active:[transform:translateY(2px)] active:[box-shadow:inset_0_1px_0_rgba(255,_245,_225,_0.6),_0_1px_0_var(--hp-bark-2)] aria-[disabled]:cursor-default aria-[disabled]:[transform:none] max-[520px]:h-[27px] max-[520px]:p-[0_8px] max-[520px]:text-[12px]" onClick={() => setRules(true)}>
            <AcornIcon size={18} /> Regeln
          </button>
        </header>
        <ul className="hp-players">
          {g.players.map((p, i) => {
            const left = p.rabbits.filter((r) => r !== hoppel.FELL).length;
            return (
              <li key={p.id} className="hp-player grid [grid-template-columns:1fr_auto] gap-[3px_6px] p-[6px_8px] rounded-[12px] [color:var(--hp-ink)] [transition:background_0.25s] data-[current]:[background:color-mix(in_srgb,_var(--pc)_18%,_transparent)] data-[out]:opacity-[0.5]" data-current={(playing && !choosing && i === g.current) || undefined} data-out={p.out || undefined} style={{ ['--pc' as string]: p.color }}>
                <span className="hp-player__log w-[21px] h-[21px] rounded-[50%] [border:3px_solid_#6e3517] [background:radial-gradient(circle,_var(--pc)_0_34%,_#f3cd91_36%_56%,_rgba(150,_80,_28,_0.5)_58%_64%,_#f3cd91_66%)]" aria-hidden />
                <span className="hp-player__name flex items-center gap-[5px] min-w-[0] [font:800_16px/1.2_system-ui,_sans-serif]">
                  <span className="truncate">
                    {p.name}
                    {p.id === myId && <small> · Du</small>}
                  </span>
                  {playing && !choosing && i === g.current && (
                    <motion.span layoutId="hp-turn-acorn" className="flex flex-none" transition={{ type: 'spring', duration: 0.55, bounce: 0.3 }}>
                      <AcornIcon size={19} />
                    </motion.span>
                  )}
                </span>
                <span className="hp-player__bunnies flex gap-[1px] [color:var(--pc)]" aria-label={`${left} Hasen übrig`}>
                  {p.out ? (
                    <small>raus</small>
                  ) : (
                    <AnimatePresence initial={false}>
                      {choosing && !(p.id === myId && p.picked) ? <small>{p.picked ? 'fertig' : 'wählt …'}</small> : p.rabbits.map((r, k) =>
                        r === hoppel.FELL ? null : (
                          <motion.i key={k} title={SKILLS[p.team[k]!]!.name} exit={{ opacity: 0, y: 10, scale: 0.5, transition: { duration: 0.35, ease: EASE_OUT } }}>
                            <RabbitFace skill={p.team[k]!} size={31} spent={!!p.used[k]} />
                          </motion.i>
                        ),
                      )}
                    </AnimatePresence>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <AnimatePresence mode="wait">
        {banner && (
          <motion.div
            key={banner.id}
            className="hp-banner"
            data-kind={banner.kind}
            role="status"
            initial={{ y: -160, rotate: -5 }}
            animate={{ y: 0, rotate: [-5, 3, -1.5, 0] }}
            exit={{ y: -170, opacity: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
            transition={{ type: 'spring', duration: 0.7, bounce: 0.4, rotate: { duration: 0.9 } }}
            style={{ ['--pc' as string]: banner.kind === 'turn' ? (me?.color ?? '#e8b43a') : '#c2412f' }}
          >
            <span className="hp-banner__icon grid [place-items:center] w-[50px] h-[50px] [flex:none] rounded-[50%] [background:var(--pc)] [color:#fff] [box-shadow:inset_0_-4px_0_rgba(0,_0,_0,_0.18),_0_0_0_3px_#fffaf1]">{banner.kind === 'turn' ? <RabbitIcon size={30} /> : banner.kind === 'snap' ? <RabbitFace skill={hoppel.TRAPPER} size={42} /> : <HoleIcon />}</span>
            <span className="grid">
              <b>{banner.text}</b>
              <small>{banner.sub}</small>
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="absolute left-[50%] [bottom:calc(var(--safe-b)_+_14px)] [transform:translateX(-50%)] flex items-end justify-center gap-[12px] w-[min(640px,_calc(100vw_-_24px))] pointer-events-none z-[40] max-[520px]:flex-wrap">
        <AnimatePresence mode="popLayout">
          {g.phase !== 'draw' && g.phase !== 'gameOver' && g.card && !showing && options.length === 0 && (
            <motion.img key={`card-${g.seq}`} layout src={cardUrl(g.card)} alt={cardTitle(g.card)} className="hp-card pointer-events-auto !w-[86px]" initial={{ opacity: 0, y: 30, rotate: -8, scale: 0.8 }} animate={{ opacity: 1, y: 0, rotate: -4, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.9 }} transition={SPRING} />
          )}
          {plate && (
            <motion.div
              key="plate"
              layout
              className="pointer-events-auto w-[min(470px,_100%)] p-[14px_18px_18px] rounded-[28px] [border:3px_solid_var(--hp-bark)] [background:var(--hp-grain),_linear-gradient(180deg,_#fce8c3,_#f0c98a)] [color:#4a2611] [box-shadow:inset_0_0_0_2px_rgba(255,_245,_225,_0.6),_0_5px_0_var(--hp-bark-2),_0_18px_30px_-16px_rgba(40,_20,_5,_0.8)] [transition:box-shadow_0.3s] data-[mine]:[box-shadow:inset_0_0_0_2px_rgba(255,_245,_225,_0.6),_0_5px_0_var(--hp-bark-2),_0_0_0_4px_color-mix(in_srgb,_var(--pc)_55%,_transparent),_0_18px_30px_-16px_rgba(40,_20,_5,_0.8)]"
              data-mine={myTurn || undefined}
              style={{ ['--pc' as string]: cur?.color ?? '#e8b43a' }}
              role="status"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16, transition: { duration: 0.18, ease: EASE_OUT } }}
              transition={{ type: 'spring', duration: 0.45, bounce: 0.2 }}
            >
              <motion.div layout="position" className="flex items-center gap-[14px]">
                <motion.span key={cur?.id} initial={{ scale: 0.6, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.45 }} className="grid [place-items:center] flex-none size-[58px] rounded-[50%] [background:var(--pc)] [color:#fff] [box-shadow:inset_0_-3px_0_rgba(0,_0,_0,_0.18),_0_0_0_3px_#fffaf1,_0_0_0_5px_var(--hp-bark)]">
                  <RabbitIcon size={32} />
                </motion.span>
                <span className="grid min-w-[0] flex-1">
                  <span className="[font:800_13px/1.3_system-ui,_sans-serif] [letter-spacing:0.14em] uppercase [color:#9a4f24]">{eyebrow}</span>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.b key={line} className="truncate [font:900_25px/1.25_system-ui,_sans-serif]" initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -8, filter: 'blur(3px)' }} transition={{ duration: 0.25, ease: EASE_OUT }}>
                      {line}
                    </motion.b>
                  </AnimatePresence>
                </span>
                {!myTurn && (
                  <span className="flex gap-[4px] pr-[4px]" aria-hidden>
                    {[0, 1, 2].map((i) => (
                      <motion.i key={i} className="size-[6px] rounded-[50%] [background:#9a4f24]" animate={{ y: [0, -5, 0] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }} />
                    ))}
                  </span>
                )}
              </motion.div>
              {canTurn && g.card && cardHelp(g.card) && <p className="m-[10px_2px_0] [font:600_14px/1.35_system-ui,_sans-serif] [color:#7a4522]">{cardHelp(g.card)}</p>}
              {(canSpin || canTrap) && (
                <motion.div layout="position" className="flex gap-[10px] mt-[14px]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: EASE_OUT }}>
                  {canTrap && (
                    <button type="button" className="hp-pill flex-1 !h-[50px] !px-[10px]" onClick={trap}>
                      <RabbitFace skill={hoppel.TRAPPER} size={34} /> Falle legen
                      {HAS_KEYS && <kbd className="![background:#4a2611] ![color:#fff8e8]">F</kbd>}
                    </button>
                  )}
                  {canSpin && (
                    <button type="button" className="hp-pill flex-1 !h-[50px] !px-[10px]" onClick={spin}>
                      <RabbitFace skill={hoppel.TURNER} size={34} /> {goalWord()} drehen
                      {HAS_KEYS && <kbd className="![background:#4a2611] ![color:#fff8e8]">E</kbd>}
                    </button>
                  )}
                </motion.div>
              )}
              <AnimatePresence mode="popLayout" initial={false}>
                {canDraw && (
                  <motion.button key="draw" layout="position" className="hp-pill hp-pill--go relative overflow-hidden justify-center w-full mt-[14px] !h-[64px] !text-[22px]" onClick={draw} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }} transition={{ type: 'spring', duration: 0.4, bounce: 0.4 }} whileTap={{ scale: 0.97 }}>
                    Karte ziehen
                    {HAS_KEYS && <kbd>Leertaste</kbd>}
                    <span className="pointer-events-none absolute inset-y-[0] left-[0] w-[18%] animate-shine [background:linear-gradient(90deg,_transparent,_rgba(255,_255,_255,_0.35),_transparent)] motion-reduce:hidden" aria-hidden />
                  </motion.button>
                )}
                {canTurn && (
                  <motion.button key="turn" layout="position" className="hp-pill hp-pill--acorn justify-center w-full mt-[14px] !h-[64px] !text-[22px]" onClick={turn} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }} transition={{ type: 'spring', duration: 0.4, bounce: 0.4 }} whileTap={{ scale: 0.97, rotate: -3 }}>
                    <AcornIcon size={30} />
                    {goalWord()} {g.card === 'rewind' ? 'zurückdrehen' : 'drehen'}
                    {HAS_KEYS && <kbd>Leertaste</kbd>}
                  </motion.button>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>{choosing && me && sceneReady && !holding && <HpTeam key="team" me={me} fur={HP_FUR[meIdx % HP_FUR.length]!} waiting={g.players.filter((p) => !p.picked && p.id !== myId).map((p) => p.name)} onDone={(team) => send({ type: 'team', seq: g.seq, team })} />}</AnimatePresence>

      <AnimatePresence>{trapping && options.length > 0 && <HpTrap key="trap" options={options} onPick={choose} onAim={setAim} onCancel={() => setTrapping(false)} />}</AnimatePresence>

      <AnimatePresence>
        {options.length > 0 && !trapping && g.card && <HpPick key={`pick-${g.phase}`} card={g.card} players={g.players} me={me!} options={options} phase={g.phase} second={g.moved.length > 0} picked={picked} onPicked={setPicked} onPick={choose} onAim={setAim} />}
      </AnimatePresence>

      <AnimatePresence>
        {intro && !holding && g.startRolls && (
          <StartRoll
            key="start"
            players={g.players}
            rounds={g.startRolls}
            myId={myId}
            onDone={() => {
              setIntro(false);
              if (myTurn) {
                play('yourTurn');
                showBanner('turn', 'Du bist dran!', 'Zieh eine Karte.');
              }
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>{rules && <HpRules key="rules" onClose={() => setRules(false)} />}</AnimatePresence>

      <AnimatePresence>
        {podium && (
          <WaldlichtPodium
            places={ranking.map(p => ({ hero: heroOf(p), name: p.name, seat: g.players.indexOf(p), color: p.color, left: rabbitsLeft(p).length, total: p.rabbits.length, me: p.id === myId }))}
            again={isHost ? onAgain : undefined}
            back={onLeave}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/** the rabbit that made it, or got furthest */
const heroOf = (p: hoppel.Player) => p.team[p.rabbits.indexOf(Math.max(...p.rabbits))]!;

/** "Wer fängt an?": everyone's die tumbles and settles, a tie rolls again, then the starter is named */
function StartRoll({ players, rounds, myId, onDone }: { players: View['players']; rounds: number[][]; myId: string | null; onDone: () => void }) {
  const [round, setRound] = useState(0);
  const [rolling, setRolling] = useState(true);
  const [won, setWon] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    setRolling(true);
    play('diceRattle');
    const timers = [
      setTimeout(() => {
        setRolling(false);
        play('diceSettle');
      }, 1300),
      setTimeout(() => (round < rounds.length - 1 ? setRound(round + 1) : setWon(true)), 2000),
    ];
    return () => timers.forEach(clearTimeout);
  }, [round, rounds.length]);
  useEffect(() => {
    if (!won) return;
    const t = setTimeout(() => done.current(), 1300);
    return () => clearTimeout(t);
  }, [won]);

  /** the last throw of a player up to this round */
  const throwOf = (i: number) => rounds.slice(0, round + 1).reduce((at, r, k) => (r[i] ? k : at), 0);
  const top = Math.max(...rounds[rounds.length - 1]!);
  const first = players[rounds[rounds.length - 1]!.indexOf(top)]!;
  return (
    <motion.div className="absolute inset-0 z-[60] grid [place-items:center] p-[16px] [background:rgba(30,_16,_6,_0.45)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25 } }}>
      <motion.section
        className="w-[min(420px,_100%)] p-[20px_22px_22px] rounded-[30px] [border:4px_solid_var(--hp-bark)] [background:var(--hp-grain),_linear-gradient(180deg,_#fce8c3,_#f0c98a)] [color:#4a2611] text-center [box-shadow:inset_0_0_0_2px_rgba(255,_245,_225,_0.6),_0_6px_0_var(--hp-bark-2),_0_30px_50px_-20px_rgba(20,_10,_0,_0.85)]"
        role="status"
        initial={{ y: 30, scale: 0.92 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ type: 'spring', duration: 0.5, bounce: 0.35 }}
      >
        <h2 className="m-[0_0_14px] [font:900_24px/1.2_system-ui,_sans-serif]">{won ? (first.id === myId ? 'Du fängst an!' : `${first.name} fängt an!`) : round ? 'Gleichstand – nochmal!' : 'Wer fängt an?'}</h2>
        <ul className="grid gap-[8px] m-[0] p-[0] [list-style:none] text-left">
          {players.map((p, i) => {
            const out = !rounds[round]![i];
            return (
              <li
                key={p.id}
                className="flex items-center gap-[12px] p-[8px_12px] rounded-[16px] [background:rgba(255,_248,_232,_0.65)] [transition:opacity_0.3s,_box-shadow_0.3s] data-[out]:opacity-[0.4] data-[first]:[background:#fff6df] data-[first]:[box-shadow:0_0_0_3px_#e8b43a,_0_4px_0_#b8743c]"
                data-out={(out && !won) || undefined}
                data-first={(won && p.id === first.id) || undefined}
              >
                <span className="grid [place-items:center] size-[36px] rounded-[50%] [color:#fff]" style={{ background: p.color }}>
                  <RabbitIcon size={21} />
                </span>
                <span className="flex-1 truncate [font:800_16px/1.2_system-ui,_sans-serif]">{p.name}</span>
                <StartDie player={p.id} value={rounds[throwOf(i)]![i]!} round={throwOf(i)} late={i * 60} ms={1100} size={42} drop={70} className="sdie--hoppel" />
              </li>
            );
          })}
        </ul>
      </motion.section>
    </motion.div>
  );
}

function HoleIcon() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden>
      <ellipse cx="16" cy="22" rx="13" ry="6" fill="#2a1207" stroke="#9a4f24" strokeWidth="2.5" />
      <path d="M11 5l1.6 7M21 4l-1.2 8M16 2.5v9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}
