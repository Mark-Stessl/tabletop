import { useVienna, cityDecks } from './cityView';
// Money and card effects driven by the animator (animator.coinFx / cardFx):
//  - coins: a little stream of gold coins arcs from payer to payee (bank / pot = board centre)
//  - card: the drawn card lifts off its deck and flies to the camera, where the big flat card takes
//    over (cardReveal.ts); once that is closed it drops back onto the deck
//  - deck cue: when a card is due, a bouncing arrow and a pulsing ring mark the deck; the drawing
//    player clicks the deck to pull the card (others see the cue for a moment)

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Billboard, Html } from '@react-three/drei';
import { stadtgold } from '@tabletop/shared';
import type { SgLang } from './contract';
import type { SgAnimator } from './animator';
import { MODEL_S, PRINT_Y, spaceRect } from './geometry';
import { BOARD_META } from './boardMeta';
import { DECK_TOP_Y } from './SgTable';
import { cardIndex, drawCardBack, drawCardFace } from './cardArt';
import { cardReveal } from './cardReveal';
import { coinGeometry, coinMaterials } from './coinModel';

const MAX_COINS = 48;
const COIN_R = 0.11;
const coinGeo = coinGeometry(COIN_R * 1.25, 0.03);

const ease = (u: number) => u * u * (3 - 2 * u);

/** how far in front of the camera the card ends its flight (it about fills the view there) */
const NEAR = 2.3;
const BACK_MS = 700;
const qA = new THREE.Quaternion();
const qB = new THREE.Quaternion();
const vA = new THREE.Vector3();
const vB = new THREE.Vector3();
const vC = new THREE.Vector3();
const flipY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

export function SgFx({ animator, boardId, lang }: { animator: SgAnimator; boardId?: string; lang: SgLang }) {
  const vienna = useVienna();
  const camera = useThree((s) => s.camera);
  const faceKey = useRef('');
  const coins = useRef<THREE.InstancedMesh>(null);
  const card = useRef<THREE.Group>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const backs = useMemo(() => {
    const tex = (d: stadtgold.DeckId) => {
      const c = document.createElement('canvas');
      drawCardBack(c, { color: DECK_LOOK[d].color, glyph: DECK_LOOK[d].glyph, deckName: DECK_LOOK[d][lang] });
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    };
    return { chance: tex('chance'), community: tex('community') };
  }, [lang]);
  useEffect(() => () => (backs.chance.dispose(), backs.community.dispose()), [backs]);
  const faceMat = useRef<THREE.MeshBasicMaterial>(null);
  const backMat = useRef<THREE.MeshBasicMaterial>(null);
  const cs = useRef({ fx: null as SgAnimator['cardFx'], phase: 'idle' as 'idle' | 'out' | 'wait' | 'back', t0: 0, ms: 1, held: false, seen: false, deck: 'chance' as stadtgold.DeckId });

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
    // out: lifts off the deck and flies up to the camera showing its cover, fading as the big flat
    // card flips open on screen (cardReveal); wait: hidden while that card is open; back: drops onto
    // the deck face down once it is closed
    const g = card.current;
    const f = animator.cardFx;
    const s = cs.current;
    if (f && f !== s.fx) {
      s.fx = f;
      s.phase = 'out';
      s.t0 = f.start;
      s.ms = f.ms;
      s.held = f.held;
      s.seen = false;
      s.deck = f.deck;
      setFace(f.deck, f.cardId);
    }
    if (!g) return;
    const spot = cityDecks(vienna)[s.deck];
    // on the deck: lying face down (cover up), long side along the deck
    vA.set(spot.x, DECK_TOP_Y + 0.01, spot.z);
    qA.setFromEuler(new THREE.Euler(-Math.PI / 2, spot.yaw, 0, 'YXZ')).multiply(flipY);
    let show = false;
    let alpha = 1;
    if (s.phase === 'out' && now >= s.t0) {
      const u = Math.min(1, (now - s.t0) / s.ms);
      // in front of the camera, cover towards it
      camera.getWorldDirection(vB);
      // (farther off while the lens is zoomed in, so it fills the view the same)
      vB.multiplyScalar(NEAR * camera.zoom).add(camera.position);
      qB.copy(camera.quaternion).multiply(flipY);
      // first a short lift and half turn above the deck, then the flight
      vC.copy(vA).setY(vA.y + 1.1);
      // someone else's card: lifted, then held up over the deck (it sways in their hand) before it flies
      const lift = s.held ? 0.16 : 0.3;
      const hold = s.held ? 0.58 : 0.3;
      if (u < lift) {
        const k = ease(u / lift);
        g.position.lerpVectors(vA, vC, k);
        g.quaternion.copy(qA);
        g.rotateZ(Math.sin(k * Math.PI) * 0.25);
      } else if (u < hold) {
        const k = (u - lift) / (hold - lift);
        g.position.copy(vC);
        g.position.y += Math.sin(k * Math.PI) * 0.35;
        g.quaternion.copy(qA);
        g.rotateX(-Math.sin(k * Math.PI) * 0.5);
        g.rotateZ(Math.sin(k * Math.PI * 2) * 0.12);
      } else {
        const k = ease((u - hold) / (1 - hold));
        g.position.lerpVectors(vC, vB, k);
        g.position.y += Math.sin(Math.PI * k) * 0.4;
        g.quaternion.slerpQuaternions(qA, qB, k);
      }
      alpha = u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1;
      show = true;
      if (u >= 1) {
        s.phase = 'wait';
        s.t0 = now;
        if (animator.cardFx === f) animator.cardFx = null;
        cardReveal.reveal(s.fx!.deck, s.fx!.cardId);
      }
    } else if (s.phase === 'wait') {
      if (cardReveal.open) s.seen = true;
      // the flat card was closed, never came (no HUD) or stays open very long: put the card back
      if ((s.seen && !cardReveal.open) || (!s.seen && now - s.t0 > 4000) || now - s.t0 > 30000) {
        s.phase = 'back';
        s.t0 = now;
      }
    } else if (s.phase === 'back') {
      const u = Math.min(1, (now - s.t0) / BACK_MS);
      const k = u * u;
      vC.copy(vA).setY(vA.y + 2.4);
      g.position.lerpVectors(vC, vA, k);
      g.quaternion.copy(qA);
      g.rotateZ((1 - u) * 0.6);
      alpha = Math.min(1, u * 5);
      show = true;
      if (u >= 1) s.phase = 'idle';
    }
    g.visible = show;
    if (show) {
      for (const m of [faceMat.current, backMat.current]) if (m) m.opacity = alpha;
    }
  });

  function setFace(deck: stadtgold.DeckId, cardId: string) {
    const key = `${deck}:${cardId}:${lang}`;
    if (!faceMat.current || faceKey.current === key) return;
    faceKey.current = key;
    const cardData = boardId ? findCard(boardId, deck, cardId) : undefined;
    const st = DECK_LOOK[deck];
    faceMat.current.map?.dispose();
    const cv = document.createElement('canvas');
    let idx = 0;
    try {
      idx = boardId ? cardIndex(stadtgold.getBoard(boardId), deck, cardId) : 0;
    } catch {
      idx = 0;
    }
    drawCardFace(cv, { color: st.color, glyph: st.glyph, deckName: st[lang] }, cardData, cardData?.text[lang] ?? '', idx);
    const tx = new THREE.CanvasTexture(cv);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    faceMat.current.map = tx;
    faceMat.current.needsUpdate = true;
    if (backMat.current) {
      backMat.current.map = backs[deck];
      backMat.current.needsUpdate = true;
    }
  }

  const w = cityDecks(vienna).chance.w * 0.82;
  const h = cityDecks(vienna).chance.d * 0.82;
  return (
    <>
      <instancedMesh ref={coins} args={[coinGeo, coinMaterials(), MAX_COINS]} count={0} castShadow frustumCulled={false} />
      <DeckCue animator={animator} lang={lang} />
      {!vienna && <KioskSigns boardId={boardId} />}
      <group ref={card} visible={false}>
        <mesh>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial ref={faceMat} toneMapped={false} transparent />
        </mesh>
        <mesh rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial ref={backMat} map={backs.chance} toneMapped={false} transparent />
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

const arrowMat = new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffb020', emissiveIntensity: 0.6, roughness: 0.35 });
const shaftGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.45, 12).translate(0, 0.42, 0);
const headGeo = new THREE.ConeGeometry(0.24, 0.32, 16).rotateX(Math.PI).translate(0, 0.04, 0);
const ringGeo = new THREE.RingGeometry(0.92, 1.08, 48).rotateX(-Math.PI / 2);

/** a card is due: bouncing arrow over the deck, a pulsing ring around it, click to draw */
function DeckCue({ animator, lang }: { animator: SgAnimator; lang: SgLang }) {
  const vienna = useVienna();
  const group = useRef<THREE.Group>(null);
  const arrow = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const label = useRef<HTMLDivElement>(null);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  useEffect(() => () => ringMat.dispose(), [ringMat]);
  const gl = useThree((st) => st.gl);
  const camera = useThree((st) => st.camera);

  useFrame(() => {
    const g = group.current;
    const w = animator.cardWait;
    if (label.current) label.current.style.display = w ? '' : 'none';
    if (label.current && w) label.current.textContent = w.mine ? (lang === 'de' ? 'Karte ziehen!' : 'Draw a card!') : lang === 'de' ? 'zieht eine Karte …' : 'is drawing a card …';
    if (!g) return;
    if (!w) {
      g.visible = false;
      return;
    }
    const spot = cityDecks(vienna)[w.deck];
    g.visible = true;
    g.position.set(spot.x, DECK_TOP_Y, spot.z);
    const t = (animator.clock - w.start) / 1000;
    if (arrow.current) {
      // zoomed in on the deck, the arrow would only hide the card (the ring still pulses)
      arrow.current.visible = camera.zoom < 1.5;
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

  const spot = cityDecks(vienna).chance;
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

// ---------- the big '?' over each chance kiosk ----------
// A gilded question mark hanging over the kiosk roof, always turned to the camera (so it never reads
// as a blob from the side), bobbing gently.

function questionTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const x = c.getContext('2d')!;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = 'bold 280px Georgia, serif';
  x.shadowColor = 'rgba(255, 200, 90, 0.9)';
  x.shadowBlur = 26;
  x.lineJoin = 'round';
  x.lineWidth = 16;
  x.strokeStyle = '#3a2508';
  x.strokeText('?', 128, 170);
  x.shadowBlur = 0;
  const g = x.createLinearGradient(0, 40, 0, 300);
  g.addColorStop(0, '#fff2bf');
  g.addColorStop(0.45, '#f1c64e');
  g.addColorStop(0.55, '#c8901f');
  g.addColorStop(1, '#f6d977');
  x.fillStyle = g;
  x.fillText('?', 128, 170);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** where a kiosk stands: across its space, in the row of the street lots */
function kioskSpot(i: number): [number, number] {
  const r = spaceRect(i);
  // the kiosk square fills the whole lot strip, like the station at index 5
  const d = Math.abs(BOARD_META.lots['5']![1]!);
  return Math.abs(r.cz) > Math.abs(r.cx) ? [r.cx, Math.sign(r.cz) * d] : [Math.sign(r.cx) * d, r.cz];
}

function KioskSigns({ boardId }: { boardId?: string }) {
  const spots = useMemo(() => {
    try {
      return stadtgold
        .getBoard(boardId ?? stadtgold.CITY_GOLD_BOARD.id)
        .spaces.filter((sp) => sp.kind === 'chance')
        .map((sp) => kioskSpot(sp.index));
    } catch {
      return [];
    }
  }, [boardId]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: questionTexture(), transparent: true, depthWrite: false, toneMapped: false }), []);
  useEffect(() => () => (mat.map?.dispose(), mat.dispose()), [mat]);
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    refs.current.forEach((g, i) => {
      if (!g) return;
      g.position.y = PRINT_Y + 0.95 * MODEL_S + Math.sin(t * 1.6 + i * 2) * 0.08;
      g.scale.setScalar(1 + Math.sin(t * 3.2 + i) * 0.04);
    });
  });
  return (
    <>
      {spots.map(([x, z], i) => (
        <group key={i} ref={(el) => void (refs.current[i] = el)} position={[x, PRINT_Y + 0.95 * MODEL_S, z]}>
          <Billboard>
            <mesh material={mat} renderOrder={4}>
              <planeGeometry args={[0.6 * MODEL_S, 0.75 * MODEL_S]} />
            </mesh>
          </Billboard>
        </group>
      ))}
    </>
  );
}
