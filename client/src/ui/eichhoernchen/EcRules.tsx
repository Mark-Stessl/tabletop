// Eichhörnchenalarm rulebook, from the "Regeln" button.

import { motion } from 'motion/react';
import { HAS_KEYS, RULES_CARD, RULES_VEIL, XIcon } from '../common';
import { Squirrel } from './EcIcons';

const RULES = [
  { title: 'Ziel', text: 'Wer am Ende die wenigsten Eichhörnchen gesammelt hat, gewinnt.' },
  { title: 'Würfeln und ziehen', text: 'Klick auf den Würfel und zieh einen Ast dieser Farbe auf der höchsten Ebene, auf der es noch einen gibt. Tippe auf einen leuchtenden Ast oder einen der Ast-Knöpfe.' },
  { title: 'Aussetzen', text: 'Gibt es die Farbe nicht mehr, setzt du aus.' },
  { title: 'Abstürze', text: 'Jedes Eichhörnchen, das bis auf den Boden fällt, bekommst du. Was im Baum hängen bleibt, zählt nicht.' },
  { title: 'Ende', text: 'Fällt das letzte Eichhörnchen, ist die Runde vorbei – oder schon früher, wenn niemand den Besten mehr einholen kann. Wer die wenigsten hat, gewinnt – bei Gleichstand gewinnen alle.' },
];

export function EcRules({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="absolute inset-0 z-[70] grid place-items-center p-[16px] [background:rgba(11,23,15,0.7)]" {...RULES_VEIL} onClick={onClose}>
      <motion.div
        className="relative w-[min(480px,100%)] max-h-[calc(100dvh_-_40px)] overflow-auto p-[24px_26px_22px] rounded-[30px] [border:2px_solid_#c9985a] [background:linear-gradient(#173f33,#0b261e)] [color:#fff0cf] [box-shadow:0_0_0_2px_#3a2210,0_24px_50px_-16px_rgba(0,0,0,0.9)]"
        role="dialog"
        aria-label="Regeln"
        {...RULES_CARD}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="absolute top-[14px] right-[14px] grid place-items-center size-[34px] p-0 rounded-full cursor-pointer [border:1.5px_solid_#c9985a] [background:#0b261e] [color:#fff0cf] active:[transform:scale(0.92)]" onClick={onClose} aria-label="Schließen">
          <XIcon />
        </button>
        <h2 className="m-[0_0_14px] pr-[44px] [font:900_22px/1.2_Georgia,serif] [color:#fff0cf]">So spielt man Eichhörnchenalarm</h2>
        <ul className="grid gap-[12px] m-0 p-0 list-none">
          {RULES.map((r, i) => (
            <li key={r.title} className="grid [grid-template-columns:30px_1fr] gap-[10px]">
              <span className="grid place-items-center size-[28px] mt-[2px] rounded-full [background:#0b261e] [box-shadow:0_0_0_2px_#c9985a]">
                <Squirrel seat={i} className="size-[22px]" />
              </span>
              <div>
                <b className="block [font:800_15px/1.3_system-ui,sans-serif]">{r.title}</b>
                <p className="m-[2px_0_0] text-[15px] [line-height:1.5]">{r.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-[14px] rounded-[16px] p-[12px_14px] [background:rgba(7,30,25,0.6)]">
          <b className="block mb-[8px] text-[14px]">Steuerung</b>
          <dl className="m-0 grid [grid-template-columns:auto_1fr] items-center gap-[8px_12px] text-[14px]">
            {[
              [HAS_KEYS ? 'Klick' : 'Tippen', 'Würfel oder Ast'],
              [HAS_KEYS ? 'Maus ziehen' : 'Wischen', 'Baum drehen'],
              [HAS_KEYS ? 'Mausrad' : 'Zwei Finger', 'Zoomen'],
            ].map(([key, what]) => (
              <div key={key} className="contents">
                <dt className="justify-self-start rounded-[8px] p-[3px_9px] text-[12px] font-[800] whitespace-nowrap [color:#3a2210] [background:#e9c796] [box-shadow:0_2px_0_#5a3416]">{key}</dt>
                <dd className="m-0 font-[600]">{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </motion.div>
    </motion.div>
  );
}
