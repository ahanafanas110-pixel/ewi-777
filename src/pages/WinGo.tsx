import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  ArrowLeft,
  RefreshCw,
  Volume2,
  HelpCircle,
  Bell,
  Clock,
  History,
  Check,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus
} from 'lucide-react';
import { getTranslation } from '../utils/i18n';
import { WinGoMode } from '../types';
import { CustomerServiceLogo } from '../components/BrandLogos';
import { apiUrl } from '../utils/phoneAndApi';
import {
  WinGoBall,
  WinGoCountdownOverlay
} from '../components/WinGoAssets';
import { WinGoResultStage } from '../components/WinGoResultStage';
import {
  LotteryTradeDetailCard,
  buildLotteryOrderNumber,
  fallbackOrderTimestamp
} from '../components/LotteryTradeDetailCard';
import { EnergyBoostModal } from '../components/EnergyBoostModal';
import { computeUserRoundEnergy } from '../utils/energyBoost';

const WINGO_PAGE_SIZE = 10;
const WINGO_CHART_ROW_HEIGHT = 48;

interface DigitStats {
  digit: number;
  missing: number;
  avgMissing: number;
  frequency: number;
  maxConsecutive: number;
}

function getSlipTheme(type: 'color' | 'number' | 'size', value: string | number) {
  const valStr = String(value).toLowerCase();
  if (type === 'size') {
    if (valStr === 'big') {
      return {
        label: 'Big',
        headerGrad: 'from-[#B45309] via-[#92400E] to-[#78350F]',
        solidBg: 'bg-[#92400E]',
        accentText: 'text-[#E5C88B]',
        buttonGrad: 'from-[#B45309] via-[#92400E] to-[#78350F]'
      };
    }
    return {
      label: 'Small',
      headerGrad: 'from-[#4338CA] via-[#3730A3] to-[#1E1B4B]',
      solidBg: 'bg-[#3730A3]',
      accentText: 'text-indigo-300',
      buttonGrad: 'from-[#4338CA] via-[#3730A3] to-[#1E1B4B]'
    };
  }
  if (type === 'color') {
    if (valStr === 'green') {
      return {
        label: 'Green',
        headerGrad: 'from-emerald-500 to-green-600',
        solidBg: 'bg-emerald-600',
        accentText: 'text-emerald-400',
        buttonGrad: 'from-emerald-500 to-green-600'
      };
    }
    if (valStr === 'violet') {
      return {
        label: 'Violet',
        headerGrad: 'from-[#8B5CF6] to-[#6D28D9]',
        solidBg: 'bg-[#7C3AED]',
        accentText: 'text-[#C4B5FD]',
        buttonGrad: 'from-[#8B5CF6] to-[#6D28D9]'
      };
    }
    return {
      label: 'Red',
      headerGrad: 'from-rose-500 to-red-600',
      solidBg: 'bg-rose-600',
      accentText: 'text-rose-400',
      buttonGrad: 'from-rose-500 to-red-600'
    };
  }

  const num = Number(value);
  if (num === 0) {
    return {
      label: 'Number 0',
      headerGrad: 'from-rose-500 via-red-500 to-[#7C3AED]',
      solidBg: 'bg-rose-600',
      accentText: 'text-rose-400',
      buttonGrad: 'from-rose-500 to-[#7C3AED]'
    };
  }
  if (num === 5) {
    return {
      label: 'Number 5',
      headerGrad: 'from-emerald-500 via-green-500 to-[#7C3AED]',
      solidBg: 'bg-emerald-600',
      accentText: 'text-emerald-400',
      buttonGrad: 'from-emerald-500 to-[#7C3AED]'
    };
  }
  if (num % 2 === 1) {
    return {
      label: `Number ${num}`,
      headerGrad: 'from-emerald-500 to-green-600',
      solidBg: 'bg-emerald-600',
      accentText: 'text-emerald-400',
      buttonGrad: 'from-emerald-500 to-green-600'
    };
  }
  return {
    label: `Number ${num}`,
    headerGrad: 'from-rose-500 to-red-600',
    solidBg: 'bg-rose-600',
    accentText: 'text-rose-400',
    buttonGrad: 'from-rose-500 to-red-600'
  };
}

function getChartBallClass(num: number): string {
  if (num === 0) {
    return 'bg-gradient-to-br from-rose-500 via-rose-500 to-[#7C3AED] text-white shadow-xs';
  }
  if (num === 5) {
    return 'bg-gradient-to-br from-emerald-500 via-emerald-500 to-[#7C3AED] text-white shadow-xs';
  }
  if (num % 2 === 1) {
    return 'bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-xs';
  }
  return 'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-xs';
}

export const WinGo: React.FC = () => {
  const {
    user,
    activeWingoMode,
    setActiveWingoMode,
    currentPeriod,
    timeRemaining,
    historyResults,
    bets,
    placeBet,
    setActiveTab,
    goBack,
    language,
    showToast,
    unreadNotificationsCount,
    setIsNotificationOpen,
    markNotificationsRead,
    syncWingoFromApi,
    adminSettings
  } = useApp();

  useEffect(() => {
    syncWingoFromApi(activeWingoMode);
    const poll = setInterval(() => {
      syncWingoFromApi(activeWingoMode);
    }, 2500);
    return () => clearInterval(poll);
  }, [activeWingoMode]);

  useEffect(() => {
    if (timeRemaining <= 1 || timeRemaining >= 28) {
      const t = setTimeout(() => {
        syncWingoFromApi(activeWingoMode);
      }, 350);
      return () => clearTimeout(t);
    }
  }, [timeRemaining, activeWingoMode]);

  const [betModalOpen, setBetModalOpen] = useState(false);
  const [selectedBetType, setSelectedBetType] = useState<'color' | 'number' | 'size'>('color');
  const [selectedBetValue, setSelectedBetValue] = useState<string | number>('green');
  const [baseUnit, setBaseUnit] = useState<number>(1);
  const [quantityInput, setQuantityInput] = useState<string>('1');
  const [agreedPresale, setAgreedPresale] = useState<boolean>(true);
  const [showPresaleRulesModal, setShowPresaleRulesModal] = useState<boolean>(false);
  const [activeHistoryTab, setActiveHistoryTab] = useState<'game' | 'chart' | 'my'>('game');
  const [historyPage, setHistoryPage] = useState<number>(1);
  const [expandedBetId, setExpandedBetId] = useState<string | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [energyBoostOpen, setEnergyBoostOpen] = useState(false);
  const [showBetSuccessOverlay, setShowBetSuccessOverlay] = useState(false);
  const [extendedHistory, setExtendedHistory] = useState<typeof historyResults>([]);
  const betSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tzOffset = adminSettings.timezoneOffsetMinutes ?? 360;

  // Fetch up to 3 days of WinGo history records from server
  useEffect(() => {
    let cancelled = false;
    const loadExtended = async () => {
      try {
        const resp = await fetch(apiUrl(`/api/wingo/history?mode=${activeWingoMode}&limit=500`));
        if (!resp.ok) return;
        const json = await resp.json();
        const rawList = Array.isArray(json?.list) ? json.list : [];
        if (!cancelled && rawList.length > 0) {
          const mapped = rawList
            .map((item: any) => {
              const num = Number(item?.number);
              if (!Number.isFinite(num)) return null;
              const safeNum = Math.min(9, Math.max(0, Math.round(num)));
              const periodNumber = String(item?.issueNumber || item?.issue || item?.periodNumber || '');
              if (!periodNumber) return null;
              const color: 'green' | 'red' | 'green-violet' | 'red-violet' =
                safeNum === 0
                  ? 'red-violet'
                  : safeNum === 5
                  ? 'green-violet'
                  : safeNum % 2 === 1
                  ? 'green'
                  : 'red';
              return {
                periodNumber,
                number: safeNum,
                color,
                size: (safeNum >= 5 ? 'big' : 'small') as 'big' | 'small',
                mode: activeWingoMode,
                timestamp: String(item?.time || item?.timestamp || '')
              };
            })
            .filter(Boolean) as typeof historyResults;
          setExtendedHistory(mapped);
        }
      } catch {
        // Keep live synced historyResults
      }
    };
    loadExtended();
    const id = setInterval(loadExtended, 30000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [activeWingoMode]);

  // Draggable floating Energy Boost button (positioned above Customer Service icon)
  const [energyPos, setEnergyPos] = useState<{ x: number; y: number }>(() => ({
    x:
      typeof window !== 'undefined'
        ? Math.max(
            12,
            Math.min(
              window.innerWidth - 68,
              (window.innerWidth + Math.min(window.innerWidth, 448)) / 2 - 68
            )
          )
        : 310,
    y: typeof window !== 'undefined' ? Math.max(96, window.innerHeight - 224) : 468
  }));
  const energyDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const handleEnergyPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    energyDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: energyPos.x,
      origY: energyPos.y,
      moved: false
    };
  };

  const handleEnergyPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = energyDragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 6) {
      drag.moved = true;
    }
    const maxX = Math.max(12, window.innerWidth - 64);
    const maxY = Math.max(72, window.innerHeight - 80);
    setEnergyPos({
      x: Math.max(8, Math.min(maxX, drag.origX + dx)),
      y: Math.max(60, Math.min(maxY, drag.origY + dy))
    });
  };

  const handleEnergyPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = energyDragRef.current;
    energyDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    if (!drag?.moved) {
      setEnergyBoostOpen(true);
    }
  };

  const roundEnergy = useMemo(
    () => computeUserRoundEnergy(bets, activeWingoMode, currentPeriod),
    [bets, activeWingoMode, currentPeriod]
  );

  const triggerBetSuccessOverlay = () => {
    setShowBetSuccessOverlay(true);
    if (betSuccessTimerRef.current) clearTimeout(betSuccessTimerRef.current);
    betSuccessTimerRef.current = setTimeout(() => {
      betSuccessTimerRef.current = null;
      setShowBetSuccessOverlay(false);
    }, 1800);
  };

  useEffect(() => {
    return () => {
      if (betSuccessTimerRef.current) clearTimeout(betSuccessTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setHistoryPage(1);
  }, [activeWingoMode, activeHistoryTab]);

  const seconds = timeRemaining % 60;
  const minutes = Math.floor(timeRemaining / 60);

  const secStr = seconds.toString().padStart(2, '0');
  const minStr = minutes.toString().padStart(2, '0');

  const parsedQty = Math.max(0, Number(quantityInput) || 0);
  const totalBetCost = baseUnit * parsedQty;
  const isBetLocked = timeRemaining <= 5;
  const slipTheme = getSlipTheme(selectedBetType, selectedBetValue);

  useEffect(() => {
    if (isBetLocked && betModalOpen) {
      setBetModalOpen(false);
    }
  }, [isBetLocked, betModalOpen]);

  const handleOpenBet = (type: 'color' | 'number' | 'size', value: string | number) => {
    if (isBetLocked) {
      showToast('Betting is locked for the final 5 seconds!');
      return;
    }
    setSelectedBetType(type);
    setSelectedBetValue(value);
    if (![1, 10, 100, 1000].includes(baseUnit)) {
      setBaseUnit(1);
    }
    setQuantityInput('1');
    setAgreedPresale(true);
    setBetModalOpen(true);
  };

  const handleConfirmBet = () => {
    if (isBetLocked) {
      showToast('Betting closed for final 5 seconds!');
      setBetModalOpen(false);
      return;
    }
    if (!agreedPresale) {
      showToast('Please agree to the Pre-sale rules before confirming.');
      return;
    }
    if (!Number.isFinite(parsedQty) || parsedQty < 1 || baseUnit < 1) {
      showToast('Please enter a valid quantity (Min 1).');
      return;
    }
    const res = placeBet(activeWingoMode, selectedBetType, selectedBetValue, baseUnit, parsedQty);
    if (res.success) {
      setBetModalOpen(false);
      triggerBetSuccessOverlay();
    }
  };

  const currentModeBets = useMemo(
    () => bets.filter((b) => b.mode === activeWingoMode),
    [bets, activeWingoMode]
  );

  const cappedHistoryResults = useMemo(() => {
    const map = new Map<string, (typeof historyResults)[number]>();
    for (const r of historyResults) {
      if (r?.periodNumber) map.set(r.periodNumber, r);
    }
    for (const r of extendedHistory) {
      if (r?.periodNumber && !map.has(r.periodNumber)) map.set(r.periodNumber, r);
    }
    const merged = Array.from(map.values()).sort((a, b) =>
      b.periodNumber.localeCompare(a.periodNumber)
    );
    return merged.slice(0, 500);
  }, [historyResults, extendedHistory]);
  const totalHistoryPages = Math.max(1, Math.ceil(cappedHistoryResults.length / WINGO_PAGE_SIZE));
  const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
  const paginatedResults = useMemo(
    () =>
      cappedHistoryResults.slice(
        (safeHistoryPage - 1) * WINGO_PAGE_SIZE,
        safeHistoryPage * WINGO_PAGE_SIZE
      ),
    [cappedHistoryResults, safeHistoryPage]
  );

  // Compute real live statistics across last 100 periods for the Chart tab
  const chartStats100: DigitStats[] = useMemo(() => {
    const sample = cappedHistoryResults.slice(0, 100);
    const len = sample.length;
    return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => {
      if (len === 0) {
        return { digit, missing: 0, avgMissing: 0, frequency: 0, maxConsecutive: 0 };
      }
      let firstIdx = -1;
      let freq = 0;
      let maxStreak = 0;
      let curStreak = 0;
      const gaps: number[] = [];
      let curGap = 0;

      for (let i = 0; i < len; i++) {
        const hit = Number(sample[i].number) === digit;
        if (hit) {
          if (firstIdx === -1) firstIdx = i;
          freq += 1;
          curStreak += 1;
          if (curStreak > maxStreak) maxStreak = curStreak;
          gaps.push(curGap);
          curGap = 0;
        } else {
          curStreak = 0;
          curGap += 1;
        }
      }
      if (curGap > 0 || gaps.length === 0) {
        gaps.push(curGap);
      }
      const missing = firstIdx === -1 ? len : firstIdx;
      const avgMissing =
        gaps.length > 0 ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : len;
      return {
        digit,
        missing,
        avgMissing,
        frequency: freq,
        maxConsecutive: maxStreak
      };
    });
  }, [cappedHistoryResults]);

  const chartPolylinePoints = useMemo(() => {
    if (paginatedResults.length < 2) return '';
    return paginatedResults
      .map((row, idx) => {
        const num = Math.max(0, Math.min(9, Number(row.number) || 0));
        const x = num * 100 + 50;
        const y = idx * WINGO_CHART_ROW_HEIGHT + WINGO_CHART_ROW_HEIGHT / 2;
        return `${x},${y}`;
      })
      .join(' ');
  }, [paginatedResults]);

  return (
    <div className="min-h-screen dw-ambient-canvas text-white pb-24">
      <div className="dw-hero-vault px-4 pt-3 pb-8 text-white rounded-b-[1.75rem] border-b border-violet-500/20">
        <div className="relative flex items-center justify-between min-h-[54px] mb-2">
          <button
            type="button"
            onClick={() => goBack('home')}
            aria-label="Back"
            className="relative z-20 p-2 -ml-1.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          </button>

          <div className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center pointer-events-none">
            <span className="font-display font-bold text-base tracking-wide text-white">WinGo</span>
          </div>

          <div className="relative z-10 flex items-center gap-2">
            <button
              onClick={() => {
                markNotificationsRead();
                setIsNotificationOpen(true);
              }}
              className="relative p-1 text-white/90 hover:text-white active:scale-95"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#DC2626] text-white text-[9px] font-black flex items-center justify-center shadow-xs tabular-nums">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>
            <button
              onClick={() => {
                setActiveTab('customer-service');
                window.location.hash = '#/customer-service';
              }}
              aria-label="Customer Service"
              className="w-7 h-7 rounded-full bg-[#0D0D12] flex items-center justify-center shadow-xs hover:scale-105 active:scale-95 transition-transform"
            >
              <CustomerServiceLogo size={24} />
            </button>
            <button
              type="button"
              aria-label="Sound"
              className="p-1 text-white/90 hover:text-white"
            >
              <Volume2 className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="bg-[#14141B]/95 backdrop-blur-md rounded-2xl p-4 text-zinc-100 border border-purple-500/30 shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
          <div className="flex items-center justify-center gap-2 mb-1">
            <span className="font-display text-3xl font-bold tracking-tight text-white tabular-nums">
              ৳{Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)).toFixed(2)}
            </span>
            <button
              type="button"
              onClick={() => syncWingoFromApi(activeWingoMode)}
              aria-label="Refresh wallet"
              className="text-zinc-400 hover:text-[#E5C88B] active:rotate-180 transition-transform"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
          <div className="text-center text-xs font-medium text-zinc-400 mb-4 tracking-wide">
            {getTranslation(language, 'balance')}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                setActiveTab('wallet');
                window.location.hash = '#/wallet';
              }}
              className="py-3 min-h-[44px] rounded-xl dw-btn-obsidian font-semibold text-sm active:scale-[0.98] transition-all"
            >
              {getTranslation(language, 'withdraw')}
            </button>
            <button
              onClick={() => {
                setActiveTab('deposit');
                window.location.hash = '#/deposit';
              }}
              className="py-3 min-h-[44px] rounded-xl bg-gradient-to-r from-[#F43F5E] via-[#DC2626] to-[#991B1B] text-white font-bold text-sm shadow-[0_6px_20px_rgba(220,38,38,0.38)] active:scale-[0.98] transition-all"
            >
              {getTranslation(language, 'deposit')}
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 -mt-3 space-y-4">
        <div className="bg-[#111018]/95 border border-purple-500/20 rounded-2xl p-1.5 grid grid-cols-4 gap-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
          {(
            [
              { mode: '30s', num: '30', unit: 'SEC' },
              { mode: '1m', num: '1', unit: 'MIN' },
              { mode: '3m', num: '3', unit: 'MIN' },
              { mode: '5m', num: '5', unit: 'MIN' }
            ] as const
          ).map(({ mode, num, unit }) => {
            const active = activeWingoMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setActiveWingoMode(mode)}
                className={`relative py-2.5 px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition-all duration-200 overflow-hidden active:scale-95 ${
                  active
                    ? 'bg-gradient-to-b from-[#F43F5E] via-[#DC2626] to-[#991B1B] text-white border border-rose-300/45 shadow-[0_6px_20px_rgba(220,38,38,0.52),inset_0_1px_0_rgba(255,255,255,0.35)]'
                    : 'bg-[#171622]/80 border border-white/[0.06] text-zinc-400 hover:text-zinc-100 hover:border-red-500/35'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center ${
                    active
                      ? 'bg-white/20 text-white shadow-[0_0_12px_rgba(255,255,255,0.35)]'
                      : 'bg-purple-500/12 text-purple-300/75'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 stroke-[2.5]" />
                </span>
                <div className="flex items-baseline gap-0.5 leading-none">
                  <span className="font-display font-black text-[15px] tracking-tight tabular-nums">
                    {num}
                  </span>
                  <span
                    className={`text-[9.5px] font-extrabold tracking-wider ${
                      active ? 'text-fuchsia-100' : 'text-zinc-500'
                    }`}
                  >
                    {unit}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="dw-glass-accent rounded-2xl p-4 text-white relative overflow-hidden">
          <div className="relative z-10 flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowRulesModal(true)}
                  className="px-3 py-1 rounded-lg dw-btn-obsidian text-[11px] font-medium flex items-center gap-1.5 active:scale-95 transition-all"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-violet-300" />
                  <span>How to play</span>
                </button>
              </div>
              <div className="text-xs font-semibold text-white mt-2.5 flex items-center gap-2">
                <div className="flex flex-col">
                  <span className="font-display text-sm tracking-tight">WinGo {activeWingoMode}</span>
                  <span className="text-[10.5px] font-normal text-zinc-400 mt-0.5">
                    {activeWingoMode === '30s'
                      ? 'Resolves every 30 sec'
                      : activeWingoMode === '1m'
                      ? 'Resolves every 1 min'
                      : activeWingoMode === '3m'
                      ? 'Resolves every 3 min'
                      : 'Resolves every 5 min'}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[10px] uppercase font-semibold text-[#E5C88B]/90 tracking-wider mb-1.5 flex items-center justify-end gap-1">
                <Clock className="w-3 h-3" />
                <span>{getTranslation(language, 'timeRemaining')}</span>
              </div>
              <div className="flex items-center gap-1 tabular-nums">
                <span className="w-7 h-9 rounded-lg bg-[#08070D] border border-white/[0.1] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)] text-white font-mono font-bold text-lg flex items-center justify-center">
                  {minStr[0]}
                </span>
                <span className="w-7 h-9 rounded-lg bg-[#08070D] border border-white/[0.1] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)] text-white font-mono font-bold text-lg flex items-center justify-center">
                  {minStr[1]}
                </span>
                <span className="font-mono font-bold text-lg text-zinc-500 px-0.5">:</span>
                <span
                  className={`w-7 h-9 rounded-lg bg-[#08070D] border shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)] font-mono font-bold text-lg flex items-center justify-center ${
                    isBetLocked ? 'text-rose-400 border-rose-500/45' : 'text-[#E5C88B] border-white/[0.1]'
                  }`}
                >
                  {secStr[0]}
                </span>
                <span
                  className={`w-7 h-9 rounded-lg bg-[#08070D] border shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)] font-mono font-bold text-lg flex items-center justify-center ${
                    isBetLocked ? 'text-rose-400 border-rose-500/45' : 'text-[#E5C88B] border-white/[0.1]'
                  }`}
                >
                  {secStr[1]}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400 font-medium">{getTranslation(language, 'period')}</span>
              <span className="font-mono font-semibold text-white tracking-wider tabular-nums">{currentPeriod}</span>
            </div>

            {historyResults.length > 0 && (
              <WinGoResultStage
                latest={historyResults[0]}
                recent={historyResults}
                isLocked={isBetLocked}
                label={getTranslation(language, 'latestResults')}
              />
            )}
          </div>
        </div>

        <div className="relative space-y-4">
          <WinGoCountdownOverlay seconds={timeRemaining} />

          {showBetSuccessOverlay && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
              <div className="px-6 py-3 rounded-xl dw-glass-accent text-white font-semibold text-sm tracking-wide animate-sheet-up">
                {getTranslation(language, 'betSuccessful')}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <button
              onClick={() => handleOpenBet('color', 'green')}
              disabled={isBetLocked}
              className="py-2.5 px-2 rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-700 border border-emerald-300/35 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_20px_-6px_rgba(16,185,129,0.45)] active:scale-95 transition-all disabled:opacity-45 flex flex-col items-center justify-center gap-0.5"
            >
              <span className="font-display font-extrabold text-sm tracking-wide leading-tight">
                {getTranslation(language, 'green')}
              </span>
              <span className="text-[9.5px] font-mono font-bold text-emerald-100/85 tracking-wider">
                2X
              </span>
            </button>
            <button
              onClick={() => handleOpenBet('color', 'violet')}
              disabled={isBetLocked}
              className="py-2.5 px-2 rounded-2xl bg-gradient-to-b from-[#A855F7] via-[#7C3AED] to-[#6D28D9] border border-[#C4B5FD]/40 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_22px_-6px_rgba(124,58,237,0.52)] active:scale-95 transition-all disabled:opacity-45 flex flex-col items-center justify-center gap-0.5"
            >
              <span className="font-display font-extrabold text-sm tracking-wide leading-tight">
                {getTranslation(language, 'violet')}
              </span>
              <span className="text-[9.5px] font-mono font-bold text-[#EDE9FE]/90 tracking-wider">
                4.5X
              </span>
            </button>
            <button
              onClick={() => handleOpenBet('color', 'red')}
              disabled={isBetLocked}
              className="py-2.5 px-2 rounded-2xl bg-gradient-to-b from-rose-500 to-rose-700 border border-rose-300/35 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_20px_-6px_rgba(244,63,94,0.45)] active:scale-95 transition-all disabled:opacity-45 flex flex-col items-center justify-center gap-0.5"
            >
              <span className="font-display font-extrabold text-sm tracking-wide leading-tight">
                {getTranslation(language, 'red')}
              </span>
              <span className="text-[9.5px] font-mono font-bold text-rose-100/85 tracking-wider">
                2X
              </span>
            </button>
          </div>

          <div className="bg-gradient-to-b from-[#141220] to-[#0D0C14] rounded-2xl p-3.5 border border-purple-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_14px_30px_rgba(0,0,0,0.55)]">
            <div className="flex items-center justify-between mb-2.5 px-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                Select Number
              </span>
              <span className="text-[10px] font-mono font-bold text-[#E5C88B] tracking-wider">
                9X PAYOUT
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2 place-items-center">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
                const dotCls =
                  n === 0
                    ? 'bg-gradient-to-r from-rose-500 to-[#7C3AED]'
                    : n === 5
                    ? 'bg-gradient-to-r from-emerald-500 to-[#7C3AED]'
                    : n % 2 === 1
                    ? 'bg-emerald-500'
                    : 'bg-rose-500';
                return (
                  <button
                    key={n}
                    onClick={() => handleOpenBet('number', n)}
                    disabled={isBetLocked}
                    aria-label={`Bet on number ${n}`}
                    className="w-full aspect-square rounded-2xl bg-[#08070D] border border-white/[0.06] hover:border-violet-400/45 flex flex-col items-center justify-center gap-1 shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)] active:scale-90 transition-all disabled:opacity-45"
                  >
                    <WinGoBall number={n} size="md" className="!w-10 !h-10" />
                    <span className={`w-3.5 h-1 rounded-full ${dotCls}`} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleOpenBet('size', 'big')}
              disabled={isBetLocked}
              className="py-3 min-h-[52px] px-3 rounded-2xl bg-gradient-to-r from-[#F43F5E] via-[#DC2626] to-[#B91C1C] border border-rose-300/35 text-white whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_24px_-6px_rgba(220,38,38,0.45)] active:scale-[0.98] transition-all disabled:opacity-45 flex flex-col items-center justify-center gap-0.5"
            >
              <span className="font-display font-extrabold text-sm tracking-wide leading-tight">
                {getTranslation(language, 'big')}
              </span>
              <span className="text-[9.5px] font-mono font-bold text-fuchsia-100/85 tracking-widest">
                5 – 9 · 2X
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenBet('size', 'small')}
              disabled={isBetLocked}
              className="py-3 min-h-[52px] px-3 rounded-2xl bg-gradient-to-r from-[#3B82F6] via-[#4F46E5] to-[#3730A3] border border-indigo-300/35 text-white whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_24px_-6px_rgba(79,70,229,0.42)] active:scale-[0.98] transition-all disabled:opacity-45 flex flex-col items-center justify-center gap-0.5"
            >
              <span className="font-display font-extrabold text-sm tracking-wide leading-tight">
                {getTranslation(language, 'small')}
              </span>
              <span className="text-[9.5px] font-mono font-bold text-indigo-100/85 tracking-widest">
                0 – 4 · 2X
              </span>
            </button>
          </div>
        </div>

        {/* Rounded Tabs: Game history | Chart | My Bets */}
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'game', label: 'Game history' },
                { id: 'chart', label: 'Chart' },
                { id: 'my', label: `My Bets (${currentModeBets.length})` }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveHistoryTab(tab.id)}
                className={`py-2.5 px-2 rounded-xl text-xs font-semibold text-center transition-all ${
                  activeHistoryTab === tab.id
                    ? 'dw-btn-primary text-white'
                    : 'dw-glass-card text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="dw-glass-card rounded-2xl overflow-hidden">
            {activeHistoryTab === 'game' ? (
              <div className="p-4 space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="text-zinc-400 border-b border-white/[0.06] text-[11px]">
                        <th className="pb-2 font-semibold">Period</th>
                        <th className="pb-2 font-semibold text-center">Number</th>
                        <th className="pb-2 font-semibold text-center">Big Small</th>
                        <th className="pb-2 font-semibold text-right">Color</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05] font-mono tabular-nums">
                      {paginatedResults.map((res, idx) => {
                        const isLatestRow = safeHistoryPage === 1 && idx === 0;
                        return (
                          <tr
                            key={res.periodNumber}
                            className={`transition-colors ${
                              isLatestRow
                                ? 'bg-violet-500/12'
                                : 'hover:bg-violet-500/8'
                            }`}
                          >
                            <td className="py-2.5 text-zinc-300 font-medium text-[11px]">
                              <div className="flex items-center gap-1.5">
                                {isLatestRow && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#E5C88B] shrink-0" />
                                )}
                                <span>{res.periodNumber}</span>
                              </div>
                            </td>
                          <td className="py-2.5 text-center">
                            <div className="inline-flex items-center justify-center">
                              <WinGoBall number={res.number} size="sm" />
                            </div>
                          </td>
                          <td className="py-2.5 text-center">
                            <span
                              className={`font-semibold capitalize text-[11px] ${
                                res.size === 'big' ? 'text-[#E5C88B]' : 'text-indigo-300'
                              }`}
                            >
                              {res.size}
                            </span>
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <span
                                className={`w-3 h-3 rounded-full ${
                                  res.color.includes('green') ? 'bg-emerald-500' : 'bg-rose-500'
                                }`}
                              />
                              {res.color.includes('violet') && (
                                <span className="w-3 h-3 rounded-full bg-[#8B5CF6]" />
                              )}
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {cappedHistoryResults.length > 0 && (
                  <div className="pt-3 mt-1 border-t border-white/[0.06] space-y-2">
                    <div className="flex items-center justify-center gap-6 py-1">
                      <button
                        type="button"
                        disabled={safeHistoryPage <= 1}
                        onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                        className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-95 ${
                          safeHistoryPage <= 1
                            ? 'bg-[#1A1A22] border border-white/[0.08] text-zinc-500 cursor-not-allowed'
                            : 'bg-gradient-to-r from-[#F43F5E] via-[#DC2626] to-[#B91C1C] text-white shadow-[0_6px_16px_rgba(220,38,38,0.35)] hover:brightness-110'
                        }`}
                        aria-label="Previous page"
                      >
                        <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
                      </button>
                      <span className="font-mono font-bold text-zinc-200 text-sm tabular-nums min-w-[64px] text-center">
                        {safeHistoryPage}/{totalHistoryPages}
                      </span>
                      <button
                        type="button"
                        disabled={safeHistoryPage >= totalHistoryPages}
                        onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
                        className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-95 ${
                          safeHistoryPage >= totalHistoryPages
                            ? 'bg-[#1A1A22] border border-white/[0.08] text-zinc-500 cursor-not-allowed'
                            : 'bg-gradient-to-r from-[#F43F5E] via-[#DC2626] to-[#B91C1C] text-white shadow-[0_6px_16px_rgba(220,38,38,0.35)] hover:brightness-110'
                        }`}
                        aria-label="Next page"
                      >
                        <ChevronRight className="w-5 h-5 stroke-[2.5]" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : activeHistoryTab === 'chart' ? (
              <div>
                {/* Chart Top Header */}
                <div className="bg-gradient-to-r from-[#1A0E10] via-[#2B0F14] to-[#311016] text-white px-4 py-3 flex items-center text-xs font-black">
                  <div className="w-[34%] text-left">Period</div>
                  <div className="flex-1 text-center">Number</div>
                </div>

                {/* Statistic (last 100 Periods) */}
                <div className="px-3.5 py-3 border-b border-white/[0.06] bg-[#050507]/70 space-y-2 text-[11px]">
                  <div className="flex items-center">
                    <span className="w-[34%] font-bold text-zinc-100">Statistic</span>
                    <span className="flex-1 font-bold text-zinc-300">(last {Math.min(100, cappedHistoryResults.length)} Periods)</span>
                  </div>

                  {/* Winning Numbers 0-9 */}
                  <div className="flex items-center">
                    <span className="w-[34%] text-zinc-400 font-semibold pr-1 leading-tight">Winning Numbers</span>
                    <div className="flex-1 grid grid-cols-10 gap-0.5 place-items-center">
                      {chartStats100.map((st) => (
                        <span
                          key={`wn_${st.digit}`}
                          className="w-5 h-5 rounded-full border border-rose-400 text-rose-500 text-[10px] font-black flex items-center justify-center tabular-nums"
                        >
                          {st.digit}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Missing */}
                  <div className="flex items-center">
                    <span className="w-[34%] text-zinc-400 font-medium pr-1">Missing</span>
                    <div className="flex-1 grid grid-cols-10 gap-0.5 text-center font-mono text-zinc-400 text-[10.5px] tabular-nums">
                      {chartStats100.map((st) => (
                        <span key={`ms_${st.digit}`}>{st.missing}</span>
                      ))}
                    </div>
                  </div>

                  {/* Avg missing */}
                  <div className="flex items-center">
                    <span className="w-[34%] text-zinc-400 font-medium pr-1">Avg missing</span>
                    <div className="flex-1 grid grid-cols-10 gap-0.5 text-center font-mono text-zinc-400 text-[10.5px] tabular-nums">
                      {chartStats100.map((st) => (
                        <span key={`am_${st.digit}`}>{st.avgMissing}</span>
                      ))}
                    </div>
                  </div>

                  {/* Frequency */}
                  <div className="flex items-center">
                    <span className="w-[34%] text-zinc-400 font-medium pr-1">Frequency</span>
                    <div className="flex-1 grid grid-cols-10 gap-0.5 text-center font-mono text-zinc-400 font-bold text-[10.5px] tabular-nums">
                      {chartStats100.map((st) => (
                        <span key={`fr_${st.digit}`}>{st.frequency}</span>
                      ))}
                    </div>
                  </div>

                  {/* Max consecutive */}
                  <div className="flex items-center">
                    <span className="w-[34%] text-zinc-400 font-medium pr-1">Max consecutive</span>
                    <div className="flex-1 grid grid-cols-10 gap-0.5 text-center font-mono text-zinc-400 text-[10.5px] tabular-nums">
                      {chartStats100.map((st) => (
                        <span key={`mc_${st.digit}`}>{st.maxConsecutive}</span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Trend Matrix Rows + Red SVG Connecting Polyline */}
                <div className="px-3.5 divide-y divide-white/[0.06]">
                  {paginatedResults.length === 0 ? (
                    <div className="py-8 text-center text-xs text-zinc-400">
                      Waiting for WinGo rounds to populate the live trend chart.
                    </div>
                  ) : (
                    <div className="relative">
                      <div className="flex items-stretch">
                        {/* Left Period Column */}
                        <div className="w-[34%] divide-y divide-white/[0.06]">
                          {paginatedResults.map((row) => (
                            <div
                              key={`cp_${row.periodNumber}`}
                              style={{ height: WINGO_CHART_ROW_HEIGHT }}
                              className="flex items-center font-mono text-[10.5px] font-bold text-zinc-300 tabular-nums pr-1.5 truncate"
                            >
                              {row.periodNumber}
                            </div>
                          ))}
                        </div>

                        {/* Middle 0-9 Digits Matrix + SVG Trend Line */}
                        <div className="flex-1 relative">
                          {paginatedResults.length >= 2 && (
                            <svg
                              viewBox={`0 0 1000 ${paginatedResults.length * WINGO_CHART_ROW_HEIGHT}`}
                              preserveAspectRatio="none"
                              className="pointer-events-none absolute inset-0 w-full h-full z-10"
                              aria-hidden="true"
                            >
                              <polyline
                                fill="none"
                                stroke="#EF4444"
                                strokeWidth="3.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                points={chartPolylinePoints}
                              />
                            </svg>
                          )}

                          <div className="divide-y divide-white/[0.06]">
                            {paginatedResults.map((row) => {
                              const winDigit = Math.max(0, Math.min(9, Number(row.number) || 0));
                              return (
                                <div
                                  key={`cm_${row.periodNumber}`}
                                  style={{ height: WINGO_CHART_ROW_HEIGHT }}
                                  className="grid grid-cols-10 place-items-center relative z-20"
                                >
                                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                                    const isWin = winDigit === d;
                                    return (
                                      <span
                                        key={d}
                                        className={`w-[18px] h-[18px] rounded-full text-[10px] font-black flex items-center justify-center tabular-nums transition-transform ${
                                          isWin
                                            ? `${getChartBallClass(d)} scale-110`
                                            : 'border border-white/[0.08] bg-[#0B0A12] text-zinc-500'
                                        }`}
                                      >
                                        {d}
                                      </span>
                                    );
                                  })}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Right Big / Small Badge Column */}
                        <div className="w-7 flex flex-col divide-y divide-white/[0.06]">
                          {paginatedResults.map((row) => {
                            const isBig = row.size === 'big';
                            return (
                              <div
                                key={`cb_${row.periodNumber}`}
                                style={{ height: WINGO_CHART_ROW_HEIGHT }}
                                className="flex items-center justify-end"
                              >
                                <span
                                  className={`w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center ${
                                    isBig ? 'bg-[#92400E] border border-[#E5C88B]/35 text-[#FDF6E7]' : 'bg-[#312E81] border border-indigo-300/30 text-indigo-100'
                                  }`}
                                >
                                  {isBig ? 'B' : 'S'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {cappedHistoryResults.length > WINGO_PAGE_SIZE && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-white/[0.06] bg-[#050507]/60 text-xs">
                    <button
                      type="button"
                      disabled={safeHistoryPage <= 1}
                      onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                      className="w-9 h-9 rounded-xl bg-[#0D0D12] hover:bg-violet-500/18 border border-white/[0.09] text-zinc-300 flex items-center justify-center disabled:opacity-40 active:scale-95"
                      aria-label="Previous chart page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-mono font-bold text-zinc-400 text-[11px] tabular-nums">
                      {safeHistoryPage} / {totalHistoryPages} ({cappedHistoryResults.length} results)
                    </span>
                    <button
                      type="button"
                      disabled={safeHistoryPage >= totalHistoryPages}
                      onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
                      className="w-9 h-9 rounded-xl bg-gradient-to-r from-[#DC2626] to-[#991B1B] text-white flex items-center justify-center disabled:opacity-40 active:scale-95"
                      aria-label="Next chart page"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 space-y-2">
                {currentModeBets.length === 0 ? (
                  <div className="text-center py-7 text-xs text-zinc-400">
                    <div className="w-10 h-10 rounded-2xl bg-violet-500/12 text-violet-300 flex items-center justify-center mx-auto mb-2">
                      <History className="w-5 h-5" />
                    </div>
                    <span>No bets placed in WinGo {activeWingoMode} yet. Place a bet above!</span>
                  </div>
                ) : (
                  currentModeBets.slice(0, 30).map((b) => {
                    const matchedRes =
                      b.resultNumber !== undefined
                        ? {
                            number: b.resultNumber,
                            color: b.resultColor || ('green' as const),
                            size: b.resultSize || ('small' as const)
                          }
                        : historyResults.find((h) => h.periodNumber === b.periodNumber);
                    const valStr = String(b.value);
                    const tone =
                      valStr === 'big'
                        ? 'orange'
                        : valStr === 'small'
                        ? 'blue'
                        : valStr === 'green'
                        ? 'green'
                        : valStr === 'red'
                        ? 'red'
                        : valStr === 'violet'
                        ? 'violet'
                        : 'cyan';
                    const shortLabel =
                      b.type === 'size'
                        ? valStr === 'big'
                          ? 'Big'
                          : 'Small'
                        : b.type === 'color'
                        ? valStr.charAt(0).toUpperCase() + valStr.slice(1)
                        : valStr;
                    const fullLabel =
                      b.type === 'number'
                        ? `Number ${valStr}`
                        : shortLabel;
                    return (
                      <LotteryTradeDetailCard
                        key={b.id}
                        isExpanded={expandedBetId === b.id}
                        onToggle={() => setExpandedBetId((prev) => (prev === b.id ? null : b.id))}
                        onCopyOrderNumber={() => showToast('Order number copied!')}
                        item={{
                          id: b.id,
                          orderNumber: b.orderNumber || buildLotteryOrderNumber('WG', b.id),
                          periodNumber: b.periodNumber,
                          orderTime: b.orderTime || fallbackOrderTimestamp(b.periodNumber, b.time, tzOffset),
                          purchaseAmount: b.totalAmount,
                          quantity: b.multiplier || 1,
                          selectionShort: shortLabel,
                          selectionFull: fullLabel,
                          selectionTone: tone,
                          status: b.status,
                          winAmount: b.winAmount,
                          countdownSec: b.periodNumber === currentPeriod && b.status === 'pending' ? timeRemaining : undefined,
                          gameKind: 'wingo',
                          wingoResult: matchedRes
                            ? { number: matchedRes.number, color: matchedRes.color, size: matchedRes.size }
                            : undefined
                        }}
                      />
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Upgraded WinGo Bet Slip Drawer */}
      {betModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs"
          onClick={() => setBetModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0D0D12] rounded-t-[1.75rem] w-full max-w-md shadow-2xl overflow-hidden animate-sheet-up"
          >
            {/* V-Notched Header Banner */}
            <div
              className={`bg-gradient-to-r ${slipTheme.headerGrad} px-5 pt-3.5 pb-6 text-white text-center relative`}
              style={{ clipPath: 'polygon(0 0, 100% 0, 100% 78%, 50% 100%, 0 78%)' }}
            >
              <div className="flex items-center justify-center relative mb-2">
                <h3 className="font-black text-sm tracking-wide">
                  WinGo {activeWingoMode === '30s' ? '30sec' : activeWingoMode}
                </h3>
                <span className="absolute right-0 text-[10px] font-mono bg-white/20 px-2 py-0.5 rounded-full">
                  #{currentPeriod.slice(-5)}
                </span>
              </div>
              <div className="bg-[#0D0D12] text-zinc-100 rounded-xl py-2 px-4 font-black text-sm shadow-xs max-w-[88%] mx-auto">
                Select {slipTheme.label}
              </div>
            </div>

            <div className="px-5 pt-3 pb-4 space-y-4">
              {/* Balance Unit Chips */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-zinc-100">Balance</span>
                <div className="flex items-center gap-1.5">
                  {[1, 10, 100, 1000].map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setBaseUnit(unit)}
                      className={`min-w-[42px] px-2.5 py-1.5 rounded-lg text-xs font-black transition-all tabular-nums ${
                        baseUnit === unit
                          ? `${slipTheme.solidBg} text-white shadow-xs`
                          : 'bg-[#16161F] text-zinc-400 hover:bg-white/[0.14]'
                      }`}
                    >
                      {unit}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quantity Stepper & Editable Input */}
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-bold text-zinc-100 block">Quantity</span>
                  <span className="text-[10px] font-semibold text-zinc-400">
                    Avail: ৳{Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantityInput(String(Math.max(1, (Number(quantityInput) || 1) - 1)))}
                    className={`w-8 h-8 rounded-lg ${slipTheme.solidBg} text-white flex items-center justify-center font-black active:scale-95`}
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    id="wingo-slip-quantity"
                    type="text"
                    inputMode="numeric"
                    value={quantityInput}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^\d]/g, '').slice(0, 6);
                      setQuantityInput(cleaned);
                    }}
                    onBlur={() => {
                      if (!quantityInput || Number(quantityInput) < 1) {
                        setQuantityInput('1');
                      }
                    }}
                    className="w-20 h-8 rounded-lg bg-[#111117] border border-white/[0.09] text-center text-sm font-black text-zinc-100 focus:outline-none focus:border-[#13131C] tabular-nums"
                  />
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantityInput(String(Math.min(999999, (Number(quantityInput) || 0) + 1)))}
                    className={`w-8 h-8 rounded-lg ${slipTheme.solidBg} text-white flex items-center justify-center font-black active:scale-95`}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick Multipliers X1..X100 */}
              <div className="flex items-center justify-end gap-1.5">
                {[1, 5, 10, 20, 50, 100].map((mul) => {
                  const active = parsedQty === mul;
                  return (
                    <button
                      key={mul}
                      type="button"
                      onClick={() => setQuantityInput(String(mul))}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition-all tabular-nums ${
                        active
                          ? `${slipTheme.solidBg} text-white shadow-xs`
                          : 'bg-[#16161F] text-zinc-400 hover:bg-white/[0.14]'
                      }`}
                    >
                      X{mul}
                    </button>
                  );
                })}
              </div>

              {/* I agree Pre-sale rules */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAgreedPresale((v) => !v)}
                  className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                    agreedPresale
                      ? 'bg-rose-500 text-white'
                      : 'bg-[#16161F] border border-white/[0.14] text-transparent'
                  }`}
                  aria-label="Agree to pre-sale rules"
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </button>
                <span className="text-xs font-medium text-zinc-400">I agree</span>
                <button
                  type="button"
                  onClick={() => setShowPresaleRulesModal(true)}
                  className="text-xs font-bold text-rose-500 hover:underline"
                >
                  《Pre-sale rules》
                </button>
              </div>
            </div>

            {/* Split Cancel / Total Amount Footer Bar */}
            <div className="grid grid-cols-3 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => setBetModalOpen(false)}
                className="py-3.5 bg-[#111117] hover:bg-white/[0.09] text-zinc-400 font-bold text-sm transition-colors"
              >
                {getTranslation(language, 'cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmBet}
                disabled={isBetLocked}
                className={`col-span-2 py-3.5 bg-gradient-to-r ${slipTheme.buttonGrad} text-white font-black text-sm tracking-wide hover:brightness-105 active:opacity-90 disabled:opacity-50 tabular-nums`}
              >
                {isBetLocked ? 'Round Locked (Final 5s)' : `Total amount ৳${totalBetCost.toFixed(2)}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {showPresaleRulesModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-[#0D0D12] rounded-3xl p-5 max-w-sm w-full space-y-3 shadow-2xl border border-white/[0.09]">
            <h3 className="font-black text-base text-zinc-100">《Pre-sale rules》</h3>
            <div className="text-xs text-zinc-400 space-y-2 leading-relaxed max-h-60 overflow-y-auto">
              <p>In order to protect the legitimate rights and interests of users participating in the pre-sale and maintain normal market operation, orders placed within a valid period cannot be canceled once confirmed.</p>
              <p>When you place a WinGo contract, the service fee is automatically factored into the payout multiplier. Opposing hedged bets in the same round follow the platform 3X fair-play turnover rule.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowPresaleRulesModal(false)}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#F43F5E] via-[#DC2626] to-[#991B1B] text-white font-bold text-xs"
            >
              I Know
            </button>
          </div>
        </div>
      )}

      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-[#0D0D12] rounded-3xl p-5 max-w-sm w-full space-y-3 shadow-2xl border border-white/[0.09]">
            <h3 className="font-extrabold text-base text-zinc-100">{getTranslation(language, 'winGoGameRules')}</h3>
            <div className="text-xs text-zinc-400 space-y-2 leading-relaxed max-h-60 overflow-y-auto">
              <p>• <strong>Green:</strong> Wins if the result is 1, 3, 7, 9 (half win on 5).</p>
              <p>• <strong>Red:</strong> Wins if the result is 2, 4, 6, 8 (half win on 0).</p>
              <p>• <strong>Violet:</strong> If the result is 0 or 5, you win 4.5X.</p>
              <p>• <strong>Numbers (0-9):</strong> Guess the exact winning digit for 9X payout.</p>
              <p>• <strong>Big (5-9) / Small (0-4):</strong> Matches the winning size.</p>
              <p>• <strong>Fair Play Policy:</strong> Opposing bets (Big+Small, Red+Green, or 5+ numbers in one round) automatically apply a 3X turnover requirement (details sent to Notifications).</p>
            </div>
            <button
              onClick={() => setShowRulesModal(false)}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#1A0E10] via-[#2B0F14] to-[#311016] text-white font-bold text-xs"
            >
              {getTranslation(language, 'understood')}
            </button>
          </div>
        </div>
      )}
      {/* Floating Draggable Machined Black & Amethyst Energy Boost Button */}
      <button
        type="button"
        onPointerDown={handleEnergyPointerDown}
        onPointerMove={handleEnergyPointerMove}
        onPointerUp={handleEnergyPointerUp}
        style={{ left: energyPos.x, top: energyPos.y, touchAction: 'none' }}
        aria-label="Open Energy Boost"
        title="Energy Boost (Drag to move)"
        className="fixed z-30 w-[56px] h-[56px] rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing active:scale-95 transition-transform select-none drop-shadow-[0_10px_24px_rgba(0,0,0,0.75)]"
      >
        <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="ebMatteRim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3F3F52" />
              <stop offset="50%" stopColor="#1E1B2B" />
              <stop offset="100%" stopColor="#0E0D14" />
            </linearGradient>
            <radialGradient id="ebMatteCore" cx="38%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#21163A" />
              <stop offset="55%" stopColor="#100D18" />
              <stop offset="100%" stopColor="#060609" />
            </radialGradient>
            <linearGradient id="ebVioletBolt" x1="15%" y1="10%" x2="85%" y2="90%">
              <stop offset="0%" stopColor="#F5F3FF" />
              <stop offset="45%" stopColor="#C4B5FD" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
          {/* Machined gunmetal outer ring */}
          <circle cx="50" cy="50" r="46" fill="url(#ebMatteRim)" stroke="rgba(167,139,250,0.45)" strokeWidth="1.2" />
          {/* Matte obsidian inner face */}
          <circle cx="50" cy="50" r="40" fill="url(#ebMatteCore)" />
          {/* 4 segmented amethyst energy arcs */}
          <path
            d="M 36 17 A 35 35 0 0 1 64 17"
            fill="none"
            stroke={roundEnergy >= 1 ? '#EF4444' : 'rgba(239,68,68,0.22)'}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <path
            d="M 83 36 A 35 35 0 0 1 83 64"
            fill="none"
            stroke={roundEnergy >= 25 ? '#EF4444' : 'rgba(239,68,68,0.22)'}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <path
            d="M 64 83 A 35 35 0 0 1 36 83"
            fill="none"
            stroke={roundEnergy >= 50 ? '#EF4444' : 'rgba(239,68,68,0.22)'}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <path
            d="M 17 64 A 35 35 0 0 1 17 36"
            fill="none"
            stroke={roundEnergy >= 75 ? '#EF4444' : 'rgba(239,68,68,0.22)'}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          {/* Razor-sharp diagonal metallic lightning bolt */}
          <path
            d="M 62 24 L 35 50 L 48 50 L 38 76 L 66 46 L 53 46 Z"
            fill="url(#ebVioletBolt)"
            stroke="rgba(255,255,255,0.4)"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
        </svg>
        <span
          className={`absolute -top-0.5 -right-0.5 min-w-[20px] h-[20px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center border border-[#050507] tabular-nums ${
            roundEnergy > 0
              ? 'bg-red-600 text-white shadow-[0_0_12px_rgba(239,68,68,0.6)]'
              : 'bg-zinc-800 text-zinc-200 border-white/15'
          }`}
        >
          {roundEnergy}
        </span>
      </button>

      <EnergyBoostModal
        isOpen={energyBoostOpen}
        onClose={() => setEnergyBoostOpen(false)}
        onBetPlaced={triggerBetSuccessOverlay}
      />
    </div>
  );
};
