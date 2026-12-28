// The Drachenhort table in React: mounts the three.js scene once and hands it every new state.

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { drachenhort } from '@tabletop/shared';
import { subscribeDhPose } from '../../net/dhPoseLink';
import { createTable, type Hooks, type Role, type Table } from './table';

interface Props extends Hooks {
  game: drachenhort.View;
  role: Role;
  onReady: () => void;
}

export interface DhSceneHandle extends Pick<Table, 'took' | 'secured' | 'lost' | 'secure' | 'prepare'> {
  turn(way: 1 | -1): void;
  resetCamera(): void;
  restart(): void;
  wake(): void;
}

const DhScene = forwardRef<DhSceneHandle, Props>(function DhScene(props, ref) {
  const el = useRef<HTMLDivElement>(null);
  const table = useRef<Table | null>(null);
  const [up, setUp] = useState(false);
  const [failed, setFailed] = useState<Error | null>(null);
  const latest = useRef(props);
  latest.current = props;
  if (failed) throw failed;

  useImperativeHandle(ref, () => ({ turn: (way) => table.current?.turn(way), resetCamera: () => table.current?.resetCamera(), restart: () => table.current?.restart(), wake: () => table.current?.wake(), prepare: (g) => table.current?.prepare(g), took: (...a) => table.current?.took(...a), secure: () => table.current?.secure(), secured: (...a) => table.current?.secured(...a), lost: () => table.current?.lost() }), []);

  useEffect(() => {
    let gone = false;
    let stop = () => {};
    createTable(el.current!, {
      onMove: (p, d, seq) => latest.current.onMove(p, d, seq),
      onSettle: (seq, poses, taken) => latest.current.onSettle(seq, poses, taken),
      onDoing: (d) => latest.current.onDoing(d),
      onLook: (l) => latest.current.onLook(l),
      onCaught: (...a) => latest.current.onCaught(...a),
      onSecure: (seq) => latest.current.onSecure(seq),
    })
      .then((t) => {
        if (gone) return t.dispose();
        table.current = t;
        const off = subscribeDhPose((p, d, seq) => t.remote(p, d, seq));
        stop = () => {
          off();
          t.dispose();
          table.current = null;
        };
        setUp(true);
      })
      .catch((e: unknown) => !gone && setFailed(e instanceof Error ? e : new Error(String(e))));
    return () => {
      gone = true;
      stop();
    };
  }, []);

  const shown = useRef(false);
  useEffect(() => {
    if (!up) return;
    table.current?.update(props.game, props.role, props.game.players.length);
    if (shown.current) return;
    shown.current = true;
    requestAnimationFrame(() => requestAnimationFrame(() => latest.current.onReady()));
  }, [up, props.game, props.role]);

  return <div ref={el} className="absolute inset-0" />;
});

export default DhScene;
