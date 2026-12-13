// Big moments of a turn as a banner that drops in at the top centre, one after another: taxes, rent,
// the salary for passing Start, the Tower, a purchase, a bankruptcy. An emblem for the kind of event,
// who it is about (their figure in their colour), what happened, and the amount rolling up in green
// (money in) or red (money out). Each shows ~2.6 s; a click sends it away early.

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import type { SgToken } from '@tabletop/shared';
import { EASE_OUT } from '../common';
import { TokenIcon } from './TokenIcon';
import { TALER } from './sg';

export type BannerKind = 'tax' | 'rent' | 'go' | 'jail' | 'jailFine' | 'bought' | 'bankrupt' | 'card' | 'pay' | 'snack';

export interface Banner {
  kind: BannerKind;
  title: string;
  line: string;
  amount?: number;
  /** money in (+, green) or out (−, red) for the player the banner is about */
  dir?: 'in' | 'out';
  color: string;
  token: SgToken | null;
}

const SHOW_MS = 3800;

/** queue of banners: push() adds one, `node` renders the current one */
export function useBanners(): { push: (b: Banner) => void; clear: () => void; node: ReactNode; busy: boolean } {
  const [queue, setQueue] = useState<(Banner & { key: number })[]>([]);
  const seq = useRef(0);
  const push = useCallback((b: Banner) => setQueue((q) => (q.length > 6 ? q : [...q, { ...b, key: ++seq.current }])), []);
  const cur = queue[0];
  const next = useCallback(() => setQueue((q) => q.slice(1)), []);
  useEffect(() => {
    if (!cur) return;
    const t = setTimeout(next, queue.length > 2 ? SHOW_MS * 0.6 : SHOW_MS);
    return () => clearTimeout(t);
  }, [cur, next, queue.length]);
  const node = (
    <div className="sg-banner-slot absolute [top:calc(var(--safe-t)_+_78px)] left-[50%] z-[24] [transform:translateX(-50%)] pointer-events-none" aria-live="polite">
      <AnimatePresence mode="wait">{cur && <BannerView key={cur.key} b={cur} onClick={next} />}</AnimatePresence>
    </div>
  );
  const clear = useCallback(() => setQueue([]), []);
  return { push, clear, node, busy: queue.length > 0 };
}

function BannerView({ b, onClick }: { b: Banner; onClick: () => void }) {
  // the amount rolls up from zero once the banner is in
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(b.amount ?? 0), 380);
    return () => clearTimeout(t);
  }, [b.amount]);
  return (
    <motion.button
      type="button"
      className={`sg-banner sg-banner--${b.kind}`}
      data-dir={b.dir}
      style={{ '--c': b.color } as React.CSSProperties}
      onClick={onClick}
      initial={{ opacity: 0, y: -18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.98, transition: { duration: 0.45, ease: EASE_OUT } }}
      transition={{ type: 'spring', stiffness: 160, damping: 24, opacity: { duration: 0.45, ease: EASE_OUT } }}
    >
      <span className="sg-banner__emblem [flex:none] grid [place-items:center] w-[54px] h-[54px] rounded-[50%] [color:#2b1d08] [background:radial-gradient(circle_at_35%_30%,_#fff3c8,_#f2c45a_55%,_#b9821f)] [box-shadow:0_0_0_3px_#13203a,_0_0_0_5px_var(--tone),_0_0_22px_color-mix(in_srgb,_var(--tone)_55%,_transparent)] max-[640px]:w-[42px] max-[640px]:h-[42px]" aria-hidden>
        <Emblem kind={b.kind} />
      </span>
      <span className="flex flex-col gap-[3px] min-w-[0]">
        <span className="[font:900_20px/1_var(--font-display)] [letter-spacing:0.1em] uppercase [color:var(--tone)] [text-shadow:0_2px_0_rgba(0,_0,_0,_0.5)] max-[640px]:text-[16px]">{b.title}</span>
        <span className="flex items-center gap-[6px] [font:600_14px/1.25_var(--font-body,_inherit)] [color:rgba(255,_248,_236,_0.9)]">
          {b.token && <TokenIcon token={b.token} color={b.color} size={20} className="sg-banner__token" />}
          {b.line}
        </span>
      </span>
      {b.amount !== undefined && b.amount > 0 && (
        <span className="ml-[auto] pl-[10px] [font:900_26px/1_var(--font-display)] [font-variant-numeric:tabular-nums] [color:var(--tone)] whitespace-nowrap [text-shadow:0_2px_0_rgba(0,_0,_0,_0.5)] max-[640px]:text-[20px]">
          <NumberFlow value={shown} locales="de-DE" prefix={b.dir === 'in' ? '+' : b.dir === 'out' ? '−' : ''} suffix={`\u202F${TALER}`} />
        </span>
      )}
      <span className="absolute inset-0 [background:linear-gradient(105deg,_transparent_35%,_rgba(255,_255,_255,_0.16)_50%,_transparent_65%)] [transform:translateX(-100%)] [animation:sg-banner-shine_1.1s_0.15s_cubic-bezier(0.22,_1,_0.36,_1)_forwards] pointer-events-none motion-reduce:[animation:none]" aria-hidden />
    </motion.button>
  );
}

function Emblem({ kind }: { kind: BannerKind }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  switch (kind) {
    case 'tax':
      return (
        <svg viewBox="0 0 32 32" {...p}>
          <path d="M4 12 16 5l12 7z" />
          <path d="M7 13v10M12.5 13v10M19.5 13v10M25 13v10M4 26h24M5 23h22" />
        </svg>
      );
    case 'rent':
      return (
        <svg viewBox="0 0 32 32" {...p}>
          <path d="M5 15 16 6l11 9M8 13v13h16V13" />
          <circle cx="16" cy="18" r="2.6" />
          <path d="M16 20.6V24M16 22.5h2" />
        </svg>
      );
    case 'go':
      return (
        <svg viewBox="0 0 32 32" {...p}>
          <path d="M8 28V5M8 6h15l-3 4.5 3 4.5H8" />
          <circle cx="23" cy="23" r="5" />
          <path d="M23 20.5v5" />
        </svg>
      );
    case 'jail':
    case 'jailFine':
      return (
        <svg viewBox="0 0 32 32" {...p}>
          <path d="M8 28V9h16v19M6 9V5h4v3h4V5h4v3h4V5h4v4" />
          <path d="M12.5 28v-9a3.5 3.5 0 0 1 7 0v9M14.8 16.5v11.5M17.2 16.5v11.5" />
        </svg>
      );
    case 'bought':
      return (
        <svg viewBox="0 0 32 32" {...p}>
          <circle cx="11" cy="16" r="5.5" />
          <path d="M16.5 16H28M24 16v4M27.5 16v3" />
        </svg>
      );
    case 'card':
      return (
        <svg viewBox="0 0 32 32" {...p}>
          <rect x="8" y="4" width="16" height="24" rx="2.5" />
          <path d="M13.5 12.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8v1" />
          <path d="M16 21.5v.2" />
        </svg>
      );
    case 'pay':
      return (
        <svg viewBox="0 0 32 32" {...p}>
          <ellipse cx="13" cy="22" rx="7" ry="3" />
          <path d="M6 22v-4c0-1.7 3.1-3 7-3s7 1.3 7 3v4" />
          <ellipse cx="20" cy="11" rx="7" ry="3" />
          <path d="M13 11v-0M27 11v4c0 1.4-2 2.5-4.8 2.9" />
        </svg>
      );
    case 'snack':
      return (
        <svg viewBox="0 0 32 32" {...p}>
          <path d="M5 22c-1.5-3 0-5 3-6l13-7c3-1.5 6-.5 6.5 2s-1 4-4 5.500L11 23c-3 1.500-5 1.500-6-1z" />
          <path d="m11 17 2 3M16 14.500l2 3M21 12l2 3M9 9c-1-2 1-3 0-5M14 8c-1-2 1-3 0-5" />
        </svg>
      );
    case 'bankrupt':
      return (
        <svg viewBox="0 0 32 32" {...p}>
          <circle cx="16" cy="16" r="10" />
          <path d="m13 8 4 6-3 4 4 6" />
        </svg>
      );
  }
}
