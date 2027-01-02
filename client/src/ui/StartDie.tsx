// The die for who begins: a real cube that falls, tumbles and lies still with its number to the front.
import { useEffect, useRef, type CSSProperties } from 'react';
import { useWornDice } from './profile/dice';
import { dieBurst } from './profile/dieBurst';
import './startDie.css';

const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
/** how the cube has to lie so that this number faces you */
const LIE = [[0, 0], [0, -90], [-90, 0], [90, 0], [0, 90], [0, 180]] as const;

/** `round`: a new number throws it again; `late`: ms to wait; `drop`: from how far above */
export function StartDie({ player, value, round, late, ms, size, drop = 150, className = '' }: { player: string; value: number; round: number; late: number; ms: number; size: number; drop?: number; className?: string }) {
  const skin = useWornDice(player);
  const die = useRef<HTMLSpanElement>(null);
  const cube = useRef<HTMLSpanElement>(null);
  const [x, y] = LIE[value - 1]!;
  const rest = `translateY(0px) rotateX(${x}deg) rotateY(${y}deg) rotateZ(0deg)`;
  useEffect(() => {
    if (skin) void import('./profile/solidDie').then((m) => m.solidDie(cube.current, skin, value));
  }, [skin, value]);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = cube.current!.animate([{ transform: `translateY(${-drop}px) rotateX(${x - 720}deg) rotateY(${y - 540}deg) rotateZ(160deg)` }, { transform: rest }], {
      duration: ms,
      delay: late,
      easing: 'cubic-bezier(.2,.75,.25,1)',
      fill: 'backwards',
    });
    // it fades in as a whole: a see-through cube would be drawn flat
    const b = die.current!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms * 0.12, delay: late, fill: 'backwards' });
    const t = setTimeout(() => dieBurst(die.current, skin), late + ms * 0.62);
    return () => (a.cancel(), b.cancel(), clearTimeout(t));
    // one throw per round
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);
  return (
    <span ref={die} className={`sdie ${className}`} style={{ '--s': `${size}px` } as CSSProperties} aria-label={`${value}`}>
      <span>
        <span ref={cube} style={{ transform: rest }}>
          {PIPS.map((on, k) => (
            <span key={k} className="dskin" data-v={k + 1} data-skin={skin || undefined}>
              {on.map((c) => (
                <i key={c} style={{ gridArea: `${Math.floor(c / 3) + 1}/${(c % 3) + 1}` }} />
              ))}
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}
