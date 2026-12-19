// Eichhörnchenalarm rulebook, from the "Regeln" button: an open book, two pages (one page at a time on a phone).

import { useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { HAS_KEYS, RULES_CARD, RULES_VEIL, XIcon } from '../common';
import { EC_TINTS } from './ecStyle';

const Step = ({ n, children }: { n: number; children: ReactNode }) => (
  <div className="grid [grid-template-columns:32px_1fr] gap-[10px] items-start">
    <b className="grid place-items-center size-[30px] rounded-full [background:#6a3a1c] [color:#fff0cf] [font:900_15px/1_Georgia,serif] [box-shadow:0_2px_0_#3a2010]">{n}</b>
    <span className="[font:600_14px/1.45_Georgia,serif]">{children}</span>
  </div>
);
const B = ({ children }: { children: ReactNode }) => <b className="font-[900] [color:#6a3a1c]">{children}</b>;

const PAGES: ReactNode[] = [
  <div key="a" className="grid gap-[12px]">
    <h2 className="m-0 [font:900_22px/1.1_Georgia,serif] [color:#6a3a1c]">Ziel</h2>
    <p className="m-0 [font:600_14px/1.5_Georgia,serif]">
      Wer am Ende die <B>wenigsten</B> Eichhörnchen gesammelt hat, gewinnt.
    </p>
    <div className="flex gap-[8px]" aria-label="Rot, Blau, Orange">
      {EC_TINTS.map((t) => (
        <i key={t.face} className="size-[28px] rounded-[8px] [box-shadow:inset_0_-3px_0_rgba(0,0,0,0.25)]" style={{ background: t.face }} />
      ))}
    </div>
    <p className="m-0 [font:600_14px/1.5_Georgia,serif]">Die Eiche hat Äste in drei Farben: auf jeder Ebene zwei von jeder.</p>
    <h2 className="m-[6px_0_0] [font:900_22px/1.1_Georgia,serif] [color:#6a3a1c]">Dein Zug</h2>
    <Step n={1}>
      <B>Würfeln.</B> Klick auf den Würfel. Er zeigt eine Astfarbe.
    </Step>
    <Step n={2}>
      <B>Ziehen.</B> Zieh einen Ast dieser Farbe auf der höchsten Ebene, auf der es noch einen gibt.
    </Step>
    <Step n={3}>
      <B>Aussetzen,</B> wenn es die Farbe nicht mehr gibt.
    </Step>
  </div>,
  <div key="b" className="grid gap-[12px]">
    <h2 className="m-0 [font:900_22px/1.1_Georgia,serif] [color:#6a3a1c]">Abstürze</h2>
    <p className="m-0 [font:600_14px/1.5_Georgia,serif]">
      Jedes Eichhörnchen, das bis auf den Boden fällt, kommt zu <B>dir</B>. Was im Baum hängen bleibt, zählt nicht. Ein Ast kann mehrere Tiere mitreißen!
    </p>
    <h2 className="m-[6px_0_0] [font:900_22px/1.1_Georgia,serif] [color:#6a3a1c]">Ende</h2>
    <p className="m-0 [font:600_14px/1.5_Georgia,serif]">Fällt das letzte Eichhörnchen, ist die Runde vorbei. Wer die wenigsten hat, gewinnt. Bei Gleichstand gewinnen alle.</p>
    <h2 className="m-[6px_0_0] [font:900_22px/1.1_Georgia,serif] [color:#6a3a1c]">Steuerung</h2>
    <dl className="m-0 grid [grid-template-columns:auto_1fr] items-center gap-[8px_12px] text-[14px]">
      {[
        [HAS_KEYS ? 'Klick' : 'Tippen', 'Würfel oder Ast'],
        [HAS_KEYS ? 'Maus ziehen' : 'Wischen', 'Baum drehen'],
        [HAS_KEYS ? 'Mausrad' : 'Zwei Finger', 'Zoomen'],
      ].map(([key, what]) => (
        <div key={key} className="contents">
          <dt className="justify-self-start rounded-[8px] p-[3px_9px] text-[12px] font-[800] whitespace-nowrap [color:#fff0cf] [background:#6a3a1c] [box-shadow:0_2px_0_#3a2010]">{key}</dt>
          <dd className="m-0 [font:600_14px/1.3_Georgia,serif]">{what}</dd>
        </div>
      ))}
    </dl>
  </div>,
];

export function EcRules({ onClose }: { onClose: () => void }) {
  const [page, setPage] = useState(0);
  const PAGE = 'p-[22px_24px] min-h-[330px] [background:repeating-linear-gradient(transparent_0_27px,rgba(138,90,50,0.08)_27px_28px)] max-[640px]:min-h-[0]';
  return (
    <motion.div className="absolute inset-0 z-[70] grid place-items-center p-[16px] [background:rgba(11,23,15,0.72)]" {...RULES_VEIL} onClick={onClose}>
      <motion.div className="relative w-[min(660px,100%)] max-h-[calc(100dvh_-_32px)] overflow-auto" role="dialog" aria-label="Regeln" {...RULES_CARD} onClick={(e) => e.stopPropagation()}>
        <div className="relative grid [grid-template-columns:1fr_1fr] rounded-[8px_14px_14px_8px] [background:#f3e3bd] [color:#432617] [box-shadow:0_0_0_6px_#6a3a1c,0_0_0_8px_#3a2010,0_30px_50px_rgba(0,0,0,0.65)] max-[640px]:[grid-template-columns:1fr]">
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-[30px] -ml-[15px] z-[2] [background:linear-gradient(90deg,transparent,rgba(74,42,16,0.2)_45%,rgba(74,42,16,0.33)_50%,rgba(74,42,16,0.2)_55%,transparent)] max-[640px]:hidden" />
          <button className="absolute top-[10px] right-[10px] z-[3] grid place-items-center size-[32px] p-0 rounded-full cursor-pointer [border:1.5px_solid_#6a3a1c] [background:#f3e3bd] [color:#6a3a1c] active:[transform:scale(0.92)]" onClick={onClose} aria-label="Schließen">
            <XIcon />
          </button>
          <div className={`${PAGE} max-[640px]:hidden`}>{PAGES[0]}</div>
          <div className={`${PAGE} max-[640px]:hidden`}>{PAGES[1]}</div>
          <div className={`${PAGE} hidden max-[640px]:block`}>{PAGES[page]}</div>
        </div>
        <div className="mt-[12px] hidden justify-center gap-[6px] max-[640px]:flex">
          {['Ablauf', 'Abstürze & Ende'].map((t, i) => (
            <button key={t} className="cursor-pointer rounded-full p-[7px_14px] [font:800_12px/1_system-ui,sans-serif] [border:0] aria-pressed:[background:#e9c796] aria-pressed:[color:#3a2210] [background:rgba(0,0,0,0.3)] [color:#f3e3bd]" aria-pressed={page === i} onClick={() => setPage(i)}>
              {t}
            </button>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}
