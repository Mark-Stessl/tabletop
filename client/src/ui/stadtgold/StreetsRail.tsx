// "Meine Straßen": the drawer above my hand: every street, station and works I own as a small deed,
// grouped by colour with the set's progress, houses / hotel and a mortgage mark. A click
// opens the space's card; H (or the button below) opens the whole hand. It can be folded away to a
// small pill, and stays folded / open across reloads.

import { useEffect, useRef, useState } from 'react';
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
  // tell the property card where the drawer ends, so it can stand right on it
  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = rail.current;
    const game = el?.closest<HTMLElement>('.sg-game');
    if (!el || !game) return;
    const measure = () => {
      // layout values, not the painted box: a running animation must not shift the card
      const bottom = parseFloat(getComputedStyle(el).bottom) || 0;
      game.style.setProperty('--sg-rail-top', `${Math.round(bottom + el.offsetHeight)}px`);
      game.style.setProperty('--sg-rail-w', `${el.offsetWidth}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  });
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
    <motion.aside
      ref={rail}
      className="sg-rail min-[641px]:![bottom:calc(var(--safe-b)_+_100px)]"
      data-open={open || undefined}
      aria-label="Meine Straßen"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
    >
      {/* the whole head folds the drawer away and pulls it out again */}
      <button type="button" className="sg-rail__close flex w-full flex-none items-center gap-[12px] p-[5px_18px_5px_20px] min-h-[52px] [border:0] [background:transparent] [color:inherit] [font:inherit] text-left cursor-pointer hover:[background:rgba(247,_217,_138,_0.08)]" onClick={() => toggle(!open)} aria-expanded={open} aria-label={open ? 'Liste einklappen' : 'Meine Straßen öffnen'}>
        <Title count={owned.length} colors={colors} />
        <Caret className={`[color:#f7d98a] [transition:rotate_320ms_var(--ease-out)] ${open ? '' : 'rotate-180'}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="list"
            className="overflow-hidden [border-top:1px_solid_rgba(247,_217,_138,_0.25)]"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: EASE_OUT }}
          >
          {groups.length === 0 ? (
            <p className="m-[0] p-[14px] text-[13px] [color:rgba(255,_248,_236,_0.75)]">Noch nichts gekauft – halte auf einer freien Straße und schlag zu.</p>
          ) : (
            <ul className="sg-rail__list [list-style:none] m-[0] p-[8px] grid gap-[8px] [overflow-y:auto] [overflow-x:hidden]">
              {groups.map((g, gi) => {
                const full = g.spaces.length === g.all;
                const sw = spaceColor(board, g.every[0]!);
                return (
                  <motion.li
                    key={g.key}
                    className="rounded-[12px] p-[7px] [border:1px_solid_rgba(255,_248,_236,_0.12)] [background:rgba(255,_255,_255,_0.04)]"

                    style={{ '--sw': sw } as React.CSSProperties}
                    initial={{ opacity: 0, x: -14 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ ...rise, delay: 0.05 + gi * 0.04 }}
                  >
                    <div className="flex items-center gap-[7px] m-[0_2px_6px]">
                      <span className="size-[11px] [flex:none] rounded-[3px] [background:var(--sw)]" aria-hidden />
                      <span className="[font:800_11px/1.2_var(--font-display)] [letter-spacing:0.08em] uppercase [color:#fff8ec] truncate">{groupLabel(board, g.key)}</span>
                      {/* a complete set says so; otherwise one bar per card, filled for mine */}
                      {full ? (
                        <span className="ml-[auto] inline-flex flex-none items-center gap-[4px] rounded-full p-[3px_9px_3px_7px] [background:linear-gradient(180deg,_#f7d98a,_#e0ae3a)] [color:#2a1c00] [font:800_10.5px/1.2_var(--font-sans)] [letter-spacing:0.04em] uppercase" title="Du darfst bauen">
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="m5 12 5 5 9-10" />
                          </svg>
                          Komplett
                        </span>
                      ) : (
                        <span className="ml-[auto] flex gap-[3px]" role="img" aria-label={`${g.spaces.length} von ${g.all}`}>
                          {g.every.map((i) => (
                            <i key={i} className="block w-[10px] h-[5px] rounded-[2px] [background:rgba(255,_248,_236,_0.18)] data-[on]:[background:var(--sw)]" data-on={g.spaces.includes(i) || undefined} />
                          ))}
                        </span>
                      )}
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
                  </motion.li>
                );
              })}
            </ul>
          )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.aside>
  );
}

/** how many I own on a fan of little deeds, then the name in the hand button's lettering */
function Title({ count, colors }: { count: number; colors: string[] }) {
  return (
    <>
      <DeedFan colors={colors} count={count} />
      <span className="flex-1 text-left [font:700_15px/1_var(--font-sans)] [letter-spacing:0.04em] uppercase whitespace-nowrap [color:#fff8ec]">Meine Straßen</span>
    </>
  );
}

/** title deeds in my sets' colours, the number on the front one (wide enough for two digits) */
function DeedFan({ colors, count }: { colors: string[]; count: number }) {
  const card = 'absolute left-[10px] top-[4px] w-[27px] h-[32px] rounded-[4px] [background:#fbf4e4] [box-shadow:0_0_0_1px_rgba(0,_0,_0,_0.35),_0_2px_4px_rgba(0,_0,_0,_0.4)] [transform-origin:50%_100%]';
  const band = 'absolute left-[3px] right-[3px] top-[3px] h-[7px] rounded-[2px]';
  const front = colors[colors.length - 1] ?? '#c9bfa8';
  return (
    <span className="relative block w-[42px] h-[40px] flex-none">
      {colors.slice(0, -1).map((c, i, back) => (
        <span key={i} className={card} style={{ rotate: `${(back.length - i) * -9}deg`, translate: `${(back.length - i) * -3}px 0` }} aria-hidden>
          <i className={band} style={{ background: c }} />
        </span>
      ))}
      <span className={`${card} rotate-[6deg]`}>
        <i className={band} style={{ background: front }} />
        <b className="absolute inset-x-[0] bottom-[4px] text-center [font:800_17px/1_var(--font-sans)] [letter-spacing:-0.02em] [font-variant-numeric:tabular-nums] [color:#2a1c00]">{count}</b>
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
