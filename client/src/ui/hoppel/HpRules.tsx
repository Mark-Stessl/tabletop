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
        className="hp-rules"
        role="dialog"
        aria-label="Regeln"
        initial={{ y: 24, scale: 0.95, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 12, scale: 0.97, opacity: 0, transition: { duration: 0.15 } }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
        onClick={(e) => e.stopPropagation()}
      >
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
      </motion.div>
    </motion.div>
  );
}
