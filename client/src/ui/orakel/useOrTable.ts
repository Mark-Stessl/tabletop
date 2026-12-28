// Plays Orakel's events one after another, so the table and the HUD show what happened in order:
// a card flies in, the trick is swept to its winner, the round is scored, the next one is dealt.
// The HUD keeps showing the view it had until everything queued before the newest view has played.

import { useEffect, useRef, useState } from 'react';
import { orakel } from '@tabletop/shared';
import { orSound } from '../../audio/orakelSound';

type View = orakel.View;
type GameEvent = orakel.GameEvent;
type Play = orakel.Play;

export interface Scored {
  round: number;
  results: Extract<GameEvent, { type: 'scored' }>['results'];
}

export interface OrTable {
  /** the view the HUD shows (catches up once the queue has played) */
  view: View;
  /** cards on the table right now */
  trick: Play[];
  /** the trick being swept to its winner (cleared after the sweep) */
  sweep: { winner: string; plays: Play[]; key: number } | null;
  /** the round result on screen */
  scored: Scored | null;
  /** tricks taken this round, as shown on the table */
  won: Record<string, number>;
  /** bumps with every new deal (the table deals the cards out) */
  dealKey: number;
  /** the queue is still playing */
  busy: boolean;
  /** last event shown, for banners */
  last: GameEvent | null;
  lastKey: number;
}

const wonOf = (v: View) => Object.fromEntries(v.players.map((p) => [p.id, p.tricks]));

export function useOrTable(game: View, events: GameEvent[], eventsSeq: number): OrTable {
  const [t, setT] = useState<OrTable>(() => ({
    view: game,
    trick: game.trick,
    sweep: null,
    scored: null,
    won: wonOf(game),
    dealKey: 0,
    busy: false,
    last: null,
    lastKey: 0,
  }));
  const queue = useRef<{ e: GameEvent | null; view: View }[]>([]);
  const running = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // what was already there when the screen opened counts as shown
  const seenSeq = useRef(eventsSeq);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (eventsSeq === seenSeq.current) return;
    seenSeq.current = eventsSeq;
    // a snapshot without events (someone joined, reconnects): just the view, after the queue
    if (events.length === 0) queue.current.push({ e: null, view: game });
    events.forEach((e, i) => queue.current.push({ e, view: i === events.length - 1 ? game : (null as unknown as View) }));
    if (!running.current) step();
    // only when a new snapshot arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventsSeq]);

  function step() {
    const next = queue.current.shift();
    if (!next) {
      running.current = false;
      setT((s) => ({ ...s, busy: false }));
      return;
    }
    running.current = true;
    const { e, view } = next;
    const ms = e ? orakel.animTime([e]) : 0;
    setT((s) => {
      const n: OrTable = { ...s, busy: true, last: e ?? s.last, lastKey: e ? s.lastKey + 1 : s.lastKey };
      if (view) n.view = view;
      if (!e) {
        if (view) {
          n.trick = view.trick;
          n.won = wonOf(view);
        }
        return n;
      }
      switch (e.type) {
        case 'dealt':
          n.trick = [];
          n.sweep = null;
          n.scored = null;
          n.won = {};
          n.dealKey = s.dealKey + 1;
          break;
        case 'played':
          n.trick = [...s.trick, { player: e.player, card: e.card }];
          break;
        case 'trickWon':
          n.trick = [];
          n.won = { ...s.won, [e.player]: (s.won[e.player] ?? 0) + 1 };
          n.sweep = { winner: e.player, plays: e.plays, key: s.lastKey + 1 };
          break;
        case 'scored':
          n.sweep = null;
          n.scored = { round: e.round, results: e.results };
          break;
        default:
          break;
      }
      return n;
    });
    if (e) {
      // drawing, landing and gathering cards are heard where they happen (scene/orakel)
      if (e.type === 'dealt') for (let i = 0; i < Math.min(14, e.count * 3); i++) orSound('geben', 0.75, Math.sin(i * 2.1) * 0.5, i * 0.075);
      else if (e.type === 'scored') orSound('punkte');
      else if (e.type === 'gameOver') orSound('orakel');
      else if (e.type === 'trumpMoved') orSound('sonne', 0.7);
    }
    timer.current = setTimeout(() => {
      // the round summary closes when the next deal arrives (or after its time, whichever is later)
      if (e?.type === 'scored') setT((s) => ({ ...s, scored: s.view.phase === 'gameOver' ? s.scored : null }));
      step();
    }, ms);
  }

  return t;
}
