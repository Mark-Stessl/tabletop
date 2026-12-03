// Camera: a city flyover during GAME_LOADING, then exactly two modes. Follow keeps the active
// figure (the current player, whoever it is) in view from outside the ring; Free hands the camera
// to orbit controls (drag / zoom / pan) and keeps it wherever the player leaves it.
// shortcut: buildings between camera and figure are not faded; add per-lot fading if they block often.

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { DICE_TRAY } from './layout';
import type { BlView } from './view';

const tmpPos = new THREE.Vector3();
const tmpTarget = new THREE.Vector3();

export function BlCamera({ view, interactive = true }: { view: BlView; interactive?: boolean }) {
  const controls = useRef<OrbitImpl>(null);
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(0, 260, 320);
    camera.lookAt(0, 0, 0);
  }, [camera]);

  useFrame((st, raw) => {
    const c = controls.current;
    const g = view.game;
    const dt = Math.min(0.1, raw);
    const intro = g?.phase === 'GAME_LOADING';
    const free = view.cameraMode === 'free' && !intro && interactive;
    if (c) c.enabled = interactive && (free || !g);
    if (!interactive) {
      // menu backdrop: slow orbit
      const a = st.clock.elapsedTime * 0.05;
      camera.position.set(Math.sin(a) * 260, 170, Math.cos(a) * 260);
      camera.lookAt(0, 0, 0);
      return;
    }
    if (intro) {
      const u = view.phaseProgress();
      const a = -0.6 + u * 2.4;
      const r = 300 - u * 140;
      camera.position.set(Math.sin(a) * r, 220 - u * 110, Math.cos(a) * r);
      camera.lookAt(0, 0, 0);
      c?.target.set(0, 0, 0);
      return;
    }
    if (free || !g) {
      c?.update();
      return;
    }
    // follow: rolling → look at the dice tray; else at the focused figure, from outside the board
    const id = view.focusId();
    const f = id ? view.figures.get(id) : null;
    const rolling = g.phase === 'READY_TO_ROLL' || g.phase === 'HOLDING_DICE' || g.phase === 'DICE_ROLLING' || g.phase === 'JAIL_DECISION';
    if (g.phase === 'STARTING_ORDER') {
      tmpTarget.set(0, 0, 0);
      tmpPos.set(0, 190, 150);
    } else if (rolling || !f) {
      tmpTarget.copy(DICE_TRAY);
      const me = view.myId ? (view.seatOf.get(view.myId) ?? 0) : 0;
      const a = [0, -Math.PI / 2, Math.PI, Math.PI / 2][me % 4]!;
      tmpPos.set(Math.sin(a) * 95, 95, Math.cos(a) * 95).add(DICE_TRAY);
    } else {
      tmpTarget.copy(f.pos);
      const out = f.pos.clone().setY(0);
      if (out.lengthSq() < 1) out.set(0, 0, 1);
      out.normalize();
      tmpPos.copy(f.pos).addScaledVector(out, 70).setY(62);
    }
    const k = 1 - Math.exp(-dt * 2.2);
    camera.position.lerp(tmpPos, k);
    if (c) {
      c.target.lerp(tmpTarget, k);
      camera.lookAt(c.target);
    } else camera.lookAt(tmpTarget);
  });

  return (
    <OrbitControls
      ref={controls as never}
      makeDefault
      enableDamping
      maxPolarAngle={Math.PI * 0.46}
      minDistance={25}
      maxDistance={520}
      target={[0, 0, 0]}
    />
  );
}
