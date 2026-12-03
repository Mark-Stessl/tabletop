// Physical money: cash as notes/coins per denomination (greedy, largest first).
export const BANK_ID = 'bank';
export const DENOMS = [200, 100, 10, 5, 1] as const;

export function breakdown(cash: number): Record<number, number> {
  const out: Record<number, number> = {};
  let left = Math.max(0, Math.floor(cash));
  for (const d of DENOMS) {
    out[d] = Math.floor(left / d);
    left -= out[d] * d;
  }
  return out;
}
