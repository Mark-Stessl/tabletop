// Stadtgold settings. "official" = standard rule constants, "house" = optional variants
// (all default to the standard game), animationSpeed is client-only but synced.

export type AnimationSpeed = 'slow' | 'normal' | 'fast';

export interface OfficialRules {
  goSalary: number; // 200
  jailFine: number; // 50
  maxJailTurns: number; // 3 failed doubles attempts, then forced to pay
  maxDoubles: number; // 3 doubles in a row -> jail
  houseSupply: number; // 32
  hotelSupply: number; // 12
  /** Interest on lifting a mortgage / receiving a mortgaged property, in percent (rounded up). */
  mortgageInterestPercent: number; // 10
}

export interface HouseRules {
  /** Taxes, fines and card payments to the bank go into a pot collected on Rest Stop. */
  freeParkingJackpot: boolean;
  startingMoney: number; // 1500
  /** Properties dealt randomly to each player for free at game start. */
  startingProperties: number; // 0
  /** Game ends after N minutes (0 = off); richest by net worth wins. Caller enforces via `timeUp`. */
  timeLimitMinutes: number;
  /**
   * Seconds a player has for each decision (0 = off). The engine publishes `state.turnDeadline`
   * (ms, based on the `now` passed to applyAction); the caller applies `timeoutAction(state)` when expired.
   */
  turnTimerSeconds: number;
  /**
   * Seconds each auction round waits for bids (0 = off). Every bid restarts the clock; when it runs
   * out, everyone who has not outbid the leader passes. Published as state.turnDeadline during auctions.
   */
  auctionSeconds: number;
  /** A player in jail cannot build houses/hotels. */
  noBuildInJail: boolean;
  /** Landing exactly on GO (by dice or card) pays double the GO salary; passing it pays the normal amount. */
  doubleGoOnLanding: boolean;
  /** A player in jail collects no rent (landing players pay nothing; event `rentWaived`). */
  noRentInJail: boolean;
  /** Not buying a property may simply skip it (no forced auction); the auction stays available. */
  optionalAuction: boolean;
  /** Build freely on a full colour group: no even-building / even-selling rule. */
  freeBuilding: boolean;
  /** Game start: everyone rolls the dice, the highest total begins (ties roll again). Off: seat order. */
  rollForStart: boolean;
}

export interface Settings {
  boardId: string;
  official: OfficialRules;
  house: HouseRules;
  animationSpeed: AnimationSpeed;
}

export interface SettingsInput {
  boardId?: string;
  official?: Partial<OfficialRules>;
  house?: Partial<HouseRules>;
  animationSpeed?: AnimationSpeed;
}

export function defaultSettings(): Settings {
  return {
    boardId: 'city-gold',
    official: {
      goSalary: 200,
      jailFine: 50,
      maxJailTurns: 3,
      maxDoubles: 3,
      houseSupply: 32,
      hotelSupply: 12,
      mortgageInterestPercent: 10,
    },
    house: {
      freeParkingJackpot: false,
      startingMoney: 1500,
      startingProperties: 0,
      timeLimitMinutes: 0,
      turnTimerSeconds: 0,
      auctionSeconds: 15,
      noBuildInJail: true,
      doubleGoOnLanding: true,
      noRentInJail: true,
      optionalAuction: true,
      freeBuilding: false,
      rollForStart: true,
    },
    animationSpeed: 'normal',
  };
}

/** Merge a partial settings object over the defaults and validate numbers. Throws on nonsense. */
export function mergeSettings(input: SettingsInput = {}): Settings {
  const d = defaultSettings();
  const s: Settings = {
    boardId: input.boardId ?? d.boardId,
    official: { ...d.official, ...input.official },
    house: { ...d.house, ...input.house },
    animationSpeed: input.animationSpeed ?? d.animationSpeed,
  };
  const ints: [string, number, number][] = [
    ['startingMoney', s.house.startingMoney, 1],
    ['startingProperties', s.house.startingProperties, 0],
    ['timeLimitMinutes', s.house.timeLimitMinutes, 0],
    ['turnTimerSeconds', s.house.turnTimerSeconds, 0],
    ['auctionSeconds', s.house.auctionSeconds, 0],
    ['goSalary', s.official.goSalary, 0],
    ['jailFine', s.official.jailFine, 0],
    ['maxJailTurns', s.official.maxJailTurns, 1],
    ['maxDoubles', s.official.maxDoubles, 2],
    ['houseSupply', s.official.houseSupply, 0],
    ['hotelSupply', s.official.hotelSupply, 0],
    ['mortgageInterestPercent', s.official.mortgageInterestPercent, 0],
  ];
  for (const k of ['noBuildInJail', 'doubleGoOnLanding', 'noRentInJail', 'optionalAuction', 'freeBuilding', 'rollForStart'] as const) {
    if (typeof s.house[k] !== 'boolean') throw new Error(`Invalid setting ${k}: ${s.house[k]}`);
  }
  for (const [name, v, min] of ints) {
    if (!Number.isInteger(v) || v < min) throw new Error(`Invalid setting ${name}: ${v}`);
  }
  return s;
}
