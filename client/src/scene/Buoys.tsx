// The buoys in 3D (the harbour town has its own props on the quay instead): a little float and lamp beside each action field (the field itself is painted on
// the sea chart), the word that floats up when a boat reaches one, and the cannon's ball.

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ACTION_INFO, actionAt, trackLength, type ActionKind, type BoardSize } from '@tabletop/shared';
import { HARBOUR_LIFT, harbourPlan, harbourScale, QUAY } from './harbour/plan';
import { piecePosition } from './layout';
import { mnHarbour } from './mnMap';
import { pieceKey, type SceneAnimator } from './animator';
import { ACTION_MS, POPUP_MS, popupText } from './buoyArt';

/** how far outward from its field a buoy floats */
const OUT = 0.48;
const dummy = new T.Object3D();

function painted(geometry: T.BufferGeometry, color: string, y: number) {
  const g = geometry.toNonIndexed();
  g.translate(0, y, 0);
  const tint = new T.Color(color);
  const count = g.getAttribute('position').count;
  const rgb = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) rgb.set([tint.r, tint.g, tint.b], i * 3);
  g.setAttribute('color', new T.BufferAttribute(rgb, 3));
  return g;
}

/** the word as a little enamel sign */
function sign(text: string, color: string) {
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d')!;
  const font = '700 64px Georgia, serif';
  c.font = font;
  canvas.width = Math.ceil(c.measureText(text).width) + 72;
  canvas.height = 108;
  c.font = font;
  c.beginPath();
  c.roundRect(5, 5, canvas.width - 10, canvas.height - 10, 46);
  c.fillStyle = color;
  c.fill();
  c.lineWidth = 8;
  c.strokeStyle = '#fff2ca';
  c.stroke();
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, canvas.width / 2, canvas.height / 2 + 3);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return { map, aspect: canvas.width / canvas.height };
}

export function Buoys({ board, animator }: { board: BoardSize; animator: SceneAnimator }) {
  const town = mnHarbour();
  const spots = useMemo(
    () =>
      Array.from({ length: trackLength(board) }, (_, field) => field).flatMap((field) => {
        const action = actionAt(field);
        if (!action) return [];
        const [x, y, z] = piecePosition('red', field, 0, board);
        if (town) {
          // the prop stands on the inner edge of the quay
          const { on, R } = harbourPlan(board);
          const [u, v] = on(Math.atan2(z, x), R - 0.5);
          const k = harbourScale(board);
          return [{ field, action, x: u * k, y: HARBOUR_LIFT + QUAY * k, z: v * k }];
        }
        const k = 1 + OUT / Math.hypot(x, z);
        return [{ field, action, x: x * k, y, z: z * k }];
      }),
    [board, town],
  );
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const floats = useRef<T.InstancedMesh>(null);
  const lamps = useRef<T.InstancedMesh>(null);
  const label = useRef<T.Sprite>(null);
  const ball = useRef<T.Mesh>(null);
  const signs = useRef(new Map<string, ReturnType<typeof sign>>());

  const shapes = useMemo(() => {
    const float = new T.CylinderGeometry(0.075, 0.1, 0.075, 16);
    float.translate(0, 0.04, 0);
    const lamp = mergeGeometries([
      painted(new T.CylinderGeometry(0.014, 0.014, 0.22, 8), '#fff2ca', 0.18),
      painted(new T.SphereGeometry(0.043, 12, 10), '#ffd75a', 0.31),
    ])!;
    return { float, lamp };
  }, []);

  useLayoutEffect(() => {
    const color = new T.Color();
    spots.forEach((s, i) => floats.current!.setColorAt(i, color.set(ACTION_INFO[s.action].color)));
    if (floats.current!.instanceColor) floats.current!.instanceColor.needsUpdate = true;
  }, [spots]);

  useEffect(
    () => () => {
      shapes.float.dispose();
      shapes.lamp.dispose();
      for (const s of signs.current.values()) s.map.dispose();
      signs.current.clear();
    },
    [shapes],
  );

  useFrame(({ clock }) => {
    const popup = animator.popup;
    const age = popup ? animator.time - popup.start : Infinity;
    spots.forEach((s, i) => {
      const bob = reduced ? 0 : Math.sin(clock.elapsedTime * 2 + i * 1.7) * 0.012;
      const hit = popup?.field === s.field && age < ACTION_MS ? Math.sin((age / ACTION_MS) * Math.PI) : 0;
      dummy.position.set(s.x, s.y + bob, s.z);
      dummy.scale.setScalar(1 + hit * 0.7);
      dummy.updateMatrix();
      floats.current!.setMatrixAt(i, dummy.matrix);
      lamps.current!.setMatrixAt(i, dummy.matrix);
    });
    floats.current!.instanceMatrix.needsUpdate = true;
    lamps.current!.instanceMatrix.needsUpdate = true;

    const sprite = label.current!;
    const shot = ball.current!;
    sprite.visible = shot.visible = false;
    const spot = popup && spots.find((s) => s.field === popup.field);
    if (!popup || !spot) return;

    if (age < POPUP_MS) {
      const text = popupText(popup.action, popup.done);
      let s = signs.current.get(text);
      if (!s) signs.current.set(text, (s = sign(text, ACTION_INFO[popup.action as ActionKind].color)));
      const material = sprite.material as T.SpriteMaterial;
      if (material.map !== s.map) {
        material.map = s.map;
        material.needsUpdate = true;
      }
      const t = age / POPUP_MS;
      const grow = reduced ? 1 : Math.min(1, 0.6 + t * 4);
      sprite.scale.set(0.46 * s.aspect * grow, 0.46 * grow, 1);
      sprite.position.set(spot.x, spot.y + 0.95 + (reduced ? 0 : t * 0.35), spot.z);
      material.opacity = Math.min(1, (1 - t) * 3);
      sprite.visible = true;
    }

    const target = popup.target && animator.positions.get(pieceKey(popup.target.color, popup.target.piece));
    if (target && age < ACTION_MS) {
      const t = age / ACTION_MS;
      shot.position.set(spot.x + (target.x - spot.x) * t, spot.y + 0.3 + (target.y - spot.y) * t + Math.sin(t * Math.PI) * 0.9, spot.z + (target.z - spot.z) * t);
      shot.visible = true;
    }
  });

  return (
    <group>
      <group visible={!town}>
      <instancedMesh key={`f${spots.length}`} ref={floats} args={[shapes.float, undefined, spots.length]} frustumCulled={false} raycast={() => {}}>
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>
      <instancedMesh key={`l${spots.length}`} ref={lamps} args={[shapes.lamp, undefined, spots.length]} frustumCulled={false} raycast={() => {}}>
        <meshStandardMaterial vertexColors roughness={0.4} emissive="#ffb630" emissiveIntensity={0.18} />
      </instancedMesh>
      </group>
      <sprite ref={label} visible={false} renderOrder={10} raycast={() => {}}>
        <spriteMaterial transparent depthTest={false} depthWrite={false} toneMapped={false} />
      </sprite>
      <mesh ref={ball} visible={false} raycast={() => {}}>
        <sphereGeometry args={[0.1, 14, 10]} />
        <meshStandardMaterial color="#1c2430" roughness={0.35} metalness={0.4} />
      </mesh>
    </group>
  );
}
