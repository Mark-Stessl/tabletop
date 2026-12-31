// Hoppelstumpf rulebook, from the "Regeln" button.

import { Fragment } from 'react';
import { motion } from 'motion/react';
import { hoppel } from '@tabletop/shared';
import { XIcon, RULES_CARD, RULES_VEIL } from '../common';
import { cardUrl } from '../../scene/hoppel/cardArt';
import { cardHelp, cardTitle, RabbitFace, SKILLS } from './HpSkills';
import { goalWord, hpMap, theGoal } from '../../scene/hoppel/hpMap';

/** the words of the map: goal, holes, and what the acorn moves */
const words = () => {
  const stream = hpMap() === 'bach';
  const gorge = hpMap() === 'schlucht';
  return {
    goal: stream ? 'Bring als Erster einen Hasen den Bach entlang bis zum Glücksklee in der Mitte.' : gorge ? 'Bring als Erster einen Hasen über die Hängebrücken bis zur goldenen Eichel auf dem höchsten Felsen.' : 'Bring als Erster einen Hasen ganz nach oben zur goldenen Eichel.',
    hole: stream ? 'einem Strudel' : gorge ? 'einer offenen Falltür' : 'einem offenen Loch',
    moves: stream ? 'tauchen Seerosenblätter unter und wieder auf' : gorge ? 'gehen Falltüren in den Brücken auf und zu' : 'klappen Rindenstücke auf und zu',
  };
};
const HOPS: hoppel.HpCard[] = ['hop1', 'hop2', 'hop3'];
const SPECIALS: hoppel.HpCard[] = ['carrot', 'pair', 'plank', 'rewind', 'push', 'rope'];
const PIC = 'w-[74px] flex-none rounded-[8px] [border:2px_solid_#fffaf1] [box-shadow:0_4px_10px_-4px_rgba(0,_0,_0,_0.5)]';
const BOX = 'flex items-center gap-[12px] rounded-[16px] p-[10px_12px] [background:rgba(255,_248,_232,_0.7)]';
const HEAD = 'm-[20px_0_9px] [font:900_18px/1.2_system-ui,_sans-serif]';
const TEXT = 'm-[3px_0_0] [font:500_15px/1.4_system-ui,_sans-serif] [color:#5e371c]';
const count = (n: number) => <small className="ml-[6px] whitespace-nowrap [font:800_12px/1_system-ui,_sans-serif] [color:#9a4f24]">{n}× im Stapel</small>;

export function HpRules({ onClose }: { onClose: () => void }) {
  const w = words();
  return (
    <motion.div className="hp-rules-veil" {...RULES_VEIL} onClick={onClose}>
      <motion.div
        className="hp-rules hp-stump"
        role="dialog"
        aria-label="Regeln"
        style={{ width: 'min(860px, 100%)' }}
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
        <p className="m-[0] [font:600_16px/1.45_system-ui,_sans-serif] [color:#5e371c]">
          {w.goal} Wer dran ist, zieht eine Karte und macht, was darauf steht. Verliert jemand alle Hasen, ist er raus. Bleibt nur einer übrig, gewinnt er.
        </p>

        <h3 className={HEAD}>Sechs Hasen, vier kommen mit</h3>
        <p className={`${TEXT} !m-[0_0_9px]`}>Vor jeder Partie wählt jeder sein Team aus vier verschiedenen Hasen. Danach wird gewürfelt, wer anfängt.</p>
        <ul className="grid [grid-template-columns:1fr_1fr] max-[720px]:[grid-template-columns:1fr] gap-[9px] m-[0] p-[0] [list-style:none]">
          {SKILLS.map((k, i) => (
            <li key={k.name} className={BOX}>
              <span className="grid [place-items:center] flex-none size-[74px] rounded-[50%] [background:#f3d29b] [box-shadow:inset_0_-4px_0_rgba(110,_53,_23,_0.15)]">
                <RabbitFace skill={i} size={62} />
              </span>
              <div>
                <b className="[font:900_16px/1.2_system-ui,_sans-serif]">{k.name}</b>
                <p className={TEXT}>{k.text}</p>
              </div>
            </li>
          ))}
        </ul>

        <ul className="grid gap-[9px] m-[9px_0_0] p-[0] [list-style:none]">
          <li className={BOX}>
            <span className="flex-none"><RabbitFace skill={hoppel.TRAPPER} size={48} /></span>
            <p className={`${TEXT} !m-[0]`}>
              <b>Falle legen:</b> Steht der Fallensteller auf dem Pfad, darfst du vor dem Ziehen seine Falle hinter ihn, unter ihn oder vor ihn legen. Die anderen erfahren nichts davon, bis jemand hineintappt, und deine eigenen Hasen lösen sie nicht aus. Vom Pfad auf die Wiese wirft sie niemanden zurück. Holst du ihn mit dem Seil zurück, hat er eine neue.
            </p>
          </li>
          <li className={BOX}>
            <span className="flex-none"><RabbitFace skill={hoppel.TURNER} size={48} /></span>
            <p className={`${TEXT} !m-[0]`}>
              <b>{goalWord()} drehen:</b> In deiner 3., 6., 9. Runde und so weiter darfst du vor dem Ziehen einmal drehen, solange der Eicheldreher noch im Spiel ist. Du musst nicht, aber aufsparen geht nicht.
            </p>
          </li>
        </ul>

        <h3 className={HEAD}>Hoppeln und drehen</h3>
        <ul className="grid gap-[9px] m-[0] p-[0] [list-style:none]">
          <li className={BOX}>
            <span className="flex flex-none">
              {HOPS.map((h, i) => (
                <img key={h} src={cardUrl(h)} alt="" className={`${PIC} ${i ? '-ml-[34px]' : ''}`} />
              ))}
            </span>
            <div>
              <b className="[font:900_16px/1.2_system-ui,_sans-serif]">1, 2 oder 3 Hopser{count(HOPS.reduce((n, h) => n + hoppel.DECK_MIX[h], 0))}</b>
              <p className={TEXT}>Hoppel mit einem deiner Hasen so viele Felder den Pfad hinauf. Besetzte Felder werden übersprungen und nicht mitgezählt.</p>
            </div>
          </li>
          <li className={BOX}>
            <img src={cardUrl('turn')} alt="" className={PIC} />
            <div>
              <b className="[font:900_16px/1.2_system-ui,_sans-serif]">{goalWord()} dreht!{count(hoppel.DECK_MIX.turn)}</b>
              <p className={TEXT}>
                Klick auf {theGoal()} oder drück die Leertaste. Dabei {w.moves}. Wer auf {w.hole} sitzt oder landet, plumpst hinein und ist weg. Ein roter Ring warnt dich davor.
              </p>
            </div>
          </li>
        </ul>

        <h3 className={HEAD}>Besondere Karten</h3>
        <ul className="grid [grid-template-columns:1fr_1fr] max-[720px]:[grid-template-columns:1fr] gap-[9px] m-[0] p-[0] [list-style:none]">
          {SPECIALS.map((k) => (
            <li key={k} className={BOX}>
              <img src={cardUrl(k)} alt="" className={PIC} />
              <div>
                <b className="[font:900_16px/1.2_system-ui,_sans-serif]">{cardTitle(k)}{count(hoppel.DECK_MIX[k])}</b>
                <p className={TEXT}>
                  {cardHelp(k)}
                  {k === 'push' && ' Fremde Hasen kannst du nicht ins Ziel schieben.'}
                  {k === 'rope' && ' Ist keiner gefallen, hoppelst du 1 Feld.'}
                </p>
              </div>
            </li>
          ))}
        </ul>
        {/* the keys as their own card, readable like the rules above */}
        <div className="mt-[20px] rounded-[14px] p-[12px_14px] [background:rgba(255,_248,_232,_0.65)]">
          <b className="block mb-[8px] text-[14px] [color:#4a2611]">Steuerung</b>
          <dl className="m-[0] grid [grid-template-columns:auto_1fr] items-center gap-[8px_12px] text-[14px] [color:#6b3d1f]">
            {[
              ['Leertaste', `Karte ziehen oder ${goalWord()} drehen`],
              ['1 – 4', 'Hase wählen, danach sein Feld'],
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
