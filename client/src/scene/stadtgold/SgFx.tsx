// Money and card effects driven by the animator (animator.coinFx / cardFx):
//  - coins: a little stream of gold coins arcs from payer to payee (bank / pot = board centre)
//  - card: the drawn card lifts off its deck, turns to face the camera with its real text, holds in a
//    reading position, then settles back onto the deck
//  - deck cue: when a card is due, a bouncing arrow and a pulsing ring mark the deck; the drawing
//    player clicks the deck to pull the card (others see the cue for a moment)
// The HUD shows the same text afterwards as a flat, always-readable version.

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { stadtgold } from '@tabletop/shared';
import type { SgLang } from './contract';
import type { SgAnimator } from './animator';
import { DECK_SPOTS, PRINT_Y } from './geometry';
import { DECK_TOP_Y } from './SgTable';
import { cardIndex, drawCardFace } from './cardArt';

const MAX_COINS = 48;
const COIN_R = 0.11;
const coinGeo = new THREE.CylinderGeometry(COIN_R, COIN_R, 0.025, 20);
const coinMat = new THREE.MeshStandardMaterial({ color: '#e2b13c', metalness: 0.85, roughness: 0.3 });

const ease = (u: number) => u * u * (3 - 2 * u);

/** how far in front of the camera the card is held while being read */
const READ_DIST = 7;
const qA = new THREE.Quaternion();
const qB = new THREE.Quaternion();
const vA = new THREE.Vector3();
const vB = new THREE.Vector3();
const vC = new THREE.Vector3();
const vD = new THREE.Vector3();
const dir = new THREE.Vector3();
const flipY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

export function SgFx({ animator, boardId, lang }: { animator: SgAnimator; boardId?: string; lang: SgLang }) {
  const camera = useThree((s) => s.camera);
  const faceKey = useRef('');
  const coins = useRef<THREE.InstancedMesh>(null);
  const card = useRef<THREE.Group>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const back = useMemo(() => faceTexture('#f3ead8', '', '', '#c9b48a'), []);
  useEffect(() => () => back.dispose(), [back]);
  const faceMat = useRef<THREE.MeshBasicMaterial>(null);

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
            c.from[1] + (c.to[1] - c.from[1]) * e + Math.sin(Math.PI * u) * (1.6 + dist * 0.14),
            c.from[2] + (c.to[2] - c.from[2]) * e + Math.cos(i * 2.4) * 0.08 * (1 - u),
          );
          tmp.rotation.set(u * 9 + i, 0, u * 5);
          tmp.scale.setScalar(1.7 * Math.min(1, u * 6, (1 - u) * 6));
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
        g.visible = true;
        // on the deck: lying face down (back up), long side along the deck
        vA.set(spot.x, DECK_TOP_Y + 0.01, spot.z);
        qA.setFromEuler(new THREE.Euler(-Math.PI / 2, spot.yaw, 0, 'YXZ')).multiply(flipY);
        // reading position: square to the camera, a little below the screen centre
        camera.getWorldDirection(vB);
        vB.multiplyScalar(READ_DIST).add(camera.position);
        vB.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), -0.35);
        qB.copy(camera.quaternion);
        // back into the pack: first face down beside the deck (on the side towards the camera), half
        // way up the stack, then slid in between the cards
        const midY = (DECK_TOP_Y + PRINT_Y) / 2;
        dir.set(Math.sin(spot.yaw), 0, Math.cos(spot.yaw));
        if (dir.dot(vC.set(camera.position.x - spot.x, 0, camera.position.z - spot.z)) < 0) dir.negate();
        vD.set(spot.x, midY, spot.z);
        vC.copy(vD).addScaledVector(dir, spot.d * 0.82 + 0.15);
        // 0–0.2 lift + turn to the camera, 0.2–0.66 held for reading, 0.66–0.84 down beside the deck, 0.84–1 slid in
        if (u < 0.66) {
          const k = u < 0.2 ? ease(u / 0.2) : 1;
          g.position.lerpVectors(vA, vB, k);
          g.position.y += Math.sin(Math.PI * k) * 0.6 + Math.sin(now * 0.004) * 0.03 * k;
          g.quaternion.slerpQuaternions(qA, qB, k);
        } else if (u < 0.84) {
          const k = ease((u - 0.66) / 0.18);
          g.position.lerpVectors(vB, vC, k);
          g.position.y += Math.sin(Math.PI * k) * 0.5;
          g.quaternion.slerpQuaternions(qB, qA, k);
        } else {
          const k = ease((u - 0.84) / 0.16);
          g.position.lerpVectors(vC, vD, k);
          g.quaternion.copy(qA);
        }
        const key = `${f.deck}:${f.cardId}:${lang}`;
        if (faceMat.current && faceKey.current !== key) {
          faceKey.current = key;
          const card = boardId ? findCard(boardId, f.deck, f.cardId) : undefined;
          const st = DECK_LOOK[f.deck];
          faceMat.current.map?.dispose();
          const cv = document.createElement('canvas');
          let idx = 0;
          try {
            idx = boardId ? cardIndex(stadtgold.getBoard(boardId), f.deck, f.cardId) : 0;
          } catch {
            idx = 0;
          }
          drawCardFace(cv, { color: st.color, glyph: st.glyph, deckName: st[lang] }, card, card?.text[lang] ?? '', idx);
          const tx = new THREE.CanvasTexture(cv);
          tx.colorSpace = THREE.SRGBColorSpace;
          tx.anisotropy = 8;
          faceMat.current.map = tx;
          faceMat.current.needsUpdate = true;
        }
      }
    }
  });

  const w = DECK_SPOTS.chance.w * 0.82;
  const h = DECK_SPOTS.chance.d * 0.82;
  return (
    <>
      <instancedMesh ref={coins} args={[coinGeo, coinMat, MAX_COINS]} count={0} castShadow frustumCulled={false} />
      <DeckCue animator={animator} lang={lang} />
      <group ref={card} visible={false}>
        <mesh>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial ref={faceMat} toneMapped={false} />
        </mesh>
        <mesh rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial map={back} roughness={0.7} />
        </mesh>
      </group>
    </>
  );
}

const DECK_LOOK = {
  chance: { color: '#e07a2f', glyph: '?', de: 'ZUFALL', en: 'CHANCE' },
  community: { color: '#2f6f9f', glyph: '★', de: 'GEMEINSCHAFT', en: 'COMMUNITY' },
} as const;

function findCard(boardId: string, deck: stadtgold.DeckId, id: string): stadtgold.Card | undefined {
  try {
    const b = stadtgold.getBoard(boardId);
    return (deck === 'chance' ? b.chance : b.community).find((c) => c.id === id);
  } catch {
    return undefined;
  }
}

/** card face: coloured frame, cream field, glyph, deck name and the card's text */
function faceTexture(color: string, glyph: string, text: string, frame = color, title = '') {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 458;
  const x = c.getContext('2d')!;
  x.fillStyle = frame;
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fbf5e8';
  x.fillRect(14, 14, c.width - 28, c.height - 28);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  if (glyph && !text) {
    x.fillStyle = color;
    x.font = 'bold 170px Georgia, serif';
    x.fillText(glyph, c.width / 2, c.height / 2 + 8);
  }
  if (text) {
    const W = c.width;
    x.fillStyle = color;
    x.font = 'bold 22px Georgia, serif';
    x.fillText(title, W / 2, 54);
    x.font = 'bold 64px Georgia, serif';
    x.globalAlpha = 0.18;
    x.fillText(glyph, W / 2, c.height - 70);
    x.globalAlpha = 1;
    // wrap the text into the middle of the card, shrinking the font for long texts
    x.fillStyle = '#2a2418';
    let size = 30;
    let lines: string[] = [];
    for (; size >= 16; size -= 2) {
      x.font = `600 ${size}px Georgia, serif`;
      lines = wrap(x, text, W - 64);
      if (lines.length * size * 1.25 <= c.height - 190) break;
    }
    const lh = size * 1.25;
    const y0 = c.height / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((l, i) => x.fillText(l, W / 2, y0 + i * lh));
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function wrap(x: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/)) {
    const t = line ? `${line} ${w}` : w;
    if (line && x.measureText(t).width > max) {
      out.push(line);
      line = w;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

const arrowMat = new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffb020', emissiveIntensity: 0.6, roughness: 0.35 });
const shaftGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.45, 12).translate(0, 0.42, 0);
const headGeo = new THREE.ConeGeometry(0.24, 0.32, 16).rotateX(Math.PI).translate(0, 0.04, 0);
const ringGeo = new THREE.RingGeometry(0.92, 1.08, 48).rotateX(-Math.PI / 2);

/** a card is due: bouncing arrow over the deck, a pulsing ring around it, click to draw */
function DeckCue({ animator, lang }: { animator: SgAnimator; lang: SgLang }) {
  const group = useRef<THREE.Group>(null);
  const arrow = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const label = useRef<HTMLDivElement>(null);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  useEffect(() => () => ringMat.dispose(), [ringMat]);
  const gl = useThree((st) => st.gl);

  useFrame(() => {
    const g = group.current;
    const w = animator.cardWait;
    if (label.current) label.current.style.display = w?.mine ? '' : 'none';
    if (!g) return;
    if (!w) {
      g.visible = false;
      return;
    }
    const spot = DECK_SPOTS[w.deck];
    g.visible = true;
    g.position.set(spot.x, DECK_TOP_Y, spot.z);
    const t = (animator.clock - w.start) / 1000;
    if (arrow.current) {
      arrow.current.position.y = 1.0 + Math.abs(Math.sin(t * 4)) * 0.45;
      arrow.current.rotation.y = t * 1.5;
      arrow.current.scale.setScalar(Math.min(1, t * 4));
    }
    if (ring.current) {
      const k = (t * 0.9) % 1;
      ring.current.scale.setScalar((Math.max(spot.w, spot.d) * 0.55) * (1 + k * 0.6));
      ringMat.color.set(DECK_LOOK[w.deck].color).lerp(new THREE.Color('#ffffff'), 0.25);
      ringMat.opacity = 0.9 * (1 - k);
    }
  });

  const spot = DECK_SPOTS.chance;
  return (
    <group ref={group} visible={false}>
      <group ref={arrow}>
        <mesh geometry={shaftGeo} material={arrowMat} castShadow />
        <mesh geometry={headGeo} material={arrowMat} castShadow />
      </group>
      <mesh ref={ring} geometry={ringGeo} material={ringMat} position={[0, 0.02, 0]} renderOrder={3} />
      {/* click target over the whole deck */}
      <mesh
        position={[0, 0.3, 0]}
        rotation={[0, spot.yaw, 0]}
        onClick={(e) => {
          e.stopPropagation();
          animator.pullCard();
        }}
        onPointerOver={() => animator.cardWait?.mine && (gl.domElement.style.cursor = 'pointer')}
        onPointerOut={() => (gl.domElement.style.cursor = '')}
      >
        <boxGeometry args={[spot.w * 1.1, 0.9, spot.d * 1.1]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Html position={[0, 2.1, 0]} center zIndexRange={[20, 0]}>
        <div
          ref={label}
          onClick={() => animator.pullCard()}
          style={{ display: 'none', cursor: 'pointer', whiteSpace: 'nowrap', padding: '6px 14px', borderRadius: 999, background: 'rgba(30,22,14,.85)', color: '#ffe3a3', font: '600 15px system-ui, sans-serif', boxShadow: '0 4px 18px rgba(0,0,0,.35)', border: '1px solid rgba(255,209,102,.6)' }}
        >
          {lang === 'de' ? 'Karte ziehen!' : 'Draw a card!'}
        </div>
      </Html>
    </group>
  );
}
