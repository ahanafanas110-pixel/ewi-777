import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  TrendingUp,
  TrendingDown,
  Clock,
  ArrowLeft,
  ChevronDown,
  X,
  Plus,
  Minus,
  Globe2,
  Bell,
  Briefcase,
  MoreHorizontal,
  CalendarClock,
  Trash2,
  Layers,
  Crown,
  Flame,
  BarChart2,
  SlidersHorizontal,
  Check
} from 'lucide-react';
import { GoldMarketLogo, BinaryWaterdropLogo } from '../components/BrandLogos';
import { OtcBinaryTerminal } from '../components/OtcBinaryTerminal';
import { BINARY_MARKETS, BINARY_MARKET_MAP } from '../constants/markets';
import { BinaryMarketCategory, BinaryMarketConfig, TradeCurrency } from '../types';
import {
  formatTimeWithOffset,
  formatDateWithOffset,
  formatOffsetLabel,
  getSyncedBinaryCandlesForTimeframe,
  formatCountdownClock
} from '../utils/syncedMarkets';
import {
  computeTradingViewIndicators,
  DEFAULT_TV_INDICATORS,
  TRADINGVIEW_INDICATORS,
  TvIndicatorId
} from '../utils/tradingIndicators';

const BINARY_ONLY_CATEGORIES: Array<'All' | BinaryMarketCategory> = [
  'All',
  'Crypto',
  'Forex',
  'Indices'
];

// Independent candle chart intervals (controlled by ••• 3-dot button on chart)
const CANDLE_INTERVALS = [
  { label: '30s', sec: 30 },
  { label: '1m', sec: 60 },
  { label: '2m', sec: 120 },
  { label: '3m', sec: 180 },
  { label: '5m', sec: 300 },
  { label: '15m', sec: 900 },
  { label: '30m', sec: 1800 }
];

// Trade expiry presets (controlled by Timer box in order panel)
const EXPIRY_PRESETS = [
  { label: '30s', short: '00:30', sec: 30 },
  { label: '1m', short: '01:00', sec: 60 },
  { label: '3m', short: '03:00', sec: 180 },
  { label: '5m', short: '05:00', sec: 300 },
  { label: '15m', short: '15:00', sec: 900 },
  { label: '30m', short: '30:00', sec: 1800 },
  { label: '1h', short: '01:00h', sec: 3600 },
  { label: '1d', short: '1d', sec: 86400 },
  { label: '15d', short: '15d', sec: 1296000 },
  { label: '30d', short: '30d', sec: 2592000 }
];

const QUICK_AMOUNTS = [10, 50, 100, 500, 1000];

interface MarketVisualMeta {
  tag: string;
  glyph: string;
  secondaryGlyph?: string;
  badgeGradient: string;
  secondaryBg?: string;
  accentHex: string;
  areaRgba: string;
  chipBorder: string;
  chipBg: string;
  bullCol: string;
  bearCol: string;
  shortDesc: string;
}

const MARKET_VISUALS: Record<string, MarketVisualMeta> = {
  // Crypto — Distinct Coin Identity & Accent Palette
  'BTC/USDT': {
    tag: 'CRYPTO',
    glyph: '₿',
    badgeGradient: 'from-amber-500 to-orange-600',
    accentHex: '#F59E0B',
    areaRgba: 'rgba(245, 158, 11, 0.14)',
    chipBorder: 'border-amber-500/35',
    chipBg: 'bg-amber-500/12',
    bullCol: '#10B981',
    bearCol: '#EF4444',
    shortDesc: 'Digital Gold Spot'
  },
  'ETH/USDT': {
    tag: 'CRYPTO',
    glyph: 'Ξ',
    badgeGradient: 'from-indigo-500 to-violet-600',
    accentHex: '#6366F1',
    areaRgba: 'rgba(99, 102, 241, 0.14)',
    chipBorder: 'border-indigo-300',
    chipBg: 'bg-violet-500/12',
    bullCol: '#3E4D78',
    bearCol: '#F43F5E',
    shortDesc: 'Smart Contract L1'
  },
  'BNB/USDT': {
    tag: 'CRYPTO',
    glyph: '◈',
    badgeGradient: 'from-yellow-400 to-amber-500',
    accentHex: '#CA8A04',
    areaRgba: 'rgba(234, 179, 8, 0.15)',
    chipBorder: 'border-yellow-300',
    chipBg: 'bg-amber-500/12',
    bullCol: '#059669',
    bearCol: '#DC2626',
    shortDesc: 'Exchange Chain'
  },
  'SOL/USDT': {
    tag: 'CRYPTO',
    glyph: '◎',
    badgeGradient: 'from-violet-600 via-fuchsia-500 to-cyan-500',
    accentHex: '#EF4444',
    areaRgba: 'rgba(239,68,68, 0.15)',
    chipBorder: 'border-violet-300',
    chipBg: 'bg-violet-500/12',
    bullCol: '#2B0F14',
    bearCol: '#E11D48',
    shortDesc: 'High-Speed L1'
  },
  'XRP/USDT': {
    tag: 'CRYPTO',
    glyph: '✕',
    badgeGradient: 'from-sky-500 to-blue-700',
    accentHex: '#2B3B6B',
    areaRgba: 'rgba(2, 132, 199, 0.14)',
    chipBorder: 'border-sky-300',
    chipBg: 'bg-violet-500/12',
    bullCol: '#10B981',
    bearCol: '#F43F5E',
    shortDesc: 'Cross-Border FX'
  },

  // Forex — Dual Currency Pair Shields
  'EUR/USD': {
    tag: 'FOREX',
    glyph: '€',
    secondaryGlyph: '$',
    badgeGradient: 'from-blue-600 to-indigo-700',
    secondaryBg: 'from-emerald-500 to-teal-600',
    accentHex: '#059669',
    areaRgba: 'rgba(5, 150, 105, 0.13)',
    chipBorder: 'border-emerald-300',
    chipBg: 'bg-emerald-500/12',
    bullCol: '#059669',
    bearCol: '#EF4444',
    shortDesc: 'Major FX Pair'
  },
  'GBP/USD': {
    tag: 'FOREX',
    glyph: '£',
    secondaryGlyph: '$',
    badgeGradient: 'from-rose-600 to-blue-700',
    secondaryBg: 'from-sky-500 to-cyan-600',
    accentHex: '#2C375D',
    areaRgba: 'rgba(14, 165, 233, 0.13)',
    chipBorder: 'border-sky-300',
    chipBg: 'bg-violet-500/12',
    bullCol: '#13131C',
    bearCol: '#E11D48',
    shortDesc: 'Cable Sterling'
  },
  'USD/JPY': {
    tag: 'FOREX',
    glyph: '$',
    secondaryGlyph: '¥',
    badgeGradient: 'from-emerald-600 to-teal-700',
    secondaryBg: 'from-rose-500 to-red-600',
    accentHex: '#3E4D78',
    areaRgba: 'rgba(20, 184, 166, 0.13)',
    chipBorder: 'border-teal-300',
    chipBg: 'bg-violet-500/12',
    bullCol: '#311016',
    bearCol: '#E11D48',
    shortDesc: 'Tokyo Session'
  },
  'AUD/USD': {
    tag: 'FOREX',
    glyph: 'A$',
    secondaryGlyph: '$',
    badgeGradient: 'from-cyan-600 to-blue-700',
    secondaryBg: 'from-amber-500 to-orange-600',
    accentHex: '#2563EB',
    areaRgba: 'rgba(37, 99, 235, 0.13)',
    chipBorder: 'border-blue-300',
    chipBg: 'bg-violet-500/12',
    bullCol: '#10B981',
    bearCol: '#EF4444',
    shortDesc: 'Aussie Commodity FX'
  },
  'USD/CHF': {
    tag: 'FOREX',
    glyph: '$',
    secondaryGlyph: 'Fr',
    badgeGradient: 'from-slate-700 to-slate-900',
    secondaryBg: 'from-red-500 to-rose-600',
    accentHex: '#E11D48',
    areaRgba: 'rgba(225, 29, 72, 0.12)',
    chipBorder: 'border-rose-300',
    chipBg: 'bg-rose-500/12',
    bullCol: '#10B981',
    bearCol: '#E11D48',
    shortDesc: 'Swissie Safe Haven'
  },
  'EUR/JPY': {
    tag: 'FOREX',
    glyph: '€',
    secondaryGlyph: '¥',
    badgeGradient: 'from-indigo-600 to-blue-700',
    secondaryBg: 'from-rose-500 to-pink-600',
    accentHex: '#311016',
    areaRgba: 'rgba(44, 54, 88, 0.13)',
    chipBorder: 'border-teal-300',
    chipBg: 'bg-violet-500/12',
    bullCol: '#3E4D78',
    bearCol: '#F43F5E',
    shortDesc: 'Euro-Yen Cross'
  },

  // Commodities — 24K Spot Gold
  'XAU/USD': {
    tag: '24K GOLD',
    glyph: 'Au',
    badgeGradient: 'from-violet-500 via-yellow-500 to-amber-600',
    accentHex: '#D97706',
    areaRgba: 'rgba(245, 158, 11, 0.14)',
    chipBorder: 'border-amber-500/35',
    chipBg: 'bg-amber-500/12',
    bullCol: '#10B981',
    bearCol: '#EF4444',
    shortDesc: '24K Spot Bullion'
  },

  // Indices — Exchange Shields
  US30: {
    tag: 'INDEX',
    glyph: '30',
    badgeGradient: 'from-blue-700 to-slate-900',
    accentHex: '#2563EB',
    areaRgba: 'rgba(37, 99, 235, 0.14)',
    chipBorder: 'border-blue-300',
    chipBg: 'bg-violet-500/12',
    bullCol: '#10B981',
    bearCol: '#EF4444',
    shortDesc: 'Dow Jones Industrial'
  },
  NAS100: {
    tag: 'INDEX',
    glyph: 'N1',
    badgeGradient: 'from-cyan-600 to-teal-700',
    accentHex: '#13131C',
    areaRgba: 'rgba(28, 36, 62, 0.15)',
    chipBorder: 'border-cyan-300',
    chipBg: 'bg-violet-500/12',
    bullCol: '#2B0F14',
    bearCol: '#F43F5E',
    shortDesc: 'Nasdaq Tech 100'
  },
  SPX500: {
    tag: 'INDEX',
    glyph: '500',
    badgeGradient: 'from-rose-600 to-red-800',
    accentHex: '#DC2626',
    areaRgba: 'rgba(220, 38, 38, 0.13)',
    chipBorder: 'border-rose-300',
    chipBg: 'bg-rose-500/12',
    bullCol: '#10B981',
    bearCol: '#DC2626',
    shortDesc: 'S&P 500 Benchmark'
  }
};

function getMarketVisual(symbol: string): MarketVisualMeta {
  return (
    MARKET_VISUALS[symbol] || {
      tag: 'MARKET',
      glyph: symbol.slice(0, 2),
      badgeGradient: 'from-cyan-600 to-teal-600',
      accentHex: '#13131C',
      areaRgba: 'rgba(28, 36, 62, 0.14)',
      chipBorder: 'border-cyan-300',
      chipBg: 'bg-violet-500/12',
      bullCol: '#10B981',
      bearCol: '#EF4444',
      shortDesc: 'Live Market'
    }
  );
}

const MarketAssetEmblem: React.FC<{ symbol: string; size?: 'sm' | 'md' | 'lg' }> = ({
  symbol,
  size = 'md'
}) => {
  if (symbol === 'XAU/USD') {
    return <GoldMarketLogo size={size === 'lg' ? 40 : size === 'sm' ? 28 : 34} />;
  }
  if (symbol === 'BINARY_WATERDROP') {
    return <BinaryWaterdropLogo size={size === 'lg' ? 40 : size === 'sm' ? 28 : 34} />;
  }
  const meta = getMarketVisual(symbol);
  const dim =
    size === 'lg'
      ? 'w-10 h-10 text-xs'
      : size === 'sm'
      ? 'w-6 h-6 text-[9px]'
      : 'w-8 h-8 text-[11px]';

  if (meta.secondaryGlyph) {
    return (
      <div className={`relative flex items-center flex-shrink-0 ${size === 'sm' ? 'w-9 h-6' : 'w-11 h-8'}`}>
        <div
          className={`${size === 'sm' ? 'w-5 h-5 text-[9px]' : 'w-6.5 h-6.5 text-[11px]'} rounded-full bg-gradient-to-br ${meta.badgeGradient} text-white font-black flex items-center justify-center shadow-xs border border-white/80 z-10`}
        >
          {meta.glyph}
        </div>
        <div
          className={`${size === 'sm' ? 'w-5 h-5 text-[8px] -ml-1.5' : 'w-6.5 h-6.5 text-[10px] -ml-2'} rounded-full bg-gradient-to-br ${meta.secondaryBg || 'from-slate-600 to-slate-800'} text-white font-black flex items-center justify-center shadow-xs border border-white/80`}
        >
          {meta.secondaryGlyph}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${dim} rounded-xl bg-gradient-to-br ${meta.badgeGradient} ${
        symbol === 'BNB/USDT' ? 'text-white' : 'text-white'
      } font-black flex items-center justify-center shadow-sm border border-white/40 flex-shrink-0 tracking-tight`}
    >
      {meta.glyph}
    </div>
  );
};

interface ScheduledPendingTrade {
  id: string;
  asset: string;
  direction: 'UP' | 'DOWN';
  amount: number;
  durationSec: number;
  targetTimeLabel: string;
  triggerAtMs: number;
  createdAtMs: number;
}

function formatDurationLabel(sec: number): string {
  if (sec < 60) return `00:${String(sec).padStart(2, '0')}`;
  if (sec < 3600) {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  if (sec < 86400 && sec % 3600 === 0) {
    return `${Math.round(sec / 3600)}h`;
  }
  if (sec % 86400 === 0) {
    return `${Math.round(sec / 86400)}d`;
  }
  return `${Math.round(sec / 60)}m`;
}

function formatAssetPrice(value: number, spec?: BinaryMarketConfig): string {
  const decimals = spec?.decimals ?? 2;
  const num = Number(value) || 0;
  const formatted = num.toFixed(decimals);
  if (spec?.category === 'Forex') return formatted;
  return `$${formatted}`;
}

function getDefaultPendingClock(offsetMs = 120000, serverOffsetMs = 0): string {
  const d = new Date(Date.now() + serverOffsetMs + offsetMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function parseClockToTriggerMs(hhmm: string, serverOffsetMs = 0): number {
  const [hStr, mStr] = (hhmm || '').split(':');
  const hh = Math.max(0, Math.min(23, Number(hStr) || 0));
  const mm = Math.max(0, Math.min(59, Number(mStr) || 0));
  const syncedNowMs = Date.now() + serverOffsetMs;
  const now = new Date(syncedNowMs);
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
  if (target.getTime() <= syncedNowMs + 3000) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

interface BinaryMarketProps {
  initialMarketMode?: 'gold' | 'binary';
}

export const BinaryMarket: React.FC<BinaryMarketProps> = ({ initialMarketMode = 'binary' }) => {
  if (initialMarketMode !== 'gold') {
    return <OtcBinaryTerminal />;
  }
  return <LegacyGoldBinaryMarket initialMarketMode="gold" />;
};

const LegacyGoldBinaryMarket: React.FC<BinaryMarketProps> = ({ initialMarketMode = 'gold' }) => {
  const {
    user,
    binaryMarkets,
    binaryBets,
    placeBinaryTrade,
    setActiveTab,
    goBack,
    showToast,
    adminSettings,
    unreadNotificationsCount,
    notifications,
    serverClockOffsetMs,
    switchTradeCurrency
  } = useApp();

  const isGoldMode = initialMarketMode === 'gold';

  // Multi-Currency Trading Support (BDT / USD / PKR) with Admin-Controlled Rates
  const activeCurrency: TradeCurrency =
    user.tradeCurrency === 'USD' || user.tradeCurrency === 'PKR' ? user.tradeCurrency : 'BDT';
  const usdtRateBdt = Math.max(80, Number(adminSettings.usdtRateBdt) || 120);
  const pkrRateBdt = Math.max(0.1, Number(adminSettings.pkrRateBdt) || 0.43);
  const currencyRateBdt =
    activeCurrency === 'USD' ? usdtRateBdt : activeCurrency === 'PKR' ? pkrRateBdt : 1;
  const currencySymbol =
    activeCurrency === 'USD' ? '$' : activeCurrency === 'PKR' ? 'Rs ' : '৳';
  const currencyQuickAmounts =
    activeCurrency === 'USD'
      ? [0.1, 0.5, 1, 5, 10]
      : activeCurrency === 'PKR'
      ? [25, 100, 250, 1000, 2500]
      : QUICK_AMOUNTS;
  const minCurrStake =
    activeCurrency === 'USD'
      ? +Math.max(0.1, 10 / usdtRateBdt).toFixed(2)
      : activeCurrency === 'PKR'
      ? Math.ceil(10 / pkrRateBdt)
      : 10;
  const stepCurrStake = activeCurrency === 'USD' ? 0.5 : activeCurrency === 'PKR' ? 25 : 10;
  const currDecimals = activeCurrency === 'USD' ? 2 : activeCurrency === 'PKR' ? 0 : 2;
  const toDisplayCurr = (bdt: number) => bdt / currencyRateBdt;
  const formatCurrAmount = (bdt: number, decimals = currDecimals) =>
    `${currencySymbol}${toDisplayCurr(bdt).toFixed(decimals)}`;

  const [pendingCurrencySwitch, setPendingCurrencySwitch] = useState<TradeCurrency | null>(null);
  const [isSwitchingCurrency, setIsSwitchingCurrency] = useState(false);

  const handleConfirmCurrencySwitch = async () => {
    if (!pendingCurrencySwitch || isSwitchingCurrency) return;
    setIsSwitchingCurrency(true);
    try {
      const res = await switchTradeCurrency(pendingCurrencySwitch);
      if (res.success) {
        setPendingCurrencySwitch(null);
      }
    } finally {
      setIsSwitchingCurrency(false);
    }
  };
  const [selectedCategory, setSelectedCategory] = useState<'All' | BinaryMarketCategory>('All');
  const [selectedAsset, setSelectedAsset] = useState<string>(isGoldMode ? 'XAU/USD' : 'BTC/USDT');
  const [showAssetPicker, setShowAssetPicker] = useState<boolean>(false);
  const [showNotifPopover, setShowNotifPopover] = useState<boolean>(false);

  // Independent Candle Timeframe (••• button on chart) vs Trade Expiry Timer
  const [candleTimeframeSec, setCandleTimeframeSec] = useState<number>(60);
  const [showCandleMenu, setShowCandleMenu] = useState<boolean>(false);
  const [chartStyleMode, setChartStyleMode] = useState<'auto' | 'candles' | 'hollow' | 'heikin' | 'area'>('auto');
  const [showChartStyleMenu, setShowChartStyleMenu] = useState<boolean>(false);

  // TradingView-Style 5-Indicator System (Identical for Binary & Gold)
  const [activeIndicators, setActiveIndicators] = useState<TvIndicatorId[]>(() => {
    try {
      const raw = localStorage.getItem('ewi777_tv_indicators_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const validIds = new Set<TvIndicatorId>(['ema', 'bb', 'vwap', 'rsi', 'macd']);
          return parsed.filter((id): id is TvIndicatorId => validIds.has(id as TvIndicatorId));
        }
      }
    } catch {}
    return DEFAULT_TV_INDICATORS;
  });
  const [showIndicatorsMenu, setShowIndicatorsMenu] = useState<boolean>(false);

  const toggleIndicator = (id: TvIndicatorId) => {
    setActiveIndicators((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('ewi777_tv_indicators_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const setIndicatorPreset = (ids: TvIndicatorId[]) => {
    setActiveIndicators(ids);
    try {
      localStorage.setItem('ewi777_tv_indicators_v1', JSON.stringify(ids));
    } catch {}
  };

  const [tradeDurationSec, setTradeDurationSec] = useState<number>(60);
  const [customMinutesStr, setCustomMinutesStr] = useState<string>('1');
  const [tradeAmount, setTradeAmount] = useState<number>(() =>
    activeCurrency === 'USD' ? 1 : activeCurrency === 'PKR' ? 250 : 100
  );
  const [customAmountStr, setCustomAmountStr] = useState<string>(() =>
    activeCurrency === 'USD' ? '1' : activeCurrency === 'PKR' ? '250' : '100'
  );
  useEffect(() => {
    const def = activeCurrency === 'USD' ? 1 : activeCurrency === 'PKR' ? 250 : 100;
    setTradeAmount(def);
    setCustomAmountStr(String(def));
  }, [activeCurrency]);
  const [orderModalDirection, setOrderModalDirection] = useState<'UP' | 'DOWN' | null>(null);
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  // Timer & Pending Time scheduler popover
  const [timerModalOpen, setTimerModalOpen] = useState<boolean>(false);
  const [timerModalTab, setTimerModalTab] = useState<'timer' | 'time'>('timer');
  const [pendingTradeMode, setPendingTradeMode] = useState<boolean>(false);
  const [pendingClockStr, setPendingClockStr] = useState<string>(() => getDefaultPendingClock(120000, serverClockOffsetMs));
  const [pendingDirection, setPendingDirection] = useState<'UP' | 'DOWN'>('UP');

  const [pendingOrders, setPendingOrders] = useState<ScheduledPendingTrade[]>(() => {
    try {
      const raw = localStorage.getItem('ewi777_binary_pending_orders');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Briefcase drawer (Open / Pending / Closed)
  const [tradesPopover, setTradesPopover] = useState<'none' | 'open' | 'pending' | 'closed'>('none');

  const [nowTime, setNowTime] = useState<number>(() => Date.now() + serverClockOffsetMs);
  const serverClockOffsetRef = useRef<number>(serverClockOffsetMs);
  serverClockOffsetRef.current = serverClockOffsetMs;
  const [visibleCount, setVisibleCount] = useState<number>(28);
  const [panOffset, setPanOffset] = useState<number>(0);
  const [pricePanRatio, setPricePanRatio] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartBoxRef = useRef<HTMLDivElement | null>(null);
  const visibleCountRef = useRef<number>(28);
  const panOffsetRef = useRef<number>(0);
  const pricePanRef = useRef<number>(0);

  // Smooth 60fps interpolated chart camera + price + inertial glide + crosshair refs
  const smoothVisibleRef = useRef<number>(28);
  const smoothPanRef = useRef<number>(0);
  const smoothPricePanRef = useRef<number>(0);
  const smoothPriceRef = useRef<number | null>(null);
  const smoothMinPRef = useRef<number | null>(null);
  const smoothMaxPRef = useRef<number | null>(null);
  const panVelXRef = useRef<number>(0);
  const panVelYRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const lastDragTsRef = useRef<number>(0);
  const pointerHoverRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{ prevDist: number; prevMidX: number; prevMidY: number } | null>(null);
  const lastTapMsRef = useRef<number>(0);
  const offsetMinutes = adminSettings.timezoneOffsetMinutes ?? 360;

  useEffect(() => {
    setSelectedCategory('All');
    setShowAssetPicker(false);
    visibleCountRef.current = 28;
    panOffsetRef.current = 0;
    pricePanRef.current = 0;
    smoothVisibleRef.current = 28;
    smoothPanRef.current = 0;
    smoothPricePanRef.current = 0;
    smoothPriceRef.current = null;
    smoothMinPRef.current = null;
    smoothMaxPRef.current = null;
    panVelXRef.current = 0;
    panVelYRef.current = 0;
    setVisibleCount(28);
    setPanOffset(0);
    setPricePanRatio(0);
    setSelectedAsset(initialMarketMode === 'gold' ? 'XAU/USD' : 'BTC/USDT');
  }, [initialMarketMode]);

  useEffect(() => {
    // Reset price scale interpolation cleanly when switching symbols or timeframes
    smoothPriceRef.current = null;
    smoothMinPRef.current = null;
    smoothMaxPRef.current = null;
    panVelXRef.current = 0;
    panVelYRef.current = 0;
  }, [selectedAsset, candleTimeframeSec]);

  useEffect(() => {
    try {
      localStorage.setItem('ewi777_binary_pending_orders', JSON.stringify(pendingOrders));
    } catch {}
  }, [pendingOrders]);

  // Keep refs fresh so pending timer triggers cleanly
  const latestMarketsRef = useRef(binaryMarkets);
  latestMarketsRef.current = binaryMarkets;
  const placeTradeRef = useRef(placeBinaryTrade);
  placeTradeRef.current = placeBinaryTrade;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now() + serverClockOffsetRef.current;
      setNowTime(now);

      setPendingOrders((prev) => {
        if (prev.length === 0) return prev;
        const due = prev.filter((o) => now >= o.triggerAtMs);
        if (due.length === 0) return prev;
        const remaining = prev.filter((o) => now < o.triggerAtMs);
        due.forEach((order) => {
          const spec = BINARY_MARKET_MAP[order.asset];
          const px = latestMarketsRef.current[order.asset]?.price ?? spec?.basePrice ?? 0;
          const res = placeTradeRef.current(order.asset, order.direction, order.amount, order.durationSec, px);
          if (res.success) {
            showToastRef.current(`Pending ${order.direction === 'UP' ? 'BUY' : 'SELL'} ${order.asset} executed!`);
          }
        });
        return remaining;
      });
    }, 250);
    return () => clearInterval(t);
  }, []);

  const filteredMarkets = useMemo(() => {
    if (isGoldMode) {
      return BINARY_MARKETS.filter((m) => m.symbol === 'XAU/USD');
    }
    const nonGold = BINARY_MARKETS.filter((m) => m.category !== 'Commodities' && m.symbol !== 'XAU/USD');
    if (selectedCategory === 'All') return nonGold;
    return nonGold.filter((m) => m.category === selectedCategory);
  }, [isGoldMode, selectedCategory]);

  const activeSpec =
    BINARY_MARKET_MAP[selectedAsset] ||
    (isGoldMode ? BINARY_MARKET_MAP['XAU/USD'] : BINARY_MARKET_MAP['BTC/USDT']) ||
    BINARY_MARKETS[0];
  const activeVisual = useMemo(() => getMarketVisual(activeSpec.symbol), [activeSpec.symbol]);
  const activeQuote =
    binaryMarkets[selectedAsset] ||
    (isGoldMode ? binaryMarkets['XAU/USD'] : binaryMarkets['BTC/USDT']);
  const currentTickQuarter = Math.floor(nowTime / 250);
  const currentSecEpoch = Math.floor(nowTime / 1000);
  const currentCandleBucket = Math.floor(nowTime / (Math.max(5, candleTimeframeSec) * 1000));
  const candleSecRemaining = Math.max(1, candleTimeframeSec - (currentSecEpoch % candleTimeframeSec));
  const candleCountdownLabel = formatCountdownClock(candleSecRemaining);
  const tradeExpiryLabel = formatDurationLabel(tradeDurationSec);
  const candleIntervalLabel =
    CANDLE_INTERVALS.find((c) => c.sec === candleTimeframeSec)?.label || formatDurationLabel(candleTimeframeSec);

  const assetCandles = useMemo(
    () =>
      getSyncedBinaryCandlesForTimeframe(
        activeSpec,
        candleTimeframeSec,
        nowTime,
        adminSettings.binaryNextCandleBias || 'AUTO',
        offsetMinutes,
        180,
        candleTimeframeSec > 300 ? activeQuote?.price : undefined
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeSpec, candleTimeframeSec, currentCandleBucket, currentSecEpoch, adminSettings.binaryNextCandleBias, offsetMinutes, activeQuote?.price]
  );

  const latestCandle = assetCandles[assetCandles.length - 1];
  const assetPrice = latestCandle?.close ?? activeQuote?.price ?? activeSpec.basePrice;
  const payoutPct = Math.round(activeSpec.payoutRate * 100);

  // Market Range & Bull/Bear Sentiment analytics derived deterministically from recent candles
  const marketStats = useMemo(() => {
    const slice = assetCandles.slice(-24);
    if (slice.length === 0) {
      return { high: assetPrice, low: assetPrice, posPct: 50, bullPct: 54 };
    }
    const high = Math.max(...slice.map((c) => c.high), assetPrice);
    const low = Math.min(...slice.map((c) => c.low), assetPrice);
    const span = Math.max(activeSpec.volatility * 0.1, high - low);
    const posPct = Math.max(4, Math.min(96, Math.round(((assetPrice - low) / span) * 100)));
    const bullCount = slice.filter((c) => c.close >= c.open).length;
    const bullPct = Math.max(22, Math.min(78, Math.round((bullCount / slice.length) * 100)));
    return { high, low, posPct, bullPct };
  }, [assetCandles, assetPrice, activeSpec.volatility]);

  const activeOrders = useMemo(() => binaryBets.filter((b) => b.status === 'active'), [binaryBets]);
  const assetActiveOrders = useMemo(
    () => activeOrders.filter((b) => b.asset === selectedAsset),
    [activeOrders, selectedAsset]
  );
  const completedOrders = useMemo(() => binaryBets.filter((b) => b.status !== 'active'), [binaryBets]);

  const tvIndicators = useMemo(
    () => computeTradingViewIndicators(assetCandles),
    [assetCandles]
  );

  const chartDataRef = useRef({
    candles: assetCandles,
    price: assetPrice,
    spec: activeSpec,
    visual: activeVisual,
    isGoldMode,
    chartStyle: chartStyleMode,
    activeOrders: assetActiveOrders,
    secRemaining: candleSecRemaining,
    candleSec: candleTimeframeSec,
    expiryLabel: tradeExpiryLabel,
    offsetMinutes,
    activeIndicators,
    tvIndicators
  });

  chartDataRef.current = {
    candles: assetCandles,
    price: assetPrice,
    spec: activeSpec,
    visual: activeVisual,
    isGoldMode,
    chartStyle: chartStyleMode,
    activeOrders: assetActiveOrders,
    secRemaining: candleSecRemaining,
    candleSec: candleTimeframeSec,
    expiryLabel: tradeExpiryLabel,
    offsetMinutes,
    activeIndicators,
    tvIndicators
  };

  const resetChartView = () => {
    visibleCountRef.current = 28;
    panOffsetRef.current = 0;
    pricePanRef.current = 0;
    panVelXRef.current = 0;
    panVelYRef.current = 0;
    setVisibleCount(28);
    setPanOffset(0);
    setPricePanRatio(0);
  };

  // Non-passive mouse wheel zoom & trackpad horizontal pan (Quotex-style)
  useEffect(() => {
    const el = chartBoxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      panVelXRef.current = 0;
      panVelYRef.current = 0;
      const total = chartDataRef.current.candles.length || 180;
      const rect = el.getBoundingClientRect();
      const plotCssW = Math.max(120, rect.width - 74) * 0.74;
      const slotCssW = plotCssW / Math.max(10, visibleCountRef.current);

      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
        const deltaPx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? -e.deltaX : -e.deltaY;
        const minPan = -visibleCountRef.current * 0.45;
        const maxPan = Math.max(0, total - visibleCountRef.current);
        const nextPan = Math.max(minPan, Math.min(maxPan, panOffsetRef.current + deltaPx / Math.max(4, slotCssW)));
        panOffsetRef.current = nextPan;
        setPanOffset(nextPan);
      } else {
        const factor = e.deltaY > 0 ? 1.1 : 0.91;
        const nextCount = Math.max(10, Math.min(115, visibleCountRef.current * factor));
        visibleCountRef.current = nextCount;
        setVisibleCount(nextCount);
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastReactSyncMs = 0;

    const renderChart = (ts: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        const rect = canvas.getBoundingClientRect();
        if (ctx && rect.width > 0 && rect.height > 0) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const targetW = Math.floor(rect.width * dpr);
          const targetH = Math.floor(rect.height * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const {
            candles,
            price,
            spec,
            visual,
            isGoldMode: goldDark,
            chartStyle,
            activeOrders: orders,
            secRemaining,
            candleSec,
            expiryLabel,
            offsetMinutes: tzMin,
            activeIndicators: tvActive,
            tvIndicators: tvCalc
          } = chartDataRef.current;

          // Inertial momentum glide when released after drag
          if (!isDraggingRef.current && (Math.abs(panVelXRef.current) > 0.002 || Math.abs(panVelYRef.current) > 0.0002)) {
            const total = candles.length || 180;
            const minPan = -visibleCountRef.current * 0.45;
            const maxPan = Math.max(0, total - visibleCountRef.current);
            panOffsetRef.current = Math.max(minPan, Math.min(maxPan, panOffsetRef.current + panVelXRef.current));
            pricePanRef.current = Math.max(-0.85, Math.min(0.85, pricePanRef.current + panVelYRef.current));
            panVelXRef.current *= 0.9;
            panVelYRef.current *= 0.88;
            if (Math.abs(panVelXRef.current) <= 0.002) panVelXRef.current = 0;
            if (Math.abs(panVelYRef.current) <= 0.0002) panVelYRef.current = 0;
            if (ts - lastReactSyncMs > 90) {
              lastReactSyncMs = ts;
              setPanOffset(panOffsetRef.current);
              setPricePanRatio(pricePanRef.current);
            }
          }

          // Smooth camera & live price interpolation (exponential critically-damped lerp)
          const camEase = isDraggingRef.current ? 0.55 : 0.24;
          smoothVisibleRef.current += (visibleCountRef.current - smoothVisibleRef.current) * 0.26;
          smoothPanRef.current += (panOffsetRef.current - smoothPanRef.current) * camEase;
          smoothPricePanRef.current += (pricePanRef.current - smoothPricePanRef.current) * camEase;

          if (smoothPriceRef.current === null || Math.abs(price - smoothPriceRef.current) > spec.basePrice * 0.25) {
            smoothPriceRef.current = price;
          } else {
            smoothPriceRef.current += (price - smoothPriceRef.current) * 0.22;
          }
          const smoothPrice = smoothPriceRef.current;

          const count = smoothVisibleRef.current;
          const offset = smoothPanRef.current;
          const vPan = smoothPricePanRef.current;

          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Deep Luxury Obsidian Black Surface for both Gold & Binary markets
          if (goldDark) {
            const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
            bgGrad.addColorStop(0, '#0B090F');
            bgGrad.addColorStop(0.55, '#110D16');
            bgGrad.addColorStop(1, '#09070C');
            ctx.fillStyle = bgGrad;
          } else {
            const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
            bgGrad.addColorStop(0, '#07060C');
            bgGrad.addColorStop(0.55, '#0D0B17');
            bgGrad.addColorStop(1, '#06050A');
            ctx.fillStyle = bgGrad;
          }
          ctx.fillRect(0, 0, w, h);

          const axisRightW = 74 * dpr;
          const bottomAxisH = 22 * dpr;
          const topPad = 18 * dpr;
          const plotW = Math.max(80, w - axisRightW);
          const usableH = Math.max(90, h - bottomAxisH - topPad);

          const showEma = tvActive.includes('ema');
          const showBb = tvActive.includes('bb');
          const showVwap = tvActive.includes('vwap');
          const showRsi = tvActive.includes('rsi');
          const showMacd = tvActive.includes('macd');
          const oscCount = (showRsi ? 1 : 0) + (showMacd ? 1 : 0);
          const paneGap = oscCount > 0 ? 7 * dpr : 0;
          const oscPaneH =
            oscCount === 1
              ? Math.max(46 * dpr, Math.floor(usableH * 0.27))
              : oscCount === 2
              ? Math.max(40 * dpr, Math.floor(usableH * 0.22))
              : 0;
          const plotH = Math.max(76 * dpr, usableH - oscCount * (oscPaneH + paneGap));

          const safeCount = Math.max(10, Math.min(candles.length || 28, count));
          const minPan = -safeCount * 0.45;
          const maxPan = Math.max(0, candles.length - safeCount);
          const clampedPan = Math.max(minPan, Math.min(maxPan, offset));

          const candleAreaW = plotW * 0.74;
          const slotW = candleAreaW / Math.max(1, safeCount);
          const bodyW = Math.max(3.6 * dpr, Math.min(13.5 * dpr, slotW * 0.62));
          const getCandleX = (idx: number) =>
            (idx - (candles.length - safeCount) + clampedPan) * slotW + slotW / 2 + 4 * dpr;

          const visibleEntries: Array<{ c: (typeof candles)[number]; idx: number; cx: number }> = [];
          for (let idx = 0; idx < candles.length; idx++) {
            const cx = getCandleX(idx);
            if (cx >= -slotW && cx <= plotW + slotW) {
              const rawC = candles[idx];
              // Smoothly animate live last candle close & high/low tip
              if (idx === candles.length - 1) {
                visibleEntries.push({
                  c: {
                    ...rawC,
                    close: smoothPrice,
                    high: Math.max(rawC.high, smoothPrice),
                    low: Math.min(rawC.low, smoothPrice)
                  },
                  idx,
                  cx
                });
              } else {
                visibleEntries.push({ c: rawC, idx, cx });
              }
            }
          }
          const visible = visibleEntries.map((v) => v.c);

          const highs = visible.map((c) => c.high);
          const lows = visible.map((c) => c.low);
          orders.forEach((o) => {
            highs.push(o.entryPrice);
            lows.push(o.entryPrice);
          });

          const rawMin = lows.length > 0 ? Math.min(...lows, smoothPrice) : smoothPrice - spec.volatility * 3;
          const rawMax = highs.length > 0 ? Math.max(...highs, smoothPrice) : smoothPrice + spec.volatility * 3;
          const rawSpan = rawMax - rawMin;
          const minSpan = Math.max(rawSpan, spec.volatility * 2.6);
          const pad = minSpan * 0.17;
          const targetBaseMinP = rawMin - pad;
          const targetBaseMaxP = rawMax + pad;

          // Smooth vertical Y-axis range transitions when scrolling candles
          if (
            smoothMinPRef.current === null ||
            smoothMaxPRef.current === null ||
            Math.abs(targetBaseMaxP - smoothMaxPRef.current) > spec.basePrice * 0.25
          ) {
            smoothMinPRef.current = targetBaseMinP;
            smoothMaxPRef.current = targetBaseMaxP;
          } else {
            smoothMinPRef.current += (targetBaseMinP - smoothMinPRef.current) * 0.22;
            smoothMaxPRef.current += (targetBaseMaxP - smoothMaxPRef.current) * 0.22;
          }

          const baseMinP = smoothMinPRef.current;
          const baseMaxP = smoothMaxPRef.current;
          const rangeP = Math.max(spec.volatility * 0.5, baseMaxP - baseMinP);
          const minP = baseMinP + vPan * rangeP;
          const maxP = baseMaxP + vPan * rangeP;

          const priceToY = (p: number) => topPad + ((maxP - p) / rangeP) * plotH;

          // Subtle Dark Horizontal & Vertical Gridlines
          ctx.strokeStyle = goldDark ? 'rgba(245, 158, 11, 0.11)' : 'rgba(239,68,68, 0.11)';
          ctx.lineWidth = 1 * dpr;
          ctx.font = `600 ${9.5 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.fillStyle = goldDark ? '#D6C4A3' : '#9E99B8';

          const hLines = 5;
          for (let i = 0; i <= hLines; i++) {
            const ratio = i / hLines;
            const y = topPad + ratio * plotH;
            ctx.beginPath();
            ctx.setLineDash([3 * dpr, 4 * dpr]);
            ctx.moveTo(0, y);
            ctx.lineTo(plotW, y);
            ctx.stroke();
            ctx.setLineDash([]);

            const pVal = maxP - ratio * rangeP;
            ctx.fillText(pVal.toFixed(Math.min(4, spec.decimals)), plotW + 6 * dpr, y + 3 * dpr);
          }

          for (let i = 1; i <= 4; i++) {
            const vx = (plotW / 5) * i;
            ctx.beginPath();
            ctx.setLineDash([3 * dpr, 5 * dpr]);
            ctx.strokeStyle = goldDark ? 'rgba(245, 158, 11, 0.065)' : 'rgba(239,68,68, 0.07)';
            ctx.moveTo(vx, topPad);
            ctx.lineTo(vx, topPad + plotH);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Right Axis Divider
          ctx.strokeStyle = goldDark ? 'rgba(245, 158, 11, 0.22)' : 'rgba(239,68,68, 0.22)';
          ctx.beginPath();
          ctx.moveTo(plotW, 0);
          ctx.lineTo(plotW, h - bottomAxisH);
          ctx.stroke();

          // Clip candles & lines strictly inside the plot region
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, topPad - 2 * dpr, plotW, plotH + 4 * dpr);
          ctx.clip();

          // Resolve distinct visual chart style per asset when set to 'auto'
          const getAutoChartStyle = (sym: string): 'candles' | 'hollow' | 'heikin' | 'area' => {
            if (sym === 'ETH/USDT' || sym === 'XRP/USDT' || sym === 'USD/JPY') return 'heikin';
            if (sym === 'EUR/USD' || sym === 'GBP/USD' || sym === 'EUR/JPY' || sym === 'US30') return 'hollow';
            if (sym === 'AUD/USD' || sym === 'USD/CHF' || sym === 'NAS100') return 'area';
            return 'candles';
          };
          const resolvedStyle = chartStyle === 'auto' ? getAutoChartStyle(spec.symbol) : chartStyle;

          // Bottom Volume Histogram Bars (15% of plot height)
          const maxVol = Math.max(1, ...visible.map((c) => Number(c.volume || 10)));
          const volAreaH = plotH * 0.15;
          visibleEntries.forEach(({ c, cx }) => {
            const isBull = c.close >= c.open;
            const barH = Math.max(2.5 * dpr, (Number(c.volume || 8) / maxVol) * volAreaH);
            ctx.fillStyle = isBull ? 'rgba(16, 185, 129, 0.17)' : 'rgba(239, 68, 68, 0.15)';
            ctx.beginPath();
            ctx.roundRect(cx - bodyW * 0.4, topPad + plotH - barH, bodyW * 0.8, barH, [2 * dpr, 2 * dpr, 0, 0]);
            ctx.fill();
          });

          // Mountain Area curve when chart style is 'area'
          if (resolvedStyle === 'area' && visibleEntries.length >= 2) {
            ctx.save();
            const areaGrad = ctx.createLinearGradient(0, topPad, 0, topPad + plotH);
            areaGrad.addColorStop(0, visual.areaRgba);
            areaGrad.addColorStop(0.55, 'rgba(28, 36, 62, 0.05)');
            areaGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            const pts = visibleEntries.map((v) => ({ x: v.cx, y: priceToY(v.c.close) }));
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) {
              const prev = pts[i - 1];
              const curr = pts[i];
              ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + curr.x) / 2, (prev.y + curr.y) / 2);
            }
            ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
            ctx.lineTo(pts[pts.length - 1].x, topPad + plotH);
            ctx.lineTo(pts[0].x, topPad + plotH);
            ctx.closePath();
            ctx.fillStyle = areaGrad;
            ctx.fill();

            ctx.strokeStyle = visual.accentHex;
            ctx.lineWidth = 2.2 * dpr;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) {
              const prev = pts[i - 1];
              const curr = pts[i];
              ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + curr.x) / 2, (prev.y + curr.y) / 2);
            }
            ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
            ctx.stroke();
            ctx.restore();
          }

          // Indicator #2: TradingView Bollinger Bands (20, 2.0) — Identical across Binary & Gold
          if (showBb && visibleEntries.length >= 2 && tvCalc.bbUpper.length === candles.length) {
            ctx.save();
            const uPts = visibleEntries.map(({ idx, cx }) => ({ x: cx, y: priceToY(tvCalc.bbUpper[idx]) }));
            const mPts = visibleEntries.map(({ idx, cx }) => ({ x: cx, y: priceToY(tvCalc.bbMid[idx]) }));
            const lPts = visibleEntries.map(({ idx, cx }) => ({ x: cx, y: priceToY(tvCalc.bbLower[idx]) }));

            ctx.beginPath();
            ctx.moveTo(uPts[0].x, uPts[0].y);
            for (let i = 1; i < uPts.length; i++) ctx.lineTo(uPts[i].x, uPts[i].y);
            for (let i = lPts.length - 1; i >= 0; i--) ctx.lineTo(lPts[i].x, lPts[i].y);
            ctx.closePath();
            ctx.fillStyle = 'rgba(41, 98, 255, 0.075)';
            ctx.fill();

            ctx.lineWidth = 1.15 * dpr;
            ctx.strokeStyle = '#089981';
            ctx.beginPath();
            ctx.moveTo(uPts[0].x, uPts[0].y);
            for (let i = 1; i < uPts.length; i++) ctx.lineTo(uPts[i].x, uPts[i].y);
            ctx.stroke();

            ctx.strokeStyle = '#F23645';
            ctx.beginPath();
            ctx.moveTo(lPts[0].x, lPts[0].y);
            for (let i = 1; i < lPts.length; i++) ctx.lineTo(lPts[i].x, lPts[i].y);
            ctx.stroke();

            ctx.setLineDash([4 * dpr, 3 * dpr]);
            ctx.strokeStyle = '#2962FF';
            ctx.globalAlpha = 0.72;
            ctx.beginPath();
            ctx.moveTo(mPts[0].x, mPts[0].y);
            for (let i = 1; i < mPts.length; i++) ctx.lineTo(mPts[i].x, mPts[i].y);
            ctx.stroke();
            ctx.restore();
          }

          // Indicator #3: TradingView VWAP Equilibrium Line — Identical across Binary & Gold
          if (showVwap && visibleEntries.length >= 2 && tvCalc.vwap.length === candles.length) {
            ctx.save();
            ctx.strokeStyle = '#F59E0B';
            ctx.lineWidth = 1.65 * dpr;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            visibleEntries.forEach(({ idx, cx }, i) => {
              const vy = priceToY(tvCalc.vwap[idx]);
              if (i === 0) ctx.moveTo(cx, vy);
              else ctx.lineTo(cx, vy);
            });
            ctx.stroke();
            ctx.restore();
          }

          // Compute Heikin-Ashi values when resolvedStyle === 'heikin'
          const drawBars =
            resolvedStyle === 'heikin'
              ? (() => {
                  const ha: Array<{ c: (typeof visibleEntries)[number]['c']; idx: number; cx: number }> = [];
                  let prevHaOpen = visibleEntries[0]?.c.open || 0;
                  let prevHaClose = visibleEntries[0]?.c.close || 0;
                  for (let i = 0; i < visibleEntries.length; i++) {
                    const raw = visibleEntries[i].c;
                    const haClose = (raw.open + raw.high + raw.low + raw.close) / 4;
                    const haOpen = i === 0 ? (raw.open + raw.close) / 2 : (prevHaOpen + prevHaClose) / 2;
                    const haHigh = Math.max(raw.high, haOpen, haClose);
                    const haLow = Math.min(raw.low, haOpen, haClose);
                    prevHaOpen = haOpen;
                    prevHaClose = haClose;
                    ha.push({
                      idx: visibleEntries[i].idx,
                      cx: visibleEntries[i].cx,
                      c: { ...raw, open: haOpen, high: haHigh, low: haLow, close: haClose }
                    });
                  }
                  return ha;
                })()
              : visibleEntries;

          // Render Candles (skipped in pure 'area' mountain mode)
          if (resolvedStyle !== 'area') {
            drawBars.forEach(({ c, idx, cx }) => {
              const isBull = c.close >= c.open;
              const isLive = idx === candles.length - 1;
              const col = isBull ? visual.bullCol : visual.bearCol;
              const highY = priceToY(c.high);
              const lowY = priceToY(c.low);
              const openY = priceToY(c.open);
              const closeY = priceToY(c.close);

              ctx.strokeStyle = col;
              ctx.lineWidth = (isLive ? 1.7 : 1.35) * dpr;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(cx, highY);
              ctx.lineTo(cx, lowY);
              ctx.stroke();

              const topY = Math.min(openY, closeY);
              const bodyH = Math.max(2.4 * dpr, Math.abs(closeY - openY));
              const radius = Math.min(2.2 * dpr, bodyW * 0.28, bodyH * 0.4);

              if (resolvedStyle === 'hollow' && isBull) {
                ctx.fillStyle = goldDark ? '#110D16' : '#0B0914';
                ctx.strokeStyle = col;
                ctx.lineWidth = 1.6 * dpr;
                ctx.beginPath();
                ctx.roundRect(cx - bodyW / 2, topY, bodyW, bodyH, radius);
                ctx.fill();
                ctx.stroke();
              } else {
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.roundRect(cx - bodyW / 2, topY, bodyW, bodyH, radius);
                ctx.fill();
                if (isLive && bodyW >= 5 * dpr && bodyH >= 4 * dpr) {
                  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
                  ctx.beginPath();
                  ctx.roundRect(cx - bodyW / 2 + 1 * dpr, topY + 1 * dpr, Math.max(1.5 * dpr, bodyW * 0.35), bodyH - 2 * dpr, 1 * dpr);
                  ctx.fill();
                }
              }
            });
          }

          // Indicator #1: TradingView EMA Ribbon (9 / 21) — Identical across Binary & Gold
          if (showEma && visibleEntries.length >= 2 && tvCalc.ema9.length === candles.length) {
            const drawSeries = (series: number[], color: string, width: number, alpha: number) => {
              ctx.save();
              ctx.strokeStyle = color;
              ctx.globalAlpha = alpha;
              ctx.lineWidth = width * dpr;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.beginPath();
              visibleEntries.forEach(({ idx, cx }, i) => {
                const y = priceToY(series[idx]);
                if (i === 0) ctx.moveTo(cx, y);
                else ctx.lineTo(cx, y);
              });
              ctx.stroke();
              ctx.restore();
            };

            drawSeries(tvCalc.ema9, '#2962FF', 1.75, 0.95);
            drawSeries(tvCalc.ema21, '#FF6D00', 1.45, 0.88);
          }

          // Beginning of Trade & Expiry Dashed Vertical Lines
          const liveCandleX = candles.length > 0 ? getCandleX(candles.length - 1) : candleAreaW;
          const beginX = liveCandleX + slotW * 0.65;
          const endX = beginX + Math.max(46 * dpr, plotW * 0.19);

          ctx.save();
          ctx.setLineDash([4 * dpr, 3 * dpr]);
          ctx.lineWidth = 1.2 * dpr;

          if (beginX >= 0 && beginX <= plotW) {
            ctx.strokeStyle = goldDark ? 'rgba(245, 158, 11, 0.7)' : 'rgba(192, 132, 252, 0.65)';
            ctx.beginPath();
            ctx.moveTo(beginX, topPad);
            ctx.lineTo(beginX, topPad + plotH);
            ctx.stroke();
          }

          if (endX >= 0 && endX <= plotW) {
            ctx.strokeStyle = goldDark ? '#F59E0B' : '#EF4444';
            ctx.beginPath();
            ctx.moveTo(endX, topPad);
            ctx.lineTo(endX, topPad + plotH);
            ctx.stroke();
          }
          ctx.restore();

          // Live Price Horizontal Dashed Line + Pulsing Radial Beacon Tip
          const liveY = priceToY(smoothPrice);
          if (liveY >= topPad - 4 * dpr && liveY <= topPad + plotH + 4 * dpr) {
            ctx.save();
            ctx.setLineDash([3 * dpr, 4 * dpr]);
            ctx.strokeStyle = goldDark ? 'rgba(251, 191, 36, 0.75)' : 'rgba(192, 132, 252, 0.78)';
            ctx.lineWidth = 1.2 * dpr;
            ctx.beginPath();
            ctx.moveTo(0, liveY);
            ctx.lineTo(plotW, liveY);
            ctx.stroke();
            ctx.restore();

            if (liveCandleX >= -6 * dpr && liveCandleX <= plotW + 6 * dpr) {
              const pulse = (ts % 1400) / 1400; // 0..1 smooth continuous pulse
              const ringR = (5 + pulse * 11) * dpr;
              const ringAlpha = Math.max(0, 0.5 * (1 - pulse));
              ctx.beginPath();
              ctx.arc(liveCandleX, liveY, ringR, 0, Math.PI * 2);
              ctx.fillStyle = goldDark
                ? `rgba(251, 191, 36, ${ringAlpha.toFixed(3)})`
                : `rgba(239,68,68, ${ringAlpha.toFixed(3)})`;
              ctx.fill();

              ctx.beginPath();
              ctx.arc(liveCandleX, liveY, 4.2 * dpr, 0, Math.PI * 2);
              ctx.fillStyle = goldDark ? '#FBBF24' : '#C084FC';
              ctx.fill();
              ctx.lineWidth = 1.6 * dpr;
              ctx.strokeStyle = '#FFFFFF';
              ctx.stroke();
            }
          }

          const cdText = formatCountdownClock(secRemaining);
          if (beginX >= 22 * dpr && beginX <= plotW - 22 * dpr) {
            ctx.fillStyle = goldDark ? 'rgba(217, 119, 6, 0.92)' : 'rgba(220,38,38, 0.92)';
            ctx.beginPath();
            ctx.roundRect(beginX - 20 * dpr, topPad + 6 * dpr, 40 * dpr, 16 * dpr, 6 * dpr);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.22)';
            ctx.lineWidth = 0.8 * dpr;
            ctx.stroke();
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `800 ${8.2 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.textAlign = 'center';
            ctx.fillText(cdText, beginX, topPad + 16.5 * dpr);
            ctx.textAlign = 'left';
          }

          // Active Order Exact Entry Price Lines
          orders.forEach((order, oIdx) => {
            const entryY = Math.max(topPad + 10 * dpr, Math.min(topPad + plotH - 10 * dpr, priceToY(order.entryPrice)));
            const isCall = order.direction === 'UP';
            const diff = smoothPrice - order.entryPrice;
            const inProfit = (isCall && diff > 0) || (!isCall && diff < 0);
            const lineCol = isCall ? '#10B981' : '#EF4444';

            ctx.save();
            ctx.setLineDash([5 * dpr, 3 * dpr]);
            ctx.strokeStyle = lineCol;
            ctx.lineWidth = 1.8 * dpr;
            ctx.beginPath();
            ctx.moveTo(0, entryY);
            ctx.lineTo(plotW, entryY);
            ctx.stroke();
            ctx.restore();

            const pillY = Math.max(topPad + 14 * dpr, Math.min(topPad + plotH - 12 * dpr, entryY - oIdx * 20 * dpr));
            const labelText = `${isCall ? '▲ BUY' : '▼ SELL'} ${order.entryPrice.toFixed(Math.min(4, spec.decimals))} • ${
              inProfit ? `+৳${(order.amount * order.payoutRate).toFixed(0)}` : `-৳${order.amount}`
            }`;
            const pillW = Math.min(plotW - 14 * dpr, (labelText.length * 5.6 + 14) * dpr);

            ctx.fillStyle = lineCol;
            ctx.beginPath();
            ctx.roundRect(8 * dpr, pillY - 9 * dpr, pillW, 18 * dpr, 4 * dpr);
            ctx.fill();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = `800 ${8.5 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.fillText(labelText, 13 * dpr, pillY + 3 * dpr);

            if (beginX >= 0 && beginX <= plotW) {
              ctx.beginPath();
              ctx.arc(beginX, entryY, 4 * dpr, 0, Math.PI * 2);
              ctx.fillStyle = lineCol;
              ctx.fill();
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 1.5 * dpr;
              ctx.stroke();
            }
          });

          // Crisp Interactive Crosshair + Floating OHLC Readout on Hover
          if (pointerHoverRef.current.active && visibleEntries.length > 0) {
            const hx = pointerHoverRef.current.x * dpr;
            const hy = pointerHoverRef.current.y * dpr;
            if (hx >= 0 && hx <= plotW && hy >= topPad && hy <= topPad + plotH) {
              let nearest = visibleEntries[0];
              let bestDist = Math.abs(nearest.cx - hx);
              for (let i = 1; i < visibleEntries.length; i++) {
                const dist = Math.abs(visibleEntries[i].cx - hx);
                if (dist < bestDist) {
                  bestDist = dist;
                  nearest = visibleEntries[i];
                }
              }

              ctx.save();
              ctx.setLineDash([2.5 * dpr, 2.5 * dpr]);
              ctx.strokeStyle = goldDark ? 'rgba(251, 191, 36, 0.45)' : 'rgba(192, 132, 252, 0.45)';
              ctx.lineWidth = 1 * dpr;
              ctx.beginPath();
              ctx.moveTo(nearest.cx, topPad);
              ctx.lineTo(nearest.cx, topPad + plotH);
              ctx.moveTo(0, hy);
              ctx.lineTo(plotW, hy);
              ctx.stroke();
              ctx.restore();

              const dDec = Math.min(3, spec.decimals);
              const tStr =
                candleSec >= 86400
                  ? formatDateWithOffset(nearest.c.time, tzMin)
                  : formatTimeWithOffset(nearest.c.time, tzMin);
              const hudText = `${tStr}  O:${nearest.c.open.toFixed(dDec)} H:${nearest.c.high.toFixed(dDec)} L:${nearest.c.low.toFixed(dDec)} C:${nearest.c.close.toFixed(dDec)}`;
              const hudW = Math.min(plotW - 16 * dpr, (hudText.length * 4.8 + 16) * dpr);
              ctx.fillStyle = 'rgba(15, 13, 24, 0.92)';
              ctx.beginPath();
              ctx.roundRect(8 * dpr, topPad + 4 * dpr, hudW, 17 * dpr, 5 * dpr);
              ctx.fill();
              ctx.strokeStyle = goldDark ? 'rgba(245, 158, 11, 0.35)' : 'rgba(239,68,68, 0.35)';
              ctx.lineWidth = 0.8 * dpr;
              ctx.stroke();
              ctx.fillStyle = '#F8FAFC';
              ctx.font = `700 ${7.6 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
              ctx.fillText(hudText, 14 * dpr, topPad + 14.8 * dpr);
            }
          }

          ctx.restore(); // End plot clip

          // Indicator #4 & #5: TradingView Oscillator Sub-Panes (RSI 14 & MACD 12,26,9)
          let curOscTop = topPad + plotH + paneGap;
          let hoverSnapIdx: number | null = null;
          if (pointerHoverRef.current.active && visibleEntries.length > 0) {
            const hx = pointerHoverRef.current.x * dpr;
            const hy = pointerHoverRef.current.y * dpr;
            if (hx >= 0 && hx <= plotW && hy >= topPad && hy <= h - bottomAxisH) {
              let nearest = visibleEntries[0];
              let bestDist = Math.abs(nearest.cx - hx);
              for (let i = 1; i < visibleEntries.length; i++) {
                const dist = Math.abs(visibleEntries[i].cx - hx);
                if (dist < bestDist) {
                  bestDist = dist;
                  nearest = visibleEntries[i];
                }
              }
              hoverSnapIdx = nearest.idx;
              // Continuous vertical crosshair spanning oscillator sub-panes
              if (oscCount > 0) {
                ctx.save();
                ctx.setLineDash([2.5 * dpr, 2.5 * dpr]);
                ctx.strokeStyle = goldDark ? 'rgba(146, 64, 14, 0.38)' : 'rgba(15, 23, 42, 0.28)';
                ctx.lineWidth = 1 * dpr;
                ctx.beginPath();
                ctx.moveTo(nearest.cx, topPad + plotH);
                ctx.lineTo(nearest.cx, h - bottomAxisH);
                ctx.stroke();
                ctx.restore();
              }
            }
          }

          if (showRsi && oscPaneH > 0 && tvCalc.rsi14.length === candles.length) {
            const pTop = curOscTop;
            const pInnerTop = pTop + 4 * dpr;
            const pInnerH = Math.max(24 * dpr, oscPaneH - 8 * dpr);
            const rsiToY = (val: number) => pInnerTop + ((100 - Math.max(0, Math.min(100, val))) / 100) * pInnerH;

            // Pane Separator & Background Band (30-70 Zone)
            ctx.strokeStyle = goldDark ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239,68,68, 0.22)';
            ctx.lineWidth = 1 * dpr;
            ctx.beginPath();
            ctx.moveTo(0, pTop);
            ctx.lineTo(w, pTop);
            ctx.stroke();

            const y70 = rsiToY(70);
            const y50 = rsiToY(50);
            const y30 = rsiToY(30);
            ctx.fillStyle = 'rgba(126, 87, 194, 0.07)';
            ctx.fillRect(0, y70, plotW, Math.max(1, y30 - y70));

            ctx.save();
            ctx.setLineDash([3 * dpr, 3 * dpr]);
            ctx.lineWidth = 0.9 * dpr;
            ctx.strokeStyle = 'rgba(242, 54, 69, 0.45)';
            ctx.beginPath();
            ctx.moveTo(0, y70);
            ctx.lineTo(plotW, y70);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.beginPath();
            ctx.moveTo(0, y50);
            ctx.lineTo(plotW, y50);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(8, 153, 129, 0.45)';
            ctx.beginPath();
            ctx.moveTo(0, y30);
            ctx.lineTo(plotW, y30);
            ctx.stroke();
            ctx.restore();

            ctx.fillStyle = goldDark ? '#D6C4A3' : '#9E99B8';
            ctx.font = `600 ${8 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.fillText('70', plotW + 6 * dpr, y70 + 2.5 * dpr);
            ctx.fillText('30', plotW + 6 * dpr, y30 + 2.5 * dpr);

            if (visibleEntries.length >= 2) {
              ctx.save();
              ctx.beginPath();
              ctx.rect(0, pTop, plotW, oscPaneH);
              ctx.clip();
              ctx.strokeStyle = '#7E57C2';
              ctx.lineWidth = 1.65 * dpr;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.beginPath();
              visibleEntries.forEach(({ idx, cx }, i) => {
                const ry = rsiToY(tvCalc.rsi14[idx]);
                if (i === 0) ctx.moveTo(cx, ry);
                else ctx.lineTo(cx, ry);
              });
              ctx.stroke();
              ctx.restore();
            }

            const dispIdx = hoverSnapIdx !== null ? hoverSnapIdx : candles.length - 1;
            const rVal = tvCalc.rsi14[dispIdx] ?? tvCalc.latest.rsi14;
            ctx.fillStyle = '#7E57C2';
            ctx.font = `800 ${8 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.fillText(`RSI(14) ${rVal.toFixed(1)}`, 6 * dpr, pTop + 10.5 * dpr);

            // Right axis live pill for RSI
            const rPillY = Math.max(pTop + 8 * dpr, Math.min(pTop + oscPaneH - 8 * dpr, rsiToY(rVal)));
            ctx.fillStyle = '#7E57C2';
            ctx.beginPath();
            ctx.roundRect(plotW + 2 * dpr, rPillY - 7.5 * dpr, axisRightW - 5 * dpr, 15 * dpr, 3 * dpr);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `800 ${8.2 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.fillText(rVal.toFixed(1), plotW + 8 * dpr, rPillY + 3 * dpr);

            curOscTop += oscPaneH + paneGap;
          }

          if (showMacd && oscPaneH > 0 && tvCalc.macdLine.length === candles.length) {
            const pTop = curOscTop;
            const pInnerTop = pTop + 6 * dpr;
            const pInnerH = Math.max(24 * dpr, oscPaneH - 10 * dpr);

            ctx.strokeStyle = goldDark ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239,68,68, 0.22)';
            ctx.lineWidth = 1 * dpr;
            ctx.beginPath();
            ctx.moveTo(0, pTop);
            ctx.lineTo(w, pTop);
            ctx.stroke();

            let maxAbs = 1e-6;
            visibleEntries.forEach(({ idx }) => {
              maxAbs = Math.max(
                maxAbs,
                Math.abs(tvCalc.macdLine[idx]),
                Math.abs(tvCalc.macdSignal[idx]),
                Math.abs(tvCalc.macdHist[idx])
              );
            });
            const paddedAbs = maxAbs * 1.18;
            const macdToY = (v: number) => pInnerTop + ((paddedAbs - v) / (paddedAbs * 2)) * pInnerH;
            const zeroY = macdToY(0);

            ctx.save();
            ctx.setLineDash([3 * dpr, 3 * dpr]);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
            ctx.lineWidth = 0.9 * dpr;
            ctx.beginPath();
            ctx.moveTo(0, zeroY);
            ctx.lineTo(plotW, zeroY);
            ctx.stroke();
            ctx.restore();

            ctx.save();
            ctx.beginPath();
            ctx.rect(0, pTop, plotW, oscPaneH);
            ctx.clip();

            // Histogram bars
            const histBarW = Math.max(2.2 * dpr, bodyW * 0.68);
            visibleEntries.forEach(({ idx, cx }) => {
              const hv = tvCalc.macdHist[idx];
              const hy = macdToY(hv);
              ctx.fillStyle = hv >= 0 ? 'rgba(8, 153, 129, 0.65)' : 'rgba(242, 54, 69, 0.65)';
              const topBar = Math.min(zeroY, hy);
              const barH = Math.max(1.2 * dpr, Math.abs(hy - zeroY));
              ctx.fillRect(cx - histBarW / 2, topBar, histBarW, barH);
            });

            if (visibleEntries.length >= 2) {
              ctx.strokeStyle = '#2962FF';
              ctx.lineWidth = 1.4 * dpr;
              ctx.beginPath();
              visibleEntries.forEach(({ idx, cx }, i) => {
                const my = macdToY(tvCalc.macdLine[idx]);
                if (i === 0) ctx.moveTo(cx, my);
                else ctx.lineTo(cx, my);
              });
              ctx.stroke();

              ctx.strokeStyle = '#FF6D00';
              ctx.lineWidth = 1.25 * dpr;
              ctx.beginPath();
              visibleEntries.forEach(({ idx, cx }, i) => {
                const sy = macdToY(tvCalc.macdSignal[idx]);
                if (i === 0) ctx.moveTo(cx, sy);
                else ctx.lineTo(cx, sy);
              });
              ctx.stroke();
            }
            ctx.restore();

            const dispIdx = hoverSnapIdx !== null ? hoverSnapIdx : candles.length - 1;
            const mVal = tvCalc.macdLine[dispIdx] ?? tvCalc.latest.macd;
            const sVal = tvCalc.macdSignal[dispIdx] ?? tvCalc.latest.signal;
            const mDec = spec.decimals >= 4 ? 5 : 2;
            ctx.fillStyle = '#2962FF';
            ctx.font = `800 ${8 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.fillText(`MACD ${mVal.toFixed(mDec)} / ${sVal.toFixed(mDec)}`, 6 * dpr, pTop + 10.5 * dpr);

            const mPillY = Math.max(pTop + 8 * dpr, Math.min(pTop + oscPaneH - 8 * dpr, macdToY(mVal)));
            ctx.fillStyle = mVal >= sVal ? '#089981' : '#F23645';
            ctx.beginPath();
            ctx.roundRect(plotW + 2 * dpr, mPillY - 7.5 * dpr, axisRightW - 5 * dpr, 15 * dpr, 3 * dpr);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `800 ${7.8 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.fillText(mVal.toFixed(Math.min(3, mDec)), plotW + 6 * dpr, mPillY + 3 * dpr);
          }

          // Trade & Expiry Labels Above Plot (non-overlapping dark pill badges)
          ctx.font = `700 ${7.6 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.textAlign = 'center';
          const beginPillW = 46 * dpr;
          const expText = `Exp ${expiryLabel}`;
          const expPillW = Math.max(48 * dpr, (expText.length * 4.9 + 10) * dpr);
          const safeBeginX = Math.max(beginPillW / 2 + 4 * dpr, Math.min(plotW - expPillW - beginPillW / 2 - 6 * dpr, beginX));
          const safeEndX = Math.max(safeBeginX + (beginPillW + expPillW) / 2 + 6 * dpr, Math.min(plotW - expPillW / 2 - 4 * dpr, endX));

          if (beginX >= 10 * dpr && beginX <= plotW + 20 * dpr) {
            ctx.fillStyle = goldDark ? 'rgba(180, 83, 9, 0.25)' : 'rgba(220,38,38, 0.25)';
            ctx.beginPath();
            ctx.roundRect(safeBeginX - beginPillW / 2, 3 * dpr, beginPillW, 12.5 * dpr, 4 * dpr);
            ctx.fill();
            ctx.fillStyle = goldDark ? '#FCD34D' : '#E9D5FF';
            ctx.fillText('ENTRY', safeBeginX, 11.6 * dpr);
          }
          if (endX >= 20 * dpr && endX <= plotW + 20 * dpr) {
            ctx.fillStyle = goldDark ? 'rgba(245, 158, 11, 0.25)' : 'rgba(225,29,72, 0.25)';
            ctx.beginPath();
            ctx.roundRect(safeEndX - expPillW / 2, 3 * dpr, expPillW, 12.5 * dpr, 4 * dpr);
            ctx.fill();
            ctx.fillStyle = goldDark ? '#FDE68A' : '#F5D0FE';
            ctx.fillText(expText, safeEndX, 11.6 * dpr);
          }
          ctx.textAlign = 'left';

          // Right-axis Current Price Pill (smoothly tracks smoothPrice)
          const clampedPillY = Math.max(topPad + 8 * dpr, Math.min(topPad + plotH - 8 * dpr, liveY));
          const tagH = 19 * dpr;
          ctx.fillStyle = goldDark ? '#D97706' : '#DC2626';
          ctx.beginPath();
          ctx.roundRect(plotW + 2 * dpr, clampedPillY - tagH / 2, axisRightW - 5 * dpr, tagH, 5 * dpr);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 0.8 * dpr;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `800 ${9.2 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.fillText(smoothPrice.toFixed(Math.min(4, spec.decimals)), plotW + 6 * dpr, clampedPillY + 3.2 * dpr);

          // Bottom Time Axis Strip (Deep Obsidian)
          ctx.fillStyle = '#07060B';
          ctx.fillRect(0, h - bottomAxisH, w, bottomAxisH);
          ctx.strokeStyle = goldDark ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239,68,68, 0.2)';
          ctx.beginPath();
          ctx.moveTo(0, h - bottomAxisH);
          ctx.lineTo(w, h - bottomAxisH);
          ctx.stroke();

          ctx.fillStyle = goldDark ? '#C8B99E' : '#9E99B8';
          ctx.font = `600 ${8.5 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          if (visibleEntries.length > 0) {
            const labelIdxs = [
              0,
              Math.floor(visibleEntries.length * 0.35),
              Math.floor(visibleEntries.length * 0.7),
              visibleEntries.length - 1
            ];
            const used = new Set<number>();
            labelIdxs.forEach((li) => {
              const entry = visibleEntries[li];
              if (!entry || used.has(entry.idx)) return;
              used.add(entry.idx);
              const tx = Math.max(8 * dpr, Math.min(plotW - 44 * dpr, entry.cx - 12 * dpr));
              const label =
                candleSec >= 86400 ? formatDateWithOffset(entry.c.time, tzMin) : formatTimeWithOffset(entry.c.time, tzMin);
              ctx.fillText(label, tx, h - 7 * dpr);
            });
          }
          ctx.fillStyle = goldDark ? '#FBBF24' : '#C084FC';
          ctx.fillText(cdText, plotW + 5 * dpr, h - 7 * dpr);
        }
      }
      rafId = requestAnimationFrame(renderChart);
    };

    rafId = requestAnimationFrame(renderChart);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const openOrderModal = (direction: 'UP' | 'DOWN') => {
    setOrderModalDirection(direction);
    setPendingDirection(direction);
    setTimeout(() => {
      amountInputRef.current?.focus();
    }, 60);
  };

  const handleConfirmOrderFromModal = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!orderModalDirection) return;
    const rawDispAmt = Number(customAmountStr) || tradeAmount;
    const amtBdt = +(rawDispAmt * currencyRateBdt).toFixed(2);
    if (isNaN(amtBdt) || amtBdt < 10) {
      showToast(`Minimum trade amount is ${currencySymbol}${minCurrStake} (৳10)`);
      return;
    }
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (playableBal < amtBdt) {
      showToast('Insufficient wallet balance!');
      return;
    }

    if (pendingTradeMode) {
      const triggerAtMs = parseClockToTriggerMs(pendingClockStr, serverClockOffsetMs);
      const entry: ScheduledPendingTrade = {
        id: `pend_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        asset: selectedAsset,
        direction: orderModalDirection,
        amount: amtBdt,
        durationSec: tradeDurationSec,
        targetTimeLabel: pendingClockStr,
        triggerAtMs,
        createdAtMs: Date.now()
      };
      setPendingOrders((prev) => [entry, ...prev]);
      setPendingTradeMode(false);
      setOrderModalDirection(null);
      return;
    }

    const res = placeBinaryTrade(selectedAsset, orderModalDirection, amtBdt, tradeDurationSec, assetPrice);
    if (res.success) {
      setOrderModalDirection(null);
    }
  };

  const handleConfirmPendingOrder = () => {
    const rawDispAmt = Number(customAmountStr) || tradeAmount;
    const amtBdt = +(rawDispAmt * currencyRateBdt).toFixed(2);
    if (isNaN(amtBdt) || amtBdt < 10) {
      showToast(`Minimum pending trade amount is ${currencySymbol}${minCurrStake} (৳10)`);
      return;
    }
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (playableBal < amtBdt) {
      showToast('Insufficient wallet balance!');
      return;
    }
    const triggerAtMs = parseClockToTriggerMs(pendingClockStr, serverClockOffsetMs);
    const entry: ScheduledPendingTrade = {
      id: `pend_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      asset: selectedAsset,
      direction: pendingDirection,
      amount: amtBdt,
      durationSec: tradeDurationSec,
      targetTimeLabel: pendingClockStr,
      triggerAtMs,
      createdAtMs: Date.now()
    };
    setPendingOrders((prev) => [entry, ...prev]);
    setTimerModalOpen(false);
    setPendingTradeMode(false);
  };

  const handleExit = () => {
    goBack('home');
  };

  const recentNotifications = notifications.slice(0, 5);
  const playableBalance = Math.max(0, (user.balance || 0) - (user.lockedBalance || 0));

  return (
    <div
      className={`h-[100dvh] w-full max-w-md mx-auto flex flex-col overflow-hidden relative ${
        isGoldMode
          ? 'bg-[#12101A] text-zinc-100'
          : 'bg-[#050507] text-zinc-100'
      }`}
    >
      {/* Top Trading Terminal Header */}
      <div
        className={`sticky top-0 z-30 backdrop-blur-md px-3 py-2.5 ${
          isGoldMode
            ? 'bg-[#0C0C11]/95 border-b border-amber-500/25 shadow-xs'
            : 'bg-[#0C0C11]/95 border-b border-white/[0.09] shadow-2xs'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          {/* Left: Back + REAL Balance + Bell */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleExit}
              className={`relative z-20 w-10 h-10 rounded-xl border flex items-center justify-center active:scale-95 transition-all cursor-pointer flex-shrink-0 ${
                isGoldMode
                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25'
                  : 'bg-violet-500/12 border-violet-500/28 text-violet-400 hover:bg-violet-500/25'
              }`}
              aria-label="Exit Market"
            >
              <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
            </button>

            <div
              className={`px-2 py-1 rounded-xl border flex items-center gap-1.5 min-w-0 ${
                isGoldMode
                  ? 'bg-amber-500/15 border-amber-500/30'
                  : 'bg-[#111117] border-white/[0.09]'
              }`}
            >
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-black tracking-wide ${
                  isGoldMode
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white'
                    : 'bg-emerald-500 text-white'
                }`}
              >
                {isGoldMode ? 'GOLD' : 'REAL'}
              </span>
              <span className="text-xs font-black font-mono tabular-nums truncate text-zinc-100">
                {formatCurrAmount(Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)), 2)}
              </span>
            </div>

            <div className="flex items-center rounded-xl border border-white/[0.09] bg-[#111117] p-0.5 flex-shrink-0">
              {(['BDT', 'USD', 'PKR'] as TradeCurrency[]).map((curr) => {
                const isSelected = activeCurrency === curr;
                return (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => {
                      if (!isSelected) setPendingCurrencySwitch(curr);
                    }}
                    className={`px-1.5 py-1 rounded-lg text-[9.5px] font-black transition-all cursor-pointer ${
                      isSelected
                        ? isGoldMode
                          ? 'bg-amber-500 text-white shadow-2xs'
                          : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white shadow-[0_2px_10px_rgba(220,38,38,0.45)]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {curr}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowAssetPicker(false);
                setShowCandleMenu(false);
                setShowChartStyleMenu(false);
                setShowIndicatorsMenu(false);
                setTradesPopover('none');
                setShowNotifPopover((v) => !v);
              }}
              className={`relative w-8 h-8 rounded-xl border flex items-center justify-center active:scale-95 flex-shrink-0 ${
                isGoldMode
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-400 hover:border-amber-400'
                  : 'bg-[#111117] border-white/[0.09] text-zinc-300 hover:border-purple-400/70'
              }`}
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>
          </div>

          {/* Right: Deposit CTA Only (Markets selector lives inside chart workspace functions) */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('deposit');
                window.location.hash = '#/deposit';
              }}
              className={`px-3 py-2 rounded-xl font-black text-xs shadow-xs active:scale-95 whitespace-nowrap ${
                isGoldMode
                  ? 'bg-gradient-to-r from-amber-500 via-amber-500 to-amber-600 text-white'
                  : 'bg-gradient-to-r from-amber-500 to-amber-600 text-white'
              }`}
            >
              Deposit
            </button>
          </div>
        </div>

        {/* Notifications Popover */}
        {showNotifPopover && (
          <div
            className={`mt-2 rounded-2xl p-3 shadow-xl space-y-2 border bg-[#0D0D12] text-zinc-100 ${
              isGoldMode ? 'border-amber-500/30' : 'border-violet-500/28'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-black">
              <span>Account Alerts</span>
              <button
                type="button"
                onClick={() => setShowNotifPopover(false)}
                className="p-1 rounded-lg bg-[#16161F] text-zinc-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {recentNotifications.length === 0 ? (
              <div className="text-[11px] py-2 text-center text-zinc-400">
                No recent alerts
              </div>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {recentNotifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-2 rounded-xl border text-[11px] ${
                      isGoldMode ? 'bg-amber-500/15 border-amber-500/30' : 'bg-[#111117] border-white/[0.09]'
                    }`}
                  >
                    <div className="font-black">{n.title}</div>
                    <div className="text-zinc-400 truncate">{n.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Full-Screen Trading Workspace */}
      <div className="flex-1 min-h-0 flex flex-col px-2 pt-1.5 pb-1.5 gap-1.5 relative">
        {/* Compact Ticker + Spot Quote Header Bar */}
        <div
          className={`shrink-0 rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 bg-[#0D0D12] ${
            isGoldMode ? 'border-amber-500/30 shadow-2xs' : 'border-white/[0.09] shadow-2xs'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              if (!isGoldMode) setShowAssetPicker((v) => !v);
            }}
            className="flex items-center gap-2 min-w-0 text-left"
          >
            <MarketAssetEmblem symbol={selectedAsset} size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-xs text-zinc-100 truncate">{selectedAsset}</span>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-emerald-500/12 text-emerald-400">
                  +{payoutPct}%
                </span>
                {!isGoldMode && <ChevronDown className="w-3 h-3 text-slate-400" />}
              </div>
              <div className="flex items-center gap-2 text-[9.5px] text-zinc-400 font-mono tabular-nums truncate">
                <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {isGoldMode ? '24K SPOT' : 'LIVE'}
                </span>
                <span>•</span>
                <span>BUY {marketStats.bullPct}%</span>
                <span>•</span>
                <span>{formatTimeWithOffset(nowTime, offsetMinutes)}</span>
              </div>
            </div>
          </button>

          <div className="text-right font-mono tabular-nums flex-shrink-0">
            <div className={`text-sm font-black leading-tight ${isGoldMode ? 'text-amber-400' : 'text-zinc-100'}`}>
              {formatAssetPrice(assetPrice, activeSpec)}
            </div>
            <div
              className={`text-[10px] font-black leading-tight ${
                (activeQuote?.changePct ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {(activeQuote?.changePct ?? 0) >= 0 ? '+' : ''}
              {(activeQuote?.changePct ?? 0).toFixed(2)}%
            </div>
          </div>
        </div>

        {/* Markets Selector Overlay (Triggered inside Workspace Chart Functions / Ticker) */}
        {showAssetPicker && (
          <div
            className={`absolute top-14 left-2 right-2 z-40 rounded-2xl p-3 shadow-2xl space-y-2.5 border bg-[#0D0D12] text-zinc-100 ${
              isGoldMode ? 'border-amber-500/30' : 'border-violet-500/28'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-black">
                {isGoldMode ? (
                  <GoldMarketLogo size={18} />
                ) : (
                  <BinaryWaterdropLogo size={18} />
                )}
                <span>
                  {isGoldMode
                    ? `24K Gold Spot Desk`
                    : `Select Binary Market (${filteredMarkets.length})`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAssetPicker(false)}
                className="p-1 rounded-lg bg-[#16161F] text-zinc-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {!isGoldMode && (
              <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {BINARY_ONLY_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex-shrink-0 transition-colors ${
                      selectedCategory === cat
                        ? 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white shadow-[0_4px_12px_rgba(220,38,38,0.4)]'
                        : 'bg-[#16161F] text-zinc-400 hover:bg-violet-500/18'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-0.5">
              {filteredMarkets.map((mkt) => {
                const q = binaryMarkets[mkt.symbol];
                const px = q?.price ?? mkt.basePrice;
                const chg = q?.changePct ?? 0;
                const active = mkt.symbol === selectedAsset;
                const mv = getMarketVisual(mkt.symbol);
                return (
                  <button
                    key={mkt.symbol}
                    type="button"
                    onClick={() => {
                      setSelectedAsset(mkt.symbol);
                      setPanOffset(0);
                      setShowAssetPicker(false);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      active
                        ? isGoldMode
                          ? 'bg-amber-500/12 border-amber-400 ring-1 ring-amber-400'
                          : `${mv.chipBg} ${mv.chipBorder} ring-1 ring-purple-500`
                        : isGoldMode
                        ? 'bg-amber-500/15 border-amber-500/30 hover:border-amber-400'
                        : 'bg-[#111117]/70 border-white/[0.09] hover:border-purple-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <MarketAssetEmblem symbol={mkt.symbol} size="sm" />
                        <span className="font-black text-xs truncate text-zinc-100">
                          {mkt.symbol}
                        </span>
                      </div>
                      <span className="text-[10px] font-black text-emerald-400 flex-shrink-0">
                        +{Math.round(mkt.payoutRate * 100)}%
                      </span>
                    </div>
                    <div className="text-[10px] truncate mt-1 text-zinc-400">
                      {mv.shortDesc}
                    </div>
                    <div className="flex items-center justify-between mt-1 font-mono text-[11px] tabular-nums">
                      <span className="font-bold text-zinc-100">
                        {formatAssetPrice(px, mkt)}
                      </span>
                      <span className={chg >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {chg >= 0 ? '+' : ''}
                        {chg.toFixed(2)}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Briefcase Trade History Popover */}
        {tradesPopover !== 'none' && (
          <div
            className={`rounded-2xl border p-3 shadow-lg space-y-2.5 bg-[#0D0D12] text-zinc-100 ${
              isGoldMode ? 'border-amber-500/30' : 'border-violet-500/28'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'open', label: `Open (${activeOrders.length})` },
                    { id: 'pending', label: `Pending (${pendingOrders.length})` },
                    { id: 'closed', label: `Closed (${completedOrders.length})` }
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTradesPopover(t.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-colors ${
                      tradesPopover === t.id
                        ? isGoldMode
                          ? 'bg-amber-500 text-white'
                          : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white'
                        : 'bg-[#16161F] text-zinc-400'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setTradesPopover('none')}
                className="p-1 rounded-lg bg-[#16161F] text-zinc-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {tradesPopover === 'open' && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {activeOrders.length === 0 ? (
                  <p className="text-xs py-3 text-center text-zinc-400">
                    No open trades active.
                  </p>
                ) : (
                  activeOrders.map((t) => {
                    const spec = BINARY_MARKET_MAP[t.asset] || activeSpec;
                    const secLeft = Math.max(0, Math.ceil((t.endTime - nowTime) / 1000));
                    return (
                      <div
                        key={t.id}
                        className={`p-2 rounded-xl border flex items-center justify-between text-xs ${
                          isGoldMode ? 'bg-amber-500/15 border-amber-500/30' : 'bg-[#111117] border-white/[0.09]'
                        }`}
                      >
                        <div>
                          <div className="font-black text-zinc-100">
                            {t.direction === 'UP' ? '▲ BUY' : '▼ SELL'} {t.asset}
                          </div>
                          <div className="text-[10px] font-mono text-zinc-400">
                            @{formatAssetPrice(t.entryPrice, spec)} • {formatCurrAmount(t.amount)}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-1 rounded-lg font-mono font-black text-[11px] tabular-nums ${
                            isGoldMode ? 'bg-amber-500/20 text-amber-400' : 'bg-violet-500/12 text-violet-400'
                          }`}
                        >
                          {formatCountdownClock(secLeft)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tradesPopover === 'pending' && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {pendingOrders.length === 0 ? (
                  <p className="text-xs py-3 text-center text-zinc-400">
                    No pending scheduled trades. Open Timer → TIME to schedule one.
                  </p>
                ) : (
                  pendingOrders.map((p) => (
                    <div
                      key={p.id}
                      className="p-2 rounded-xl border flex items-center justify-between text-xs bg-amber-500/15 border-amber-500/30"
                    >
                      <div>
                        <div className="font-black text-zinc-100">
                          {p.direction === 'UP' ? '▲ BUY' : '▼ SELL'} {p.asset} • {formatCurrAmount(p.amount)}
                        </div>
                        <div className="text-[10px] font-mono text-amber-400">
                          Executes at {p.targetTimeLabel} • Expiry {formatDurationLabel(p.durationSec)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingOrders((prev) => prev.filter((x) => x.id !== p.id));
                        }}
                        className="p-1.5 rounded-lg bg-[#0D0D12] border border-rose-500/30 text-rose-400"
                        aria-label="Cancel pending trade"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {tradesPopover === 'closed' && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {completedOrders.length === 0 ? (
                  <p className="text-xs py-3 text-center text-zinc-400">
                    No closed trades yet.
                  </p>
                ) : (
                  completedOrders.slice(0, 15).map((t) => {
                    const spec = BINARY_MARKET_MAP[t.asset] || activeSpec;
                    const won = t.status === 'won';
                    return (
                      <div
                        key={t.id}
                        className={`p-2 rounded-xl border flex items-center justify-between text-xs ${
                          isGoldMode ? 'bg-amber-500/15 border-amber-500/30' : 'bg-[#111117] border-white/[0.09]'
                        }`}
                      >
                        <div>
                          <div className="font-black text-zinc-100">
                            {t.direction === 'UP' ? '▲ BUY' : '▼ SELL'} {t.asset}
                          </div>
                          <div className="text-[10px] font-mono text-zinc-400">
                            Entry {formatAssetPrice(t.entryPrice, spec)} → Exit{' '}
                            {formatAssetPrice(t.exitPrice || t.entryPrice, spec)}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-1 rounded-lg font-mono font-black text-[11px] tabular-nums ${
                            won ? 'bg-emerald-500/12 text-emerald-400' : 'bg-rose-500/12 text-rose-400'
                          }`}
                        >
                          {won
                            ? `+${formatCurrAmount(t.winAmount ?? t.amount * (1 + t.payoutRate), 2)}`
                            : `-${formatCurrAmount(t.amount, 2)}`}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* Candlestick Chart Card — Flex-1 Full-Screen Height */}
        <div
          className={`flex-1 min-h-0 flex flex-col rounded-2xl border overflow-hidden relative bg-[#0D0D12] ${
            isGoldMode
              ? 'border-amber-500/30 shadow-xs'
              : 'border-white/[0.09] shadow-xs'
          }`}
        >
          {/* Chart Header Overlay: ••• Candle Timeframe | Chart Style | fx | Trades | Markets | Zoom */}
          <div
            className={`border-b relative ${
              isGoldMode
                ? 'border-amber-500/25 bg-[#120E09]/95'
                : 'border-white/[0.07] bg-[#0F0C16]/95'
            }`}
          >
            <div className="px-2.5 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar">
              {/* 3-Dot Button -> Candle Timeframe & Market Switcher Menu */}
              <button
                type="button"
                onClick={() => {
                  setShowNotifPopover(false);
                  setShowAssetPicker(false);
                  setTradesPopover('none');
                  setShowChartStyleMenu(false);
                  setShowIndicatorsMenu(false);
                  setShowCandleMenu((v) => !v);
                }}
                className={`px-2 py-1 rounded-lg border text-xs font-black flex items-center gap-1 flex-shrink-0 transition-colors ${
                  showCandleMenu
                    ? isGoldMode
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white border-fuchsia-300/40 shadow-[0_2px_12px_rgba(220,38,38,0.45)]'
                    : isGoldMode
                    ? 'bg-[#0D0D12] border-amber-500/30 text-amber-400 hover:border-amber-400'
                    : 'bg-[#0D0D12] border-white/[0.09] text-zinc-300 hover:border-purple-400/70'
                }`}
                aria-label="Candle Timeframe Settings"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
                <span className="font-mono text-[10px]">{candleIntervalLabel}</span>
              </button>

              {/* Chart Type Switcher Button */}
              <button
                type="button"
                onClick={() => {
                  setShowNotifPopover(false);
                  setShowAssetPicker(false);
                  setTradesPopover('none');
                  setShowCandleMenu(false);
                  setShowIndicatorsMenu(false);
                  setShowChartStyleMenu((v) => !v);
                }}
                className={`px-2 py-1 rounded-lg border text-xs font-black flex items-center gap-1 flex-shrink-0 transition-colors ${
                  showChartStyleMenu
                    ? isGoldMode
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white border-fuchsia-300/40 shadow-[0_2px_12px_rgba(220,38,38,0.45)]'
                    : isGoldMode
                    ? 'bg-[#0D0D12] border-amber-500/30 text-amber-400 hover:border-amber-400'
                    : 'bg-[#0D0D12] border-white/[0.09] text-zinc-300 hover:border-purple-400/70'
                }`}
                aria-label="Chart Type"
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span className="font-mono text-[10px] capitalize">{chartStyleMode}</span>
              </button>

              {/* TradingView-Style Indicators (fx 5 Indicators) Button */}
              <button
                type="button"
                onClick={() => {
                  setShowNotifPopover(false);
                  setShowAssetPicker(false);
                  setTradesPopover('none');
                  setShowCandleMenu(false);
                  setShowChartStyleMenu(false);
                  setShowIndicatorsMenu((v) => !v);
                }}
                className={`px-2 py-1 rounded-lg border text-xs font-black flex items-center gap-1 flex-shrink-0 transition-colors ${
                  showIndicatorsMenu
                    ? isGoldMode
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white border-fuchsia-300/40 shadow-[0_2px_12px_rgba(220,38,38,0.45)]'
                    : isGoldMode
                    ? 'bg-[#0D0D12] border-amber-500/30 text-amber-400 hover:border-amber-400'
                    : 'bg-[#0D0D12] border-white/[0.09] text-zinc-300 hover:border-purple-400/70'
                }`}
                aria-label="TradingView Indicators"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="font-mono text-[10px]">fx</span>
                <span
                  className={`px-1 rounded text-[9px] font-mono font-black ${
                    showIndicatorsMenu
                      ? 'bg-white/20 text-white'
                      : activeIndicators.length > 0
                      ? 'bg-violet-500/20 text-violet-400'
                      : 'bg-[#16161F] text-zinc-400'
                  }`}
                >
                  {activeIndicators.length}
                </span>
              </button>

              {/* Briefcase Open / Pending / Closed Trades */}
              <button
                type="button"
                onClick={() => {
                  setShowNotifPopover(false);
                  setShowAssetPicker(false);
                  setShowCandleMenu(false);
                  setShowChartStyleMenu(false);
                  setShowIndicatorsMenu(false);
                  setTradesPopover((p) => (p === 'none' ? 'open' : 'none'));
                }}
                className={`relative px-2 py-1 rounded-lg border text-xs font-black flex items-center gap-1 flex-shrink-0 transition-colors ${
                  tradesPopover !== 'none'
                    ? isGoldMode
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white border-fuchsia-300/40'
                    : isGoldMode
                    ? 'bg-[#0D0D12] border-amber-500/30 text-amber-400 hover:border-amber-400'
                    : 'bg-[#0D0D12] border-white/[0.09] text-zinc-300 hover:border-purple-400/70'
                }`}
                aria-label="Trades History"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span className="font-mono text-[10px]">{activeOrders.length + pendingOrders.length}</span>
              </button>

              {/* Markets Function Button Inside Chart Workspace */}
              {!isGoldMode && (
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifPopover(false);
                    setShowCandleMenu(false);
                    setShowChartStyleMenu(false);
                    setShowIndicatorsMenu(false);
                    setTradesPopover('none');
                    setShowAssetPicker((v) => !v);
                  }}
                  className={`px-2 py-1 rounded-lg border text-xs font-black flex items-center gap-1 flex-shrink-0 transition-colors ${
                    showAssetPicker
                      ? 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white border-fuchsia-300/40'
                      : 'bg-violet-500/12 border-violet-500/28 text-violet-300 hover:border-purple-400/70'
                  }`}
                  aria-label="Open Markets"
                >
                  <Globe2 className="w-3.5 h-3.5" />
                  <span className="text-[10px]">Markets</span>
                </button>
              )}
            </div>

              {/* TradingView 5-Indicator Menu Popover */}
              {showIndicatorsMenu && (
                <div
                  className={`absolute top-10 left-2 z-40 w-[290px] sm:w-[315px] border rounded-2xl p-3 shadow-2xl space-y-2.5 bg-[#0D0D12] text-zinc-100 ${
                    isGoldMode ? 'border-amber-500/30' : 'border-violet-500/28'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-black uppercase tracking-wide flex items-center gap-1.5">
                      <SlidersHorizontal className={`w-3.5 h-3.5 ${isGoldMode ? 'text-amber-600' : 'text-violet-400'}`} />
                      <span>Indicators ({activeIndicators.length}/5)</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setIndicatorPreset(['ema', 'bb', 'vwap', 'rsi', 'macd'])}
                        className="px-2 py-0.5 rounded bg-violet-500/12 text-violet-400 text-[9.5px] font-black hover:bg-violet-500/25"
                      >
                        All 5 On
                      </button>
                      <button
                        type="button"
                        onClick={() => setIndicatorPreset([])}
                        className="px-2 py-0.5 rounded bg-[#16161F] text-zinc-400 text-[9.5px] font-black hover:bg-white/[0.12]"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowIndicatorsMenu(false)}
                        className="p-0.5 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {TRADINGVIEW_INDICATORS.map((ind) => {
                      const enabled = activeIndicators.includes(ind.id);
                      const lat = tvIndicators.latest;
                      let liveReadout = '';
                      let signalTag = 'NEUTRAL';
                      let signalCls = 'bg-[#16161F] text-zinc-400';
                      const dec = Math.min(4, activeSpec.decimals);
                      if (ind.id === 'ema') {
                        liveReadout = `${lat.ema9.toFixed(dec)} / ${lat.ema21.toFixed(dec)}`;
                        signalTag = lat.emaBias;
                        signalCls = lat.emaBias === 'BULL' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400';
                      } else if (ind.id === 'bb') {
                        liveReadout = `M:${lat.bbMid.toFixed(dec)}`;
                        signalTag = lat.bbZone;
                        signalCls = lat.bbZone === 'UPPER' ? 'bg-emerald-500/20 text-emerald-400' : lat.bbZone === 'LOWER' ? 'bg-rose-500/20 text-rose-400' : 'bg-violet-500/20 text-violet-400';
                      } else if (ind.id === 'vwap') {
                        liveReadout = lat.vwap.toFixed(dec);
                        signalTag = lat.vwapBias;
                        signalCls = lat.vwapBias === 'ABOVE' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400';
                      } else if (ind.id === 'rsi') {
                        liveReadout = lat.rsi14.toFixed(1);
                        signalTag = lat.rsiZone;
                        signalCls = lat.rsiZone === 'OVERBOUGHT' || lat.rsiZone === 'BEAR' ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400';
                      } else if (ind.id === 'macd') {
                        liveReadout = lat.macd.toFixed(activeSpec.decimals >= 4 ? 5 : 2);
                        signalTag = lat.macdBias;
                        signalCls = lat.macdBias === 'BULL' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400';
                      }
                      return (
                        <button
                          key={ind.id}
                          type="button"
                          onClick={() => toggleIndicator(ind.id)}
                          className={`w-full p-2 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                            enabled
                              ? isGoldMode
                                ? 'bg-amber-500/15 border-amber-500/35'
                                : 'bg-violet-500/15 border-purple-400/60'
                              : 'bg-[#111117]/60 border-white/[0.09] hover:border-purple-400/35'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                              style={{ backgroundColor: ind.primaryColor }}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-black text-zinc-100 truncate">
                                  {ind.tvTitle}
                                </span>
                                <span className={`px-1 py-0.5 rounded text-[8px] font-black ${signalCls}`}>
                                  {signalTag}
                                </span>
                              </div>
                              <div className="text-[9.5px] text-zinc-400 truncate">
                                {ind.paneType === 'oscillator' ? 'Sub-Pane' : 'Chart Overlay'} •{' '}
                                <span className="font-mono font-bold text-zinc-300">{liveReadout}</span>
                              </div>
                            </div>
                          </div>
                          <div
                            className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 border ${
                              enabled
                                ? isGoldMode
                                  ? 'bg-amber-500 border-amber-500 text-white'
                                  : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] border-fuchsia-300/40 text-white'
                                : 'bg-[#0D0D12] border-white/[0.14] text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Chart Style Popover */}
              {showChartStyleMenu && (
                <div
                  className={`absolute top-10 left-2 z-40 w-56 border rounded-2xl p-2.5 shadow-xl space-y-2 bg-[#0D0D12] text-zinc-100 ${
                    isGoldMode ? 'border-amber-500/30' : 'border-violet-500/28'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wide flex items-center gap-1">
                      <BarChart2 className={`w-3 h-3 ${isGoldMode ? 'text-amber-600' : 'text-violet-400'}`} />
                      <span>Chart Style</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowChartStyleMenu(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'auto', label: 'Unique' },
                        { id: 'candles', label: 'Candles' },
                        { id: 'hollow', label: 'Hollow' },
                        { id: 'heikin', label: 'Heikin' },
                        { id: 'area', label: 'Mountain' }
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setChartStyleMode(st.id);
                          setShowChartStyleMenu(false);
                        }}
                        className={`py-1.5 rounded-lg text-[11px] font-black transition-all ${
                          chartStyleMode === st.id
                            ? isGoldMode
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white shadow-xs'
                            : isGoldMode
                            ? 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                            : 'bg-[#16161F] text-zinc-300 hover:bg-violet-500/18'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 3-Dot Candle Interval & Markets Popover */}
              {showCandleMenu && (
                <div
                  className={`absolute top-10 left-2 z-40 w-60 border rounded-2xl p-2.5 shadow-xl space-y-2.5 bg-[#0D0D12] text-zinc-100 ${
                    isGoldMode ? 'border-amber-500/30' : 'border-violet-500/28'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wide flex items-center gap-1">
                      <Layers className={`w-3 h-3 ${isGoldMode ? 'text-amber-600' : 'text-violet-400'}`} />
                      <span>Candle Interval</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCandleMenu(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {CANDLE_INTERVALS.map((ci) => (
                      <button
                        key={ci.sec}
                        type="button"
                        onClick={() => {
                          setCandleTimeframeSec(ci.sec);
                          setPanOffset(0);
                          setShowCandleMenu(false);
                        }}
                        className={`py-1.5 rounded-lg text-[11px] font-black transition-all ${
                          candleTimeframeSec === ci.sec
                            ? isGoldMode
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white shadow-xs'
                            : isGoldMode
                            ? 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                            : 'bg-[#16161F] text-zinc-300 hover:bg-violet-500/18'
                        }`}
                      >
                        {ci.label}
                      </button>
                    ))}
                  </div>
                  {!isGoldMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowCandleMenu(false);
                        setShowAssetPicker(true);
                      }}
                      className="w-full py-2 px-2.5 rounded-xl bg-violet-500/12 border border-violet-500/28 text-violet-400 text-[11px] font-black flex items-center justify-between hover:bg-violet-500/25 transition-colors"
                    >
                      <span className="flex items-center gap-1.5">
                        <Globe2 className="w-3.5 h-3.5 text-violet-400" />
                        <span>Browse All Markets</span>
                      </span>
                      <span>▸</span>
                    </button>
                  )}
                </div>
              )}

            {/* Zoom & Pan Controls (Never Collides with Left Toolbar) */}
            <div className="flex items-center gap-1 text-[10px] flex-shrink-0">
              <button
                type="button"
                onClick={() => {
                  const maxPan = Math.max(0, assetCandles.length - visibleCountRef.current);
                  const next = Math.min(maxPan, panOffsetRef.current + Math.max(4, Math.floor(visibleCountRef.current / 4)));
                  panOffsetRef.current = next;
                  setPanOffset(next);
                }}
                aria-label="Pan Left"
                className={`w-6 h-6 rounded-md border font-black flex items-center justify-center bg-[#0B0911] transition-colors ${
                  isGoldMode ? 'border-amber-500/30 text-amber-400 hover:border-amber-400' : 'border-white/[0.1] text-zinc-300 hover:border-purple-400/60'
                }`}
              >
                &lt;
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(115, Math.round(visibleCountRef.current + 8));
                  visibleCountRef.current = next;
                  setVisibleCount(next);
                }}
                aria-label="Zoom Out"
                className={`w-6 h-6 rounded-md border font-black flex items-center justify-center bg-[#0B0911] transition-colors ${
                  isGoldMode ? 'border-amber-500/30 text-amber-400 hover:border-amber-400' : 'border-white/[0.1] text-zinc-300 hover:border-purple-400/60'
                }`}
              >
                -
              </button>
              <button
                type="button"
                onClick={resetChartView}
                className={`h-6 px-2 rounded-md border font-black flex items-center justify-center transition-colors ${
                  isGoldMode
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                    : 'bg-violet-500/18 border-violet-500/35 text-violet-300'
                }`}
              >
                Live
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(10, Math.round(visibleCountRef.current - 6));
                  visibleCountRef.current = next;
                  setVisibleCount(next);
                }}
                aria-label="Zoom In"
                className={`w-6 h-6 rounded-md border font-black flex items-center justify-center bg-[#0B0911] transition-colors ${
                  isGoldMode ? 'border-amber-500/30 text-amber-400 hover:border-amber-400' : 'border-white/[0.1] text-zinc-300 hover:border-purple-400/60'
                }`}
              >
                +
              </button>
              <button
                type="button"
                onClick={() => {
                  const minPan = -visibleCountRef.current * 0.45;
                  const next = Math.max(minPan, panOffsetRef.current - Math.max(4, Math.floor(visibleCountRef.current / 4)));
                  panOffsetRef.current = next;
                  setPanOffset(next);
                }}
                aria-label="Pan Right"
                className={`w-6 h-6 rounded-md border font-black flex items-center justify-center bg-[#0B0911] transition-colors ${
                  isGoldMode ? 'border-amber-500/30 text-amber-400 hover:border-amber-400' : 'border-white/[0.1] text-zinc-300 hover:border-purple-400/60'
                }`}
              >
                &gt;
              </button>
            </div>
            </div>

            {/* Dedicated Clean OHLC Readout Row (Never Overlaps Buttons) */}
            {latestCandle && (
              <div
                className={`px-2.5 py-1 border-t flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums ${
                  isGoldMode
                    ? 'border-amber-500/15 bg-[#0D0A07]/90'
                    : 'border-white/[0.05] bg-[#0A0810]/90'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 overflow-x-auto no-scrollbar">
                  <span className="text-zinc-400 whitespace-nowrap">
                    O:<span className="text-zinc-200 font-semibold ml-0.5">{latestCandle.open.toFixed(Math.min(3, activeSpec.decimals))}</span>
                  </span>
                  <span className="text-zinc-400 whitespace-nowrap">
                    H:<span className="text-emerald-400 font-semibold ml-0.5">{latestCandle.high.toFixed(Math.min(3, activeSpec.decimals))}</span>
                  </span>
                  <span className="text-zinc-400 whitespace-nowrap">
                    L:<span className="text-rose-400 font-semibold ml-0.5">{latestCandle.low.toFixed(Math.min(3, activeSpec.decimals))}</span>
                  </span>
                  <span className="text-zinc-400 whitespace-nowrap">
                    C:<span className={`font-semibold ml-0.5 ${latestCandle.close >= latestCandle.open ? 'text-emerald-400' : 'text-rose-400'}`}>{latestCandle.close.toFixed(Math.min(3, activeSpec.decimals))}</span>
                  </span>
                </div>
                <span className={`text-[9px] font-bold uppercase tracking-wider flex-shrink-0 ${isGoldMode ? 'text-amber-400/80' : 'text-violet-300/80'}`}>
                  {candleIntervalLabel} · {chartStyleMode}
                </span>
              </div>
            )}
          </div>

          {/* TradingView Active Indicators Live Legend Strip (No Native Scrollbar) */}
          {activeIndicators.length > 0 && (
            <div
              className={`px-2.5 py-1.5 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[9.5px] font-mono tabular-nums ${
                isGoldMode ? 'border-amber-500/20 bg-[#0B0910]' : 'border-white/[0.06] bg-[#09070F]'
              }`}
            >
              {TRADINGVIEW_INDICATORS.filter((ind) => activeIndicators.includes(ind.id)).map((ind) => {
                const dec = Math.min(3, activeSpec.decimals);
                const lat = tvIndicators.latest;
                let text = '';
                if (ind.id === 'ema') text = `EMA(9,21) ${lat.ema9.toFixed(dec)}/${lat.ema21.toFixed(dec)}`;
                else if (ind.id === 'bb') text = `BB(20,2) ${lat.bbUpper.toFixed(dec)}/${lat.bbLower.toFixed(dec)}`;
                else if (ind.id === 'vwap') text = `VWAP ${lat.vwap.toFixed(dec)}`;
                else if (ind.id === 'rsi') text = `RSI(14) ${lat.rsi14.toFixed(1)}`;
                else if (ind.id === 'macd') text = `MACD ${lat.macd.toFixed(activeSpec.decimals >= 4 ? 4 : 2)}`;
                return (
                  <span
                    key={ind.id}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#141020] border border-purple-500/25 text-zinc-200 flex-shrink-0 whitespace-nowrap"
                  >
                    <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: ind.primaryColor }} />
                    <span>{text}</span>
                    <button
                      type="button"
                      onClick={() => toggleIndicator(ind.id)}
                      aria-label={`Hide ${ind.shortLabel}`}
                      className="text-zinc-500 hover:text-rose-400 transition-colors"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {/* Interactive 60fps Quotex-Style Inertial Pan, Pinch-Zoom & Crosshair Canvas (Fills Full Screen) */}
          <div
            ref={chartBoxRef}
            style={{ touchAction: 'none' }}
            className="flex-1 min-h-[240px] w-full relative touch-none select-none cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              if (showIndicatorsMenu) setShowIndicatorsMenu(false);
              if (showCandleMenu) setShowCandleMenu(false);
              if (showChartStyleMenu) setShowChartStyleMenu(false);
              if (showNotifPopover) setShowNotifPopover(false);
              if (showAssetPicker) setShowAssetPicker(false);
              if (tradesPopover !== 'none') setTradesPopover('none');
              try {
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
              } catch {}
              panVelXRef.current = 0;
              panVelYRef.current = 0;
              isDraggingRef.current = true;
              lastDragTsRef.current = performance.now();
              const rect = e.currentTarget.getBoundingClientRect();
              pointerHoverRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top, active: true };

              const now = Date.now();
              if (activePointersRef.current.size === 0 && now - lastTapMsRef.current < 280) {
                resetChartView();
                lastTapMsRef.current = 0;
              } else if (activePointersRef.current.size === 0) {
                lastTapMsRef.current = now;
              }
              activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              if (activePointersRef.current.size >= 2) {
                const pts = Array.from(activePointersRef.current.values());
                pinchStateRef.current = {
                  prevDist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
                  prevMidX: (pts[0].x + pts[1].x) / 2,
                  prevMidY: (pts[0].y + pts[1].y) / 2
                };
              } else {
                pinchStateRef.current = null;
              }
            }}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              pointerHoverRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top, active: true };
              const prevPt = activePointersRef.current.get(e.pointerId);
              if (!prevPt) return;

              const plotCssW = Math.max(100, rect.width - 74) * 0.74;
              const plotCssH = Math.max(80, rect.height - 40);
              const total = assetCandles.length || 180;

              if (activePointersRef.current.size >= 2) {
                activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                const pts = Array.from(activePointersRef.current.values());
                const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
                const midX = (pts[0].x + pts[1].x) / 2;
                const midY = (pts[0].y + pts[1].y) / 2;
                const prevPinch = pinchStateRef.current;

                if (prevPinch && dist > 6 && prevPinch.prevDist > 6) {
                  const ratio = prevPinch.prevDist / dist;
                  const nextCount = Math.max(10, Math.min(115, visibleCountRef.current * ratio));
                  visibleCountRef.current = nextCount;
                  setVisibleCount(nextCount);

                  const slotCssW = plotCssW / Math.max(10, nextCount);
                  const dx = midX - prevPinch.prevMidX;
                  const dy = midY - prevPinch.prevMidY;
                  const minPan = -nextCount * 0.45;
                  const maxPan = Math.max(0, total - nextCount);
                  const nextPan = Math.max(minPan, Math.min(maxPan, panOffsetRef.current + dx / Math.max(4, slotCssW)));
                  const nextVPan = Math.max(-0.85, Math.min(0.85, pricePanRef.current + dy / plotCssH));
                  panOffsetRef.current = nextPan;
                  pricePanRef.current = nextVPan;
                  setPanOffset(nextPan);
                  setPricePanRatio(nextVPan);
                }
                pinchStateRef.current = { prevDist: dist, prevMidX: midX, prevMidY: midY };
              } else {
                const dx = e.clientX - prevPt.x;
                const dy = e.clientY - prevPt.y;
                activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

                const slotCssW = plotCssW / Math.max(10, visibleCountRef.current);
                const dCandles = dx / Math.max(4, slotCssW);
                const dVPan = dy / plotCssH;
                const minPan = -visibleCountRef.current * 0.45;
                const maxPan = Math.max(0, total - visibleCountRef.current);
                const nextPan = Math.max(minPan, Math.min(maxPan, panOffsetRef.current + dCandles));
                const nextVPan = Math.max(-0.85, Math.min(0.85, pricePanRef.current + dVPan));
                panOffsetRef.current = nextPan;
                pricePanRef.current = nextVPan;
                panVelXRef.current = dCandles * 0.85;
                panVelYRef.current = dVPan * 0.85;
                lastDragTsRef.current = performance.now();
                setPanOffset(nextPan);
                setPricePanRatio(nextVPan);
              }
            }}
            onPointerUp={(e) => {
              activePointersRef.current.delete(e.pointerId);
              try {
                (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
              } catch {}
              if (activePointersRef.current.size < 2) {
                pinchStateRef.current = null;
              }
              if (activePointersRef.current.size === 0) {
                isDraggingRef.current = false;
                if (e.pointerType !== 'mouse') {
                  pointerHoverRef.current.active = false;
                }
                if (performance.now() - lastDragTsRef.current > 80) {
                  panVelXRef.current = 0;
                  panVelYRef.current = 0;
                }
              }
            }}
            onPointerLeave={() => {
              if (activePointersRef.current.size === 0) {
                pointerHoverRef.current.active = false;
              }
            }}
            onPointerCancel={(e) => {
              activePointersRef.current.delete(e.pointerId);
              if (activePointersRef.current.size < 2) {
                pinchStateRef.current = null;
              }
              if (activePointersRef.current.size === 0) {
                isDraggingRef.current = false;
                pointerHoverRef.current.active = false;
              }
            }}
          >
            {/* Classy Transparent Floating Waterdrop Desk Watermark */}
            <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0 opacity-[0.18]">
              <div className="waterdrop-float">
                {isGoldMode ? <GoldMarketLogo size={118} /> : <BinaryWaterdropLogo size={114} />}
              </div>
            </div>
            <canvas ref={canvasRef} className="w-full h-full block relative z-[1]" />
            {/* Compact Floating Live Candle Timer + Active Orders Pill */}
            <div className="pointer-events-none absolute top-2 left-2 flex flex-wrap items-center gap-1.5 z-10">
              <div
                className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-black border shadow-2xs backdrop-blur-xs tabular-nums ${
                  isGoldMode
                    ? 'bg-[#0C0C11]/92 border-amber-500/35 text-amber-400'
                    : 'bg-[#0C0C11]/92 border-violet-500/28 text-zinc-100'
                }`}
              >
                {candleIntervalLabel} • {candleCountdownLabel}
              </div>
              {activeOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTradesPopover('open')}
                  className="pointer-events-auto px-2 py-0.5 rounded-lg bg-emerald-600/95 text-white text-[10px] font-black shadow-2xs flex items-center gap-1"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0D0D12] animate-pulse" />
                  <span>Open ({activeOrders.length})</span>
                </button>
              )}
              {pendingOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTradesPopover('pending')}
                  className="pointer-events-auto px-2 py-0.5 rounded-lg bg-amber-500/95 text-white text-[10px] font-black shadow-2xs"
                >
                  Pending ({pendingOrders.length})
                </button>
              )}
            </div>
            {(Math.abs(panOffset) > 0.25 || Math.abs(pricePanRatio) > 0.02 || Math.round(visibleCount) !== 28) && (
              <button
                type="button"
                onClick={resetChartView}
                className={`absolute bottom-7 left-3 px-2.5 py-1 rounded-lg text-[10px] font-black border shadow-xs transition-all active:scale-95 ${
                  isGoldMode
                    ? 'bg-[#0C0C11]/95 border-amber-500/35 text-amber-300 hover:bg-amber-500/20'
                    : 'bg-[#0C0C11]/95 border-violet-500/28 text-violet-400 hover:bg-violet-500/18'
                }`}
              >
                Reset View ▸
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Sticky Full-Screen Action Bar */}
      <div
        className={`shrink-0 px-3 py-2 border-t bg-[#09090E]/96 backdrop-blur-md space-y-1.5 z-20 ${
          isGoldMode ? 'border-amber-500/30' : 'border-white/[0.09]'
        }`}
      >
        {/* Quick Status Row: Expiry | Quick Amount | Payout */}
        <div className="flex items-center justify-between gap-2 text-[10.5px]">
          <button
            type="button"
            onClick={() => setTimerModalOpen((v) => !v)}
            className={`px-2.5 py-1 rounded-lg border font-black flex items-center gap-1 ${
              isGoldMode
                ? 'bg-amber-500/12 border-amber-500/30 text-amber-400'
                : 'bg-[#111117] border-white/[0.09] text-zinc-300'
            }`}
          >
            <Clock className="w-3 h-3" />
            <span>{pendingTradeMode ? `Schedule ${pendingClockStr}` : `Expiry ${tradeExpiryLabel}`}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>

          <div className="flex items-center gap-1.5 font-mono tabular-nums">
            <span className="font-bold text-zinc-400">
              Amt: <strong className="text-zinc-100">{currencySymbol}{Number(customAmountStr) || tradeAmount}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span className="font-black text-emerald-400">
              Win {currencySymbol}{((Number(customAmountStr) || tradeAmount) * (1 + activeSpec.payoutRate)).toFixed(activeCurrency === 'USD' ? 2 : 0)}
            </span>
          </div>
        </div>

        {/* Buy ↑ & Sell ↓ Buttons (Open Amount Modal & Place Trade Immediately) */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => openOrderModal('UP')}
            className="flex-1 min-h-[50px] py-2.5 rounded-2xl bg-gradient-to-r from-[#059669] via-[#10B981] to-[#34D399] hover:brightness-110 text-white font-black text-sm shadow-[0_8px_22px_rgba(16,185,129,0.38),inset_0_1px_0_rgba(255,255,255,0.28)] active:scale-[0.97] transition-all flex items-center justify-center gap-1.5"
          >
            <TrendingUp className="w-4 h-4 stroke-[3]" />
            <span>Buy ↑</span>
          </button>

          <button
            type="button"
            onClick={() => openOrderModal('DOWN')}
            className="flex-1 min-h-[50px] py-2.5 rounded-2xl bg-gradient-to-r from-[#E11D48] via-[#F43F5E] to-[#FB7185] hover:brightness-110 text-white font-black text-sm shadow-[0_8px_22px_rgba(244,63,94,0.38),inset_0_1px_0_rgba(255,255,255,0.28)] active:scale-[0.97] transition-all flex items-center justify-center gap-1.5"
          >
            <TrendingDown className="w-4 h-4 stroke-[3]" />
            <span>Sell ↓</span>
          </button>
        </div>
      </div>

      {/* Timer & Pending Scheduler Overlay Sheet */}
      {timerModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-end justify-center max-w-md mx-auto"
          onClick={() => setTimerModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full rounded-t-3xl p-4 space-y-3 shadow-2xl border-t bg-[#0D0D12] text-zinc-100 ${
              isGoldMode ? 'border-amber-500/30' : 'border-violet-500/28'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`grid grid-cols-2 gap-1 p-1 rounded-xl border flex-1 bg-[#111117] ${
                  isGoldMode ? 'border-amber-500/30' : 'border-white/[0.09]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setTimerModalTab('timer')}
                  className={`py-1.5 rounded-lg text-[11px] font-black transition-all ${
                    timerModalTab === 'timer'
                      ? isGoldMode
                        ? 'bg-amber-500 text-white'
                        : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white'
                      : 'text-zinc-400'
                  }`}
                >
                  TIMER (Expiry)
                </button>
                <button
                  type="button"
                  onClick={() => setTimerModalTab('time')}
                  className={`py-1.5 rounded-lg text-[11px] font-black transition-all ${
                    timerModalTab === 'time' ? 'bg-amber-500 text-white' : 'text-zinc-400'
                  }`}
                >
                  TIME (Schedule)
                </button>
              </div>
              <button
                type="button"
                onClick={() => setTimerModalOpen(false)}
                className="p-2 rounded-xl border bg-[#0D0D12] border-white/[0.09] text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {timerModalTab === 'timer' ? (
              <div className="space-y-3 pb-2">
                <div className="grid grid-cols-5 gap-1.5">
                  {EXPIRY_PRESETS.map((tf) => (
                    <button
                      key={tf.sec}
                      type="button"
                      onClick={() => {
                        setTradeDurationSec(tf.sec);
                        setCustomMinutesStr(tf.sec >= 60 ? String(Math.round(tf.sec / 60)) : '1');
                        setPendingTradeMode(false);
                        setTimerModalOpen(false);
                      }}
                      className={`py-2 px-1 rounded-xl text-[11px] font-black tabular-nums transition-all ${
                        tradeDurationSec === tf.sec
                          ? isGoldMode
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white shadow-xs'
                          : isGoldMode
                          ? 'bg-amber-500/12 border border-amber-500/30 text-amber-400'
                          : 'bg-[#111117] border border-white/[0.09] text-zinc-300'
                      }`}
                    >
                      {tf.label}
                    </button>
                  ))}
                </div>
                <div
                  className={`flex items-center gap-2 border rounded-xl p-1.5 bg-[#111117] ${
                    isGoldMode ? 'border-amber-500/30' : 'border-white/[0.09]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const nextMin = Math.max(1, Math.round(tradeDurationSec / 60) - 1);
                      setCustomMinutesStr(String(nextMin));
                      setTradeDurationSec(nextMin * 60);
                    }}
                    className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#0D0D12] border border-white/[0.09] text-zinc-300"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex-1 flex items-center justify-center gap-1.5">
                    <span className="text-[11px] font-bold text-zinc-400">Custom:</span>
                    <input
                      type="number"
                      min={1}
                      max={43200}
                      value={customMinutesStr}
                      onChange={(e) => {
                        setCustomMinutesStr(e.target.value);
                        const parsed = Math.floor(Number(e.target.value));
                        if (!isNaN(parsed) && parsed >= 1 && parsed <= 43200) {
                          setTradeDurationSec(parsed * 60);
                        }
                      }}
                      className="w-16 border rounded-lg py-1 text-center font-mono font-black text-xs bg-[#0D0D12] border-white/[0.09] text-zinc-100"
                    />
                    <span className="text-[11px] font-black text-zinc-400">min</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextMin = Math.min(43200, Math.round(tradeDurationSec / 60) + 1);
                      setCustomMinutesStr(String(nextMin));
                      setTradeDurationSec(nextMin * 60);
                    }}
                    className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#0D0D12] border border-white/[0.09] text-zinc-300"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 pb-2">
                <div className="text-[11px] flex items-center gap-1.5 text-zinc-400">
                  <CalendarClock className="w-3.5 h-3.5 text-amber-500" />
                  <span>Auto-execute at exact local clock time ({tradeExpiryLabel} expiry)</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold block mb-1 text-zinc-400">Execution Time</label>
                    <input
                      type="time"
                      value={pendingClockStr}
                      onChange={(e) => setPendingClockStr(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border font-mono font-black text-xs bg-[#111117] border-white/[0.09] text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold block mb-1 text-zinc-400">Direction</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPendingDirection('UP')}
                        className={`py-2 rounded-xl text-xs font-black border ${
                          pendingDirection === 'UP'
                            ? 'bg-emerald-500 text-white border-emerald-500'
                            : 'bg-[#0D0D12] text-zinc-300 border-white/[0.09]'
                        }`}
                      >
                        Buy ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDirection('DOWN')}
                        className={`py-2 rounded-xl text-xs font-black border ${
                          pendingDirection === 'DOWN'
                            ? 'bg-rose-500 text-white border-rose-500'
                            : 'bg-[#0D0D12] text-zinc-300 border-white/[0.09]'
                        }`}
                      >
                        Sell ↓
                      </button>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleConfirmPendingOrder}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-white text-xs font-black shadow-sm active:scale-98"
                >
                  Set Pending Trade ({pendingClockStr} • {currencySymbol}{customAmountStr || tradeAmount})
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Interactive Buy ↑ / Sell ↓ Amount Modal Sheet */}
      {orderModalDirection && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end justify-center max-w-md mx-auto"
          onClick={() => setOrderModalDirection(null)}
        >
          <form
            onSubmit={handleConfirmOrderFromModal}
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-[#0D0D12] rounded-t-3xl p-4 pb-5 shadow-2xl border-t border-white/[0.09] space-y-3.5"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-xs flex-shrink-0 ${
                    orderModalDirection === 'UP' ? 'bg-[#10B981]' : 'bg-[#EF4444]'
                  }`}
                >
                  {orderModalDirection === 'UP' ? (
                    <TrendingUp className="w-5 h-5 stroke-[2.6]" />
                  ) : (
                    <TrendingDown className="w-5 h-5 stroke-[2.6]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-sm text-zinc-100">
                      {orderModalDirection === 'UP' ? 'BUY ↑ HIGHER' : 'SELL ↓ LOWER'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-400 text-[10px] font-black">
                      +{payoutPct}%
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-zinc-400 truncate">
                    {selectedAsset} • Live {formatAssetPrice(assetPrice, activeSpec)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOrderModalDirection(null)}
                className="p-2 rounded-xl bg-[#16161F] text-zinc-400 hover:bg-white/[0.12]"
                aria-label="Close Order Sheet"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Amount Input & Steppers */}
            <div className="bg-[#111117] border border-white/[0.09] rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-zinc-400">
                <span>Enter Investment ({activeCurrency}, Min {currencySymbol}{minCurrStake})</span>
                <span className="font-mono text-zinc-300">
                  Bal: {formatCurrAmount(playableBalance, activeCurrency === 'USD' ? 2 : 0)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(minCurrStake, +((Number(customAmountStr) || minCurrStake) - stepCurrStake).toFixed(2));
                    setTradeAmount(next);
                    setCustomAmountStr(String(next));
                  }}
                  className="w-11 h-11 rounded-xl bg-[#0D0D12] border border-white/[0.09] flex items-center justify-center text-zinc-300 active:scale-95"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <div className="flex-1 flex items-center bg-[#0D0D12] border-2 border-purple-500/70 rounded-xl px-3 h-11 shadow-[0_0_16px_rgba(220,38,38,0.22)]">
                  <span className="font-mono font-black text-base text-violet-400 mr-1">{currencySymbol}</span>
                  <input
                    ref={amountInputRef}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    min={minCurrStake}
                    value={customAmountStr}
                    onChange={(e) => {
                      setCustomAmountStr(e.target.value);
                      setTradeAmount(Number(e.target.value) || 0);
                    }}
                    placeholder="Enter amount"
                    className="w-full bg-transparent font-mono font-black text-base text-zinc-100 focus:outline-none tabular-nums"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const maxDisp = Math.max(minCurrStake, +(toDisplayCurr(50000)).toFixed(2));
                    const next = Math.min(maxDisp, +((Number(customAmountStr) || 0) + stepCurrStake).toFixed(2));
                    setTradeAmount(next);
                    setCustomAmountStr(String(next));
                  }}
                  className="w-11 h-11 rounded-xl bg-[#0D0D12] border border-white/[0.09] flex items-center justify-center text-zinc-300 active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {currencyQuickAmounts.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setTradeAmount(amt);
                      setCustomAmountStr(String(amt));
                    }}
                    className={`py-1.5 rounded-lg text-[10.5px] font-black border tabular-nums ${
                      Number(customAmountStr) === amt
                        ? 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] border-fuchsia-300/45 text-white shadow-[0_4px_12px_rgba(220,38,38,0.4)]'
                        : 'bg-[#0D0D12] border-white/[0.09] text-zinc-300 hover:bg-white/[0.09]'
                    }`}
                  >
                    {currencySymbol}{amt}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const maxDisp = activeCurrency === 'USD'
                      ? Math.max(minCurrStake, +toDisplayCurr(playableBalance).toFixed(2))
                      : Math.max(minCurrStake, Math.floor(toDisplayCurr(playableBalance)));
                    setTradeAmount(maxDisp);
                    setCustomAmountStr(String(maxDisp));
                  }}
                  className="py-1.5 rounded-lg text-[10.5px] font-black border bg-amber-500/12 border-amber-500/35 text-amber-400"
                >
                  MAX
                </button>
              </div>
            </div>

            {/* Quick Expiry Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-zinc-400">
                <span>Trade Expiry Time</span>
                <span className="font-mono text-zinc-100">{tradeExpiryLabel}</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[30, 60, 180, 300, 900].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setTradeDurationSec(sec);
                      setCustomMinutesStr(sec >= 60 ? String(Math.round(sec / 60)) : '1');
                    }}
                    className={`py-1.5 rounded-xl text-[11px] font-black border ${
                      tradeDurationSec === sec
                        ? isGoldMode
                          ? 'bg-amber-500 border-amber-500 text-white'
                          : 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] border-fuchsia-300/45 text-white shadow-[0_4px_12px_rgba(220,38,38,0.4)]'
                        : 'bg-[#111117] border-white/[0.09] text-zinc-300'
                    }`}
                  >
                    {sec < 60 ? `${sec}s` : `${Math.round(sec / 60)}m`}
                  </button>
                ))}
              </div>
            </div>

            {/* Projected Payout + Confirm Place Trade */}
            <div className="flex items-center justify-between px-1 text-xs">
              <span className="font-bold text-zinc-400">Projected Return ({tradeExpiryLabel})</span>
              <span className="font-mono font-black text-emerald-400 text-sm tabular-nums">
                {currencySymbol}{((Number(customAmountStr) || tradeAmount) * (1 + activeSpec.payoutRate)).toFixed(2)}
              </span>
            </div>

            <button
              type="submit"
              className={`w-full min-h-[50px] py-3 rounded-2xl text-white font-black text-sm shadow-md active:scale-98 transition-all flex items-center justify-center gap-2 ${
                orderModalDirection === 'UP'
                  ? 'bg-[#10B981] hover:bg-emerald-600'
                  : 'bg-[#EF4444] hover:bg-rose-600'
              }`}
            >
              {orderModalDirection === 'UP' ? (
                <TrendingUp className="w-4 h-4 stroke-[2.8]" />
              ) : (
                <TrendingDown className="w-4 h-4 stroke-[2.8]" />
              )}
              <span>
                {pendingTradeMode
                  ? `Schedule ${orderModalDirection === 'UP' ? 'Buy' : 'Sell'} (${pendingClockStr}) • ${currencySymbol}${Number(customAmountStr) || 0}`
                  : `Place ${orderModalDirection === 'UP' ? 'Buy ↑' : 'Sell ↓'} Trade • ${currencySymbol}${Number(customAmountStr) || 0}`}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* Currency Switch Confirmation Modal (৳5 Switch Fee) */}
      {pendingCurrencySwitch && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isSwitchingCurrency && setPendingCurrencySwitch(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-[#0D0D12] rounded-3xl p-5 border border-white/[0.09] shadow-2xl space-y-4 text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-violet-500/12 border border-violet-500/28 text-violet-400 font-black text-lg flex items-center justify-center mx-auto">
              {pendingCurrencySwitch === 'USD' ? '$' : pendingCurrencySwitch === 'PKR' ? 'Rs' : '৳'}
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-zinc-100">
                Switch to {pendingCurrencySwitch} Trading?
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Changing trading currency deducts a <strong className="text-rose-400">৳5.00 fee</strong> from your wallet balance.
              </p>
              <div className="text-[11px] font-mono text-violet-400 bg-violet-500/12 border border-violet-500/20 rounded-xl py-1.5 px-2.5 mt-2">
                {pendingCurrencySwitch === 'USD'
                  ? `1 USD = ৳${usdtRateBdt}`
                  : pendingCurrencySwitch === 'PKR'
                  ? `1 PKR = ৳${pkrRateBdt}`
                  : 'Native BDT (৳)'}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isSwitchingCurrency}
                onClick={() => setPendingCurrencySwitch(null)}
                className="py-2.5 rounded-full bg-[#16161F] text-zinc-300 text-xs font-bold hover:bg-white/[0.12]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSwitchingCurrency}
                onClick={handleConfirmCurrencySwitch}
                className="py-2.5 rounded-full bg-gradient-to-r from-[#13131C] via-[#2B0F14] to-[#311016] text-white text-xs font-black shadow-md disabled:opacity-50"
              >
                {isSwitchingCurrency ? 'Switching...' : 'Switch (৳5)'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
