// Zinnenwacht rulebook, from the "Regeln" button.

import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { HAS_KEYS, RULES_CARD, RULES_VEIL, XIcon } from '../common';

const G = '#3d5a35';
const STONE = '#2b2f33';
const dot = (x: number, y: number, fill = STONE, r = 5) => <circle cx={x} cy={y} r={r} fill={fill} stroke="#cdb88a" strokeWidth="1.5" />;
const Frame = ({ children, bg = G }: { children: ReactNode; bg?: string }) => (
  <svg viewBox="0 0 60 44" width="74" className="flex-none rounded-[6px] [box-shadow:0_0_0_2px_#14171a,0_0_0_3px_#6c747c]" aria-hidden>
    <rect width="60" height="44" fill={bg} />
    {children}
  </svg>
);
const Knight = ({ x, y, c }: { x: number; y: number; c: string }) => (
  <g>
    <ellipse cx={x} cy={y + 5} rx="5" ry="2" fill="#0006" />
    <path d={`M${x - 4} ${y + 4}v-6a4 4 0 0 1 8 0v6z`} fill={c} stroke="#fff" strokeWidth="1" />
    <circle cx={x} cy={y - 5} r="3" fill="#dfe3e6" />
  </g>
);
const Pip = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="2.4" fill="#222" />;

const RULES: { title: string; text: string; art: ReactNode }[] = [
  {
    title: 'Ziel: das Burgtor',
    text: 'Wer zuerst einen Ritter genau auf das goldene Feld am Burgtor bringt, gewinnt.',
    art: (
      <Frame>
        <path d="M6 38Q30 34 54 38" stroke="#cdb88a" strokeWidth="3" fill="none" />
        <path d="M8 36Q22 22 30 14" stroke="#fff" strokeWidth="1.6" strokeDasharray="3 3" fill="none" />
        <rect x="22" y="3" width="16" height="9" fill="#8a929a" />
        <circle cx="30" cy="14" r="5" fill="#ffd34a" stroke="#fff" strokeWidth="1.5" />
        <Knight x={9} y={34} c="#d23d39" />
      </Frame>
    ),
  },
  {
    title: 'Würfeln und ziehen',
    text: 'Der Wurf sagt genau, wie viele Schritte du gehst. Du wählst, welcher deiner Ritter zieht. Vom Hof aus zählt der erste dunkle Stein vor dem Wappen als Schritt eins.',
    art: (
      <Frame bg="#23272b">
        <rect x="6" y="8" width="28" height="28" rx="6" fill="#dfe3e6" />
        <Pip x={14} y={16} />
        <Pip x={26} y={16} />
        <Pip x={14} y={28} />
        <Pip x={26} y={28} />
        <path d="M40 22h12m-4-4 4 4-4 4" stroke="#c7ccd1" strokeWidth="2.4" fill="none" />
      </Frame>
    ),
  },
  {
    title: 'Abbiegen erlaubt',
    text: 'Du darfst an Kreuzungen die Richtung wechseln und nutzt den ganzen Wurf. Keinen Stein darfst du im selben Zug zweimal betreten.',
    art: (
      <Frame>
        <path d="M10 32L26 22M26 22L42 12M26 22L42 32" stroke="#cdb88a" strokeWidth="2.4" />
        {dot(10, 32)}
        {dot(26, 22)}
        {dot(42, 12, '#ffd34a')}
        {dot(42, 32)}
      </Frame>
    ),
  },
  {
    title: 'Begegnungen',
    text: 'Über Ritter darfst du hinwegziehen, auf deinen eigenen aber nicht landen. Landest du bei einem fremden Ritter, muss er zurück an seinen Hof.',
    art: (
      <Frame>
        <path d="M8 22h44" stroke="#cdb88a" strokeWidth="2.4" />
        <Knight x={12} y={20} c="#d23d39" />
        <Knight x={46} y={20} c="#297ccc" />
        <path d="M46 8q-6-8-14-2M32 6l2-4m-2 4 4 1" stroke="#fff" strokeWidth="1.6" fill="none" />
        <path d="M50 36h-18m4-3-4 3 4 3" stroke="#aab0b6" strokeWidth="1.6" fill="none" />
      </Frame>
    ),
  },
  {
    title: 'Barrikaden',
    text: 'Keiner kann sie überspringen. Erreichst du eine genau, nimmst du sie auf und setzt sie auf einen freien Stein oberhalb der untersten Wegreihe. Das Burgtor bleibt frei.',
    art: (
      <Frame>
        <path d="M6 30h48" stroke="#cdb88a" strokeWidth="2.4" />
        <rect x="24" y="16" width="14" height="14" rx="2" fill="#8a2f22" stroke="#e7c27a" strokeWidth="1.5" />
        <path d="M26 18l10 10M36 18L26 28" stroke="#e7c27a" strokeWidth="2" />
        <Knight x={11} y={28} c="#d23d39" />
        <path d="M46 8v10m-4-4 4 4 4-4" stroke="#fff" strokeWidth="1.6" fill="none" />
      </Frame>
    ),
  },
  {
    title: 'Wachwechsel',
    text: 'Auch nach einer Sechs ist der Nächste dran. Gibt es keinen Weg, wird dein Zug übersprungen.',
    art: (
      <Frame bg="#23272b">
        <Knight x={14} y={24} c="#d23d39" />
        <path d="M24 22h12m-4-4 4 4-4 4" stroke="#c7ccd1" strokeWidth="2.4" fill="none" />
        <Knight x={46} y={24} c="#297ccc" />
      </Frame>
    ),
  },
];

export function ZwRules({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="absolute inset-0 z-[70] grid place-items-center p-[16px] [background:rgba(4,6,8,0.72)]" {...RULES_VEIL} onClick={onClose}>
      <motion.div
        className="relative w-[min(500px,100%)] max-h-[calc(100dvh_-_40px)] overflow-auto p-[34px_28px_22px] rounded-[6px] [border:3px_solid_#8a929a] [background-color:#2b2f33] [background-image:repeating-linear-gradient(0deg,transparent_0_24px,rgba(0,0,0,0.3)_24px_26px),repeating-linear-gradient(90deg,transparent_0_52px,rgba(0,0,0,0.18)_52px_54px)] [box-shadow:0_0_0_3px_#14171a,inset_0_0_40px_#000a,0_18px_40px_#000c] [color:#e6e2d6]"
        role="dialog"
        aria-label="Regeln"
        {...RULES_CARD}
        onClick={(e) => e.stopPropagation()}
      >
        {/* the battlements along the top edge */}
        <div aria-hidden className="absolute inset-x-0 top-0 h-[14px] [background:repeating-linear-gradient(90deg,#8a929a_0_18px,transparent_18px_30px)] [border-bottom:3px_solid_#8a929a]" />
        <button className="absolute top-[22px] right-[14px] grid place-items-center size-[34px] p-0 rounded-[10px] cursor-pointer [border:1.5px_solid_#8a929a] [background:#23272b] [color:#f0e6cf] active:scale-95" onClick={onClose} aria-label="Schließen">
          <XIcon />
        </button>
        <h2 className="m-[0_0_16px] pr-[44px] [font:900_24px/1.2_Georgia,serif] [letter-spacing:0.14em] uppercase [color:#eceef0] [text-shadow:0_2px_0_#000]">Chronik</h2>
        <ul className="grid gap-[10px] m-0 p-0 list-none">
          {RULES.map((r, i) => (
            <li key={r.title} className="flex items-center gap-[12px] p-[8px_10px] rounded-[8px] [background:rgba(0,0,0,0.3)]">
              {r.art}
              <div className="min-w-0">
                <b className="flex items-center gap-[8px] [font:800_15px/1.3_Georgia,serif] [color:#fff]">
                  <span className="grid place-items-center size-[22px] flex-none rounded-[3px_3px_10px_10px] [background:#c7ccd1] [color:#15181a] text-[12px]">{i + 1}</span>
                  {r.title}
                </b>
                <p className="m-[3px_0_0] text-[14px] [line-height:1.45]">{r.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-[14px] rounded-[12px] p-[12px_14px] [background:rgba(0,0,0,0.35)]">
          <b className="block mb-[8px] text-[14px] [color:#aab0b6]">Steuerung</b>
          <dl className="m-0 grid [grid-template-columns:auto_1fr] items-center gap-[8px_12px] text-[14px]">
            {[
              [HAS_KEYS ? 'Klick' : 'Tippen', 'Ritter wählen, dann das Ziel'],
              [HAS_KEYS ? 'Über ein Ziel fahren' : 'Ziel zweimal tippen', 'zeigt den Weg'],
              [HAS_KEYS ? 'Maus ziehen' : 'Wischen', 'Brett drehen'],
              [HAS_KEYS ? 'Mausrad' : 'Zwei Finger', 'Zoomen'],
            ].map(([key, what]) => (
              <div key={key} className="contents">
                <dt className="justify-self-start rounded-[6px] p-[3px_9px] text-[12px] font-[800] whitespace-nowrap [color:#15181a] [background:#aab0b6] [box-shadow:0_2px_0_#40454a]">{key}</dt>
                <dd className="m-0 font-[600]">{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </motion.div>
    </motion.div>
  );
}
