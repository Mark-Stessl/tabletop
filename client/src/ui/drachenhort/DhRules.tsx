// Drachenhort rulebook, from the "Regeln" button: a scroll that unrolls, each rule with its picture.

import { motion } from 'motion/react';
import { RULES_VEIL, XIcon } from '../common';
import { TITLE } from './dhStyle';
import './dh.css';
import { useDhPictures } from './pictures';
import type { Pics } from '../../scene/hort/pictures';

const RULES: { title: string; pic: keyof Pics; text: string }[] = [
  { title: 'Ziehen', pic: 'pull', text: 'Wer dran ist, packt ein Teil der Ruine mit der Maus und zieht es heraus. Alles außer der obersten Lage ist erlaubt. Du darfst auch erst vorsichtig wackeln und dann ein anderes nehmen.' },
  { title: 'Schatzjagd', pic: 'loot', text: 'Das Teil gehört dir und zählt als Beute: Balken 1, Stein 2, Goldstein 5.' },
  { title: 'Klassisch', pic: 'classic', text: 'Das Teil muss wieder oben auf die Ruine. Fällt es herunter, hast du verloren.' },
  { title: 'Der Drache', pic: 'guard', text: 'Zieh ruhig. Wer hektisch reißt, stört den Drachen: Das Auge oben zeigt, wie wach er ist. Steht es ganz offen, regt er sich und die Ruine wackelt.' },
  { title: 'Ende', pic: 'fall', text: 'Wer etwas anderes zum Einsturz bringt, verliert. In der Schatzjagd gewinnt dann, wer von den anderen die meiste Beute hat, in Klassisch gewinnen alle anderen.' },
];

const CONTROLS = [
  ['Linke Maustaste', 'Teil packen und ziehen'],
  ['Daneben ziehen', 'um die Ruine drehen'],
  ['Mausrad', 'näher und weiter'],
  ['R / Rechtsklick', 'Teil in der Hand drehen'],
];

const UNROLL = { duration: 0.75, ease: [0.77, 0, 0.175, 1] } as const;

export function DhRules({ onClose }: { onClose: () => void }) {
  const pics = useDhPictures();
  return (
    <motion.div className="absolute inset-0 z-[70] grid place-items-center p-[16px_40px] [background:rgba(8,6,16,0.76)]" {...RULES_VEIL} onClick={onClose}>
      <motion.div className="flex w-[min(600px,100%)] flex-col" role="dialog" aria-label="Regeln" initial={{ y: -30, scale: 0.96 }} animate={{ y: 0, scale: 1 }} exit={{ y: 10, scale: 0.97 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} onClick={(e) => e.stopPropagation()}>
        <div className="dh-scroll__rod" />
        <motion.div className="dh-scroll__sheet -my-[6px] overflow-hidden" initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0, transition: { duration: 0.3, ease: 'easeIn' } }} transition={UNROLL}>
          <div className="relative max-h-[calc(100dvh_-_92px)] overflow-auto p-[28px_34px_26px]">
            <button className="absolute top-[18px] right-[18px] grid place-items-center size-[34px] p-0 rounded-full cursor-pointer [border:1.5px_solid_#6b431c] [background:#fbf0cf] [color:#3a230e] active:[transform:scale(0.92)]" onClick={onClose} aria-label="Schließen">
              <XIcon />
            </button>
            <h2 className={`${TITLE} !m-[0_40px_4px] text-center text-[27px] leading-[1.15] ![color:#4c1a0a] ![background:none] ![filter:none] ![text-shadow:0_1px_0_#fff6dc]`}>So spielt man Drachenhort</h2>
            <p className="m-0 text-center text-[13px] italic [color:#6f5130] [font-family:Georgia,serif]">Stiehl dem Drachen die Steine – leise.</p>
            <ul className="m-[14px_0_0] grid list-none gap-[6px] p-0">
              {RULES.map((r, i) => (
                <motion.li key={r.title} className="flex items-center gap-[16px] pb-[8px] [border-bottom:1.5px_dashed_#6b431c55] data-[flip]:flex-row-reverse" data-flip={i % 2 === 1 || undefined} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.09, duration: 0.35, ease: [0.23, 1, 0.32, 1] }}>
                  <div className="dh-scroll__art grid h-[112px] w-[156px] flex-none place-items-center">{pics && <img className="max-h-full max-w-full object-contain" src={pics[r.pic]} alt="" draggable={false} />}</div>
                  <div className="min-w-0 flex-1">
                    <b className="block [font:900_18px/1.25_Georgia,serif] [color:#8e1417]">{r.title}</b>
                    <p className="m-[3px_0_0] text-[14.5px] [font-family:Georgia,serif] [line-height:1.5]">{r.text}</p>
                  </div>
                </motion.li>
              ))}
            </ul>
            <dl className="m-[16px_0_0] grid [grid-template-columns:auto_1fr_auto_1fr] items-center gap-[10px_12px] text-[13.5px] max-[560px]:[grid-template-columns:auto_1fr]">
              {CONTROLS.map(([key, what]) => (
                <div key={key} className="contents">
                  <dt className="dh-scroll__key justify-self-start whitespace-nowrap rounded-[8px] p-[4px_9px] text-[12px] font-[800]">{key}</dt>
                  <dd className="m-0 font-[600]">{what}</dd>
                </div>
              ))}
            </dl>
          </div>
        </motion.div>
        <div className="dh-scroll__rod" />
      </motion.div>
    </motion.div>
  );
}
