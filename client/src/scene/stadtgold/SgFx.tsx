// Money and card effects driven by the animator (animator.coinFx / cardFx):
//  - coins: a little stream of gold coins arcs from payer to payee (bank / pot = board centre)
//  - card: the drawn card lifts off its deck, flips face up, hovers, then slides back down
// The HUD still shows the card text; this is the physical half of the moment.

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { SgAnimator } from './animator';
import { DECK_SPOTS } from './geometry';
import { DECK_TOP_Y } from './SgTable';

const MAX_COINS = 48;
const COIN_R = 0.11;
const coinGeo = new THREE.CylinderGeometry(COIN_R, COIN_R, 0.025, 20);
const coinMat = new THREE.MeshStandardMaterial({ color: '#e2b13c', metalness: 0.85, roughness: 0.3 });

const ease = (u: number) => u * u * (3 - 2 * u);

export function SgFx({ animator }: { animator: SgAnimator }) {
  const coins = useRef<THREE.InstancedMesh>(null);
  const card = useRef<THREE.Group>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const [chanceFace, communityFace, back] = useMemo(
    () => [faceTexture('#e07a2f', '?'), faceTexture('#2f6f9f', '★'), faceTexture('#f3ead8', '', '#c9b48a')],
    [],
  );
  const faceMat = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    const now = animator.clock;

    // ---- coins ----
    const im = coins.current;
    if (im) {
      animator.coinFx = animator.coinFx.filter((c) => now < c.start + c.ms + c.n * 60);
      let k = 0;
      for (const c of animator.coinFx) {
        for (let i = 0; i < c.n && k < MAX_COINS; i++) {
          // each coin leaves a little after the previous one
          const u = (now - c.start - i * 60) / c.ms;
          if (u < 0 || u > 1) continue;
          const e = ease(u);
          const dist = Math.hypot(c.to[0] - c.from[0], c.to[2] - c.from[2]);
          tmp.position.set(
            c.from[0] + (c.to[0] - c.from[0]) * e + Math.sin(i * 2.4) * 0.08 * (1 - u),
            c.from[1] + (c.to[1] - c.from[1]) * e + Math.sin(Math.PI * u) * (0.8 + dist * 0.12),
            c.from[2] + (c.to[2] - c.from[2]) * e + Math.cos(i * 2.4) * 0.08 * (1 - u),
          );
          tmp.rotation.set(u * 9 + i, 0, u * 5);
          tmp.scale.setScalar(Math.min(1, u * 6, (1 - u) * 6));
          tmp.updateMatrix();
          im.setMatrixAt(k++, tmp.matrix);
        }
      }
      im.count = k;
      im.instanceMatrix.needsUpdate = true;
    }

    // ---- card ----
    const g = card.current;
    const f = animator.cardFx;
    if (g) {
      if (!f || now > f.start + f.ms) {
        g.visible = false;
        if (f && now > f.start + f.ms) animator.cardFx = null;
      } else {
        const u = Math.max(0, (now - f.start) / f.ms);
        const spot = DECK_SPOTS[f.deck];
        // 0–0.3 rise + flip, 0.3–0.75 hover, 0.75–1 back down onto the deck
        const up = u < 0.3 ? ease(u / 0.3) : u < 0.75 ? 1 : 1 - ease((u - 0.75) / 0.25);
        const flip = u < 0.3 ? ease(u / 0.3) : u < 0.75 ? 1 : 1 - ease((u - 0.75) / 0.25);
        g.visible = true;
        g.position.set(spot.x * (1 - 0.6 * up), DECK_TOP_Y + 0.01 + up * 2.2 + Math.sin(now * 0.004) * 0.04 * up, spot.z * (1 - 0.6 * up));
        g.rotation.set(-Math.PI / 2 + up * 1.1, spot.yaw, 0, 'YXZ');
        g.rotateY(Math.PI * (1 - flip));
        if (faceMat.current) {
          const map = f.deck === 'chance' ? chanceFace : communityFace;
          if (faceMat.current.map !== map) {
            faceMat.current.map = map;
            faceMat.current.needsUpdate = true;
          }
        }
      }
    }
  });

  const w = DECK_SPOTS.chance.w * 0.82;
  const h = DECK_SPOTS.chance.d * 0.82;
  return (
    <>
      <instancedMesh ref={coins} args={[coinGeo, coinMat, MAX_COINS]} count={0} castShadow frustumCulled={false} />
      <group ref={card} visible={false}>
        <mesh>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial ref={faceMat} map={chanceFace} roughness={0.7} />
        </mesh>
        <mesh rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial map={back} roughness={0.7} />
        </mesh>
      </group>
    </>
  );
}

/** simple card face: coloured frame, cream field, big glyph */
function faceTexture(color: string, glyph: string, frame = color) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 366;
  const x = c.getContext('2d')!;
  x.fillStyle = frame;
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fbf5e8';
  x.fillRect(14, 14, c.width - 28, c.height - 28);
  if (glyph) {
    x.fillStyle = color;
    x.font = 'bold 170px Georgia, serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(glyph, c.width / 2, c.height / 2 + 8);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
