// Things on the table around the play: the two card decks in the middle of the board, every
// player's money in front of their seat, and the step marks of a figure's current walk.
// Card, coin and banknote meshes are modelled in Blender (assets/props.blend -> models/props.glb);
// their print is drawn here on canvases.

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import type { stadtgold } from '@tabletop/shared';
import propsUrl from './models/props.glb?url';
import type { SgAnimator } from './animator';
import type { SgLang } from './contract';
import { DECK_SPOTS, PRINT_Y, fromViewer, lanePoint, seatAzimuth } from './geometry';

/** cards per deck stack and the height of one card */
export const DECK_CARDS = 16;
export const CARD_T = 0.0145;
export const DECK_TOP_Y = PRINT_Y + DECK_CARDS * CARD_T;

/** money sits this far from the table centre, in front of each seat (outside the dice area) */
const MONEY_R = 14.6;
const MAX_NOTES = 40;
const MAX_COINS = 12;

interface Props {
  animator: SgAnimator;
  game: stadtgold.State | null;
  colors: Record<string, string>;
  lang: SgLang;
}

export function SgTable({ animator, game, colors, lang }: Props) {
  const { nodes } = useGLTF(propsUrl) as unknown as { nodes: Record<string, THREE.Mesh> };
  const geo = useMemo(
    () => ({ card: nodes.card!.geometry, coin: nodes.coin!.geometry, note: nodes.note!.geometry }),
    [nodes],
  );
  const players = game?.players ?? [];
  return (
    <>
      <Deck deck="chance" geo={geo.card} lang={lang} />
      <Deck deck="community" geo={geo.card} lang={lang} />
      {players.map((p, i) => (
        <MoneyPile
          key={p.id}
          cash={p.eliminated ? 0 : p.cash}
          color={p.color}
          az={seatAzimuth(i, players.length)}
          note={geo.note}
          coin={geo.coin}
        />
      ))}
      <PathMarks animator={animator} colors={colors} />
    </>
  );
}

useGLTF.preload(propsUrl);

// ---------- card decks ----------

const DECK_STYLE = {
  chance: { color: '#e07a2f', glyph: '?', de: 'ZUFALL', en: 'CHANCE' },
  community: { color: '#2f6f9f', glyph: '★', de: 'GEMEINSCHAFT', en: 'COMMUNITY' },
} as const;

function Deck({ deck, geo, lang }: { deck: stadtgold.DeckId; geo: THREE.BufferGeometry; lang: SgLang }) {
  const spot = DECK_SPOTS[deck];
  const mesh = useRef<THREE.InstancedMesh>(null);
  const tex = useMemo(() => cardBack(DECK_STYLE[deck].color, DECK_STYLE[deck].glyph, DECK_STYLE[deck][lang]), [deck, lang]);
  useEffect(() => () => tex.dispose(), [tex]);
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const o = new THREE.Object3D();
    // a slightly untidy stack: each card a hair off and turned
    for (let i = 0; i < DECK_CARDS; i++) {
      const j = Math.sin(i * 12.9898 + (deck === 'chance' ? 1 : 7)) * 43758.5453;
      const r = j - Math.floor(j);
      o.position.set((r - 0.5) * 0.03, i * CARD_T, (((r * 7) % 1) - 0.5) * 0.03);
      o.rotation.set(0, (r - 0.5) * 0.05, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, [deck]);
  return (
    <group position={[spot.x, PRINT_Y + 0.001, spot.z]} rotation={[0, spot.yaw, 0]}>
      <instancedMesh ref={mesh} args={[geo, undefined, DECK_CARDS]} castShadow receiveShadow>
        <meshStandardMaterial map={tex} roughness={0.72} />
      </instancedMesh>
    </group>
  );
}

function cardBack(color: string, glyph: string, label: string) {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 460;
  const x = c.getContext('2d')!;
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = '#fbf5e8';
  x.lineWidth = 8;
  x.strokeRect(22, 22, c.width - 44, c.height - 44);
  x.lineWidth = 2;
  x.strokeRect(34, 34, c.width - 68, c.height - 68);
  x.fillStyle = '#fbf5e8';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = 'bold 150px Georgia, serif';
  x.fillText(glyph, c.width / 2, c.height / 2 - 20);
  x.font = `bold ${label.length > 8 ? 30 : 40}px Georgia, serif`;
  x.fillText(label, c.width / 2, c.height - 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- money ----------

const coinMat = new THREE.MeshStandardMaterial({ color: '#d9a93a', metalness: 0.85, roughness: 0.32 });

function MoneyPile({ cash, color, az, note, coin }: { cash: number; color: string; az: number; note: THREE.BufferGeometry; coin: THREE.BufferGeometry }) {
  const notes = useRef<THREE.InstancedMesh>(null);
  const coins = useRef<THREE.InstancedMesh>(null);
  const noteTex = useMemo(() => banknote(color), [color]);
  useEffect(() => () => noteTex.dispose(), [noteTex]);
  const st = useRef({ notes: 0, coins: 0, drawnNotes: -1, drawnCoins: -1 });
  const o = useMemo(() => new THREE.Object3D(), []);

  const [px, pz] = fromViewer(0, MONEY_R, az);
  const wantNotes = Math.min(MAX_NOTES, Math.floor(cash / 100));
  const wantCoins = Math.min(MAX_COINS, Math.round((cash % 100) / 10));

  useFrame((_, rawDt) => {
    const s = st.current;
    const dt = Math.min(0.1, rawDt);
    // count up / down one by one, quicker for big changes
    const step = (cur: number, want: number) => {
      const d = want - cur;
      if (d === 0) return cur;
      const rate = 6 + Math.abs(d) * 3;
      const next = cur + Math.sign(d) * rate * dt;
      return d > 0 ? Math.min(want, next) : Math.max(want, next);
    };
    s.notes = step(s.notes, wantNotes);
    s.coins = step(s.coins, wantCoins);
    const n = Math.ceil(s.notes - 1e-6);
    const k = Math.ceil(s.coins - 1e-6);
    const m1 = notes.current;
    if (m1 && (n !== s.drawnNotes || s.notes % 1 !== 0)) {
      s.drawnNotes = n;
      for (let i = 0; i < n; i++) {
        // the top note of a growing pile drops in
        const fall = i === n - 1 ? (n - s.notes) * 0.35 : 0;
        const j = Math.sin(i * 78.233 + az * 13) * 43758.5453;
        const r = j - Math.floor(j);
        o.position.set(-0.75 + (r - 0.5) * 0.06, i * 0.012 + fall, (((r * 5) % 1) - 0.5) * 0.06);
        o.rotation.set(0, (r - 0.5) * 0.12, 0);
        o.updateMatrix();
        m1.setMatrixAt(i, o.matrix);
      }
      m1.count = n;
      m1.instanceMatrix.needsUpdate = true;
    }
    const m2 = coins.current;
    if (m2 && (k !== s.drawnCoins || s.coins % 1 !== 0)) {
      s.drawnCoins = k;
      for (let i = 0; i < k; i++) {
        const fall = i === k - 1 ? (k - s.coins) * 0.3 : 0;
        o.position.set(0.55 + Math.sin(i * 1.7) * 0.012, i * 0.029 + fall, Math.cos(i * 2.3) * 0.012);
        o.rotation.set(0, i * 0.7, 0);
        o.updateMatrix();
        m2.setMatrixAt(i, o.matrix);
      }
      m2.count = k;
      m2.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position={[px, 0, pz]} rotation={[0, az, 0]}>
      {/* small felt mat in the seat colour under the money */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.1, 0.002, 0]} receiveShadow>
        <planeGeometry args={[2.3, 1.05]} />
        <meshStandardMaterial color={color} roughness={0.95} transparent opacity={0.55} />
      </mesh>
      <instancedMesh ref={notes} args={[note, undefined, MAX_NOTES]} count={0} castShadow receiveShadow frustumCulled={false}>
        <meshStandardMaterial map={noteTex} roughness={0.8} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={coins} args={[coin, coinMat, MAX_COINS]} count={0} castShadow receiveShadow frustumCulled={false} />
    </group>
  );
}

/** 100-Taler note: cream paper, seat-colour band, the city-roof Taler sign */
function banknote(color: string) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 192;
  const x = c.getContext('2d')!;
  x.fillStyle = '#efe6cf';
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = color;
  x.globalAlpha = 0.8;
  x.fillRect(0, 0, 70, c.height);
  x.fillRect(c.width - 30, 0, 30, c.height);
  x.globalAlpha = 1;
  x.strokeStyle = '#6b5a3a';
  x.lineWidth = 3;
  x.strokeRect(84, 14, c.width - 128, c.height - 28);
  // the Taler sign (same shape as the UI font glyph): roof, stem, two bars
  x.save();
  x.translate(210, 98);
  x.scale(0.11, -0.11);
  x.translate(-300, -400);
  x.fillStyle = '#5b4a2c';
  x.beginPath();
  x.moveTo(40, 540);
  x.lineTo(150, 540);
  x.lineTo(300, 690);
  x.lineTo(450, 540);
  x.lineTo(560, 540);
  x.lineTo(300, 800);
  x.closePath();
  x.rect(255, -10, 90, 710);
  x.rect(130, 330, 340, 70);
  x.rect(130, 180, 340, 70);
  x.fill();
  x.restore();
  x.fillStyle = '#5b4a2c';
  x.font = 'bold 44px Georgia, serif';
  x.textAlign = 'right';
  x.textBaseline = 'middle';
  x.fillText('100', c.width - 52, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- step marks ----------

const MAX_MARKS = 14;
const markGeo = new THREE.CircleGeometry(0.17, 28).rotateX(-Math.PI / 2);
const destGeo = new THREE.RingGeometry(0.22, 0.36, 40).rotateX(-Math.PI / 2);

function PathMarks({ animator, colors }: { animator: SgAnimator; colors: Record<string, string> }) {
  const marks = useRef<(THREE.Mesh | null)[]>([]);
  const dest = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const pm = animator.pathMarks;
    const now = animator.clock;
    const live = pm && now < pm.start + pm.ms + 900;
    for (let i = 0; i < MAX_MARKS; i++) {
      const m = marks.current[i];
      if (!m) continue;
      const k = live ? i : -1;
      if (!pm || k < 0 || k >= pm.spaces.length - 1) {
        m.visible = false;
        continue;
      }
      const n = pm.spaces.length;
      const prog = (now - pm.start) / Math.max(1, pm.ms);
      // a mark fades out once the figure has stepped past it
      const passed = Math.max(0, Math.min(1, (prog - (k + 1) / n) * n * 1.5));
      const appear = Math.max(0, Math.min(1, (now - pm.start + 400) / 300 - k * 0.08));
      const [x, z] = lanePoint(pm.spaces[k]!);
      m.visible = true;
      m.position.set(x, PRINT_Y + 0.006, z);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.set(colors[pm.player] ?? '#ffe08a');
      mat.opacity = 0.55 * appear * (1 - passed);
    }
    const d = dest.current;
    if (d) {
      if (!pm || !live) d.visible = false;
      else {
        const [x, z] = lanePoint(pm.spaces[pm.spaces.length - 1]!);
        const end = pm.start + pm.ms;
        const fade = now > end ? 1 - (now - end) / 900 : 1;
        d.visible = true;
        d.position.set(x, PRINT_Y + 0.007, z);
        d.scale.setScalar(1 + 0.08 * Math.sin(now * 0.008));
        const mat = d.material as THREE.MeshBasicMaterial;
        mat.color.set(colors[pm.player] ?? '#ffe08a');
        mat.opacity = 0.85 * Math.max(0, fade);
      }
    }
  });

  return (
    <>
      {Array.from({ length: MAX_MARKS }, (_, i) => (
        <mesh key={i} ref={(el) => void (marks.current[i] = el)} geometry={markGeo} visible={false} renderOrder={3}>
          <meshBasicMaterial transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      <mesh ref={dest} geometry={destGeo} visible={false} renderOrder={3}>
        <meshBasicMaterial transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
}
