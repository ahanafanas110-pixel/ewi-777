export type TvIndicatorId = 'ema' | 'bb' | 'vwap' | 'rsi' | 'macd';

export interface TvIndicatorConfig {
  id: TvIndicatorId;
  shortLabel: string;
  tvTitle: string;
  description: string;
  paneType: 'overlay' | 'oscillator';
  primaryColor: string;
  secondaryColor?: string;
  tertiaryColor?: string;
}

export const TRADINGVIEW_INDICATORS: TvIndicatorConfig[] = [
  {
    id: 'ema',
    shortLabel: 'EMA',
    tvTitle: 'EMA Ribbon (9, 21)',
    description: 'Fast 9 & Slow 21 Exponential Moving Averages',
    paneType: 'overlay',
    primaryColor: '#2962FF',
    secondaryColor: '#FF6D00'
  },
  {
    id: 'bb',
    shortLabel: 'BB',
    tvTitle: 'Bollinger Bands (20, 2)',
    description: '20-period Basis SMA with ±2.0σ Upper/Lower Channel',
    paneType: 'overlay',
    primaryColor: '#2962FF',
    secondaryColor: '#089981',
    tertiaryColor: '#F23645'
  },
  {
    id: 'vwap',
    shortLabel: 'VWAP',
    tvTitle: 'VWAP Equilibrium',
    description: 'Session Volume Weighted Average Price',
    paneType: 'overlay',
    primaryColor: '#F59E0B'
  },
  {
    id: 'rsi',
    shortLabel: 'RSI',
    tvTitle: 'RSI (14)',
    description: 'Wilder Relative Strength Index (70 / 30 Levels)',
    paneType: 'oscillator',
    primaryColor: '#7E57C2'
  },
  {
    id: 'macd',
    shortLabel: 'MACD',
    tvTitle: 'MACD (12, 26, 9)',
    description: 'MACD Line, Signal Line & Momentum Histogram',
    paneType: 'oscillator',
    primaryColor: '#2962FF',
    secondaryColor: '#FF6D00',
    tertiaryColor: '#089981'
  }
];

export const DEFAULT_TV_INDICATORS: TvIndicatorId[] = ['ema', 'bb', 'rsi'];

export interface TvCandleInput {
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface ComputedTvIndicators {
  ema9: number[];
  ema21: number[];
  bbUpper: number[];
  bbMid: number[];
  bbLower: number[];
  vwap: number[];
  rsi14: number[];
  macdLine: number[];
  macdSignal: number[];
  macdHist: number[];
  latest: {
    ema9: number;
    ema21: number;
    emaBias: 'BULL' | 'BEAR';
    bbUpper: number;
    bbMid: number;
    bbLower: number;
    bbZone: 'UPPER' | 'LOWER' | 'MID';
    vwap: number;
    vwapBias: 'ABOVE' | 'BELOW';
    rsi14: number;
    rsiZone: 'OVERBOUGHT' | 'OVERSOLD' | 'BULL' | 'BEAR';
    macd: number;
    signal: number;
    hist: number;
    macdBias: 'BULL' | 'BEAR';
  };
}

function calcEmaSeries(values: number[], period: number): number[] {
  const n = values.length;
  if (n === 0) return [];
  const k = 2 / (period + 1);
  const out = new Array<number>(n);
  let ema = values[0];
  out[0] = ema;
  for (let i = 1; i < n; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

export function computeTradingViewIndicators(candles: TvCandleInput[]): ComputedTvIndicators {
  const n = candles.length;
  if (n === 0) {
    return {
      ema9: [],
      ema21: [],
      bbUpper: [],
      bbMid: [],
      bbLower: [],
      vwap: [],
      rsi14: [],
      macdLine: [],
      macdSignal: [],
      macdHist: [],
      latest: {
        ema9: 0,
        ema21: 0,
        emaBias: 'BULL',
        bbUpper: 0,
        bbMid: 0,
        bbLower: 0,
        bbZone: 'MID',
        vwap: 0,
        vwapBias: 'ABOVE',
        rsi14: 50,
        rsiZone: 'BULL',
        macd: 0,
        signal: 0,
        hist: 0,
        macdBias: 'BULL'
      }
    };
  }

  const closes = candles.map((c) => Number(c.close) || 0);
  const ema9 = calcEmaSeries(closes, 9);
  const ema21 = calcEmaSeries(closes, 21);

  // Bollinger Bands (20, 2.0)
  const bbUpper = new Array<number>(n);
  const bbMid = new Array<number>(n);
  const bbLower = new Array<number>(n);
  const bbWin = 20;
  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - bbWin + 1);
    const len = i - start + 1;
    let sum = 0;
    for (let j = start; j <= i; j++) sum += closes[j];
    const mean = sum / len;
    let sq = 0;
    for (let j = start; j <= i; j++) {
      const diff = closes[j] - mean;
      sq += diff * diff;
    }
    const std = Math.sqrt(sq / len);
    bbMid[i] = mean;
    bbUpper[i] = mean + std * 2;
    bbLower[i] = mean - std * 2;
  }

  // VWAP (Session / Rolling Equilibrium)
  const vwap = new Array<number>(n);
  let cumPV = 0;
  let cumV = 0;
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const typical = (Number(c.high) + Number(c.low) + Number(c.close)) / 3;
    const vol = Math.max(1, Number(c.volume || 10));
    cumPV += typical * vol;
    cumV += vol;
    vwap[i] = cumPV / cumV;
  }

  // Wilder RSI (14)
  const rsi14 = new Array<number>(n).fill(50);
  const rsiPeriod = 14;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i < n; i++) {
    const delta = closes[i] - closes[i - 1];
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? -delta : 0;
    if (i <= rsiPeriod) {
      avgGain += gain / rsiPeriod;
      avgLoss += loss / rsiPeriod;
      const denom = Math.max(1e-9, avgLoss);
      const rs = avgGain / denom;
      rsi14[i] = avgLoss === 0 && avgGain === 0 ? 50 : avgLoss === 0 ? 100 : +(100 - 100 / (1 + rs)).toFixed(2);
    } else {
      avgGain = (avgGain * (rsiPeriod - 1) + gain) / rsiPeriod;
      avgLoss = (avgLoss * (rsiPeriod - 1) + loss) / rsiPeriod;
      const denom = Math.max(1e-9, avgLoss);
      const rs = avgGain / denom;
      rsi14[i] = avgLoss === 0 && avgGain === 0 ? 50 : avgLoss === 0 ? 100 : +(100 - 100 / (1 + rs)).toFixed(2);
    }
  }

  // MACD (12, 26, 9)
  const ema12 = calcEmaSeries(closes, 12);
  const ema26 = calcEmaSeries(closes, 26);
  const macdLine = ema12.map((v, i) => v - ema26[i]);
  const macdSignal = calcEmaSeries(macdLine, 9);
  const macdHist = macdLine.map((v, i) => v - macdSignal[i]);

  const lastIdx = n - 1;
  const lastClose = closes[lastIdx];
  const lastRsi = rsi14[lastIdx];
  const lastUpper = bbUpper[lastIdx];
  const lastLower = bbLower[lastIdx];
  const lastVwap = vwap[lastIdx];
  const lastMacd = macdLine[lastIdx];
  const lastSig = macdSignal[lastIdx];
  const lastHist = macdHist[lastIdx];

  return {
    ema9,
    ema21,
    bbUpper,
    bbMid,
    bbLower,
    vwap,
    rsi14,
    macdLine,
    macdSignal,
    macdHist,
    latest: {
      ema9: ema9[lastIdx],
      ema21: ema21[lastIdx],
      emaBias: ema9[lastIdx] >= ema21[lastIdx] ? 'BULL' : 'BEAR',
      bbUpper: lastUpper,
      bbMid: bbMid[lastIdx],
      bbLower: lastLower,
      bbZone: lastClose >= lastUpper ? 'UPPER' : lastClose <= lastLower ? 'LOWER' : 'MID',
      vwap: lastVwap,
      vwapBias: lastClose >= lastVwap ? 'ABOVE' : 'BELOW',
      rsi14: lastRsi,
      rsiZone: lastRsi >= 70 ? 'OVERBOUGHT' : lastRsi <= 30 ? 'OVERSOLD' : lastRsi >= 50 ? 'BULL' : 'BEAR',
      macd: lastMacd,
      signal: lastSig,
      hist: lastHist,
      macdBias: lastMacd >= lastSig ? 'BULL' : 'BEAR'
    }
  };
}
