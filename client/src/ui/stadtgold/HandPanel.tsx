// "Deine Hand": my personal inventory, open at any time in the match (also during other players'
// turns). Money by denomination, held special cards, every property with its full deed card and the
// management actions the rules allow right now. Opening it changes nothing in the game; it only
// keeps my own dice locked until I close it, and tells me when my turn or a decision is waiting.

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { EASE_OUT, XIcon } from '../common';
import type { SgCtx } from './ctx';
import { AssetsPanel } from './AssetsPanel';
import { PropertyCard } from './PropertyCard';
import { cashBreakdown, money, TALER } from './sg';

const DENOMS = [
  { v: 200, color: '#7d55b0', kind: 'note' },
  { v: 100, color: '#c9962a', kind: 'note' },
  { v: 10, color: '#3f8a55', kind: 'note' },
  { v: 5, color: '#3a78bd', kind: 'note' },
  { v: 1, color: '#d9a93a', kind: 'coin' },
] as const;

const DECISION_PHASES = new Set(['awaitBuyDecision', 'raiseFunds', 'jailDecision', 'auction']);

/** a die showing five */
function DieFace() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden>
      {[[6, 6], [18, 6], [12, 12], [6, 18], [18, 18]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.4" />
      ))}
    </svg>
  );
}

export function HandPanel({ ctx, initialWho, onClose }: { ctx: SgCtx; initialWho?: string | null; onClose: () => void }) {
  const { game, myId, me } = ctx;
  const [sel, setSel] = useState<number | null>(null);
  const [who, setWho] = useState(initialWho ?? myId);
  const inner: SgCtx = useMemo(() => ({ ...ctx, inspect: setSel }), [ctx]);
  // read while the button is still on screen (it leaves in this same render)
  const [from] = useState(() => {
    const r = document.querySelector('.sg-hand-btn')?.getBoundingClientRect() ?? new DOMRect(16, window.innerHeight - 84, 330, 68);
    return {
      x: r.x + r.width / 2 - window.innerWidth / 2,
      y: r.y + r.height / 2 - window.innerHeight / 2,
      scaleX: r.width / Math.min(1100, window.innerWidth * 0.94),
      scaleY: r.height / Math.min(720, window.innerHeight * 0.88),
      opacity: 0,
      // squeezed into the button's shape, the corners must still come out round (a pill): the radius is
      // set per axis, divided by that axis' scale
      borderRadius: ((rx, ry) => `${rx}px ${rx}px ${rx}px ${rx}px / ${ry}px ${ry}px ${ry}px ${ry}px`)((r.height / 2) * (Math.min(1100, window.innerWidth * 0.94) / r.width), Math.min(720, window.innerHeight * 0.88) / 2),
    };
  });
  const corners = window.innerWidth <= 640 ? '20px 20px 0px 0px / 20px 20px 0px 0px' : '22px 22px 22px 22px / 22px 22px 22px 22px';
  if (!me || !myId) return null;
  const p = game.players.find((x) => x.id === who) ?? me;
  const own = p.id === myId;
  const b = cashBreakdown(p.cash);
  const mine = game.current === myId && game.phase !== 'gameOver';
  const rollDue = mine && game.phase === 'awaitRoll';
  const decision =
    (mine && DECISION_PHASES.has(game.phase) && game.phase !== 'auction') ||
    (game.phase === 'auction' && !!game.auction?.participants.includes(myId) && !game.auction.passed.includes(myId));

  return (
    <motion.div
      className="sg-hand-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2, delay: 0.26, ease: 'linear' } }}
      transition={{ duration: 0.35, ease: EASE_OUT }}
      style={{ backdropFilter: 'none' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.section
        className="sg-hand glass ![backdrop-filter:none] ![-webkit-backdrop-filter:none] ![background:linear-gradient(180deg,_#1d2c4d,_#111a2e)] min-[901px]:![height:min(720px,_88dvh)]"
        role="dialog"
        aria-label="Deine Hand"
        initial={from}
        animate={{ x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, borderRadius: corners }}
        exit={{ ...from, transition: { duration: 0.46, ease: [0.32, 0.72, 0, 1], opacity: { duration: 0.18, delay: 0.28 } } }}
        transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1], opacity: { duration: 0.2 } }}
      >
        <header className="sg-hand__head flex items-center justify-between p-[14px_18px_8px]">
          <h2>{own ? 'Deine Hand' : `Hand · ${p.name}`}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Hand schließen (Esc)">
            <XIcon />
          </button>
        </header>

        <AnimatePresence>
          {(rollDue || decision) && (
            <motion.div
              className="sg-hand__notice relative !flex !flex-row !items-center !justify-between max-[760px]:!flex-col !gap-[14px] !p-[12px_14px] !rounded-[18px] ![border:2px_solid_#e0ae3a] ![background:linear-gradient(180deg,_#22345a,_#13203a)] [box-shadow:inset_0_0_0_3px_#13203a,_inset_0_0_0_4px_rgba(247,_217,_138,_0.3),_0_4px_0_#0b1426]"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
            >
              {/* the same art-deco fan as the turn sign */}
              <i className="pointer-events-none absolute inset-0 opacity-[0.18] [background:repeating-conic-gradient(from_0deg_at_0%_100%,_rgba(247,_217,_138,_0.7)_0_1.5deg,_transparent_1.5deg_9deg)] [mask-image:linear-gradient(90deg,_#000,_transparent_45%)]" aria-hidden />
              <div className="relative flex items-center gap-[14px] min-w-0">
              <motion.i
                className="relative grid [place-items:center] flex-none size-[46px] rounded-[13px] [color:#13203a] [background:linear-gradient(160deg,_#fff8ec,_#f1dfae)] [box-shadow:0_0_0_2px_#e0ae3a,_0_4px_0_#8a5d00]"
                animate={{ rotate: [-6, -6, 10, -12, -6] }}
                transition={{ duration: 2.6, times: [0, 0.7, 0.8, 0.9, 1], repeat: Infinity, ease: 'easeInOut' }}
                aria-hidden
              >
                {rollDue ? <DieFace /> : <b className="not-italic text-[26px] font-[800] leading-[1]">!</b>}
              </motion.i>
              <div className="relative grid gap-[2px]">
                <strong className="[font-family:var(--font-display)] text-[21px] [line-height:1.15] [color:#f7d98a]">{rollDue ? 'Du bist dran!' : 'Eine Entscheidung wartet auf dich'}</strong>
                <span className="text-[13px] [color:rgba(255,_248,_236,_0.72)]">{rollDue ? 'Schau in Ruhe fertig – gewürfelt wird, sobald du die Hand schließt.' : 'Schließe die Hand, um zur Aktion zu gehen.'}</span>
              </div>
              </div>
              <button
                type="button"
                className="group relative overflow-hidden flex items-center justify-center min-h-[40px] mb-[3px] p-[0_26px] [border:0] rounded-full cursor-pointer [font-family:var(--font-display)] text-[15px] font-[700] [color:#2a1c00] [background:linear-gradient(180deg,_#f7d98a,_#e0ae3a_55%,_#c98f1c)] [box-shadow:inset_0_1px_0_rgba(255,_255,_255,_0.6),_0_3px_0_#8a5d00,_0_10px_18px_-10px_rgba(224,_174,_58,_0.8)] [transition:transform_160ms_cubic-bezier(0.23,_1,_0.32,_1),_box-shadow_160ms,_filter_160ms] hover:[transform:translateY(-1px)] hover:[filter:brightness(1.06)] active:[transform:translateY(3px)] active:[box-shadow:inset_0_1px_0_rgba(255,_255,_255,_0.6),_0_2px_0_#8a5d00]"
                onClick={onClose}
              >
                {rollDue ? 'Hand schließen & würfeln' : 'Zur Aktion'}
                <span className="pointer-events-none absolute inset-y-[0] left-[0] w-[18%] animate-shine [background:linear-gradient(90deg,_transparent,_rgba(255,_255,_255,_0.55),_transparent)] motion-reduce:hidden" aria-hidden />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid [grid-template-columns:240px_1fr_330px] gap-[16px] p-[6px_18px_18px] overflow-auto min-h-[0] max-[900px]:[grid-template-columns:1fr]">
          <div className="sg-hand__money">
            <div className="flex flex-col text-[2rem] [font-family:var(--font-display)] font-[700] [font-variant-numeric:tabular-nums] [color:#f3d58a]">
              <span className="muted small">Bargeld</span>
              <NumberFlow value={p.cash} locales="de-DE" suffix={` ${TALER}`} />
            </div>
            <ul className="sg-hand__denoms [list-style:none] m-[12px_0_0] p-[0] grid gap-[8px]">
              {DENOMS.map((d) => (
                <li key={d.v} style={{ '--c': d.color } as React.CSSProperties}>
                  <span className={d.kind === 'coin' ? 'grid [place-items:center] font-[800] [color:#2b2416] [font-family:Georgia,_serif] w-[34px] h-[34px] [justify-self:center] rounded-[50%] [background:radial-gradient(circle_at_35%_30%,_#ffe9a8,_var(--c)_60%,_#8a6a1c)] [box-shadow:0_3px_0_#7a5a14]' : 'grid [place-items:center] font-[800] [color:#2b2416] [font-family:Georgia,_serif] h-[32px] rounded-[4px] [background:linear-gradient(90deg,_var(--c)_0_22%,_color-mix(in_srgb,_var(--c)_25%,_#f3ecd8)_22%)] [box-shadow:0_2px_0_rgba(0,_0,_0,_0.25),_0_4px_0_color-mix(in_srgb,_var(--c)_40%,_#f3ecd8)]'}>{d.v}</span>
                  <span className="font-[700] [font-variant-numeric:tabular-nums]">× {b[d.v]}</span>
                  <span className="muted small">{money(b[d.v] * d.v)}</span>
                </li>
              ))}
            </ul>
            {p.getOutCards.length > 0 && (
              <div className="mt-[16px] grid gap-[6px]">
                <span className="muted small">Sonderkarten</span>
                {p.getOutCards.map((deck, i) => (
                  <span key={i} className="p-[8px_10px] rounded-[8px] text-[0.85rem] font-[700] [background:#fbf5e8] [color:#2b2520] [border-left:6px_solid_#e07a2f] data-[deck=community]:[border-left-color:#2f6f9f]" data-deck={deck}>
                    Raus aus dem Turm ({deck === 'chance' ? 'Zufall' : 'Gemeinschaft'})
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="sg-hand__props">
            {/* the window keeps its size; only what is in it fades over */}
            <motion.div key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: EASE_OUT }}>
              <AssetsPanel ctx={inner} playerId={p.id} onPickPlayer={(id) => { setWho(id); setSel(null); }} />
            </motion.div>
          </div>
          <div className="sg-hand__detail">
            <AnimatePresence mode="wait">
              {sel !== null ? (
                <PropertyCard key={sel} ctx={inner} space={sel} onClose={() => setSel(null)} />
              ) : (
                <p className="muted small p-[12px] [border:1px_dashed_var(--line-strong)] rounded-[12px]">Tippe auf eine Straße, um ihre Besitzurkunde mit allen Mieten, Baukosten und der Hypothek zu sehen.</p>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.section>
    </motion.div>
  );
}
