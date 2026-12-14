import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { setDiceBoard } from './constants';
import { simulateAutoThrow } from './gesture';
import { loadPhysics } from './physics';

describe('a thrown die', () => {
  // on the hexagon it used to spin on the spot for seconds after landing
  it.each([4, 6])('comes to rest quickly on the %i-player board', async (board) => {
    await loadPhysics();
    setDiceBoard(board);
    let slow = 0;
    for (let i = 0; i < 60; i++) {
      const azimuth = ((i % board) * Math.PI * 2) / board;
      const sim = simulateAutoThrow(new THREE.Vector3(4.1, 0.3, 7), new THREE.Quaternion(), azimuth, [], i % 2 === 0);
      if (sim.frames.length / 7 > 260) slow++;
    }
    setDiceBoard(4);
    expect(slow).toBeLessThan(3);
  });
});
