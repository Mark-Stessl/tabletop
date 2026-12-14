import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { DieController, type DieEnv } from './controller';
import { valueOnTop } from './steer';

vi.mock('../../audio/sound', () => ({ play: () => undefined }));
// a throw that lands flat where it was let go
vi.mock('./physics', () => ({
  physicsReady: () => true,
  loadPhysics: () => Promise.resolve(),
  simulateThrow: () => ({ frames: Array.from({ length: 60 }, () => [0, 0.25, 0, 0, 0, 0, 1]).flat(), restQuat: new THREE.Quaternion() }),
}));

describe('die after my throw', () => {
  it('keeps its value when the next roll is already drawn', () => {
    const animator = { dice: null, busy: false, sounds: false, positions: new Map(), settleDice: () => undefined };
    const onThrow = vi.fn();
    const env = { animator, myColor: 'red', azimuth: 0, canRoll: true, preroll: 3, onThrow } as unknown as DieEnv;
    const die = new DieController(env, new THREE.Vector3(), 0, 6);
    let now = 0;
    const run = (seconds: number) => {
      for (let t = 0; t < seconds; t += 1 / 60) die.update((now += 1000 / 60), 1 / 60);
    };
    die.autoThrow();
    for (let i = 0; i < 600 && !onThrow.mock.calls.length; i++) run(1 / 60);
    // another try is mine: its value arrives before this die has landed
    env.preroll = 5;
    run(3);
    expect(die.mode).toBe('rest');
    expect(valueOnTop(die.quat, die.pip)).toBe(3);
  });
});
