import { WinGoBet, WinGoMode } from '../types';

export interface EnergyDigitRank {
  digit: number;
  sharePct: number;
  rank: number; // 1..10
  rankDelta: number; // positive = climbed, negative = dropped
  poolAmount: number;
}

export interface EnergyJackpotEntry {
  maskedUser: string;
  amount: number;
}

export interface EnergyPanelData {
  gameCode: string;
  mode: WinGoMode;
  periodNumber: string;
  timeRemaining: number;
  durationSec: number;
  isLocked: boolean;
  isFinalBoost: boolean;
  userEnergy: number;
  maxEnergy: number;
  digits: EnergyDigitRank[];
  hot3: number[];
  cold3: number[];
  jackpotFeed: EnergyJackpotEntry[];
  source: 'server' | 'synced' | 'upstream';
  updatedAt?: number;
}

export const MODE_TO_GAME_CODE: Record<WinGoMode, string> = {
  '30s': 'WinGo_30S',
  '1m': 'WinGo_1M',
  '3m': 'WinGo_3M',
  '5m': 'WinGo_5M'
};

export const MODE_DURATION_SEC: Record<WinGoMode, number> = {
  '30s': 30,
  '1m': 60,
  '3m': 180,
  '5m': 300
};

export const ENERGY_RANK_BONUS_PCT: Record<number, number> = {
  1: 100,
  2: 80,
  3: 50
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 0.0001 + 1.2345) * 43758.5453;
  return x - Math.floor(x);
}

export function computeUserRoundEnergy(
  bets: Pick<WinGoBet, 'periodNumber' | 'mode' | 'type' | 'totalAmount'>[],
  mode: WinGoMode,
  periodNumber: string
): number {
  const numBets = bets.filter(
    (b) => b.periodNumber === periodNumber && b.mode === mode && b.type === 'number'
  );
  if (numBets.length === 0) return 0;
  const totalWagered = numBets.reduce((sum, b) => sum + Math.max(0, Number(b.totalAmount) || 0), 0);
  const raw = 10 + Math.floor(totalWagered / 50);
  return Math.min(100, Math.max(10, raw));
}

function computeSnapshotRanks(
  mode: WinGoMode,
  periodNumber: string,
  elapsedBucket: number,
  livePoolByDigit: number[]
): { digits: Array<{ digit: number; sharePct: number; rank: number; poolAmount: number }> } {
  // First ~2 seconds of every new round start balanced at 10% each just like live Energy Boost
  if (elapsedBucket <= 0) {
    return {
      digits: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d, idx) => ({
        digit: d,
        sharePct: 10,
        rank: idx + 1,
        poolAmount: livePoolByDigit[d] || 0
      }))
    };
  }

  const weights = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
    const baseSeed = hashSeed(`${mode}:${periodNumber}:d${d}`);
    const stepSeed = hashSeed(`${mode}:${periodNumber}:b${elapsedBucket}:d${d}`);
    const prevStepSeed = hashSeed(`${mode}:${periodNumber}:b${Math.max(1, elapsedBucket - 1)}:d${d}`);
    const baseAffinity = 0.65 + seededUnit(baseSeed) * 0.9;
    const wave = 0.72 + (seededUnit(stepSeed) * 0.65 + seededUnit(prevStepSeed) * 0.35) * 0.7;
    const userBoost = (livePoolByDigit[d] || 0) * 0.14;
    return Math.max(12, Math.round(100 * baseAffinity * wave + userBoost));
  });

  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  const rawShares = weights.map((w) => (w / sumW) * 100);
  const floorShares = rawShares.map((v) => Math.max(4, Math.floor(v)));
  let remainder = 100 - floorShares.reduce((a, b) => a + b, 0);

  const byFraction = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort(
    (a, b) => rawShares[b] - Math.floor(rawShares[b]) - (rawShares[a] - Math.floor(rawShares[a]))
  );
  let cursor = 0;
  while (remainder > 0 && cursor < 20) {
    const idx = byFraction[cursor % 10];
    floorShares[idx] += 1;
    remainder -= 1;
    cursor += 1;
  }
  while (remainder < 0 && cursor < 20) {
    const idx = byFraction[9 - (cursor % 10)];
    if (floorShares[idx] > 4) {
      floorShares[idx] -= 1;
      remainder += 1;
    }
    cursor += 1;
  }

  // Sort to assign rank 1..10 (ties broken by exact floating weight then digit)
  const sortedIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort((a, b) => {
    if (floorShares[b] !== floorShares[a]) return floorShares[b] - floorShares[a];
    if (weights[b] !== weights[a]) return weights[b] - weights[a];
    return a - b;
  });

  const rankByDigit = new Array(10).fill(10);
  sortedIndices.forEach((d, idx) => {
    rankByDigit[d] = idx + 1;
  });

  return {
    digits: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({
      digit: d,
      sharePct: floorShares[d],
      rank: rankByDigit[d],
      poolAmount: livePoolByDigit[d] || 0
    }))
  };
}

export function buildJackpotFeed(periodNumber: string): EnergyJackpotEntry[] {
  const prefixes = ['YA0Q', 'C5AK', 'K3O7', 'QJSB', 'R9M2', 'B4XT'];
  const suffixes = ['WZU', '5I1', 'QY2', 'M6D', '8LP', 'K4N'];
  const baseAmounts = [18618, 42132, 28832, 68674, 15420, 34950];
  const shift = hashSeed(periodNumber || '0') % prefixes.length;
  return [0, 1, 2, 3].map((offset) => {
    const i = (shift + offset) % prefixes.length;
    const jitter = ((hashSeed(`${periodNumber}:${i}`) % 9) - 4) * 120;
    return {
      maskedUser: `${prefixes[i]}****${suffixes[i]}`,
      amount: Math.max(2500, baseAmounts[i] + jitter)
    };
  });
}

export function computeLocalEnergyPanel(params: {
  mode: WinGoMode;
  periodNumber: string;
  timeRemaining: number;
  userBets?: Pick<WinGoBet, 'periodNumber' | 'mode' | 'type' | 'value' | 'totalAmount'>[];
  allRoundNumberBets?: Pick<WinGoBet, 'periodNumber' | 'mode' | 'type' | 'value' | 'totalAmount'>[];
}): EnergyPanelData {
  const { mode, periodNumber, timeRemaining, userBets = [], allRoundNumberBets = [] } = params;
  const dur = MODE_DURATION_SEC[mode] || 30;
  const clampedRem = Math.max(0, Math.min(dur, Math.round(timeRemaining)));
  const isLocked = clampedRem <= 5;
  const isFinalBoost = clampedRem > 5 && clampedRem <= 8;

  // Freeze ranking evolution at t = 5s remaining ("Ranking locked")
  const lockSeconds = Math.max(0, dur - 5);
  const effectiveElapsed = isLocked ? lockSeconds : Math.max(0, dur - clampedRem);
  const bucketSize = 5;
  const curBucket = effectiveElapsed < 5 ? 0 : Math.floor(effectiveElapsed / bucketSize);
  const prevBucket = curBucket <= 1 ? 0 : curBucket - 1;

  const livePoolByDigit = new Array(10).fill(0);
  const roundPoolBets = allRoundNumberBets.length > 0 ? allRoundNumberBets : userBets;
  roundPoolBets.forEach((b) => {
    if (b.periodNumber === periodNumber && b.mode === mode && b.type === 'number') {
      const d = Number(b.value);
      if (Number.isInteger(d) && d >= 0 && d <= 9) {
        livePoolByDigit[d] += Math.max(0, Number(b.totalAmount) || 0);
      }
    }
  });

  const currentSnap = computeSnapshotRanks(mode, periodNumber, curBucket, livePoolByDigit);
  const prevSnap = computeSnapshotRanks(mode, periodNumber, prevBucket, livePoolByDigit);

  const digits: EnergyDigitRank[] = currentSnap.digits.map((item) => {
    const prevRank = prevSnap.digits[item.digit]?.rank ?? item.rank;
    const rankDelta = curBucket === 0 ? 0 : prevRank - item.rank;
    return {
      digit: item.digit,
      sharePct: item.sharePct,
      rank: item.rank,
      rankDelta,
      poolAmount: item.poolAmount
    };
  });

  const sortedByRank = [...digits].sort((a, b) => a.rank - b.rank);
  const hot3 = sortedByRank.slice(0, 3).map((d) => d.digit);
  const cold3 = sortedByRank.slice(-3).reverse().map((d) => d.digit);
  const userEnergy = computeUserRoundEnergy(userBets, mode, periodNumber);

  return {
    gameCode: MODE_TO_GAME_CODE[mode] || 'WinGo_30S',
    mode,
    periodNumber,
    timeRemaining: clampedRem,
    durationSec: dur,
    isLocked,
    isFinalBoost,
    userEnergy,
    maxEnergy: 100,
    digits,
    hot3,
    cold3,
    jackpotFeed: buildJackpotFeed(periodNumber),
    source: 'synced'
  };
}
