// Desktop landing: a wooden table seen from above. Games lie in piles by type (one pile is spread out),
// board games as boxes whose lid slides off when picked, card games as small tuck boxes whose cards fan out.
// On the right an opened envelope with the invitation (name, room code) and a wax seal = "create room";
// a brass seal stamp presses onto it. Phones and narrow windows keep the regular landing.

import { AccountChip, ProfileName } from '../AccountChip';
import { useAccount } from '../../net/account';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { GameId } from '@tabletop/shared';
import { CodeInput } from '../CodeInput';
import { Spinner } from '../common';
import { farbblitzCard, hoppelBoard, menschBoard, pecuniaBoard, stadtgoldBoard } from './boardArt';
import { farbblitzLid, hoppelLid, menschLid, orakelLid, pecuniaLid, stadtgoldLid } from './lidArt';

const LID_ART: Record<string, () => string> = { pecunia: pecuniaLid, mensch: menschLid, stadtgold: stadtgoldLid, hoppel: hoppelLid, farbblitz: farbblitzLid, orakel: orakelLid };
import './desk.css';

/** wide and tall enough for boxes on the left and the envelope on the right */
const DESK_QUERY = '(min-width: 1000px) and (min-height: 600px)';

export function useDeskLayout(): boolean {
  const [on, setOn] = useState(() => typeof matchMedia === 'function' && matchMedia(DESK_QUERY).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mq = matchMedia(DESK_QUERY);
    const f = () => setOn(mq.matches);
    f();
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return on;
}

type PileId = 'brett' | 'karten';
const PILES: { id: PileId; name: string }[] = [
  { id: 'brett', name: 'Brettspiele' },
  { id: 'karten', name: 'Kartenspiele' },
];

interface DeskGame {
  id: GameId;
  title: ReactNode;
  players: string;
  pile: PileId;
  /** card games: how many cards fan out of the box */
  cards?: number;
  /** wax colours: light, mid, dark */
  wax: [string, string, string];
}

/** add a new game here (and give it a pile); the piles and the table lay themselves out */
const GAMES: DeskGame[] = [
  { id: 'mensch', title: <>Mensch ärgere<br />dich nicht</>, players: '2–4 Spieler', pile: 'brett', wax: ['#d24a3f', '#9a1d26', '#5a0b12'] },
  { id: 'stadtgold', title: 'Stadtgold', players: '2–8 Spieler', pile: 'brett', wax: ['#4a6fb8', '#1e3363', '#0b142e'] },
  { id: 'hoppel', title: 'Hoppelstumpf', players: '2–4 Spieler', pile: 'brett', wax: ['#c48a4e', '#8c5b2f', '#3e250f'] },
  { id: 'pecunia', title: 'Pecunia non olet', players: '2–6 Spieler', pile: 'brett', wax: ['#c0503a', '#8c2a1b', '#41120a'] },
  { id: 'farbblitz', title: 'Farbblitz', players: '2–6 Spieler', pile: 'karten', cards: 3, wax: ['#3fa86a', '#1b6a3c', '#0a2c18'] },
  { id: 'orakel', title: 'Orakel', players: '3–6 Spieler', pile: 'karten', cards: 3, wax: ['#7a4ac8', '#3b1e6b', '#18092d'] },
];

const pileOf = (g: GameId): PileId => GAMES.find((x) => x.id === g)?.pile ?? 'brett';

/** the game's sign, drawn in currentColor; sized by the caller */
function GameIcon({ game, size }: { game: GameId; size?: number }) {
  const s = size ? { width: size, height: size } : undefined;
  switch (game) {
    case 'mensch':
      return (
        <svg viewBox="0 0 32 40" {...s} aria-hidden>
          <path fill="currentColor" d="M16 3a6.5 6.5 0 0 0-3.6 11.9C9.6 17 8 20.6 7 26c-.6 3 0 5 1.6 6.2C10.5 33.6 13 34 16 34s5.5-.4 7.4-1.8C25 31 25.6 29 25 26c-1-5.4-2.6-9-5.4-11.1A6.5 6.5 0 0 0 16 3Z" />
        </svg>
      );
    case 'stadtgold':
      return (
        <svg viewBox="0 0 24 24" {...s} aria-hidden>
          <path d="M4 19V9l4-3 4 3 4-3 4 3v10M10 19v-4h4v4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'farbblitz':
      return (
        <svg viewBox="0 0 24 24" {...s} aria-hidden>
          <path fill="currentColor" d="M13.5 2 5 13.5h6L9.5 22 19 9.5h-6.2z" />
        </svg>
      );
    case 'pecunia':
      return (
        <svg viewBox="0 0 32 32" {...s} aria-hidden>
          <circle cx="16" cy="16" r="12" fill="none" stroke="currentColor" strokeWidth="2.4" />
          <path d="M20 11.5q-4-3-7.5 0c-2.5 4 9 3.500 7 8q-3.500 3.500-8 0M16 7.500v3m0 11v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'hoppel':
      return (
        <svg viewBox="0 0 32 32" {...s} aria-hidden>
          <g fill="currentColor">
            <ellipse cx="11" cy="7" rx="2.6" ry="6.5" transform="rotate(-14 11 7)" />
            <ellipse cx="17" cy="6.5" rx="2.6" ry="6.5" transform="rotate(10 17 6.5)" />
            <circle cx="14.5" cy="15" r="6" />
            <ellipse cx="15" cy="24" rx="9" ry="6.5" />
            <circle cx="24.5" cy="25" r="2.6" />
          </g>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 32 32" {...s} aria-hidden>
          <circle cx="16" cy="16" r="8.5" fill="currentColor" />
          <ellipse cx="16" cy="16" rx="14" ry="4.6" fill="none" stroke="currentColor" strokeWidth="1.6" transform="rotate(-18 16 16)" />
        </svg>
      );
  }
}

/** what you see in the open box: a drawing of the board (see boardArt.ts) */
function BoardArt({ game }: { game: GameId }) {
  const html = game === 'mensch' ? menschBoard() : game === 'stadtgold' ? stadtgoldBoard() : game === 'pecunia' ? pecuniaBoard() : hoppelBoard();
  return <span className="desk-box__art-svg" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** a card that fans out of a tuck box: drawn faces for Farbblitz, the real art for Orakel */
function CardFace({ game, i }: { game: GameId; i: number }) {
  if (game === 'orakel') {
    const art = ['feuer-07', 'narr-1', 'orakel-1'][i] ?? 'back';
    return <img src={`${import.meta.env.BASE_URL}orakel-cards/${art}.webp?v=3`} alt="" draggable={false} />;
  }
  const [c, l] = [['#c4453c', '7'], ['#e2b04a', 'wild'], ['#2f8a52', '2']][i] ?? ['#3a6fc4', '9'];
  return <span className="desk-box__art-svg" dangerouslySetInnerHTML={{ __html: farbblitzCard(c, l) }} />;
}

/** the table top: planks, each with its own grain, colour and seam; drawn once */
function Planks() {
  const cols = ['#6b4428', '#5f3c22', '#734a2c', '#62401f', '#6e4626', '#5b3920'];
  const H = 150;
  return (
    <svg className="desk__wood" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        {[
          ['dk-g1', '0.0018 0.11', 2],
          ['dk-g2', '0.0022 0.09', 9],
          ['dk-g3', '0.0015 0.13', 21],
        ].map(([id, f, seed]) => (
          <filter key={id} id={String(id)} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency={String(f)} numOctaves={4} seed={Number(seed)} />
            <feColorMatrix values="0 0 0 0 .16  0 0 0 0 .09  0 0 0 0 .04  0 0 0 1.1 -.25" />
          </filter>
        ))}
        <filter id="dk-pore" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.6 0.03" numOctaves={2} seed={5} />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .35 -.05" />
        </filter>
        <linearGradient id="dk-sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".07" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".12" />
        </linearGradient>
      </defs>
      {Array.from({ length: 7 }, (_, i) => {
        const y = i * H - 40;
        return (
          <g key={i} transform={`translate(${i % 2 ? -260 : 0} 0)`}>
            <rect x="0" y={y} width="1800" height={H} fill={cols[i % 6]} />
            <rect x="0" y={y} width="1800" height={H} filter={`url(#dk-g${(i % 3) + 1})`} />
            <rect x="0" y={y} width="1800" height={H} filter="url(#dk-pore)" />
            <rect x="0" y={y} width="1800" height={H} fill="url(#dk-sheen)" />
            <rect x="0" y={y} width="1800" height="2" fill="#1d1108" opacity=".8" />
            <rect x="0" y={y + 2} width="1800" height="1" fill="#a87a4e" opacity=".25" />
            <rect x={640 + ((i * 130) % 500)} y={y} width="2" height={H} fill="#1d1108" opacity=".6" />
          </g>
        );
      })}
    </svg>
  );
}

/** the wax blob's uneven outline (precomputed, 200×200 box) */
const WAX_PATH =
  'M182.3 100L180.3 107.9L177.1 115.3L173.7 122.4L170.6 129.3L167.6 136.1L164 142.7L159.4 148.7L153.9 153.9L148 158.5L142.2 163.1L136.4 168.1L130.4 173.4L123.7 178.3L116.2 181.4L108.1 182L100 180L92.5 176.4L85.6 172.5L78.9 169.7L71.8 168L64.3 166.9L56.4 165.2L49.1 162L42.9 157.1L38 150.9L34 144.1L30.4 137.2L27.1 130.2L24.3 123L22.7 115.4L22.6 107.6L24 100L26.1 92.7L27.8 85.6L28.5 78.3L28.6 70.4L29.1 62.1L31.1 54L35.5 47.1L42 42L49.7 38.7L57.6 36.5L64.9 34.3L71.6 31.4L78.1 28L85 24.7L92.4 22.5L100 21.7L107.7 22.2L115.3 23.2L122.9 24.5L130.7 26L138.3 28.4L145.2 32.3L150.8 38.1L154.8 45.2L157.7 52.6L160.6 59.5L164.2 65.7L169.1 71.4L174.6 77.4L179.4 84.2L182.1 91.9Z';

/** one branch of the laurel wreath; the other is its mirror image */
const LEAVES = Array.from({ length: 7 }, (_, i) => {
  const deg = 112 + i * 21;
  const a = (deg * Math.PI) / 180;
  return { x: 100 + 39 * Math.cos(a), y: 100 + 39 * Math.sin(a), r: deg + 60 };
});

function WaxSeal({ game }: { game: GameId }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden>
      <defs>
        <radialGradient id="dk-wax" cx=".38" cy=".32" r=".75">
          <stop offset="0" style={{ stopColor: 'var(--w1)' }} />
          <stop offset=".55" style={{ stopColor: 'var(--w2)' }} />
          <stop offset="1" style={{ stopColor: 'var(--w3)' }} />
        </radialGradient>
        <radialGradient id="dk-pit" cx=".5" cy=".42" r=".6">
          <stop offset="0" style={{ stopColor: 'var(--w2)' }} />
          <stop offset="1" style={{ stopColor: 'var(--w3)' }} />
        </radialGradient>
        <filter id="dk-gloss" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="5" result="b" />
          <feSpecularLighting in="b" surfaceScale="6" specularConstant=".9" specularExponent="22" lightingColor="#fff" result="s">
            <fePointLight x="40" y="20" z="140" />
          </feSpecularLighting>
          <feComposite in="s" in2="SourceAlpha" operator="in" result="s2" />
          <feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".55" k4="0" />
        </filter>
        <filter id="dk-emb">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.2" result="b" />
          <feOffset dx="1" dy="1.6" result="o" />
          <feComposite in="SourceGraphic" in2="o" operator="over" />
        </filter>
        <filter id="dk-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000" floodOpacity=".55" />
        </filter>
      </defs>
      <g filter="url(#dk-shadow)">
        <path d={WAX_PATH} fill="url(#dk-wax)" filter="url(#dk-gloss)" />
      </g>
      <circle cx="100" cy="100" r="54" fill="url(#dk-pit)" opacity=".9" />
      <circle cx="100" cy="100" r="54" fill="none" stroke="rgba(0,0,0,.35)" strokeWidth="3" />
      <g className="desk-seal__gold" filter="url(#dk-emb)">
        <circle cx="100" cy="100" r="49" fill="none" strokeWidth="2.2" />
        <circle cx="100" cy="100" r="45" fill="none" strokeWidth=".8" />
        {[false, true].map((mirror) => (
          <g key={String(mirror)} transform={mirror ? 'scale(-1 1) translate(-200 0)' : undefined}>
            {LEAVES.map((l, i) => (
              <ellipse key={i} cx={l.x} cy={l.y} rx="2.3" ry="5.6" transform={`rotate(${l.r} ${l.x} ${l.y})`} />
            ))}
          </g>
        ))}
        <svg x="73" y="71" width="54" height="54" className="desk-seal__icon">
          <GameIcon game={game} />
        </svg>
      </g>
    </svg>
  );
}

/** brass head with a turned wooden handle, lying on the table */
function Stamp() {
  return (
    <svg className="desk-stamp" viewBox="0 0 320 120" aria-hidden>
      <defs>
        <linearGradient id="dk-brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1b8" />
          <stop offset=".35" stopColor="#e4b85a" />
          <stop offset=".7" stopColor="#a87418" />
          <stop offset="1" stopColor="#f2d07a" />
        </linearGradient>
        <linearGradient id="dk-handle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c46a3a" />
          <stop offset=".4" stopColor="#8a3a1a" />
          <stop offset="1" stopColor="#4a1a0a" />
        </linearGradient>
        <filter id="dk-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.01 0.25" numOctaves={3} seed={3} />
          <feColorMatrix values="0 0 0 0 .2 0 0 0 0 .07 0 0 0 0 .02 0 0 0 .7 -.1" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <filter id="dk-sh2" x="-10%" y="-30%" width="120%" height="180%">
          <feDropShadow dx="4" dy="14" stdDeviation="8" floodColor="#000" floodOpacity=".6" />
        </filter>
      </defs>
      <g filter="url(#dk-sh2)">
        <rect x="6" y="12" width="40" height="96" rx="6" fill="url(#dk-brass)" />
        <rect x="6" y="12" width="40" height="96" rx="6" fill="none" stroke="#7a5410" strokeWidth="1.5" />
        <ellipse cx="7" cy="60" rx="7" ry="48" fill="#b8862e" />
        <ellipse cx="7" cy="60" rx="3" ry="30" fill="#8a6216" />
        <rect x="40" y="42" width="22" height="36" rx="4" fill="url(#dk-brass)" />
        <path d="M60 46 C90 40 110 36 130 44 C160 56 175 30 230 32 C290 34 312 46 312 60 C312 74 290 86 230 88 C175 90 160 64 130 76 C110 84 90 80 60 74Z" fill="url(#dk-handle)" />
        <path d="M60 46 C90 40 110 36 130 44 C160 56 175 30 230 32 C290 34 312 46 312 60 C312 74 290 86 230 88 C175 90 160 64 130 76 C110 84 90 80 60 74Z" fill="#000" filter="url(#dk-grain)" />
        <path d="M150 50 C180 38 240 36 290 46" stroke="rgba(255,220,180,.35)" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}

interface Props {
  game: GameId;
  newest: GameId;
  onPick: (g: GameId) => void;
  name: string;
  nameMax: number;
  nameError: boolean;
  nameRef: RefObject<HTMLInputElement | null>;
  onName: (v: string) => void;
  code: string;
  onCode: (v: string) => void;
  pending: boolean;
  connecting: boolean;
  /** true when a name is typed: only then the stamp comes down */
  hasName: boolean;
  onCreate: () => void;
  /** a double-click wanted a room but no name was there yet */
  wantRoom: boolean;
  onJoin: (code: string) => void;
  createLabel: string;
  /** connection hint and the "game still running" note */
  top?: ReactNode;
}

const BOX = { w: 236, h: 168 };
const DECK = { w: 124, h: 176 };
const LETTER = { w: 470, h: 740 };

export function DeskLanding(p: Props) {
  /** signed in: the name comes from the profile */
  const signedIn = useAccount().status === 'in';
  const rootRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1440, h: 860 });
  const [openPile, setOpenPile] = useState<PileId>(() => pileOf(p.game));
  const [pressing, setPressing] = useState(false);
  const [hoverPile, setHoverPile] = useState<PileId | null>(null);
  const timers = useRef<number[]>([]);
  // the stamp timer must call the newest onCreate (the picked game may have just changed)
  const latest = useRef(p);
  latest.current = p;

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);

  // ---- layout: piles in a row under the headline, the open pile spread out below ----
  const { w: W, h: H } = size;
  const letterScale = Math.min(1, (H - 24) / LETTER.h, (W * 0.4) / LETTER.w);
  const right = W * 0.04;
  const left = Math.max(40, W * 0.05);
  const areaW = W - right - LETTER.w * letterScale - left - 30;
  const headTop = Math.max(40, H * 0.08);
  const pileY = headTop + 190;
  const spreadTop = pileY + 195;
  const STACK = 0.58;

  type Pos = { x: number; y: number; s: number; z: number; stacked: boolean; top: boolean };
  const pos = new Map<GameId, Pos>();
  let contentH = spreadTop;
  PILES.forEach((pile, pi) => {
    const items = GAMES.filter((g) => g.pile === pile.id);
    const px = left + pi * 230;
    if (pile.id === openPile) {
      const deck = !!items[0]?.cards;
      const s = items.length > 6 ? 0.8 : 1;
      const bw = (deck ? DECK.w : BOX.w) * s;
      const bh = (deck ? DECK.h : BOX.h) * s;
      const gap = deck ? 76 : 44; // decks need room for the fanned cards
      const per = Math.max(1, Math.floor((areaW + gap) / (bw + gap)));
      items.forEach((g, i) => {
        const col = i % per;
        const row = Math.floor(i / per);
        pos.set(g.id, { x: left + col * (bw + gap) + (row % 2 ? 18 : 0), y: spreadTop + row * (bh + 46), s, z: 10, stacked: false, top: true });
        contentH = Math.max(contentH, spreadTop + row * (bh + 46) + bh + 60);
      });
    } else {
      items.forEach((g, i) => {
        const k = Math.min(i, 8);
        pos.set(g.id, { x: px + k * 3, y: pileY - k * 5, s: STACK, z: 3 + i, stacked: true, top: i === items.length - 1 });
      });
    }
  });

  function pick(g: DeskGame) {
    setOpenPile(g.pile);
    p.onPick(g.id);
  }

  function stamp() {
    if (p.pending) return;
    if (!p.hasName || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      latest.current.onCreate();
      return;
    }
    setPressing(false);
    requestAnimationFrame(() => setPressing(true));
    timers.current.push(window.setTimeout(() => latest.current.onCreate(), 560));
    timers.current.push(window.setTimeout(() => setPressing(false), 1250));
  }

  const g = GAMES.find((x) => x.id === p.game) ?? GAMES[0];

  return (
    <div className="desk" ref={rootRef}>
      <div className="desk__table" aria-hidden>
        <Planks />
      </div>
      {p.top && <div className="desk__top">{p.top}</div>}

      <div className="desk__scroll">
        <div className="desk__content" style={{ height: contentH }}>
          <h1 className="desk__head" style={{ left, top: headTop }}>
            Spieleabend,
            <em className="animate-shimmer [text-shadow:none] [filter:drop-shadow(0_2px_0_rgba(0,0,0,0.4))] ![background-image:linear-gradient(100deg,#e6bd6e_0%,#e6bd6e_38%,#fff3cf_50%,#e6bd6e_62%,#e6bd6e_100%)] ![background-size:250%_100%] ![background-clip:text] ![-webkit-background-clip:text] ![color:transparent]">ohne Aufräumen.</em>
          </h1>

          {PILES.map((pile, pi) => {
            const n = GAMES.filter((x) => x.pile === pile.id).length;
            return (
              <button
                key={pile.id}
                type="button"
                className="desk-pile"
                aria-pressed={pile.id === openPile}
                style={{ left: left + pi * 230 + 4, top: pileY + 108 }}
                data-hover={hoverPile === pile.id || undefined}
                onClick={() => setOpenPile(pile.id)}
                onPointerEnter={() => setHoverPile(pile.id)}
                onPointerLeave={() => setHoverPile(null)}
                onFocus={() => setHoverPile(pile.id)}
                onBlur={() => setHoverPile(null)}
              >
                {pile.name} <i>{n}</i>
              </button>
            );
          })}

          <div role="radiogroup" aria-label="Spiel wählen">
            {GAMES.map((x, i) => {
              const at = pos.get(x.id)!;
              const open = !at.stacked && x.id === p.game;
              const style = {
                left: at.x,
                top: at.y,
                zIndex: at.z,
                '--s': at.s,
                '--r': `${((i * 37) % 9) - 4}deg`,
                '--c': x.wax[1],
                '--d': x.wax[2],
              } as CSSProperties;
              return (
                <button
                  key={x.id}
                  type="button"
                  role="radio"
                  aria-checked={x.id === p.game}
                  aria-label={typeof x.title === 'string' ? x.title : 'Mensch ärgere dich nicht'}
                  tabIndex={at.stacked ? -1 : 0}
                  className={`desk-box${x.cards ? ' desk-box--deck' : ''}`}
                  data-open={open || undefined}
                  data-stacked={at.stacked || undefined}
                  data-top={at.top || undefined}
                  data-hover={(at.stacked && hoverPile === x.pile) || undefined}
                  style={style}
                  onClick={() => (at.stacked ? setOpenPile(x.pile) : pick(x))}
                  onDoubleClick={() => {
                    if (at.stacked) return;
                    pick(x);
                    stamp();
                  }}
                  title={at.stacked ? undefined : 'Doppelklick: Raum erstellen und mitspielen'}
                  onPointerEnter={() => at.stacked && setHoverPile(x.pile)}
                  onPointerLeave={() => setHoverPile(null)}
                >
                  {x.cards ? (
                    Array.from({ length: x.cards }, (_, i) => (
                      <span key={i} className="desk-box__card">
                        <CardFace game={x.id} i={i} />
                      </span>
                    ))
                  ) : (
                    <>
                      <span className="desk-box__tray" />
                      <span className="desk-box__board">
                        <BoardArt game={x.id} />
                      </span>
                    </>
                  )}
                  <span className="desk-box__lid" dangerouslySetInnerHTML={{ __html: LID_ART[x.id]?.() ?? '' }} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div
        className="desk-letter"
        data-pressing={pressing || undefined}
        style={{ right, top: Math.max(12, (H - LETTER.h * letterScale) * 0.35), scale: String(letterScale) }}
      >
        <svg className="desk-letter__back" viewBox="0 0 460 300" aria-hidden>
          <defs>
            <linearGradient id="dk-flapIn" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e9dfcb" />
              <stop offset="1" stopColor="#d8cbb0" />
            </linearGradient>
            <filter id="dk-paper">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={7} />
              <feColorMatrix values="0 0 0 0 .4 0 0 0 0 .33 0 0 0 0 .25 0 0 0 .08 0" />
              <feComposite in2="SourceGraphic" operator="in" />
            </filter>
          </defs>
          <path d="M2 150 L212 10 Q230 0 248 10 L458 150Z" fill="url(#dk-flapIn)" stroke="#cbbb9c" />
          <path d="M2 150 L212 10 Q230 0 248 10 L458 150Z" filter="url(#dk-paper)" />
          <rect x="0" y="146" width="460" height="154" fill="#cfc0a2" />
        </svg>

        <div className="desk-letter__card">
          <div className="desk-letter__orn" aria-hidden>
            ✦
          </div>
          <p className="desk-letter__kicker">Einladung</p>
          <p className="desk-letter__title">zum Spieleabend</p>
          <div className="desk-letter__rule" aria-hidden />
          <div className="flex items-center justify-between gap-[8px]">
            <label className="desk-letter__lbl" htmlFor="desk-name">
              Dein Name
            </label>
            <AccountChip onName={p.onName} />
          </div>
          {signedIn ? (
            <ProfileName id="desk-name" className="desk-letter__name" />
          ) : (
            <input
              id="desk-name"
              ref={p.nameRef}
              className="desk-letter__name"
              data-invalid={p.nameError || undefined}
              value={p.name}
              maxLength={p.nameMax}
              placeholder="z. B. Oma Hilde"
              autoComplete="nickname"
              autoFocus={!p.name}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && p.hasName && !p.pending) {
                  e.preventDefault();
                  stamp();
                }
              }}
              onChange={(e) => p.onName(e.target.value)}
            />
          )}
          {p.nameError && <span className="desk-letter__err">{p.wantRoom ? 'Erst ein Name, dann geht\u2019s los: tippe ihn ein und drücke Enter.' : 'Bitte gib einen Namen ein.'}</span>}
          {p.wantRoom && !p.nameError && p.hasName && <span className="desk-letter__hint">Enter drücken – dann stempeln wir den Raum und du setzt dich dazu.</span>}
          <label className="desk-letter__lbl" htmlFor="desk-code">
            oder mit Code beitreten
          </label>
          <form
            className="desk-letter__join"
            onSubmit={(e) => {
              e.preventDefault();
              p.onJoin(p.code);
            }}
          >
            <CodeInput id="desk-code" value={p.code} onChange={p.onCode} onComplete={(c) => p.hasName && p.onJoin(c)} />
            <button type="submit" className="desk-letter__go" disabled={p.code.length < 4 || p.pending}>
              Beitreten
            </button>
          </form>
        </div>

        <svg className="desk-letter__front" viewBox="0 0 460 280" aria-hidden>
          <defs>
            <linearGradient id="dk-env" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f7f0e3" />
              <stop offset="1" stopColor="#e6dbc6" />
            </linearGradient>
            <linearGradient id="dk-lip" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#000" stopOpacity=".18" />
              <stop offset="1" stopColor="#000" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="460" height="280" rx="3" fill="url(#dk-env)" />
          <path d="M0 0 L205 150 Q230 166 255 150 L460 0 L460 280 L0 280Z" fill="#f2eadb" />
          <path d="M0 280 L195 132 Q230 112 265 132 L460 280Z" fill="#ece2cf" stroke="#d6c8ac" />
          <path d="M0 0 L205 150 Q230 166 255 150 L460 0" fill="none" stroke="#d6c8ac" />
          <rect x="0" y="0" width="460" height="10" fill="url(#dk-lip)" />
          <rect x="0" y="0" width="460" height="280" rx="3" filter="url(#dk-paper)" />
        </svg>

        <button
          type="button"
          className="desk-seal"
          style={{ '--w1': g.wax[0], '--w2': g.wax[1], '--w3': g.wax[2] } as CSSProperties}
          onClick={stamp}
          disabled={p.pending}
        >
          <WaxSeal game={g.id} />
          <span className="desk-seal__txt">
            {p.pending ? (
              <>
                <Spinner /> Erstelle Raum…
              </>
            ) : p.connecting ? (
              'Verbinde… dann erstellen'
            ) : (
              p.createLabel
            )}
          </span>
        </button>
        <Stamp />
      </div>
    </div>
  );
}
