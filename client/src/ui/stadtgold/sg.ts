// Stadtgold UI helpers: language preference, names, money format, event texts, error texts.

import { useSyncExternalStore, type CSSProperties } from 'react';
import { stadtgold, type SgSeat, type SgToken } from '@tabletop/shared';

type State = stadtgold.State;
type GameEvent = stadtgold.GameEvent;
type Board = stadtgold.Board;
type OwnableSpace = stadtgold.OwnableSpace;

export type Lang = 'de' | 'en';

// ---------------------------------------------------------------------------------------------
// language (board / card names only; the UI chrome stays German)

const LANG_KEY = 'tabletop.sg.lang';
let lang: Lang = readLang();
const langListeners = new Set<() => void>();

/** German only (the language switch is gone); the English names stay for later. */
function readLang(): Lang {
  return 'de';
}

export function setLang(v: Lang) {
  if (v === lang) return;
  lang = v;
  try {
    localStorage.setItem(LANG_KEY, v);
  } catch {
    /* private mode */
  }
  langListeners.forEach((l) => l());
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (l) => {
      langListeners.add(l);
      return () => langListeners.delete(l);
    },
    () => lang,
    () => lang,
  );
}

// ---------------------------------------------------------------------------------------------
// tokens

export const TOKEN_NAME: Record<SgToken, string> = {
  traveler: 'Reisende(r) mit Hut',
  polarBear: 'Eisbär',
  robot: 'Roboter',
  snake: 'Schlange',
  beerMug: 'Bierkrug',
  redhead: 'Rotschopf',
  capybara: 'Wasserschwein',
  raccoon: 'Business-Waschbär',
  frog: 'Frosch',
  fox: 'Fuchs',
  ghost: 'Geist',
  penguin: 'Pinguin',
  astronaut: 'Astronaut(in)',
  duck: 'Quietscheente',
  golem: 'Steinriese',
  bigBear: 'Dicker Eisbär',
};

/** sets --pc (player colour) for CSS */
export function pcs(color: string): CSSProperties {
  return { ['--pc' as string]: color } as CSSProperties;
}

// ---------------------------------------------------------------------------------------------
// board

export function boardOf(s: State | null, settings?: stadtgold.Settings): Board {
  return stadtgold.getBoard(s?.boardId ?? settings?.boardId ?? 'city-gold');
}

export function spaceName(board: Board, i: number, l: Lang): string {
  return board.spaces[i]?.name[l] ?? `Feld ${i}`;
}

export function isOwnable(board: Board, i: number): boolean {
  const sp = board.spaces[i];
  return !!sp && stadtgold.isOwnable(sp);
}

export function ownable(board: Board, i: number): OwnableSpace | null {
  const sp = board.spaces[i];
  return sp && stadtgold.isOwnable(sp) ? sp : null;
}

/** colour swatch of a space (group colour, or a neutral tone for stations / utilities) */
export function spaceColor(board: Board, i: number): string {
  const sp = board.spaces[i];
  if (!sp) return '#888';
  if (sp.kind === 'property') return sp.color;
  if (sp.kind === 'station') return '#5b5f66';
  if (sp.kind === 'utility') return '#8a9aa8';
  return '#a89a86';
}

export const GROUP_NAME: Record<string, string> = {
  moss: 'Moos',
  sky: 'Himmel',
  rose: 'Rose',
  amber: 'Bernstein',
  crimson: 'Karmin',
  gold: 'Gold',
  pine: 'Kiefer',
  night: 'Nacht',
};

/** group key of an ownable space for grouping lists: property group, 'station' or 'utility' */
export function groupKey(board: Board, i: number): string {
  const sp = board.spaces[i];
  if (!sp) return '?';
  return sp.kind === 'property' ? sp.group : sp.kind;
}

export function groupLabel(board: Board, key: string): string {
  if (key === 'station') return 'Bahnhöfe';
  if (key === 'utility') return 'Werke';
  return GROUP_NAME[key] ?? key;
}

/** groups in board order */
export function groupOrder(board: Board): string[] {
  const keys: string[] = [];
  for (const sp of board.spaces) {
    if (!stadtgold.isOwnable(sp)) continue;
    const k = groupKey(board, sp.index);
    if (!keys.includes(k)) keys.push(k);
  }
  return keys;
}

/** a property of this space's group has buildings (then none of the group can be traded) */
export function groupHasBuildings(s: State, board: Board, i: number): boolean {
  const sp = board.spaces[i];
  if (!sp || sp.kind !== 'property') return false;
  return stadtgold.groupSpaces(board, sp.group).some((g) => (s.buildings[g.index] ?? 0) > 0);
}

// ---------------------------------------------------------------------------------------------
// money & people

export const fmt = new Intl.NumberFormat('de-DE');
/** Stadtgold's own currency sign (private-use glyph, drawn by the Taler font in ui/fonts) */
export const TALER = '\uE000';
export function money(n: number): string {
  return `${fmt.format(n)}\u202F${TALER}`;
}

export function playerName(s: State | null, seats: SgSeat[], id: string): string {
  return s?.players.find((p) => p.id === id)?.name ?? seats.find((p) => p.id === id)?.name ?? 'Jemand';
}

function partyName(s: State, id: string): string {
  if (id === stadtgold.BANK) return 'die Bank';
  if (id === stadtgold.POT) return 'den Topf';
  return s.players.find((p) => p.id === id)?.name ?? 'Jemand';
}

export function deckName(deck: stadtgold.DeckId, l: Lang): string {
  if (deck === 'chance') return l === 'en' ? 'Chance' : 'Zufall';
  return l === 'en' ? 'Community' : 'Gemeinschaft';
}

export function findCard(board: Board, deck: stadtgold.DeckId, id: string): stadtgold.Card | undefined {
  return (deck === 'chance' ? board.chance : board.community).find((c) => c.id === id);
}

// ---------------------------------------------------------------------------------------------
// event texts (history / toasts)

export interface EventText {
  text: string;
  /** a new turn begins: shown as a divider */
  divider?: boolean;
}

export function describeEvent(s: State, board: Board, ev: GameEvent, l: Lang): EventText | null {
  const n = (id: string) => partyName(s, id);
  const sp = (i: number) => spaceName(board, i, l);
  switch (ev.type) {
    case 'turnStarted':
      return { text: `${n(ev.player)} ist dran`, divider: true };
    case 'turnEnded':
      return null;
    case 'startRollTie':
      return { text: `Gleichstand mit ${ev.total}: ${ev.players.map(n).join(', ')} würfeln nochmal` };
    case 'startDecided':
      return { text: `${n(ev.player)} hat den höchsten Wurf und fängt an`, divider: true };
    case 'diceRolled':
      if (ev.forRent) return { text: `${n(ev.player)} würfelt für die Miete: ${ev.dice[0]} + ${ev.dice[1]}` };
      if (ev.forStart) return { text: `${n(ev.player)} würfelt um den Start: ${ev.dice[0] + ev.dice[1]}` };
      return { text: `${n(ev.player)} würfelt ${ev.dice[0]} + ${ev.dice[1]}${ev.doubles ? ' – Pasch!' : ''}` };
    case 'moved':
      if (ev.reason === 'jail') return null;
      return { text: `${n(ev.player)} ${ev.reason === 'card' ? 'rückt' : 'zieht'} auf ${sp(ev.to)}` };
    case 'paid': {
      const a = money(ev.amount);
      switch (ev.reason) {
        case 'go':
          return { text: `${n(ev.to)} kassiert ${a} über Start` };
        case 'rent':
          return { text: `${n(ev.from)} zahlt ${n(ev.to)} ${a} Miete` };
        case 'tax':
          return { text: `${n(ev.from)} zahlt ${a} Abgabe` };
        case 'jailFine':
          return { text: `${n(ev.from)} zahlt ${a} Kaution` };
        case 'mortgageInterest':
          return { text: `${n(ev.from)} zahlt ${a} Hypothekenzinsen` };
        case 'bankruptcy':
          return { text: `${n(ev.from)} übergibt ${a} an ${n(ev.to)}` };
        case 'card':
          if (ev.from === stadtgold.BANK) return { text: `${n(ev.to)} erhält ${a}` };
          if (ev.to === stadtgold.BANK || ev.to === stadtgold.POT) return { text: `${n(ev.from)} zahlt ${a}` };
          return { text: `${n(ev.from)} zahlt ${n(ev.to)} ${a}` };
        default:
          return null;
      }
    }
    case 'bought':
      return { text: `${n(ev.player)} kauft ${sp(ev.space)} für ${money(ev.price)}` };
    case 'auctionStarted':
      return { text: ev.seller ? `${n(ev.seller)} versteigert ${sp(ev.space)}` : `Versteigerung: ${sp(ev.space)}` };
    case 'auctionBid':
      return { text: `${n(ev.player)} bietet ${money(ev.amount)}` };
    case 'auctionPassed':
      return { text: ev.auto ? `${n(ev.player)} kann nicht mehr mitbieten` : `${n(ev.player)} steigt aus` };
    case 'auctionWon':
      return {
        text: ev.seller
          ? `${n(ev.player)} ersteigert ${sp(ev.space)} von ${n(ev.seller)} für ${money(ev.price)}`
          : `${n(ev.player)} ersteigert ${sp(ev.space)} für ${money(ev.price)}`,
      };
    case 'buySkipped':
      return { text: `${n(ev.player)} lässt ${sp(ev.space)} aus – bleibt frei` };
    case 'auctionNoSale':
      return { text: ev.seller ? `Kein Gebot – ${sp(ev.space)} bleibt bei ${n(ev.seller)}` : `${sp(ev.space)} bleibt bei der Bank` };
    case 'cardDrawn': {
      const card = findCard(board, ev.deck, ev.cardId);
      return { text: `${n(ev.player)} zieht ${deckName(ev.deck, l)}: „${card?.text[l] ?? '…'}“` };
    }
    case 'sentToJail':
      return {
        text: `${n(ev.player)} muss in den Turm${ev.reason === 'tripleDoubles' ? ' (drei Pasche)' : ''}`,
      };
    case 'jailRollFailed':
      return { text: `${n(ev.player)} würfelt keinen Pasch (${ev.jailTurns}. Versuch)` };
    case 'leftJail': {
      const how = {
        fine: 'zahlt die Kaution und ist frei',
        card: 'nutzt eine Freikarte und ist frei',
        doubles: 'würfelt einen Pasch und ist frei',
        forcedFine: 'muss die Kaution zahlen und ist frei',
      }[ev.how];
      return { text: `${n(ev.player)} ${how}` };
    }
    case 'built':
      return {
        text: ev.level >= 5 ? `${n(ev.player)} baut ein Hotel auf ${sp(ev.space)}` : `${n(ev.player)} baut ein Haus auf ${sp(ev.space)} (${ev.level})`,
      };
    case 'soldBuilding':
      return { text: `${n(ev.player)} verkauft ${ev.levelsSold === 1 ? 'ein Gebäude' : `${ev.levelsSold} Gebäude`} auf ${sp(ev.space)} (+${money(ev.proceeds)})` };
    case 'mortgaged':
      return { text: `${n(ev.player)} belastet ${sp(ev.space)} mit einer Hypothek (+${money(ev.amount)})` };
    case 'unmortgaged':
      return { text: `${n(ev.player)} löst die Hypothek auf ${sp(ev.space)} ab (${money(ev.cost)})` };
    case 'propertyTransferred':
      return ev.reason === 'bankruptcy' ? { text: `${sp(ev.space)} geht an ${n(ev.to)}` } : null;
    case 'propertyReturnedToBank':
      return { text: `${sp(ev.space)} geht zurück an die Bank` };
    case 'jailCardTransferred':
    case 'jailCardReturned':
      return null;
    case 'tradeProposed':
      return { text: `${n(ev.trade.from)} macht ${n(ev.trade.to)} ein Angebot` };
    case 'tradeAccepted':
      return { text: `${n(ev.trade.to)} nimmt das Angebot von ${n(ev.trade.from)} an` };
    case 'tradeDeclined':
      return { text: `${n(ev.trade.to)} lehnt das Angebot von ${n(ev.trade.from)} ab` };
    case 'tradeCountered':
      return { text: `${n(ev.trade.from)} macht ${n(ev.trade.to)} ein Gegenangebot` };
    case 'tradeCancelled':
      return { text: ev.why === 'proposer' ? `${n(ev.trade.from)} zieht ein Angebot zurück` : 'Ein Angebot ist nicht mehr gültig' };
    case 'raiseFunds':
      return { text: `${n(ev.player)} muss ${money(ev.amount)} aufbringen` };
    case 'bankrupt':
      return { text: `${n(ev.player)} ist bankrott` };
    case 'rentWaived':
      return { text: `Keine Miete – ${n(ev.owner)} sitzt im Gefängnis` };
    case 'snack':
      return { text: `Würstelstand: ${n(ev.player)} – ${stadtgold.snackById(ev.snack)?.text ?? ''}` };
    case 'potCollected':
      return { text: `${n(ev.player)} räumt den Topf ab: ${money(ev.amount)}` };
    case 'gameOver':
      return { text: `${n(ev.winner)} gewinnt das Spiel!` };
  }
}

// ---------------------------------------------------------------------------------------------
// engine errors

export const SG_ERROR_TEXT: Record<stadtgold.ErrorCode, string> = {
  stale: 'Das Spiel ist schon weiter – bitte nochmal.',
  gameOver: 'Das Spiel ist vorbei.',
  notYourTurn: 'Du bist gerade nicht dran.',
  wrongPhase: 'Das geht gerade nicht.',
  invalid: 'Ungültige Eingabe.',
  insufficientFunds: 'Dafür reicht dein Geld nicht.',
  notOwner: 'Das gehört dir nicht.',
  notAllowed: 'Das ist nach den Regeln nicht erlaubt.',
  noSupply: 'Du hast keine Häuser oder Hotels mehr übrig.',
  unknownPlayer: 'Unbekannter Spieler.',
  notFound: 'Das Angebot gibt es nicht mehr.',
};

// ---------------------------------------------------------------------------------------------
// settings choices

export const MONEY_CHOICES = [1000, 1500, 2000, 2500, 3000];
export const TIME_LIMIT_CHOICES = [0, 30, 45, 60, 90, 120];
export const TURN_TIMER_CHOICES = [0, 30, 60, 90, 120];
export const AUCTION_TIMER_CHOICES = [0, 10, 15, 20];
export const SPEED_LABEL: Record<stadtgold.AnimationSpeed, string> = { slow: 'Gemütlich', normal: 'Normal', fast: 'Flott' };

export function clock(ms: number): string {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

/** how a cash amount lies on the table / in the hand: some small change first, the rest in big notes (sums exactly) */
export function cashBreakdown(cash: number): Record<1 | 5 | 10 | 100 | 200, number> {
  let r = Math.max(0, Math.floor(cash));
  let n1 = r % 5;
  r -= n1;
  if (r >= 25) (n1 += 5), (r -= 5);
  let n5 = (r % 10) / 5;
  r -= n5 * 5;
  if (r >= 40) (n5 += 2), (r -= 10);
  let n10 = (r % 100) / 10;
  r -= n10 * 10;
  if (r >= 300) (n10 += 10), (r -= 100);
  let n100 = (r % 200) / 100;
  r -= n100 * 100;
  if (r >= 600) (n100 += 2), (r -= 200);
  return { 1: n1, 5: n5, 10: n10, 100: n100, 200: r / 200 };
}
