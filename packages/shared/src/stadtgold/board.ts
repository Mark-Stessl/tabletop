// Stadtgold ("City Gold") — board data model and the default edition's spaces: real Vienna streets
// and stations (public place names); every other text is original. Currency: Taler (symbol "T").

export interface I18n {
  de: string;
  en: string;
}

export type DeckId = 'chance' | 'community';

/** Colour groups of the default edition (any string is allowed for other editions). */
export type GroupId = string;

interface SpaceBase {
  index: number;
  name: I18n;
}
export interface GoSpace extends SpaceBase {
  kind: 'go';
}
export interface PropertySpace extends SpaceBase {
  kind: 'property';
  group: GroupId;
  /** CSS colour of the group (for the 3D board / UI). */
  color: string;
  price: number;
  /** rent[0] = base, rent[1..4] = 1..4 houses, rent[5] = hotel. */
  rent: [number, number, number, number, number, number];
  houseCost: number;
  /** Cash received when mortgaging (normally price / 2). */
  mortgage: number;
}
export interface StationSpace extends SpaceBase {
  kind: 'station';
  price: number;
  /** Rent by number of stations owned by the owner (index 0 = one station). */
  rent: [number, number, number, number];
  mortgage: number;
}
export interface UtilitySpace extends SpaceBase {
  kind: 'utility';
  price: number;
  /** Dice multiplier by number of utilities owned (index 0 = one utility). */
  multipliers: [number, number];
  mortgage: number;
}
export interface ChanceSpace extends SpaceBase {
  kind: 'chance';
}
export interface CommunitySpace extends SpaceBase {
  kind: 'community';
}
export interface TaxSpace extends SpaceBase {
  kind: 'tax';
  amount: number;
}
export interface JailSpace extends SpaceBase {
  kind: 'jail';
}
export interface FreeParkingSpace extends SpaceBase {
  kind: 'freeParking';
}
export interface GoToJailSpace extends SpaceBase {
  kind: 'goToJail';
}

export type Space =
  | GoSpace
  | PropertySpace
  | StationSpace
  | UtilitySpace
  | ChanceSpace
  | CommunitySpace
  | TaxSpace
  | JailSpace
  | FreeParkingSpace
  | GoToJailSpace;

export type SpaceKind = Space['kind'];
export type OwnableSpace = PropertySpace | StationSpace | UtilitySpace;

export function isOwnable(s: Space): s is OwnableSpace {
  return s.kind === 'property' || s.kind === 'station' || s.kind === 'utility';
}

// ---------- cards ----------

export type CardEffect =
  /** Move forward to a fixed space (passing GO pays the salary if the target index is lower). */
  | { kind: 'moveTo'; space: number }
  /** Move n spaces (negative = backwards; backwards never pays GO). */
  | { kind: 'moveBy'; n: number }
  /** Advance to the nearest station (double rent) or utility (10x a fresh roll if owned). */
  | { kind: 'nearest'; target: 'station' | 'utility' }
  | { kind: 'collect'; amount: number }
  | { kind: 'pay'; amount: number }
  | { kind: 'payEach'; amount: number }
  | { kind: 'collectEach'; amount: number }
  | { kind: 'repairs'; perHouse: number; perHotel: number }
  | { kind: 'goToJail' }
  | { kind: 'jailCard' };

export interface Card {
  id: string;
  text: I18n;
  effect: CardEffect;
}

export interface Board {
  id: string;
  name: I18n;
  /** Exactly 40 spaces in clockwise order; spaces[i].index === i; spaces[0] is GO. */
  spaces: Space[];
  chance: Card[];
  community: Card[];
  /** Index of the jail space and of the free-parking space. */
  jailIndex: number;
  freeParkingIndex: number;
}

// ---------- default edition spaces ----------

const n = (de: string, en: string): I18n => ({ de, en });

type Rent6 = PropertySpace['rent'];
function prop(
  index: number,
  name: I18n,
  group: GroupId,
  color: string,
  price: number,
  rent: Rent6,
  houseCost: number,
): PropertySpace {
  return { index, kind: 'property', name, group, color, price, rent, houseCost, mortgage: price / 2 };
}
function station(index: number, name: I18n): StationSpace {
  return { index, kind: 'station', name, price: 200, rent: [25, 50, 100, 200], mortgage: 100 };
}
function utility(index: number, name: I18n): UtilitySpace {
  return { index, kind: 'utility', name, price: 150, multipliers: [4, 10], mortgage: 75 };
}

export const SPACE = {
  GO: 0,
  LINDENGASSE: 1,
  BRUNNENWEG: 3,
  CITY_LEVY: 4,
  NORD_STATION: 5,
  MUEHLBACH: 6,
  FISCHERGASSE: 8,
  HAFENKAI: 9,
  JAIL: 10,
  ROSENGARTEN: 11,
  STROM: 12,
  KRAEUTERHOF: 13,
  BACKHAUSPLATZ: 14,
  OST_STATION: 15,
  GLOCKENTURM: 16,
  TOEPFERMARKT: 18,
  LATERNENALLEE: 19,
  FREE_PARKING: 20,
  STERNWARTE: 21,
  ALTSTADTMARKT: 23,
  THEATERPLATZ: 24,
  SUED_STATION: 25,
  WEIDENUFER: 26,
  KASTANIENHOF: 27,
  WASSERWERK: 28,
  BRUECKENPLATZ: 29,
  GO_TO_JAIL: 30,
  SCHLOSSPARK: 31,
  ORANGERIE: 32,
  RATHAUSPLATZ: 34,
  WEST_STATION: 35,
  CHIMNEY_TAX: 38,
  GOLDENE_TERRASSE: 39,
} as const;

export const CITY_GOLD_SPACES: Space[] = [
  { index: 0, kind: 'go', name: n('Start', 'Start') },
  prop(1, n('Simmeringer Hauptstraße', 'Simmeringer Hauptstraße'), 'moss', '#7a5c3a', 60, [2, 10, 30, 90, 160, 250], 50),
  { index: 2, kind: 'community', name: n('Gemeinschaft', 'Community') },
  prop(3, n('Favoritenstraße', 'Favoritenstraße'), 'moss', '#7a5c3a', 60, [4, 20, 60, 180, 320, 450], 50),
  { index: 4, kind: 'tax', name: n('Stadtabgabe', 'City Levy'), amount: 200 },
  station(5, n('Franz-Josefs-Bahnhof', 'Franz-Josefs-Bahnhof')),
  prop(6, n('Ottakringer Straße', 'Ottakringer Straße'), 'sky', '#8ecae6', 100, [6, 30, 90, 270, 400, 550], 50),
  { index: 7, kind: 'chance', name: n('Zufall', 'Chance') },
  prop(8, n('Thaliastraße', 'Thaliastraße'), 'sky', '#8ecae6', 100, [6, 30, 90, 270, 400, 550], 50),
  prop(9, n('Meidlinger Hauptstraße', 'Meidlinger Hauptstraße'), 'sky', '#8ecae6', 120, [8, 40, 100, 300, 450, 600], 50),
  { index: 10, kind: 'jail', name: n('Turmarrest / Zu Besuch', 'Tower Cell / Just Visiting') },
  prop(11, n('Landstraßer Hauptstraße', 'Landstraßer Hauptstraße'), 'rose', '#e07aa8', 140, [10, 50, 150, 450, 625, 750], 100),
  utility(12, n('Kraftwerk Simmering', 'Simmering Power Station')),
  prop(13, n('Wiedner Hauptstraße', 'Wiedner Hauptstraße'), 'rose', '#e07aa8', 140, [10, 50, 150, 450, 625, 750], 100),
  prop(14, n('Josefstädter Straße', 'Josefstädter Straße'), 'rose', '#e07aa8', 160, [12, 60, 180, 500, 700, 900], 100),
  station(15, n('Bahnhof Praterstern', 'Praterstern Station')),
  prop(16, n('Taborstraße', 'Taborstraße'), 'amber', '#f4a259', 180, [14, 70, 200, 550, 750, 950], 100),
  { index: 17, kind: 'community', name: n('Gemeinschaft', 'Community') },
  prop(18, n('Praterstraße', 'Praterstraße'), 'amber', '#f4a259', 180, [14, 70, 200, 550, 750, 950], 100),
  prop(19, n('Alser Straße', 'Alser Straße'), 'amber', '#f4a259', 200, [16, 80, 220, 600, 800, 1000], 100),
  { index: 20, kind: 'freeParking', name: n('Rastplatz', 'Rest Stop') },
  prop(21, n('Neubaugasse', 'Neubaugasse'), 'crimson', '#d64545', 220, [18, 90, 250, 700, 875, 1050], 150),
  { index: 22, kind: 'chance', name: n('Zufall', 'Chance') },
  prop(23, n('Linke Wienzeile', 'Linke Wienzeile'), 'crimson', '#d64545', 220, [18, 90, 250, 700, 875, 1050], 150),
  prop(24, n('Mariahilfer Straße', 'Mariahilfer Straße'), 'crimson', '#d64545', 240, [20, 100, 300, 750, 925, 1100], 150),
  station(25, n('Wien Hauptbahnhof', 'Vienna Central Station')),
  prop(26, n('Schottenring', 'Schottenring'), 'gold', '#e9c46a', 260, [22, 110, 330, 800, 975, 1150], 150),
  prop(27, n('Burgring', 'Burgring'), 'gold', '#e9c46a', 260, [22, 110, 330, 800, 975, 1150], 150),
  utility(28, n('Hochquellwasser', 'Alpine Spring Water')),
  prop(29, n('Opernring', 'Opernring'), 'gold', '#e9c46a', 280, [24, 120, 360, 850, 1025, 1200], 150),
  { index: 30, kind: 'goToJail', name: n('Ab in den Turm', 'Off to the Tower') },
  prop(31, n('Freyung', 'Freyung'), 'pine', '#2a9d6f', 300, [26, 130, 390, 900, 1100, 1275], 200),
  prop(32, n('Herrengasse', 'Herrengasse'), 'pine', '#2a9d6f', 300, [26, 130, 390, 900, 1100, 1275], 200),
  { index: 33, kind: 'community', name: n('Gemeinschaft', 'Community') },
  prop(34, n('Kohlmarkt', 'Kohlmarkt'), 'pine', '#2a9d6f', 320, [28, 150, 450, 1000, 1200, 1400], 200),
  station(35, n('Westbahnhof', 'West Station')),
  { index: 36, kind: 'chance', name: n('Zufall', 'Chance') },
  prop(37, n('Graben', 'Graben'), 'night', '#274c77', 350, [35, 175, 500, 1100, 1300, 1500], 200),
  { index: 38, kind: 'tax', name: n('Kaminsteuer', 'Chimney Tax'), amount: 100 },
  prop(39, n('Kärntner Straße', 'Kärntner Straße'), 'night', '#274c77', 400, [50, 200, 600, 1400, 1700, 2000], 200),
];
