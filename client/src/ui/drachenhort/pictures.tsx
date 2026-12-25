// The pictures rendered from the 3D scene (scene/hort/pictures), loaded when a menu first wants one.

import { useEffect, useState } from 'react';
import type { Pics } from '../../scene/hort/pictures';

let ready: Pics | null = null;

export function useDhPictures() {
  const [pics, setPics] = useState(ready);
  useEffect(() => {
    if (pics) return;
    let live = true;
    import('../../scene/hort/pictures')
      .then((m) => m.dhPictures())
      .then((p) => {
        ready = p;
        if (live) setPics(p);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [pics]);
  return pics;
}
