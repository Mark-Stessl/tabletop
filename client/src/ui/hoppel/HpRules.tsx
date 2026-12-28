// Hoppelstumpf rulebook, from the "Regeln" button.

import { Fragment } from 'react';
import { motion } from 'motion/react';
import { hoppel } from '@tabletop/shared';
import { XIcon, RULES_CARD, RULES_VEIL } from '../common';
import { cardUrl } from '../../scene/hoppel/cardArt';
import { goalWord, hpMap, theGoal } from '../../scene/hoppel/hpMap';

const rules = (): { card?: hoppel.HpCard; title: string; text: string }[] => {
  const stream = hpMap() === 'bach';
  const gorge = hpMap() === 'schlucht';
  const hole = stream ? 'einem Strudel' : gorge ? 'einer offenen Falltür' : 'einem offenen Loch';
  return [
    { title: 'Ziel', text: stream ? 'Bring als Erster einen Hasen den Bach entlang bis zum Glücksklee in der Mitte.' : gorge ? 'Bring als Erster einen Hasen über die Hängebrücken bis zur goldenen Eichel auf dem höchsten Felsen.' : 'Bring als Erster einen Hasen ganz nach oben zur goldenen Eichel.' },
    { card: 'hop1', title: '1, 2 oder 3 Hopser', text: `Zieh eine Karte und hoppel mit einem deiner Hasen so viele Felder den Pfad hinauf. Besetzte Felder werden übersprungen und nicht mitgezählt. ${hoppel.DECK_MIX.hop1 + hoppel.DECK_MIX.hop2 + hoppel.DECK_MIX.hop3} Hopser-Karten sind im Stapel.` },
    { card: 'turn', title: `${goalWord()} dreht!`, text: `Dreh ${theGoal()} ein Stück weiter – klick auf ${theGoal()} oder drück die Leertaste. Dabei ${stream ? 'tauchen Seerosenblätter unter und wieder auf' : gorge ? 'gehen Falltüren in den Brücken auf und zu' : 'klappen Rindenstücke auf und zu'} – sitzt ein Hase auf ${hole}, plumpst er hinein und ist aus dem Spiel.` },
    { title: stream ? 'Strudel' : gorge ? 'Falltüren' : 'Offene Löcher', text: `Landet ein Hase auf ${hole}, fällt er sofort hinein. Beim Zielen zeigt dir ein roter Ring, dass es gefährlich wird.` },
    { title: 'Raus', text: 'Wer keinen Hasen mehr hat, ist raus. Bleibt nur einer übrig, gewinnt er.' },
  ];
};

export function HpRules({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="hp-rules-veil" {...RULES_VEIL} onClick={onClose}>
      <motion.div
        className="hp-rules hp-stump"
        role="dialog"
        aria-label="Regeln"
        {...RULES_CARD}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative z-[1] max-h-[calc(100dvh_-_100px)] overflow-auto [&::-webkit-scrollbar-thumb]:[background:rgba(154,_79,_36,_0.4)_padding-box] [&::-webkit-scrollbar-track]:[margin:30px_0] p-[26px_28px_20px] [border:11px_solid_transparent] rounded-[46px] [background:var(--hp-rings)_padding-box,_var(--hp-barkface)_border-box] [box-shadow:inset_0_0_0_4px_#eab676,_inset_0_0_0_6px_#b8743c,_inset_0_0_34px_12px_rgba(160,_90,_30,_0.14)] [color:#4a2611]">
        <button
          className="absolute top-[16px] right-[16px] z-[2] grid [place-items:center] size-[34px] p-[0] rounded-[50%] [border:2px_solid_#6e3517] [background:var(--hp-grain),_linear-gradient(180deg,_var(--hp-wood),_var(--hp-wood-2))] [color:#4a2611] cursor-pointer [box-shadow:0_3px_0_var(--hp-bark-2)] [transition:transform_0.15s_var(--ease-out),_box-shadow_0.15s,_color_0.15s] hover:[background:#ef7a5e] hover:[color:#fff] active:[transform:translateY(3px)] active:[box-shadow:none] [&>svg]:size-[14px]"
          onClick={onClose}
          aria-label="Schließen"
        >
          <XIcon />
        </button>
        <h2 className="hp-rules__title m-[0_0_14px] !pr-[44px] [font:900_22px/1.2_system-ui,_sans-serif]">So spielt man Hoppelstumpf</h2>
        <ul className="hp-rules__list grid gap-[12px] m-[0] p-[0] [list-style:none]">
          {rules().map((r) => (
            <li key={r.title}>
              {r.card ? <img src={cardUrl(r.card)} alt="" className="w-[48px] rounded-[5px] [box-shadow:0_4px_10px_-4px_rgba(0,_0,_0,_0.4)]" /> : <span className="hp-rules__dot [justify-self:center] w-[16px] h-[16px] mt-[3px] rounded-[50%] [background:#e8b43a] [box-shadow:0_0_0_4px_rgba(232,_180,_58,_0.25)]" aria-hidden />}
              <div>
                <b>{r.title}</b>
                <p>{r.text}</p>
              </div>
            </li>
          ))}
        </ul>
        {/* the keys as their own card, readable like the rules above */}
        <div className="mt-[12px] rounded-[14px] p-[12px_14px] [background:rgba(255,_248,_232,_0.65)]">
          <b className="block mb-[8px] text-[14px] [color:#4a2611]">Steuerung</b>
          <dl className="m-[0] grid [grid-template-columns:auto_1fr] items-center gap-[8px_12px] text-[14px] [color:#6b3d1f]">
            {[
              ['Leertaste', `Karte ziehen oder ${goalWord()} drehen`],
              ['1 – 4', 'Hase wählen'],
              ['Maus ziehen', 'Tisch drehen'],
            ].map(([key, what]) => (
              <Fragment key={key}>
                <dt className="justify-self-start rounded-[8px] p-[3px_9px] text-[12px] font-[800] whitespace-nowrap [color:#4a2611] [border:2px_solid_#6e3517] [background:var(--hp-grain),_linear-gradient(180deg,_var(--hp-wood),_var(--hp-wood-2))] [box-shadow:0_2px_0_var(--hp-bark-2)]">{key}</dt>
                <dd className="m-[0] font-[600]">{what}</dd>
              </Fragment>
            ))}
          </dl>
        </div>
        </div>
        <StumpSide />
      </motion.div>
    </motion.div>
  );
}

/** the bark side of the stump under the cut top, with roots and a bit of moss */
export function StumpSide() {
  return (
    <div className="hp-stump__side relative h-[62px] m-[-32px_18px_0]" aria-hidden>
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
