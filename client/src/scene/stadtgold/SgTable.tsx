// Things on the table around the play: the two card decks in the middle of the board, every
// player's money in front of their seat with their title deeds (one small card per street, station
// or works they own, stacked by colour group) between the money and the board, and the step marks
// of a figure's current walk.
// Card, coin and banknote meshes are modelled in Blender (assets/props.blend -> models/props.glb);
// their print is drawn here on canvases.

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import { stadtgold } from '@tabletop/shared';
import propsUrl from './models/props.glb?url';
import type { SgAnimator } from './animator';
import type { SgLang } from './contract';
import { cashBreakdown, money } from '../../ui/stadtgold/sg';
import { BOARD_SIZE, CORNER, DECK_SPOTS, DECK_Y, PRINT_Y, SPACE_W, fromViewer, isCorner, lanePoint, seatAzimuth, spaceRect } from './geometry';

/** cards per deck stack and the height of one card */
export const DECK_CARDS = 16;
export const CARD_T = 0.0145;
/** the decks lie on the city's plazas, a hair above the board print */
const DECK_BASE_Y = DECK_Y + 0.002;
/** the stacks are smaller than a drawn card so they fit on the plaza's stone tables */
const DECK_K = 0.56;
export const DECK_TOP_Y = DECK_BASE_Y + DECK_CARDS * CARD_T;

/** money sits this far from the table centre, in front of each seat, just off the board's edge */
const MONEY_R = BOARD_SIZE / 2 + 2.1;
/** the piles (and the cards beside them) are drawn this much larger so they read at a glance */
const MONEY_S = 1.5;
/** a seat's money spot: on a square around the board (not a circle) and turned square to the nearest
 * board edge, so piles and cards always lie straight, never diagonally */
function moneySpot(az: number): { x: number; z: number; yaw: number } {
  const [x, z] = fromViewer(0, MONEY_R, az);
  const k = MONEY_R / Math.max(Math.abs(x), Math.abs(z));
  return { x: x * k, z: z * k, yaw: Math.round(az / (Math.PI / 2)) * (Math.PI / 2) };
}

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
          id={p.id}
          animator={animator}
          cash={p.eliminated ? 0 : p.cash}
          color={p.color}
          az={seatAzimuth(i, players.length)}
          note={geo.note}
          coin={geo.coin}
        />
      ))}
      {game &&
        players.map((p, i) => (
          <Deeds key={p.id} game={game} pid={p.id} az={seatAzimuth(i, players.length)} geo={geo.card} lang={lang} />
        ))}
      {players.map((p, i) => (
        <JailCards key={p.id} cards={p.eliminated ? [] : p.getOutCards} az={seatAzimuth(i, players.length)} geo={geo.card} lang={lang} boardId={game?.boardId} />
      ))}
      <PathMarks animator={animator} colors={colors} boardId={game?.boardId} lang={lang} />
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
    <group position={[spot.x, DECK_BASE_Y, spot.z]} rotation={[0, spot.yaw, 0]}>
      <instancedMesh ref={mesh} args={[geo, undefined, DECK_CARDS]} scale={[DECK_K, 1, DECK_K]} castShadow receiveShadow>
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
  // shrink the label until it fits well inside the inner frame
  let size = 34;
  do x.font = `bold ${size--}px Georgia, serif`;
  while (size > 12 && x.measureText(label).width > c.width - 120);
  x.fillText(label, c.width / 2, c.height - 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  // glTF UVs (the Blender meshes) expect unflipped textures, else the print comes out mirrored
  t.flipY = false;
  return t;
}

// ---------- money ----------

const coinMat = new THREE.MeshStandardMaterial({ color: '#d9a93a', metalness: 0.9, roughness: 0.28 });

/** note denominations in their stacks (local coords, before MONEY_S): big notes at the back, small in front */
const NOTE_STACKS = [
  { v: 200, x: -1.05, z: -0.3, color: '#7d55b0', max: 30 },
  { v: 100, x: 0.15, z: -0.3, color: '#c9962a', max: 24 },
  { v: 10, x: -1.05, z: 0.3, color: '#3f8a55', max: 20 },
  { v: 5, x: 0.15, z: 0.3, color: '#3a78bd', max: 14 },
] as const;
const COIN_MAX = 14;

function MoneyPile({ id, animator, cash, color, az, note, coin }: { id: string; animator: SgAnimator; cash: number; color: string; az: number; note: THREE.BufferGeometry; coin: THREE.BufferGeometry }) {
  // a floating "+X / -X" over the pile whenever the cash changes
  const [delta, setDelta] = useState<{ v: number; k: number } | null>(null);
  const prevCash = useRef(cash);
  useEffect(() => {
    const d = cash - prevCash.current;
    prevCash.current = cash;
    if (!d) return;
    setDelta((o) => ({ v: d, k: (o?.k ?? 0) + 1 }));
    const t = setTimeout(() => setDelta(null), 2600);
    return () => clearTimeout(t);
  }, [cash]);
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const coins = useRef<THREE.InstancedMesh>(null);
  const texs = useMemo(() => NOTE_STACKS.map((s) => banknote(s.color, s.v)), []);
  useEffect(() => () => texs.forEach((t) => t.dispose()), [texs]);
  const st = useRef({ cur: [0, 0, 0, 0, 0], drawn: [-1, -1, -1, -1, -1] });
  const o = useMemo(() => new THREE.Object3D(), []);

  const { x: px, z: pz, yaw } = moneySpot(az);
  // coins paid to / by this player fly to / from here
  useEffect(() => {
    animator.moneySpots.set(id, [px, PRINT_Y + 0.5, pz]);
    return () => void animator.moneySpots.delete(id);
  }, [animator, id, px, pz]);
  const b = cashBreakdown(cash);
  // the visible count is capped; the label always shows the exact amount
  const want = [Math.min(30, b[200]), Math.min(24, b[100]), Math.min(20, b[10]), Math.min(14, b[5]), Math.min(COIN_MAX, b[1])];

  useFrame((_, rawDt) => {
    const s = st.current;
    const dt = Math.min(0.1, rawDt);
    for (let d = 0; d < 5; d++) {
      // count up / down one by one, quicker for big changes
      const diff = want[d]! - s.cur[d]!;
      if (diff !== 0) {
        const next = s.cur[d]! + Math.sign(diff) * (6 + Math.abs(diff) * 3) * dt;
        s.cur[d] = diff > 0 ? Math.min(want[d]!, next) : Math.max(want[d]!, next);
      }
      const n = Math.ceil(s.cur[d]! - 1e-6);
      const m = d < 4 ? meshes.current[d] : coins.current;
      if (!m || (n === s.drawn[d] && s.cur[d]! % 1 === 0)) continue;
      s.drawn[d] = n;
      for (let i = 0; i < n; i++) {
        // the top item of a growing stack drops in; everything lies square to the seat
        const fall = i === n - 1 ? (n - s.cur[d]!) * 0.35 : 0;
        if (d < 4) {
          const sp = NOTE_STACKS[d]!;
          o.position.set(sp.x, 0.006 + i * 0.012 + fall, sp.z);
        } else {
          // ones: two neat coin towers
          o.position.set(1.12 + (i % 2) * 0.26, 0.015 + Math.floor(i / 2) * 0.03 + fall, -0.05);
        }
        o.rotation.set(0, 0, 0);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position={[px, 0, pz]} rotation={[0, yaw, 0]} scale={MONEY_S}>
      <Html position={[0, 0.95, 0]} center zIndexRange={[15, 0]} pointerEvents="none">
        <div className="sg-cash-label" style={{ '--c': color } as React.CSSProperties}>
          {money(cash)}
          {delta && (
            <span key={delta.k} className={delta.v > 0 ? 'sg-cash-delta sg-cash-delta--in' : 'sg-cash-delta sg-cash-delta--out'}>
              {delta.v > 0 ? '+' : '−'}
              {money(Math.abs(delta.v))}
            </span>
          )}
        </div>
      </Html>
      {/* felt mat in the seat colour under the money */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.05, 0.002, 0]} receiveShadow>
        <planeGeometry args={[3.05, 1.26]} />
        <meshStandardMaterial color={color} roughness={0.95} transparent opacity={0.55} />
      </mesh>
      {NOTE_STACKS.map((s, d) => (
        <instancedMesh
          key={s.v}
          ref={(m) => void (meshes.current[d] = m)}
          args={[note, undefined, s.max]}
          count={0}
          castShadow
          receiveShadow
          frustumCulled={false}
        >
          <meshStandardMaterial map={texs[d]} roughness={0.82} side={THREE.DoubleSide} />
        </instancedMesh>
      ))}
      <instancedMesh ref={coins} args={[coin, coinMat, COIN_MAX]} count={0} castShadow receiveShadow frustumCulled={false} />
    </group>
  );
}

// ---------- get-out-of-the-Tower cards ----------
// Each held card lies as a small card next to its owner's money, side by side. Hover / tap shows
// its text. A new card drops in from the middle of the table; a used or traded one lifts off and
// flies back there.

const JAIL_SCALE = 0.4;
const MAX_JAIL = 4;

function JailCards({ cards, az, geo, lang, boardId }: { cards: stadtgold.DeckId[]; az: number; geo: THREE.BufferGeometry; lang: SgLang; boardId?: string }) {
  const [hover, setHover] = useState(-1);
  const slots = useRef<(THREE.Group | null)[]>([]);
  const mats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  /** per slot: presence 0..1 and the deck it shows (kept while it flies away) */
  const st = useRef(Array.from({ length: MAX_JAIL }, () => ({ p: 0, deck: 'chance' as stadtgold.DeckId })));
  const tex = useMemo(() => ({ chance: jailFace('chance', lang), community: jailFace('community', lang) }), [lang]);
  useEffect(() => () => (tex.chance.dispose(), tex.community.dispose()), [tex]);
  const text = useMemo(() => {
    try {
      const b = stadtgold.getBoard(boardId ?? stadtgold.CITY_GOLD_BOARD.id);
      return b.chance.concat(b.community).find((c) => c.effect.kind === 'jailCard')?.text[lang] ?? '';
    } catch {
      return '';
    }
  }, [boardId, lang]);
  const { x: px, z: pz, yaw } = moneySpot(az);
  // seat-local direction to the table centre is -z
  const centre = new THREE.Vector3(0, 0, -MONEY_R / MONEY_S);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.1, rawDt);
    for (let i = 0; i < MAX_JAIL; i++) {
      const s = st.current[i]!;
      const want = i < cards.length ? 1 : 0;
      if (i < cards.length) s.deck = cards[i]!;
      s.p = want > s.p ? Math.min(1, s.p + dt / 0.7) : Math.max(0, s.p - dt / 0.8);
      const g = slots.current[i];
      if (!g) continue;
      g.visible = s.p > 0.001;
      if (!g.visible) continue;
      const e = s.p * s.p * (3 - 2 * s.p);
      const home = new THREE.Vector3(1.75 + i * 0.66, 0.003 + i * 0.002, 0.05);
      g.position.lerpVectors(centre, home, e);
      g.position.y += Math.sin(Math.PI * e) * 2.2 + (hover === i ? 0.12 : 0);
      g.rotation.set(0, Math.PI + (i % 2 ? 0.02 : -0.015) + (1 - e) * 2.5, 0);
      const m = mats.current[i];
      if (m) {
        if (m.map !== tex[s.deck]) {
          m.map = tex[s.deck];
          m.needsUpdate = true;
        }
        m.opacity = Math.min(1, e * 1.6);
      }
    }
  });

  return (
    <group position={[px, 0, pz]} rotation={[0, yaw, 0]} scale={MONEY_S}>
      {Array.from({ length: MAX_JAIL }, (_, i) => (
        <group key={i} ref={(el) => void (slots.current[i] = el)} visible={false}>
          <mesh
            geometry={geo}
            scale={JAIL_SCALE}
            castShadow
            receiveShadow
            onPointerOver={(e) => (e.stopPropagation(), setHover(i))}
            onPointerOut={() => setHover((h) => (h === i ? -1 : h))}
            onClick={(e) => (e.stopPropagation(), setHover((h) => (h === i ? -1 : i)))}
          >
            <meshStandardMaterial ref={(el) => void (mats.current[i] = el)} roughness={0.7} transparent />
          </mesh>
          {hover === i && i < cards.length && (
            <Html center position={[0, 0.9, 0]} zIndexRange={[25, 0]} pointerEvents="none">
              <div className="sg-jailcard-tip">
                <strong>{lang === 'de' ? 'Freikarte' : 'Get-out card'}</strong>
                <span>{text}</span>
              </div>
            </Html>
          )}
        </group>
      ))}
    </group>
  );
}

// ---------- title deeds ----------
// Every owned street / station / works lies as a small card in front of its owner's seat, between
// the money and the board: one stack per colour group, the cards fanned so each one's colour band
// shows. A new deed drops in with a little spin; houses, hotel and mortgage are printed on the card.
// Hover / tap shows its name and current rent.

const DEED_S = 0.24;
const DEED_GAP = 0.5;
const DEED_FAN = 0.075;
const DEED_Z = -0.86;

interface DeedSlot {
  space: number;
  x: number;
  z: number;
  y: number;
}

function Deeds({ game, pid, az, geo, lang }: { game: stadtgold.State; pid: string; az: number; geo: THREE.BufferGeometry; lang: SgLang }) {
  const board = useMemo(() => stadtgold.getBoard(game.boardId), [game.boardId]);
  const slots = useMemo(() => {
    const groups = new Map<string, number[]>();
    for (const sp of board.spaces) {
      if (game.owners[sp.index] !== pid) continue;
      if (sp.kind !== 'property' && sp.kind !== 'station' && sp.kind !== 'utility') continue;
      const key = sp.kind === 'property' ? sp.group : sp.kind;
      const g = groups.get(key) ?? [];
      g.push(sp.index);
      groups.set(key, g);
    }
    const list = [...groups.values()];
    const x0 = -0.1 - ((list.length - 1) * DEED_GAP) / 2;
    const out: DeedSlot[] = [];
    list.forEach((g, gi) =>
      g.forEach((space, k) => {
        // the first card of a group lies on top, nearest the player; the others peek out behind it
        out.push({ space, x: x0 + gi * DEED_GAP, z: DEED_Z - k * DEED_FAN, y: 0.004 + (g.length - 1 - k) * 0.004 });
      }),
    );
    return out;
  }, [board, game.owners, pid]);
  const { x: px, z: pz, yaw } = moneySpot(az);
  return (
    <group position={[px, 0, pz]} rotation={[0, yaw, 0]} scale={MONEY_S}>
      {slots.map((sl) => (
        <DeedCard key={sl.space} slot={sl} game={game} board={board} geo={geo} lang={lang} />
      ))}
    </group>
  );
}

function rentText(game: stadtgold.State, board: stadtgold.Board, space: number, lang: SgLang): string {
  const sp = board.spaces[space]!;
  const owner = game.owners[space];
  if (game.mortgaged[space]) return lang === 'de' ? 'Hypothek – keine Miete' : 'Mortgaged – no rent';
  if (sp.kind === 'property') {
    const lv = game.buildings[space] ?? 0;
    const full = board.spaces.every((o) => o.kind !== 'property' || o.group !== sp.group || game.owners[o.index] === owner);
    return `${lang === 'de' ? 'Miete' : 'Rent'} ${money(lv === 0 && full ? sp.rent[0] * 2 : sp.rent[lv]!)}`;
  }
  if (sp.kind === 'station') {
    const n = board.spaces.filter((o) => o.kind === 'station' && game.owners[o.index] === owner).length;
    return `${lang === 'de' ? 'Miete' : 'Rent'} ${money(sp.rent[Math.max(0, n - 1)]!)}`;
  }
  if (sp.kind === 'utility') {
    const n = board.spaces.filter((o) => o.kind === 'utility' && game.owners[o.index] === owner).length;
    const m = sp.multipliers[Math.max(0, n - 1)];
    return lang === 'de' ? `${m}× die Augenzahl` : `${m}× the dice`;
  }
  return '';
}

function DeedCard({ slot, game, board, geo, lang }: { slot: DeedSlot; game: stadtgold.State; board: stadtgold.Board; geo: THREE.BufferGeometry; lang: SgLang }) {
  const g = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  const level = game.buildings[slot.space] ?? 0;
  const mortgaged = game.mortgaged[slot.space] ?? false;
  const tex = useMemo(() => deedFace(board.spaces[slot.space]!, level, mortgaged, lang), [board, slot.space, level, mortgaged, lang]);
  useEffect(() => () => tex.dispose(), [tex]);
  const st = useRef({ born: -1, x: slot.x, z: slot.z });
  useFrame((state, rawDt) => {
    const o = g.current;
    if (!o) return;
    const t = state.clock.elapsedTime;
    const s = st.current;
    if (s.born < 0) s.born = t;
    const dt = Math.min(0.1, rawDt);
    // slide along when the row reorders
    const k = 1 - Math.exp(-dt * 8);
    s.x += (slot.x - s.x) * k;
    s.z += (slot.z - s.z) * k;
    const u = Math.min(1, (t - s.born) / 0.75);
    const e = u * u * (3 - 2 * u);
    o.position.set(s.x, slot.y + (1 - e) * 1.6 + (hover ? 0.08 : 0), s.z);
    o.rotation.set(0, Math.PI + (1 - e) * 2.4, 0);
  });
  const sp = board.spaces[slot.space]!;
  return (
    <group ref={g}>
      <mesh
        geometry={geo}
        scale={DEED_S}
        castShadow
        receiveShadow
        onPointerOver={(e) => (e.stopPropagation(), setHover(true))}
        onPointerOut={() => setHover(false)}
        onClick={(e) => (e.stopPropagation(), setHover((h) => !h))}
      >
        <meshStandardMaterial map={tex} roughness={0.7} />
      </mesh>
      {hover && (
        <Html center position={[0, 0.7, 0]} zIndexRange={[25, 0]} pointerEvents="none">
          <div className="sg-jailcard-tip">
            <strong>{sp.name[lang]}</strong>
            <span>{rentText(game, board, slot.space, lang)}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

/** a title deed: colour band with the name, rent, buildings; greyed with a stamp when mortgaged */
function deedFace(sp: stadtgold.Space, level: number, mortgaged: boolean, lang: SgLang) {
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 316;
  const x = c.getContext('2d')!;
  const band = sp.kind === 'property' ? sp.color : sp.kind === 'station' ? '#3b3f45' : '#5f7d96';
  x.fillStyle = '#fbf5e8';
  x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = '#2b2520';
  x.lineWidth = 4;
  x.strokeRect(8, 8, c.width - 16, c.height - 16);
  x.fillStyle = band;
  x.fillRect(16, 16, c.width - 32, 92);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  // the name on the band, wrapped to two lines when long; dark text on light bands
  const name = sp.name[lang].toUpperCase();
  const rgb = parseInt(band.slice(1, 7), 16);
  const light = ((rgb >> 16) & 255) * 0.3 + ((rgb >> 8) & 255) * 0.59 + (rgb & 255) * 0.11 > 170;
  x.fillStyle = light ? '#2b2520' : '#ffffff';
  x.font = 'bold 22px Georgia, serif';
  const lines: string[] = [];
  let cur = '';
  for (const w of name.split(/\s+/)) {
    const t = cur ? cur + ' ' + w : w;
    if (x.measureText(t).width > c.width - 44 && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  lines.push(cur);
  const shown = lines.slice(0, 2);
  shown.forEach((l, i) => x.fillText(l, c.width / 2, 62 + (i - (shown.length - 1) / 2) * 26, c.width - 40));
  x.fillStyle = '#2b2520';
  if (sp.kind === 'property') {
    x.font = 'bold 18px Georgia, serif';
    x.fillText(lang === 'de' ? 'MIETE' : 'RENT', c.width / 2, 136);
    x.font = 'bold 38px Georgia, serif';
    x.fillText(String(sp.rent[level]), c.width / 2, 176);
    if (level === 5) {
      x.fillStyle = '#c8453a';
      x.fillRect(c.width / 2 - 34, 214, 68, 34);
      x.fillStyle = '#ffffff';
      x.font = 'bold 16px Georgia, serif';
      x.fillText('HOTEL', c.width / 2, 232);
    } else {
      for (let k = 0; k < 4; k++) {
        const hx = c.width / 2 - 66 + k * 36;
        x.fillStyle = k < level ? '#3f9a4a' : '#ddd3c0';
        x.beginPath();
        x.moveTo(hx, 230);
        x.lineTo(hx + 12, 216);
        x.lineTo(hx + 24, 230);
        x.lineTo(hx + 24, 248);
        x.lineTo(hx, 248);
        x.closePath();
        x.fill();
      }
    }
    x.fillStyle = '#2b2520';
    x.font = '16px Georgia, serif';
    x.fillText(`${lang === 'de' ? 'Preis' : 'Price'} ${sp.price}`, c.width / 2, 280);
  } else if (sp.kind === 'station' || sp.kind === 'utility') {
    // a simple drawn sign: a train front / a light bulb
    x.fillStyle = band;
    if (sp.kind === 'station') {
      x.fillRect(c.width / 2 - 34, 140, 68, 64);
      x.fillStyle = '#fbf5e8';
      x.fillRect(c.width / 2 - 24, 150, 48, 22);
      x.fillStyle = band;
      x.fillRect(c.width / 2 - 40, 208, 80, 8);
    } else {
      x.beginPath();
      x.arc(c.width / 2, 162, 30, 0, Math.PI * 2);
      x.fill();
      x.fillRect(c.width / 2 - 14, 188, 28, 22);
    }
    x.fillStyle = '#2b2520';
    x.font = '16px Georgia, serif';
    x.fillText(`${lang === 'de' ? 'Preis' : 'Price'} ${sp.price}`, c.width / 2, 260);
  }
  if (mortgaged) {
    x.fillStyle = 'rgba(60, 55, 50, 0.55)';
    x.fillRect(0, 0, c.width, c.height);
    x.save();
    x.translate(c.width / 2, c.height / 2);
    x.rotate(-0.5);
    x.strokeStyle = '#d2463a';
    x.lineWidth = 5;
    x.strokeRect(-96, -24, 192, 48);
    x.fillStyle = '#ffffff';
    x.font = 'bold 24px Georgia, serif';
    x.fillText(lang === 'de' ? 'HYPOTHEK' : 'MORTGAGED', 0, 2);
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.flipY = false;
  return t;
}

function jailFace(deck: stadtgold.DeckId, lang: SgLang) {
  const st = DECK_STYLE[deck];
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 316;
  const x = c.getContext('2d')!;
  x.fillStyle = st.color;
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fbf5e8';
  x.fillRect(12, 12, c.width - 24, c.height - 24);
  x.fillStyle = st.color;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  // a little tower with an open gate
  x.fillRect(80, 92, 60, 92);
  x.fillRect(72, 78, 76, 18);
  for (let k = 0; k < 4; k++) x.fillRect(72 + k * 22, 64, 12, 16);
  x.fillStyle = '#fbf5e8';
  x.beginPath();
  x.arc(110, 160, 16, Math.PI, 0);
  x.fillRect(94, 160, 32, 24);
  x.fill();
  x.fillStyle = st.color;
  x.font = 'bold 34px Georgia, serif';
  x.fillText(lang === 'de' ? 'FREI' : 'FREE', c.width / 2, 228);
  x.font = 'bold 16px Georgia, serif';
  x.fillText(lang === 'de' ? 'aus dem Turm' : 'from the Tower', c.width / 2, 258);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.flipY = false;
  return t;
}

/** 100-Taler note: cream paper, seat-colour band, the city-roof Taler sign */
function banknote(color: string, value: number) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d')!;
  // paper in a pale tint of the denomination colour, a darker band and frame
  x.fillStyle = '#f3ecd8';
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = color;
  x.globalAlpha = 0.22;
  x.fillRect(0, 0, c.width, c.height);
  x.globalAlpha = 0.9;
  x.fillRect(0, 0, 96, c.height);
  x.globalAlpha = 1;
  x.strokeStyle = color;
  x.lineWidth = 6;
  x.strokeRect(108, 16, c.width - 124, c.height - 32);
  x.lineWidth = 2;
  x.strokeRect(118, 26, c.width - 144, c.height - 52);
  // guilloche rosette behind the value
  x.globalAlpha = 0.35;
  for (let k = 0; k < 18; k++) {
    x.beginPath();
    x.ellipse(300, 128, 74, 30, (k * Math.PI) / 18, 0, Math.PI * 2);
    x.stroke();
  }
  x.globalAlpha = 1;
  x.fillStyle = '#2b2416';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = 'bold 96px Georgia, serif';
  x.fillText(String(value), 300, 132);
  x.font = 'bold 34px Georgia, serif';
  x.fillText(String(value), c.width - 60, 52);
  x.fillText(String(value), c.width - 60, c.height - 48);
  // the value on the band too, white, turned
  x.save();
  x.translate(48, 128);
  x.rotate(-Math.PI / 2);
  x.fillStyle = '#ffffff';
  x.font = 'bold 44px Georgia, serif';
  x.fillText(`${value} T`, 0, 2);
  x.restore();
  x.font = 'italic 18px Georgia, serif';
  x.fillStyle = '#4a3f2a';
  x.fillText('STADTGOLD · TALER', 300, 214);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  // glTF UVs (the Blender meshes) expect unflipped textures, else the print comes out mirrored
  t.flipY = false;
  return t;
}

// ---------- route & destination ----------
// Before and while a figure moves: chevrons in the player's colour on every space of the route
// (they turn the corners with the lane and fade once passed), a pulsing ring + glow on the
// destination with a frame around the whole space, and a "lands here" badge with the space's name and the steps left.

const MAX_MARKS = 14;
const chevronShape = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.2);
  sh.lineTo(0.2, -0.02);
  sh.lineTo(0.2, -0.16);
  sh.lineTo(0, 0.06);
  sh.lineTo(-0.2, -0.16);
  sh.lineTo(-0.2, -0.02);
  sh.closePath();
  return sh;
})();
/** chevron lying flat, pointing along local -z */
const markGeo = new THREE.ShapeGeometry(chevronShape).rotateX(-Math.PI / 2);
const destGeo = new THREE.RingGeometry(0.36, 0.52, 48).rotateX(-Math.PI / 2);
const glowGeo = new THREE.CircleGeometry(0.62, 40).rotateX(-Math.PI / 2);

// a glowing ribbon along the lane: light flows towards the destination, the part behind the figure is gone
const RIBBON_W = 0.2;
const ribbonMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
  uniforms: { uColor: { value: new THREE.Color('#ffe08a') }, uProg: { value: 0 }, uTime: { value: 0 }, uOpacity: { value: 0 }, uLen: { value: 1 } },
  vertexShader: `attribute vec2 aUV; varying vec2 vUV; void main() { vUV = aUV; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 uColor; uniform float uProg, uTime, uOpacity, uLen; varying vec2 vUV;
    void main() {
      float behind = smoothstep(uProg - 0.02, uProg + 0.02, vUV.x);
      if (behind <= 0.0) discard;
      float edge = 1.0 - pow(abs(vUV.y), 2.0);
      float flow = 0.5 + 0.5 * sin(vUV.x * uLen * 7.0 - uTime * 6.0);
      float core = smoothstep(0.55, 0.0, abs(vUV.y));
      vec3 c = mix(uColor, vec3(1.0), core * 0.45);
      gl_FragColor = vec4(c * (0.55 + 0.65 * flow), uOpacity * edge * behind);
    }`,
});
/** flat strip through the lane points of a route; aUV.x = 0..1 along it (in steps), aUV.y = -1..1 across */
function ribbonGeometry(spaces: number[]): { geo: THREE.BufferGeometry; len: number } {
  const pts: THREE.Vector2[] = [];
  const step: number[] = [];
  const last = Math.max(1, spaces.length - 1);
  for (let k = 0; k < spaces.length - 1; k++) {
    const [ax, az] = lanePoint(spaces[k]!);
    const [bx, bz] = lanePoint(spaces[k + 1]!);
    for (let s = 0; s < 6; s++) {
      pts.push(new THREE.Vector2(ax + ((bx - ax) * s) / 6, az + ((bz - az) * s) / 6));
      step.push((k + s / 6) / last);
    }
  }
  const [lx, lz] = lanePoint(spaces[spaces.length - 1]!);
  pts.push(new THREE.Vector2(lx, lz));
  step.push(1);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let len = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(pts.length - 1, i + 1)]!;
    const t = new THREE.Vector2().subVectors(b, a).normalize();
    if (i > 0) len += p.distanceTo(pts[i - 1]!);
    for (const side of [-1, 1]) {
      pos.push(p.x - (t.y * side * RIBBON_W) / 2, PRINT_Y + 0.009, p.y + (t.x * side * RIBBON_W) / 2);
      uv.push(step[i]!, side);
    }
    if (i > 0) {
      const o = i * 2;
      idx.push(o - 2, o - 1, o, o - 1, o + 1, o);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return { geo, len };
}
/** washes over the route's spaces and a frame around the destination (sized for a side space / a corner) */
const tileGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function frameGeometry(w: number, d: number) {
  const o = new THREE.Shape();
  const hw = w / 2 - 0.02;
  const hd = d / 2 - 0.02;
  const b = 0.09;
  o.moveTo(-hw, -hd).lineTo(hw, -hd).lineTo(hw, hd).lineTo(-hw, hd).closePath();
  const h = new THREE.Path();
  h.moveTo(-hw + b, -hd + b).lineTo(-hw + b, hd - b).lineTo(hw - b, hd - b).lineTo(hw - b, -hd + b).closePath();
  o.holes.push(h);
  return new THREE.ShapeGeometry(o).rotateX(-Math.PI / 2);
}
const frameSide = frameGeometry(SPACE_W, CORNER);
const frameCorner = frameGeometry(CORNER, CORNER);

function PathMarks({ animator, colors, boardId, lang }: { animator: SgAnimator; colors: Record<string, string>; boardId?: string; lang: SgLang }) {
  const marks = useRef<(THREE.Mesh | null)[]>([]);
  const dest = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh>(null);
  const label = useRef<THREE.Group>(null);
  const labelName = useRef<HTMLSpanElement>(null);
  const labelSteps = useRef<HTMLSpanElement>(null);
  const labelBox = useRef<HTMLDivElement>(null);
  const tiles = useRef<(THREE.Mesh | null)[]>([]);
  const frame = useRef<THREE.Mesh>(null);
  const ribbon = useRef<THREE.Mesh>(null);
  const ribbonFor = useRef<object | null>(null);
  useEffect(() => () => ribbon.current?.geometry.dispose(), []);
  const names = useMemo(() => {
    try {
      return stadtgold.getBoard(boardId ?? stadtgold.CITY_GOLD_BOARD.id).spaces.map((sp) => sp.name[lang]);
    } catch {
      return [] as string[];
    }
  }, [boardId, lang]);

  useFrame(() => {
    const pm = animator.pathMarks;
    const now = animator.clock;
    const live = !!pm && now < pm.start + pm.ms + 900 && now > pm.start - 600;
    const n = pm?.spaces.length ?? 0;
    const prog = pm ? (now - pm.start) / Math.max(1, pm.ms) : 0;
    const color = pm ? (colors[pm.player] ?? '#ffe08a') : '#ffe08a';
    const end = pm ? pm.start + pm.ms : 0;
    const fade = !pm ? 0 : Math.max(0, Math.min(1, (now - pm.start + 500) / 300, now > end ? 1 - (now - end) / 900 : 1));
    // ribbon
    const rb = ribbon.current;
    if (rb) {
      if (pm && pm !== ribbonFor.current) {
        ribbonFor.current = pm;
        rb.geometry.dispose();
        const { geo, len } = ribbonGeometry([pm.from, ...pm.spaces]);
        rb.geometry = geo;
        ribbonMat.uniforms.uLen!.value = len;
      }
      rb.visible = !!pm && live && n > 0;
      (ribbonMat.uniforms.uColor!.value as THREE.Color).set(color);
      ribbonMat.uniforms.uProg!.value = Math.max(0, Math.min(1, prog));
      ribbonMat.uniforms.uTime!.value = now / 1000;
      ribbonMat.uniforms.uOpacity!.value = 0.95 * fade;
    }
    // every space of the route lights up, passed ones go dark; the destination glows strongest
    for (let i = 0; i < MAX_MARKS; i++) {
      const t = tiles.current[i];
      if (!t) continue;
      if (!pm || !live || i >= n) {
        t.visible = false;
        continue;
      }
      const r = spaceRect(pm.spaces[i]!);
      const isDest = i === n - 1;
      const passed = isDest ? 0 : Math.max(0, Math.min(1, (prog - (i + 1) / n) * n * 1.5));
      t.visible = true;
      t.position.set(r.cx, PRINT_Y + 0.005, r.cz);
      t.rotation.y = r.yaw;
      t.scale.set(r.w - 0.04, 1, r.d - 0.04);
      const mat = t.material as THREE.MeshBasicMaterial;
      mat.color.set(color);
      mat.opacity = fade * (1 - passed) * (isDest ? 0.38 + 0.12 * Math.sin(now * 0.008) : 0.2);
    }
    const fr = frame.current;
    if (fr) {
      fr.visible = !!pm && live && n > 0;
      if (pm && fr.visible) {
        const di = pm.spaces[n - 1]!;
        const r = spaceRect(di);
        fr.geometry = isCorner(di) ? frameCorner : frameSide;
        fr.position.set(r.cx, PRINT_Y + 0.007, r.cz);
        fr.rotation.y = r.yaw;
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.009);
        fr.scale.set(1 + 0.03 * pulse, 1, 1 + 0.02 * pulse);
        const mat = fr.material as THREE.MeshBasicMaterial;
        mat.color.set(color);
        mat.opacity = fade * (0.7 + 0.3 * pulse);
      }
    }
    for (let i = 0; i < MAX_MARKS; i++) {
      const m = marks.current[i];
      if (!m) continue;
      if (!pm || !live || i >= n - 1) {
        m.visible = false;
        continue;
      }
      // a mark fades out once the figure has stepped past it
      const passed = Math.max(0, Math.min(1, (prog - (i + 1) / n) * n * 1.5));
      const appear = Math.max(0, Math.min(1, (now - pm.start + 450) / 260 - i * 0.07));
      const [x, z] = lanePoint(pm.spaces[i]!);
      const [nx, nz] = lanePoint(pm.spaces[i + 1]!);
      m.visible = true;
      m.position.set(x, PRINT_Y + 0.006, z);
      m.rotation.set(0, Math.atan2(-(nx - x), -(nz - z)), 0);
      // a soft wave runs along the route towards the destination
      const wave = 0.75 + 0.25 * Math.sin(now * 0.009 - i * 0.9);
      m.scale.setScalar(0.85 + 0.15 * wave);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.set(color);
      mat.opacity = 0.8 * wave * appear * (1 - passed);
    }

    const showDest = !!pm && live;
    const [dx, dz] = pm ? lanePoint(pm.spaces[n - 1]!) : [0, 0];
    const pulse = Math.sin(now * 0.008);
    for (const [ref, y, op, sc] of [
      [dest, 0.008, 0.9, 1 + 0.08 * pulse],
      [glow, 0.007, 0.45 + 0.12 * pulse, 1.1 + 0.06 * pulse],
    ] as const) {
      const d = ref.current;
      if (!d) continue;
      d.visible = showDest;
      if (!showDest) continue;
      d.position.set(dx, PRINT_Y + y, dz);
      d.scale.setScalar(sc);
      const mat = d.material as THREE.MeshBasicMaterial;
      mat.color.set(color);
      mat.opacity = op * fade;
    }
    const lb = label.current;
    if (lb) {
      lb.visible = showDest;
      lb.position.set(dx, PRINT_Y + 1.15, dz);
      if (labelBox.current) labelBox.current.style.opacity = showDest ? String(fade) : '0';
      if (showDest && pm) {
        const left = Math.max(0, Math.min(n, n - Math.floor(prog * n)));
        const name = names[pm.spaces[n - 1]!] ?? '';
        if (labelName.current && labelName.current.textContent !== name) labelName.current.textContent = name;
        const st = left === 0 ? 'Angekommen' : left === 1 ? '1 Feld' : `${left} Felder`;
        if (labelSteps.current && labelSteps.current.textContent !== st) labelSteps.current.textContent = st;
        if (labelBox.current) labelBox.current.style.setProperty('--c', color);
      }
    }
  });

  return (
    <>
      {Array.from({ length: MAX_MARKS }, (_, i) => (
        <mesh key={'t' + i} ref={(el) => void (tiles.current[i] = el)} geometry={tileGeo} visible={false} renderOrder={1}>
          <meshBasicMaterial transparent opacity={0} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
      <mesh ref={frame} geometry={frameSide} visible={false} renderOrder={3}>
        <meshBasicMaterial transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ribbon} material={ribbonMat} visible={false} renderOrder={2} frustumCulled={false} />
      {Array.from({ length: MAX_MARKS }, (_, i) => (
        <mesh key={i} ref={(el) => void (marks.current[i] = el)} geometry={markGeo} visible={false} renderOrder={3}>
          <meshBasicMaterial transparent opacity={0} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh ref={glow} geometry={glowGeo} visible={false} renderOrder={2}>
        <meshBasicMaterial transparent opacity={0} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={dest} geometry={destGeo} visible={false} renderOrder={3}>
        <meshBasicMaterial transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={label} visible={false}>
        <Html center zIndexRange={[20, 0]} pointerEvents="none">
          <div ref={labelBox} className="sg-dest-label" style={{ opacity: 0 }}>
            <span className="sg-dest-label__tag">{lang === 'de' ? 'Landet hier' : 'Lands here'}</span>
            <span ref={labelName} className="sg-dest-label__name" />
            <span ref={labelSteps} className="sg-dest-label__steps" />
          </div>
        </Html>
      </group>
    </>
  );
}
