// The castle table inside a room: draws the room's state, walks the knights along the stones a move took
// (every table plays the same events), and lets the player on turn pick a knight and a stone.
import { useEffect, useRef } from 'react';
import { zinnenwacht } from '@tabletop/shared';
import { soundscape } from './ambience.js';
import { world, type Shown, type World } from './world.js';

type View = zinnenwacht.View;
type Man = zinnenwacht.Man;

export interface SceneApi {
  magnify(step: number): void;
  home(): void;
  stube(): void;
  setPan(on: boolean): void;
  /** tosses the die for me */
  roll(): void;
}

interface Props {
  game: View;
  events: zinnenwacht.GameEvent[];
  eventsSeq: number;
  myId: string | null;
  /** the die is mine to throw now */
  mayRoll: boolean;
  /** the die of whoever is up (0: the castle's own) */
  skin: number;
  /** the die has left the hand */
  onRoll: () => void;
  onMove: (man: number, to: number) => void;
  onPlace: (at: number) => void;
  /** a move is being shown: the table is busy */
  onBusy: (busy: boolean) => void;
  /** counts the actions the room did not take */
  refused: number;
  onReady: () => void;
  onApi: (api: SceneApi) => void;
}

const copy = (g: View): Shown => ({ men: g.men.map((m) => ({ ...m })), blocks: new Set(g.blocks), fast: false });

export default function ZwScene(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const p = useRef(props);
  p.current = props;
  const st = useRef<{ w: World | null; shown: Shown | null; seq: number; sel: number; queue: { game: View; events: zinnenwacht.GameEvent[] }[]; pumping: boolean; sent: number; dead: boolean; sound: ReturnType<typeof soundscape> | null }>({
    w: null,
    shown: null,
    seq: -1,
    sel: -1,
    queue: [],
    pumping: false,
    sent: -1,
    dead: false,
    sound: null,
  });

  /** what I may do right now: the knights I can move, where the picked one can go, or where a barrier may stand */
  function draw() {
    const s = st.current;
    const { game: g, myId } = p.current;
    if (!s.w || !s.shown) return;
    const mine = g.players[g.current]?.id === myId && s.seq === g.seq && !s.pumping && s.sent !== g.seq && g.phase !== 'gameOver';
    let allowed = new Map<number, number[]>();
    let selectable: Man[] = [];
    if (mine && g.phase === 'moving') {
      const opts = zinnenwacht.options(g);
      const idx = [...opts.keys()];
      selectable = idx.map((i) => s.shown!.men[i]!);
      if (s.sel < 0 || !opts.has(s.sel)) s.sel = idx.length && idx.every((i) => g.men[i]!.at === g.men[idx[0]!]!.at) ? idx[0]! : -1;
      if (s.sel >= 0) allowed = opts.get(s.sel)!;
    } else if (mine && g.phase === 'placing') {
      for (const k of zinnenwacht.freeStones(g)) allowed.set(k, []);
      s.sel = -1;
    } else s.sel = -1;
    s.w.sync(s.shown, allowed, selectable, s.sel >= 0 ? s.shown.men[s.sel] : null);
  }

  /** a refused move gives the board back after a moment */
  function sentAt(seq: number) {
    st.current.sent = seq;
    setTimeout(() => {
      if (st.current.sent === seq) {
        st.current.sent = -1;
        draw();
      }
    }, 3000);
  }

  function pick(id: number | Man | undefined) {
    const s = st.current;
    const { game: g } = p.current;
    if (id === undefined || !s.shown || s.pumping || s.seq !== g.seq || s.sent === g.seq) return;
    if (typeof id === 'object') {
      const i = s.shown.men.indexOf(id);
      if (i >= 0 && zinnenwacht.options(g).has(i)) {
        s.sel = i;
        draw();
      }
      return;
    }
    if (g.phase === 'placing' && zinnenwacht.freeStones(g).includes(id)) {
      sentAt(g.seq);
      draw();
      p.current.onPlace(id);
    } else if (g.phase === 'moving' && s.sel >= 0 && zinnenwacht.options(g).get(s.sel)?.has(id)) {
      const man = s.sel;
      sentAt(g.seq);
      draw();
      p.current.onMove(man, id);
    }
  }

  async function pump() {
    const s = st.current;
    if (s.pumping || !s.w) return;
    s.pumping = true;
    p.current.onBusy(true);
    try {
      while (s.queue.length && !s.dead) {
        const { game: g, events } = s.queue.shift()!;
        const shown = s.shown!;
        // animate only the very next step; anything else (a rejoin, a missed update) is shown as it is
        if (s.seq === g.seq - 1) {
          for (const e of events) {
            if (s.dead) return;
            if (e.type === 'rolled') await s.w!.die.land(e.roll, matchMedia('(prefers-reduced-motion: reduce)').matches);
            else if (e.type === 'moved') {
              const man = shown.men[e.man]!;
              await s.w!.walk(shown, man, e.path);
              zinnenwacht.land(shown as zinnenwacht.Board, man, e.path[e.path.length - 1]!);
              s.sound?.cue('tap');
            } else if (e.type === 'placed') {
              await s.w!.place(e.at);
              shown.blocks.add(e.at);
            } else if (e.type === 'gameOver') s.sound?.result(true);
          }
        }
        s.shown = copy(g);
        s.seq = g.seq;
        s.sound?.result(g.phase === 'gameOver');
        draw();
      }
    } finally {
      s.pumping = false;
      if (!s.dead) {
        p.current.onBusy(false);
        draw();
      }
    }
  }

  useEffect(() => {
    const s = st.current;
    s.dead = false;
    const sound = soundscape();
    s.sound = sound;
    const w = world(canvas.current!, pick, sound.cue, () => p.current.onRoll());
    s.w = w;
    s.shown = copy(p.current.game);
    s.seq = p.current.game.seq;
    w.home();
    w.die.show(p.current.game.roll);
    p.current.onApi({ magnify: (x) => w.magnify(x), home: () => w.home(), stube: () => w.stube(), setPan: (on) => w.setPan(on), roll: () => w.die.roll() });
    sound.start();
    draw();
    p.current.onReady();
    return () => {
      s.dead = true;
      s.w = null;
      sound.stop();
      w.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const s = st.current;
    if (!s.w || props.game.seq === s.seq) return;
    s.queue.push({ game: props.game, events: props.events });
    void pump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.game.seq]);

  const plates = props.game.players.map((q, i) => ({ house: q.house, name: q.name, on: props.game.phase === 'gameOver' ? q.id === props.game.winner : i === props.game.current }));
  useEffect(() => {
    st.current.w?.names(plates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(plates)]);
  useEffect(() => {
    st.current.w?.die.may(props.mayRoll);
  }, [props.mayRoll]);
  useEffect(() => {
    // once the winners' page has faded in
    const t = setTimeout(() => st.current.w?.rest(props.game.phase === 'gameOver'), props.game.phase === 'gameOver' ? 6000 : 0);
    return () => clearTimeout(t);
  }, [props.game.phase]);
  useEffect(() => {
    st.current.w?.die.wear(props.skin);
  }, [props.skin]);
  useEffect(() => {
    if (props.refused) st.current.w?.die.giveUp();
  }, [props.refused]);

  return <canvas ref={canvas} className="absolute inset-0 size-full touch-none" aria-label="Spielbrett. Ziehen zum Drehen, Rechtsziehen zum Verschieben." />;
}
