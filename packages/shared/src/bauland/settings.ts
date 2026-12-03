// Bauland settings (host dashboard). Synced to every client in the lobby.

export type AnimationSpeed = 'slow' | 'normal' | 'fast';

export interface Settings {
  startingMoney: number;
  goSalary: number;
  jailFine: number;
  maxJailTurns: number;
  maxDoubles: number;
  houseSupply: number;
  hotelSupply: number;
  mortgageInterestPercent: number;
  /** currency symbol shown everywhere (money, cards, notices) */
  currency: string;
  /** house rule: not buying may simply skip (no forced auction); auction stays available */
  optionalAuction: boolean;
  /** house rule: build up to 4 houses on one street without building evenly across the group */
  freeBuilding: boolean;
  /** building needs the full colour group */
  requireFullGroup: boolean;
  /** no rent is collected while the owner sits in jail */
  noRentInJail: boolean;
  /** seconds per decision (0 = off) */
  turnTimerSeconds: number;
  /** seconds an auction waits for bids after the last bid (0 = no timer) */
  auctionSeconds: number;
  /** game ends after N minutes (0 = off), richest net worth wins */
  timeLimitMinutes: number;
  animationSpeed: AnimationSpeed;
}

export type SettingsInput = Partial<Settings>;

export function defaultSettings(): Settings {
  return {
    startingMoney: 1500,
    goSalary: 200,
    jailFine: 50,
    maxJailTurns: 3,
    maxDoubles: 3,
    houseSupply: 32,
    hotelSupply: 12,
    mortgageInterestPercent: 10,
    currency: '€',
    optionalAuction: true,
    freeBuilding: true,
    requireFullGroup: true,
    noRentInJail: false,
    turnTimerSeconds: 0,
    auctionSeconds: 12,
    timeLimitMinutes: 0,
    animationSpeed: 'normal',
  };
}

const INTS: [keyof Settings, number, number][] = [
  ['startingMoney', 100, 100_000],
  ['goSalary', 0, 10_000],
  ['jailFine', 0, 10_000],
  ['maxJailTurns', 1, 10],
  ['maxDoubles', 2, 10],
  ['houseSupply', 0, 200],
  ['hotelSupply', 0, 100],
  ['mortgageInterestPercent', 0, 100],
  ['turnTimerSeconds', 0, 600],
  ['auctionSeconds', 0, 120],
  ['timeLimitMinutes', 0, 600],
];
const BOOLS: (keyof Settings)[] = ['optionalAuction', 'freeBuilding', 'requireFullGroup', 'noRentInJail'];

/** Merge input over `base` (defaults) and validate. Throws on nonsense. */
export function mergeSettings(input: SettingsInput = {}, base: Settings = defaultSettings()): Settings {
  const s: Settings = { ...base };
  for (const [k, min, max] of INTS) {
    const v = input[k];
    if (v === undefined) continue;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw new Error(`Ungültige Einstellung ${k}`);
    (s as unknown as Record<string, unknown>)[k] = v;
  }
  for (const k of BOOLS) {
    const v = input[k];
    if (v === undefined) continue;
    if (typeof v !== 'boolean') throw new Error(`Ungültige Einstellung ${k}`);
    (s as unknown as Record<string, unknown>)[k] = v;
  }
  if (input.currency !== undefined) {
    if (typeof input.currency !== 'string' || !/^\S{1,3}$/u.test(input.currency)) throw new Error('Ungültiges Währungszeichen');
    s.currency = input.currency;
  }
  if (input.animationSpeed !== undefined) {
    if (!['slow', 'normal', 'fast'].includes(input.animationSpeed)) throw new Error('Ungültige Animationsgeschwindigkeit');
    s.animationSpeed = input.animationSpeed;
  }
  return s;
}
