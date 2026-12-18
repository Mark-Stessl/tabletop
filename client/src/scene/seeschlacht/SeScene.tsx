// The Seeschlacht table as a React component: a div the three.js scene (fleet/sea.js) fills. The shots of
// both captains come in as events and are shown one after the other (the camera flies to each cell);
// `onBusy` says when the table is still showing one, so the HUD can wait.

import { useEffect, useRef } from 'react';
import type { seeschlacht } from '@tabletop/shared';
import { play } from '../../audio/sound';
import { createSea, type Placement, type Sea } from '../fleet/sea.js';

type View = seeschlacht.View;
type Mode = 'setup' | 'aim' | 'wait' | 'over';

interface Props {
  game: View;
  myId: string;
  events: seeschlacht.GameEvent[];
  eventsSeq: number;
  mode: Mode;
  /** which board the camera rests on when nothing is shot */
  look: 'own' | 'radar' | 'overview' | 'room';
  canFire: boolean;
  /** placing: a fresh random fleet is pushed in by changing this */
  fleet: Placement[] | null;
  fleetKey: number;
  onFire: (cell: number) => void;
  onFleet: (f: Placement[], selection: number) => void;
  onNote: (t: string) => void;
  onBusy: (busy: boolean) => void;
  onReady: () => void;
  apiRef: (s: Sea | null) => void;
}

export default function SeScene({ game, myId, events, eventsSeq, mode, look, canFire, fleet, fleetKey, onFire, onFleet, onNote, onBusy, onReady, apiRef }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const scene = useRef<Sea | null>(null);
  const props = useRef({ onFire, onFleet, onNote, onBusy, onReady });
  props.current = { onFire, onFleet, onNote, onBusy, onReady };
  const pending = useRef(0);

  const sync = (s: Sea, g: View) => {
    const me = g.players.findIndex((p) => p.id === myId);
    const foe = 1 - me;
    s.sync({ mine: g.players[me]?.shots ?? [], theirs: g.players[foe]?.shots ?? [], enemyShips: g.enemy.filter((e) => e.sunk) });
  };

  useEffect(() => {
    const s = createSea(box.current!, {
      onFire: (c) => props.current.onFire(c),
      onFleet: (f, sel) => props.current.onFleet(f, sel),
      onNote: (t) => props.current.onNote(t),
      onShotStart: () => play('seFire'),
      onImpact: (_side, result) => {
        play(result === 'miss' ? 'seMiss' : result === 'sunk' ? 'seSunk' : 'seHit');
      },
      onSettled: () => {
        pending.current = Math.max(0, pending.current - 1);
        if (!pending.current) props.current.onBusy(false);
      },
    });
    scene.current = s;
    apiRef(s);
    if (game.mine) s.setFleet(game.mine as Placement[]);
    sync(s, game);
    s.setPhase(mode);
    s.look(look);
    s.setCanFire(canFire);
    props.current.onReady();
    return () => {
      scene.current = null;
      apiRef(null);
      pending.current = 0;
      s.dispose();
    };
    // the scene lives as long as the screen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // a new game on the same table: wipe it
  const round = useRef(game.players.map((p) => p.id).join() + (game.phase === 'placing' ? 'p' : ''));
  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    if (game.phase === 'placing' && game.mine === null && fleet) s.setFleet(fleet);
  }, [fleetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const seen = useRef(eventsSeq);
  useEffect(() => {
    if (seen.current === eventsSeq) return;
    seen.current = eventsSeq;
    const s = scene.current;
    if (!s) return;
    if (events.some((e) => e.type === 'started')) {
      s.reset();
      round.current = '';
      if (fleet) s.setFleet(fleet);
    }
    for (const e of events) {
      if (e.type === 'placed' && e.player === myId && game.mine) s.setFleet(game.mine as Placement[]);
      if (e.type !== 'shot') continue;
      pending.current++;
      props.current.onBusy(true);
      const mine = e.by === myId;
      const sunk = mine && e.result === 'sunk' ? game.enemy.find((x) => x.ship === e.ship && x.sunk) : undefined;
      s.shot({ side: mine ? 'me' : 'foe', cell: e.cell, result: e.result, sunk });
    }
    if (game.phase === 'gameOver') s.revealEnemy(game.enemy);
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventsSeq]);

  useEffect(() => scene.current?.setPhase(mode), [mode]);
  useEffect(() => scene.current?.setCanFire(canFire), [canFire]);
  useEffect(() => scene.current?.look(look), [look]);

  return <div ref={box} className="absolute inset-0 touch-none" />;
}
