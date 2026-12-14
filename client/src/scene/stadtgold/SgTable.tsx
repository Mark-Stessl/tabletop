import { useVienna, cityDecks, DECK_SCALE } from './cityView';
// Things on the table around the play: the two card decks in the middle of the board, every
// player's banker's tray with their money just off the board's edge in front of their seat, their
// title deeds (one card per street, station or works they own, stacked by colour group, with the full
// rent table) in front of the tray, their dice tray beside it, and the step marks of a figure's walk.
// Card, coin and banknote meshes are modelled in Blender (assets/props.blend -> models/props.glb);
// their print is drawn here on canvases.

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import NumberFlow from '@number-flow/react';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { stadtgold } from '@tabletop/shared';
import propsUrl from './models/props.glb?url';
import type { SgAnimator } from './animator';
import type { SgLang } from './contract';
import { TALER, cashBreakdown, money, spaceColor } from '../../ui/stadtgold/sg';
import { drawCardBack } from './cardArt';
import { coinGeometry, coinMaterials } from './coinModel';
import { BOARD_SIZE, DECK_Y, MODEL_S, PRINT_Y, lanePoint, seatAzimuth, seatSpot } from './geometry';
import { TRAY, seatBase, setSeatCount, trayAt } from '../dice2/tray';
import { guardHud } from './hudGuard';

/** cards per deck stack and the height of one card */
export const DECK_CARDS = 16;
export const CARD_T = 0.0145;
/** the decks lie on the city's plazas, a hair above the board print */
const DECK_BASE_Y = DECK_Y + 0.002;
/** the stacks are smaller than a drawn card so they fit on the plaza's stone tables */
const DECK_K = 0.56 * MODEL_S;
export const DECK_TOP_Y = DECK_BASE_Y + DECK_CARDS * CARD_T;

/** the banker's tray sits this far from the table centre, in front of each seat, just off the board's edge */
const MONEY_R = BOARD_SIZE / 2 + 1.45;
/** the tray (and the cards in front of it) are drawn this much larger so they read at a glance */
const MONEY_S = 1.5;
const moneySpot = (az: number) => seatBase(az);

interface Props {
  animator: SgAnimator;
  game: stadtgold.State | null;
  colors: Record<string, string>;
  lang: SgLang;
  myId?: string | null;
  /** the sums from before what is still being acted out (the figure walking, coins flying) */
  heldCash?: Record<string, number> | null;
}

export function SgTable({ animator, game, colors, lang, myId = null, heldCash = null }: Props) {
  const { nodes } = useGLTF(propsUrl) as unknown as { nodes: Record<string, THREE.Mesh> };
  const geo = useMemo(
    () => ({ card: nodes.card!.geometry, coin: detailedCoin(nodes.coin!.geometry), note: nodes.note!.geometry }),
    [nodes],
  );
  const players = game?.players ?? [];
  // trays and money of seats sharing an edge keep apart (pure layout, same every render)
  setSeatCount(players.length);
  return (
    <>
      <Deck deck="chance" geo={geo.card} lang={lang} />
      <Deck deck="community" geo={geo.card} lang={lang} />
      {players.map((p, i) => (
        <MoneyPile
          key={p.id}
          id={p.id}
          animator={animator}
          cash={heldCash?.[p.id] ?? (p.eliminated ? 0 : p.cash)}
          color={p.color}
          az={seatAzimuth(i, players.length)}
          note={geo.note}
          coin={geo.coin}
          mine={p.id === myId}
        />
      ))}
      {players.map((p, i) => (
        <DiceTray key={p.id} az={seatAzimuth(i, players.length)} active={!!game && game.phase !== 'gameOver' && (game.phase === 'orderRoll' ? i === 0 : game.current === p.id)} />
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
  const vienna = useVienna();
  const spot = cityDecks(vienna)[deck];
  const k = DECK_K * (vienna ? DECK_SCALE : 1);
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
      <instancedMesh ref={mesh} args={[geo, undefined, DECK_CARDS]} scale={[k, 1, k]} castShadow receiveShadow>
        <meshStandardMaterial map={tex} roughness={0.72} />
      </instancedMesh>
    </group>
  );
}

/** the art-deco cover (cardArt.ts) as a texture for the deck's glTF card mesh */
export function cardBack(color: string, glyph: string, label: string) {
  const c = document.createElement('canvas');
  drawCardBack(c, { color, glyph, deckName: label });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  // glTF UVs (the Blender meshes) expect unflipped textures, else the print comes out mirrored
  t.flipY = false;
  return t;
}

// ---------- money: a banker's tray ----------
// Walnut with a brass rim on green felt: one compartment per note value (a solid stack of notes under
// a brass band, it grows and shrinks note by note), the ones in a brass coin dish, and in front an
// engraved plate with the exact amount that rolls to every new value.

const walnutMat = new THREE.MeshStandardMaterial({ color: '#4b2a16', roughness: 0.42, metalness: 0.05 });
const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a64a', roughness: 0.26, metalness: 0.9 });
const feltMat = new THREE.MeshStandardMaterial({ color: '#1d4d34', roughness: 1 });
/** the struck Taler coin (coinModel.ts) in the size and place of the modelled one */
function detailedCoin(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const c = coinGeometry((b.max.x - b.min.x) / 2, b.max.y - b.min.y);
  c.translate((b.max.x + b.min.x) / 2, (b.max.y + b.min.y) / 2, (b.max.z + b.min.z) / 2);
  return c;
}

/** the counter rolls slowly and settles softly (no snappy jumps when money comes and goes) */
const CALM_FLOW = { duration: 1400, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };

/** tray size (local units, before MONEY_S) */
const MT = { w: 3.5, d: 1.3, h: 0.1 };
/** note stacks, long side towards the player: dearest on the left */
const NOTE_STACKS = [
  { v: 200, x: -1.36, color: '#7d55b0', max: 30 },
  { v: 100, x: -0.7, color: '#c9962a', max: 24 },
  { v: 10, x: -0.04, color: '#3f8a55', max: 20 },
  { v: 5, x: 0.62, color: '#3a78bd', max: 14 },
] as const;
const COIN_MAX = 14;
const DISH_X = 1.33;
/** thickness of one note in a stack */
const NOTE_T = 0.0045;

let trayGeo: { base: THREE.BufferGeometry; felt: THREE.BufferGeometry; railX: THREE.BufferGeometry; railZ: THREE.BufferGeometry; divider: THREE.BufferGeometry; block: THREE.BufferGeometry; band: THREE.BufferGeometry; plate: THREE.BufferGeometry } | null = null;
function trayGeometries() {
  if (!trayGeo)
    trayGeo = {
      base: new RoundedBoxGeometry(MT.w, MT.h, MT.d, 3, 0.04),
      felt: new THREE.PlaneGeometry(MT.w - 0.16, MT.d - 0.16).rotateX(-Math.PI / 2),
      railX: new RoundedBoxGeometry(MT.w, 0.05, 0.05, 2, 0.02),
      railZ: new RoundedBoxGeometry(0.05, 0.05, MT.d, 2, 0.02),
      divider: new THREE.BoxGeometry(0.025, 0.05, MT.d - 0.16),
      block: new THREE.BoxGeometry(0.53, 1, 1.08).translate(0, 0.5, 0),
      band: new THREE.BoxGeometry(0.56, 1, 0.07).translate(0, 0.5, 0),
      plate: new RoundedBoxGeometry(1.2, 0.04, 0.16, 2, 0.015),
    };
  return trayGeo;
}

function MoneyPile({ id, animator, cash, color, az, note, coin, mine }: { id: string; animator: SgAnimator; cash: number; color: string; az: number; note: THREE.BufferGeometry; coin: THREE.BufferGeometry; mine: boolean }) {
  // a floating "+X / -X" over the tray whenever the cash changes
  const [delta, setDelta] = useState<{ v: number; k: number } | null>(null);
  const prevCash = useRef(cash);
  useEffect(() => {
    const d = cash - prevCash.current;
    prevCash.current = cash;
    if (!d) return;
    setDelta((o) => ({ v: d, k: (o?.k ?? 0) + 1 }));
    const t = setTimeout(() => setDelta(null), 4200);
    return () => clearTimeout(t);
  }, [cash]);
  const g = trayGeometries();
  const stacks = useRef<(THREE.Group | null)[]>([]);
  const blocks = useRef<(THREE.Mesh | null)[]>([]);
  const coins = useRef<THREE.InstancedMesh>(null);
  const texs = useMemo(() => NOTE_STACKS.map((s) => banknote(s.color, s.v)), []);
  const sideMats = useMemo(() => NOTE_STACKS.map((s) => new THREE.MeshStandardMaterial({ color: new THREE.Color('#efe6cf').lerp(new THREE.Color(s.color), 0.35), roughness: 0.9 })), []);
  useEffect(() => () => (texs.forEach((t) => t.dispose()), sideMats.forEach((m) => m.dispose())), [texs, sideMats]);
  const st = useRef({ cur: [0, 0, 0, 0, 0], drawn: -1 });
  const o = useMemo(() => new THREE.Object3D(), []);

  const { x: px, z: pz, yaw } = seatBase(az);
  // coins paid to / by this player fly to / from here
  useEffect(() => {
    animator.moneySpots.set(id, [px, PRINT_Y + 0.5, pz]);
    return () => void animator.moneySpots.delete(id);
  }, [animator, id, px, pz]);
  const b = cashBreakdown(cash);
  // the visible count is capped; the plate always shows the exact amount
  const want = [Math.min(30, b[200]), Math.min(24, b[100]), Math.min(20, b[10]), Math.min(14, b[5]), Math.min(COIN_MAX, b[1])];

  // the cash plate never sits on a HUD panel
  const vault = useRef<HTMLDivElement>(null);
  useFrame((_, rawDt) => {
    guardHud(vault.current);
    const s = st.current;
    const dt = Math.min(0.1, rawDt);
    for (let d = 0; d < 5; d++) {
      // count up / down note by note, quicker for big changes
      const diff = want[d]! - s.cur[d]!;
      if (diff === 0) continue;
      const next = s.cur[d]! + Math.sign(diff) * (2.5 + Math.abs(diff) * 1.4) * dt;
      s.cur[d] = diff > 0 ? Math.min(want[d]!, next) : Math.max(want[d]!, next);
      if (d < 4) {
        const n = s.cur[d]!;
        const grp = stacks.current[d];
        const blk = blocks.current[d];
        if (grp && blk) {
          grp.visible = n > 0.02;
          const h = Math.max(0.0001, (n - 1) * NOTE_T);
          blk.scale.y = h;
          grp.position.y = MT.h + 0.002;
          grp.userData.h = h;
          const top = grp.children[1];
          if (top) top.position.y = h;
          const band = grp.children[2];
          if (band) band.scale.y = h + 0.03;
        }
      }
    }
    // ones: two neat coin towers in the dish
    const n = Math.ceil(s.cur[4]! - 1e-6);
    const m = coins.current;
    if (m && n !== s.drawn) {
      s.drawn = n;
      for (let i = 0; i < n; i++) {
        o.position.set(DISH_X + ((i % 2) - 0.5) * 0.24, MT.h + 0.03 + Math.floor(i / 2) * 0.03, 0.02);
        o.rotation.set(0, i * 0.7, 0);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position={[px, 0, pz]} rotation={[0, yaw, 0]} scale={MONEY_S}>
      <Html position={[0, 0.12, MT.d / 2 + 0.1]} center zIndexRange={[15, 0]} pointerEvents="none">
        <div ref={vault} className={mine ? 'sg-vault sg-vault--mine sg-hud-guard' : 'sg-vault sg-hud-guard'} style={{ '--c': color } as React.CSSProperties}>
          <span className="sg-vault__seal" aria-hidden />
          <NumberFlow className="sg-vault__sum" value={cash} locales="de-DE" suffix={`\u202F${TALER}`} />
          {delta && (
            <span key={delta.k} className={delta.v > 0 ? 'sg-cash-delta sg-cash-delta--in' : 'sg-cash-delta sg-cash-delta--out'}>
              {delta.v > 0 ? '+' : '−'}
              {money(Math.abs(delta.v))}
            </span>
          )}
        </div>
      </Html>
      {/* the tray: walnut, brass rails and dividers, felt; a brass plate in the seat colour's light */}
      <mesh geometry={g.base} material={walnutMat} position={[0, MT.h / 2, 0]} castShadow receiveShadow />
      <mesh geometry={g.felt} material={feltMat} position={[0, MT.h + 0.001, 0]} receiveShadow />
      {[-1, 1].map((s) => (
        <mesh key={'x' + s} geometry={g.railX} material={brassMat} position={[0, MT.h + 0.02, (s * (MT.d - 0.05)) / 2]} castShadow />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={'z' + s} geometry={g.railZ} material={brassMat} position={[(s * (MT.w - 0.05)) / 2, MT.h + 0.02, 0]} castShadow />
      ))}
      {[-1.03, -0.37, 0.29, 0.97].map((x) => (
        <mesh key={x} geometry={g.divider} material={brassMat} position={[x, MT.h + 0.025, 0]} />
      ))}
      <mesh geometry={g.plate} material={brassMat} position={[0, 0.07, MT.d / 2 + 0.06]} />
      <mesh position={[0, 0.071 + 0.021, MT.d / 2 + 0.06]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.1, 0.1]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.3} />
      </mesh>
      {NOTE_STACKS.map((s, d) => (
        <group key={s.v} ref={(el) => void (stacks.current[d] = el)} position={[s.x, MT.h, 0]} visible={false}>
          <mesh ref={(el) => void (blocks.current[d] = el)} geometry={g.block} material={sideMats[d]} castShadow receiveShadow />
          <mesh geometry={note} rotation={[0, -Math.PI / 2, 0]} castShadow receiveShadow>
            <meshStandardMaterial map={texs[d]} roughness={0.8} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={g.band} material={brassMat} position={[0, -0.005, 0.3]} />
        </group>
      ))}
      <mesh position={[DISH_X, MT.h, 0.02]} material={brassMat} castShadow>
        <cylinderGeometry args={[0.27, 0.24, 0.035, 32]} />
      </mesh>
      <mesh position={[DISH_X, MT.h + 0.019, 0.02]} rotation={[-Math.PI / 2, 0, 0]} material={feltMat}>
        <circleGeometry args={[0.225, 32]} />
      </mesh>
      <instancedMesh ref={coins} args={[coin, coinMaterials(), COIN_MAX]} count={0} castShadow receiveShadow frustumCulled={false} />
    </group>
  );
}

// ---------- dice trays ----------
// Every seat has a felt-lined walnut dice tray beside its money (../dice2/tray.ts); the dice are thrown
// into the tray of the player whose turn it is, which glows softly.

const trayFelt = new THREE.MeshStandardMaterial({ color: '#2a5e45', roughness: 1 });
const trayGlowMat = new THREE.MeshBasicMaterial({ color: '#ffd37a', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });

function DiceTray({ az, active }: { az: number; active: boolean }) {
  const t = useMemo(() => trayAt(az), [az]);
  const glow = useRef<THREE.Mesh>(null);
  const mat = useMemo(() => trayGlowMat.clone(), []);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((state) => {
    if (!glow.current) return;
    glow.current.visible = active;
    if (active) mat.opacity = 0.35 + Math.sin(state.clock.elapsedTime * 2.4) * 0.15;
  });
  const { hw, hd, rim, wall } = TRAY;
  const ring = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-hw, -hd).lineTo(hw, -hd).lineTo(hw, hd).lineTo(-hw, hd).closePath();
    const h = new THREE.Path();
    const b = 0.07;
    h.moveTo(-hw + b, -hd + b).lineTo(-hw + b, hd - b).lineTo(hw - b, hd - b).lineTo(hw - b, -hd + b).closePath();
    s.holes.push(h);
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
  }, [hw, hd]);
  useEffect(() => () => ring.dispose(), [ring]);
  return (
    <group position={[t.x, 0, t.z]} rotation={[0, t.yaw, 0]}>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} material={trayFelt} receiveShadow>
        <planeGeometry args={[2 * hw, 2 * hd]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={'a' + s} position={[0, rim / 2, s * (hd + wall / 2)]} material={walnutMat} castShadow receiveShadow>
          <boxGeometry args={[2 * hw + 2 * wall, rim, wall]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={'b' + s} position={[s * (hw + wall / 2), rim / 2, 0]} material={walnutMat} castShadow receiveShadow>
          <boxGeometry args={[wall, rim, 2 * hd]} />
        </mesh>
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (hw + wall / 2), rim + 0.02, sz * (hd + wall / 2)]} material={brassMat}>
            <boxGeometry args={[wall + 0.04, 0.04, wall + 0.04]} />
          </mesh>
        )),
      )}
      <mesh ref={glow} geometry={ring} material={mat} position={[0, 0.006, 0]} visible={false} renderOrder={2} />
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
      const home = new THREE.Vector3(-2.2 - i * 0.66, 0.003 + i * 0.002, 0.05);
      g.position.lerpVectors(centre, home, e);
      g.position.y += Math.sin(Math.PI * e) * 2.2 + (hover === i ? 0.12 : 0);
      g.rotation.set(0, (i % 2 ? 0.02 : -0.015) + (1 - e) * 2.5, 0);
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

const DEED_S = 0.42;
const DEED_GAP = 0.72;
const DEED_FAN = 0.2;
/** a hovered stack opens this far, so every card of it is easy to reach */
const DEED_OPEN = 0.54;
const DEED_Z = 2.0;

interface DeedSlot {
  space: number;
  x: number;
  z: number;
  y: number;
  /** its colour group (one stack) and place in it */
  stack: number;
  k: number;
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
    // the row ends just right of the money tray's middle and grows to the left, away from the dice tray
    const x0 = 0.9 - (list.length - 1) * DEED_GAP;
    const out: DeedSlot[] = [];
    list.forEach((g, gi) =>
      g.forEach((space, k) => {
        // the first card of a group lies on top, nearest the player; the others peek out behind it
        out.push({ space, x: x0 + gi * DEED_GAP, z: DEED_Z - k * DEED_FAN, y: 0.004 + (g.length - 1 - k) * 0.004, stack: gi, k });
      }),
    );
    return out;
  }, [board, game.owners, pid]);
  const { x: px, z: pz, yaw } = moneySpot(az);
  // the open stack closes a moment after the pointer has left all of its cards
  const [open, setOpen] = useState(-1);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(closing.current), []);
  const onStack = (stack: number, over: boolean) => {
    clearTimeout(closing.current);
    if (over) setOpen(stack);
    else closing.current = setTimeout(() => setOpen(-1), 350);
  };
  return (
    <group position={[px, 0, pz]} rotation={[0, yaw, 0]} scale={MONEY_S}>
      {slots.map((sl) => (
        <DeedCard key={sl.space} slot={open === sl.stack ? { ...sl, z: DEED_Z - sl.k * DEED_OPEN } : sl} onStack={onStack} game={game} board={board} geo={geo} lang={lang} />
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

function DeedCard({ slot, onStack, game, board, geo, lang }: { slot: DeedSlot; onStack: (stack: number, over: boolean) => void; game: stadtgold.State; board: stadtgold.Board; geo: THREE.BufferGeometry; lang: SgLang }) {
  const g = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  const level = game.buildings[slot.space] ?? 0;
  const mortgaged = game.mortgaged[slot.space] ?? false;
  const sp0 = board.spaces[slot.space]!;
  const owned = sp0.kind === 'station' || sp0.kind === 'utility' ? board.spaces.filter((o) => o.kind === sp0.kind && game.owners[o.index] === game.owners[slot.space]).length : 0;
  const tex = useMemo(() => deedFace(sp0, level, owned, mortgaged, lang), [sp0, level, owned, mortgaged, lang]);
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
    o.position.set(s.x, slot.y + (1 - e) * 1.6 + (hover ? 0.05 : 0), s.z);
    o.rotation.set(0, (1 - e) * 2.4, 0);
  });
  const sp = board.spaces[slot.space]!;
  return (
    <group ref={g}>
      <mesh
        geometry={geo}
        scale={DEED_S}
        castShadow
        receiveShadow
        onPointerOver={(e) => (e.stopPropagation(), setHover(true), onStack(slot.stack, true))}
        onPointerOut={() => (setHover(false), onStack(slot.stack, false))}
        onClick={(e) => (e.stopPropagation(), setHover((h) => !h), onStack(slot.stack, true))}
      >
        <meshStandardMaterial map={tex} roughness={0.7} />
      </mesh>
      {hover && (
        <Html center position={[0, 0.7, 0]} zIndexRange={[25, 0]} pointerEvents="none">
          <div className="w-[190px] overflow-hidden rounded-[12px] [border:2px_solid_#e0ae3a] [background:linear-gradient(180deg,_#1d2c4d,_#131d36)] text-center [box-shadow:0_4px_0_#0b1426,_0_14px_26px_-12px_rgba(0,_0,_0,_0.8)]">
            <div className="h-[8px]" style={{ background: spaceColor(board, slot.space) }} />
            <div className="p-[7px_10px_9px]">
              <b className="block [font:700_15px/1.25_Georgia,_'Times_New_Roman',_serif] [color:#fff8ec]">{sp.name[lang]}</b>
              <span className="mt-[3px] inline-block rounded-[999px] p-[2px_10px] text-[12px] font-[800] [background:#e0ae3a] [color:#2a1c00]">{rentText(game, board, slot.space, lang)}</span>
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

/** a title deed with everything on it: colour band with the name, the full rent table (the row that
 * applies now marked), house cost, mortgage value and price; greyed with a stamp when mortgaged */
function deedFace(sp: stadtgold.Space, level: number, owned: number, mortgaged: boolean, lang: SgLang) {
  const W = 440;
  const H = 630;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  const band = sp.kind === 'property' ? sp.color : sp.kind === 'station' ? '#3b3f45' : '#5f7d96';
  const de = lang === 'de';
  x.fillStyle = '#fbf5e8';
  x.fillRect(0, 0, W, H);
  x.strokeStyle = '#2b2520';
  x.lineWidth = 6;
  x.strokeRect(12, 12, W - 24, H - 24);
  x.fillStyle = band;
  x.fillRect(26, 26, W - 52, 150);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const rgb = parseInt(band.slice(1, 7), 16);
  const light = ((rgb >> 16) & 255) * 0.3 + ((rgb >> 8) & 255) * 0.59 + (rgb & 255) * 0.11 > 170;
  x.fillStyle = light ? '#2b2520' : '#ffffff';
  x.font = 'bold 22px Georgia, serif';
  x.fillText(de ? 'BESITZURKUNDE' : 'TITLE DEED', W / 2, 52);
  // the name, wrapped to two lines when long
  x.font = 'bold 40px Georgia, serif';
  const name = sp.name[lang].toUpperCase();
  const lines: string[] = [];
  let cur = '';
  for (const w of name.split(/\s+/)) {
    const t = cur ? cur + ' ' + w : w;
    if (x.measureText(t).width > W - 80 && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  lines.push(cur);
  const shown = lines.slice(0, 2);
  shown.forEach((l, i) => x.fillText(l, W / 2, 112 + (i - (shown.length - 1) / 2) * 44, W - 70));

  // table rows: label left, value right, the current one highlighted
  const rows: [string, string, boolean][] = [];
  if (sp.kind === 'property') {
    const names = de ? ['Miete', 'mit 1 Haus', 'mit 2 Häusern', 'mit 3 Häusern', 'mit 4 Häusern', 'mit Hotel'] : ['Rent', 'With 1 house', 'With 2 houses', 'With 3 houses', 'With 4 houses', 'With hotel'];
    sp.rent.forEach((r, i) => rows.push([names[i]!, String(r), i === level]));
  } else if (sp.kind === 'station') {
    sp.rent.forEach((r, i) => rows.push([de ? `${i + 1} Bahnh${i ? 'öfe' : 'of'}` : `${i + 1} station${i ? 's' : ''}`, String(r), i === owned - 1]));
  } else if (sp.kind === 'utility') {
    sp.multipliers.forEach((m, i) => rows.push([de ? `${i + 1} Werk${i ? 'e' : ''}` : `${i + 1} utilit${i ? 'ies' : 'y'}`, `${m}× ${de ? 'Augen' : 'dice'}`, i === owned - 1]));
  }
  const y0 = 214;
  const rh = sp.kind === 'property' ? 46 : 58;
  rows.forEach(([l, v, on], i) => {
    const y = y0 + i * rh;
    if (on && !mortgaged) {
      x.fillStyle = 'rgba(217, 169, 59, 0.32)';
      x.fillRect(30, y - rh / 2 + 3, W - 60, rh - 6);
    }
    x.fillStyle = '#2b2520';
    x.font = `${on ? 'bold ' : ''}27px Georgia, serif`;
    x.textAlign = 'left';
    x.fillText(l, 44, y);
    x.textAlign = 'right';
    x.font = 'bold 28px Georgia, serif';
    x.fillText(v, W - 44, y);
  });
  x.textAlign = 'center';
  const yb = y0 + rows.length * rh + 6;
  x.strokeStyle = '#2b2520';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(40, yb);
  x.lineTo(W - 40, yb);
  x.stroke();
  x.fillStyle = '#4a4036';
  x.font = '23px Georgia, serif';
  const foot: string[] = [];
  if (sp.kind === 'property') foot.push(`${de ? 'Haus / Hotel kostet' : 'House / hotel costs'} ${sp.houseCost}`);
  if (sp.kind === 'property' || sp.kind === 'station' || sp.kind === 'utility') {
    foot.push(`${de ? 'Hypothek' : 'Mortgage'} ${sp.mortgage}   ·   ${de ? 'Preis' : 'Price'} ${sp.price}`);
  }
  foot.forEach((t, i) => x.fillText(t, W / 2, yb + 34 + i * 34, W - 60));
  if (mortgaged) {
    x.fillStyle = 'rgba(60, 55, 50, 0.45)';
    x.fillRect(0, 0, W, H);
    // the same crossed barrier tapes as on the board
    const ang = Math.atan2(H - 60, W - 60);
    const len = Math.hypot(W - 60, H - 60);
    const tw = 62;
    for (const sd of [1, -1]) {
      x.save();
      x.translate(W / 2, H / 2);
      x.rotate(sd * ang);
      x.beginPath();
      x.rect(-len / 2, -tw / 2, len, tw);
      x.clip();
      x.fillStyle = '#f4ecd8';
      x.fillRect(-len / 2, -tw / 2, len, tw);
      x.fillStyle = '#b3242b';
      for (let k = -len / 2 - tw; k < len / 2; k += 34) {
        x.beginPath();
        x.moveTo(k, tw / 2);
        x.lineTo(k + 17, tw / 2);
        x.lineTo(k + 17 + tw, -tw / 2);
        x.lineTo(k + tw, -tw / 2);
        x.fill();
      }
      x.font = '900 30px Georgia, serif';
      const word = de ? 'HYPOTHEK' : 'MORTGAGED';
      const bw = x.measureText(word).width + 24;
      x.fillStyle = '#1b1410';
      x.fillRect(-bw / 2, -tw / 2 + 8, bw, tw - 16);
      x.fillStyle = '#f6d675';
      x.fillText(word, 0, 2);
      x.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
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
// Before and while a figure moves: a gold compass needle on every space of the route (faint ahead,
// brightening as the figure walks past, then fading away), and on the destination a soft
// spotlight from above, a pool of light and a slowly turning engraved gold ring, with a "lands here"
// badge showing the space's name and the steps left.

const MAX_MARKS = 14;
/** a gold compass needle lying flat, its bright tip towards local -z (matches the landing ring) */
const needleGeo = new THREE.PlaneGeometry(0.78 * MODEL_S, 0.78 * MODEL_S).rotateX(-Math.PI / 2);
function needleTexture() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  const m = S / 2;
  // dark disc behind so the gold reads on any space colour
  x.fillStyle = 'rgba(20, 14, 6, 0.55)';
  x.beginPath();
  x.arc(m, m, 50, 0, Math.PI * 2);
  x.fill();
  // ring with four ticks
  x.strokeStyle = 'rgba(255, 214, 120, 1)';
  x.lineWidth = 5;
  x.beginPath();
  x.arc(m, m, 40, 0, Math.PI * 2);
  x.stroke();
  for (let k = 0; k < 4; k++) {
    const an = (k / 4) * Math.PI * 2;
    x.beginPath();
    x.moveTo(m + Math.cos(an) * 36, m + Math.sin(an) * 36);
    x.lineTo(m + Math.cos(an) * 46, m + Math.sin(an) * 46);
    x.stroke();
  }
  // the needle: bright gold half forward, dark bronze half back, split down the middle for relief
  const half = (tip: number, l: string, r: string) => {
    x.fillStyle = l;
    x.beginPath();
    x.moveTo(m, tip);
    x.lineTo(m - 13, m);
    x.lineTo(m, m);
    x.closePath();
    x.fill();
    x.fillStyle = r;
    x.beginPath();
    x.moveTo(m, tip);
    x.lineTo(m + 13, m);
    x.lineTo(m, m);
    x.closePath();
    x.fill();
  };
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.9)';
  x.shadowBlur = 6;
  half(6, '#fff6cc', '#f0bc40');
  x.restore();
  half(S - 18, '#9c6c1c', '#6e4a12');
  x.fillStyle = '#f7d98a';
  x.beginPath();
  x.arc(m, m, 7, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#5a3a0c';
  x.beginPath();
  x.arc(m, m, 3, 0, Math.PI * 2);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** engraved gold ring: a broad band with ticks, diamonds at the quarters and a fine inner line */
function ringTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  const m = S / 2;
  const g = x.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, '#fff0b8');
  g.addColorStop(0.3, '#e0b04a');
  g.addColorStop(0.55, '#9c6c1c');
  g.addColorStop(0.8, '#f3d27a');
  g.addColorStop(1, '#b8892f');
  x.strokeStyle = g;
  x.lineWidth = 34;
  x.beginPath();
  x.arc(m, m, 220, 0, Math.PI * 2);
  x.stroke();
  x.lineWidth = 5;
  x.beginPath();
  x.arc(m, m, 186, 0, Math.PI * 2);
  x.stroke();
  // engraving: dark ticks round the band
  x.strokeStyle = 'rgba(70, 42, 8, 0.85)';
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r0 = i % 6 ? 212 : 206;
    x.lineWidth = i % 6 ? 2 : 4;
    x.beginPath();
    x.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0);
    x.lineTo(m + Math.cos(a) * 230, m + Math.sin(a) * 230);
    x.stroke();
  }
  x.fillStyle = g;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    x.save();
    x.translate(m + Math.cos(a) * 186, m + Math.sin(a) * 186);
    x.rotate(a);
    x.beginPath();
    x.moveTo(-22, 0);
    x.lineTo(0, -12);
    x.lineTo(22, 0);
    x.lineTo(0, 12);
    x.closePath();
    x.fill();
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** soft round pool of light */
function poolTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const RING_R = 0.7 * MODEL_S;
const ringGeo = new THREE.PlaneGeometry(RING_R * 2, RING_R * 2).rotateX(-Math.PI / 2);
const poolGeo = new THREE.PlaneGeometry(RING_R * 2.6, RING_R * 2.6).rotateX(-Math.PI / 2);
const BEAM_H = 4.2 * MODEL_S;
const beamGeo = new THREE.CylinderGeometry(RING_R * 0.35, RING_R * 0.95, BEAM_H, 40, 1, true).translate(0, BEAM_H / 2, 0);
/** light falling from above: bright at the floor, gone at the top, soft at the silhouette edges */
const beamMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
  uniforms: { uColor: { value: new THREE.Color('#ffe08a') }, uOpacity: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; varying float vEdge;
    void main() {
      vUv = uv;
      vec3 n = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vEdge = abs(dot(n, normalize(-mv.xyz)));
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `uniform vec3 uColor; uniform float uOpacity, uTime; varying vec2 vUv; varying float vEdge;
    void main() {
      float fall = pow(1.0 - vUv.y, 1.6);
      float dust = 0.85 + 0.15 * sin(vUv.x * 40.0 + uTime * 1.5) * sin(vUv.y * 9.0 - uTime * 2.0);
      gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.35), uOpacity * fall * pow(vEdge, 1.5) * dust);
    }`,
});

function PathMarks({ animator, colors, boardId, lang }: { animator: SgAnimator; colors: Record<string, string>; boardId?: string; lang: SgLang }) {
  const marks = useRef<(THREE.Mesh | null)[]>([]);
  const dest = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const label = useRef<THREE.Group>(null);
  const labelName = useRef<HTMLSpanElement>(null);
  const labelSteps = useRef<HTMLSpanElement>(null);
  const labelBox = useRef<HTMLDivElement>(null);
  const labelGuard = useRef<HTMLDivElement>(null);
  const mats = useMemo(() => {
    const ringM = new THREE.MeshBasicMaterial({ map: ringTexture(), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const poolM = new THREE.MeshBasicMaterial({ map: poolTexture(), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    return { ringM, poolM };
  }, []);
  useEffect(() => () => (mats.ringM.map?.dispose(), mats.ringM.dispose(), mats.poolM.map?.dispose(), mats.poolM.dispose()), [mats]);
  const names = useMemo(() => {
    try {
      return stadtgold.getBoard(boardId ?? stadtgold.CITY_GOLD_BOARD.id).spaces.map((sp) => sp.name[lang]);
    } catch {
      return [] as string[];
    }
  }, [boardId, lang]);
  const white = useMemo(() => new THREE.Color('#fff4d0'), []);
  const tint = useMemo(() => new THREE.Color(), []);
  const needle = useMemo(() => needleTexture(), []);
  useEffect(() => () => needle.dispose(), [needle]);

  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame((state) => {
    guardHud(labelGuard.current);
    const pm = animator.pathMarks;
    const now = animator.clock;
    const live = !!pm && now < pm.start + pm.ms + 900 && now > pm.start - 600;
    const n = pm?.spaces.length ?? 0;
    const prog = pm ? (now - pm.start) / Math.max(1, pm.ms) : 0;
    const color = pm ? (colors[pm.player] ?? '#ffe08a') : '#ffe08a';
    const end = pm ? pm.start + pm.ms : 0;
    const fade = !pm ? 0 : Math.max(0, Math.min(1, (now - pm.start + 500) / 300, now > end ? 1 - (now - end) / 900 : 1));

    // compass needles: one per space, pointing along the route
    for (let i = 0; i < MAX_MARKS; i++) {
      const m = marks.current[i];
      if (!m) continue;
      if (!pm || !live || i >= n - 1) {
        m.visible = false;
        continue;
      }
      const q = (prog - (i + 1) / n) * n;
      const fill = Math.max(0, Math.min(1, q * 1.5));
      const after = Math.max(0, Math.min(1, (q - 1) / 3));
      const appear = Math.max(0, Math.min(1, (now - pm.start + 450) / 260 - i * 0.07));
      const [x, z] = lanePoint(pm.spaces[i]!);
      const [nx, nz] = lanePoint(pm.spaces[i + 1]!);
      const dx = nx - x;
      const dz = nz - z;
      const l = Math.hypot(dx, dz) || 1;
      m.visible = true;
      m.position.set(x, PRINT_Y + 0.006, z);
      m.rotation.set(0, Math.atan2(-dx / l, -dz / l), 0);
      // a gentle swell runs along the route towards the ring
      m.scale.setScalar(1 + 0.06 * Math.sin(now * 0.004 - i * 0.8) + 0.08 * fill * (1 - after));
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.set(white).lerp(tint.set(color), 0.35 * (1 - fill));
      mat.opacity = fade * appear * (0.6 + 0.4 * fill) * (1 - 0.6 * after);
    }

    // destination: spotlight, pool of light and the turning gold ring
    const showDest = !!pm && live;
    const d = dest.current;
    if (d) {
      d.visible = showDest;
      if (showDest && pm) {
        const [dx, dz] = lanePoint(pm.spaces[n - 1]!);
        d.position.set(dx, PRINT_Y, dz);
        const pulse = Math.sin(now * 0.004);
        if (ring.current) {
          ring.current.rotation.y = now * 0.0005;
          ring.current.scale.setScalar(1 + 0.03 * pulse);
        }
        mats.ringM.opacity = fade;
        mats.poolM.color.set(color).lerp(white, 0.3);
        mats.poolM.opacity = fade * (0.55 + 0.1 * pulse);
        (beamMat.uniforms.uColor!.value as THREE.Color).set(color);
        beamMat.uniforms.uOpacity!.value = fade * (0.42 + 0.06 * pulse);
        beamMat.uniforms.uTime!.value = now / 1000;
      }
    }
    const lb = label.current;
    if (lb) {
      lb.visible = showDest;
      if (showDest && pm) {
        const [dx, dz] = lanePoint(pm.spaces[n - 1]!);
        // seen from straight above the label would lie on the board: it moves just past the board's
        // edge beside its space instead, out of the play area
        if (state.camera.getWorldDirection(look).y < -0.94) {
          const out = BOARD_SIZE / 2 + 0.9;
          if (Math.abs(dx) >= Math.abs(dz)) lb.position.set(Math.sign(dx) * out, PRINT_Y, dz);
          else lb.position.set(dx, PRINT_Y, Math.sign(dz) * out);
        } else lb.position.set(dx, PRINT_Y + 1.6 * MODEL_S, dz);
      }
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
        <mesh key={i} ref={(el) => void (marks.current[i] = el)} geometry={needleGeo} visible={false} renderOrder={3}>
          <meshBasicMaterial map={needle} transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      <group ref={dest} visible={false}>
        <mesh geometry={poolGeo} material={mats.poolM} position={[0, 0.006, 0]} renderOrder={2} />
        <mesh ref={ring} geometry={ringGeo} material={mats.ringM} position={[0, 0.009, 0]} renderOrder={3} />
        <mesh geometry={beamGeo} material={beamMat} renderOrder={4} frustumCulled={false} />
      </group>
      <group ref={label} visible={false}>
        <Html center zIndexRange={[20, 0]} pointerEvents="none">
          <div ref={labelGuard} className="sg-hud-guard">
            <div ref={labelBox} className="sg-dest-label" style={{ opacity: 0 }}>
              <span className="sg-dest-label__tag">{lang === 'de' ? 'Landet hier' : 'Lands here'}</span>
              <span ref={labelName} className="sg-dest-label__name" />
              <span ref={labelSteps} className="sg-dest-label__steps" />
            </div>
          </div>
        </Html>
      </group>
    </>
  );
}
