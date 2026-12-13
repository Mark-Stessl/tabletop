// "Meine Straßen": the drawer above my hand: every street, station and works I own as a small deed,
// grouped by colour with the set's progress, houses / hotel and a mortgage mark. A click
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

export function StreetsRail({ ctx, selected = null, onFold }: { ctx: SgCtx; selected?: number | null; onFold?: () => void }) {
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
    // folding the drawer away puts the opened card away with it
    if (!v) onFold?.();
    try {
      localStorage.setItem(KEY, v ? '1' : '0');
    } catch {
      /* private mode */
    }
  };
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
  // the card slides out to the right of the drawer, which stays where it is
  const pick = (i: number) => {
    play('click');
    ctx.inspect(i);
  };

  // my sets' colours show on the little fan of deeds, the newest on top
  const colors = groups.map((g) => spaceColor(board, g.spaces[0]!)).slice(-3);
  const rise = { type: 'spring', stiffness: 420, damping: 34 } as const;
  return (
    <AnimatePresence initial={false} mode="wait">
      {open ? (
        <motion.aside
          key="open"
          className="sg-rail min-[641px]:![bottom:calc(var(--safe-b)_+_100px)]"
          aria-label="Meine Straßen"
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.97, transition: { duration: 0.16, ease: EASE_OUT } }}
          transition={rise}
        >
          {/* the whole head folds the drawer away */}
          <button type="button" className="sg-rail__close flex w-full items-center gap-[12px] p-[9px_12px] [border:0] [border-bottom:1px_solid_rgba(247,_217,_138,_0.25)] [background:transparent] [color:inherit] [font:inherit] text-left cursor-pointer hover:[background:rgba(247,_217,_138,_0.08)]" onClick={() => toggle(false)} aria-label="Liste einklappen">
            <DeedFan colors={colors} count={owned.length} />
            <StreetSign />
            <Caret className="ml-[auto] [color:#f7d98a]" />
          </button>
          {groups.length === 0 ? (
            <p className="m-[0] p-[14px] text-[13px] [color:rgba(255,_248,_236,_0.75)]">Noch nichts gekauft – halte auf einer freien Straße und schlag zu.</p>
          ) : (
            <ul className="[list-style:none] m-[0] p-[8px] grid gap-[8px] [overflow-y:auto] [overflow-x:hidden]">
              {groups.map((g, gi) => {
                const full = g.spaces.length === g.all;
                const sw = spaceColor(board, g.every[0]!);
                return (
                  <motion.li
                    key={g.key}
                    className="rounded-[12px] p-[7px] [border:1px_solid_rgba(255,_248,_236,_0.12)] [background:rgba(255,_255,_255,_0.04)] data-[full]:[border-color:#e0ae3a] data-[full]:[background:rgba(224,_174,_58,_0.12)]"
                    data-full={full || undefined}
                    style={{ '--sw': sw } as React.CSSProperties}
                    initial={{ opacity: 0, x: -14 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ ...rise, delay: 0.05 + gi * 0.04 }}
                  >
                    <div className="flex items-center gap-[7px] m-[0_2px_6px]">
                      <span className="size-[11px] [flex:none] rounded-[3px] [background:var(--sw)]" aria-hidden />
                      <span className="[font:800_11px/1.2_var(--font-display)] [letter-spacing:0.08em] uppercase [color:#fff8ec] truncate">{groupLabel(board, g.key)}</span>
                      {/* one bar per card of the set, filled for mine */}
                      <span className="ml-[auto] flex gap-[3px]" role="img" aria-label={`${g.spaces.length} von ${g.all}`}>
                        {g.every.map((i) => (
                          <i key={i} className="block w-[10px] h-[5px] rounded-[2px] [background:rgba(255,_248,_236,_0.18)] data-[on]:[background:var(--sw)]" data-on={g.spaces.includes(i) || undefined} />
                        ))}
                      </span>
                    </div>
                    <div className="grid gap-[4px]">
                      {g.spaces.map((i) => {
                        const lvl = game.buildings[i] ?? 0;
                        const mort = !!game.mortgaged[i];
                        return (
                          <motion.button
                            key={i}
                            type="button"
                            className="relative flex w-full min-h-[34px] items-center gap-[8px] p-[5px_9px_5px_14px] overflow-hidden rounded-[9px] [border:0] text-left cursor-pointer [background:#fbf4e4] [color:#22170b] [box-shadow:0_2px_0_rgba(0,_0,_0,_0.35)] data-[mortgaged]:[background:#cfc7b6] data-[open]:[box-shadow:0_0_0_2px_#f7d98a,_0_0_14px_-2px_rgba(247,_217,_138,_0.9)] before:content-[''] before:absolute before:left-[0] before:top-[0] before:bottom-[0] before:w-[7px] before:[background:var(--sw)]"
                            data-mortgaged={mort || undefined}
                            data-open={selected === i || undefined}
                            onClick={() => pick(i)}
                            whileHover={{ x: 3 }}
                            whileTap={{ scale: 0.97 }}
                            transition={{ type: 'spring', stiffness: 520, damping: 32 }}
                          >
                            <span className="[flex:1] min-w-[0] truncate [font:700_14px/1.2_Georgia,_'Times_New_Roman',_serif]">{spaceName(board, i, lang)}</span>
                            {lvl > 0 && (
                              <span className="inline-flex gap-[2px]" aria-label={lvl === 5 ? 'Hotel' : lvl + ' Häuser'}>
                                {lvl === 5 ? <i className="inline-block w-[16px] h-[10px] [background:#d2463a] [clip-path:polygon(50%_0,_100%_45%,_100%_100%,_0_100%,_0_45%)]" /> : Array.from({ length: lvl }, (_, k) => <i key={k} className="inline-block w-[9px] h-[9px] [background:#2f9e4c] [clip-path:polygon(50%_0,_100%_45%,_100%_100%,_0_100%,_0_45%)]" />)}
                              </span>
                            )}
                            {mort && <span className="p-[1px_5px] rounded-[5px] [background:#c8463b] [color:#fff] [font:800_10px/1.3_var(--font-display)]">Hyp.</span>}
                            <Caret className="[flex:none] -rotate-90 opacity-[0.45]" />
                          </motion.button>
                        );
                      })}
                    </div>
                    {full && <p className="m-[6px_2px_0] text-[11px] font-[800] [color:#f7d98a]">Gruppe komplett – du darfst bauen</p>}
                  </motion.li>
                );
              })}
            </ul>
          )}
        </motion.aside>
      ) : (
        <motion.button
          key="closed"
          type="button"
          className="sg-rail-tab min-[641px]:w-[280px] min-[641px]:![min-height:58px] min-[641px]:![bottom:calc(var(--safe-b)_+_100px)] gap-[12px] p-[7px_16px_7px_14px] rounded-[14px] normal-case [letter-spacing:0]"
          onClick={() => toggle(true)}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
        >
          <DeedFan colors={colors} count={owned.length} />
          <StreetSign />
          <Caret className="rotate-180" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/** the title as one of the city's enamel street signs: navy, a white inner rim, two screws */
function StreetSign() {
  const screw = 'absolute top-[50%] size-[4px] mt-[-2px] rounded-full [background:#c9d3e6]';
  return (
    <span className="relative flex-1 rounded-[6px] [background:linear-gradient(180deg,_#2a4a86,_#1c3562)] [box-shadow:inset_0_0_0_2px_#1c3562,_inset_0_0_0_3px_#f4f1e6,_0_2px_0_rgba(0,_0,_0,_0.4)] p-[9px_14px] text-center whitespace-nowrap [font:700_16px/1.2_Georgia,_'Times_New_Roman',_serif] [color:#fffdf5]">
      <i className={`${screw} left-[7px]`} aria-hidden />
      Meine Straßen
      <i className={`${screw} right-[7px]`} aria-hidden />
    </span>
  );
}

/** how many I own: a hand of little title deeds in my sets' colours, the number on the front one */
function DeedFan({ colors, count }: { colors: string[]; count: number }) {
  const card = 'absolute left-[8px] top-[2px] w-[28px] h-[36px] rounded-[4px] [background:#fbf4e4] [box-shadow:0_0_0_1px_rgba(0,_0,_0,_0.35),_0_2px_4px_rgba(0,_0,_0,_0.4)] [transform-origin:50%_100%]';
  const band = 'absolute left-[3px] right-[3px] top-[3px] h-[7px] rounded-[2px]';
  const front = colors[colors.length - 1] ?? '#c9bfa8';
  return (
    <span className="relative block w-[44px] h-[40px] flex-none">
      {colors.slice(0, -1).map((c, i, back) => (
        <span key={i} className={card} style={{ rotate: `${(back.length - i) * -13}deg`, translate: `${(back.length - i) * -4}px 0` }} aria-hidden>
          <i className={band} style={{ background: c }} />
        </span>
      ))}
      <span className={`${card} rotate-[6deg]`}>
        <i className={band} style={{ background: front }} />
        <b className="absolute inset-x-[0] bottom-[4px] text-center [font:800_18px/1_Georgia,_'Times_New_Roman',_serif] [font-variant-numeric:lining-nums_tabular-nums] [color:#2a1c00]">{count}</b>
      </span>
    </span>
  );
}

function Caret({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
