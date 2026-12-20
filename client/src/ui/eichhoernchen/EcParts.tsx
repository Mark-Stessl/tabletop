// Small wooden parts of Eichhörnchenalarm: the button, the letter tiles (room code, rolled colour) and the colour die.

import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { GO, PILL } from './ecStyle';

const GRAIN = '[background:repeating-linear-gradient(95deg,transparent_0_9px,rgba(58,29,10,0.09)_9px_10px,transparent_10px_23px,rgba(255,255,255,0.07)_23px_24px)]';

/** the wooden button: grain, a sheen sweep while it can be pressed, sinks when pressed */
export function WoodButton({ children, className = '', shine = true, ...rest }: Omit<ComponentProps<typeof motion.button>, 'children'> & { shine?: boolean; children: ReactNode }) {
  const can = !rest.disabled;
  return (
    <motion.button className={`${PILL} ${GO} relative overflow-hidden ${className}`} whileTap={can ? { scale: 0.96, y: 3 } : undefined} transition={{ type: 'spring', stiffness: 600, damping: 22 }} {...rest}>
      <span aria-hidden className={`pointer-events-none absolute inset-0 rounded-[inherit] ${GRAIN}`} />
      <span className="relative inline-flex items-center gap-[8px]">{children}</span>
      {can && shine && <span aria-hidden className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-[34%] [background:linear-gradient(90deg,transparent,rgba(255,255,255,0.4),transparent)]" />}
    </motion.button>
  );
}

/** a wooden letter tile with its peg on top; `tint` recolours the wood (default: oak brown) */
export function WoodTile({ char, tint, size = 'md', style, className = '' }: { char: string; tint?: { face: string; light: string; dark: string }; size?: 'lg' | 'md' | 'sm'; style?: CSSProperties; className?: string }) {
  const t = tint ?? { face: '#d9a566', light: '#f2cf98', dark: '#8a5428' };
  // plain wood is light with dark letters pressed in; the coloured tiles keep cream letters with an outline
  const ink = tint ? '[color:#fff0cf] [text-shadow:0_0_2px_#2e1a0c,0_0_2px_#2e1a0c,0_2px_0_rgba(0,0,0,0.45)]' : '[color:#3a1d0a] [text-shadow:0_1px_0_rgba(255,244,214,0.75)]';
  const dims = char.length > 1 ? 'h-[46px] min-w-[40px] p-[0_18px] text-[19px] [letter-spacing:0.08em] max-[420px]:h-[40px] max-[420px]:p-[0_12px] max-[420px]:text-[16px]' : size === 'lg' ? 'w-[64px] h-[78px] text-[38px] max-[520px]:w-[52px] max-[520px]:h-[64px] max-[520px]:text-[30px]' : size === 'md' ? 'w-[46px] h-[54px] text-[24px] max-[520px]:w-[40px] max-[520px]:h-[48px] max-[520px]:text-[21px]' : 'w-[44px] h-[54px] text-[24px] max-[420px]:w-[38px] max-[420px]:h-[46px] max-[420px]:text-[20px]';
  return (
    <span
      className={`relative grid place-items-center rounded-[14px_14px_20px_20px] [font:900_1em/1_Georgia,serif] ${ink} [border:2px_solid_#4a2a12] [background:linear-gradient(var(--t1),var(--t2)_55%,color-mix(in_srgb,var(--t2)_65%,black))] [box-shadow:inset_0_2px_0_rgba(255,255,255,0.4),inset_0_-3px_0_var(--t3),0_5px_0_#4a2a12] after:content-[''] after:absolute after:inset-0 after:rounded-[inherit] after:pointer-events-none after:[background:repeating-linear-gradient(95deg,transparent_0_9px,rgba(58,29,10,0.1)_9px_10px,transparent_10px_23px,rgba(255,255,255,0.08)_23px_24px)] before:content-[''] before:absolute before:top-[-6px] before:left-1/2 before:w-[6px] before:h-[8px] before:-ml-[3px] before:rounded-[3px_3px_0_0] before:[background:var(--t3)] [transition:background_350ms,box-shadow_350ms] ${dims} ${className}`}
      style={{ ['--t1' as string]: t.light, ['--t2' as string]: t.face, ['--t3' as string]: t.dark, ...style }}
    >
      {char}
    </span>
  );
}

// Faces of the colour die: front/back red, left/right blue, top/bottom orange. The turn that brings each to the front:
const FRONT: [number, number][] = [[0, 0], [0, -90], [-90, 0]];

/** the 3D colour die: click it to roll when it is your turn; it spins until the colour arrives, then lands on it */
export function RollDie({ color, canRoll, busy, onRoll }: { color: number; canRoll: boolean; busy: boolean; onRoll: () => void }) {
  const [rot, setRot] = useState<{ x: number; y: number }>(() => ({ x: FRONT[color]?.[0] ?? 0, y: FRONT[color]?.[1] ?? 0 }));
  const [slow, setSlow] = useState(true);
  const last = useRef(color);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      setSlow(false);
      return;
    }
    if (color < 0 || color === last.current) {
      last.current = color;
      return;
    }
    last.current = color;
    const [fx, fy] = FRONT[color]!;
    setSlow(true);
    setRot((r) => ({ x: Math.ceil((r.x + 720) / 360) * 360 + fx, y: Math.ceil((r.y + 720) / 360) * 360 + fy }));
  }, [color]);
  const click = () => {
    if (!canRoll || busy) return;
    // a quick spin right away; the table lands it on the colour once the host has rolled
    setSlow(true);
    setRot((r) => ({ x: r.x + 360, y: r.y + 720 }));
    onRoll();
  };
  return (
    <button className="ec-die-scene group relative flex-none cursor-default p-0 border-0 bg-transparent data-[can]:cursor-pointer" data-can={(canRoll && !busy) || undefined} onClick={click} aria-label={canRoll ? 'Würfeln' : 'Farbwürfel'} disabled={!canRoll || busy}>
      <span className="ec-die-glow" aria-hidden />
      <span className="ec-die-tilt">
        <span className="ec-die" style={{ transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg)`, transitionDuration: slow ? '1.3s' : '0s' }}>
          {['r1', 'b1', 'o1', 'r2', 'b2', 'o2'].map((f) => (
            <i key={f} className={`ec-face ec-face--${f}`} />
          ))}
        </span>
      </span>
    </button>
  );
}

/** a branch to pull: a rod in the rolled colour with round ends, like the sticks in the tree */
export function RodButton({ tint, children, onClick, onHover }: { tint: { face: string; light: string; dark: string }; children: ReactNode; onClick: () => void; onHover?: (on: boolean) => void }) {
  return (
    <motion.button
      className="relative h-[38px] flex-1 cursor-pointer rounded-full border-0 p-0 [font:900_14px/1_Georgia,serif] [color:#fff] [text-shadow:0_2px_0_rgba(0,0,0,0.4)] before:content-[''] before:absolute before:left-[-6px] before:top-1/2 before:size-[20px] before:-mt-[10px] before:rounded-full before:[background:#7d4a22] before:[box-shadow:inset_0_-3px_0_rgba(0,0,0,0.3),0_0_0_2px_#3a2210] after:content-[''] after:absolute after:right-[-6px] after:top-1/2 after:size-[20px] after:-mt-[10px] after:rounded-full after:[background:#7d4a22] after:[box-shadow:inset_0_-3px_0_rgba(0,0,0,0.3),0_0_0_2px_#3a2210]"
      style={{ background: `linear-gradient(${tint.light},${tint.face} 55%,${tint.dark})`, boxShadow: `inset 0 2px 0 rgba(255,255,255,0.33), 0 4px 0 ${tint.dark}` }}
      whileHover={{ y: -3 }}
      whileTap={{ y: 3, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 600, damping: 22 }}
      onClick={onClick}
      onPointerEnter={() => onHover?.(true)}
      onPointerLeave={() => onHover?.(false)}
      onFocus={() => onHover?.(true)}
      onBlur={() => onHover?.(false)}
    >
      {children}
    </motion.button>
  );
}
