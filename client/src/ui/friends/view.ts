// What of the friends' windows is open, for everything that opens one (home page, Esc menu, right-click).
import { useSyncExternalStore } from 'react';
import type { Face } from '../../net/friends';

export interface Who extends Partial<Face> { /** null: plays without an account */ id: string | null; name: string }
interface View { panel: boolean; card: { who: Who; x: number; y: number } | null; stage: Who | null }

let view: View = { panel: false, card: null, stage: null };
const listeners = new Set<() => void>();
export function show(part: Partial<View>) {
  view = { ...view, ...part };
  listeners.forEach((l) => l());
}
export const useView = () => useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => view);
