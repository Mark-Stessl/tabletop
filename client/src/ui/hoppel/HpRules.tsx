// Hoppelstumpf rulebook, from the "Regeln" button.

import { motion } from 'motion/react';
import { hoppel } from '@tabletop/shared';
import { EASE_OUT, XIcon } from '../common';
import { cardUrl } from '../../scene/hoppel/cardArt';

const RULES: { card?: hoppel.HpCard; title: string; text: string }[] = [
  { title: 'Ziel', text: 'Bring als Erster einen Hasen ganz nach oben zur goldenen Eichel.' },
  { card: 'hop1', title: '1, 2 oder 3 Hopser', text: `Zieh eine Karte und hoppel mit einem deiner Hasen so viele Felder den Pfad hinauf. Besetzte Felder werden übersprungen und nicht mitgezählt. ${hoppel.DECK_MIX.hop1 + hoppel.DECK_MIX.hop2 + hoppel.DECK_MIX.hop3} Hopser-Karten sind im Stapel.` },
  { card: 'turn', title: 'Eichel dreht!', text: 'Dreh die Eichel ein Stück weiter – klick sie an oder drück die Leertaste. Dabei klappen Rindenstücke auf und zu – sitzt ein Hase auf einem offenen Loch, plumpst er hinein und ist aus dem Spiel.' },
  { title: 'Offene Löcher', text: 'Landet ein Hase auf einem offenen Loch, fällt er sofort hinein. Beim Zielen zeigt dir ein roter Ring, dass es gefährlich wird.' },
  { title: 'Raus', text: 'Wer keinen Hasen mehr hat, ist raus. Bleibt nur einer übrig, gewinnt er.' },
];

export function HpRules({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="hp-rules-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="hp-rules hp-stump"
        role="dialog"
        aria-label="Regeln"
        initial={{ y: 24, scale: 0.95, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 12, scale: 0.97, opacity: 0, transition: { duration: 0.15 } }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hp-stump__top">
        <button className="icon-btn hp-rules__x" onClick={onClose} aria-label="Schließen">
          <XIcon />
        </button>
        <h2 className="hp-rules__title">So spielt man Hoppelstumpf</h2>
        <ul className="hp-rules__list">
          {RULES.map((r) => (
            <li key={r.title}>
              {r.card ? <img src={cardUrl(r.card)} alt="" className="hp-rules__card" /> : <span className="hp-rules__dot" aria-hidden />}
              <div>
                <b>{r.title}</b>
                <p>{r.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="hp-rules__keys">Leertaste: Karte ziehen / Eichel drehen · 1–4: Hase wählen · Maus ziehen: Tisch drehen</p>
        </div>
        <StumpSide />
      </motion.div>
    </motion.div>
  );
}

/** the bark side of the stump under the cut top, with roots and a bit of moss */
export function StumpSide() {
  return (
    <div className="hp-stump__side" aria-hidden>
      <svg viewBox="0 0 400 60" preserveAspectRatio="none">
        <path d="M0 0h400v30c-6 8-18 12-30 14 10 6 22 9 30 14H0c8-5 20-8 30-14-12-2-24-6-30-14z" fill="#6e3517" />
        <path d="M60 0v44M110 0v52M170 0v40M230 0v50M290 0v42M345 0v48" stroke="#4f260f" strokeWidth="5" strokeLinecap="round" opacity=".55" />
        <path d="M84 0v30M140 0v24M200 0v34M262 0v28M318 0v30" stroke="#9a5a2e" strokeWidth="3" strokeLinecap="round" opacity=".5" />
        <path d="M18 60c6-10 18-14 30-10 4-8 16-10 22-2 8-4 16 0 18 12z" fill="#4f8a3e" />
        <path d="M318 60c4-8 14-12 24-8 6-8 18-6 22 2 8-2 14 2 14 6z" fill="#5e9a48" />
      </svg>
    </div>
  );
}
