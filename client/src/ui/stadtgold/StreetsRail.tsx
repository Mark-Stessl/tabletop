// "Meine Straßen": a slim list on the left that is always there during the match: every street,
// station and works I own, grouped by colour, with its houses / hotel and a mortgage mark. A click
// opens the space's card; H (or the button below) opens the whole hand. It can be folded away to a
// small tab, and stays folded / open across reloads.

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { stadtgold } from '@tabletop/shared';
import { play } from '../../audio/sound';
import { EASE_OUT } from '../common';
import type { SgCtx } from './ctx';
import { groupKey, groupLabel, groupOrder, spaceColor, spaceName } from './sg';

const KEY = 'sg-streets-rail';

export function StreetsRail({ ctx }: { ctx: SgCtx }) {
  const [open, setOpen] = useState(() => {
    try {
      // on a phone the list is a sheet over the turn panel: it starts closed
      if (window.matchMedia?.('(max-width: 640px)').matches) return false;
      return localStorage.getItem(KEY) !== '0';
    } catch {
      return true;
    }
  });
  const toggle = (v: boolean) => {
    play('click');
    setOpen(v);
    try {
      localStorage.setItem(KEY, v ? '1' : '0');
    } catch {
      /* private mode */
    }
  };
  const [pulled, setPulled] = useState<number | null>(null);
  const { game, board, myId, lang } = ctx;
  if (!myId) return null;
  const owned = stadtgold.ownedSpaces(game, myId);
  const groups = groupOrder(board)
    .map((k) => {
      const all = board.spaces.filter((s) => stadtgold.isOwnable(s) && groupKey(board, s.index) === k).length;
      const every = board.spaces.filter((s) => stadtgold.isOwnable(s) && groupKey(board, s.index) === k).map((s) => s.index);
      return { key: k, all, every, spaces: owned.filter((i) => groupKey(board, i) === k) };
    })
    .filter((g) => g.spaces.length);
  // pressing a card pulls it out of the file, then its full card opens
  const pick = (i: number) => {
    play('click');
    setPulled(i);
    setTimeout(() => {
      ctx.inspect(i);
      setPulled(null);
    }, 260);
  };

  return (
    <AnimatePresence initial={false} mode="wait">
      {open ? (
        <motion.aside
          key="open"
          className="sg-rail"
          aria-label="Meine Straßen"
          initial={{ opacity: 0, x: -16, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -16, scale: 0.98 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
        >
          <header className="sg-rail__head flex items-center gap-[8px] p-[9px_10px_7px_14px] [border-bottom:1px_solid_rgba(247,_217,_138,_0.2)]">
            <span className="[font:800_13px/1_var(--font-display)] [letter-spacing:0.08em] uppercase [color:#f7d98a]">Meine Straßen</span>
            <span className="min-w-[20px] p-[2px_6px] rounded-[999px] [background:rgba(224,_174,_58,_0.2)] [color:#f7d98a] [font:800_12px/1.2_var(--font-display)] text-center">{owned.length}</span>
            <button type="button" className="sg-rail__close ml-[auto] w-[26px] h-[26px] rounded-[8px] [border:0] [background:transparent] [color:rgba(255,_248,_236,_0.7)] text-[20px] [line-height:1] cursor-pointer [transition:background_140ms,_color_140ms,_transform_120ms] hover:[background:rgba(255,_255,_255,_0.08)] hover:[color:#fff] active:[transform:scale(0.92)] motion-reduce:[transition:none]" onClick={() => toggle(false)} aria-label="Liste einklappen">
              ×
            </button>
          </header>
          {groups.length === 0 ? (
            <p className="m-[0] p-[12px_14px_14px] text-[13px] [color:rgba(255,_248,_236,_0.7)]">Noch nichts gekauft – halte auf einer freien Straße und schlag zu.</p>
          ) : (
            <ul className="sg-file [list-style:none] m-[0] p-[6px_6px_8px] [overflow-y:auto] [scrollbar-width:thin]">
              {groups.map((g) => (
                <li key={g.key} className="sg-file__group">
                  <span className="sg-file__label flex justify-between p-[0_4px_4px] [font:800_10.5px/1.2_var(--font-display)] [letter-spacing:0.1em] uppercase [color:rgba(247,_217,_138,_0.75)]">
                    {groupLabel(board, g.key)}
                    <span className={g.spaces.length === g.all ? '[color:#8fe3a5]' : '[color:rgba(255,_248,_236,_0.5)]'}>
                      {g.spaces.length}/{g.all}
                    </span>
                  </span>
                  {g.every.map((i) => {
                    const mine = g.spaces.includes(i);
                    const lvl = game.buildings[i] ?? 0;
                    const mort = mine && !!game.mortgaged[i];
                    return (
                      <motion.button
                        key={i}
                        type="button"
                        className="sg-file__card"
                        data-mine={mine || undefined}
                        data-mortgaged={mort || undefined}
                        style={{ '--sw': spaceColor(board, i) } as React.CSSProperties}
                        onClick={() => pick(i)}
                        whileHover={pulled === null ? { y: -5, rotate: -0.6 } : undefined}
                        animate={pulled === i ? { x: 46, y: -10, rotate: -4, scale: 1.04 } : { x: 0, y: 0, rotate: 0, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 520, damping: 32 }}
                        aria-label={spaceName(board, i, lang) + (mine ? ' – gehört dir' : '')}
                      >
                        <span className="absolute left-[8px] right-[8px] top-[5px] h-[6px] rounded-[3px] [background:var(--sw)] [box-shadow:inset_0_-1px_0_rgba(0,_0,_0,_0.2)]" aria-hidden />
                        <span className="sg-file__name [flex:1] min-w-[0] overflow-hidden [text-overflow:ellipsis] whitespace-nowrap [font:700_15px/1.2_Georgia,_'Times_New_Roman',_serif]">{spaceName(board, i, lang)}</span>
                        {mine && lvl > 0 && (
                          <span className="inline-flex gap-[2px]" aria-label={lvl === 5 ? 'Hotel' : lvl + ' Häuser'}>
                            {lvl === 5 ? <i className="inline-block w-[16px] h-[9px] [background:#d2463a] [clip-path:polygon(50%_0,_100%_45%,_100%_100%,_0_100%,_0_45%)]" /> : Array.from({ length: lvl }, (_, k) => <i key={k} className="inline-block w-[9px] h-[9px] [background:#3fae5a] [clip-path:polygon(50%_0,_100%_45%,_100%_100%,_0_100%,_0_45%)]" />)}
                          </span>
                        )}
                        {mort && <span className="p-[1px_5px] rounded-[5px] [background:#c8463b] [color:#fff] [font:800_10px/1.3_var(--font-display)]">Hyp.</span>}
                        <span className="sg-file__mark [flex:none] grid [place-items:center] w-[20px] h-[20px] rounded-[50%] [border:2px_solid_#2b1d10]" aria-hidden>
                          {mine && (
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M5 12.5l4.5 4.5L19 7.5" />
                            </svg>
                          )}
                        </span>
                      </motion.button>
                    );
                  })}
                </li>
              ))}
            </ul>
          )}
        </motion.aside>
      ) : (
        <motion.button
          key="closed"
          type="button"
          className="sg-rail-tab"
          onClick={() => toggle(true)}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
        >
          Straßen <strong>{owned.length}</strong>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
