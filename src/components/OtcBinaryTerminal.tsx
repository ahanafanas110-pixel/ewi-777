import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Briefcase,
  ChevronDown,
  Clock,
  Minus,
  Plus,
  Search,
  Star,
  TrendingDown,
  TrendingUp,
  Volume2,
  VolumeX,
  Wallet,
  X,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Droplets
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  OTC_CATEGORIES,
  OTC_MARKET_MAP,
  OTC_MARKETS,
  OtcCategory,
  OtcMarketItem,
  formatOtcClock,
  formatOtcPrice,
  getOtcCandles,
  getOtcLivePrice
} from '../constants/otcMarkets';

interface OtcBinaryTerminalProps {
  onBack?: () => void;
}

interface UnifiedTrade {
  id: string;
  asset: string;
  direction: 'UP' | 'DOWN';
  amount: number;
  payoutRate: number;
  entryPrice: number;
  strikePrice?: number;
  startTime: number;
  endTime: number;
  durationSeconds: number;
  status: 'active' | 'won' | 'lost' | 'tie';
  winAmount: number;
}

interface ResultToast {
  id: string;
  asset: string;
  direction: 'UP' | 'DOWN';
  status: 'won' | 'lost' | 'tie';
  amount: number;
  payout: number;
  entryPrice: number;
  exitPrice: number;
  decimals: number;
}

interface OpenToast {
  id: string;
  priceText: string;
  asset: string;
  direction: 'UP' | 'DOWN';
}

const CANDLE_TIMEFRAMES = [
  { label: '5s', sec: 5 },
  { label: '10s', sec: 10 },
  { label: '15s', sec: 15 },
  { label: '30s', sec: 30 },
  { label: '1m', sec: 60 },
  { label: '2m', sec: 120 },
  { label: '3m', sec: 180 },
  { label: '5m', sec: 300 },
  { label: '10m', sec: 600 },
  { label: '15m', sec: 900 },
  { label: '30m', sec: 1800 },
  { label: '1h', sec: 3600 },
  { label: '4h', sec: 14400 },
  { label: '1d', sec: 86400 }
];

const EXPIRY_TIMERS = [
  { label: '01:00', short: '1m', sec: 60 },
  { label: '02:00', short: '2m', sec: 120 },
  { label: '03:00', short: '3m', sec: 180 },
  { label: '05:00', short: '5m', sec: 300 },
  { label: '10:00', short: '10m', sec: 600 },
  { label: '15:00', short: '15m', sec: 900 },
  { label: '30:00', short: '30m', sec: 1800 },
  { label: '45:00', short: '45m', sec: 2700 },
  { label: '01:00:00', short: '1h', sec: 3600 },
  { label: '02:00:00', short: '2h', sec: 7200 },
  { label: '04:00:00', short: '4h', sec: 14400 },
  { label: '08:00:00', short: '8h', sec: 28800 }
];

const MIN_EXPIRY_SEC = 60;
const MAX_PAN_CANDLES = 140;
const MIN_VISIBLE_CANDLES = 14;
const MAX_VISIBLE_CANDLES = 90;
const QUICK_INVESTMENTS = [20, 50, 100, 500, 1000];
const OTC_FAVS_KEY = 'dw_otc_favs_v1';

function formatShortExpiry(sec: number): string {
  if (sec >= 3600) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${Math.max(1, Math.round(sec / 60))}m`;
}

function playChime(kind: 'open' | 'win' | 'loss' | 'tie', muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const tone = (freq: number, start: number, dur: number, vol = 0.08, type: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };

    if (kind === 'open') {
      tone(520, 0, 0.09, 0.07, 'sine');
      tone(740, 0.04, 0.1, 0.05, 'triangle');
    } else if (kind === 'win') {
      tone(587.33, 0, 0.14, 0.09, 'sine');
      tone(783.99, 0.08, 0.18, 0.09, 'sine');
      tone(1046.5, 0.16, 0.28, 0.08, 'triangle');
    } else if (kind === 'loss') {
      tone(320, 0, 0.16, 0.07, 'triangle');
      tone(220, 0.1, 0.24, 0.06, 'sine');
    } else {
      tone(440, 0, 0.15, 0.06, 'sine');
    }
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {}
}

const CURRENCY_DISC_BG: Record<string, string> = {
  USD: 'linear-gradient(145deg, #1D4ED8 0%, #1E3A8A 55%, #B91C1C 100%)',
  IDR: 'linear-gradient(180deg, #DC2626 0%, #DC2626 50%, #F1F5F9 50%, #E2E8F0 100%)',
  BDT: 'linear-gradient(145deg, #047857 0%, #065F46 65%, #DC2626 100%)',
  MXN: 'linear-gradient(90deg, #059669 0%, #059669 34%, #E2E8F0 34%, #E2E8F0 66%, #DC2626 66%)',
  PKR: 'linear-gradient(145deg, #15803D 0%, #14532D 100%)',
  INR: 'linear-gradient(180deg, #F97316 0%, #F97316 33%, #F1F5F9 33%, #F1F5F9 66%, #16A34A 66%)',
  JPY: 'linear-gradient(145deg, #334155 0%, #0F172A 60%, #DC2626 100%)',
  EUR: 'linear-gradient(145deg, #1D4ED8 0%, #1E40AF 100%)',
  GBP: 'linear-gradient(145deg, #1E3A8A 0%, #1D4ED8 55%, #DC2626 100%)',
  AUD: 'linear-gradient(145deg, #1E3A8A 0%, #0369A1 100%)',
  NZD: 'linear-gradient(145deg, #1E3A8A 0%, #0F172A 100%)',
  ZAR: 'linear-gradient(145deg, #047857 0%, #D97706 55%, #1D4ED8 100%)',
  NGN: 'linear-gradient(90deg, #059669 0%, #059669 34%, #E2E8F0 34%, #E2E8F0 66%, #059669 66%)',
  CAD: 'linear-gradient(90deg, #DC2626 0%, #DC2626 30%, #F1F5F9 30%, #F1F5F9 70%, #DC2626 70%)',
  CHF: 'linear-gradient(145deg, #DC2626 0%, #991B1B 100%)',
  DZD: 'linear-gradient(90deg, #059669 0%, #059669 50%, #334155 50%)'
};

const CURRENCY_TEXT_DARK = new Set(['IDR', 'INR', 'MXN', 'NGN', 'CAD']);

function PairBadge({ item, size = 'md' }: { item: OtcMarketItem; size?: 'sm' | 'md' }) {
  if (item.flagB) {
    const parts = item.shortName.split('/');
    const codeA = (parts[0] || item.shortName.slice(0, 3)).trim().slice(0, 3).toUpperCase();
    const codeB = (parts[1] || '').trim().slice(0, 3).toUpperCase();
    const shortA = codeA.slice(0, 2);
    const shortB = codeB.slice(0, 2);
    const discSize = size === 'sm' ? 'w-[19px] h-[19px] text-[7.5px]' : 'w-[22px] h-[22px] text-[8.5px]';
    const textA = CURRENCY_TEXT_DARK.has(codeA) ? 'text-slate-950 drop-shadow-[0_0_2px_rgba(255,255,255,0.9)]' : 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.75)]';
    const textB = CURRENCY_TEXT_DARK.has(codeB) ? 'text-slate-950 drop-shadow-[0_0_2px_rgba(255,255,255,0.9)]' : 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.75)]';
    return (
      <div className="flex items-center gap-[3px] shrink-0">
        <span
          className={`${discSize} rounded-full border border-white/25 flex items-center justify-center font-black tracking-tighter leading-none shadow-sm ${textA}`}
          style={{ background: CURRENCY_DISC_BG[codeA] || `linear-gradient(145deg, ${item.accentColor}, #0F172A)` }}
        >
          {shortA}
        </span>
        <span
          className={`${discSize} rounded-full border border-white/20 flex items-center justify-center font-black tracking-tighter leading-none shadow-sm ${textB}`}
          style={{ background: CURRENCY_DISC_BG[codeB] || 'linear-gradient(145deg, #334155, #0F172A)' }}
        >
          {shortB}
        </span>
      </div>
    );
  }
  return (
    <span
      className={`${size === 'sm' ? 'w-5 h-5 text-[10px]' : 'w-6 h-6 text-[11px]'} rounded-full flex items-center justify-center font-black text-white shrink-0 border border-white/25 shadow-sm`}
      style={{
        background: `linear-gradient(145deg, ${item.accentColor}, #0F172A)`
      }}
    >
      {item.flagA}
    </span>
  );
}

// Explicit obsidian-sapphire frosted glass utilities (isolated from global crimson @theme remaps)
const WATER_DOCK =
  'bg-[#0B1322]/[0.96] backdrop-blur-2xl border border-[#7DD3FC]/[0.18] shadow-[inset_0_1px_0_rgba(224,242,254,0.18),0_-12px_36px_-10px_rgba(0,0,0,0.85)]';
const WATER_POPOVER =
  'bg-[#0A111F]/[0.99] backdrop-blur-2xl border border-[#7DD3FC]/[0.26] shadow-[inset_0_1px_0_rgba(224,242,254,0.22),0_26px_64px_-12px_rgba(0,0,0,0.96)]';
const WATER_CARD =
  'bg-[#0B1322]/[0.98] backdrop-blur-2xl border border-[#7DD3FC]/[0.2] shadow-[inset_0_1px_0_rgba(224,242,254,0.18),0_18px_42px_-12px_rgba(0,0,0,0.9)]';
const WATER_PILL =
  'bg-[#131F33] border border-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_12px_-4px_rgba(0,0,0,0.65)]';
const ACTIVE_AQUA_BTN =
  'bg-gradient-to-b from-[#38BDF8] via-[#0EA5E9] to-[#0284C7] border border-[#BAE6FD]/60 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_6px_16px_-4px_rgba(14,165,233,0.6)]';

export const OtcBinaryTerminal: React.FC<OtcBinaryTerminalProps> = ({ onBack }) => {
  const {
    user,
    binaryBets,
    placeBinaryTrade,
    setActiveTab,
    goBack,
    showToast
  } = useApp();

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(OTC_FAVS_KEY);
      if (raw) return JSON.parse(raw) as string[];
    } catch {}
    return ['USD/IDR (OTC)', 'USD/BDT (OTC)', 'AUD/JPY (OTC)', 'EUR/USD (OTC)', 'Gold (OTC)', 'BTC/USD (OTC)'];
  });

  // Market & Chart Controls
  const [selectedSymbol, setSelectedSymbol] = useState<string>('USD/IDR (OTC)');
  const [candleTfSec, setCandleTfSec] = useState<number>(60);
  const [tfMenuOpen, setTfMenuOpen] = useState(false);
  const [pairPickerOpen, setPairPickerOpen] = useState(false);
  const [pairCategory, setPairCategory] = useState<OtcCategory>('CURRENCIES');
  const [pairSearch, setPairSearch] = useState('');
  const [onlyFavs, setOnlyFavs] = useState(false);

  // Order Controls
  const [expirySec, setExpirySec] = useState<number>(60);
  const [timerMenuOpen, setTimerMenuOpen] = useState(false);
  const [timerTab, setTimerTab] = useState<'TIMER' | 'TIME'>('TIMER');
  const [investment, setInvestment] = useState<number>(100);
  const [investmentStr, setInvestmentStr] = useState<string>('100');

  // Panels & Sound
  const [tradesDrawerOpen, setTradesDrawerOpen] = useState(false);
  const [tradesTab, setTradesTab] = useState<'open' | 'closed'>('open');
  const [muted, setMuted] = useState(false);

  // Live feedback toasts
  const [openToasts, setOpenToasts] = useState<OpenToast[]>([]);
  const [resultToasts, setResultToasts] = useState<ResultToast[]>([]);
  const seenLiveSettledRef = useRef<Set<string>>(new Set());
  const initializedSeenRef = useRef(false);

  // Smooth clock (~4 updates/sec for liquid candle tick motion)
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  // Chart 2D touch pan, pinch zoom, momentum inertia & hover crosshair
  const [visibleCount, setVisibleCount] = useState<number>(36);
  const [panOffset, setPanOffset] = useState<number>(0); // fractional candles back from live edge
  const [panY, setPanY] = useState<number>(0); // vertical pixel shift
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartWrapRef = useRef<HTMLDivElement | null>(null);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    pinchStartDist: number;
    pinchStartVisible: number;
    lastX: number;
    lastTime: number;
    velX: number;
    isDragging: boolean;
  }>({
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    pinchStartDist: 0,
    pinchStartVisible: 36,
    lastX: 0,
    lastTime: 0,
    velX: 0,
    isDragging: false
  });
  const inertiaRafRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);

  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    active: boolean;
    ohlc?: { open: number; high: number; low: number; close: number; time: string };
  }>({ x: 0, y: 0, active: false });

  // Persist favorites
  useEffect(() => {
    try {
      localStorage.setItem(OTC_FAVS_KEY, JSON.stringify(favorites));
    } catch {}
  }, [favorites]);

  // Clean up inertia animation on unmount
  useEffect(() => {
    return () => {
      if (inertiaRafRef.current !== null) cancelAnimationFrame(inertiaRafRef.current);
    };
  }, []);

  const activeMarket = useMemo<OtcMarketItem>(
    () => OTC_MARKET_MAP[selectedSymbol] || OTC_MARKETS[0],
    [selectedSymbol]
  );

  const payoutPct = expirySec >= 300 ? activeMarket.payout5m : activeMarket.payout1m;
  const payoutRate = payoutPct / 100;
  const potentialPayout = +(investment * (1 + payoutRate)).toFixed(2);
  const currentBalance = Number(user.balance || 0);

  const nowSec = nowMs / 1000;
  const livePrice = useMemo(
    () => getOtcLivePrice(activeMarket, nowSec),
    [activeMarket, nowSec]
  );

  // Generous candle buffer so users can pan way back through market history smoothly
  const candles = useMemo(
    () => getOtcCandles(activeMarket, candleTfSec, nowSec, Math.max(Math.ceil(visibleCount + panOffset) + 18, 220)),
    [activeMarket, candleTfSec, nowSec, visibleCount, panOffset]
  );

  // Watch LIVE binaryBets from AppContext to pop crisp Win/Loss result cards
  useEffect(() => {
    if (!initializedSeenRef.current) {
      binaryBets.forEach((b) => {
        if (b.status !== 'active') seenLiveSettledRef.current.add(b.id);
      });
      initializedSeenRef.current = true;
      return;
    }

    const freshResults: ResultToast[] = [];
    for (const b of binaryBets) {
      if (b.status === 'active') continue;
      if (seenLiveSettledRef.current.has(b.id)) continue;
      if (!OTC_MARKET_MAP[b.asset]) continue;
      seenLiveSettledRef.current.add(b.id);

      const item = OTC_MARKET_MAP[b.asset];
      const status = b.status === 'won' ? 'won' : 'lost';
      freshResults.push({
        id: `live_res_${b.id}`,
        asset: b.asset,
        direction: b.direction,
        status,
        amount: b.amount,
        payout: status === 'won' ? Number(b.winAmount || +(b.amount * (1 + b.payoutRate)).toFixed(2)) : 0,
        entryPrice: b.entryPrice,
        exitPrice: Number(b.strikePrice ?? b.entryPrice),
        decimals: item.decimals
      });
    }

    if (freshResults.length > 0) {
      const top = freshResults[0];
      playChime(top.status === 'won' ? 'win' : 'loss', muted);
      setResultToasts((prev) => [...freshResults, ...prev].slice(0, 4));
      freshResults.forEach((rt) => {
        window.setTimeout(() => {
          setResultToasts((prev) => prev.filter((x) => x.id !== rt.id));
        }, 5500);
      });
    }
  }, [binaryBets, muted]);

  // Live OTC trade list from AppContext
  const activeModeTrades = useMemo<UnifiedTrade[]>(() => {
    return binaryBets
      .filter((b) => Boolean(OTC_MARKET_MAP[b.asset]))
      .map((b) => ({
        id: b.id,
        asset: b.asset,
        direction: b.direction,
        amount: b.amount,
        payoutRate: b.payoutRate,
        entryPrice: b.entryPrice,
        strikePrice: b.strikePrice,
        startTime: b.startTime,
        endTime: b.endTime,
        durationSeconds: b.durationSeconds,
        status: b.status === 'won' ? 'won' : b.status === 'lost' ? 'lost' : 'active',
        winAmount: Number(b.winAmount || 0)
      }));
  }, [binaryBets]);

  const openTrades = useMemo(
    () => activeModeTrades.filter((t) => t.status === 'active'),
    [activeModeTrades]
  );
  const closedTrades = useMemo(
    () => activeModeTrades.filter((t) => t.status !== 'active'),
    [activeModeTrades]
  );
  const activeAssetTrades = useMemo(
    () => openTrades.filter((t) => t.asset === activeMarket.symbol),
    [openTrades, activeMarket.symbol]
  );

  // Trade Stats for Trades Drawer
  const stats = useMemo(() => {
    const wins = closedTrades.filter((t) => t.status === 'won').length;
    const losses = closedTrades.filter((t) => t.status === 'lost').length;
    const total = wins + losses;
    const netPl = closedTrades.reduce((acc, t) => {
      if (t.status === 'won') return acc + (t.winAmount - t.amount);
      if (t.status === 'lost') return acc - t.amount;
      return acc;
    }, 0);
    return {
      wins,
      losses,
      winRate: total > 0 ? Math.round((wins / total) * 100) : 0,
      netPl: +netPl.toFixed(2)
    };
  }, [closedTrades]);

  // Execute Trade (Buy / Sell)
  const handlePlaceTrade = useCallback(
    (direction: 'UP' | 'DOWN') => {
      const amt = Math.max(0, Number(investment) || 0);
      if (amt < 10) {
        showToast('Minimum trade investment is ৳10');
        return;
      }

      const safeExpirySec = Math.max(MIN_EXPIRY_SEC, Math.round(expirySec));
      const entryPrice = getOtcLivePrice(activeMarket, Date.now() / 1000);
      const priceText = formatOtcPrice(entryPrice, activeMarket.decimals);

      const res = placeBinaryTrade(activeMarket.symbol, direction, amt, safeExpirySec, entryPrice);
      if (!res.success) return;

      playChime('open', muted);
      const tid = `open_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      setOpenToasts((prev) =>
        [{ id: tid, priceText, asset: activeMarket.symbol, direction }, ...prev].slice(0, 2)
      );
      window.setTimeout(() => {
        setOpenToasts((prev) => prev.filter((x) => x.id !== tid));
      }, 2600);
    },
    [investment, activeMarket, expirySec, placeBinaryTrade, muted, showToast]
  );

  // Filtered OTC pairs for picker modal
  const filteredPairs = useMemo(() => {
    const q = pairSearch.trim().toLowerCase();
    return OTC_MARKETS.filter((m) => {
      if (onlyFavs && !favorites.includes(m.symbol)) return false;
      if (!onlyFavs && m.category !== pairCategory) return false;
      if (!q) return true;
      return (
        m.symbol.toLowerCase().includes(q) ||
        m.displayName.toLowerCase().includes(q) ||
        m.shortName.toLowerCase().includes(q)
      );
    });
  }, [pairCategory, pairSearch, onlyFavs, favorites]);

  const toggleFav = (symbol: string) => {
    setFavorites((prev) =>
      prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol]
    );
  };

  // Upcoming clock time slots for TIME tab (strictly >= 1 minute ahead)
  const clockSlots = useMemo(() => {
    const firstValidMin = Math.ceil((nowMs + MIN_EXPIRY_SEC * 1000) / 60000);
    return [0, 1, 2, 4, 9, 14, 29, 44, 59].map((offsetMin) => {
      const target = new Date((firstValidMin + offsetMin) * 60000);
      const hh = String(target.getHours()).padStart(2, '0');
      const mm = String(target.getMinutes()).padStart(2, '0');
      const sec = Math.max(MIN_EXPIRY_SEC, Math.round((target.getTime() - nowMs) / 1000));
      return { label: `${hh}:${mm}`, sec, tag: formatShortExpiry(sec) };
    });
  }, [nowMs]);

  // Draw crisp Quotex-style Candlestick Chart with Water-Drop accents on Retina Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = chartWrapRef.current;
    if (!canvas || !wrap) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const rect = wrap.getBoundingClientRect();
    const w = Math.max(240, rect.width);
    const h = Math.max(200, rect.height);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Chart padding (topPad leaves a clean strip for Beginning / End above plot lines)
    const rightAxisW = 68;
    const bottomAxisH = 22;
    const topPad = 22;
    const plotW = w - rightAxisW;
    const plotH = h - bottomAxisH - topPad;

    // Slice visible candles with fractional sub-candle horizontal pan
    const wholeShift = Math.floor(panOffset);
    const fracShift = panOffset - wholeShift;
    const endIdx = Math.max(visibleCount, candles.length - wholeShift);
    const startIdx = Math.max(0, endIdx - visibleCount - 1);
    const viewCandles = candles.slice(startIdx, endIdx);
    if (viewCandles.length === 0) return;

    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of viewCandles) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    // Keep active entries and live price visible while near live edge
    if (panOffset < 2) {
      for (const t of activeAssetTrades) {
        if (t.entryPrice < minP) minP = t.entryPrice;
        if (t.entryPrice > maxP) maxP = t.entryPrice;
      }
      if (livePrice < minP) minP = livePrice;
      if (livePrice > maxP) maxP = livePrice;
    }

    const span = Math.max(maxP - minP, activeMarket.volatility * 2);
    const padP = span * 0.16;
    minP -= padP;
    maxP += padP;
    const pRange = maxP - minP;

    // Apply smooth 2D vertical drag shift in price space (natural finger tracking)
    const priceShift = (panY / Math.max(1, plotH)) * pRange;
    minP += priceShift;
    maxP += priceShift;

    const priceToY = (p: number) => topPad + ((maxP - p) / pRange) * plotH;

    // Reserve expiry area smoothly near live edge
    const liveFractionX = panOffset < 0.5 ? 0.72 : panOffset < 6 ? 0.72 + (panOffset / 6) * 0.22 : 0.94;
    const candleAreaW = plotW * liveFractionX;
    const stepX = candleAreaW / Math.max(1, visibleCount);
    const bodyW = Math.max(2.5, Math.min(16, stepX * 0.68));
    const idxOffset = viewCandles.length - visibleCount;
    const xForIndex = (i: number) => (i - idxOffset + fracShift) * stepX + stepX * 0.5;

    // Pre-compute live price Y so right-axis grid labels never collide with the live price pill
    const rawLiveY = priceToY(livePrice);
    const liveY = Math.max(topPad, Math.min(topPad + plotH, rawLiveY));

    // Subtle oceanic grid lines & right price axis
    ctx.strokeStyle = 'rgba(148, 197, 255, 0.065)';
    ctx.lineWidth = 1;
    const hSteps = 5;
    for (let i = 0; i <= hSteps; i++) {
      const y = topPad + (plotH / hSteps) * i;
      ctx.beginPath();
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(plotW, Math.round(y) + 0.5);
      ctx.stroke();

      // Skip axis label if it would sit behind the live price droplet pill
      if (Math.abs(y - liveY) < 15) continue;

      const priceVal = maxP - (pRange / hSteps) * i;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatOtcPrice(priceVal, activeMarket.decimals), plotW + 6, y);
    }

    // Clip main plot region so smoothly panned candles never overlap axes
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, topPad, plotW, plotH);
    ctx.clip();

    // Vertical grid lines (aligned to real candle buckets so they scroll with the market!)
    const labelEvery = Math.max(4, Math.round(visibleCount / 5));
    const timeLabels: { x: number; label: string }[] = [];
    for (let i = 0; i < viewCandles.length; i++) {
      if (viewCandles[i].bucket % labelEvery !== 0) continue;
      const x = xForIndex(i);
      if (x < -10 || x > plotW + 10) continue;
      ctx.strokeStyle = 'rgba(148, 197, 255, 0.05)';
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, topPad);
      ctx.lineTo(Math.round(x) + 0.5, topPad + plotH);
      ctx.stroke();

      const dt = new Date(viewCandles[i].timeSec * 1000);
      const tLabel =
        candleTfSec < 60
          ? `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}:${String(dt.getSeconds()).padStart(2, '0')}`
          : `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      timeLabels.push({ x, label: tLabel });
    }

    // Draw "Beginning" & "End" expiry zone dotted lines when near live edge
    const liveCandleX = xForIndex(viewCandles.length - 1);
    let expiryMarkers: { beginX: number; endX: number } | null = null;
    if (panOffset < 6) {
      const beginX = liveCandleX + stepX * 0.9;
      const endX = beginX + Math.max(46, plotW * 0.14);
      expiryMarkers = { beginX, endX };

      const zoneGrad = ctx.createLinearGradient(beginX, 0, endX, 0);
      zoneGrad.addColorStop(0, 'rgba(56, 189, 248, 0.045)');
      zoneGrad.addColorStop(1, 'rgba(14, 165, 233, 0.015)');
      ctx.fillStyle = zoneGrad;
      ctx.fillRect(beginX, topPad, Math.max(0, endX - beginX), plotH);

      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(beginX, topPad);
      ctx.lineTo(beginX, topPad + plotH);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.beginPath();
      ctx.moveTo(endX, topPad);
      ctx.lineTo(endX, topPad + plotH);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Candlesticks (crisp emerald green & coral red)
    let highestCandle = viewCandles[0];
    let highestIdx = 0;
    let lowestCandle = viewCandles[0];
    let lowestIdx = 0;

    viewCandles.forEach((c, i) => {
      if (c.high > highestCandle.high) {
        highestCandle = c;
        highestIdx = i;
      }
      if (c.low < lowestCandle.low) {
        lowestCandle = c;
        lowestIdx = i;
      }

      const cx = xForIndex(i);
      const yO = priceToY(c.open);
      const yC = priceToY(c.close);
      const yH = priceToY(c.high);
      const yL = priceToY(c.low);
      const isBull = c.close >= c.open;
      const color = isBull ? '#10B981' : '#F43F5E';

      // Wick
      ctx.strokeStyle = isBull ? 'rgba(16, 185, 129, 0.85)' : 'rgba(244, 63, 94, 0.85)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(cx, yH);
      ctx.lineTo(cx, yL);
      ctx.stroke();

      // Body with crisp subtle rounding
      const bodyTop = Math.min(yO, yC);
      const bodyH = Math.max(2, Math.abs(yC - yO));
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(cx - bodyW / 2, bodyTop, bodyW, bodyH, Math.min(2, bodyW * 0.25));
      ctx.fill();
    });

    // Subtle High / Low price markers inside chart
    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.6)';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      formatOtcPrice(highestCandle.high, activeMarket.decimals),
      Math.max(28, Math.min(plotW - 28, xForIndex(highestIdx))),
      Math.max(topPad + 12, priceToY(highestCandle.high) - 4)
    );
    ctx.textBaseline = 'top';
    ctx.fillText(
      formatOtcPrice(lowestCandle.low, activeMarket.decimals),
      Math.max(28, Math.min(plotW - 28, xForIndex(lowestIdx))),
      Math.min(topPad + plotH - 12, priceToY(lowestCandle.low) + 4)
    );

    // Draw Active Trade Entry Lines & Water-Drop Markers right on the chart!
    activeAssetTrades.forEach((t) => {
      const yEntry = priceToY(t.entryPrice);
      const isUp = t.direction === 'UP';
      const strokeCol = isUp ? '#10B981' : '#F43F5E';
      const remSec = Math.max(0, Math.ceil((t.endTime - nowMs) / 1000));
      const remLabel = remSec >= 60 ? `${String(Math.floor(remSec / 60)).padStart(2, '0')}:${String(remSec % 60).padStart(2, '0')}` : `00:${String(remSec).padStart(2, '0')}`;

      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, yEntry);
      ctx.lineTo(plotW, yEntry);
      ctx.stroke();
      ctx.restore();

      // Glowing entry marker pill
      const pillText = `৳${t.amount} · ${remLabel}`;
      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      const tw = ctx.measureText(pillText).width + 18;
      const ph = 20;
      const px = Math.max(8, Math.min(plotW - tw - 6, plotW * 0.52 - tw * 0.5));
      const py = Math.max(topPad + 2, Math.min(topPad + plotH - ph - 2, yEntry - ph / 2));

      ctx.save();
      ctx.fillStyle = strokeCol;
      ctx.shadowColor = isUp ? 'rgba(16,185,129,0.55)' : 'rgba(244,63,94,0.55)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(px, py, tw, ph, 10);
      ctx.fill();
      ctx.restore();

      // Specular droplet sheen
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.roundRect(px + 3, py + 2, tw - 6, 4.5, 3);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillText, px + tw / 2, py + ph / 2 + 0.5);

      // Entry dot on live line
      const dotX = liveCandleX;
      ctx.fillStyle = strokeCol;
      ctx.beginPath();
      ctx.arc(dotX, yEntry, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Current Live Price Dashed Line
    if (rawLiveY >= topPad && rawLiveY <= topPad + plotH) {
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, rawLiveY);
      ctx.lineTo(plotW, rawLiveY);
      ctx.stroke();
      ctx.restore();
    }

    // Candle remaining seconds pill on current price line
    if (panOffset < 3 && rawLiveY >= topPad + 8 && rawLiveY <= topPad + plotH - 8) {
      const candleRem = Math.max(0, candleTfSec - (Math.floor(nowSec) % candleTfSec));
      const remTxt =
        candleRem >= 60
          ? `${String(Math.floor(candleRem / 60)).padStart(2, '0')}:${String(candleRem % 60).padStart(2, '0')}`
          : `00:${String(candleRem).padStart(2, '0')}`;
      const bx = Math.min(plotW - 44, liveCandleX + 14);
      ctx.fillStyle = 'rgba(11, 19, 34, 0.94)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, rawLiveY - 8, 38, 16, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(remTxt, bx + 19, rawLiveY + 0.5);
    }

    // Glowing aqua droplet at tip of latest candle
    if (rawLiveY >= topPad - 8 && rawLiveY <= topPad + plotH + 8) {
      const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.008);
      ctx.fillStyle = `rgba(56, 189, 248, ${0.18 + pulse * 0.25})`;
      ctx.beginPath();
      ctx.arc(liveCandleX, rawLiveY, 6 + pulse * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(liveCandleX, rawLiveY, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // End clip region before drawing axes labels & right price tag
    ctx.restore();

    // Place Beginning / End labels cleanly in the top header strip above the plot (never overlaps high candle!)
    if (expiryMarkers) {
      const { beginX, endX } = expiryMarkers;
      ctx.font = '600 9px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      if (beginX > 92 && beginX < plotW - 10) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.62)';
        ctx.textAlign = 'right';
        ctx.fillText('Beginning', beginX - 4, topPad - 9);
      }
      if (endX < plotW - 18) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.textAlign = 'left';
        ctx.fillText('End', endX + 4, topPad - 9);
      }
    }

    // Bottom time axis labels
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.font = '500 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const item of timeLabels) {
      if (item.x < 18 || item.x > plotW - 18) continue;
      ctx.fillText(item.label, item.x, topPad + plotH + 6);
    }

    // Glowing Aqua Droplet Price Tag on Right Axis
    const tagGrad = ctx.createLinearGradient(plotW, liveY - 10, plotW + rightAxisW, liveY + 10);
    tagGrad.addColorStop(0, '#0284C7');
    tagGrad.addColorStop(1, '#2563EB');
    ctx.save();
    ctx.fillStyle = tagGrad;
    ctx.shadowColor = 'rgba(14,165,233,0.45)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(plotW + 2, liveY - 10.5, rightAxisW - 4, 21, 7);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.roundRect(plotW + 5, liveY - 8.5, rightAxisW - 10, 4.5, 2.5);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatOtcPrice(livePrice, activeMarket.decimals), plotW + rightAxisW / 2, liveY + 0.5);

    // Hover Crosshair
    if (hoverInfo.active && hoverInfo.x > 0 && hoverInfo.x < plotW && hoverInfo.y > topPad && hoverInfo.y < topPad + plotH) {
      ctx.save();
      ctx.setLineDash([2, 3]);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hoverInfo.x, topPad);
      ctx.lineTo(hoverInfo.x, topPad + plotH);
      ctx.moveTo(0, hoverInfo.y);
      ctx.lineTo(plotW, hoverInfo.y);
      ctx.stroke();
      ctx.restore();
    }
  }, [candles, livePrice, activeMarket, activeAssetTrades, candleTfSec, visibleCount, panOffset, panY, nowMs, nowSec, hoverInfo]);

  // Smoothly stop running horizontal inertia animation
  const stopInertia = () => {
    if (inertiaRafRef.current !== null) {
      cancelAnimationFrame(inertiaRafRef.current);
      inertiaRafRef.current = null;
    }
  };

  // Multi-touch 2D pan + pinch-to-zoom + momentum + double-tap reset
  const handleChartPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tfMenuOpen || timerMenuOpen) {
      setTfMenuOpen(false);
      setTimerMenuOpen(false);
      return;
    }
    stopInertia();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      const now = performance.now();
      if (e.pointerType === 'touch' && now - lastTapRef.current < 280) {
        setPanOffset(0);
        setPanY(0);
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;
      gestureRef.current = {
        ...gestureRef.current,
        startX: e.clientX,
        startY: e.clientY,
        startPanX: panOffset,
        startPanY: panY,
        lastX: e.clientX,
        lastTime: now,
        velX: 0,
        isDragging: true
      };
    } else if (pts.length === 2) {
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      gestureRef.current.pinchStartDist = Math.max(12, dist);
      gestureRef.current.pinchStartVisible = visibleCount;
      gestureRef.current.isDragging = false;
    }
  };

  const handleChartPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const wrap = chartWrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const plotW = Math.max(100, rect.width - 68);
    const liveFrac = panOffset < 0.5 ? 0.72 : panOffset < 6 ? 0.72 + (panOffset / 6) * 0.22 : 0.94;
    const stepX = (plotW * liveFrac) / Math.max(1, visibleCount);

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 2 && gestureRef.current.pinchStartDist > 0) {
      // Smooth 2-finger pinch zoom
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scale = gestureRef.current.pinchStartDist / Math.max(12, dist);
      const nextVisible = Math.max(
        MIN_VISIBLE_CANDLES,
        Math.min(MAX_VISIBLE_CANDLES, Math.round(gestureRef.current.pinchStartVisible * scale))
      );
      setVisibleCount(nextVisible);
      return;
    }

    if (gestureRef.current.isDragging && pts.length === 1) {
      const dx = e.clientX - gestureRef.current.startX;
      const dy = e.clientY - gestureRef.current.startY;
      const plotH = Math.max(160, rect.height - 42);

      // Drag right => look back into history; drag left => move toward live
      const nextPanX = Math.max(0, Math.min(MAX_PAN_CANDLES, gestureRef.current.startPanX + dx / Math.max(4, stepX)));
      const maxVertPx = plotH * 0.45;
      const nextPanY = Math.max(-maxVertPx, Math.min(maxVertPx, gestureRef.current.startPanY + dy));

      const now = performance.now();
      const dt = Math.max(8, now - gestureRef.current.lastTime);
      gestureRef.current.velX = (e.clientX - gestureRef.current.lastX) / dt;
      gestureRef.current.lastX = e.clientX;
      gestureRef.current.lastTime = now;

      setPanOffset(nextPanX);
      setPanY(nextPanY);
    }

    // Update OHLC crosshair readout
    const wholeShift = Math.floor(panOffset);
    const fracShift = panOffset - wholeShift;
    const endIdx = Math.max(visibleCount, candles.length - wholeShift);
    const startIdx = Math.max(0, endIdx - visibleCount - 1);
    const view = candles.slice(startIdx, endIdx);
    const idxOffset = view.length - visibleCount;
    const idx = Math.max(0, Math.min(view.length - 1, Math.floor(x / Math.max(1, stepX) + idxOffset - fracShift)));
    const c = view[idx];
    if (c) {
      const dt = new Date(c.timeSec * 1000);
      setHoverInfo({
        x,
        y,
        active: true,
        ohlc: {
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          time: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
        }
      });
    }
  };

  const handleChartPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    pointersRef.current.delete(e.pointerId);

    if (pointersRef.current.size === 0) {
      const wasDragging = gestureRef.current.isDragging;
      const vx = gestureRef.current.velX;
      gestureRef.current.isDragging = false;
      gestureRef.current.pinchStartDist = 0;

      // Apply smooth flick inertia horizontally when lifting finger quickly
      if (wasDragging && Math.abs(vx) > 0.25 && chartWrapRef.current) {
        const rect = chartWrapRef.current.getBoundingClientRect();
        const plotW = Math.max(100, rect.width - 68);
        const stepX = (plotW * 0.85) / Math.max(1, visibleCount);
        let velCandles = (vx * 16) / Math.max(4, stepX);

        const step = () => {
          velCandles *= 0.9;
          if (Math.abs(velCandles) < 0.04) {
            inertiaRafRef.current = null;
            return;
          }
          setPanOffset((cur) => Math.max(0, Math.min(MAX_PAN_CANDLES, cur + velCandles)));
          inertiaRafRef.current = requestAnimationFrame(step);
        };
        inertiaRafRef.current = requestAnimationFrame(step);
      }
    }
  };

  const handleChartWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
      const delta = e.deltaY > 0 ? 3 : -3;
      setVisibleCount((v) => Math.max(MIN_VISIBLE_CANDLES, Math.min(MAX_VISIBLE_CANDLES, v + delta)));
    } else {
      setPanOffset((cur) => Math.max(0, Math.min(MAX_PAN_CANDLES, cur - e.deltaX / 14)));
    }
  };

  const adjustInvestment = (delta: number) => {
    setInvestment((prev) => {
      const next = Math.max(10, Math.min(50000, prev + delta));
      setInvestmentStr(String(next));
      return next;
    });
  };

  const tfLabel = CANDLE_TIMEFRAMES.find((t) => t.sec === candleTfSec)?.label || '1m';

  return (
    <div className="relative h-[100dvh] w-full max-w-md mx-auto bg-[#060B14] text-slate-100 flex flex-col overflow-hidden select-none">
      {/* Subtle Liquid Sapphire Ambient Caustics */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 max-w-md mx-auto overflow-hidden z-0">
        <div
          className="absolute -top-24 -left-16 w-72 h-72 rounded-full blur-3xl opacity-[0.14]"
          style={{ background: 'radial-gradient(circle, #0EA5E9 0%, transparent 70%)' }}
        />
        <div
          className="absolute top-[36%] -right-24 w-64 h-64 rounded-full blur-3xl opacity-[0.1]"
          style={{ background: 'radial-gradient(circle, #22D3EE 0%, transparent 70%)' }}
        />
        <div
          className="absolute -bottom-20 left-1/3 w-64 h-64 rounded-full blur-3xl opacity-[0.11]"
          style={{ background: 'radial-gradient(circle, #10B981 0%, transparent 70%)' }}
        />
      </div>

      {/* Dismiss overlay for floating popovers */}
      {(tfMenuOpen || timerMenuOpen) && (
        <div
          onClick={() => {
            setTfMenuOpen(false);
            setTimerMenuOpen(false);
          }}
          className="fixed inset-0 z-30 bg-black/30"
        />
      )}

      {/* Top Obsidian-Glass Trading Header (Live Account Only) */}
      <header className="relative z-40 px-2.5 py-2 flex items-center justify-between gap-2 bg-[#0B1322]/[0.96] backdrop-blur-2xl border-b border-white/[0.08]">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => (onBack ? onBack() : goBack())}
            aria-label="Back"
            className={`w-9 h-9 rounded-full flex items-center justify-center text-slate-200 hover:text-white active:scale-90 transition-transform ${WATER_PILL}`}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {/* Clean Live Wallet Balance Display */}
          <div className={`h-9 px-3 rounded-full flex items-center gap-2 min-w-0 ${WATER_PILL}`}>
            <Wallet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-[13.5px] font-extrabold font-mono text-white tabular-nums truncate">
              ৳{currentBalance.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label="Toggle Sound"
            className={`w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-transform ${WATER_PILL}`}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-[#7DD3FC]" />}
          </button>

          <button
            type="button"
            onClick={() => setTradesDrawerOpen(true)}
            aria-label="Trades History"
            className={`relative w-9 h-9 rounded-full flex items-center justify-center text-slate-200 hover:text-white active:scale-90 transition-transform ${WATER_PILL}`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            {openTrades.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0EA5E9] border border-[#060B14] text-white text-[9px] font-black flex items-center justify-center shadow">
                {openTrades.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('deposit');
              window.location.hash = '#/deposit';
            }}
            className="h-9 px-3.5 rounded-full text-[11.5px] font-black text-white active:scale-95 transition-transform border border-emerald-300/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_16px_-4px_rgba(16,185,129,0.5)]"
            style={{
              background: 'linear-gradient(180deg, #10B981 0%, #059669 65%, #047857 100%)'
            }}
          >
            Deposit
          </button>
        </div>

      </header>

      {/* Live Candlestick Chart Area (Full 2D Touch Pan + Pinch Zoom) */}
      <div
        ref={chartWrapRef}
        onPointerDown={handleChartPointerDown}
        onPointerMove={handleChartPointerMove}
        onPointerUp={handleChartPointerUp}
        onPointerCancel={handleChartPointerUp}
        onWheel={handleChartWheel}
        onDoubleClick={() => {
          setPanOffset(0);
          setPanY(0);
        }}
        onPointerLeave={(e) => {
          if (!pointersRef.current.has(e.pointerId)) {
            setHoverInfo((h) => ({ ...h, active: false }));
          }
        }}
        className={`relative flex-1 min-h-[250px] cursor-grab active:cursor-grabbing touch-none ${tfMenuOpen ? 'z-40' : 'z-10'}`}
      >
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Top-left clean floating Timeframe selector */}
        <div className={`absolute top-2.5 left-2.5 flex flex-col gap-1.5 ${tfMenuOpen ? 'z-50' : 'z-20'}`}>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              setTimerMenuOpen(false);
              setTfMenuOpen((v) => !v);
            }}
            className={`px-3 py-1.5 rounded-xl text-[11.5px] font-extrabold text-white flex items-center gap-1.5 active:scale-95 transition-transform ${
              tfMenuOpen
                ? 'bg-[#15253E] border border-[#38BDF8]/75 shadow-[0_0_0_1px_rgba(56,189,248,0.28)]'
                : WATER_PILL
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>{tfLabel}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-300 transition-transform ${tfMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {tfMenuOpen && (
            <div onPointerDown={(e) => e.stopPropagation()} className={`mt-1 w-[256px] rounded-2xl p-3 ${WATER_POPOVER}`}>
              <div className="flex items-center justify-between px-0.5 pb-2.5">
                <span className="text-[11px] font-bold text-white">Candle Interval</span>
                <span className="text-[10px] font-mono font-semibold text-[#7DD3FC]">{tfLabel}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {CANDLE_TIMEFRAMES.map((tf) => {
                  const active = candleTfSec === tf.sec;
                  return (
                    <button
                      key={tf.sec}
                      type="button"
                      onClick={() => {
                        setCandleTfSec(tf.sec);
                        setPanOffset(0);
                        setPanY(0);
                        setTfMenuOpen(false);
                      }}
                      className={`h-[36px] rounded-xl text-[11.5px] font-mono font-extrabold transition-all border active:scale-95 ${
                        active
                          ? ACTIVE_AQUA_BTN
                          : 'bg-[#142238] border-white/[0.12] text-[#F1F5F9] hover:text-white hover:border-[#38BDF8]/55'
                      }`}
                    >
                      {tf.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Snap-back to live pill (shown only when user pans away from live edge) */}
        {(panOffset > 0.35 || Math.abs(panY) > 6) && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              stopInertia();
              setPanOffset(0);
              setPanY(0);
            }}
            className={`absolute bottom-8 right-[74px] z-20 px-2.5 py-1.5 rounded-full flex items-center gap-1 text-[10.5px] font-bold text-[#E0F2FE] active:scale-95 transition-transform ${WATER_PILL}`}
          >
            <RotateCcw className="w-3 h-3 text-[#38BDF8]" />
            <span>Live</span>
          </button>
        )}

        {/* Trade Opened Toasts */}
        <div className="pointer-events-none absolute top-2.5 inset-x-12 z-20 flex flex-col items-center gap-1.5">
          {openToasts.map((t) => (
            <div
              key={t.id}
              className="px-3 py-1.5 rounded-xl bg-emerald-600/92 backdrop-blur-md border border-emerald-300/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_20px_rgba(16,185,129,0.4)] text-[10.5px] font-bold text-white flex items-center gap-1.5"
            >
              {t.direction === 'UP' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
              <span className="truncate">
                Trade opened: <span className="font-mono">{t.priceText}</span> {t.asset}
              </span>
            </div>
          ))}
        </div>

        {/* RESULT (P/L) Win/Loss Floating Result Cards */}
        {resultToasts.length > 0 && (
          <div className="absolute bottom-8 left-2.5 right-[76px] z-20 flex flex-col gap-1.5 pointer-events-none">
            {resultToasts.slice(0, 2).map((r) => {
              const isWin = r.status === 'won';
              const isTie = r.status === 'tie';
              return (
                <div
                  key={r.id}
                  className={`pointer-events-auto rounded-2xl p-2.5 backdrop-blur-xl border flex items-center justify-between gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_12px_28px_rgba(0,0,0,0.65)] ${
                    isWin
                      ? 'bg-[#059669]/95 border-emerald-300/50'
                      : isTie
                      ? 'bg-[#0369A1]/95 border-[#7DD3FC]/50'
                      : 'bg-[#BE123C]/95 border-rose-300/50'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isWin ? (
                      <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
                    ) : isTie ? (
                      <Droplets className="w-5 h-5 text-[#E0F2FE] shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-white shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-wider text-white/90 truncate">
                        {isWin ? 'WIN RESULT (P/L)' : isTie ? 'REFUND (TIE)' : 'LOSS RESULT (P/L)'}
                      </div>
                      <div className="text-[10px] font-mono text-white/85 truncate">
                        {r.asset} · {formatOtcPrice(r.entryPrice, r.decimals)} → {formatOtcPrice(r.exitPrice, r.decimals)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[13px] font-black font-mono text-white tabular-nums">
                      {isWin ? `+৳${r.payout.toFixed(2)}` : isTie ? `৳${r.amount.toFixed(2)}` : `-৳${r.amount.toFixed(2)}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setResultToasts((prev) => prev.filter((x) => x.id !== r.id))}
                      className="text-white/75 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* OHLC Readout on Hover (bottom-left of chart) */}
        {hoverInfo.active && hoverInfo.ohlc && (
          <div className="pointer-events-none absolute bottom-7 left-2.5 z-10 px-2.5 py-1 rounded-lg bg-[#0A111F]/92 border border-white/[0.12] text-[9.5px] font-mono text-slate-200 flex items-center gap-2 tabular-nums">
            <span>O:{formatOtcPrice(hoverInfo.ohlc.open, activeMarket.decimals)}</span>
            <span>H:{formatOtcPrice(hoverInfo.ohlc.high, activeMarket.decimals)}</span>
            <span>L:{formatOtcPrice(hoverInfo.ohlc.low, activeMarket.decimals)}</span>
            <span>C:{formatOtcPrice(hoverInfo.ohlc.close, activeMarket.decimals)}</span>
          </div>
        )}
      </div>

      {/* Compact Bottom Obsidian-Sapphire Order Control Console (maximizes chart height) */}
      <section className={`relative z-40 rounded-t-[20px] px-3 pt-2 pb-[max(4.6rem,calc(env(safe-area-inset-bottom)+4.25rem))] space-y-1.5 ${WATER_DOCK}`}>
        {/* Subtle aqua-silver top crest */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-14 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#7DD3FC]/65 to-transparent"
        />

        {/* Row 1: OTC Pair Selector + Open Trades Action */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setTimerMenuOpen(false);
              setTfMenuOpen(false);
              setPairPickerOpen(true);
            }}
            className={`h-[36px] px-2.5 rounded-xl flex items-center gap-2 active:scale-[0.98] transition-transform min-w-0 flex-1 ${WATER_PILL}`}
          >
            <PairBadge item={activeMarket} size="sm" />
            <div className="flex items-baseline gap-1 min-w-0">
              <span className="text-[12.5px] font-extrabold text-white truncate">
                {activeMarket.symbol}
              </span>
            </div>
            <span className="text-[12px] font-mono font-black text-amber-400 tabular-nums shrink-0 ml-auto">
              {payoutPct}%
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              setTimerMenuOpen(false);
              setTradesDrawerOpen(true);
              setTradesTab('open');
            }}
            className={`h-[36px] px-2.5 rounded-xl flex items-center gap-1.5 text-[10.5px] font-bold text-[#E0F2FE] shrink-0 active:scale-95 transition-transform ${WATER_PILL}`}
          >
            <Briefcase className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>{openTrades.length > 0 ? `${openTrades.length} Open` : 'Trades'}</span>
          </button>
        </div>

        {/* Row 2: Expiry Timer (>= 1m) & Investment 2-Column Instrument Panel */}
        <div className="grid grid-cols-2 gap-2">
          {/* Timer Picker Box */}
          <div className="relative">
            <div className="flex items-center justify-between px-0.5 mb-0.5">
              <span className="text-[9.5px] font-semibold text-slate-400 leading-none">Expiry</span>
              <span className="text-[9.5px] font-mono font-semibold text-[#7DD3FC] leading-none">
                Min 1m
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setTfMenuOpen(false);
                setTimerMenuOpen((v) => !v);
              }}
              className={`w-full h-[36px] rounded-xl px-2.5 flex items-center justify-between text-white active:scale-[0.98] transition-all ${
                timerMenuOpen
                  ? 'bg-[#15243D] border border-[#38BDF8]/70 shadow-[0_0_0_1px_rgba(56,189,248,0.28)]'
                  : WATER_PILL
              }`}
            >
              <span className="font-mono text-[12.5px] font-extrabold tabular-nums text-white">
                {formatOtcClock(expirySec)}
              </span>
              <span className="flex items-center gap-1 text-[10px] font-mono font-bold text-[#7DD3FC]">
                <span>{formatShortExpiry(expirySec)}</span>
                <Clock className="w-3 h-3 shrink-0" />
              </span>
            </button>

            {timerMenuOpen && (
              <div className={`absolute bottom-[44px] left-0 z-50 w-[264px] rounded-2xl p-3 space-y-2.5 ${WATER_POPOVER}`}>
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[11px] font-bold text-white">Select Trade Expiry</span>
                  <span className="text-[10px] font-mono text-[#7DD3FC]">1+ min only</span>
                </div>

                {/* Segmented Toggle: TIMER | TIME */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#070D19] border border-white/[0.08]">
                  {(['TIMER', 'TIME'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTimerTab(t)}
                      className={`py-2 rounded-lg text-[11px] font-extrabold tracking-wider transition-all border ${
                        timerTab === t
                          ? ACTIVE_AQUA_BTN
                          : 'border-transparent text-slate-300 hover:text-white'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {timerTab === 'TIMER' ? (
                  <div className="grid grid-cols-3 gap-1.5">
                    {EXPIRY_TIMERS.map((p) => {
                      const active = expirySec === p.sec;
                      return (
                        <button
                          key={p.sec}
                          type="button"
                          onClick={() => {
                            setExpirySec(p.sec);
                            setTimerMenuOpen(false);
                          }}
                          className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center transition-all border active:scale-95 ${
                            active
                              ? ACTIVE_AQUA_BTN
                              : 'bg-[#121D32] border-white/[0.09] text-slate-200 hover:text-white hover:border-[#38BDF8]/45'
                          }`}
                        >
                          <span className="text-[11.5px] font-mono font-extrabold tabular-nums leading-tight">
                            {p.label}
                          </span>
                          <span className={`text-[9px] font-semibold mt-0.5 ${active ? 'text-white/90' : 'text-slate-400'}`}>
                            {p.short} · {p.sec >= 300 ? `${activeMarket.payout5m}%` : `${activeMarket.payout1m}%`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {clockSlots.map((slot) => (
                      <button
                        key={slot.label}
                        type="button"
                        onClick={() => {
                          setExpirySec(slot.sec);
                          setTimerMenuOpen(false);
                        }}
                        className="py-2 px-1 rounded-xl flex flex-col items-center justify-center bg-[#121D32] border border-white/[0.09] text-slate-100 hover:bg-[#0EA5E9] hover:border-[#BAE6FD]/60 hover:text-white transition-all active:scale-95"
                      >
                        <span className="text-[11.5px] font-mono font-extrabold tabular-nums leading-tight">
                          {slot.label}
                        </span>
                        <span className="text-[9px] font-mono text-[#7DD3FC] mt-0.5">
                          +{slot.tag}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Investment Box */}
          <div>
            <div className="flex items-center justify-between px-0.5 mb-0.5">
              <span className="text-[9.5px] font-semibold text-slate-400 leading-none">Investment</span>
              <span className="text-[9.5px] font-mono font-bold text-emerald-400 tabular-nums leading-none">
                Payout ৳{potentialPayout.toFixed(0)}
              </span>
            </div>
            <div className={`w-full h-[36px] rounded-xl px-1 flex items-center justify-between gap-0.5 ${WATER_PILL}`}>
              <button
                type="button"
                onClick={() => adjustInvestment(-10)}
                aria-label="Decrease investment"
                className="w-7 h-7 rounded-lg bg-[#1E2E48] hover:bg-[#273B5C] border border-white/[0.1] flex items-center justify-center text-white active:scale-90 shrink-0 transition-colors"
              >
                <Minus className="w-3 h-3" />
              </button>
              <div className="flex items-center justify-center min-w-0 flex-1">
                <span className="text-[#38BDF8] font-extrabold text-[12px] mr-0.5">৳</span>
                <input
                  type="number"
                  min={10}
                  max={50000}
                  value={investmentStr}
                  onChange={(e) => {
                    const v = e.target.value;
                    setInvestmentStr(v);
                    const n = Number(v);
                    if (Number.isFinite(n) && n >= 0) setInvestment(n);
                  }}
                  onBlur={() => {
                    const clamped = Math.max(10, Math.min(50000, Math.round(Number(investmentStr) || 100)));
                    setInvestment(clamped);
                    setInvestmentStr(String(clamped));
                  }}
                  className="w-full bg-transparent text-center font-mono text-[13px] font-extrabold text-white focus:outline-none tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={() => adjustInvestment(10)}
                aria-label="Increase investment"
                className="w-7 h-7 rounded-lg bg-[#1E2E48] hover:bg-[#273B5C] border border-white/[0.1] flex items-center justify-center text-white active:scale-90 shrink-0 transition-colors"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Balanced 5-Column Quick Stake Selector */}
        <div className="grid grid-cols-5 gap-1.5">
          {QUICK_INVESTMENTS.map((amt) => {
            const active = investment === amt;
            return (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  setInvestment(amt);
                  setInvestmentStr(String(amt));
                }}
                className={`h-[27px] rounded-lg text-[10.5px] font-mono font-extrabold tabular-nums transition-all border active:scale-95 ${
                  active
                    ? ACTIVE_AQUA_BTN
                    : 'bg-[#121D32] border-white/[0.11] text-[#CBD5E1] hover:text-white hover:border-[#38BDF8]/40'
                }`}
              >
                ৳{amt}
              </button>
            );
          })}
        </div>

        {/* Row 3: Compact Hydro-Glass BUY & SELL Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handlePlaceTrade('UP')}
            className="relative overflow-hidden h-[40px] rounded-xl text-white font-black text-[14px] tracking-wide flex items-center justify-center gap-1.5 border border-emerald-300/40 active:scale-[0.97] transition-transform shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_8px_18px_-6px_rgba(16,185,129,0.55)]"
            style={{
              background: 'linear-gradient(180deg, #10B981 0%, #059669 62%, #047857 100%)'
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 top-0.5 h-2 rounded-full bg-white/20 blur-[1px]"
            />
            <span className="relative z-10">Buy</span>
            <ArrowUp className="w-3.5 h-3.5 stroke-[3] relative z-10" />
          </button>

          <button
            type="button"
            onClick={() => handlePlaceTrade('DOWN')}
            className="relative overflow-hidden h-[40px] rounded-xl text-white font-black text-[14px] tracking-wide flex items-center justify-center gap-1.5 border border-rose-300/40 active:scale-[0.97] transition-transform shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_8px_18px_-6px_rgba(225,29,72,0.55)]"
            style={{
              background: 'linear-gradient(180deg, #F43F5E 0%, #E11D48 62%, #9F1239 100%)'
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 top-0.5 h-2 rounded-full bg-white/18 blur-[1px]"
            />
            <span className="relative z-10">Sell</span>
            <ArrowDown className="w-3.5 h-3.5 stroke-[3] relative z-10" />
          </button>
        </div>
      </section>

      {/* Select Trade Pair Modal (All OTC Pairs) */}
      {pairPickerOpen && (
        <div className="fixed inset-0 z-50 max-w-md mx-auto bg-black/72 backdrop-blur-sm flex items-end sm:items-center justify-center">
          <div className={`w-full h-[86dvh] rounded-t-[28px] flex flex-col overflow-hidden ${WATER_CARD}`}>
            <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between border-b border-white/[0.08]">
              <div>
                <h2 className="text-[16px] font-black text-white">Select trade pair</h2>
                <p className="text-[11px] text-[#7DD3FC]">All {OTC_MARKETS.length} OTC Markets · 24/7 Live</p>
              </div>
              <button
                type="button"
                onClick={() => setPairPickerOpen(false)}
                className="w-9 h-9 rounded-full bg-[#162235] border border-white/[0.1] text-slate-300 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Category Tabs */}
            <div className="px-3 pt-2.5 flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
              {OTC_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setOnlyFavs(false);
                    setPairCategory(cat);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[10.5px] font-extrabold tracking-wide shrink-0 transition-all border ${
                    !onlyFavs && pairCategory === cat
                      ? ACTIVE_AQUA_BTN
                      : 'bg-[#121D32] border-white/[0.08] text-slate-300 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Star Filter + Search */}
            <div className="px-3 py-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyFavs((v) => !v)}
                className={`px-2.5 h-10 rounded-xl flex items-center gap-1 text-[11px] font-bold shrink-0 border transition-all ${
                  onlyFavs
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                    : 'bg-[#121D32] border-white/[0.1] text-slate-300'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${onlyFavs ? 'fill-amber-400 text-amber-400' : ''}`} />
                <span>{favorites.length}</span>
              </button>
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pairSearch}
                  onChange={(e) => setPairSearch(e.target.value)}
                  placeholder="Search OTC pair..."
                  className="w-full h-10 pl-8 pr-3 rounded-xl bg-[#121D32] border border-white/[0.12] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]/70"
                />
              </div>
            </div>

            {/* Table Header */}
            <div className="px-4 py-1.5 grid grid-cols-[1fr_64px_56px_52px] text-[9.5px] font-bold uppercase tracking-wider text-slate-400 border-b border-white/[0.06]">
              <span>Name</span>
              <span className="text-right">24h</span>
              <span className="text-right">1+ min</span>
              <span className="text-right">5+ min</span>
            </div>

            {/* OTC Rows */}
            <div className="flex-1 overflow-y-auto px-2 py-1 space-y-1">
              {filteredPairs.length === 0 && (
                <div className="py-12 text-center text-xs text-slate-500">
                  No matching OTC markets found.
                </div>
              )}
              {filteredPairs.map((m) => {
                const isSelected = m.symbol === selectedSymbol;
                const isFav = favorites.includes(m.symbol);
                const up = m.change24h >= 0;
                return (
                  <div
                    key={m.symbol}
                    onClick={() => {
                      stopInertia();
                      setSelectedSymbol(m.symbol);
                      setPanOffset(0);
                      setPanY(0);
                      setPairPickerOpen(false);
                    }}
                    className={`px-2 py-2.5 rounded-xl grid grid-cols-[1fr_64px_56px_52px] items-center gap-1 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#0EA5E9]/20 border border-[#38BDF8]/55'
                        : 'hover:bg-white/[0.05] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFav(m.symbol);
                        }}
                        className="p-0.5 shrink-0"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            isFav ? 'fill-amber-400 text-amber-400' : 'text-slate-500'
                          }`}
                        />
                      </button>
                      <PairBadge item={m} size="sm" />
                      <span className="text-[12px] font-bold text-white truncate">
                        {m.symbol}
                      </span>
                    </div>

                    <div
                      className={`text-[10.5px] font-mono font-bold flex items-center justify-end gap-0.5 ${
                        up ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {up ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                      <span>{Math.abs(m.change24h).toFixed(2)}%</span>
                    </div>

                    <div className="text-right text-[11.5px] font-mono font-black text-amber-400">
                      {m.payout1m}%
                    </div>

                    <div className="text-right text-[11.5px] font-mono font-bold text-amber-300/80">
                      {m.payout5m}%
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Trades History Drawer (Open / Closed + Win/Loss Summary) */}
      {tradesDrawerOpen && (
        <div className="fixed inset-0 z-50 max-w-md mx-auto bg-black/72 backdrop-blur-sm flex items-end justify-center">
          <div className={`w-full h-[76dvh] rounded-t-[28px] flex flex-col overflow-hidden ${WATER_CARD}`}>
            <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between border-b border-white/[0.08]">
              <div>
                <h2 className="text-[16px] font-black text-white">
                  OTC Trades
                </h2>
                <div className="flex items-center gap-3 text-[10.5px] mt-0.5 tabular-nums">
                  <span className="text-emerald-400 font-bold">Win: {stats.wins}</span>
                  <span className="text-rose-400 font-bold">Loss: {stats.losses}</span>
                  <span className="text-[#7DD3FC] font-bold">Rate: {stats.winRate}%</span>
                  <span
                    className={`font-mono font-bold ${
                      stats.netPl >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {stats.netPl >= 0 ? '+' : ''}৳{stats.netPl.toFixed(2)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTradesDrawerOpen(false)}
                className="w-9 h-9 rounded-full bg-[#162235] border border-white/[0.1] text-slate-300 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-3 pt-2.5 grid grid-cols-2 gap-1.5">
              {(['open', 'closed'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTradesTab(t)}
                  className={`py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all border ${
                    tradesTab === t
                      ? ACTIVE_AQUA_BTN
                      : 'bg-[#121D32] border-white/[0.08] text-slate-300 hover:text-white'
                  }`}
                >
                  {t === 'open' ? `Open (${openTrades.length})` : `Closed (${closedTrades.length})`}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
              {(tradesTab === 'open' ? openTrades : closedTrades).length === 0 && (
                <div className="py-12 text-center text-xs text-slate-400">
                  {tradesTab === 'open' ? 'No active OTC trades right now.' : 'No closed trades yet.'}
                </div>
              )}

              {(tradesTab === 'open' ? openTrades : closedTrades).map((t) => {
                const item = OTC_MARKET_MAP[t.asset] || activeMarket;
                const isUp = t.direction === 'UP';
                const remSec = Math.max(0, Math.ceil((t.endTime - nowMs) / 1000));
                const isWin = t.status === 'won';
                const isTie = t.status === 'tie';
                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl p-3 border flex items-center justify-between gap-2 ${
                      t.status === 'active'
                        ? 'bg-[#0EA5E9]/10 border-[#38BDF8]/30'
                        : isWin
                        ? 'bg-emerald-500/[0.1] border-emerald-400/35'
                        : isTie
                        ? 'bg-slate-500/[0.12] border-slate-400/25'
                        : 'bg-rose-500/[0.1] border-rose-400/35'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          isUp ? 'bg-emerald-500/25 text-emerald-300' : 'bg-rose-500/25 text-rose-300'
                        }`}
                      >
                        {isUp ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">
                          {t.asset}
                        </div>
                        <div className="text-[10px] font-mono text-slate-300 truncate">
                          {formatOtcPrice(t.entryPrice, item.decimals)}
                          {t.strikePrice !== undefined ? ` → ${formatOtcPrice(t.strikePrice, item.decimals)}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-bold text-slate-100 tabular-nums">
                        ৳{t.amount.toFixed(0)}
                      </div>
                      {t.status === 'active' ? (
                        <div className="text-[10.5px] font-mono font-black text-[#7DD3FC] tabular-nums">
                          {formatOtcClock(remSec)}
                        </div>
                      ) : (
                        <div
                          className={`text-[11px] font-mono font-black tabular-nums ${
                            isWin ? 'text-emerald-400' : isTie ? 'text-[#7DD3FC]' : 'text-rose-400'
                          }`}
                        >
                          {isWin
                            ? `WIN +৳${t.winAmount.toFixed(2)}`
                            : isTie
                            ? 'TIE'
                            : `LOSS -৳${t.amount.toFixed(2)}`}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
