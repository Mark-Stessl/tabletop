// Orakel's rules: five short pages with a picture for everything. Tabs, arrow keys, A / D, or drag a page aside.

import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { orakel } from '@tabletop/shared';
import { RULES_CARD, RULES_VEIL, XIcon } from '../common';
import { BRASS_FRAME, CornerStars } from './brass';
import { OrCard, OrCardBack } from './OrCard';
import { SUIT_COLOR, SUIT_LABEL, SuitIcon } from './OrIcons';
import { SKY, SkyArt } from './OrSky';

/** a card of the game: `up` it takes the trick */
function Pic({ id, w = 74, up, trump, tilt = 0, note }: { id: number | null; w?: number; up?: boolean; trump?: boolean; tilt?: number; note?: string }) {
  return (
    <span className="grid justify-items-center gap-[8px]">
      <span className="block rounded-[10px]" style={{ width: w, height: w * 1.4, rotate: `${tilt}deg`, translate: up ? '0 -8px' : undefined, boxShadow: up ? '0 0 0 2px #f6dc98, 0 0 28px 0 rgba(246,220,152,.75)' : '0 10px 18px -10px #000' }}>
        {id === null ? <OrCardBack /> : <OrCard card={orakel.cardById(id)} small trump={trump} />}
      </span>
      {note && <small className="[font:700_13px/1.2_var(--font-sans)] [color:rgba(226,230,255,.78)] text-center">{note}</small>}
    </span>
  );
}
const GEM = { an: ['#93a4ff', '#2b3aa8'], voll: ['#ffe9a0', '#ef8a14'], zuviel: ['#ff9b8c', '#b3142c'] } as const;
/** a stone as it lies on the table */
function Gem({ kind }: { kind: keyof typeof GEM }) {
  const [hi, lo] = GEM[kind];
  return (
    <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden>
      <circle cx="20" cy="20" r="18.5" fill="#c9974a" />
      <circle cx="20" cy="20" r="18.5" fill="none" stroke="#f6dc98" strokeWidth="1.6" strokeDasharray="1.6 3.2" />
      <path d="M20 5 30.6 9.4 35 20 30.6 30.6 20 35 9.4 30.6 5 20 9.4 9.4Z" fill={lo} />
      <path d="M20 11 26.4 13.6 29 20 26.4 26.4 20 29 13.6 26.4 11 20 13.6 13.6Z" fill={hi} />
      <path d="M20 5 9.4 9.4 13.6 13.6 20 11ZM5 20 9.4 9.4 13.6 13.6 11 20Z" fill="#fff" opacity=".38" />
      <path d="M35 20 30.6 30.6 26.4 26.4 29 20ZM20 35 30.6 30.6 26.4 26.4 20 29Z" fill="#000" opacity=".28" />
    </svg>
  );
}
const Text = ({ children }: { children: ReactNode }) => <p className="m-0 max-w-[560px] text-center text-balance [font:500_16px/1.5_var(--font-sans)] [color:rgba(232,236,255,.92)] [&_b]:[color:#f6dc98]">{children}</p>;
const Row = ({ children, gap = 14 }: { children: ReactNode; gap?: number }) => <div className="flex items-end justify-center" style={{ gap }}>{children}</div>;

const STEPS: [ReactNode, string, string][] = [
  [<Row key="a" gap={0}>{[-9, 0, 9].map((t, i) => <span key={t} style={{ marginLeft: i ? -26 : 0 }}><Pic id={null} w={46} tilt={t} /></span>)}</Row>, 'Austeilen', 'Runde 1 eine Karte, Runde 2 zwei und so weiter. In Runde 1 sieht niemand seine Karte.'],
  [<Pic key="b" id={32} w={46} />, 'Trumpf', 'Die offene Karte auf dem Stapel gibt die Trumpffarbe an. Narr: kein Trumpf. Orakel: der Geber wählt.'],
  [<Row key="c" gap={4}><Gem kind="an" /><Gem kind="an" /></Row>, 'Ansagen', 'Sag, wie viele Stiche du holst. Der Geber ist zuletzt dran und muss fehlende Stiche auffüllen.'],
  [<Row key="d" gap={4}><Pic id={8} w={40} /><Pic id={3} w={40} /></Row>, 'Spielen', 'Reihum legt jeder eine Karte. Hast du die ausgespielte Farbe, musst du sie legen.'],
];

const PAGES: [string, string, () => ReactNode][] = [
  ['Ziel', 'Sag deine Stiche voraus', () => (
    <>
      <Row gap={0}>{[52, 6, 25, 28, 48, 56].map((id, i) => <span key={id} style={{ marginLeft: i ? -10 : 0 }}><Pic id={id} w={88} tilt={(i - 2.5) * 4} /></span>)}</Row>
      <Text>Alle legen eine Karte, die stärkste holt den <b>Stich</b>. Punkte bekommst du, wenn du <b>genau</b> so viele Stiche holst, wie du angesagt hast.</Text>
      <div className="flex gap-[10px]">
        {orakel.SUITS.map((s) => (
          <span key={s} className="flex items-center gap-[8px] rounded-[999px] p-[7px_14px_7px_9px] [background:rgba(6,5,22,.6)] [border:1px_solid] [font:700_14px/1_var(--font-sans)]" style={{ color: SUIT_COLOR[s], borderColor: `color-mix(in srgb, ${SUIT_COLOR[s]} 45%, transparent)` }}>
            <span className="block size-[18px]"><SuitIcon suit={s} /></span>{SUIT_LABEL[s]}
          </span>
        ))}
      </div>
      <Text>Vier Farben von 1 bis 13, dazu 4 <b>Orakel</b> und 4 <b>Narren</b>. Gespielt werden {orakel.OR_ROUNDS} Runden.</Text>
    </>
  )],
  ['Runde', 'So läuft eine Runde', () => (
    <ol className="[list-style:none] m-0 p-0 grid grid-cols-2 gap-[12px]">
      {STEPS.map(([pic, name, text], i) => (
        <li key={name} className="grid [grid-template-columns:104px_1fr] items-center gap-[12px] min-h-[158px] rounded-[14px] p-[14px] [background:rgba(6,5,22,.5)] [border:1px_solid_rgba(233,199,123,.28)]">
          <span className="grid place-items-center">{pic}</span>
          <span className="grid gap-[6px]">
            <b className="[font:800_19px/1.1_var(--font-display)] [color:#f6dc98]">{i + 1}. {name}</b>
            <span className="[font:500_14px/1.45_var(--font-sans)] [color:rgba(232,236,255,.9)]">{text}</span>
          </span>
        </li>
      ))}
    </ol>
  )],
  ['Stich', 'Wer holt den Stich?', () => (
    <>
      <div className="grid grid-cols-3 gap-[12px] w-full">
        {([
          ['Orakel gewinnt immer', [[12, ''], [38, ''], [53, 'up']]],
          ['Sonst der höchste Trumpf', [[8, ''], [12, ''], [27, 'trump']]],
          ['Sonst die ausgespielte Farbe', [[8, ''], [11, 'up'], [25, '']]],
        ] as [string, [number, string][]][]).map(([name, cards], i) => (
          <div key={name} className="grid justify-items-center content-between gap-[18px] rounded-[14px] p-[20px_8px_14px] [background:rgba(6,5,22,.5)] [border:1px_solid_rgba(233,199,123,.28)]">
            <Row gap={6}>{cards.map(([id, k]) => <Pic key={id} id={id} w={56} up={!!k} />)}</Row>
            <b className="text-center [font:800_16px/1.2_var(--font-display)] [color:#f6dc98]">{i + 1}. {name}</b>
          </div>
        ))}
      </div>
      <Text>Im zweiten Beispiel ist <b style={{ color: SUIT_COLOR.feuer }}>Feuer</b> Trumpf: Schon eine 2 schlägt die 13. Liegen mehrere Orakel, gewinnt das <b>erste</b>.</Text>
      <Row gap={18}>
        <Pic id={56} w={58} />
        <span className="self-center max-w-[440px] [font:500_16px/1.5_var(--font-sans)] [color:rgba(232,236,255,.92)]">Der <b className="[color:#f6dc98]">Narr</b> verliert immer. Narr und Orakel darfst du jederzeit legen, auch wenn du die Farbe hast.</span>
      </Row>
    </>
  )],
  ['Punkte', 'Genau treffen zählt', () => (
    <>
      {([
        [['voll', 'voll'], '2 angesagt, 2 geholt', '+40', 'Genau getroffen: 20 Punkte und 10 für jeden Stich', '#8ff0b4'],
        [[], '0 angesagt, 0 geholt', '+20', 'Auch null Stiche sind ein Treffer', '#8ff0b4'],
        [['voll', 'an', 'an'], '3 angesagt, 1 geholt', '−20', 'Daneben: 10 Punkte weg für jeden Stich Abstand', '#ff8f7a'],
        [['voll', 'zuviel'], '1 angesagt, 2 geholt', '−10', 'Zu viele Stiche sind auch daneben', '#ff8f7a'],
      ] as [(keyof typeof GEM)[], string, string, string, string][]).map(([gems, what, points, why, col]) => (
        <div key={what} className="grid w-full [grid-template-columns:128px_1fr_84px] items-center gap-[14px] rounded-[14px] p-[12px_18px] min-h-[72px] [background:rgba(6,5,22,.5)] [border:1px_solid_rgba(233,199,123,.28)]">
          <span className="flex justify-center gap-[4px]">{gems.length ? gems.map((g, i) => <Gem key={i} kind={g} />) : <span className="[font:600_14px/1_var(--font-sans)] [color:rgba(226,230,255,.6)]">kein Stein</span>}</span>
          <span className="grid gap-[4px]"><b className="[font:800_17px/1.2_var(--font-display)] [color:#fff6de]">{what}</b><small className="[font:500_14px/1.35_var(--font-sans)] [color:rgba(232,236,255,.82)]">{why}</small></span>
          <b className="text-right [font:800_30px/1_var(--font-display)] [font-variant-numeric:tabular-nums]" style={{ color: col }}>{points}</b>
        </div>
      ))}
      <div className="flex justify-center gap-[22px] [font:600_14px/1_var(--font-sans)] [color:rgba(232,236,255,.88)]">
        {([['an', 'angesagt'], ['voll', 'geholt'], ['zuviel', 'zu viel']] as const).map(([k, l]) => <span key={k} className="flex items-center gap-[8px]"><Gem kind={k} />{l}</span>)}
      </div>
    </>
  )],
  ['Himmelszeichen', 'Jede zweite Runde ist besonders', () => (
    <>
      <div className="grid grid-cols-2 gap-[12px] w-full">
        {(Object.keys(SKY) as orakel.Sky[]).map((k) => (
          <div key={k} className="grid [grid-template-columns:92px_1fr] items-center gap-[16px] rounded-[14px] p-[14px] min-h-[132px] [border:1px_solid_color-mix(in_srgb,var(--sk)_50%,transparent)] [background:radial-gradient(120%_150%_at_0%_50%,color-mix(in_srgb,var(--sk)_18%,#120e32),#0a0820_70%)]" style={{ ['--sk' as string]: SKY[k].color }}>
            <span className="grid place-items-center size-[92px] rounded-full [background:#0b0920] [box-shadow:0_0_0_1.5px_var(--sk),0_0_26px_-6px_var(--sk)]"><span className="block size-[74%]"><SkyArt sky={k} /></span></span>
            <span className="grid gap-[6px]"><b className="[font:800_19px/1.1_var(--font-display)] [color:#fff6de]">{SKY[k].name}</b><span className="[font:500_14px/1.45_var(--font-sans)] [color:rgba(232,236,255,.9)]">{SKY[k].text}.</span></span>
          </div>
        ))}
      </div>
      <Text>In Runde 2, 4, 6, 8 und 10 erscheint ein Zeichen über dem Tisch. Es gilt bis zum Ende der Runde und steht so lange <b>oben rechts</b>.</Text>
    </>
  )],
];

const EASE = [0.32, 0.72, 0, 1] as const;

export function OrRules({ onClose }: { onClose: () => void }) {
  const [[page, dir], setPage] = useState<[number, number]>([0, 1]);
  const go = (to: number) => setPage(([p]) => (to < 0 || to >= PAGES.length || to === p ? [p, 1] : [to, to > p ? 1 : -1]));
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const step = e.key === 'ArrowRight' || e.key.toLowerCase() === 'd' ? 1 : e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a' ? -1 : 0;
      if (e.key === 'Escape') onClose();
      else if (step) go(page + step);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose, page]);
  const [, title, body] = PAGES[page]!;
  return (
    <motion.div className="or-rules" {...RULES_VEIL} onClick={onClose}>
      <motion.div className={`relative grid [grid-template-rows:auto_1fr] w-[min(780px,100%)] h-[min(620px,92dvh)] rounded-[22px] overflow-hidden select-none [background:radial-gradient(120%_90%_at_50%_0%,#251c58,#0d0a26_72%)] ${BRASS_FRAME}`} {...RULES_CARD} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Spielregeln">
        <CornerStars />
        <header className="relative z-[2] flex items-center gap-[10px] p-[16px_18px_14px_24px] [border-bottom:1px_solid_rgba(233,199,123,.25)]">
          <nav className="flex flex-1 gap-[4px]" role="tablist" aria-label="Seiten">
            {PAGES.map(([name], i) => (
              <button key={name} role="tab" aria-selected={i === page} onClick={() => go(i)} className="relative h-[38px] rounded-[999px] p-[0_16px] cursor-pointer [border:0] [background:none] [font:700_15px/1_var(--font-sans)] [color:rgba(232,236,255,.75)] [transition:color_.2s,scale_.14s] hover:[color:#fff] active:[scale:.97] aria-selected:[color:#241703]">
                {i === page && <motion.span layoutId="or-rules-tab" className="absolute inset-0 rounded-[999px] [background:linear-gradient(180deg,#fbe7a6,#d9a94a)]" transition={{ duration: 0.35, ease: EASE }} />}
                <span className="relative">{name}</span>
              </button>
            ))}
          </nav>
          <button className="grid place-items-center size-[38px] rounded-full cursor-pointer [border:1px_solid_rgba(233,199,123,.45)] [background:rgba(12,10,36,.85)] [color:#f2dfae] [transition:scale_.14s,border-color_.2s] hover:[border-color:#f2dfae] active:[scale:.94]" onClick={onClose} aria-label="Regeln schließen">
            <XIcon size={16} />
          </button>
        </header>
        <div className="relative overflow-hidden">
          <AnimatePresence initial={false} custom={dir}>
            <motion.section
              key={page}
              custom={dir}
              variants={{ in: (d: number) => ({ x: `${d * 60}%`, opacity: 0 }), here: { x: 0, opacity: 1 }, out: (d: number) => ({ x: `${d * -60}%`, opacity: 0 }) }}
              initial="in"
              animate="here"
              exit="out"
              transition={{ duration: 0.42, ease: EASE }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.35}
              onDragEnd={(_, i) => (i.offset.x < -70 || i.velocity.x < -500 ? go(page + 1) : i.offset.x > 70 || i.velocity.x > 500 ? go(page - 1) : undefined)}
              className="absolute inset-0 grid [grid-template-rows:auto_1fr] p-[22px_30px_26px] cursor-grab active:cursor-grabbing"
            >
              <h2 className="m-0 text-center [font:800_30px/1.1_var(--font-display)] [color:#f2dfae]">{title}</h2>
              <div className="grid content-evenly justify-items-center gap-[12px] [&_img]:pointer-events-none">{body()}</div>
            </motion.section>
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
}
