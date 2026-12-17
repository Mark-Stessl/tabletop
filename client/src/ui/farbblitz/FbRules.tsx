// Farbblitz rulebook: shown once when a game starts (per room and mode) and from the "Regeln" button.

import { motion } from 'motion/react';
import type { farbblitz } from '@tabletop/shared';
import { EASE_OUT, XIcon, RULES_CARD, RULES_VEIL } from '../common';

interface Rule {
  tag: string;
  tone?: 'hot' | 'wild';
  title: string;
  text: string;
}

const BASICS: Rule[] = [
  { tag: '7', title: 'Ziel', text: 'Werd alle Karten los. Jeder startet mit 7. Wer die letzte Karte legt, ist fertig und bekommt Platz 1, 2, 3 …; die anderen spielen weiter, bis nur noch einer Karten hat.' },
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
  { tag: '◔', tone: 'wild', title: 'Farbroulette', text: 'Der Nächste nennt eine Farbe und zieht, bis sie kommt. Die Farbe gilt danach, und er darf gleich legen.' },
  { tag: '7', title: 'Tauschen', text: 'Wer eine 7 legt, tauscht seine ganze Hand mit einem Mitspieler seiner Wahl.' },
  { tag: '0', title: 'Weitergeben', text: 'Eine 0 schickt alle Hände einen Platz weiter in Spielrichtung.' },
  { tag: '25', tone: 'hot', title: 'Gnadenlos raus', text: 'Wer 25 Karten oder mehr hat, ist raus. Wer zuerst leer ist, wird Erster; wer als Letzter Karten hält, bleibt übrig.' },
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
    <motion.div className="fb-rules-veil" {...RULES_VEIL} onClick={onClose}>
      <motion.div
        className="fb-rules glass"
        data-mode={mode}
        role="dialog"
        aria-modal
        aria-label="Spielregeln"
        {...RULES_CARD}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="icon-btn fb-rules__x absolute top-[12px] right-[12px] z-[2] grid place-items-center !size-[38px] !p-0 !rounded-[11px] !rotate-[7deg] ![border:3px_solid_#1b1d2e] ![background:linear-gradient(180deg,#ff6b5e,#d8281d)] ![color:#fff] ![box-shadow:inset_0_0_0_2px_#fff6,0_4px_0_#1b1d2e] [transition:rotate_0.2s_ease] hover:!rotate-[-6deg] [&>svg]:![stroke-width:3.5]" onClick={onClose} aria-label="Schließen">
          <XIcon />
        </button>
        <p className="eyebrow">Farbblitz · Regeln</p>
        <h2 className="fb-rules__title m-[2px_0_14px] text-[30px] font-[900]">{harsh ? 'Gnadenlos' : 'Klassisch'}</h2>
        <ul className="fb-rules__list [list-style:none] m-[0_0_16px] p-[0] grid gap-[10px]">
          {rules.map((r, i) => (
            <motion.li
              key={r.title}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18 + i * 0.035, duration: 0.4, ease: EASE_OUT }}
            >
              <span className="fb-rules__tag grid [place-items:center] h-[40px] rounded-[10px] [background:rgba(255,_255,_255,_0.08)] [border:1px_solid_var(--line)] [color:var(--text,_#fff)] font-[900] text-[15px] data-[tone=hot]:[background:linear-gradient(180deg,_#ff5a4e,_#b8221a)] data-[tone=hot]:[border-color:transparent] data-[tone=hot]:[box-shadow:0_0_16px_-4px_rgba(255,_60,_40,_0.8)] data-[tone=wild]:[background:conic-gradient(#e0413a_0_25%,_#f2b51d_0_50%,_#2f9e5b_0_75%,_#2f6fd6_0)] data-[tone=wild]:[border-color:transparent] data-[tone=wild]:[text-shadow:0_1px_2px_#000]" data-tone={r.tone}>
                {r.tag}
              </span>
              <span>
                <b>{r.title}</b> {r.text}
              </span>
            </motion.li>
          ))}
        </ul>
        <label className="fb-rules__hints flex items-center gap-[10px] m-[0_0_12px] text-[14px] text-muted cursor-pointer select-none">
          <input type="checkbox" checked={hints} onChange={(e) => onHints(e.target.checked)} />
          <span className="fb-rules__switch relative w-[38px] h-[22px] [flex:none] rounded-[999px] [background:rgba(255,_255,_255,_0.14)] [transition:background_0.4s_cubic-bezier(0.65,_0,_0.35,_1)] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:w-[16px] after:h-[16px] after:rounded-[50%] after:[background:#fff8ec] after:[box-shadow:0_1px_4px_rgba(0,_0,_0,_0.35)] after:[transition:transform_0.4s_cubic-bezier(0.65,_0,_0.35,_1)]" aria-hidden />
          Hinweise am unteren Rand anzeigen
        </label>
        <button className="btn btn--primary fb-rules__go w-full" onClick={onClose} autoFocus>
          Los geht’s
        </button>
      </motion.div>
    </motion.div>
  );
}
