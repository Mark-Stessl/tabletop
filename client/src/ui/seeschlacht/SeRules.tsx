// Seeschlacht rulebook, from the "Regeln" button.

import { motion } from 'motion/react';
import { HAS_KEYS, RULES_CARD, RULES_VEIL, XIcon } from '../common';
import { ShipIcon } from './SeIcons';

const RULES = [
  { title: 'Ziel', text: 'Versenke alle fünf Schiffe des Gegners, bevor er deine versenkt.' },
  { title: 'Aufstellen', text: 'Du stellst Flugzeugträger (5), Schlachtschiff (4), Kreuzer (3), U-Boot (3) und Zerstörer (2) aufs Feld – von Hand oder zufällig. Die Schiffe dürfen sich nicht überlappen.' },
  { title: 'Feuern', text: 'Ihr schießt abwechselnd auf ein Feld des gegnerischen Meeres. Rot ist ein Treffer, Weiß ist Wasser.' },
  { title: 'Treffer = nochmal', text: 'Wer trifft, darf gleich noch einmal schießen. Erst bei Wasser ist der andere dran.' },
  { title: 'Versenkt', text: 'Ist jedes Feld eines Schiffs getroffen, geht es unter. Wer zuerst alle fünf versenkt hat, gewinnt.' },
];

export function SeRules({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="absolute inset-0 z-[70] grid place-items-center p-[16px] [background:rgba(1,10,12,0.7)]" {...RULES_VEIL} onClick={onClose}>
      <motion.div
        className="relative w-[min(480px,100%)] max-h-[calc(100dvh_-_40px)] overflow-auto p-[24px_26px_22px] rounded-[22px] [border:1.5px_solid_rgba(70,150,255,0.8)] [background:linear-gradient(165deg,#0c2d55,#071a30_70%,#040e1c)] [color:#e3f2ff] [box-shadow:0_24px_50px_-16px_rgba(0,0,0,0.9),inset_0_0_26px_rgba(70,170,255,0.14)]"
        role="dialog"
        aria-label="Regeln"
        {...RULES_CARD}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="absolute top-[14px] right-[14px] grid place-items-center size-[34px] p-0 rounded-full cursor-pointer [border:1.5px_solid_rgba(70,150,255,0.8)] [background:rgba(70,170,255,0.12)] [color:#e3f2ff] [transition:transform_160ms_var(--ease-out),background-color_160ms] hover:[background:rgba(70,170,255,0.3)] active:[transform:scale(0.92)]"
          onClick={onClose}
          aria-label="Schließen"
        >
          <XIcon />
        </button>
        <h2 className="m-[0_0_14px] pr-[44px] [font:900_22px/1.2_system-ui,sans-serif] [color:#8fd3ff]">So spielt man Seeschlacht</h2>
        <ul className="grid gap-[12px] m-0 p-0 list-none">
          {RULES.map((r) => (
            <li key={r.title} className="grid [grid-template-columns:30px_1fr] gap-[10px]">
              <span className="grid place-items-center size-[28px] mt-[2px] rounded-[9px] [background:#8fd3ff] [color:#04162e] [box-shadow:0_2px_0_#1b4f94]">
                <ShipIcon size={18} />
              </span>
              <div>
                <b className="block [font:800_15px/1.3_system-ui,sans-serif]">{r.title}</b>
                <p className="m-[2px_0_0] text-[15px] [line-height:1.5] [color:#eef6ff]">{r.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-[14px] rounded-[14px] p-[12px_14px] [background:rgba(0,0,0,0.4)]">
          <b className="block mb-[8px] text-[14px]">Steuerung</b>
          <dl className="m-0 grid [grid-template-columns:auto_1fr] items-center gap-[8px_12px] text-[14px] [color:#eef6ff]">
            {[
              [HAS_KEYS ? 'Klick' : 'Tippen', 'Schiff wählen, ziehen, Feld beschießen'],
              [HAS_KEYS ? 'Maus ziehen' : 'Wischen', 'Kamera neigen'],
              ...(HAS_KEYS ? [['R', 'Gewähltes Schiff drehen']] : []),
            ].map(([key, what]) => (
              <div key={key} className="contents">
                <dt className="justify-self-start rounded-[8px] p-[3px_9px] text-[12px] font-[800] whitespace-nowrap [color:#031a33] [background:#8cc8ff] [box-shadow:0_2px_0_#1f5fa8]">{key}</dt>
                <dd className="m-0 font-[600]">{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </motion.div>
    </motion.div>
  );
}
