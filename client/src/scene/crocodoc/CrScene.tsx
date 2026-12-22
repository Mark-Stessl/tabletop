// The Crocodoc table as a React component: a div the three.js scene (croco.js) fills. Presses of
// every player come in as events and are shown one after the other; `onBusy` says when the table is
// still showing one, so the HUD can wait.

import { useEffect, useRef } from 'react';
import type { crocodoc } from '@tabletop/shared';
import { resetTopDown, useTopDown } from '../topDown';
import { play } from '../../audio/sound';
import { createCroco, type Croco } from './croco.js';

interface Props {
  animal: 'croco' | 'bear' | 'lion' | 'dragon';
  game: crocodoc.View;
  events: crocodoc.GameEvent[];
  eventsSeq: number;
  /** my colour: the sleeve of the hand that aims at the teeth */
  color: string;
  canPress: boolean;
  onPress: (tooth: number) => void;
  onBusy: (busy: boolean) => void;
  onReady: () => void;
}

export default function CrScene({ animal, game, events, eventsSeq, color, canPress, onPress, onBusy, onReady }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const scene = useRef<Croco | null>(null);
  const props = useRef({ game, onPress, onBusy, onReady, color, canPress });
  props.current = { game, onPress, onBusy, onReady, color, canPress };
  const pending = useRef(0);
  const { on: overhead } = useTopDown();

  useEffect(() => {
    const el = box.current!;
    const s = createCroco(el, {
      onPress: (tooth) => props.current.onPress(tooth),
      onReady: () => props.current.onReady(),
      onSnap: () => play('crSnap'),
      onSettled: () => {
        pending.current = Math.max(0, pending.current - 1);
        if (!pending.current) props.current.onBusy(false);
      },
    }, animal);
    scene.current = s;
    s.sync(props.current.game.used);
    s.setHandColor(props.current.color);
    s.setCanPress(props.current.canPress);
    return () => {
      scene.current = null;
      pending.current = 0;
      s.dispose();
      resetTopDown();
    };
  }, [animal]);

  // what just happened at the table, shown one press after the other
  const seen = useRef(eventsSeq);
  useEffect(() => {
    if (seen.current === eventsSeq) return;
    seen.current = eventsSeq;
    const s = scene.current;
    if (!s) return;
    const color = (id: string) => game.players.find((p) => p.id === id)?.color;
    for (const e of events) {
      if (e.type !== 'pressed') continue;
      pending.current++;
      props.current.onBusy(true);
      s.press(e.tooth, e.bite, color(e.player));
      play('crTap');
    }
    s.sync(game.used);
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventsSeq]);

  useEffect(() => scene.current?.setCanPress(canPress), [canPress]);

  // the cabin is under water: now and then a small bubble
  useEffect(() => {
    let id = 0;
    const next = () => {
      id = window.setTimeout(() => {
        play('crBubble');
        if (Math.random() < 0.4) window.setTimeout(() => play('crBubble'), 120 + Math.random() * 160);
        next();
      }, 3000 + Math.random() * 4500);
    };
    next();
    return () => window.clearTimeout(id);
  }, []);
  const turnColor = game.players[game.current]?.color ?? '#ffbf44';
  useEffect(() => scene.current?.setTurnColor(turnColor), [animal, turnColor]);
  useEffect(() => scene.current?.setHandColor(color), [color]);
  useEffect(() => scene.current?.setOverhead(overhead), [overhead]);

  return <div ref={box} className="absolute inset-0 touch-none" />;
}
