// The oak inside a room: builds the same tree from the room's seed on every table, replays the pulls in order and,
// on the host's table, reports when the squirrels have settled (`ready`) and how many fell per pull (`done`).
import { useEffect, useRef } from 'react';
import { eichhoernchen, EC_SEAT_COLORS } from '@tabletop/shared';
import { EC_FUR } from '../../ui/eichhoernchen/EcIcons';
import { createOak, ready } from './oakScene.js';
import { startEcMusic } from './ecSound.js';

type Oak = import('./oakScene.js').Oak;
type View = eichhoernchen.View;

interface Props {
  game: View;
  names: string[];
  isHost: boolean;
  /** the branches this player may pull now (empty: none) */
  canPick: boolean;
  /** 0 play, 1 whole table, 2 behind my seat */
  view: number;
  mySeat: number;
  focusRod?: number;
  onPick: (rod: number, sign: 1 | -1) => void;
  /** host's table only */
  onFilled: (seq: number) => void;
  onScored: (seq: number, scored: number) => void;
  onHint: (text: string) => void;
  /** pulls are being shown: the table is busy */
  onBusy: (busy: boolean) => void;
  onReady: () => void;
}

export default function EcScene(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const oak = useRef<Oak | null>(null);
  const p = useRef(props);
  p.current = props;
  const st = useRef({ seed: -1, players: 0, filled: false, applied: 0, pumping: false, replaying: false, reported: -1 });

  // the latest game state is read by the pump, which runs outside of React's render
  async function pump() {
    const s = st.current;
    const o = oak.current;
    if (!o || !s.filled || s.pumping || s.replaying) return;
    s.pumping = true;
    try {
      const seed = s.seed;
      while (s.seed === seed && s.applied < p.current.game.moves.length) {
        const g = p.current.game;
        const k = s.applied;
        const m = g.moves[k]!;
        p.current.onBusy(true);
        const scored = await o.pull(m.rod, m.sign, m.by, false);
        if (s.seed !== seed) return;
        s.applied = k + 1;
        const now = p.current.game;
        // the host's table reports the last pull of a running match
        if (p.current.isHost && s.applied === now.moves.length && now.phase === 'moving' && s.reported !== now.seq) {
          s.reported = now.seq;
          p.current.onScored(now.seq, scored);
        }
      }
      p.current.onBusy(false);
    } finally {
      s.pumping = false;
    }
    // a pull may have arrived while the last one landed
    if (st.current.seed === s.seed && st.current.applied < p.current.game.moves.length) void pump();
  }

  useEffect(() => {
    let dead = false;
    let o: Oak | null = null;
    ready
      .then(() => {
        if (dead || !canvas.current) return;
        o = createOak(canvas.current, {
          onPick: (rod: number, sign: 1 | -1) => p.current.onPick(rod, sign),
          onHint: (t: string) => p.current.onHint(t),
          onFilled: () => {
            const s = st.current;
            s.filled = true;
            if (s.replaying) return;
            const g = p.current.game;
            if (p.current.isHost && g.phase === 'filling') p.current.onFilled(g.seq);
            void pump();
          },
        });
        oak.current = o;
        p.current.onReady();
        sync();
      })
      .catch((e: unknown) => console.error('oak physics', e));
    return () => {
      dead = true;
      oak.current = null;
      o?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** build the tree when the match (seed) is new; replay what happened when joining a running match */
  function sync() {
    const o = oak.current;
    const g = p.current.game;
    const s = st.current;
    if (!o) return;
    if (s.seed !== g.seed || s.players !== g.players.length) {
      s.seed = g.seed;
      s.players = g.players.length;
      s.filled = false;
      s.replaying = false;
      s.applied = 0;
      s.reported = -1;
      const names = p.current.names;
      const furs = p.current.game.players.map((pl) => EC_FUR[Math.max(0, EC_SEAT_COLORS.indexOf(pl.color as (typeof EC_SEAT_COLORS)[number]))]!);
      if (g.phase === 'filling' && g.moves.length === 0) {
        o.build(g.players.length, g.seed, names, false, furs);
      } else {
        // joined late (or reloaded): the oak is rebuilt at once, the pulls replayed without the show
        s.replaying = true;
        o.build(g.players.length, g.seed, names, true, furs);
        void (async () => {
          const seed = s.seed;
          const upTo = g.phase === 'moving' ? g.moves.length - 1 : g.moves.length;
          for (let k = 0; k < upTo && s.seed === seed; k++) {
            const m = g.moves[k]!;
            await o.pull(m.rod, m.sign, m.by, true);
            s.applied = k + 1;
          }
          if (s.seed === seed) s.replaying = false;
          void pump();
        })();
      }
    }
    o.scores(g.current, g.points, g.phase === 'gameOver');
    const legal = g.phase === 'pulling' && p.current.canPick ? eichhoernchen.legalRods(g) : [];
    o.highlight(legal);
    void pump();
  }

  useEffect(() => startEcMusic(), []);
  useEffect(() => oak.current?.focus(props.focusRod ?? -1), [props.focusRod]);
  useEffect(sync, [props.game, props.canPick, props.names.join('|')]);
  useEffect(() => {
    oak.current?.setSeat(props.mySeat);
  }, [props.mySeat]);
  useEffect(() => {
    oak.current?.setView(props.view);
  }, [props.view]);

  return <canvas ref={canvas} className="absolute inset-0 size-full cursor-grab touch-none active:cursor-grabbing" aria-label="Eiche – Ziehen zum Drehen, Mausrad zum Zoomen" />;
}
