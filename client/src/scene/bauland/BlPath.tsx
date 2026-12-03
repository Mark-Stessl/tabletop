// The glowing movement path (every field the figure will step on lights up in sequence) and the
// destination marker: a light column with "LANDING HERE <name>" floating above the target field.
// Shown during DISPLAYING_MOVEMENT_PATH and CHARACTER_MOVING; no downward arrow.

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { isCorner, tileCenter } from './layout';
import type { BlView } from './view';

const tileGeo = new THREE.PlaneGeometry(1, 1);

function labelTexture(text: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = 'rgba(15,12,8,0.82)';
  x.beginPath();
  x.roundRect(8, 40, 1008, 176, 48);
  x.fill();
  x.strokeStyle = color;
  x.lineWidth = 10;
  x.stroke();
  x.fillStyle = '#ffe9a8';
  x.textAlign = 'center';
  x.font = '800 60px "Inter", sans-serif';
  x.fillText('LANDING HERE', 512, 118);
  x.fillStyle = '#ffffff';
  x.font = '700 54px "Inter", sans-serif';
  x.fillText(text, 512, 186);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function BlPath({ view }: { view: BlView }) {
  const tiles = useRef<(THREE.Mesh | null)[]>([]);
  const marker = useRef<THREE.Group>(null);
  const label = useRef<THREE.Sprite>(null);
  const labelKey = useRef('');
  const mats = useMemo(
    () => Array.from({ length: 40 }, () => new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })),
    [],
  );
  const beamMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), []);

  useFrame((st) => {
    const g = view.game;
    const show = !!g && !!g.path && !g.path.teleport && (g.phase === 'DISPLAYING_MOVEMENT_PATH' || g.phase === 'CHARACTER_MOVING');
    const steps = show ? g!.path!.steps : [];
    const t = st.clock.elapsedTime;
    const reveal = g?.phase === 'DISPLAYING_MOVEMENT_PATH' ? view.phaseProgress() : 1;
    const walked = g?.phase === 'CHARACTER_MOVING' ? view.phaseProgress() * steps.length : 0;
    for (let k = 0; k < 40; k++) {
      const m = tiles.current[k];
      if (!m) continue;
      if (k >= steps.length) {
        m.visible = false;
        continue;
      }
      const f = steps[k]!;
      const c = tileCenter(f);
      const size = isCorner(f) ? 13 : 9;
      m.visible = true;
      m.position.set(c.x, 0.12, c.z);
      m.scale.set(size, size, 1);
      const on = Math.min(1, Math.max(0, reveal * steps.length * 1.2 - k));
      const passed = k + 1 <= walked;
      mats[k]!.opacity = passed ? 0.12 : on * (0.35 + 0.2 * Math.sin(t * 5 - k * 0.6));
      mats[k]!.color.set(k === steps.length - 1 ? '#ffb238' : '#ffd36b');
    }
    const mk = marker.current;
    if (mk) {
      mk.visible = show;
      if (show) {
        const c = tileCenter(g!.path!.to);
        mk.position.set(c.x, 0, c.z);
        const p = g!.players.find((x) => x.id === g!.current);
        const key = `${p?.name}|${p?.color}`;
        if (label.current && key !== labelKey.current) {
          labelKey.current = key;
          (label.current.material as THREE.SpriteMaterial).map?.dispose();
          (label.current.material as THREE.SpriteMaterial).map = labelTexture(p?.name ?? '', p?.color ?? '#ffd36b');
          (label.current.material as THREE.SpriteMaterial).needsUpdate = true;
        }
        if (label.current) label.current.position.y = 16 + Math.sin(t * 2) * 0.6;
        beamMat.opacity = 0.25 + 0.1 * Math.sin(t * 3);
      }
    }
  });

  return (
    <group>
      {mats.map((m, k) => (
        <mesh key={k} ref={(el) => void (tiles.current[k] = el)} geometry={tileGeo} material={m} rotation-x={-Math.PI / 2} visible={false} renderOrder={3} />
      ))}
      <group ref={marker} visible={false}>
        <mesh position={[0, 6, 0]} material={beamMat}>
          <cylinderGeometry args={[3.2, 4.2, 12, 32, 1, true]} />
        </mesh>
        <sprite ref={label} scale={[22, 5.5, 1]}>
          <spriteMaterial transparent depthTest={false} toneMapped={false} />
        </sprite>
      </group>
    </group>
  );
}
