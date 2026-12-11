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
import { Ewi777Logo, CustomerServiceLogo } from '../components/BrandLogos';
import {
  WinGoBall,
  WinGoCountdownOverlay
} from '../components/WinGoAssets';
import {
  LotteryTradeDetailCard,
  buildLotteryOrderNumber,
  fallbackOrderTimestamp
} from '../components/LotteryTradeDetailCard';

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
        headerGrad: 'from-[#FFA852] to-[#FF9B3D]',
        solidBg: 'bg-[#FFA74F]',
        accentText: 'text-[#F97316]',
        buttonGrad: 'from-[#FFA852] to-[#FF9B3D]'
      };
    }
    return {
      label: 'Small',
      headerGrad: 'from-[#6BA6FF] to-[#5694F8]',
      solidBg: 'bg-[#6BA6FF]',
      accentText: 'text-[#3B82F6]',
      buttonGrad: 'from-[#6BA6FF] to-[#5694F8]'
    };
  }
  if (type === 'color') {
    if (valStr === 'green') {
      return {
        label: 'Green',
        headerGrad: 'from-emerald-500 to-green-600',
        solidBg: 'bg-emerald-600',
        accentText: 'text-emerald-600',
        buttonGrad: 'from-emerald-500 to-green-600'
      };
    }
    if (valStr === 'violet') {
      return {
        label: 'Violet',
        headerGrad: 'from-purple-600 to-violet-600',
        solidBg: 'bg-violet-600',
        accentText: 'text-violet-600',
        buttonGrad: 'from-purple-600 to-violet-600'
      };
    }
    return {
      label: 'Red',
      headerGrad: 'from-rose-500 to-red-600',
      solidBg: 'bg-rose-600',
      accentText: 'text-rose-600',
      buttonGrad: 'from-rose-500 to-red-600'
    };
  }

  const num = Number(value);
  if (num === 0) {
    return {
      label: 'Number 0',
      headerGrad: 'from-rose-500 via-red-500 to-violet-600',
      solidBg: 'bg-rose-600',
      accentText: 'text-rose-600',
      buttonGrad: 'from-rose-500 to-violet-600'
    };
  }
  if (num === 5) {
    return {
      label: 'Number 5',
      headerGrad: 'from-emerald-500 via-green-500 to-violet-600',
      solidBg: 'bg-emerald-600',
      accentText: 'text-emerald-600',
      buttonGrad: 'from-emerald-500 to-violet-600'
    };
  }
  if (num % 2 === 1) {
    return {
      label: `Number ${num}`,
      headerGrad: 'from-emerald-500 to-green-600',
      solidBg: 'bg-emerald-600',
      accentText: 'text-emerald-600',
      buttonGrad: 'from-emerald-500 to-green-600'
    };
  }
  return {
    label: `Number ${num}`,
    headerGrad: 'from-rose-500 to-red-600',
    solidBg: 'bg-rose-600',
    accentText: 'text-rose-600',
    buttonGrad: 'from-rose-500 to-red-600'
  };
}

function getChartBallClass(num: number): string {
  if (num === 0) {
    return 'bg-gradient-to-br from-rose-500 via-rose-500 to-violet-600 text-white shadow-xs';
  }
  if (num === 5) {
    return 'bg-gradient-to-br from-emerald-500 via-emerald-500 to-violet-600 text-white shadow-xs';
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
  const [showBetSuccessOverlay, setShowBetSuccessOverlay] = useState(false);
  const betSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tzOffset = adminSettings.timezoneOffsetMinutes ?? 360;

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
      setShowBetSuccessOverlay(true);
      if (betSuccessTimerRef.current) clearTimeout(betSuccessTimerRef.current);
      betSuccessTimerRef.current = setTimeout(() => {
        betSuccessTimerRef.current = null;
        setShowBetSuccessOverlay(false);
      }, 1800);
    }
  };

  const currentModeBets = useMemo(
    () => bets.filter((b) => b.mode === activeWingoMode),
    [bets, activeWingoMode]
  );

  const cappedHistoryResults = useMemo(() => historyResults.slice(0, 500), [historyResults]);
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
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-24">
      <div className="bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] px-4 pt-3 pb-8 text-white rounded-b-[2rem] shadow-md">
        <div className="relative flex items-center justify-between min-h-[62px] mb-4">
          <button
            type="button"
            onClick={() => goBack('home')}
            aria-label="Back"
            className="relative z-20 p-2 -ml-1.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          </button>

          <div className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center pointer-events-none">
            <Ewi777Logo height={40} logoUrl={adminSettings.appLogoUrl} />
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
                <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-cyan-300 text-[#0B2235] text-[9px] font-black flex items-center justify-center shadow-xs tabular-nums">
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
              className="w-7 h-7 rounded-full bg-white flex items-center justify-center shadow-xs hover:scale-105 active:scale-95 transition-transform"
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

        <div className="bg-white rounded-3xl p-5 text-slate-800 shadow-md border border-slate-200 classy-card-hover">
          <div className="flex items-center justify-center gap-2 mb-1">
            <span className="text-3xl font-black tracking-tight text-slate-900 tabular-nums">
              ৳{Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)).toFixed(2)}
            </span>
            <button
              type="button"
              onClick={() => syncWingoFromApi(activeWingoMode)}
              aria-label="Refresh wallet"
              className="text-slate-400 hover:text-[#0891B2] active:rotate-180 transition-transform"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
          <div className="text-center text-xs font-semibold text-slate-500 mb-3">
            {getTranslation(language, 'balance')}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                setActiveTab('wallet');
                window.location.hash = '#/wallet';
              }}
              className="py-3 min-h-[44px] rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-extrabold text-sm shadow-xs hover:brightness-105 active:scale-98 transition-all"
            >
              {getTranslation(language, 'withdraw')}
            </button>
            <button
              onClick={() => {
                setActiveTab('deposit');
                window.location.hash = '#/deposit';
              }}
              className="py-3 min-h-[44px] rounded-full bg-emerald-600 text-white font-extrabold text-sm shadow-xs hover:brightness-105 active:scale-98 transition-all"
            >
              {getTranslation(language, 'deposit')}
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 -mt-3 space-y-4">
        <div className="bg-white rounded-2xl p-1.5 shadow-xs border border-slate-200 grid grid-cols-4 gap-1.5">
          {(['30s', '1m', '3m', '5m'] as WinGoMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setActiveWingoMode(mode)}
              className={`py-2 min-h-[40px] px-1 rounded-xl text-xs font-black text-center transition-all ${
                activeWingoMode === mode
                  ? 'bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white shadow-xs scale-102'
                  : 'text-slate-600 hover:bg-cyan-50'
              }`}
            >
              {mode === '30s' ? '30 Sec' : mode === '1m' ? '1 Min' : mode === '3m' ? '3 Min' : '5 Min'}
            </button>
          ))}
        </div>

        <div className="bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] rounded-3xl p-5 text-white shadow-md relative overflow-hidden">
          <div className="relative z-10 flex items-center justify-between pb-3 border-b border-white/20">
            <div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowRulesModal(true)}
                  className="px-3 py-1 rounded-full border border-white/40 text-[11px] font-bold flex items-center gap-1 active:scale-95 hover:bg-white/10 transition-colors"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>How to play</span>
                </button>
              </div>
              <div className="text-xs font-black text-white/95 mt-2 flex items-center gap-2">
                <div className="flex flex-col">
                  <span>WinGo {activeWingoMode}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 w-fit mt-0.5">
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
              <div className="text-[10px] uppercase font-bold text-cyan-100 tracking-wider mb-1 flex items-center justify-end gap-1">
                <Clock className="w-3 h-3" />
                <span>{getTranslation(language, 'timeRemaining')}</span>
              </div>
              <div className="flex items-center gap-1 tabular-nums">
                <span className="w-7 h-8 rounded-lg bg-white text-slate-900 font-mono font-black text-lg flex items-center justify-center shadow-xs">
                  {minStr[0]}
                </span>
                <span className="w-7 h-8 rounded-lg bg-white text-slate-900 font-mono font-black text-lg flex items-center justify-center shadow-xs">
                  {minStr[1]}
                </span>
                <span className="font-mono font-black text-xl px-0.5">:</span>
                <span
                  className={`w-7 h-8 rounded-lg bg-white font-mono font-black text-lg flex items-center justify-center shadow-xs ${
                    isBetLocked ? 'text-rose-600 animate-pulse' : 'text-slate-900'
                  }`}
                >
                  {secStr[0]}
                </span>
                <span
                  className={`w-7 h-8 rounded-lg bg-white font-mono font-black text-lg flex items-center justify-center shadow-xs ${
                    isBetLocked ? 'text-rose-600 animate-pulse' : 'text-slate-900'
                  }`}
                >
                  {secStr[1]}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-cyan-100 font-semibold">{getTranslation(language, 'period')}</span>
              <span className="font-mono font-extrabold tracking-wider tabular-nums">{currentPeriod}</span>
            </div>

            {historyResults.length > 0 && (
              <div className="flex items-center justify-between bg-white/15 rounded-2xl px-3 py-1.5 border border-white/15">
                <span className="text-[10px] font-bold text-cyan-100">{getTranslation(language, 'latestResults')}</span>
                <div className="flex items-center gap-1.5">
                  {historyResults.slice(0, 5).map((r) => (
                    <div key={r.periodNumber} title={`Period ${r.periodNumber}`}>
                      <WinGoBall number={r.number} size="xs" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {bets.filter((b) => b.periodNumber === currentPeriod && b.mode === activeWingoMode && b.status === 'pending').length > 0 && (
            <div className="mt-2.5 p-2.5 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-between text-xs border border-white/30 animate-pulse">
              <span className="font-bold text-cyan-100 flex items-center gap-1.5 text-[11px]">
                Active on Period {currentPeriod.slice(-5)}:
              </span>
              <span className="font-mono font-black text-white text-[11px]">
                {bets
                  .filter((b) => b.periodNumber === currentPeriod && b.mode === activeWingoMode && b.status === 'pending')
                  .map((b) => `${b.value.toString().toUpperCase()} (৳${b.totalAmount})`)
                  .join(' • ')}
              </span>
            </div>
          )}
        </div>

        <div className="relative space-y-4">
          <WinGoCountdownOverlay seconds={timeRemaining} />

          {showBetSuccessOverlay && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
              <div className="px-6 py-3 rounded-2xl bg-slate-900/85 backdrop-blur-xs text-white font-extrabold text-sm shadow-2xl tracking-wide animate-sheet-up">
                {getTranslation(language, 'betSuccessful')}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => handleOpenBet('color', 'green')}
              disabled={isBetLocked}
              className="py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 text-white font-black text-sm shadow-md active:scale-95 transition-all disabled:opacity-50"
            >
              {getTranslation(language, 'green')} (1.89X)
            </button>
            <button
              onClick={() => handleOpenBet('color', 'violet')}
              disabled={isBetLocked}
              className="py-3.5 rounded-2xl bg-gradient-to-r from-purple-500 to-violet-600 text-white font-black text-sm shadow-md active:scale-95 transition-all disabled:opacity-50"
            >
              {getTranslation(language, 'violet')} (4.5X)
            </button>
            <button
              onClick={() => handleOpenBet('color', 'red')}
              disabled={isBetLocked}
              className="py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-red-600 text-white font-black text-sm shadow-md active:scale-95 transition-all disabled:opacity-50"
            >
              {getTranslation(language, 'red')} (1.89X)
            </button>
          </div>

          <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 px-1 gap-2">
              <span>{getTranslation(language, 'selectNumber')}</span>
              <span className="text-[10px] text-slate-500 text-right">{getTranslation(language, 'upTo4NumbersRule')}</span>
            </div>
            <div className="grid grid-cols-5 gap-2.5 place-items-center">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <button
                  key={n}
                  onClick={() => handleOpenBet('number', n)}
                  disabled={isBetLocked}
                  aria-label={`Bet on number ${n}`}
                  className="flex items-center justify-center p-0.5 rounded-full active:scale-90 hover:scale-105 transition-transform disabled:opacity-50"
                >
                  <WinGoBall number={n} size="md" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex rounded-full overflow-hidden shadow-md">
            <button
              type="button"
              onClick={() => handleOpenBet('size', 'big')}
              disabled={isBetLocked}
              className="flex-1 py-3.5 min-h-[46px] px-3 bg-gradient-to-r from-[#FFA852] to-[#FF9B3D] text-white font-black text-sm tracking-wide whitespace-nowrap active:brightness-95 transition-all disabled:opacity-50"
            >
              {getTranslation(language, 'big')} (5-9) 1.89X
            </button>
            <button
              type="button"
              onClick={() => handleOpenBet('size', 'small')}
              disabled={isBetLocked}
              className="flex-1 py-3.5 min-h-[46px] px-3 bg-gradient-to-r from-[#6BA6FF] to-[#5694F8] text-white font-black text-sm tracking-wide whitespace-nowrap active:brightness-95 transition-all disabled:opacity-50"
            >
              {getTranslation(language, 'small')} (0-4) 1.89X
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
                className={`py-2.5 px-2 rounded-xl text-xs font-black text-center transition-all border ${
                  activeHistoryTab === tab.id
                    ? 'bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white border-transparent shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-cyan-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-3xl shadow-xs border border-slate-200 overflow-hidden">
            {activeHistoryTab === 'game' ? (
              <div className="p-4 space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-100 text-[11px]">
                        <th className="pb-2 font-bold">Period</th>
                        <th className="pb-2 font-bold text-center">Number</th>
                        <th className="pb-2 font-bold text-center">Big Small</th>
                        <th className="pb-2 font-bold text-right">Color</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {paginatedResults.map((res) => (
                        <tr key={res.periodNumber} className="hover:bg-cyan-50/40">
                          <td className="py-2.5 text-slate-700 font-semibold text-[11px]">
                            {res.periodNumber}
                          </td>
                          <td className="py-2.5 text-center">
                            <div className="inline-flex items-center justify-center">
                              <WinGoBall number={res.number} size="sm" />
                            </div>
                          </td>
                          <td className="py-2.5 text-center">
                            <span
                              className={`font-black capitalize text-[11px] ${
                                res.size === 'big' ? 'text-[#F97316]' : 'text-[#3B82F6]'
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
                                <span className="w-3 h-3 rounded-full bg-violet-500" />
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {cappedHistoryResults.length > WINGO_PAGE_SIZE && (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <button
                      type="button"
                      disabled={safeHistoryPage <= 1}
                      onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                      className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-cyan-50 border border-slate-200 text-slate-700 flex items-center justify-center disabled:opacity-40 active:scale-95"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-mono font-bold text-slate-600 text-[11px] tabular-nums">
                      {safeHistoryPage} / {totalHistoryPages} ({cappedHistoryResults.length} results)
                    </span>
                    <button
                      type="button"
                      disabled={safeHistoryPage >= totalHistoryPages}
                      onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
                      className="w-9 h-9 rounded-xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white flex items-center justify-center disabled:opacity-40 active:scale-95"
                      aria-label="Next page"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ) : activeHistoryTab === 'chart' ? (
              <div>
                {/* Chart Top Header */}
                <div className="bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white px-4 py-3 flex items-center text-xs font-black">
                  <div className="w-[34%] text-left">Period</div>
                  <div className="flex-1 text-center">Number</div>
                </div>

                {/* Statistic (last 100 Periods) */}
                <div className="px-3.5 py-3 border-b border-slate-100 bg-[#F8FAFC]/70 space-y-2 text-[11px]">
                  <div className="flex items-center">
                    <span className="w-[34%] font-bold text-slate-800">Statistic</span>
                    <span className="flex-1 font-bold text-slate-700">(last {Math.min(100, cappedHistoryResults.length)} Periods)</span>
                  </div>

                  {/* Winning Numbers 0-9 */}
                  <div className="flex items-center">
                    <span className="w-[34%] text-slate-600 font-semibold pr-1 leading-tight">Winning Numbers</span>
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
                    <span className="w-[34%] text-slate-500 font-medium pr-1">Missing</span>
                    <div className="flex-1 grid grid-cols-10 gap-0.5 text-center font-mono text-slate-500 text-[10.5px] tabular-nums">
                      {chartStats100.map((st) => (
                        <span key={`ms_${st.digit}`}>{st.missing}</span>
                      ))}
                    </div>
                  </div>

                  {/* Avg missing */}
                  <div className="flex items-center">
                    <span className="w-[34%] text-slate-500 font-medium pr-1">Avg missing</span>
                    <div className="flex-1 grid grid-cols-10 gap-0.5 text-center font-mono text-slate-500 text-[10.5px] tabular-nums">
                      {chartStats100.map((st) => (
                        <span key={`am_${st.digit}`}>{st.avgMissing}</span>
                      ))}
                    </div>
                  </div>

                  {/* Frequency */}
                  <div className="flex items-center">
                    <span className="w-[34%] text-slate-500 font-medium pr-1">Frequency</span>
                    <div className="flex-1 grid grid-cols-10 gap-0.5 text-center font-mono text-slate-600 font-bold text-[10.5px] tabular-nums">
                      {chartStats100.map((st) => (
                        <span key={`fr_${st.digit}`}>{st.frequency}</span>
                      ))}
                    </div>
                  </div>

                  {/* Max consecutive */}
                  <div className="flex items-center">
                    <span className="w-[34%] text-slate-500 font-medium pr-1">Max consecutive</span>
                    <div className="flex-1 grid grid-cols-10 gap-0.5 text-center font-mono text-slate-500 text-[10.5px] tabular-nums">
                      {chartStats100.map((st) => (
                        <span key={`mc_${st.digit}`}>{st.maxConsecutive}</span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Trend Matrix Rows + Red SVG Connecting Polyline */}
                <div className="px-3.5 divide-y divide-slate-100">
                  {paginatedResults.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      Waiting for WinGo rounds to populate the live trend chart.
                    </div>
                  ) : (
                    <div className="relative">
                      <div className="flex items-stretch">
                        {/* Left Period Column */}
                        <div className="w-[34%] divide-y divide-slate-100">
                          {paginatedResults.map((row) => (
                            <div
                              key={`cp_${row.periodNumber}`}
                              style={{ height: WINGO_CHART_ROW_HEIGHT }}
                              className="flex items-center font-mono text-[10.5px] font-bold text-slate-700 tabular-nums pr-1.5 truncate"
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

                          <div className="divide-y divide-slate-100">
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
                                            : 'border border-slate-200 bg-white text-slate-400'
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
                        <div className="w-7 flex flex-col divide-y divide-slate-100">
                          {paginatedResults.map((row) => {
                            const isBig = row.size === 'big';
                            return (
                              <div
                                key={`cb_${row.periodNumber}`}
                                style={{ height: WINGO_CHART_ROW_HEIGHT }}
                                className="flex items-center justify-end"
                              >
                                <span
                                  className={`w-5 h-5 rounded-full text-white text-[10px] font-black flex items-center justify-center shadow-2xs ${
                                    isBig ? 'bg-[#FFA74F]' : 'bg-[#6BA6FF]'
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
                  <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-[#F8FAFC]/60 text-xs">
                    <button
                      type="button"
                      disabled={safeHistoryPage <= 1}
                      onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                      className="w-9 h-9 rounded-xl bg-white hover:bg-cyan-50 border border-slate-200 text-slate-700 flex items-center justify-center disabled:opacity-40 active:scale-95"
                      aria-label="Previous chart page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-mono font-bold text-slate-600 text-[11px] tabular-nums">
                      {safeHistoryPage} / {totalHistoryPages} ({cappedHistoryResults.length} results)
                    </span>
                    <button
                      type="button"
                      disabled={safeHistoryPage >= totalHistoryPages}
                      onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
                      className="w-9 h-9 rounded-xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white flex items-center justify-center disabled:opacity-40 active:scale-95"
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
                  <div className="text-center py-7 text-xs text-slate-500">
                    <div className="w-10 h-10 rounded-2xl bg-cyan-50 text-[#0891B2] flex items-center justify-center mx-auto mb-2">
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
            className="bg-white rounded-t-[1.75rem] w-full max-w-md shadow-2xl overflow-hidden animate-sheet-up"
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
              <div className="bg-white text-slate-900 rounded-xl py-2 px-4 font-black text-sm shadow-xs max-w-[88%] mx-auto">
                Select {slipTheme.label}
              </div>
            </div>

            <div className="px-5 pt-3 pb-4 space-y-4">
              {/* Balance Unit Chips */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-800">Balance</span>
                <div className="flex items-center gap-1.5">
                  {[1, 10, 100, 1000].map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setBaseUnit(unit)}
                      className={`min-w-[42px] px-2.5 py-1.5 rounded-lg text-xs font-black transition-all tabular-nums ${
                        baseUnit === unit
                          ? `${slipTheme.solidBg} text-white shadow-xs`
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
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
                  <span className="text-sm font-bold text-slate-800 block">Quantity</span>
                  <span className="text-[10px] font-semibold text-slate-400">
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
                    className="w-20 h-8 rounded-lg bg-slate-50 border border-slate-200 text-center text-sm font-black text-slate-900 focus:outline-none focus:border-[#0891B2] tabular-nums"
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
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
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
                      : 'bg-slate-100 border border-slate-300 text-transparent'
                  }`}
                  aria-label="Agree to pre-sale rules"
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </button>
                <span className="text-xs font-medium text-slate-500">I agree</span>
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
            <div className="grid grid-cols-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setBetModalOpen(false)}
                className="py-3.5 bg-slate-50 hover:bg-slate-100 text-slate-600 font-bold text-sm transition-colors"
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
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full space-y-3 shadow-2xl border border-slate-200">
            <h3 className="font-black text-base text-slate-900">《Pre-sale rules》</h3>
            <div className="text-xs text-slate-600 space-y-2 leading-relaxed max-h-60 overflow-y-auto">
              <p>In order to protect the legitimate rights and interests of users participating in the pre-sale and maintain normal market operation, orders placed within a valid period cannot be canceled once confirmed.</p>
              <p>When you place a WinGo contract, the service fee is automatically factored into the payout multiplier (1.89X / 4.5X / 9X). Opposing hedged bets in the same round follow the platform 3X fair-play turnover rule.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowPresaleRulesModal(false)}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-bold text-xs"
            >
              I Know
            </button>
          </div>
        </div>
      )}

      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full space-y-3 shadow-2xl border border-slate-200">
            <h3 className="font-extrabold text-base text-slate-900">{getTranslation(language, 'winGoGameRules')}</h3>
            <div className="text-xs text-slate-600 space-y-2 leading-relaxed max-h-60 overflow-y-auto">
              <p>• <strong>Green:</strong> If the result is 1, 3, 7, 9, you win 1.89X. If the result is 5, you win 1.5X.</p>
              <p>• <strong>Red:</strong> If the result is 2, 4, 6, 8, you win 1.89X. If the result is 0, you win 1.5X.</p>
              <p>• <strong>Violet:</strong> If the result is 0 or 5, you win 4.5X.</p>
              <p>• <strong>Numbers (0-9):</strong> Guess the exact winning digit for 9X payout.</p>
              <p>• <strong>Big (5-9) / Small (0-4):</strong> 1.89X payout.</p>
              <p>• <strong>Fair Play Policy:</strong> Opposing bets (Big+Small, Red+Green, or 5+ numbers in one round) automatically apply a 3X turnover requirement (details sent to Notifications).</p>
            </div>
            <button
              onClick={() => setShowRulesModal(false)}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-bold text-xs"
            >
              {getTranslation(language, 'understood')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
