// What Flutwacht's buoys look like, shared by the sea chart, the 3D scene, the phone board and the HUD.

import type { ActionKind } from '@tabletop/shared';

/** line icons in a 24 × 24 box, stroked with round ends */
export const BUOY_ICONS: Record<ActionKind, string> = {
  wind: 'M3 8h11a2.6 2.6 0 1 0-2.6-2.6M3 12.5h15a2.8 2.8 0 1 1-2.8 2.8M3 17h7',
  current: 'M2 8.5q3-3.4 6 0t6 0M2 16q3-3.4 6 0t6 0M15.5 7l5.5 5-5.5 5',
  gull: 'M2 14q5-8 10-1q5-7 10 1M12 13v2.5',
  cannon: 'M15 14.5a5.6 5.6 0 1 1-11.2 0a5.6 5.6 0 1 1 11.2 0M13.6 10.8l2.6-2.8q2-1.8 3.6 0M20 4.5v-2M21.8 8h1.4M22 5l1-1',
  ring: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0M5.7 5.7l3.5 3.5M14.8 14.8l3.5 3.5M18.3 5.7l-3.5 3.5M9.2 14.8l-3.5 3.5',
  tug: 'M14.5 4.8a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M12 7.3V21M8 11h8M4 14q1 7 8 7t8-7',
};

/** the word that floats up over a buoy when a boat reaches it */
export function popupText(action: ActionKind, done: boolean): string {
  switch (action) {
    case 'wind':
      return done ? '+3' : 'Besetzt';
    case 'current':
      return done ? 'Strömung!' : 'Keine Fahrt';
    case 'gull':
      return 'Nochmal!';
    case 'cannon':
      return done ? 'Platsch!' : 'Daneben';
    case 'ring':
      return 'Geschützt!';
    case 'tug':
      return done ? 'Leinen los!' : 'Kein Boot frei';
  }
}

/** how long the board holds still for a buoy, and how long its word stays up (ms) */
export const ACTION_MS = 650;
export const POPUP_MS = 1400;
