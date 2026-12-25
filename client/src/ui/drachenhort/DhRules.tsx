// Drachenhort rulebook, from the "Regeln" button.

import { motion } from 'motion/react';
import { RULES_CARD, RULES_VEIL, XIcon } from '../common';
import { PANEL, TITLE } from './dhStyle';
import { DragonHead } from './DhIcons';

const RULES = [
  { title: 'Ziehen', text: 'Wer dran ist, packt ein Teil der Ruine mit der Maus und zieht es heraus. Alles außer der obersten Lage ist erlaubt. Du darfst auch erst vorsichtig an einem Teil wackeln und dann ein anderes nehmen.' },
  { title: 'Schatzjagd', text: 'Das Teil gehört dir und zählt als Beute: Balken 1, Stein 2, Goldstein 5.' },
  { title: 'Klassisch', text: 'Das Teil muss wieder oben auf die Ruine. Fällt es herunter, hast du verloren.' },
  { title: 'Der Drache', text: 'Zieh ruhig. Wer hektisch reißt, stört den Drachen: Ist seine Ruhe weg, regt er sich und die Ruine wackelt.' },
  { title: 'Ende', text: 'Wer etwas anderes zum Einsturz bringt, verliert. In der Schatzjagd gewinnt dann, wer von den anderen die meiste Beute hat, in Klassisch gewinnen alle anderen.' },
];

const CONTROLS = [
  ['Linke Maustaste', 'Teil packen und ziehen'],
  ['Daneben ziehen', 'um die Ruine drehen'],
  ['Mausrad', 'näher und weiter'],
  ['R / Rechtsklick', 'Teil in der Hand drehen'],
];

export function DhRules({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="absolute inset-0 z-[70] grid place-items-center p-[16px] [background:rgba(8,6,16,0.72)]" {...RULES_VEIL} onClick={onClose}>
      <motion.div className={`relative w-[min(500px,100%)] max-h-[calc(100dvh_-_40px)] overflow-auto p-[24px_26px_22px] rounded-[26px] ${PANEL}`} role="dialog" aria-label="Regeln" {...RULES_CARD} onClick={(e) => e.stopPropagation()}>
        <button className="absolute top-[14px] right-[14px] grid place-items-center size-[34px] p-0 rounded-full cursor-pointer [border:1.5px_solid_#a98a5c] [background:#1b1628] [color:#f6ead2] active:[transform:scale(0.92)]" onClick={onClose} aria-label="Schließen">
          <XIcon />
        </button>
        <div className="flex items-center gap-[12px] m-[0_0_14px] pr-[44px]">
          <DragonHead className="size-[44px] flex-none" />
          <h2 className={`m-0 text-[24px] leading-[1.15] ${TITLE}`}>So spielt man Drachenhort</h2>
        </div>
        <ul className="grid gap-[12px] m-0 p-0 list-none">
          {RULES.map((r) => (
            <li key={r.title}>
              <b className="block [font:800_15px/1.3_system-ui,sans-serif] [color:#ffc46b]">{r.title}</b>
              <p className="m-[2px_0_0] text-[15px] [line-height:1.5]">{r.text}</p>
            </li>
          ))}
        </ul>
        <dl className="m-[16px_0_0] grid [grid-template-columns:auto_1fr] items-center gap-[8px_12px] rounded-[16px] p-[12px_14px] text-[14px] [background:#0d0a1799]">
          {CONTROLS.map(([key, what]) => (
            <div key={key} className="contents">
              <dt className="justify-self-start rounded-[8px] p-[3px_9px] text-[12px] font-[800] whitespace-nowrap [color:#2a1002] [background:#ffc46b] [box-shadow:0_2px_0_#5a2408]">{key}</dt>
              <dd className="m-0 font-[600]">{what}</dd>
            </div>
          ))}
        </dl>
      </motion.div>
    </motion.div>
  );
}
