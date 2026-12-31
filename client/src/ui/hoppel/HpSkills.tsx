// The six rabbits and the cards in words and small pictures: used by the choice at the table, the
// player list and the rulebook.

import { hoppel } from '@tabletop/shared';
import { cardName } from '../../scene/hoppel/cardArt';
import { goalWord, hpMap, theGoal } from '../../scene/hoppel/hpMap';

export const SKILLS: { name: string; text: string }[] = [
  { name: 'Flitzer', text: 'Bei einer 1 darf er auch 2 Felder hoppeln.' },
  { name: 'Dicker', text: 'Beim ersten Loch hält er sich fest und fällt nicht. Das geht nur einmal.' },
  { name: 'Buddler', text: 'Fällt er, gräbt er sich beim nächsten wackligen Feld weiter unten wieder raus. Das geht nur einmal.' },
  { name: 'Frechdachs', text: 'Er springt nicht über fremde Hasen. Landet er auf einem, schubst er ihn 1 Feld zurück.' },
  { name: 'Fallensteller', text: 'Er legt einmal heimlich eine Falle. Wer darauf landet, muss 3 Felder zurück.' },
  { name: 'Eicheldreher', text: 'In jeder 3. Runde darf er vor dem Ziehen einmal drehen.' },
];
/** "Dein Dicker", "deinen Dicken" */
export const WHOM = ['Flitzer', 'Dicken', 'Buddler', 'Frechdachs', 'Fallensteller', 'Eicheldreher'];
export const once = (rabbit: number) => rabbit === hoppel.HEAVY || rabbit === hoppel.DIGGER || rabbit === hoppel.TRAPPER;

export const cardTitle = (card: hoppel.HpCard) => (card === 'turn' ? `${goalWord()} dreht!` : (cardName(card) ?? `${card.slice(3)} Hopser`));

/** what a special card does, in one line */
export function cardHelp(card: hoppel.HpCard): string {
  switch (card) {
    case 'carrot':
      return 'Hoppel mit einem Hasen 1, 2 oder 3 Felder, wie du willst.';
    case 'pair':
      return 'Zwei deiner Hasen hoppeln je 1 Feld.';
    case 'rewind':
      return `Dreh ${theGoal()} ein Stück zurück. Die ${hpMap() === 'bach' ? 'Strudel' : hpMap() === 'schlucht' ? 'Falltüren' : 'Löcher'} von vorhin gehen wieder auf.`;
    case 'plank':
      return 'Leg es auf ein wackliges Feld. Es hält zwei Drehungen aus, bei der dritten bricht es.';
    case 'push':
      return 'Schieb irgendeinen Hasen auf dem Pfad 1 Feld vor oder zurück, auch in ein Loch.';
    case 'rope':
      return 'Hol einen gefallenen Hasen zurück auf die Wiese.';
    default:
      return '';
  }
}

/** a rabbit's head with what it wears; `spent`: its one-time skill is gone */
export function RabbitFace({ skill, size = 32, spent = false }: { skill: number; size?: number; spent?: boolean }) {
  const line = { stroke: '#5a4a44', strokeWidth: 1.3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const fat = skill === hoppel.HEAVY;
  const ear = (x: number, turn: number) => (
    <g transform={`rotate(${turn} ${x} 13)`}>
      <ellipse cx={x} cy="7.2" rx="2.7" ry="6.4" fill="#f7f3ee" {...line} />
      <ellipse cx={x} cy="7.8" rx="1.2" ry="4.3" fill="#f0a3ad" />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      {ear(12, skill === hoppel.RASCAL ? -52 : skill === hoppel.RUNNER ? -30 : skill >= hoppel.TRAPPER ? -34 : -12)}
      {ear(20, skill === hoppel.RUNNER ? -14 : skill >= hoppel.TRAPPER ? 34 : 12)}
      <ellipse cx="16" cy="20.5" rx={fat ? 11.6 : 9.4} ry={fat ? 9.4 : 8.6} fill="#f7f3ee" {...line} />
      <ellipse cx={fat ? 7.8 : 9.4} cy="23" rx="1.9" ry="1.2" fill="#f4a3b0" />
      <ellipse cx={fat ? 24.2 : 22.6} cy="23" rx="1.9" ry="1.2" fill="#f4a3b0" />
      <ellipse cx="12.3" cy="20" rx="1.4" ry="1.9" fill="#2a2020" />
      {skill !== hoppel.RASCAL && <ellipse cx="19.7" cy="20" rx="1.4" ry="1.9" fill="#2a2020" />}
      <path d="M14.8 22.8h2.4L16 24.3Z" fill="#d8707f" />
      {skill === hoppel.RUNNER && (
        <>
          <path d="M7.4 15.6Q16 11.8 24.6 15.6L24.9 18Q16 14.4 7.1 18Z" fill="#ffc52e" {...line} strokeWidth={1} />
          <path d="M24.5 16.2l5-2-1.6 3.4 2 1.6-5.2-.8Z" fill="#ffc52e" {...line} strokeWidth={1} />
          <path d="M17 11.8l-3.2 3.6h2l-1 3 3.4-4h-2Z" fill="#e2402f" />
        </>
      )}
      {fat && !spent && (
        <g transform="rotate(38 23 27)">
          <path d="M20.6 24.6h5.2L23.2 33Z" fill="#f58a2c" {...line} strokeWidth={1} />
          <path d="M23.2 24.6v-4M22 24.6l-1.8-3M24.4 24.6l1.8-3" stroke="#4f9a37" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
      {skill === hoppel.DIGGER && (
        <>
          <path d="M7 16.4C7 10 11 7.6 16 7.6s9 2.4 9 8.8Z" fill="#f4b92c" {...line} />
          <path d="M5 16.6h22" stroke="#8a5a10" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="16" cy="12.4" r="2.7" fill={spent ? '#6b655a' : '#fff6bd'} {...line} strokeWidth={1.1} />
        </>
      )}
      {skill === hoppel.TRAPPER && (
        <>
          <path d="M9.2 15.6L11.2 7.4Q16 5.4 20.8 7.4L22.8 15.6Z" fill="#5c9450" {...line} />
          <path d="M9.6 13.6Q16 15.6 22.4 13.6L22.9 16H9.1Z" fill="#7a4a26" />
          <path d="M4.6 16.2Q16 19.4 27.4 16.2" stroke="#3f6b36" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M21 13.8Q21.4 7 25.4 4.4Q25.8 10 22.6 14Z" fill="#e2402f" {...line} strokeWidth={1} />
          {!spent && (
            <g transform="translate(24.4 26.4)">
              <path d="M0-5.6L1.6-3.5 4-4 3.5-1.6 5.6 0 3.5 1.6 4 4 1.6 3.5 0 5.6-1.6 3.5-4 4-3.5 1.6-5.6 0-3.5-1.6-4-4-1.6-3.5Z" fill="#aab3ba" {...line} strokeWidth={1} />
              <circle r="1.7" fill="#f58a2c" />
            </g>
          )}
        </>
      )}
      {skill === hoppel.TURNER && (
        <>
          <path d="M16 7.6Q16.2 5 18 3.6" stroke="#5a3a1c" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M6.8 16.2C6.8 10 11 7 16 7s9.2 3 9.2 9.2Z" fill="#8a5a2e" {...line} />
          <path d="M10.4 11.4l2 1.6 2-1.6 2 1.6 2-1.6 2 1.6 1.4-1.2" stroke="#c08c4c" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6.4 16.2h19.2" stroke="#a8743d" strokeWidth="2.8" strokeLinecap="round" />
          <g fill="none" stroke="#8a5a10" strokeWidth="3.4" strokeLinecap="round">
            <path d="M23.4 30.2V25.4" />
            <circle cx="21.4" cy="23.4" r="1.7" />
            <circle cx="25.4" cy="23.4" r="1.7" />
          </g>
          <g fill="none" stroke="#ffc52e" strokeWidth="1.7" strokeLinecap="round">
            <path d="M23.4 30.2V25.4" />
            <circle cx="21.4" cy="23.4" r="1.7" />
            <circle cx="25.4" cy="23.4" r="1.7" />
          </g>
        </>
      )}
      {skill === hoppel.RASCAL && (
        <>
          <path d="M7.4 16.4L25 21" stroke="#2b2430" strokeWidth="1.3" />
          <ellipse cx="19.9" cy="20" rx="3.1" ry="3.2" fill="#2b2430" />
          <path d="M9.4 14.6l3.4 2.6M12.4 14.2l-2.6 3.4" stroke="#d99a66" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
