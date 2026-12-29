import type { BinaryMarketCategory, BinaryMarketConfig } from '../types/index.ts';

export type OtcCategory = 'CURRENCIES' | 'CRYPTO' | 'COMMODITIES' | 'STOCKS';

export interface OtcMarketItem {
  symbol: string;
  shortName: string;
  displayName: string;
  category: OtcCategory;
  appCategory: BinaryMarketCategory;
  basePrice: number;
  decimals: number;
  volatility: number;
  payout1m: number; // integer percent, e.g. 92 = 92%
  payout5m: number;
  change24h: number;
  flagA: string;
  flagB?: string;
  accentColor: string;
  seed: number;
}

export const OTC_CATEGORIES: OtcCategory[] = ['CURRENCIES', 'CRYPTO', 'COMMODITIES', 'STOCKS'];

export const OTC_MARKETS: OtcMarketItem[] = [
  // CURRENCIES (All OTC — matching video pairs)
  { symbol: 'USD/MXN (OTC)', shortName: 'USD/MXN', displayName: 'US Dollar / Mexican Peso (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 17.8425, decimals: 4, volatility: 0.0085, payout1m: 92, payout5m: 91, change24h: -0.06, flagA: '🇺🇸', flagB: '🇲🇽', accentColor: '#10B981', seed: 101 },
  { symbol: 'USD/BDT (OTC)', shortName: 'USD/BDT', displayName: 'US Dollar / Bangladeshi Taka (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 119.85, decimals: 3, volatility: 0.042, payout1m: 89, payout5m: 90, change24h: 0.18, flagA: '🇺🇸', flagB: '🇧🇩', accentColor: '#059669', seed: 102 },
  { symbol: 'USD/IDR (OTC)', shortName: 'USD/IDR', displayName: 'US Dollar / Indonesian Rupiah (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 18365.4, decimals: 2, volatility: 0.55, payout1m: 88, payout5m: 85, change24h: -0.56, flagA: '🇺🇸', flagB: '🇮🇩', accentColor: '#0EA5E9', seed: 103 },
  { symbol: 'USD/PKR (OTC)', shortName: 'USD/PKR', displayName: 'US Dollar / Pakistani Rupee (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 278.42, decimals: 3, volatility: 0.065, payout1m: 89, payout5m: 86, change24h: -0.16, flagA: '🇺🇸', flagB: '🇵🇰', accentColor: '#16A34A', seed: 104 },
  { symbol: 'USD/INR (OTC)', shortName: 'USD/INR', displayName: 'US Dollar / Indian Rupee (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 84.315, decimals: 3, volatility: 0.018, payout1m: 86, payout5m: 82, change24h: -0.3, flagA: '🇺🇸', flagB: '🇮🇳', accentColor: '#F59E0B', seed: 105 },
  { symbol: 'AUD/JPY (OTC)', shortName: 'AUD/JPY', displayName: 'Australian Dollar / Yen (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 105.87, decimals: 3, volatility: 0.028, payout1m: 87, payout5m: 90, change24h: 0.04, flagA: '🇦🇺', flagB: '🇯🇵', accentColor: '#3B82F6', seed: 106 },
  { symbol: 'USD/JPY (OTC)', shortName: 'USD/JPY', displayName: 'US Dollar / Japanese Yen (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 153.45, decimals: 3, volatility: 0.032, payout1m: 92, payout5m: 88, change24h: 0.12, flagA: '🇺🇸', flagB: '🇯🇵', accentColor: '#22C55E', seed: 107 },
  { symbol: 'NZD/JPY (OTC)', shortName: 'NZD/JPY', displayName: 'NZ Dollar / Japanese Yen (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 92.64, decimals: 3, volatility: 0.025, payout1m: 91, payout5m: 93, change24h: -0.91, flagA: '🇳🇿', flagB: '🇯🇵', accentColor: '#06B6D4', seed: 108 },
  { symbol: 'EUR/JPY (OTC)', shortName: 'EUR/JPY', displayName: 'Euro / Japanese Yen (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 166.42, decimals: 3, volatility: 0.031, payout1m: 90, payout5m: 90, change24h: -0.14, flagA: '🇪🇺', flagB: '🇯🇵', accentColor: '#6366F1', seed: 109 },
  { symbol: 'GBP/NZD (OTC)', shortName: 'GBP/NZD', displayName: 'British Pound / NZD (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 2.1342, decimals: 4, volatility: 0.0008, payout1m: 90, payout5m: 90, change24h: 1.54, flagA: '🇬🇧', flagB: '🇳🇿', accentColor: '#0EA5E9', seed: 110 },
  { symbol: 'EUR/USD (OTC)', shortName: 'EUR/USD', displayName: 'Euro / US Dollar (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 1.0845, decimals: 5, volatility: 0.00022, payout1m: 89, payout5m: 85, change24h: -0.19, flagA: '🇪🇺', flagB: '🇺🇸', accentColor: '#2563EB', seed: 111 },
  { symbol: 'GBP/USD (OTC)', shortName: 'GBP/USD', displayName: 'British Pound / USD (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 1.2715, decimals: 5, volatility: 0.00025, payout1m: 88, payout5m: 90, change24h: -0.05, flagA: '🇬🇧', flagB: '🇺🇸', accentColor: '#38BDF8', seed: 112 },
  { symbol: 'AUD/USD (OTC)', shortName: 'AUD/USD', displayName: 'Australian Dollar / USD (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 0.6582, decimals: 5, volatility: 0.00018, payout1m: 85, payout5m: 90, change24h: 0.03, flagA: '🇦🇺', flagB: '🇺🇸', accentColor: '#14B8A6', seed: 113 },
  { symbol: 'EUR/GBP (OTC)', shortName: 'EUR/GBP', displayName: 'Euro / British Pound (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 0.8531, decimals: 5, volatility: 0.00019, payout1m: 85, payout5m: 89, change24h: -0.14, flagA: '🇪🇺', flagB: '🇬🇧', accentColor: '#818CF8', seed: 114 },
  { symbol: 'USD/ZAR (OTC)', shortName: 'USD/ZAR', displayName: 'US Dollar / SA Rand (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 18.145, decimals: 4, volatility: 0.0075, payout1m: 85, payout5m: 89, change24h: 0.07, flagA: '🇺🇸', flagB: '🇿🇦', accentColor: '#10B981', seed: 115 },
  { symbol: 'NZD/USD (OTC)', shortName: 'NZD/USD', displayName: 'NZ Dollar / US Dollar (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 0.5984, decimals: 5, volatility: 0.00017, payout1m: 84, payout5m: 90, change24h: 1.17, flagA: '🇳🇿', flagB: '🇺🇸', accentColor: '#0EA5E9', seed: 116 },
  { symbol: 'USD/NGN (OTC)', shortName: 'USD/NGN', displayName: 'US Dollar / Nigerian Naira (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 1584.2, decimals: 2, volatility: 0.42, payout1m: 84, payout5m: 86, change24h: 0.0, flagA: '🇺🇸', flagB: '🇳🇬', accentColor: '#22C55E', seed: 117 },
  { symbol: 'CAD/CHF (OTC)', shortName: 'CAD/CHF', displayName: 'Canadian Dollar / Swiss Franc (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 0.6318, decimals: 5, volatility: 0.00016, payout1m: 82, payout5m: 88, change24h: 0.27, flagA: '🇨🇦', flagB: '🇨🇭', accentColor: '#EF4444', seed: 118 },
  { symbol: 'AUD/CAD (OTC)', shortName: 'AUD/CAD', displayName: 'Australian Dollar / CAD (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 0.9142, decimals: 5, volatility: 0.00021, payout1m: 80, payout5m: 90, change24h: 0.26, flagA: '🇦🇺', flagB: '🇨🇦', accentColor: '#06B6D4', seed: 119 },
  { symbol: 'NZD/CAD (OTC)', shortName: 'NZD/CAD', displayName: 'NZ Dollar / CAD (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 0.8315, decimals: 5, volatility: 0.0002, payout1m: 79, payout5m: 84, change24h: -1.81, flagA: '🇳🇿', flagB: '🇨🇦', accentColor: '#3B82F6', seed: 120 },
  { symbol: 'NZD/CHF (OTC)', shortName: 'NZD/CHF', displayName: 'NZ Dollar / Swiss Franc (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 0.5284, decimals: 5, volatility: 0.00015, payout1m: 78, payout5m: 82, change24h: 0.98, flagA: '🇳🇿', flagB: '🇨🇭', accentColor: '#F43F5E', seed: 121 },
  { symbol: 'USD/DZD (OTC)', shortName: 'USD/DZD', displayName: 'US Dollar / Algerian Dinar (OTC)', category: 'CURRENCIES', appCategory: 'Forex', basePrice: 134.28, decimals: 3, volatility: 0.032, payout1m: 77, payout5m: 80, change24h: 0.0, flagA: '🇺🇸', flagB: '🇩🇿', accentColor: '#10B981', seed: 122 },

  // CRYPTO (All OTC)
  { symbol: 'BTC/USD (OTC)', shortName: 'BTC/USD', displayName: 'Bitcoin / US Dollar (OTC)', category: 'CRYPTO', appCategory: 'Crypto', basePrice: 89450.0, decimals: 2, volatility: 14.5, payout1m: 91, payout5m: 92, change24h: 2.14, flagA: '₿', accentColor: '#F59E0B', seed: 201 },
  { symbol: 'ETH/USD (OTC)', shortName: 'ETH/USD', displayName: 'Ethereum / US Dollar (OTC)', category: 'CRYPTO', appCategory: 'Crypto', basePrice: 3182.5, decimals: 2, volatility: 2.2, payout1m: 90, payout5m: 91, change24h: 1.48, flagA: 'Ξ', accentColor: '#818CF8', seed: 202 },
  { symbol: 'SOL/USD (OTC)', shortName: 'SOL/USD', displayName: 'Solana / US Dollar (OTC)', category: 'CRYPTO', appCategory: 'Crypto', basePrice: 192.45, decimals: 2, volatility: 0.36, payout1m: 88, payout5m: 90, change24h: 3.62, flagA: '◎', accentColor: '#06B6D4', seed: 203 },
  { symbol: 'BNB/USD (OTC)', shortName: 'BNB/USD', displayName: 'BNB / US Dollar (OTC)', category: 'CRYPTO', appCategory: 'Crypto', basePrice: 612.8, decimals: 2, volatility: 0.58, payout1m: 88, payout5m: 89, change24h: 0.84, flagA: '◈', accentColor: '#EAB308', seed: 204 },
  { symbol: 'XRP/USD (OTC)', shortName: 'XRP/USD', displayName: 'Ripple / US Dollar (OTC)', category: 'CRYPTO', appCategory: 'Crypto', basePrice: 2.482, decimals: 4, volatility: 0.0062, payout1m: 86, payout5m: 88, change24h: -0.72, flagA: '✕', accentColor: '#38BDF8', seed: 205 },
  { symbol: 'DOGE/USD (OTC)', shortName: 'DOGE/USD', displayName: 'Dogecoin / US Dollar (OTC)', category: 'CRYPTO', appCategory: 'Crypto', basePrice: 0.3245, decimals: 5, volatility: 0.00085, payout1m: 85, payout5m: 87, change24h: 4.15, flagA: 'Ð', accentColor: '#FBBF24', seed: 206 },

  // COMMODITIES (All OTC)
  { symbol: 'Gold (OTC)', shortName: 'Gold', displayName: 'Gold Spot XAU/USD (OTC)', category: 'COMMODITIES', appCategory: 'Commodities', basePrice: 2685.5, decimals: 2, volatility: 1.05, payout1m: 92, payout5m: 93, change24h: 0.64, flagA: 'Au', accentColor: '#F59E0B', seed: 301 },
  { symbol: 'Silver (OTC)', shortName: 'Silver', displayName: 'Silver Spot XAG/USD (OTC)', category: 'COMMODITIES', appCategory: 'Commodities', basePrice: 31.425, decimals: 3, volatility: 0.042, payout1m: 89, payout5m: 90, change24h: 0.92, flagA: 'Ag', accentColor: '#94A3B8', seed: 302 },
  { symbol: 'Crude Oil (OTC)', shortName: 'WTI Oil', displayName: 'US Crude Oil WTI (OTC)', category: 'COMMODITIES', appCategory: 'Commodities', basePrice: 71.84, decimals: 3, volatility: 0.095, payout1m: 87, payout5m: 88, change24h: -0.45, flagA: '🛢', accentColor: '#14B8A6', seed: 303 },
  { symbol: 'Natural Gas (OTC)', shortName: 'NatGas', displayName: 'Natural Gas Spot (OTC)', category: 'COMMODITIES', appCategory: 'Commodities', basePrice: 3.124, decimals: 4, volatility: 0.0068, payout1m: 84, payout5m: 86, change24h: 1.28, flagA: '🔥', accentColor: '#38BDF8', seed: 304 },

  // STOCKS (All OTC)
  { symbol: 'Apple (OTC)', shortName: 'AAPL', displayName: 'Apple Inc. (OTC)', category: 'STOCKS', appCategory: 'Indices', basePrice: 229.85, decimals: 2, volatility: 0.28, payout1m: 88, payout5m: 90, change24h: 0.78, flagA: 'A', accentColor: '#E2E8F0', seed: 401 },
  { symbol: 'Tesla (OTC)', shortName: 'TSLA', displayName: 'Tesla Motors (OTC)', category: 'STOCKS', appCategory: 'Indices', basePrice: 348.4, decimals: 2, volatility: 0.65, payout1m: 87, payout5m: 89, change24h: 2.34, flagA: 'T', accentColor: '#EF4444', seed: 402 },
  { symbol: 'Microsoft (OTC)', shortName: 'MSFT', displayName: 'Microsoft Corp. (OTC)', category: 'STOCKS', appCategory: 'Indices', basePrice: 418.2, decimals: 2, volatility: 0.42, payout1m: 86, payout5m: 88, change24h: 0.51, flagA: 'M', accentColor: '#38BDF8', seed: 403 },
  { symbol: 'Amazon (OTC)', shortName: 'AMZN', displayName: 'Amazon.com Inc. (OTC)', category: 'STOCKS', appCategory: 'Indices', basePrice: 204.65, decimals: 2, volatility: 0.34, payout1m: 85, payout5m: 87, change24h: -0.36, flagA: 'Z', accentColor: '#F59E0B', seed: 404 }
];

export const OTC_MARKET_MAP: Record<string, OtcMarketItem> = Object.fromEntries(
  OTC_MARKETS.map((m) => [m.symbol, m])
);

export const OTC_AS_BINARY_MARKETS: BinaryMarketConfig[] = OTC_MARKETS.map((m) => ({
  symbol: m.symbol,
  name: m.displayName,
  category: m.appCategory,
  basePrice: m.basePrice,
  decimals: m.decimals,
  volatility: m.volatility,
  payoutRate: +(m.payout1m / 100).toFixed(2)
}));

/**
 * Deterministic pseudo-random helper for realistic synced OTC candles.
 */
function seededRand(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453123;
  return x - Math.floor(x);
}

export interface OtcCandle {
  bucket: number;
  timeSec: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

/**
 * Compute smooth, continuous OTC price at a given fractional timestamp (seconds).
 */
export function getOtcLivePrice(item: OtcMarketItem, nowSec: number): number {
  const t = nowSec;
  const s = item.seed * 0.731;
  const v = item.volatility;
  // Multi-harmonic organic walk so price smoothly trends, pulls back, and bounces
  const wave =
    Math.sin(t * 0.011 + s) * 14.0 +
    Math.sin(t * 0.037 + s * 1.9) * 7.5 +
    Math.cos(t * 0.095 + s * 3.1) * 3.8 +
    Math.sin(t * 0.28 + s * 5.2) * 1.9 +
    Math.cos(t * 0.85 + s * 7.4) * 0.95 +
    Math.sin(t * 1.9 + s * 11.7) * 0.48;
  return +(item.basePrice + wave * v * 0.65).toFixed(item.decimals);
}

/**
 * Generate N historical + live candlestick bars for any timeframe (5s..86400s).
 */
export function getOtcCandles(
  item: OtcMarketItem,
  timeframeSec: number,
  nowSec: number,
  count = 54
): OtcCandle[] {
  const tf = Math.max(5, timeframeSec);
  const currentBucket = Math.floor(nowSec / tf);
  const candles: OtcCandle[] = [];

  for (let i = count - 1; i >= 0; i--) {
    const bucket = currentBucket - i;
    const tStart = bucket * tf;
    const isLive = i === 0;
    const tEnd = isLive ? nowSec : (bucket + 1) * tf;

    const open = getOtcLivePrice(item, tStart);
    const close = getOtcLivePrice(item, tEnd);

    // Sample interior points so wicks match real price movement smoothly
    let high = Math.max(open, close);
    let low = Math.min(open, close);
    const samples = isLive ? 6 : 8;
    for (let k = 1; k < samples; k++) {
      const tk = tStart + ((tEnd - tStart) * k) / samples;
      const p = getOtcLivePrice(item, tk);
      if (p > high) high = p;
      if (p < low) low = p;
    }

    // Subtle organic wick extension for candlestick authenticity
    const wickUp = seededRand(bucket * 1.37 + item.seed) * item.volatility * (tf >= 60 ? 0.55 : 0.3);
    const wickDn = seededRand(bucket * 2.91 + item.seed + 17) * item.volatility * (tf >= 60 ? 0.55 : 0.3);
    high = +(high + wickUp).toFixed(item.decimals);
    low = +(low - wickDn).toFixed(item.decimals);

    candles.push({
      bucket,
      timeSec: tStart,
      open,
      high,
      low,
      close
    });
  }

  return candles;
}

export function formatOtcPrice(price: number, decimals: number): string {
  if (!Number.isFinite(price)) return '0.00';
  return price.toFixed(decimals);
}

export function formatOtcClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
