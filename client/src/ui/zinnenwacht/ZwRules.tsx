// Zinnenwacht rulebook, from the "Regeln" button.

import { motion } from 'motion/react';
import { HAS_KEYS, RULES_CARD, RULES_VEIL, XIcon } from '../common';

const RULES = [
  { title: 'Der Ruf der Feste', text: 'Bring einen Ritter mit genauem Wurf auf das goldene Feld am Burgtor. Der Erste dort gewinnt.' },
  { title: 'Auf dem Königsweg', text: 'Würfle, wähle einen deiner Ritter und zieh genau so viele Schritte. Vom Hof aus ist der erste dunkle Stein vor dem Wappen Schritt eins. Du darfst abbiegen, aber keinen Stein im selben Zug zweimal betreten.' },
  { title: 'Begegnungen', text: 'Über Ritter darfst du hinwegziehen, auf eigenen aber nicht landen. Landest du bei einem fremden Ritter, muss er zurück an seinen Hof.' },
  { title: 'Barrikaden', text: 'Kein Ritter kann sie überspringen. Erreichst du eine genau, nimmst du sie auf und setzt sie auf einen freien Stein oberhalb der untersten Wegreihe. Das Burgtor bleibt frei.' },
  { title: 'Wachwechsel', text: 'Auch nach einer Sechs ist der Nächste dran. Gibt es keinen Weg, wird der Zug übersprungen.' },
];

export function ZwRules({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="absolute inset-0 z-[70] grid place-items-center p-[16px] [background:rgba(4,6,8,0.72)]" {...RULES_VEIL} onClick={onClose}>
      <motion.div
        className="relative w-[min(500px,100%)] max-h-[calc(100dvh_-_40px)] overflow-auto p-[24px_26px_22px] rounded-[16px] [border:2px_solid_#8a929a] [background-color:#2b2f33] [background-image:repeating-linear-gradient(0deg,transparent_0_26px,rgba(0,0,0,0.22)_26px_28px)] [box-shadow:0_0_0_3px_#14171a,0_18px_40px_#000c] [color:#e6e2d6]"
        role="dialog"
        aria-label="Regeln"
        {...RULES_CARD}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="absolute top-[14px] right-[14px] grid place-items-center size-[34px] p-0 rounded-[10px] cursor-pointer [border:1.5px_solid_#8a929a] [background:#23272b] [color:#f0e6cf] active:scale-95" onClick={onClose} aria-label="Schließen">
          <XIcon />
        </button>
        <h2 className="m-[0_0_14px] pr-[44px] [font:900_22px/1.2_Georgia,serif] [letter-spacing:0.06em] [color:#ffd993]">Chronik der Zinnenwacht</h2>
        <ul className="grid gap-[12px] m-0 p-0 list-none">
          {RULES.map((r, i) => (
            <li key={r.title} className="grid [grid-template-columns:30px_1fr] gap-[10px]">
              <span className="grid place-items-center size-[28px] mt-[2px] rounded-[8px] [background:#e8902e] [color:#2a1604] [font:900_15px/1_Georgia,serif]">{i + 1}</span>
              <div>
                <b className="block [font:800_15px/1.3_Georgia,serif] [color:#ffd993]">{r.title}</b>
                <p className="m-[2px_0_0] text-[15px] [line-height:1.5]">{r.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-[14px] rounded-[12px] p-[12px_14px] [background:rgba(0,0,0,0.35)]">
          <b className="block mb-[8px] text-[14px] [color:#e8a24a]">Steuerung</b>
          <dl className="m-0 grid [grid-template-columns:auto_1fr] items-center gap-[8px_12px] text-[14px]">
            {[
              [HAS_KEYS ? 'Klick' : 'Tippen', 'Ritter wählen, dann das Ziel'],
              [HAS_KEYS ? 'Über ein Ziel fahren' : 'Ziel zweimal tippen', 'zeigt den Weg'],
              [HAS_KEYS ? 'Maus ziehen' : 'Wischen', 'Brett drehen'],
              [HAS_KEYS ? 'Mausrad' : 'Zwei Finger', 'Zoomen'],
            ].map(([key, what]) => (
              <div key={key} className="contents">
                <dt className="justify-self-start rounded-[6px] p-[3px_9px] text-[12px] font-[800] whitespace-nowrap [color:#2a1604] [background:#e8a24a] [box-shadow:0_2px_0_#6a3a0c]">{key}</dt>
                <dd className="m-0 font-[600]">{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </motion.div>
    </motion.div>
  );
}
