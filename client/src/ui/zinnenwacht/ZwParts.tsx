import { toast } from 'sonner';
import { zinnenwacht } from '@tabletop/shared';
import { shield } from '../../scene/zinnen/arms.js';

/** the coat of arms of a house */
export function Shield({ house, size = 'w-9', className = '' }: { house: number; size?: string; className?: string }) {
  return <span className={`inline-grid flex-none ${className}`} aria-hidden dangerouslySetInnerHTML={{ __html: shield(house, size) }} />;
}

export const houseName = (house: number) => zinnenwacht.HOUSE_NAMES[house] ?? '?';

/** Zinnenwacht's pop-up messages: a stone plate with the coat of arms */
export function zwToast(title: string, text?: string, house = 0, duration = 3500) {
  toast(title, { description: text, duration, icon: <Shield house={house} size="w-8" /> });
}

/** the die face: pips on a stone cube */
export function Pips({ n, className = '' }: { n: number; className?: string }) {
  const at: Record<number, [number, number][]> = {
    1: [[1, 1]],
    2: [[0, 0], [2, 2]],
    3: [[0, 0], [1, 1], [2, 2]],
    4: [[0, 0], [2, 0], [0, 2], [2, 2]],
    5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
    6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
  };
  return (
    <svg viewBox="0 0 30 30" className={className} aria-hidden>
      {(at[n] ?? []).map(([x, y], i) => (
        <circle key={i} cx={6 + x * 9} cy={6 + y * 9} r="2.9" fill="currentColor" />
      ))}
    </svg>
  );
}
