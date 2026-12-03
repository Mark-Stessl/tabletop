// Bauland — board data. All names and texts are original. Currency symbol comes from settings.

export type DeckId = 'zufall' | 'stadtkasse';

/** City district a field belongs to (drives which building / construction site the scene shows). */
export type District = 'residential' | 'beach' | 'amusement' | 'stadium' | 'commercial' | 'downtown' | 'rail' | 'utility' | 'civic';

/**
 * What appears on a bought lot. The scene keeps one unique model per field (`bld_<index>`); the
 * archetype says what kind of building it is and which construction site it starts as.
 */
export type Archetype =
  | 'cottage' | 'townhouse' | 'bakery' | 'apartment' | 'beachHotel' | 'beachCafe' | 'arcade' | 'restaurant'
  | 'sportsBar' | 'office' | 'mall' | 'hotel' | 'glassTower' | 'skyscraper' | 'landmarkTower'
  | 'station' | 'powerPlant' | 'waterworks';

export type SiteKind = 'house' | 'mid' | 'tower' | 'rail' | 'utility';

interface FieldBase {
  index: number;
  name: string;
  district: District;
}
export interface GoField extends FieldBase { kind: 'go' }
export interface StreetField extends FieldBase {
  kind: 'street';
  group: string;
  color: string;
  price: number;
  /** [base, 1..4 houses, hotel] */
  rent: [number, number, number, number, number, number];
  houseCost: number;
  hotelCost: number;
  mortgage: number;
  archetype: Archetype;
  site: SiteKind;
  /** finished building height in metres (scene scale, 1 unit = 1 m) */
  height: number;
}
export interface StationField extends FieldBase {
  kind: 'station';
  price: number;
  rent: [number, number, number, number];
  mortgage: number;
  archetype: 'station';
  site: 'rail';
  height: number;
}
export interface UtilityField extends FieldBase {
  kind: 'utility';
  price: number;
  multipliers: [number, number];
  mortgage: number;
  archetype: 'powerPlant' | 'waterworks';
  site: 'utility';
  height: number;
}
export interface CardField extends FieldBase { kind: 'card'; deck: DeckId }
export interface TaxField extends FieldBase { kind: 'tax'; amount: number }
export interface JailField extends FieldBase { kind: 'jail' }
export interface ParkField extends FieldBase { kind: 'park' }
export interface GoToJailField extends FieldBase { kind: 'goToJail' }

export type Field = GoField | StreetField | StationField | UtilityField | CardField | TaxField | JailField | ParkField | GoToJailField;
export type OwnableField = StreetField | StationField | UtilityField;
export const isOwnable = (f: Field): f is OwnableField => f.kind === 'street' || f.kind === 'station' || f.kind === 'utility';

const street = (
  index: number, name: string, group: string, color: string, district: District, price: number,
  rent: StreetField['rent'], houseCost: number, archetype: Archetype, site: SiteKind, height: number,
): StreetField => ({ index, kind: 'street', name, group, color, district, price, rent, houseCost, hotelCost: houseCost, mortgage: price / 2, archetype, site, height });
const station = (index: number, name: string): StationField =>
  ({ index, kind: 'station', name, district: 'rail', price: 200, rent: [25, 50, 100, 200], mortgage: 100, archetype: 'station', site: 'rail', height: 22 });
const utility = (index: number, name: string, archetype: 'powerPlant' | 'waterworks'): UtilityField =>
  ({ index, kind: 'utility', name, district: 'utility', price: 150, multipliers: [4, 10], mortgage: 75, archetype, site: 'utility', height: 26 });

export const GROUPS: Record<string, { name: string; color: string }> = {
  garten: { name: 'Gartenviertel', color: '#8a5a3b' },
  altstadt: { name: 'Altstadt', color: '#7cc3e0' },
  strand: { name: 'Strand', color: '#e58fb6' },
  kirmes: { name: 'Kirmes', color: '#f0973a' },
  arena: { name: 'Arena', color: '#d8433a' },
  boulevard: { name: 'Boulevard', color: '#ecc94b' },
  city: { name: 'City', color: '#2f9a63' },
  krone: { name: 'Krone', color: '#24467a' },
};
const G = GROUPS;

export const FIELDS: Field[] = [
  { index: 0, kind: 'go', name: 'Los', district: 'civic' },
  street(1, 'Gartenweg', 'garten', G.garten!.color, 'residential', 60, [2, 10, 30, 90, 160, 250], 50, 'cottage', 'house', 9),
  { index: 2, kind: 'card', deck: 'stadtkasse', name: 'Stadtkasse', district: 'civic' },
  street(3, 'Lindenhof', 'garten', G.garten!.color, 'residential', 60, [4, 20, 60, 180, 320, 450], 50, 'townhouse', 'house', 12),
  { index: 4, kind: 'tax', name: 'Grundsteuer', amount: 200, district: 'civic' },
  station(5, 'Hauptbahnhof'),
  street(6, 'Bäckergasse', 'altstadt', G.altstadt!.color, 'commercial', 100, [6, 30, 90, 270, 400, 550], 50, 'bakery', 'house', 11),
  { index: 7, kind: 'card', deck: 'zufall', name: 'Zufall', district: 'civic' },
  street(8, 'Uhrmacherstraße', 'altstadt', G.altstadt!.color, 'commercial', 100, [6, 30, 90, 270, 400, 550], 50, 'townhouse', 'house', 14),
  street(9, 'Marktplatz', 'altstadt', G.altstadt!.color, 'commercial', 120, [8, 40, 100, 300, 450, 600], 50, 'restaurant', 'mid', 15),
  { index: 10, kind: 'jail', name: 'Gefängnis', district: 'civic' },
  street(11, 'Dünenweg', 'strand', G.strand!.color, 'beach', 140, [10, 50, 150, 450, 625, 750], 100, 'beachCafe', 'house', 10),
  utility(12, 'Elektrizitätswerk', 'powerPlant'),
  street(13, 'Seepromenade', 'strand', G.strand!.color, 'beach', 140, [10, 50, 150, 450, 625, 750], 100, 'apartment', 'mid', 20),
  street(14, 'Hafenkante', 'strand', G.strand!.color, 'beach', 160, [12, 60, 180, 500, 700, 900], 100, 'beachHotel', 'mid', 26),
  station(15, 'Hafenbahnhof'),
  street(16, 'Kirmesplatz', 'kirmes', G.kirmes!.color, 'amusement', 180, [14, 70, 200, 550, 750, 950], 100, 'arcade', 'mid', 14),
  { index: 17, kind: 'card', deck: 'stadtkasse', name: 'Stadtkasse', district: 'civic' },
  street(18, 'Riesenradallee', 'kirmes', G.kirmes!.color, 'amusement', 180, [14, 70, 200, 550, 750, 950], 100, 'restaurant', 'mid', 16),
  street(19, 'Karussellring', 'kirmes', G.kirmes!.color, 'amusement', 200, [16, 80, 220, 600, 800, 1000], 100, 'apartment', 'mid', 24),
  { index: 20, kind: 'park', name: 'Stadtpark', district: 'civic' },
  street(21, 'Arenastraße', 'arena', G.arena!.color, 'stadium', 220, [18, 90, 250, 700, 875, 1050], 150, 'sportsBar', 'mid', 18),
  { index: 22, kind: 'card', deck: 'zufall', name: 'Zufall', district: 'civic' },
  street(23, 'Fankurve', 'arena', G.arena!.color, 'stadium', 220, [18, 90, 250, 700, 875, 1050], 150, 'apartment', 'mid', 28),
  street(24, 'Stadionring', 'arena', G.arena!.color, 'stadium', 240, [20, 100, 300, 750, 925, 1100], 150, 'office', 'tower', 36),
  station(25, 'Nordbahnhof'),
  street(26, 'Galeriestraße', 'boulevard', G.boulevard!.color, 'commercial', 260, [22, 110, 330, 800, 975, 1150], 150, 'mall', 'mid', 24),
  street(27, 'Kaufhausplatz', 'boulevard', G.boulevard!.color, 'commercial', 260, [22, 110, 330, 800, 975, 1150], 150, 'office', 'tower', 40),
  utility(28, 'Wasserwerk', 'waterworks'),
  street(29, 'Boulevard Royal', 'boulevard', G.boulevard!.color, 'commercial', 280, [24, 120, 360, 850, 1025, 1200], 150, 'hotel', 'tower', 48),
  { index: 30, kind: 'goToJail', name: 'Ab ins Gefängnis', district: 'civic' },
  street(31, 'Glasturmallee', 'city', G.city!.color, 'downtown', 300, [26, 130, 390, 900, 1100, 1275], 200, 'glassTower', 'tower', 70),
  street(32, 'Bankenviertel', 'city', G.city!.color, 'downtown', 300, [26, 130, 390, 900, 1100, 1275], 200, 'skyscraper', 'tower', 82),
  { index: 33, kind: 'card', deck: 'stadtkasse', name: 'Stadtkasse', district: 'civic' },
  street(34, 'Börsenplatz', 'city', G.city!.color, 'downtown', 320, [28, 150, 450, 1000, 1200, 1400], 200, 'glassTower', 'tower', 92),
  station(35, 'Ostbahnhof'),
  { index: 36, kind: 'card', deck: 'zufall', name: 'Zufall', district: 'civic' },
  street(37, 'Skyline-Terrassen', 'krone', G.krone!.color, 'downtown', 350, [35, 175, 500, 1100, 1300, 1500], 200, 'skyscraper', 'tower', 110),
  { index: 38, kind: 'tax', name: 'Luxussteuer', amount: 100, district: 'civic' },
  street(39, 'Kronenturm', 'krone', G.krone!.color, 'downtown', 400, [50, 200, 600, 1400, 1700, 2000], 200, 'landmarkTower', 'tower', 140),
];

export const FIELD_COUNT = 40;
export const JAIL_INDEX = 10;
export const GO_TO_JAIL_INDEX = 30;

export const fieldAt = (i: number): Field => FIELDS[((i % FIELD_COUNT) + FIELD_COUNT) % FIELD_COUNT]!;
export const groupMembers = (group: string): number[] =>
  FIELDS.filter((f): f is StreetField => f.kind === 'street' && f.group === group).map((f) => f.index);

// ---------- cards ----------

export type CardEffect =
  | { kind: 'moveTo'; space: number }
  | { kind: 'moveBy'; n: number }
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
  /** title line on the card face */
  title: string;
  /** body text; `{c}` is replaced by the configured currency symbol */
  text: string;
  effect: CardEffect;
}

const card = (id: string, title: string, text: string, effect: CardEffect): Card => ({ id, title, text, effect });

export const ZUFALL: Card[] = [
  card('z01', 'Zurück auf Los', 'Rücke vor bis auf Los und kassiere dein Gehalt.', { kind: 'moveTo', space: 0 }),
  card('z02', 'Abendessen mit Aussicht', 'Rücke vor bis zum Kronenturm.', { kind: 'moveTo', space: 39 }),
  card('z03', 'Ein Tag am Meer', 'Rücke vor bis zur Seepromenade. Kommst du über Los, kassiere dein Gehalt.', { kind: 'moveTo', space: 13 }),
  card('z04', 'Der Zug fährt gleich', 'Rücke zum nächsten Bahnhof vor. Gehört er jemandem, zahle die doppelte Miete.', { kind: 'nearest', target: 'station' }),
  card('z05', 'Umsteigen bitte', 'Rücke zum nächsten Bahnhof vor. Gehört er jemandem, zahle die doppelte Miete.', { kind: 'nearest', target: 'station' }),
  card('z06', 'Zählerablesung', 'Rücke zum nächsten Versorgungswerk vor. Gehört es jemandem, zahle das Zehnfache deines Wurfs.', { kind: 'nearest', target: 'utility' }),
  card('z07', 'Dividende', 'Deine Aktien zahlen aus: Kassiere {c}50.', { kind: 'collect', amount: 50 }),
  card('z08', 'Fundbüro', 'Dein verlorenes Portemonnaie ist wieder da: Kassiere {c}150.', { kind: 'collect', amount: 150 }),
  card('z09', 'Falsch abgebogen', 'Gehe 3 Felder zurück.', { kind: 'moveBy', n: -3 }),
  card('z10', 'Erwischt!', 'Gehe direkt ins Gefängnis. Gehe nicht über Los.', { kind: 'goToJail' }),
  card('z11', 'Freikarte', 'Du kommst kostenlos aus dem Gefängnis. Behalte diese Karte, bis du sie brauchst oder tauschst.', { kind: 'jailCard' }),
  card('z12', 'Fassadensanierung', 'Zahle {c}25 je Haus und {c}100 je Hotel.', { kind: 'repairs', perHouse: 25, perHotel: 100 }),
  card('z13', 'Straßenfest', 'Du lädst alle ein: Zahle jedem Mitspieler {c}50.', { kind: 'payEach', amount: 50 }),
  card('z14', 'Knöllchen', 'Falsch geparkt: Zahle {c}15.', { kind: 'pay', amount: 15 }),
  card('z15', 'Zugreise', 'Fahre zum Hauptbahnhof. Kommst du über Los, kassiere dein Gehalt.', { kind: 'moveTo', space: 5 }),
  card('z16', 'Geburtstag', 'Jeder Mitspieler schenkt dir {c}20.', { kind: 'collectEach', amount: 20 }),
];

export const STADTKASSE: Card[] = [
  card('s01', 'Zurück auf Los', 'Rücke vor bis auf Los und kassiere dein Gehalt.', { kind: 'moveTo', space: 0 }),
  card('s02', 'Fehler der Bank', 'Ein Rechenfehler zu deinen Gunsten: Kassiere {c}200.', { kind: 'collect', amount: 200 }),
  card('s03', 'Zahnarzt', 'Zahle {c}50 für die Zahnarztrechnung.', { kind: 'pay', amount: 50 }),
  card('s04', 'Flohmarkt', 'Du verkaufst alte Schallplatten: Kassiere {c}45.', { kind: 'collect', amount: 45 }),
  card('s05', 'Freikarte', 'Du kommst kostenlos aus dem Gefängnis. Behalte diese Karte, bis du sie brauchst oder tauschst.', { kind: 'jailCard' }),
  card('s06', 'Erwischt!', 'Gehe direkt ins Gefängnis. Gehe nicht über Los.', { kind: 'goToJail' }),
  card('s07', 'Einweihungsparty', 'Jeder Mitspieler zahlt dir {c}10.', { kind: 'collectEach', amount: 10 }),
  card('s08', 'Dachdecker', 'Zahle {c}40 je Haus und {c}115 je Hotel.', { kind: 'repairs', perHouse: 40, perHotel: 115 }),
  card('s09', 'Bausparvertrag', 'Dein Vertrag wird fällig: Kassiere {c}100.', { kind: 'collect', amount: 100 }),
  card('s10', 'Spende', 'Du spendest für den neuen Spielplatz: Zahle {c}100.', { kind: 'pay', amount: 100 }),
  card('s11', 'Schönster Balkon', 'Du gewinnst den Balkonwettbewerb: Kassiere {c}25.', { kind: 'collect', amount: 25 }),
  card('s12', 'Spaziergang', 'Gehe zum Gartenweg. Kommst du über Los, kassiere dein Gehalt.', { kind: 'moveTo', space: 1 }),
  card('s13', 'Erbschaft', 'Du erbst {c}100.', { kind: 'collect', amount: 100 }),
  card('s14', 'Kita-Beitrag', 'Zahle {c}60.', { kind: 'pay', amount: 60 }),
  card('s15', 'Kaffeerunde', 'Zahle jedem Mitspieler {c}10.', { kind: 'payEach', amount: 10 }),
  card('s16', 'Steuerrückzahlung', 'Kassiere {c}20.', { kind: 'collect', amount: 20 }),
];

export const DECKS: Record<DeckId, Card[]> = { zufall: ZUFALL, stadtkasse: STADTKASSE };
export const DECK_NAMES: Record<DeckId, string> = { zufall: 'Zufall', stadtkasse: 'Stadtkasse' };
export const findCard = (deck: DeckId, id: string): Card | undefined => DECKS[deck].find((c) => c.id === id);
export const cardText = (c: Card, currency: string): string => c.text.replaceAll('{c}', currency);
