export interface DepositPreset {
  amount: number;
  bonus: number;
}

export const BDT_DEPOSIT_PRESETS: DepositPreset[] = [
  { amount: 100, bonus: 2 },
  { amount: 500, bonus: 50 },
  { amount: 1000, bonus: 100 },
  { amount: 2000, bonus: 100 },
  { amount: 5000, bonus: 500 },
  { amount: 10000, bonus: 1000 },
  { amount: 20000, bonus: 1000 },
  { amount: 50000, bonus: 5000 }
];

export const BONUS_TURNOVER_MULTIPLIER = 10;

export function getDepositBonusForBdt(amountBdt: number): number {
  const amt = Number(amountBdt) || 0;
  if (amt < 100) return 0;
  const exact = BDT_DEPOSIT_PRESETS.find((p) => p.amount === Math.round(amt));
  if (exact) return exact.bonus;
  return +(amt * 0.02).toFixed(2);
}

export function getDepositBonusTurnover(bonusAmount: number): number {
  const b = Number(bonusAmount) || 0;
  if (b <= 0) return 0;
  return +(b * BONUS_TURNOVER_MULTIPLIER).toFixed(2);
}
