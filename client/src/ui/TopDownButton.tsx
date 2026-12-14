// "Von oben" button + T key for the games without their own camera menu.

import { useEffect } from 'react';
import { play } from '../audio/sound';
import { crown } from './crown';
import { toggleTopDown, useTopDown } from '../scene/topDown';

/** pressed in the wood (Hoppelstumpf), the button sits inside a tree crown: no box of its own */
const LEAVES =
  'relative isolate aria-[pressed=true]:![color:#fbffe9] aria-[pressed=true]:![border-color:transparent] aria-[pressed=true]:![background:transparent] aria-[pressed=true]:![box-shadow:none] aria-[pressed=true]:![backdrop-filter:none] aria-[pressed=true]:![text-shadow:0_1px_3px_#10260a,0_0_6px_#10260a]';

const LEAF_SHAPES = crown();
function Crown() {
  return (
    <svg aria-hidden viewBox="0 -12 152 68" preserveAspectRatio="none" className="pointer-events-none absolute -z-10 [left:-8%] [top:-48%] ![width:116%] ![height:176%] overflow-visible animate-[td-leaf_0.4s_cubic-bezier(0.34,1.5,0.64,1)_both] [filter:drop-shadow(0_4px_4px_rgba(25,15,5,0.55))]">
      {LEAF_SHAPES.map((l, i) => (
        <ellipse key={i} cx={l.x} cy={l.y} rx={l.rx} ry={l.ry} fill={l.fill} transform={'rotate(' + l.turn + ' ' + l.x + ' ' + l.y + ')'} />
      ))}
    </svg>
  );
}

/** the pressed look in the attic (Mensch): walnut like the board's rim, a peg of every colour on the corners */
const WOOD =
  'relative aria-[pressed=true]:![color:#fff3d6] aria-[pressed=true]:![border-color:#3d240f] aria-[pressed=true]:![background:repeating-linear-gradient(93deg,transparent_0_7px,rgba(255,215,160,0.1)_7px_9px,transparent_9px_15px),linear-gradient(180deg,#8a5a32,#5a3418)] aria-[pressed=true]:![box-shadow:inset_0_2px_6px_rgba(30,14,2,0.7)] aria-[pressed=true]:![text-shadow:0_1px_2px_#2a1505]';

const PEGS = [
  ['#d8372a', '-left-[5px] -top-[5px]'],
  ['#2f6fc4', '-right-[5px] -top-[5px]'],
  ['#3f9b4b', '-right-[5px] -bottom-[5px]'],
  ['#f0bb2c', '-left-[5px] -bottom-[5px]'],
];
/** they hop on one after the other, going round like the game does */
function Pegs() {
  return PEGS.map(([color, corner], i) => (
    <i
      key={color}
      aria-hidden
      className={`pointer-events-none absolute size-[12px] rounded-full [border:2px_solid_#fff3d6] [box-shadow:0_2px_4px_rgba(30,14,2,0.6)] animate-[td-leaf_0.45s_cubic-bezier(0.34,1.8,0.64,1)_both] ${corner}`}
      style={{ background: color, animationDelay: i * 0.08 + 's' }}
    />
  ));
}

export function TopDownButton({ leafy = false }: { leafy?: boolean }) {
  const { on } = useTopDown();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 't' && e.key !== 'T') return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      play('click');
      toggleTopDown();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <button
      type="button"
      className={(leafy ? LEAVES : WOOD) + ' ' + "btn btn--ghost btn--sm glass leave-btn td-btn rounded-[12px] text-muted data-[armed]:text-danger data-[armed]:[border-color:rgba(240,_122,_106,_0.4)] max-[640px]:w-[40px] max-[640px]:p-[0] inline-flex items-center gap-[7px]"}
      data-leafy={leafy || undefined}
      aria-pressed={on}
      onClick={() => (play('click'), toggleTopDown())}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M4 9h16M4 15h16M9 4v16M15 4v16" opacity=".55" />
      </svg>
      <span className="leave-btn__label">Von oben</span>
      <kbd>T</kbd>
      {on && (leafy ? <Crown /> : <Pegs />)}
    </button>
  );
}
