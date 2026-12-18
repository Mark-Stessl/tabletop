// Seeschlacht rulebook, from the "Regeln" button: five short steps, the fleet drawn to scale, the controls.

import { motion } from 'motion/react';
import { seeschlacht } from '@tabletop/shared';
import { HAS_KEYS, RULES_CARD, RULES_VEIL, XIcon } from '../common';

const RULES = [
  { title: 'Aufstellen', text: 'Stelle deine fünf Schiffe aufs Meer: von Hand ziehen oder mit „Mischen“ zufällig. Sie dürfen nebeneinander liegen, aber sich nicht überlappen.' },
  { title: 'Feuern', text: 'Ihr schießt abwechselnd auf ein Feld im Meer des Gegners. Du siehst nie, wo seine Schiffe liegen, nur das Ergebnis deines Schusses.' },
  { title: 'Rot oder weiß', text: 'Ein roter Pin ist ein Treffer, ein weißer ist Wasser.' },
  { title: 'Treffer = nochmal', text: 'Wer trifft, darf sofort noch einmal schießen. Erst bei Wasser ist der andere dran.' },
  { title: 'Versenkt', text: 'Ist jedes Feld eines Schiffs getroffen, geht es unter. Wer zuerst alle fünf Schiffe des Gegners versenkt hat, gewinnt.' },
];

export function SeRules({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="absolute inset-0 z-[70] grid place-items-center p-[16px] [background:rgba(1,10,24,0.72)]" {...RULES_VEIL} onClick={onClose}>
      <motion.div
        className="relative w-[min(520px,100%)] max-h-[calc(100dvh_-_32px)] overflow-auto p-[26px_28px_24px] rounded-[22px] [border:2px_solid_#3f9bff] [background:linear-gradient(165deg,#0b2342,#061427)] [color:#e3f2ff] [box-shadow:0_4px_0_#020a16,0_24px_50px_-16px_rgba(0,0,0,0.9),inset_0_1px_1px_rgba(70,170,255,0.22)]"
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
        <h2 className="m-[0_0_4px] pr-[44px] [font:900_24px/1.2_system-ui,sans-serif] [color:#8fd3ff]">So spielt man Seeschlacht</h2>
        <p className="m-[0_0_18px] text-[15px] [color:#a9c7e6]">Versenke die Flotte des Gegners, bevor er deine versenkt.</p>
        <ol className="grid gap-[16px] m-0 p-0 list-none">
          {RULES.map((r, i) => (
            <li key={r.title} className="grid [grid-template-columns:34px_1fr] gap-[14px] items-start">
              <span className="grid place-items-center size-[34px] rounded-full text-[17px] font-[900] [background:linear-gradient(#8fd3ff,#3f9bff)] [color:#04162e] [box-shadow:0_3px_0_#1b4f94]">{i + 1}</span>
              <div>
                <b className="block [font:800_17px/1.25_system-ui,sans-serif]">{r.title}</b>
                <p className="m-[4px_0_0] text-[16px] [line-height:1.55] [color:#dbeaf9]">{r.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-[20px] rounded-[16px] p-[14px_16px] [background:rgba(0,0,0,0.35)] [box-shadow:inset_0_0_0_1.5px_rgba(70,150,255,0.35)]">
          <b className="block mb-[10px] text-[13px] [letter-spacing:0.16em] uppercase [color:#8cc8ff]">Die Flotte</b>
          <div className="grid gap-[7px]">
            {seeschlacht.SHIP_LENGTHS.map((len, i) => (
              <div key={i} className="grid [grid-template-columns:116px_1fr] items-center gap-[10px] text-[15px] font-[700]">
                <span>{seeschlacht.SHIP_NAMES[i]}</span>
                <span className="flex gap-[3px]">
                  {Array.from({ length: len }, (_, k) => (
                    <i key={k} className="h-[14px] w-[26px] rounded-[4px] [background:linear-gradient(#8fd3ff,#3f9bff)]" />
                  ))}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-[14px] rounded-[16px] p-[14px_16px] [background:rgba(0,0,0,0.35)] [box-shadow:inset_0_0_0_1.5px_rgba(70,150,255,0.35)]">
          <b className="block mb-[10px] text-[13px] [letter-spacing:0.16em] uppercase [color:#8cc8ff]">Steuerung</b>
          <dl className="m-0 grid [grid-template-columns:auto_1fr] items-center gap-[9px_14px] text-[15px] [color:#eef6ff]">
            {[
              [HAS_KEYS ? 'Klick' : 'Tippen', 'Schiff wählen, ziehen, Feld beschießen'],
              [HAS_KEYS ? 'Maus ziehen' : 'Wischen', 'Kamera neigen'],
              ...(HAS_KEYS ? [['R', 'Gewähltes Schiff drehen']] : []),
            ].map(([key, what]) => (
              <div key={key} className="contents">
                <dt className="justify-self-start rounded-[8px] p-[3px_10px] text-[13px] font-[800] whitespace-nowrap [color:#031a33] [background:#8cc8ff] [box-shadow:0_2px_0_#1f5fa8]">{key}</dt>
                <dd className="m-0 font-[600]">{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </motion.div>
    </motion.div>
  );
}
