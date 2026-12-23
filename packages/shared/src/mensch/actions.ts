// Flutwacht's action fields: buoys on the sea chart. A boat that ends a dice move on one of them
// triggers it. Every ten fields hold three: Rückenwind, Strömung and one of the four specials.
// A field reached through a buoy never triggers again, so nothing chains.

export type ActionKind = 'wind' | 'current' | 'gull' | 'cannon' | 'ring' | 'tug';

const SPECIALS = ['gull', 'cannon', 'ring', 'tug'] as const;

/** how far Rückenwind and Strömung carry a boat, and how far the cannon reaches */
export const WIND_STEPS = 3;
export const CURRENT_STEPS = 10;
export const CANNON_REACH = 6;

/** which buoy lies on this absolute track field, if any */
export function actionAt(field: number): ActionKind | null {
  switch (field % 10) {
    case 1:
      return 'wind';
    case 5:
      return 'current';
    case 8:
      return SPECIALS[Math.floor(field / 10) % SPECIALS.length];
    default:
      return null;
  }
}

/** name, a few words for the badge and one line for the rules */
export const ACTION_INFO: Record<ActionKind, { name: string; short: string; text: string; color: string }> = {
  wind: { name: 'Rückenwind', short: '3 Felder weiter', text: 'Du segelst sofort 3 Felder weiter.', color: '#2f9be0' },
  current: { name: 'Strömung', short: 'Weiter zur nächsten Strömung', text: 'Trägt dich zur nächsten Strömung (+10), aber nie an deinem Ziel vorbei.', color: '#16a58c' },
  gull: { name: 'Möwe', short: 'Würfle gleich nochmal', text: 'Du darfst gleich nochmal würfeln.', color: '#8b6fe0' },
  cannon: { name: 'Kanone', short: 'Das Gegnerboot vor dir muss heim', text: 'Das nächste Gegnerboot bis 6 Felder vor dir muss in den Hafen.', color: '#e2533f' },
  ring: { name: 'Rettungsring', short: 'Niemand kann dich rauswerfen', text: 'Dein Boot kann nicht rausgeworfen werden, bis du es wieder bewegst.', color: '#e98a1f' },
  tug: { name: 'Schlepper', short: 'Ein Boot darf gratis raus', text: 'Ein weiteres Boot darf ohne 6 aus dem Hafen.', color: '#d0a017' },
};
