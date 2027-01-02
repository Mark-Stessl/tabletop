import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DIE_HALF, onBoard, setDiceBoard } from './constants';
import { simulateAutoThrow } from './gesture';
import { BASIN } from '../harbour/plan';
import { loadPhysics, simulateThrow } from './physics';

describe('a thrown die', () => {
  // on the hexagon it used to spin on the spot for seconds after landing
  it.each([4, 6] as const)('comes to rest quickly on the %i-player board', async (board) => {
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

  it.each([4, 6] as const)('ends up afloat in the harbour basin or beside the board for %i, wherever it is thrown', async (board) => {
    await loadPhysics();
    setDiceBoard(board, true);
    const v = () => new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5);
    let [slow, long] = [0, 0];
    for (let i = 0; i < 60; i++) {
      const thrown = i % 2 ? simulateAutoThrow(new THREE.Vector3(4.1, 0.3, 7), new THREE.Quaternion(), ((i % board) * Math.PI * 2) / board, [], true) : simulateThrow({ p: v().multiplyScalar(14).setY(4.5), q: new THREE.Quaternion(), v: v().multiplyScalar(20), w: v().multiplyScalar(30) });
      const [x, y, z] = thrown.frames.slice(-7) as [number, number, number];
      if (i % 2) expect(onBoard(x, z)).toBe(true);
      // the water or the table, never a quay, a roof or the lighthouse
      expect(Math.abs(y - DIE_HALF - (onBoard(x, z) ? BASIN.water : 0))).toBeLessThan(0.08);
      const n = thrown.frames.length / 7;
      if (n > 260) slow++;
      long = Math.max(long, n);
    }
    setDiceBoard(4);
    expect(slow, `longest ${long}`).toBeLessThan(4);
  });
});
