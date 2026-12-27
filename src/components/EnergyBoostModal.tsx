import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Zap,
  HelpCircle,
  X,
  Trophy,
  Shuffle,
  RotateCcw,
  Flame,
  Snowflake,
  RefreshCw,
  Minus,
  Plus,
  Check,
  Lock
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { WinGoBall } from './WinGoAssets';
import {
  EnergyPanelData,
  MODE_TO_GAME_CODE,
  computeLocalEnergyPanel
} from '../utils/energyBoost';
import { apiUrl } from '../utils/phoneAndApi';

interface EnergyBoostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBetPlaced?: () => void;
}

type QuickBetKind = 'random5' | 'repeat' | 'hot3' | 'cold3' | 'single';

interface QuickBetDraft {
  kind: QuickBetKind;
  numbers: number[];
}

function getModeLabel(mode: string): string {
  if (mode === '30s') return 'WinGo 30sec';
  if (mode === '1m') return 'WinGo 1min';
  if (mode === '3m') return 'WinGo 3min';
  return 'WinGo 5min';
}

function pickRandomUnbetDigits(unbetPool: number[], maxCount: number): number[] {
  const arr = [...unbetPool];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr.slice(0, maxCount).sort((a, b) => a - b);
}

export const EnergyBoostModal: React.FC<EnergyBoostModalProps> = ({
  isOpen,
  onClose,
  onBetPlaced
}) => {
  const {
    user,
    activeWingoMode,
    currentPeriod,
    timeRemaining,
    bets,
    globalWingoBets,
    placeEnergyBoostBatch,
    showToast
  } = useApp();

  const [serverPanel, setServerPanel] = useState<EnergyPanelData | null>(null);
  const [jackpotIdx, setJackpotIdx] = useState<number>(0);
  const [showEnergyRules, setShowEnergyRules] = useState<boolean>(false);
  const [showPresaleRules, setShowPresaleRules] = useState<boolean>(false);
  const [quickBet, setQuickBet] = useState<QuickBetDraft | null>(null);
  const [baseUnit, setBaseUnit] = useState<number>(1);
  const [quantityInput, setQuantityInput] = useState<string>('1');
  const [agreedPresale, setAgreedPresale] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [nextSyncSec, setNextSyncSec] = useState<number>(5);
  const timeRemainingRef = useRef<number>(timeRemaining);

  useEffect(() => {
    timeRemainingRef.current = timeRemaining;
  }, [timeRemaining]);

  const localPanel = useMemo(
    () =>
      computeLocalEnergyPanel({
        mode: activeWingoMode,
        periodNumber: currentPeriod,
        timeRemaining,
        userBets: bets,
        allRoundNumberBets: globalWingoBets
      }),
    [activeWingoMode, currentPeriod, timeRemaining, bets, globalWingoBets]
  );

  // Merge live server panel with instantaneous local energy so UI never flickers
  const panel: EnergyPanelData = useMemo(() => {
    if (
      serverPanel &&
      serverPanel.mode === activeWingoMode &&
      serverPanel.periodNumber === currentPeriod
    ) {
      return {
        ...serverPanel,
        timeRemaining: localPanel.timeRemaining,
        isLocked: localPanel.isLocked,
        isFinalBoost: localPanel.isFinalBoost,
        userEnergy: Math.max(serverPanel.userEnergy, localPanel.userEnergy)
      };
    }
    return localPanel;
  }, [serverPanel, localPanel, activeWingoMode, currentPeriod]);

  const fetchEnergyPanel = useCallback(async () => {
    if (!isOpen || !currentPeriod) return;
    try {
      const params = new URLSearchParams({
        gameCode: MODE_TO_GAME_CODE[activeWingoMode] || 'WinGo_30S',
        mode: activeWingoMode,
        period: currentPeriod,
        timeRemaining: String(timeRemainingRef.current),
        userId: user.id || ''
      });
      const resp = await fetch(apiUrl(`/api/energy/panel?${params.toString()}`));
      if (!resp.ok) return;
      const json = await resp.json();
      if (json && (json.ok || json.success) && json.data) {
        setServerPanel(json.data as EnergyPanelData);
        setNextSyncSec(5);
      }
    } catch {
      // Fallback transparently to synchronized local panel
    }
  }, [isOpen, activeWingoMode, currentPeriod, user.id]);

  useEffect(() => {
    if (!isOpen) {
      setQuickBet(null);
      setShowEnergyRules(false);
      setShowPresaleRules(false);
      setNextSyncSec(5);
      return;
    }
    fetchEnergyPanel();
    setNextSyncSec(5);
    const pollTimer = setInterval(fetchEnergyPanel, 5000);
    const tickTimer = setInterval(() => {
      setNextSyncSec((prev) => (prev <= 1 ? 5 : prev - 1));
    }, 1000);
    return () => {
      clearInterval(pollTimer);
      clearInterval(tickTimer);
    };
  }, [isOpen, activeWingoMode, currentPeriod, fetchEnergyPanel]);

  useEffect(() => {
    if (!isOpen) return;
    const rotator = setInterval(() => {
      setJackpotIdx((prev) => prev + 1);
    }, 3200);
    return () => clearInterval(rotator);
  }, [isOpen]);

  // Close quick-bet sheet automatically in final 5 seconds
  useEffect(() => {
    if (panel.isLocked && quickBet) {
      setQuickBet(null);
    }
  }, [panel.isLocked, quickBet]);

  const currentRoundBetDigits = useMemo(() => {
    const set = new Set<number>();
    bets.forEach((b) => {
      if (b.periodNumber === currentPeriod && b.mode === activeWingoMode && b.type === 'number') {
        const d = Number(b.value);
        if (Number.isInteger(d) && d >= 0 && d <= 9) set.add(d);
      }
    });
    return set;
  }, [bets, currentPeriod, activeWingoMode]);

  const unbetDigits = useMemo(
    () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !currentRoundBetDigits.has(d)),
    [currentRoundBetDigits]
  );

  // User's most recent previous round's number bets for "Repeat"
  const previousRoundDigits = useMemo(() => {
    const priorNumberBets = bets.filter(
      (b) => b.mode === activeWingoMode && b.type === 'number' && b.periodNumber !== currentPeriod
    );
    if (priorNumberBets.length === 0) return [];
    const targetPeriod = priorNumberBets[0].periodNumber;
    const uniq = new Set<number>();
    priorNumberBets.forEach((b) => {
      if (b.periodNumber === targetPeriod) {
        const d = Number(b.value);
        if (Number.isInteger(d) && d >= 0 && d <= 9) uniq.add(d);
      }
    });
    return Array.from(uniq).sort((a, b) => a - b);
  }, [bets, activeWingoMode, currentPeriod]);

  if (!isOpen) return null;

  const openQuickBet = (kind: QuickBetKind, numbers: number[]) => {
    if (panel.isLocked) {
      showToast('Ranking is locked in the final 5 seconds!');
      return;
    }
    if (numbers.length === 0) {
      showToast(
        kind === 'random5'
          ? 'All 10 numbers already have bets this round'
          : kind === 'repeat'
          ? 'No previous round number bets found to repeat'
          : 'Select at least 1 number'
      );
      return;
    }
    setBaseUnit(1);
    setQuantityInput('1');
    setAgreedPresale(true);
    setQuickBet({ kind, numbers });
  };

  const handleRandom5 = () => {
    const picked = pickRandomUnbetDigits(unbetDigits, 5);
    openQuickBet('random5', picked);
  };

  const handleRepeat = () => {
    openQuickBet('repeat', previousRoundDigits);
  };

  const handleHot3 = () => {
    openQuickBet('hot3', [...panel.hot3]);
  };

  const handleCold3 = () => {
    openQuickBet('cold3', [...panel.cold3]);
  };

  const handleRerollQuickBet = () => {
    if (!quickBet) return;
    if (quickBet.kind === 'random5') {
      const fresh = pickRandomUnbetDigits(unbetDigits, 5);
      if (fresh.length === 0) {
        showToast('All 10 numbers already have bets this round');
        return;
      }
      setQuickBet({ kind: 'random5', numbers: fresh });
    } else if (quickBet.kind === 'hot3') {
      setQuickBet({ kind: 'hot3', numbers: [...panel.hot3] });
    } else if (quickBet.kind === 'cold3') {
      setQuickBet({ kind: 'cold3', numbers: [...panel.cold3] });
    } else if (quickBet.kind === 'repeat') {
      setQuickBet({ kind: 'repeat', numbers: [...previousRoundDigits] });
    } else if (quickBet.kind === 'single') {
      const currentSingle = quickBet.numbers[0];
      const nextDigit = currentSingle !== undefined ? (currentSingle + 1) % 10 : panel.hot3[0] ?? 0;
      setQuickBet({ kind: 'single', numbers: [nextDigit] });
    }
  };

  const handleRemoveQuickNum = (digit: number) => {
    if (!quickBet) return;
    setQuickBet({
      ...quickBet,
      numbers: quickBet.numbers.filter((n) => n !== digit)
    });
  };

  const parsedQty = Math.max(0, Number(quantityInput) || 0);
  const selectedCount = quickBet?.numbers.length || 0;
  const singleNumberCost = baseUnit * parsedQty;
  const totalQuickCost = singleNumberCost * selectedCount;
  const availableBalance = Math.max(0, (user.balance || 0) - (user.lockedBalance || 0));

  const handleConfirmQuickBet = () => {
    if (!quickBet || quickBet.numbers.length === 0) {
      showToast('Please keep at least 1 number selected');
      return;
    }
    if (panel.isLocked) {
      showToast('Ranking is locked for the final 5 seconds!');
      setQuickBet(null);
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
    setIsSubmitting(true);
    const res = placeEnergyBoostBatch(activeWingoMode, quickBet.numbers, baseUnit, parsedQty);
    setIsSubmitting(false);
    if (res.success) {
      setQuickBet(null);
      fetchEnergyPanel();
      onBetPlaced?.();
    }
  };

  const currentJackpot =
    panel.jackpotFeed.length > 0
      ? panel.jackpotFeed[jackpotIdx % panel.jackpotFeed.length]
      : { maskedUser: 'YA0Q****WZU', amount: 18618 };

  const row1Digits = panel.digits.slice(0, 5);
  const row2Digits = panel.digits.slice(5, 10);
  const maxShare = Math.max(15, ...panel.digits.map((d) => d.sharePct));

  const renderDigitCard = (item: EnergyPanelData['digits'][number]) => {
    const isTop1 = item.rank === 1;
    const isTop2 = item.rank === 2;
    const isTop3 = item.rank === 3;
    const hasMyBet = currentRoundBetDigits.has(item.digit);
    const barWidth = Math.max(14, Math.min(100, Math.round((item.sharePct / maxShare) * 100)));

    const rankTextClass = isTop1
      ? 'bg-violet-600 text-white'
      : isTop2
      ? 'bg-zinc-600 text-white'
      : isTop3
      ? 'bg-purple-900/80 text-purple-200 border border-purple-500/35'
      : 'bg-white/[0.06] text-zinc-400';

    const cardSurfaceClass = isTop1
      ? 'border-violet-500/70 bg-gradient-to-b from-[#21153B] to-[#0B0A12] shadow-[0_0_18px_rgba(139,92,246,0.2)]'
      : isTop2
      ? 'border-zinc-500/45 bg-gradient-to-b from-[#1A1A24] to-[#0B0B10]'
      : isTop3
      ? 'border-purple-500/35 bg-gradient-to-b from-[#181126] to-[#0B0A10]'
      : hasMyBet
      ? 'border-violet-500/50 bg-[#140F22]'
      : 'border-white/[0.08] bg-[#0D0D12]';

    const barFill = isTop1
      ? '#A855F7'
      : isTop2
      ? '#A1A1AA'
      : isTop3
      ? '#9333EA'
      : '#3F3F46';

    return (
      <button
        key={item.digit}
        type="button"
        disabled={panel.isLocked}
        onClick={() => openQuickBet('single', [item.digit])}
        className={`relative rounded-2xl border px-1.5 pt-2 pb-2 flex flex-col items-center justify-between transition-all active:scale-95 hover:border-[#8B5CF6] disabled:opacity-75 ${cardSurfaceClass}`}
      >
        {/* Clean centered Rank indicator (no arrow/delta clutter) */}
        <span
          className={`px-2 py-0.5 rounded-md text-[10px] font-black leading-none tabular-nums mb-1.5 ${rankTextClass}`}
        >
          #{item.rank}
        </span>

        {/* Glossy Ball */}
        <div className="relative my-0.5">
          <WinGoBall number={item.digit} size="sm" />
          {hasMyBet && (
            <span
              title="Active bet"
              className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#8B5CF6] border-2 border-[#08080C] flex items-center justify-center"
            >
              <Check className="w-1.5 h-1.5 text-white stroke-[4]" />
            </span>
          )}
        </div>

        {/* Share Percentage + micro progress bar */}
        <span className="mt-1.5 text-[11px] font-black text-white tabular-nums leading-none">
          {item.sharePct}%
        </span>
        <div className="w-full mt-1.5 h-1 rounded-full bg-white/10 overflow-hidden">
          <svg viewBox="0 0 100 4" preserveAspectRatio="none" className="w-full h-full block">
            <rect x="0" y="0" width={barWidth} height="4" rx="2" fill={barFill} />
          </svg>
        </div>
      </button>
    );
  };

  const quickTitle =
    quickBet?.kind === 'random5'
      ? `${selectedCount} numbers selected`
      : quickBet?.kind === 'repeat'
      ? 'Repeat previous round'
      : quickBet?.kind === 'hot3'
      ? 'Hot 3 selection'
      : quickBet?.kind === 'cold3'
      ? 'Cold 3 selection'
      : `Number ${quickBet?.numbers[0] ?? ''}`;

  const quickSubtitle =
    quickBet?.kind === 'random5'
      ? `${getModeLabel(activeWingoMode)} · random from unbet numbers`
      : quickBet?.kind === 'repeat'
      ? `${getModeLabel(activeWingoMode)} · your last round picks`
      : quickBet?.kind === 'hot3' || quickBet?.kind === 'cold3'
      ? 'Synced from current energy ranking'
      : (() => {
          const d = quickBet?.numbers[0];
          const info = panel.digits.find((x) => x.digit === d);
          return info
            ? `${getModeLabel(activeWingoMode)} · Rank #${info.rank} · ${info.sharePct}% share`
            : getModeLabel(activeWingoMode);
        })();

  const energyPct = Math.min(100, Math.max(0, panel.userEnergy));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#050507]/70 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-[#050507] rounded-t-[2rem] sm:rounded-[2rem] shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden max-h-[92vh] flex flex-col animate-sheet-up border border-[#8B5CF6]/25"
      >
        {/* Obsidian Indigo & Champagne Gold Header */}
        <div className="bg-gradient-to-br from-[#08080C] via-[#101018] to-[#1B1330] px-4 pt-3.5 pb-4 text-white flex-shrink-0 border-b border-[#8B5CF6]/25">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center shadow-[0_4px_14px_rgba(139,92,246,0.35)] flex-shrink-0">
                <Zap className="w-4.5 h-4.5 text-white fill-white" />
              </div>
              <div className="min-w-0">
                <h3 className="font-black text-[15px] tracking-tight leading-none text-white">
                  Energy Boost
                </h3>
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 font-medium mt-1 tabular-nums">
                  <span>{getModeLabel(activeWingoMode)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">#{currentPeriod.slice(-8)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => setShowEnergyRules(true)}
                aria-label="Energy Boost Rules"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/18 border border-white/10 flex items-center justify-center transition-colors"
              >
                <HelpCircle className="w-4 h-4 text-[#8B5CF6]" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Energy Boost"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/18 border border-white/10 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>

          {/* Integrated Energy Gauge inside Header */}
          <div className="mt-3.5 rounded-2xl bg-white/7 border border-white/10 p-3 space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-[#8B5CF6] tabular-nums leading-none">
                  {panel.userEnergy}
                </span>
                <span className="text-[11px] font-semibold text-zinc-400">
                  / {panel.maxEnergy} round energy
                </span>
              </div>
              <span className="text-[10px] font-semibold text-zinc-400 whitespace-nowrap">
                1st bet +10 · ৳50 +1
              </span>
            </div>

            {/* Smooth Gold Gauge */}
            <svg
              viewBox="0 0 100 5"
              preserveAspectRatio="none"
              className="w-full h-2 rounded-full overflow-hidden block"
              aria-label={`Round energy ${panel.userEnergy} of ${panel.maxEnergy}`}
            >
              <defs>
                <linearGradient id="ebGoldGauge" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#D99B16" />
                  <stop offset="55%" stopColor="#8B5CF6" />
                  <stop offset="100%" stopColor="#FFE184" />
                </linearGradient>
              </defs>
              <rect x="0" y="0" width="100" height="5" rx="2.5" fill="rgba(255,255,255,0.14)" />
              {energyPct > 0 && (
                <rect
                  x="0"
                  y="0"
                  width={Math.max(4, energyPct)}
                  height="5"
                  rx="2.5"
                  fill="url(#ebGoldGauge)"
                />
              )}
            </svg>

            {/* Status Strip */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                {panel.isLocked ? (
                  <Lock className="w-3.5 h-3.5 text-[#8B5CF6] flex-shrink-0" />
                ) : panel.isFinalBoost ? (
                  <Flame className="w-3.5 h-3.5 text-orange-400 flex-shrink-0" />
                ) : (
                  <Zap className="w-3.5 h-3.5 text-[#8B5CF6] flex-shrink-0" />
                )}
                <p className="text-[11px] font-semibold text-white/90 truncate">
                  {panel.isLocked
                    ? panel.userEnergy > 0
                      ? `Locked · ${panel.userEnergy} energy awaiting draw`
                      : 'Ranking locked · no energy this round'
                    : panel.isFinalBoost
                    ? 'Final boost window · locks at 5s'
                    : panel.userEnergy > 0
                    ? 'Boost unlocked · Top 3 pays extra bonus'
                    : 'Bet on any number to unlock boosting'}
                </p>
              </div>
              <span
                className={`text-xs font-black tabular-nums px-2 py-0.5 rounded-lg flex-shrink-0 ${
                  panel.isLocked
                    ? 'bg-[#8B5CF6] text-white'
                    : panel.isFinalBoost
                    ? 'bg-orange-500 text-white'
                    : 'bg-white/15 text-[#8B5CF6]'
                }`}
              >
                {panel.isLocked ? 'Locked' : `${panel.timeRemaining}s`}
              </span>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-3.5 py-3.5 space-y-3">
          {/* Energy Ranking (0-9 Grid + Strategy Action Row) */}
          <div className="bg-[#111118] rounded-2xl p-3.5 border border-purple-500/25 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h4 className="text-xs font-black text-white tracking-tight">
                Live Energy Numbers
              </h4>
              <span className="text-[10px] font-semibold text-fuchsia-300 tabular-nums">
                {panel.source === 'upstream' ? 'Live API' : 'Synced'} · next in {nextSyncSec}s
              </span>
            </div>

            {/* Live Top 3 Numbers from Energy Boost API (refreshed every 5s) */}
            <div className="grid grid-cols-3 gap-2 p-2 rounded-xl bg-[#0B0A11] border border-purple-500/25">
              {panel.hot3.slice(0, 3).map((digit, idx) => {
                const info = panel.digits.find((d) => d.digit === digit);
                return (
                  <button
                    key={`live_top_${digit}_${idx}`}
                    type="button"
                    disabled={panel.isLocked}
                    onClick={() => openQuickBet('single', [digit])}
                    className={`rounded-xl py-2 px-1.5 flex items-center justify-center gap-1.5 border transition-all active:scale-95 ${
                      idx === 0
                        ? 'bg-gradient-to-b from-[#2A1647] to-[#130D20] border-fuchsia-400/50 shadow-[0_0_16px_rgba(192,38,211,0.22)]'
                        : 'bg-[#14131E] border-white/[0.08] hover:border-purple-400/45'
                    }`}
                  >
                    <WinGoBall number={digit} size="xs" />
                    <div className="text-left leading-none">
                      <div className="text-[9px] font-bold text-fuchsia-300">#{idx + 1}</div>
                      <div className="text-[11px] font-black text-white tabular-nums mt-0.5">
                        {info ? `${info.sharePct}%` : '--'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Digits 0 - 4 */}
            <div className="grid grid-cols-5 gap-1.5">{row1Digits.map(renderDigitCard)}</div>

            {/* Quick Strategy Actions: Random 5 | Repeat | Hot 3 | Cold 3 */}
            <div className="grid grid-cols-4 gap-1.5 py-0.5">
              <button
                type="button"
                disabled={panel.isLocked}
                onClick={handleRandom5}
                className="min-h-[46px] px-1.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white flex flex-col items-center justify-center gap-1 active:scale-95 transition-colors disabled:opacity-40"
              >
                <Shuffle className="w-3.5 h-3.5 text-white" />
                <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                  Random 5
                </span>
              </button>

              <button
                type="button"
                disabled={panel.isLocked || previousRoundDigits.length === 0}
                onClick={handleRepeat}
                className="min-h-[46px] px-1.5 py-1.5 rounded-xl bg-[#14141D] hover:bg-[#1E1E2B] border border-white/[0.1] text-zinc-200 flex flex-col items-center justify-center gap-1 active:scale-95 transition-colors disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5 text-zinc-300" />
                <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                  Repeat
                </span>
              </button>

              <button
                type="button"
                disabled={panel.isLocked}
                onClick={handleHot3}
                className="min-h-[46px] px-1.5 py-1.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/35 text-violet-200 flex flex-col items-center justify-center gap-1 active:scale-95 transition-colors disabled:opacity-40"
              >
                <Flame className="w-3.5 h-3.5 text-violet-400" />
                <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                  Hot 3
                </span>
              </button>

              <button
                type="button"
                disabled={panel.isLocked}
                onClick={handleCold3}
                className="min-h-[46px] px-1.5 py-1.5 rounded-xl bg-[#14141D] hover:bg-[#1E1E2B] border border-white/[0.1] text-zinc-200 flex flex-col items-center justify-center gap-1 active:scale-95 transition-colors disabled:opacity-40"
              >
                <Snowflake className="w-3.5 h-3.5 text-zinc-300" />
                <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                  Cold 3
                </span>
              </button>
            </div>

            {/* Digits 5 - 9 */}
            <div className="grid grid-cols-5 gap-1.5">{row2Digits.map(renderDigitCard)}</div>

            {/* Bonus Tiers Ledger */}
            <div className="grid grid-cols-3 divide-x divide-white/[0.08] rounded-xl bg-[#101016] border border-white/[0.08] overflow-hidden">
              <div className="py-2 px-2 text-center">
                <div className="text-[10px] font-medium text-violet-300">Rank #1</div>
                <div className="text-xs font-bold text-white tabular-nums">+100%</div>
              </div>
              <div className="py-2 px-2 text-center">
                <div className="text-[10px] font-medium text-zinc-400">Rank #2</div>
                <div className="text-xs font-bold text-white tabular-nums">+80%</div>
              </div>
              <div className="py-2 px-2 text-center">
                <div className="text-[10px] font-medium text-purple-300">Rank #3</div>
                <div className="text-xs font-bold text-white tabular-nums">+50%</div>
              </div>
            </div>
          </div>

          {/* Today's Jackpot Card */}
          <div className="bg-gradient-to-r from-[#08080C] via-[#12101B] to-[#1C1433] rounded-2xl p-3.5 text-white border border-[#8B5CF6]/25 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#8B5CF6]" />
                <span className="text-xs font-black tracking-tight">Today&apos;s Jackpot</span>
              </div>
              <span className="text-[10px] font-semibold text-[#8B5CF6]">Top 3 bonus feed</span>
            </div>
            <p className="text-xs font-bold text-zinc-200 mt-1.5 tabular-nums">
              Congrats <span className="text-white font-black">{currentJackpot.maskedUser}</span> won{' '}
              <span className="text-[#8B5CF6] font-black">
                ৳{currentJackpot.amount.toLocaleString('en-US')}
              </span>
            </p>
            <p className="text-[10px] text-zinc-400 mt-1">
              Calculated from your winning-number stake (2% fee deducted)
            </p>
          </div>
        </div>

        {/* Multi-Number Quick-Bet Sheet */}
        {quickBet && (
          <div
            className="absolute inset-0 z-20 flex items-end justify-center bg-[#050507]/65 backdrop-blur-[2px]"
            onClick={() => setQuickBet(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full bg-[#0D0D12] rounded-t-[2rem] shadow-2xl overflow-hidden animate-sheet-up border-t border-[#8B5CF6]/30"
            >
              {/* Obsidian & Gold Quick-Bet Header */}
              <div className="bg-gradient-to-br from-[#08080C] via-[#1A213A] to-[#1C1433] px-4 pt-4 pb-4 text-white">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-black text-base leading-tight text-white">{quickTitle}</h4>
                    <p className="text-[11px] font-medium text-zinc-400 mt-0.5">{quickSubtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRerollQuickBet}
                    aria-label="Refresh selected numbers"
                    className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-[#8B5CF6]/30 flex items-center justify-center active:rotate-90 transition-all flex-shrink-0"
                  >
                    <RefreshCw className="w-4 h-4 text-[#8B5CF6]" />
                  </button>
                </div>

                {/* Selected Ball Chips */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {quickBet.numbers.length === 0 ? (
                    <span className="text-xs font-bold text-[#8B5CF6] bg-white/10 px-3 py-1.5 rounded-xl">
                      No numbers selected — tap refresh to pick again
                    </span>
                  ) : (
                    quickBet.numbers.map((num) => (
                      <div
                        key={num}
                        className="inline-flex items-center gap-1 bg-[#0D0D12] text-white pl-1 pr-1.5 py-1 rounded-full shadow-xs"
                      >
                        <WinGoBall number={num} size="xs" />
                        <button
                          type="button"
                          onClick={() => handleRemoveQuickNum(num)}
                          aria-label={`Remove number ${num}`}
                          className="w-4 h-4 rounded-full bg-[#1E1E28] hover:bg-rose-500 hover:text-white text-zinc-300 flex items-center justify-center transition-colors"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <p className="mt-3 text-[11px] font-bold text-[#E6EBF7] tabular-nums">
                  {selectedCount} {selectedCount === 1 ? 'number' : 'numbers'} · ৳
                  {singleNumberCost.toFixed(2)} each · total{' '}
                  <span className="text-[#8B5CF6]">৳{totalQuickCost.toFixed(2)}</span>
                </p>
              </div>

              {/* Bet Controls */}
              <div className="px-4 pt-4 pb-4 space-y-3.5">
                {/* Balance Chips */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">Balance</span>
                  <div className="flex items-center gap-1.5">
                    {[1, 10, 100, 1000].map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => setBaseUnit(unit)}
                        className={`min-w-[44px] min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-black transition-all tabular-nums ${
                          baseUnit === unit
                            ? 'bg-[#08080C] text-[#8B5CF6] shadow-xs'
                            : 'bg-[#050507] text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        {unit}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quantity Stepper & Input */}
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-bold text-white block">Quantity</span>
                    <span className="text-[10px] font-semibold text-zinc-400 tabular-nums">
                      Avail: ৳{availableBalance.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() =>
                        setQuantityInput(String(Math.max(1, (Number(quantityInput) || 1) - 1)))
                      }
                      className="w-9 h-9 rounded-lg bg-[#08080C] text-[#8B5CF6] flex items-center justify-center font-black active:scale-95"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={quantityInput}
                      onChange={(e) =>
                        setQuantityInput(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                      }
                      onBlur={() => {
                        if (!quantityInput || Number(quantityInput) < 1) setQuantityInput('1');
                      }}
                      className="w-20 h-9 rounded-lg bg-[#0B0B10] border border-purple-500/35 text-center text-sm font-black text-white focus:outline-none focus:border-fuchsia-400 tabular-nums"
                    />
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() =>
                        setQuantityInput(
                          String(Math.min(999999, (Number(quantityInput) || 0) + 1))
                        )
                      }
                      className="w-9 h-9 rounded-lg bg-[#1A1626] text-fuchsia-300 flex items-center justify-center font-black active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Quick Multipliers X1..X100 */}
                <div className="flex items-center justify-end gap-1.5">
                  {[1, 5, 10, 20, 50, 100].map((mul) => (
                    <button
                      key={mul}
                      type="button"
                      onClick={() => setQuantityInput(String(mul))}
                      className={`min-h-[34px] px-2.5 py-1.5 rounded-lg text-[11px] font-black transition-all tabular-nums ${
                        parsedQty === mul
                          ? 'bg-gradient-to-r from-[#C026D3] to-[#7C3AED] text-white shadow-xs'
                          : 'bg-[#13121B] text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      X{mul}
                    </button>
                  ))}
                </div>

                {/* I agree Pre-sale rules */}
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setAgreedPresale((v) => !v)}
                    className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                      agreedPresale
                        ? 'bg-purple-600 text-white'
                        : 'bg-[#0B0A11] border border-white/20 text-transparent'
                    }`}
                    aria-label="Agree to pre-sale rules"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </button>
                  <span className="text-xs font-medium text-zinc-400">I agree</span>
                  <button
                    type="button"
                    onClick={() => setShowPresaleRules(true)}
                    className="text-xs font-bold text-fuchsia-300 hover:underline"
                  >
                    《Pre-sale rules》
                  </button>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="grid grid-cols-3 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setQuickBet(null)}
                  className="py-4 bg-[#0B0B10] hover:bg-white/10 text-zinc-300 font-bold text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={panel.isLocked || selectedCount === 0 || isSubmitting}
                  onClick={handleConfirmQuickBet}
                  className="col-span-2 py-4 bg-gradient-to-r from-[#C026D3] via-[#9333EA] to-[#6366F1] text-white font-black text-sm tracking-wide hover:brightness-105 active:opacity-90 disabled:opacity-45 tabular-nums px-2"
                >
                  {panel.isLocked
                    ? 'Ranking Locked (Final 5s)'
                    : `Confirm · ${selectedCount} ${
                        selectedCount === 1 ? 'number' : 'numbers'
                      } ৳${totalQuickCost.toFixed(2)}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pre-sale Rules Dialog */}
        {showPresaleRules && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-[#050507]/70"
            onClick={() => setShowPresaleRules(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[#0D0D12] rounded-3xl p-5 w-full max-w-xs space-y-3 shadow-2xl border border-white/[0.09]"
            >
              <h4 className="font-black text-base text-white">《Pre-sale rules》</h4>
              <div className="text-xs text-zinc-300 space-y-2 leading-relaxed max-h-56 overflow-y-auto">
                <p>
                  Orders placed during an active WinGo Energy Boost round are locked immediately and
                  cannot be canceled once confirmed.
                </p>
                <p>
                  Standard 9X number payout applies on winning digits. If you hold round Energy
                  (&gt;0) and the winning number finishes in Energy Ranking Top 1–3, an extra Energy
                  Boost bonus (+100% / +80% / +50%, minus 2% service fee) is credited on your
                  winning-number bet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPresaleRules(false)}
                className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-xs transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Energy Boost Rules (?) Dialog */}
        {showEnergyRules && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-[#050507]/70"
            onClick={() => setShowEnergyRules(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[#0D0D12] rounded-3xl p-5 w-full max-w-xs space-y-3 shadow-2xl border border-white/[0.09]"
            >
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#7C3AED] fill-[#8B5CF6]" />
                <h4 className="font-black text-base text-white">Energy Boost Rules</h4>
              </div>
              <div className="text-xs text-zinc-300 space-y-2 leading-relaxed max-h-60 overflow-y-auto">
                <p>
                  • <strong>Earn Round Energy:</strong> Placing your first number bet in a round
                  grants <strong>+10 Energy</strong>, plus <strong>+1 Energy</strong> for every{' '}
                  <strong>৳50</strong> wagered on numbers (max 100 per round).
                </p>
                <p>
                  • <strong>Top 3 Winning Bonus:</strong> If you unlock Energy this round and the
                  draw result is Ranked <strong>#1 (+100%)</strong>, <strong>#2 (+80%)</strong>, or{' '}
                  <strong>#3 (+50%)</strong>, you earn an extra bonus based on your bet on that
                  winning number (2% fee deducted).
                </p>
                <p>
                  • <strong>Final 5s Lock:</strong> Rankings freeze with 5 seconds left on the round
                  timer.
                </p>
                <p>
                  • <strong>Fair Play:</strong> Energy Ranking reflects live player momentum only
                  and never alters or influences the random draw outcome.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEnergyRules(false)}
                className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-xs transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
