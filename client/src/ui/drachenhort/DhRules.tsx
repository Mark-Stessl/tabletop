// Drachenhort rulebook, from the "Regeln" button: a scroll that unrolls, each rule with its picture.

import { useLayoutEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { RULES_VEIL, XIcon } from '../common';
import { FindArt } from './DhHud';
import { TITLE } from './dhStyle';
import './dh.css';

/** rendered once from the pieces and the dragon of the table itself */
const PICS = Object.fromEntries((['pull', 'loot', 'classic', 'guard', 'fall'] as const).map((k) => [k, `${import.meta.env.BASE_URL}glutruine/${k}.webp`])) as Record<'pull' | 'loot' | 'classic' | 'guard' | 'fall', string>;
// in the cache before anybody opens the scroll
for (const src of Object.values(PICS)) new Image().src = src;

const RULES: { title: string; pic: keyof typeof PICS; text: string }[] = [
  { title: 'Ziehen', pic: 'pull', text: 'Vor jeder Partie wird gewürfelt, der höchste Wurf beginnt. Wer dran ist, packt ein Teil der Ruine mit der Maus und zieht es heraus. Alles außer der obersten Lage ist erlaubt. Du darfst auch erst vorsichtig wackeln und dann ein anderes nehmen. Erst wenn die Ruine ruhig steht, ist der Nächste dran: Fällt sie vorher, zählt es für dich.' },
  { title: 'Klassisch', pic: 'classic', text: 'Das Teil muss wieder oben auf die Ruine. Passt es weiter unten in eine Lücke, leuchtet sie grün: Klick hinein. Wer etwas zum Einsturz bringt, verliert, alle anderen gewinnen.' },
  { title: 'Schatzjagd', pic: 'loot', text: 'Zieh in deinem Zug so viele Teile, wie du dich traust: Balken 1, Stein 2, Goldstein 5 Beute. Alles fliegt in die Truhe neben der Ruine, gehört dir aber erst, wenn du es sicherst. Dann klappt sie zu, und dein Zug ist vorbei.' },
  { title: 'Der Drache', pic: 'guard', text: 'Jedes Teil macht ihn unruhiger, jedes weitere im selben Zug noch mehr. Der Balken unter dem Auge zeigt es: Ab dem Strich kann er jederzeit aufwachen. Öffnet er die Augen, halte still! Wer sich dann bewegt, verliert die offene Beute und den Zug.' },
  { title: 'Drei Nächte', pic: 'fall', text: 'Wacht der Drache auf oder stürzt die Ruine ein, ist die offene Beute weg und die Nacht vorbei. Dann steht eine neue Ruine da. Nach drei Nächten gewinnt die meiste gesicherte Beute.' },
];

/** what can be hidden in a stone or a beam (Schatzjagd) */
const HIDDEN = [
  ['juwel', 'Juwel', '+3'],
  ['krone', 'Krone', '+6'],
  ['ei', 'Drachenei', '+10, macht ihn unruhig'],
  ['fluch', 'Fluch', 'halbe Beute weg'],
] as const;

const CONTROLS = [
  ['Linke Maustaste', 'Teil packen und ziehen'],
  ['Daneben ziehen', 'um die Ruine drehen'],
  ['Mausrad', 'näher und weiter, mit Teil in der Hand: drehen'],
  ['R / Rechtsklick', 'Teil eine Vierteldrehung weiter'],
  ['Q und E', 'Teil langsam drehen'],
  ['Linksklick', 'Teil ablegen'],
];

const UNROLL = { duration: 720, easing: 'cubic-bezier(0.6, 0.04, 0.2, 1)', fill: 'backwards' } as const;

export function DhRules({ onClose }: { onClose: () => void }) {
  // The sheet has its full size from the start and is only uncovered while the rods glide apart, so nothing is laid out again.
  const scroll = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const [top, sheet, bottom] = [...scroll.current!.children] as HTMLElement[];
    const half = sheet!.offsetHeight / 2;
    const moves = [
      top!.animate([{ transform: `translateY(${half}px)` }, { transform: 'none' }], UNROLL),
      sheet!.animate([{ clipPath: 'inset(50% 0)' }, { clipPath: 'inset(0 0)' }], UNROLL),
      bottom!.animate([{ transform: `translateY(${-half}px)` }, { transform: 'none' }], UNROLL),
    ];
    return () => moves.forEach((m) => m.cancel());
  }, []);
  return (
    <motion.div className="absolute inset-0 z-[70] grid place-items-center p-[16px_40px] [background:rgba(8,6,16,0.76)]" {...RULES_VEIL} onClick={onClose}>
      <div ref={scroll} className="flex w-[min(600px,100%)] flex-col" role="dialog" aria-label="Regeln" onClick={(e) => e.stopPropagation()}>
        <div className="dh-scroll__rod" />
        <div className="dh-scroll__sheet -my-[6px]">
          <div className="relative max-h-[calc(100dvh_-_92px)] overflow-auto p-[28px_34px_26px]">
            <button className="absolute top-[18px] right-[18px] grid place-items-center size-[34px] p-0 rounded-full cursor-pointer [border:1.5px_solid_#6b431c] [background:#fbf0cf] [color:#3a230e] active:[transform:scale(0.92)]" onClick={onClose} aria-label="Schließen">
              <XIcon />
            </button>
            <h2 className={`${TITLE} !m-[0_40px_4px] text-center text-[27px] leading-[1.15] ![color:#4c1a0a] ![background:none] ![filter:none] ![text-shadow:0_1px_0_#fff6dc]`}>So spielt man Glutruine</h2>
            <p className="m-0 text-center text-[13px] italic [color:#6f5130] [font-family:var(--dh-font)]">Stiehl dem Drachen die Steine – leise.</p>
            <ul className="m-[14px_0_0] grid list-none gap-[6px] p-0">
              {RULES.map((r, i) => (
                <li key={r.title} className="flex items-center gap-[16px] pb-[8px] [border-bottom:1.5px_dashed_#6b431c55] data-[flip]:flex-row-reverse" data-flip={i % 2 === 1 || undefined}>
                  <div className="dh-scroll__art grid h-[112px] w-[156px] flex-none place-items-center"><img className="max-h-full max-w-full object-contain" src={PICS[r.pic]} alt="" draggable={false} /></div>
                  <div className="min-w-0 flex-1">
                    <b className="block [font:900_18px/1.25_var(--dh-font)] [color:#8e1417]">{r.title}</b>
                    <p className="m-[3px_0_0] text-[14.5px] [font-family:var(--dh-font)] [line-height:1.5]">{r.text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-[14px]">
              <b className="block text-center [font:900_18px/1.25_var(--dh-font)] [color:#8e1417]">Versteckt in den Steinen der Schatzjagd</b>
              <ul className="m-[10px_0_0] grid list-none grid-cols-4 gap-[8px] p-0">
                {HIDDEN.map(([find, name, what]) => (
                  <li key={find} className="grid justify-items-center gap-[4px] text-center">
                    <FindArt find={find} className="size-[62px] [filter:drop-shadow(0_3px_3px_#3a230e66)]" />
                    <b className="[font:800_14px/1.2_var(--dh-font)]">{name}</b>
                    <span className="text-[12.5px] leading-[1.2]">{what}</span>
                  </li>
                ))}
              </ul>
            </div>
            <dl className="m-[16px_0_0] grid [grid-template-columns:auto_1fr_auto_1fr] items-center gap-[10px_12px] text-[13.5px] max-[560px]:[grid-template-columns:auto_1fr]">
              {CONTROLS.map(([key, what]) => (
                <div key={key} className="contents">
                  <dt className="dh-scroll__key justify-self-start whitespace-nowrap rounded-[8px] p-[4px_9px] text-[12px] font-[800]">{key}</dt>
                  <dd className="m-0 font-[600]">{what}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <div className="dh-scroll__rod" />
      </div>
    </motion.div>
  );
}
