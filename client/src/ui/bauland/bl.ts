// Bauland UI helpers: names, money, field info.
import { bauland, type BlToken, type SgToken } from '@tabletop/shared';
import { TOKEN_NAME } from '../stadtgold/sg';

export const BL_TOKEN_NAME = (t: BlToken): string => (t === 'badger' ? 'Dachs' : t === 'motorcycle' ? 'Motorrad' : TOKEN_NAME[t as SgToken]);

export const money = (n: number, cur = '€') => `${n.toLocaleString('de-DE')} ${cur}`;

export const field = (i: number) => bauland.FIELDS[i]!;

export function playerName(g: bauland.State, id: string): string {
  if (id === bauland.BANK) return 'Bank';
  return g.players.find((p) => p.id === id)?.name ?? '?';
}

export const REASON: Record<bauland.PayReason, string> = {
  go: 'Über Los',
  rent: 'Miete',
  tax: 'Steuer',
  card: 'Karte',
  jailFine: 'Kaution',
  purchase: 'Kauf',
  auction: 'Versteigerung',
  build: 'Bau',
  sellBuilding: 'Verkauf Gebäude',
  mortgage: 'Hypothek',
  unmortgage: 'Hypothek abgelöst',
  trade: 'Tausch',
  bankruptcy: 'Bankrott',
};
