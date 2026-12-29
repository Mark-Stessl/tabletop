// Before the first round everyone draws a card from the pile, as in Wolkenkurbel: it lifts off, turns over in the air and
// lands in front of its player. The highest one begins, shines, and all of them go back onto the pile.

import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { orakel } from '@tabletop/shared';
import { orSound } from '../../audio/orakelSound';
import { OPENING } from '../../ui/orakel/openingTime';
import type { CardFx } from './cardFx';
import { CardMesh, DECK_AT, FACE_DOWN, clamp1, ease, inOut, type Pose } from './OrScene';

export interface OpeningDraw {
  /** one card per player, in the order of the seats */
  cards: orakel.Card[];
  /** who drew the highest */
  first: number;
}
const PILE = 0.037;

export function Opening({ draw, poses, fx }: { draw: OpeningDraw; poses: Pose[]; fx: CardFx }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  // by the clock, not by frames: the words above and the end of it all keep the same time
  const from = useRef(0);
  const heard = useRef(new Set<string>());
  const once = (key: string, f: () => void) => {
    if (heard.current.has(key)) return;
    heard.current.add(key);
    f();
  };
  const found = OPENING.from + (draw.cards.length - 1) * OPENING.gap + OPENING.fly + OPENING.show;
  useFrame(() => {
    from.current ||= performance.now();
    const s = (performance.now() - from.current) / 1000;
    const pile = DECK_AT.clone();
    pile.y += PILE;
    refs.current.forEach((o, i) => {
      if (!o) return;
      const at = s - OPENING.from - i * OPENING.gap;
      o.visible = at > 0;
      if (at <= 0) return;
      once(`draw${i}`, () => orSound('ziehen', 0.95, 0.3));
      const to = poses[i]!;
      const back = inOut(clamp1((s - OPENING.home - i * 0.05) / 0.5));
      if (back > 0) once(`home${i}`, () => orSound('ziehen', 0.5, 0.2));
      const u = clamp1(at / OPENING.fly);
      const k = u * u * u * (u * (6 * u - 15) + 10);
      if (u >= 1) once(`lie${i}`, () => orSound('legen', 0.7, to.p.x));
      const go = k * (1 - back);
      const win = i === draw.first ? ease(clamp1((s - found) / 0.45)) * (1 - back) : 0;
      const low = i === draw.first ? 0 : ease(clamp1((s - found) / 0.45)) * (1 - back);
      if (win > 0)
        once('won', () => {
          fx.begins(to.p);
          orSound('sonne', 0.8, to.p.x);
        });
      o.position.lerpVectors(pile, to.p, go);
      o.position.y += Math.sin(Math.PI * k) * 0.17 * (back ? 0 : 1) + Math.sin(Math.PI * back) * 0.1 + win * (0.05 + Math.sin(s * 2.4) * 0.004) - low * 0.0004;
      // it turns over between a tenth and three quarters of the way
      const turn = back ? 1 - clamp1(back / 0.7) : inOut(clamp1((u - 0.12) / 0.62));
      o.quaternion.slerpQuaternions(FACE_DOWN, to.q, turn);
      o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(win * 0.3, Math.sin(Math.PI * k) * (back ? 0 : 0.35), 0)));
      o.scale.setScalar(to.s * (1 + win * 0.22 - low * 0.08));
    });
  });
  return (
    <group>
      {draw.cards.map((c, i) => (
        <group key={i} ref={(o) => void (refs.current[i] = o)} visible={false}>
          <CardMesh card={c} />
        </group>
      ))}
    </group>
  );
}
