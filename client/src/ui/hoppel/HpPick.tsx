// The choice after a card, on a piece of wood at the bottom: which rabbit hops and how far, who gets a
// push, where the plank goes, who comes up on the rope. The same choices light up on the board; pointing
// at one here shows its space there.

import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { hoppel } from '@tabletop/shared';
import { cardUrl } from '../../scene/hoppel/cardArt';
import type { HpSpot } from '../../scene/hoppel/HpScene';
import { EASE_OUT, HAS_KEYS, SPRING } from '../common';
import { AcornIcon } from './HpIcons';
import { cardHelp, cardTitle, once, RabbitFace, SKILLS } from './HpSkills';

/** one thing I can do now */
export interface Option extends HpSpot {
  action: hoppel.Action;
  /** the small word under the number */
  note: string;
}

const KEY = 'grid [place-items:center] size-[18px] rounded-[6px] [background:#4a2611] [color:#fff8e8] [font:800_11px/1_system-ui,_sans-serif]';
const TILE =
  'relative rounded-[18px] [border:2px_solid_var(--hp-bark)] [background:#fff8e8] [color:#4a2611] [box-shadow:0_4px_0_var(--hp-bark-2)] text-left';
const PRESS = 'cursor-pointer [transition:translate_0.18s_cubic-bezier(0.23,_1,_0.32,_1),_background_0.15s] hover:[translate:0_-3px] active:[translate:0_1px]';

function Frame({ card, title, children, help = card ? cardHelp(card) : '' }: { card: hoppel.HpCard | null; title: string; children: ReactNode; help?: string }) {
  return (
    <motion.section
      className="hp-pick absolute z-[41] left-[50%] [bottom:calc(var(--safe-b)_+_12px)] [translate:-50%_0] w-max max-w-[calc(100vw_-_20px)] max-h-[46dvh] overflow-auto p-[10px_14px_15px] rounded-[26px] [border:3px_solid_var(--hp-bark)] [background:var(--hp-grain),_linear-gradient(180deg,_#fce8c3,_#f0c98a)] [color:#4a2611] [box-shadow:inset_0_0_0_2px_rgba(255,_245,_225,_0.6),_0_5px_0_var(--hp-bark-2),_0_22px_36px_-18px_rgba(40,_20,_5,_0.85)]"
      aria-label={title}
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 30, pointerEvents: 'none', transition: { duration: 0.18, ease: EASE_OUT } }}
      transition={{ type: 'spring', duration: 0.5, bounce: 0.25 }}
    >
      <header className="flex items-center justify-center gap-[12px] m-[0_0_10px]">
        {card ? (
          <motion.img src={cardUrl(card)} alt={cardTitle(card)} className="w-[44px] rounded-[6px] [border:2px_solid_#fffaf1] [box-shadow:0_3px_0_var(--hp-bark-2)]" initial={{ rotate: -14, scale: 0.8 }} animate={{ rotate: -5, scale: 1 }} transition={SPRING} />
        ) : (
          <RabbitFace skill={hoppel.TRAPPER} size={52} />
        )}
        <span className="grid max-w-[520px]">
          <b className="[font:900_20px/1.2_system-ui,_sans-serif]">{title}</b>
          {help && <span className="[font:600_13px/1.35_system-ui,_sans-serif] [color:#7a4522]">{help}</span>}
        </span>
      </header>
      {children}
    </motion.section>
  );
}

/** a space to go to: its number, or the acorn at the end */
function Target({ o, n, idle = false, onPick, onAim }: { o: Option; n?: number | string; /** only shows the space: its rabbit is not chosen yet */ idle?: boolean; onPick: (o: Option) => void; onAim: (o: Option | null) => void }) {
  return (
    <button
      type="button"
      className={`${PRESS} relative flex-1 grid [justify-items:center] gap-[1px] min-w-[52px] p-[6px_3px_5px] rounded-[12px] [border:2px_solid_#cf9a5e] [background:#ffeccb] data-[live]:[border-color:#4f8a3e] data-[live]:[background:#dcf0c4] hover:[background:#fff6e2] data-[danger]:[border-color:#c2412f] data-[danger]:[background:#ffdccf]`}
      data-danger={o.danger || undefined}
      data-live={(!idle && n !== undefined) || undefined}
      tabIndex={idle ? -1 : undefined}
      onClick={(e) => {
        // on a rabbit that is not chosen yet the click only chooses it
        if (idle) return;
        e.stopPropagation();
        onPick(o);
      }}
      onPointerEnter={() => onAim(o)}
      onPointerLeave={() => onAim(null)}
    >
      <b className="[font:900_21px/1_system-ui,_sans-serif]">{o.space >= hoppel.TOP ? <AcornIcon size={22} /> : o.space || <Grass />}</b>
      <small className={`whitespace-nowrap [font:800_11px/1.3_system-ui,_sans-serif] ${o.danger ? '[color:#c2412f]' : '[color:#9a4f24]'}`}>{o.note}</small>
      {n !== undefined && HAS_KEYS && <kbd className={`${KEY} absolute -top-[6px] -right-[6px] !size-[16px] !text-[10px]`}>{n}</kbd>}
    </button>
  );
}

/** back on the meadow */
function Grass() {
  return (
    <svg viewBox="0 0 24 21" width="24" height="21" aria-hidden>
      <path d="M2 20C4 14 3 10 1 7c4 2 6 6 6 9 0-6 1-11 5-15-1 5 0 10 1 14 1-4 3-8 8-10-2 4-2 9 1 15Z" fill="#5fa657" stroke="#2f6a26" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

/** the trapper: behind him, under him or in front of him */
export function HpTrap({ options, onPick, onAim, onCancel }: { options: Option[]; onPick: (o: Option) => void; onAim: (o: Option | null) => void; onCancel: () => void }) {
  return (
    <Frame card={null} title="Wohin mit der Falle?" help="Nur du siehst, wo sie liegt. Wer darauf landet, muss 3 Felder zurück. Deine Hasen löst sie nicht aus.">
      <div className="flex items-center justify-center gap-[9px]">
        {options.map((o, i) => (
          <span key={o.space} className="flex w-[104px]">
            <Target o={o} n={i + 1} onPick={onPick} onAim={onAim} />
          </span>
        ))}
        <button type="button" className="hp-pill !h-[44px] ml-[6px]" onClick={onCancel}>
          Doch nicht
        </button>
      </div>
    </Frame>
  );
}

interface PickProps {
  card: hoppel.HpCard;
  players: hoppel.Player[];
  me: hoppel.Player;
  /** all I can do now */
  options: Option[];
  phase: hoppel.Phase;
  /** the second rabbit of a pair is asked for */
  second: boolean;
  /** "player:rabbit": waits for its space */
  picked: string | null;
  onPicked: (key: string | null) => void;
  onPick: (o: Option) => void;
  onAim: (o: Option | null) => void;
}

const where = (pos: number) => (pos === hoppel.FELL ? 'im Loch' : pos === 0 ? 'Start' : `Feld ${pos}`);

export function HpPick(p: PickProps) {
  const { card, me, options, phase, onPick, onAim } = p;
  if (phase === 'plank')
    return (
      <Frame card={card} title="Wohin mit dem Brett?">
        <div className="flex flex-wrap justify-center gap-[9px]">
          {options.map((o, i) => (
            <Target key={o.space} o={o} n={i + 1} onPick={onPick} onAim={onAim} />
          ))}
        </div>
      </Frame>
    );
  if (phase === 'push') return <Push {...p} />;

  // my own rabbits: hop, or come up on the rope
  const rope = phase === 'rope';
  const chosen = !rope && options.some((o) => `${o.player}:${o.rabbit}` === p.picked);
  const title = chosen ? 'Wohin soll er?' : rope ? 'Wen holst du hoch?' : p.second ? 'Und wer noch?' : 'Wer hüpft?';
  return (
    <Frame card={card} title={title} help={chosen ? 'Tipp das Feld an, hier oder auf dem Tisch. Oder nimm einen anderen Hasen.' : undefined}>
      <div className="flex flex-wrap justify-center gap-[10px]">
        {me.rabbits.map((pos, r) => {
          const mine = options.filter((o) => o.rabbit === r);
          if (!mine.length) return null;
          const spent = !!me.used[r];
          const kind = me.team[r]!;
          const key = `${me.id}:${r}`;
          return (
            <motion.div
              key={r}
              role="button"
              tabIndex={0}
              onClick={() => (rope ? onPick(mine[0]!) : p.onPicked(key))}
              onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && (rope ? onPick(mine[0]!) : p.onPicked(key))}
              className={`${TILE} ${PRESS} w-[196px] p-[8px_9px_10px] data-[on]:[border-color:#4f8a3e] data-[on]:[box-shadow:0_0_0_3px_#8fd07a,_0_4px_0_var(--hp-bark-2)]`}
              data-on={p.picked === key || undefined}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.06 + r * 0.05 } }}
              title={SKILLS[kind]!.text}
            >
              <div className="flex items-center gap-[8px] mb-[8px]">
                <span className="relative grid [place-items:center] flex-none size-[44px] rounded-[50%] [box-shadow:inset_0_-3px_0_rgba(0,_0,_0,_0.15)]" style={{ background: `color-mix(in srgb, ${me.color} 55%, #fff4dc)` }}>
                  <RabbitFace skill={kind} size={38} spent={spent} />
                  {HAS_KEYS && <kbd className={`${KEY} absolute -right-[4px] -bottom-[4px]`}>{r + 1}</kbd>}
                </span>
                <span className="grid min-w-0">
                  <b className="truncate [font:900_16px/1.2_system-ui,_sans-serif]">{SKILLS[kind]!.name}</b>
                  <small className="truncate [font:700_12px/1.3_system-ui,_sans-serif] [color:#9a4f24]">
                    {where(pos)}
                    {once(kind) && spent && ' · Trick weg'}
                  </small>
                </span>
              </div>
              <div className="flex gap-[7px]">
                {mine.map((o, i) =>
                  rope ? (
                    <button key={i} type="button" className="hp-pill hp-pill--go justify-center w-full !h-[38px] !text-[14px]">
                      Hochziehen
                    </button>
                  ) : (
                    <Target key={i} o={o} n={p.picked === key ? 'QWE'[i] : undefined} idle={p.picked !== key} onPick={onPick} onAim={onAim} />
                  ),
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </Frame>
  );
}

/** any rabbit on the path: first who, then which way */
function Push({ card, players, me, options, picked, onPicked, onPick, onAim }: PickProps) {
  const ways = options.filter((o) => `${o.player}:${o.rabbit}` === picked);
  return (
    <Frame card={card} title={ways.length ? 'Vor oder zurück?' : 'Wen schubst du?'}>
      <div className="flex flex-wrap justify-center gap-[8px_16px]">
        {players.map((pl) => {
          const list = pl.rabbits.flatMap((pos, r) => (options.some((o) => o.player === pl.id && o.rabbit === r) ? [{ pos, r }] : []));
          if (!list.length) return null;
          return (
            <div key={pl.id} className="grid [justify-items:center] gap-[5px]">
              <span className="max-w-[150px] truncate [font:800_12px/1.2_system-ui,_sans-serif]">{pl.id === me.id ? 'Deine' : pl.name}</span>
              <span className="flex gap-[7px]">
                {list.map(({ pos, r }) => {
                  const key = `${pl.id}:${r}`;
                  return (
                    <button
                      key={r}
                      type="button"
                      className={`${TILE} ${PRESS} grid [justify-items:center] w-[62px] p-[5px_4px_6px] data-[on]:[border-color:#4f8a3e] data-[on]:[box-shadow:0_0_0_3px_#8fd07a,_0_4px_0_var(--hp-bark-2)]`}
                      data-on={picked === key || undefined}
                      onClick={() => onPicked(picked === key ? null : key)}
                      onPointerEnter={() => onAim({ ...options[0]!, player: pl.id, rabbit: r, space: pos, danger: false })}
                      onPointerLeave={() => onAim(null)}
                      title={`${SKILLS[pl.team[r]!]!.name} (${pl.name})`}
                    >
                      <span className="grid [place-items:center] size-[38px] rounded-[50%]" style={{ background: `color-mix(in srgb, ${pl.color} 60%, #fff4dc)` }}>
                        <RabbitFace skill={pl.team[r]!} size={32} spent={!!pl.used[r]} />
                      </span>
                      <small className="mt-[3px] whitespace-nowrap [font:800_11px/1.2_system-ui,_sans-serif] [color:#9a4f24]">Feld {pos}</small>
                    </button>
                  );
                })}
              </span>
            </div>
          );
        })}
      </div>
      {ways.length > 0 && (
        <motion.div className="flex justify-center gap-[10px] mt-[13px]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: EASE_OUT }}>
          {ways.map((o, i) => (
            <span key={i} className="flex w-[150px]">
              <Target o={o} n={'QWE'[i]} onPick={onPick} onAim={onAim} />
            </span>
          ))}
        </motion.div>
      )}
    </Frame>
  );
}
