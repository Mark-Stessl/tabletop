// Farbblitz rulebook: shown once when a game starts (per room and mode) and from the "Regeln" button.

import { motion } from 'motion/react';
import type { farbblitz } from '@tabletop/shared';
import { EASE_OUT, XIcon } from '../common';

interface Rule {
  tag: string;
  tone?: 'hot' | 'wild';
  title: string;
  text: string;
}

const BASICS: Rule[] = [
  { tag: '7', title: 'Ziel', text: 'Werd als Erster alle Karten los. Jeder startet mit 7.' },
  { tag: '=', title: 'Ablegen', text: 'Leg eine Karte mit gleicher Farbe oder gleicher Zahl bzw. gleichem Symbol. Farbwahl-Karten passen immer.' },
  { tag: '⚡', title: 'Farbblitz! rufen', text: 'Hast du nur noch zwei Karten oder weniger, ruf „Farbblitz!“. Vergisst du es bei der letzten Karte, kann dich jemand erwischen: +2 für dich.' },
];

const CLASSIC: Rule[] = [
  { tag: '↓', title: 'Ziehen', text: 'Kannst oder willst du nicht legen, zieh eine Karte. Passt sie, darfst du sie legen – sonst ist der Nächste dran.' },
  { tag: '+2', tone: 'hot', title: '+2 und +4', text: 'Der Nächste muss ziehen. Stapeln geht: +2 auf +2, +4 auf +4. Wer am Ende zieht, nimmt alles und darf danach noch eine passende Karte legen.' },
  { tag: '⊘', title: 'Aussetzen', text: 'Der Nächste ist nicht dran.' },
  { tag: '⇄', title: 'Richtungswechsel', text: 'Die Spielrichtung dreht sich um. Zu zweit wirkt er wie Aussetzen.' },
  { tag: '★', tone: 'wild', title: 'Farbwahl', text: 'Passt immer, du bestimmst die neue Farbe. Die +4 kann das auch.' },
];

const HARSH: Rule[] = [
  { tag: '↓', title: 'Ziehen bis es passt', text: 'Kannst du nicht legen, ziehst du so lange, bis eine passende Karte kommt. Die darfst du legen oder behalten.' },
  { tag: '+10', tone: 'hot', title: '+2, +4, +6, +10', text: 'Stapeln mit gleich viel oder mehr (+2 → +4 → +6 → +10). Wer zieht, nimmt alles – und darf danach noch eine passende Karte legen.' },
  { tag: '⇄+4', tone: 'hot', title: 'Umkehr +4', text: 'Dreht die Richtung um, und der Spieler in der neuen Richtung zieht 4.' },
  { tag: '⊘⊘', title: 'Alle aussetzen', text: 'Alle anderen setzen aus – du bist gleich nochmal dran.' },
  { tag: '▼', title: 'Alles ablegen', text: 'Wirf mit der Karte alle anderen Karten dieser Farbe aus deiner Hand ab.' },
  { tag: '◔', tone: 'wild', title: 'Farbroulette', text: 'Der Nächste nennt eine Farbe und zieht, bis sie kommt. Die Farbe gilt danach.' },
  { tag: '7', title: 'Tauschen', text: 'Wer eine 7 legt, tauscht seine ganze Hand mit einem Mitspieler seiner Wahl.' },
  { tag: '0', title: 'Weitergeben', text: 'Eine 0 schickt alle Hände einen Platz weiter in Spielrichtung.' },
  { tag: '25', tone: 'hot', title: 'Gnadenlos raus', text: 'Wer 25 Karten oder mehr hat, ist raus. Gewonnen hat, wer zuerst leer ist – oder als Letzter übrig bleibt.' },
];

interface Props {
  mode: farbblitz.FbMode;
  hints: boolean;
  onHints: (on: boolean) => void;
  onClose: () => void;
}

export function FbRules({ mode, hints, onHints, onClose }: Props) {
  const harsh = mode === 'gnadenlos';
  const rules = [...BASICS, ...(harsh ? HARSH : CLASSIC)];
  return (
    <motion.div className="fb-rules-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="fb-rules glass"
        data-mode={mode}
        role="dialog"
        aria-modal
        aria-label="Spielregeln"
        initial={{ y: 18, scale: 0.96 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 10, scale: 0.97 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="icon-btn fb-rules__x" onClick={onClose} aria-label="Schließen">
          <XIcon />
        </button>
        <p className="eyebrow">Farbblitz · Regeln</p>
        <h2 className="fb-rules__title">{harsh ? 'Gnadenlos' : 'Klassisch'}</h2>
        <ul className="fb-rules__list">
          {rules.map((r, i) => (
            <motion.li
              key={r.title}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 + i * 0.03, duration: 0.25, ease: EASE_OUT }}
            >
              <span className="fb-rules__tag" data-tone={r.tone}>
                {r.tag}
              </span>
              <span>
                <b>{r.title}</b> {r.text}
              </span>
            </motion.li>
          ))}
        </ul>
        <label className="fb-rules__hints">
          <input type="checkbox" checked={hints} onChange={(e) => onHints(e.target.checked)} />
          <span className="fb-rules__switch" aria-hidden />
          Hinweise am unteren Rand anzeigen
        </label>
        <button className="btn btn--primary fb-rules__go" onClick={onClose} autoFocus>
          Los geht’s
        </button>
      </motion.div>
    </motion.div>
  );
}
