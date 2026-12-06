// Stadtgold — the 16 + 16 original cards of the default edition.
import { SPACE, type Card } from './board';

const c = (id: string, de: string, en: string, effect: Card['effect']): Card => ({
  id,
  text: { de, en },
  effect,
});

/** "Zufall" / "Chance" deck. */
export const CHANCE_CARDS: Card[] = [
  c('ch01', 'Rücke vor bis auf Start. Ziehe 200 Taler ein.', 'Advance to Start. Collect 200 Taler.', { kind: 'moveTo', space: SPACE.GO }),
  c('ch02', 'Ein Einkaufsbummel ruft: Rücke vor bis zur Neubaugasse.', 'A shopping stroll awaits: advance to Neubaugasse.', { kind: 'moveTo', space: SPACE.STERNWARTE }),
  c('ch03', 'Ein Besuch in Meidling: Rücke vor bis zur Meidlinger Hauptstraße.', 'A visit to Meidling: advance to Meidlinger Hauptstraße.', { kind: 'moveTo', space: SPACE.HAFENKAI }),
  c('ch04', 'Nimm den nächsten Zug: Rücke zum nächsten Bahnhof vor. Gehört er jemandem, zahle das Doppelte der Miete.', 'Catch the next train: advance to the nearest station. If owned, pay double rent.', { kind: 'nearest', target: 'station' }),
  c('ch05', 'Der Zug wartet schon: Rücke zum nächsten Bahnhof vor. Gehört er jemandem, zahle das Doppelte der Miete.', 'The train is waiting: advance to the nearest station. If owned, pay double rent.', { kind: 'nearest', target: 'station' }),
  c('ch06', 'Rücke zum nächsten Versorgungswerk vor. Gehört es jemandem, würfle neu und zahle das Zehnfache der Augenzahl.', 'Advance to the nearest utility. If owned, roll again and pay ten times the dice total.', { kind: 'nearest', target: 'utility' }),
  c('ch07', 'Die Stadtkasse zahlt eine Dividende: Ziehe 50 Taler ein.', 'The city treasury pays a dividend: collect 50 Taler.', { kind: 'collect', amount: 50 }),
  c('ch08', 'Du findest eine Börse im Brunnen: Ziehe 150 Taler ein.', 'You find a purse in the fountain: collect 150 Taler.', { kind: 'collect', amount: 150 }),
  c('ch09', 'Gehe 3 Felder zurück.', 'Go back 3 spaces.', { kind: 'moveBy', n: -3 }),
  c('ch10', 'Ab in den Turm! Gehe direkt dorthin, ohne Start zu passieren.', 'Off to the Tower! Go directly there; do not pass Start.', { kind: 'goToJail' }),
  c('ch11', 'Du darfst den Turm kostenlos verlassen. Behalte diese Karte, bis du sie brauchst.', 'You may leave the Tower for free. Keep this card until you need it.', { kind: 'jailCard' }),
  c('ch12', 'Dein Dach muss repariert werden: Zahle 25 Taler je Haus und 100 Taler je Hotel.', 'Your roof needs mending: pay 25 Taler per house and 100 Taler per hotel.', { kind: 'repairs', perHouse: 25, perHotel: 100 }),
  c('ch13', 'Du richtest ein Stadtfest aus: Zahle jedem Mitspieler 50 Taler.', 'You host a town festival: pay each player 50 Taler.', { kind: 'payEach', amount: 50 }),
  c('ch14', 'Strafzettel für falsch geparkten Karren: Zahle 15 Taler.', 'Fine for a badly parked cart: pay 15 Taler.', { kind: 'pay', amount: 15 }),
  c('ch15', 'Eine Reise in den Norden: Rücke vor bis zum Franz-Josefs-Bahnhof. Kommst du über Start, ziehe 200 Taler ein.', 'A trip north: advance to Franz-Josefs-Bahnhof. If you pass Start, collect 200 Taler.', { kind: 'moveTo', space: SPACE.NORD_STATION }),
  c('ch16', 'Dein Geburtstag: Jeder Mitspieler schenkt dir 20 Taler.', "It's your birthday: every player gives you 20 Taler.", { kind: 'collectEach', amount: 20 }),
];

/** "Gemeinschaft" / "Community" deck. */
export const COMMUNITY_CARDS: Card[] = [
  c('co01', 'Rücke vor bis auf Start. Ziehe 200 Taler ein.', 'Advance to Start. Collect 200 Taler.', { kind: 'moveTo', space: SPACE.GO }),
  c('co02', 'Ein Rechenfehler der Stadtkasse zu deinen Gunsten: Ziehe 200 Taler ein.', 'A counting error in your favour: collect 200 Taler.', { kind: 'collect', amount: 200 }),
  c('co03', 'Arztrechnung für den Kutscher: Zahle 50 Taler.', "The coachman's doctor bill: pay 50 Taler.", { kind: 'pay', amount: 50 }),
  c('co04', 'Du verkaufst Honig vom Markt: Ziehe 45 Taler ein.', 'You sell honey at the market: collect 45 Taler.', { kind: 'collect', amount: 45 }),
  c('co05', 'Du darfst den Turm kostenlos verlassen. Behalte diese Karte, bis du sie brauchst.', 'You may leave the Tower for free. Keep this card until you need it.', { kind: 'jailCard' }),
  c('co06', 'Ab in den Turm! Gehe direkt dorthin, ohne Start zu passieren.', 'Off to the Tower! Go directly there; do not pass Start.', { kind: 'goToJail' }),
  c('co07', 'Nachbarschaftsfest: Jeder Mitspieler zahlt dir 10 Taler.', 'Neighbourhood party: every player pays you 10 Taler.', { kind: 'collectEach', amount: 10 }),
  c('co08', 'Schornsteinfeger-Rechnung: Zahle 40 Taler je Haus und 115 Taler je Hotel.', 'Chimney-sweep bill: pay 40 Taler per house and 115 Taler per hotel.', { kind: 'repairs', perHouse: 40, perHotel: 115 }),
  c('co09', 'Die Brunnenkasse zahlt aus: Ziehe 100 Taler ein.', 'The fountain fund pays out: collect 100 Taler.', { kind: 'collect', amount: 100 }),
  c('co10', 'Du spendest für die neue Glocke: Zahle 100 Taler.', 'You donate to the new bell: pay 100 Taler.', { kind: 'pay', amount: 100 }),
  c('co11', 'Du gewinnst den Backwettbewerb: Ziehe 25 Taler ein.', 'You win the baking contest: collect 25 Taler.', { kind: 'collect', amount: 25 }),
  c('co12', 'Spaziere zur Simmeringer Hauptstraße. Kommst du über Start, ziehe 200 Taler ein.', 'Stroll to Simmeringer Hauptstraße. If you pass Start, collect 200 Taler.', { kind: 'moveTo', space: SPACE.LINDENGASSE }),
  c('co13', 'Du erbst ein kleines Vermögen: Ziehe 100 Taler ein.', 'You inherit a small fortune: collect 100 Taler.', { kind: 'collect', amount: 100 }),
  c('co14', 'Schulgeld für die Stadtschule: Zahle 60 Taler.', 'Fees for the town school: pay 60 Taler.', { kind: 'pay', amount: 60 }),
  c('co15', 'Du lädst alle zum Kaffee ein: Zahle jedem Mitspieler 10 Taler.', 'You invite everyone for coffee: pay each player 10 Taler.', { kind: 'payEach', amount: 10 }),
  c('co16', 'Die Steuerrückzahlung kommt: Ziehe 20 Taler ein.', 'Your tax refund arrives: collect 20 Taler.', { kind: 'collect', amount: 20 }),
];
