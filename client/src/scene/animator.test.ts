import { expect, it } from 'vitest';
import * as THREE from 'three';
import type { Color, GameEvent } from '@tabletop/shared';
import { SceneAnimator } from './animator';

// a boat that is knocked off its field knows where it points, all the way home
it('turns a captured boat at every moment of its way home', () => {
  const start = { red: [3, -1, -1, -1], blue: [-1, -1, -1, -1], green: [-1, -1, -1, -1], yellow: [16, -1, -1, -1] } as unknown as Record<Color, number[]>;
  const after = { ...start, red: [6, -1, -1, -1], yellow: [-1, -1, -1, -1] } as Record<Color, number[]>;
  const a = new SceneAnimator(start, 4);
  a.update(1000);
  a.play([{ type: 'moved', color: 'red', piece: 0, from: 3, to: 6 }, { type: 'captured', color: 'yellow', piece: 0, by: 'red' }] as unknown as GameEvent[], after);
  const q = new THREE.Quaternion();
  let turned = 0;
  for (let t = 1000; t < 6000; t += 16) {
    a.update(t);
    if (a.tweenOrientation('yellow-0', q)) {
      turned++;
      expect(Math.abs(q.length() - 1)).toBeLessThan(1e-6);
    }
  }
  expect(turned).toBeGreaterThan(20);
});
