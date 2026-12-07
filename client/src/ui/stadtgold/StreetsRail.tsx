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
          <header className="sg-rail__head">
            <span className="sg-rail__title">Meine Straßen</span>
            <span className="sg-rail__count">{owned.length}</span>
            <button type="button" className="sg-rail__close" onClick={() => toggle(false)} aria-label="Liste einklappen">
              ×
            </button>
          </header>
          {groups.length === 0 ? (
            <p className="sg-rail__empty">Noch nichts gekauft – halte auf einer freien Straße und schlag zu.</p>
          ) : (
            <ul className="sg-rail__list sg-file">
              {groups.map((g) => (
                <li key={g.key} className="sg-file__group">
                  <span className="sg-file__label">
                    {groupLabel(board, g.key)}
                    <span className={g.spaces.length === g.all ? 'sg-rail__full' : 'sg-rail__part'}>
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
                        <span className="sg-file__band" aria-hidden />
                        <span className="sg-file__name">{spaceName(board, i, lang)}</span>
                        {mine && lvl > 0 && (
                          <span className="sg-rail__build" aria-label={lvl === 5 ? 'Hotel' : lvl + ' Häuser'}>
                            {lvl === 5 ? <i className="sg-rail__hotel" /> : Array.from({ length: lvl }, (_, k) => <i key={k} className="sg-rail__house" />)}
                          </span>
                        )}
                        {mort && <span className="sg-rail__mort">Hyp.</span>}
                        <span className="sg-file__mark" aria-hidden>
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
