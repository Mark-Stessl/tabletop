// The sausage stand at the rest stop: landing there draws one of these small surprises.

export interface Snack {
  id: string;
  /** gain / pay: with the bank; fromAll / toAll: with every other player */
  kind: 'gain' | 'pay' | 'fromAll' | 'toAll';
  amount: number;
  text: string;
}

export const SNACKS: readonly Snack[] = [
  { id: 'tip', kind: 'gain', amount: 50, text: 'Trinkgeld gefunden' },
  { id: 'bottles', kind: 'gain', amount: 20, text: 'Pfandflaschen zurückgebracht' },
  { id: 'scratch', kind: 'gain', amount: 100, text: 'Rubbellos mit Gewinn' },
  { id: 'friend', kind: 'gain', amount: 30, text: 'Ein alter Freund zahlt seine Schulden' },
  { id: 'invited', kind: 'fromAll', amount: 10, text: 'Alle laden dich ein' },
  { id: 'round', kind: 'toAll', amount: 10, text: 'Eine Runde Würstel für alle' },
  { id: 'parking', kind: 'pay', amount: 30, text: 'Strafzettel fürs Parken' },
  { id: 'mustard', kind: 'pay', amount: 15, text: 'Senf aufs Hemd – ab in die Putzerei' },
  { id: 'kaese', kind: 'pay', amount: 20, text: 'Käsekrainer und Almdudler' },
  { id: 'radar', kind: 'pay', amount: 50, text: 'Geblitzt auf der Anfahrt' },
];

export const snackById = (id: string): Snack | undefined => SNACKS.find((s) => s.id === id);
