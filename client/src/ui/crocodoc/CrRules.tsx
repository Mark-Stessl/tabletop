// Crocodoc rulebook, from the "Regeln" button.

import { motion } from 'motion/react';
import { crocodoc } from '@tabletop/shared';
import { HAS_KEYS, RULES_CARD, RULES_VEIL, XIcon } from '../common';
import { ToothIcon } from './CrIcons';

const RULES = [
  { title: 'Ziel', text: 'Bleib als Letzter am Tisch übrig.' },
  { title: 'Zahn drücken', text: `Wer dran ist, drückt einen der ${crocodoc.TEETH} Zähne im Unterkiefer. Gedrückte Zähne bleiben für diese Runde unten.` },
  { title: 'Zugeschnappt!', text: 'Einer der Zähne löst den Biss aus – keiner weiß, welcher. Wer ihn erwischt, ist raus. Danach kommen alle Zähne wieder hoch, ein neuer Zahn wird bestimmt, und die Nächsten sind dran.' },
  { title: 'Der Letzte gewinnt', text: 'Bleibt nur noch eine Person übrig, hat sie gewonnen.' },
];

export function CrRules({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="absolute inset-0 z-[70] grid place-items-center p-[16px] [background:rgba(1,20,40,0.6)]" {...RULES_VEIL} onClick={onClose}>
      <motion.div
        className="relative w-[min(480px,100%)] max-h-[calc(100dvh_-_40px)] overflow-auto p-[24px_26px_22px] rounded-[40px] [border:1.5px_solid_rgba(190,245,255,0.6)] [background:radial-gradient(120%_130%_at_22%_4%,rgba(255,255,255,0.26),rgba(10,92,140,0.78)_50%,rgba(5,52,92,0.92))] [color:#eafcff] [box-shadow:0_24px_50px_-16px_rgba(1,12,30,0.9),inset_0_0_26px_rgba(150,240,255,0.22)]"
        role="dialog"
        aria-label="Regeln"
        {...RULES_CARD}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="absolute top-[14px] right-[14px] grid place-items-center size-[34px] p-0 rounded-full cursor-pointer [border:1.5px_solid_rgba(225,250,255,0.85)] [background:radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.6),rgba(255,255,255,0.08)_58%)] [color:#eafcff] [transition:transform_160ms_var(--ease-out),background-color_160ms] hover:[background:rgba(107,218,246,0.3)] active:[transform:scale(0.92)]"
          onClick={onClose}
          aria-label="Schließen"
        >
          <XIcon />
        </button>
        <h2 className="m-[0_0_14px] pr-[44px] [font:900_22px/1.2_system-ui,sans-serif] [color:#c0fa62]">So spielt man Crocodoc</h2>
        <ul className="grid gap-[12px] m-0 p-0 list-none">
          {RULES.map((r) => (
            <li key={r.title} className="grid [grid-template-columns:30px_1fr] gap-[10px]">
              <span className="grid place-items-center size-[28px] mt-[2px] rounded-full [background:#c0fa62] [color:#144319] [box-shadow:0_2px_0_#49871c]">
                <ToothIcon size={16} />
              </span>
              <div>
                <b className="block [font:800_15px/1.3_system-ui,sans-serif]">{r.title}</b>
                <p className="m-[2px_0_0] text-[14px] [line-height:1.45] [color:#bfe9f5]">{r.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-[14px] rounded-[16px] p-[12px_14px] [background:rgba(1,20,40,0.35)]">
          <b className="block mb-[8px] text-[14px]">Steuerung</b>
          <dl className="m-0 grid [grid-template-columns:auto_1fr] items-center gap-[8px_12px] text-[14px] [color:#bfe9f5]">
            {[
              [HAS_KEYS ? 'Klick' : 'Tippen', 'Zahn drücken'],
              [HAS_KEYS ? 'Maus ziehen' : 'Wischen', 'Tisch drehen'],
              ...(HAS_KEYS ? [['T', 'Von oben ansehen']] : []),
            ].map(([key, what]) => (
              <div key={key} className="contents">
                <dt className="justify-self-start rounded-[8px] p-[3px_9px] text-[12px] font-[800] whitespace-nowrap [color:#052e51] [background:#95edff] [box-shadow:0_2px_0_#2a86a8]">{key}</dt>
                <dd className="m-0 font-[600]">{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </motion.div>
    </motion.div>
  );
}
