import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { D5Mode, D5Result } from '../types';
import {
  ArrowLeft,
  Bell,
  Volume2,
  RefreshCw,
  HelpCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  X,
  Lock
} from 'lucide-react';
import { CustomerServiceLogo } from '../components/BrandLogos';
import { TileEwi5DImg } from '../components/DashboardArtwork';
import { computeDailyIssueInfo, nextIssueFromLatest } from '../utils/lotteryApi';
import {
  formatTimeWithOffset,
  getSyncedD5History,
  parseD5ForcedOutcome,
  resolveControlledD5Digits
} from '../utils/syncedMarkets';
import { apiUrl } from '../utils/phoneAndApi';
import {
  LotteryTradeDetailCard,
  buildLotteryOrderNumber,
  fallbackOrderTimestamp
} from '../components/LotteryTradeDetailCard';

export const D5Game: React.FC = () => {
  const {
    user,
    adminSettings,
    d5Bets,
    marketPools,
    placeD5Bet,
    settleD5Round,
    popLotteryQueue,
    setActiveTab,
    goBack,
    showToast,
    syncServerDataNow,
    unreadNotificationsCount,
    setIsNotificationOpen,
    markNotificationsRead
  } = useApp();

  const [mode, setMode] = useState<D5Mode>(() => {
    try {
      const init = sessionStorage.getItem('dw_init_5d_mode');
      sessionStorage.removeItem('dw_init_5d_mode');
      if (init === '1m' || init === '3m' || init === '5m' || init === '10m') return init;
    } catch {}
    return '1m';
  });
  const [periodInfo, setPeriodInfo] = useState(() => computeDailyIssueInfo('d5', mode));
  const [apiPeriod, setApiPeriod] = useState<string>('');
  const [history, setHistory] = useState<D5Result[]>([]);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [rollingDigits, setRollingDigits] = useState<[number, number, number, number, number]>([
    0, 3, 2, 7, 1
  ]);
  const [selectedPos, setSelectedPos] = useState<'A' | 'B' | 'C' | 'D' | 'E' | 'SUM'>('A');
  const [chartPos, setChartPos] = useState<'A' | 'B' | 'C' | 'D' | 'E'>('A');
  const [activeRecordTab, setActiveRecordTab] = useState<'history' | 'chart' | 'my'>('history');
  const [expandedBetId, setExpandedBetId] = useState<string | null>(null);
  const [page, setPage] = useState<number>(1);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);

  const [betSlip, setBetSlip] = useState<{
    betType: 'size' | 'parity' | 'digit';
    selection: string;
    label: string;
    payoutRate: number;
  } | null>(null);
  const [betBaseAmount, setBetBaseAmount] = useState<number>(10);
  const [betMultiplier, setBetMultiplier] = useState<number>(1);

  const activePeriodRef = useRef<string>('');
  const lastLatestIssueRef = useRef<string>('');
  const prevRemRef = useRef<number>(periodInfo.rem);
  const rollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const d5BetsRef = useRef(d5Bets);
  const marketPoolsRef = useRef(marketPools);
  const settleD5Ref = useRef(settleD5Round);
  const popQueueRef = useRef(popLotteryQueue);
  const adminSettingsRef = useRef(adminSettings);
  const controlModeRef = useRef(adminSettings.gameControlModes?.d5 || 'AUTO');
  const tzOffsetRef = useRef(adminSettings.timezoneOffsetMinutes ?? 360);

  useEffect(() => {
    d5BetsRef.current = d5Bets;
    marketPoolsRef.current = marketPools;
    settleD5Ref.current = settleD5Round;
    popQueueRef.current = popLotteryQueue;
    adminSettingsRef.current = adminSettings;
    controlModeRef.current = adminSettings.gameControlModes?.d5 || 'AUTO';
    tzOffsetRef.current = adminSettings.timezoneOffsetMinutes ?? 360;
  }, [d5Bets, marketPools, settleD5Round, popLotteryQueue, adminSettings]);

  useEffect(() => {
    if (!isRolling) return;
    let frame = 0;
    const spinId = setInterval(() => {
      frame += 1;
      setRollingDigits([
        (frame * 3) % 10,
        (frame * 7 + 1) % 10,
        (frame * 9 + 4) % 10,
        (frame * 3 + 7) % 10,
        (frame * 7 + 2) % 10
      ]);
    }, 85);
    return () => clearInterval(spinId);
  }, [isRolling]);

  useEffect(() => {
    setPage(1);
    setApiPeriod('');
    setIsRolling(false);
    const info = computeDailyIssueInfo('d5', mode);
    setPeriodInfo(info);
    activePeriodRef.current = info.period;
    prevRemRef.current = info.rem;

    const initialList = getSyncedD5History(mode, info.period, 50, Date.now());
    setHistory(initialList);
    if (initialList[0]?.periodNumber) {
      lastLatestIssueRef.current = initialList[0].periodNumber;
    }

    let cancelled = false;
    const syncD5ServerResults = async () => {
      try {
        const res = await fetch(apiUrl(`/api/lottery/results?key=${encodeURIComponent(`d5_${mode}`)}`), { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json().catch(() => null);
          if (!cancelled && data && Array.isArray(data.results) && data.results.length > 0) {
            setHistory((prev) => {
              const map = new Map<string, D5Result>();
              data.results.forEach((r: D5Result) => {
                if (r?.periodNumber) map.set(r.periodNumber, r);
              });
              const merged = [...data.results, ...prev.filter((r) => !map.has(r.periodNumber))];
              return merged.slice(0, 50);
            });
          }
        }
      } catch {}
    };
    syncD5ServerResults();

    const timer = setInterval(() => {
      const next = computeDailyIssueInfo('d5', mode);
      setPeriodInfo(next);
      const rolledOver = next.rem > prevRemRef.current;
      prevRemRef.current = next.rem;

      if (rolledOver) {
        const resolvingPeriod = activePeriodRef.current || next.period;
        const nextPeriodStr = nextIssueFromLatest(resolvingPeriod) || next.period;
        activePeriodRef.current = nextPeriodStr;
        setApiPeriod(nextPeriodStr);
        setBetSlip(null);
        setIsRolling(true);

        const activeLocalBets = d5BetsRef.current
          .filter((b) => b.mode === mode && b.periodNumber === resolvingPeriod && b.status === 'pending')
          .map((b) => ({
            position: b.position,
            betType: b.betType,
            selection: b.selection,
            totalAmount: b.totalAmount
          }));

        const poolEntry = marketPoolsRef.current?.[`d5_${mode}_${resolvingPeriod}`];
        const poolBets = poolEntry
          ? Object.entries(poolEntry.selections || {}).map(([key, total]) => {
              const parts = key.split(':');
              return {
                position: parts[0] || 'A',
                betType: parts[1] || 'size',
                selection: parts.slice(2).join(':') || 'Big',
                totalAmount: Number(total) || 0
              };
            })
          : [];

        const mergedBets = poolBets.length > 0 ? poolBets : activeLocalBets;
        const queuedSpec = adminSettingsRef.current.queuedD5Outcomes?.[mode]?.[0];
        const forcedSpec = adminSettingsRef.current.nextD5Outcomes?.[mode];
        const forcedDigits =
          parseD5ForcedOutcome(queuedSpec, mode, resolvingPeriod) ||
          parseD5ForcedOutcome(forcedSpec, mode, resolvingPeriod);
        if (queuedSpec && parseD5ForcedOutcome(queuedSpec, mode, resolvingPeriod)) {
          popQueueRef.current('d5', mode);
        }
        const drawnDigits =
          forcedDigits ||
          resolveControlledD5Digits(
            mode,
            resolvingPeriod,
            controlModeRef.current,
            mergedBets
          );

        if (rollTimeoutRef.current) clearTimeout(rollTimeoutRef.current);
        rollTimeoutRef.current = setTimeout(() => {
          rollTimeoutRef.current = null;
          if (cancelled) return;
          const sum = drawnDigits.reduce((a, b) => a + b, 0);
          const newRow: D5Result = {
            periodNumber: resolvingPeriod,
            digits: drawnDigits,
            sum,
            size: sum >= 23 ? 'Big' : 'Small',
            parity: sum % 2 === 0 ? 'Even' : 'Odd',
            time: formatTimeWithOffset(Date.now(), tzOffsetRef.current)
          };
          setHistory((prev) => [newRow, ...prev.filter((r) => r.periodNumber !== resolvingPeriod)].slice(0, 50));
          lastLatestIssueRef.current = resolvingPeriod;
          fetch(apiUrl('/api/lottery/results'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: `d5_${mode}`, result: newRow })
          }).catch(() => {});
          settleD5Ref.current(mode, resolvingPeriod, drawnDigits);
          setIsRolling(false);
        }, 1250);
      }
    }, 1000);

    return () => {
      cancelled = true;
      clearInterval(timer);
      if (rollTimeoutRef.current) {
        clearTimeout(rollTimeoutRef.current);
        rollTimeoutRef.current = null;
      }
    };
  }, [mode]);

  const currentDisplayPeriod = apiPeriod || periodInfo.period;
  const isLocked = periodInfo.rem <= 5;
  const latestDigits: [number, number, number, number, number] = isRolling
    ? rollingDigits
    : history[0]?.digits || [0, 3, 2, 7, 1];
  const latestSum = latestDigits.reduce((a, b) => a + b, 0);
  const minStr = String(Math.floor(periodInfo.rem / 60)).padStart(2, '0');
  const secStr = String(periodInfo.rem % 60).padStart(2, '0');

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(history.length / pageSize));
  const pagedHistory = history.slice((page - 1) * pageSize, page * pageSize);
  const myModeBets = d5Bets.filter((b) => b.mode === mode);

  const openSlip = (betType: 'size' | 'parity' | 'digit', selection: string, label: string, payoutRate: number) => {
    if (isLocked) {
      showToast('Betting locked for final 5 seconds');
      return;
    }
    setBetBaseAmount(10);
    setBetMultiplier(1);
    setBetSlip({ betType, selection, label, payoutRate });
  };

  const confirmBet = () => {
    if (!betSlip) return;
    const res = placeD5Bet(
      mode,
      currentDisplayPeriod,
      selectedPos,
      betSlip.betType,
      betSlip.selection,
      betBaseAmount,
      betMultiplier,
      betSlip.payoutRate
    );
    if (!res.success) {
      showToast(res.message);
      return;
    }
    setBetSlip(null);
  };

  const posIdxMap: Record<'A' | 'B' | 'C' | 'D' | 'E', number> = { A: 0, B: 1, C: 2, D: 3, E: 4 };
  const cIdx = posIdxMap[chartPos];
  const chartStats = Array.from({ length: 10 }, (_, digit) => {
    let missing = 0;
    let foundFirst = false;
    let freq = 0;
    let maxConsec = 0;
    let curConsec = 0;
    let gapRun = 0;
    const gaps: number[] = [];

    for (const r of history) {
      const val = r.digits[cIdx];
      if (val === digit) {
        freq += 1;
        curConsec += 1;
        if (curConsec > maxConsec) maxConsec = curConsec;
        if (!foundFirst) {
          foundFirst = true;
        }
        gaps.push(gapRun);
        gapRun = 0;
      } else {
        curConsec = 0;
        if (!foundFirst) missing += 1;
        gapRun += 1;
      }
    }
    const avgMissing =
      gaps.length > 0 ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : missing;
    return { digit, missing, avgMissing, freq, maxConsec };
  });

  const chartRows = history.slice(0, 12);

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      <div className="bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] px-4 pt-3 pb-8 text-white rounded-b-[2rem] shadow-md">
        <div className="relative flex items-center justify-between min-h-[62px] mb-4">
          <button
            type="button"
            onClick={() => goBack('home')}
            aria-label="Back"
            className="relative z-20 p-2 -ml-1.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          </button>

          <div className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center gap-2 pointer-events-none">
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-[#E5C88B]/50 shadow-[0_6px_16px_rgba(16,185,129,0.3)] bg-[#06221B] shrink-0">
              <img
                src={TileEwi5DImg}
                alt="Deshi 5D"
                className="w-full h-full object-cover"
                draggable={false}
              />
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-display font-black text-[15px] tracking-wide text-white">Deshi 5D</span>
              <span className="text-[8.5px] font-bold uppercase tracking-[0.18em] text-[#E5C88B]/90 mt-0.5">
                5-Digit Draw
              </span>
            </div>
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
                <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-cyan-300 text-white text-[9px] font-black flex items-center justify-center">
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
              className="w-7 h-7 rounded-full bg-[#0D0D12] flex items-center justify-center shadow-xs"
            >
              <CustomerServiceLogo size={24} />
            </button>
            <button type="button" aria-label="Sound" className="p-1 text-white/90">
              <Volume2 className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="bg-[#0D0D12] rounded-3xl p-5 text-zinc-100 shadow-md border border-white/[0.09]">
          <div className="flex items-center justify-center gap-2 mb-1">
            <span className="text-3xl font-black tracking-tight text-zinc-100 tabular-nums">
              ৳{Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)).toFixed(2)}
            </span>
            <button
              onClick={() => {
                syncServerDataNow();
              }}
              className="text-slate-400 hover:text-violet-300 active:rotate-180 transition-transform"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
          <div className="text-center text-xs font-semibold text-zinc-400 mb-3">Playable balance</div>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                setActiveTab('wallet');
                window.location.hash = '#/wallet';
              }}
              className="py-3 rounded-full bg-gradient-to-r from-[#13131C] to-[#311016] text-white font-extrabold text-sm shadow-xs active:scale-98"
            >
              Withdraw
            </button>
            <button
              onClick={() => {
                setActiveTab('deposit');
                window.location.hash = '#/deposit';
              }}
              className="py-3 rounded-full bg-emerald-600 text-white font-extrabold text-sm shadow-xs active:scale-98"
            >
              Deposit
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 -mt-3 space-y-4">
        <div className="bg-[#110C10]/95 rounded-2xl p-1.5 shadow-[0_12px_28px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)] border border-white/[0.09] grid grid-cols-4 gap-1.5">
          {(['1m', '3m', '5m', '10m'] as D5Mode[]).map((m) => {
            const active = mode === m;
            const label = m === '1m' ? '1 Min' : m === '3m' ? '3 Min' : m === '5m' ? '5 Min' : '10 Min';
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`relative py-2.5 px-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all duration-200 active:scale-95 ${
                  active
                    ? 'bg-gradient-to-b from-[#E11D48] via-[#BE123C] to-[#881337] text-white border border-[#F5D79A]/45 shadow-[0_8px_20px_-6px_rgba(225,29,72,0.65),inset_0_1px_0_rgba(255,255,255,0.28)]'
                    : 'bg-white/[0.02] text-zinc-400 border border-transparent hover:bg-white/[0.06] hover:text-zinc-200'
                }`}
              >
                <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.08em] leading-none ${active ? 'text-[#FDE68A]' : 'text-zinc-500'}`}>
                  <Clock className="w-2.5 h-2.5" />
                  <span>5D</span>
                </span>
                <span className={`text-[13px] font-extrabold font-display tracking-tight leading-tight tabular-nums ${active ? 'text-white' : 'text-zinc-300'}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="bg-[#0D0D12] rounded-3xl p-4 shadow-xs border border-white/[0.09] space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
            <span className="text-[11px] font-bold text-zinc-400 flex items-center gap-1">
              <span>Lottery results</span>
            </span>
            <div className="flex items-center gap-1.5">
              {(['A', 'B', 'C', 'D', 'E'] as const).map((letter, idx) => (
                <div key={letter} className="flex flex-col items-center">
                  <span className="w-7 h-7 rounded-full bg-[#16161F] border border-white/[0.09] text-zinc-100 font-black text-xs flex items-center justify-center tabular-nums">
                    {latestDigits[idx]}
                  </span>
                  <span className="text-[9px] font-bold text-zinc-400 mt-0.5">{letter}</span>
                </div>
              ))}
              <span className="text-xs font-black text-slate-400 mb-3">=</span>
              <div className="flex flex-col items-center">
                <span className="w-7 h-7 rounded-full bg-gradient-to-r from-[#13131C] to-[#311016] text-white font-black text-xs flex items-center justify-center shadow-xs tabular-nums">
                  {latestSum}
                </span>
                <span className="text-[9px] font-bold text-transparent mt-0.5">S</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-zinc-400">Period</span>
                <button
                  onClick={() => setShowRulesModal(true)}
                  className="px-2.5 py-0.5 rounded-full border border-cyan-300 text-violet-300 text-[10px] font-bold flex items-center gap-1 hover:bg-violet-500/18 active:scale-95"
                >
                  <HelpCircle className="w-3 h-3" />
                  <span>How to play</span>
                </button>
              </div>
              <div className="text-lg font-black text-zinc-100 tabular-nums tracking-tight mt-0.5">
                {currentDisplayPeriod}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] font-semibold text-zinc-400 mb-1 flex items-center justify-end gap-1">
                <Clock className="w-3 h-3 text-violet-300" />
                <span>Time remaining</span>
              </div>
              <div className="flex items-center gap-1">
                {[minStr[0], minStr[1], ':', secStr[0], secStr[1]].map((ch, i) =>
                  ch === ':' ? (
                    <span key={i} className="font-mono font-black text-lg text-[#F95959] px-0.5">:</span>
                  ) : (
                    <span
                      key={i}
                      className={`w-6 h-7 rounded-md bg-[#16161F] border border-white/[0.09] font-mono font-black text-base flex items-center justify-center tabular-nums ${
                        isLocked ? 'text-[#F95959] animate-pulse' : 'text-[#F95959]'
                      }`}
                    >
                      {ch}
                    </span>
                  )
                )}
              </div>
            </div>
          </div>

          <div className="relative rounded-2xl p-[9px] bg-gradient-to-b from-[#00B86B] via-[#009F57] to-[#008946] border border-[#4ADE80]/50 shadow-[0_6px_14px_rgba(0,137,70,0.28)]">
            <svg
              width="14"
              height="24"
              viewBox="0 0 14 24"
              className="pointer-events-none absolute -left-[1px] top-1/2 -translate-y-1/2 z-10 drop-shadow-xs"
            >
              <polygon points="0,0 14,12 0,24" fill="#00C06E" />
            </svg>
            <svg
              width="14"
              height="24"
              viewBox="0 0 14 24"
              className="pointer-events-none absolute -right-[1px] top-1/2 -translate-y-1/2 z-10 drop-shadow-xs"
            >
              <polygon points="14,0 0,12 14,24" fill="#00C06E" />
            </svg>
            <div className="bg-[#003F23] rounded-xl p-[6px] grid grid-cols-5 gap-1.5 shadow-[inset_0_3px_8px_rgba(0,0,0,0.5)]">
              {latestDigits.map((d, idx) => (
                <div
                  key={idx}
                  className="h-20 rounded-[10px] bg-gradient-to-b from-[#64748B] via-[#0D0D14] to-[#64748B] flex items-center justify-center shadow-[inset_0_5px_9px_rgba(0,0,0,0.32),inset_0_-5px_9px_rgba(0,0,0,0.3)]"
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-xl shadow-xs tabular-nums transition-transform ${
                      isRolling ? 'animate-pulse scale-105' : ''
                    } ${idx === 0 ? 'bg-emerald-500 text-white' : 'bg-[#1E1E28] text-zinc-300'}`}
                  >
                    {d}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-[#0D0D12] rounded-3xl p-4 shadow-xs border border-white/[0.09] relative overflow-hidden space-y-4">
          {isLocked && (
            <div className="absolute inset-0 z-20 bg-black/55 backdrop-blur-[1.5px] flex flex-col items-center justify-center gap-2">
              <div className="flex items-center gap-3">
                <div className="w-20 h-28 rounded-2xl bg-[#0D0D12] shadow-xl flex items-center justify-center text-6xl font-black text-violet-300">
                  0
                </div>
                <div className="w-20 h-28 rounded-2xl bg-[#0D0D12] shadow-xl flex items-center justify-center text-6xl font-black text-violet-300">
                  {periodInfo.rem}
                </div>
              </div>
              <div className="px-3 py-1 rounded-full bg-black/60 text-violet-300 text-[11px] font-black flex items-center gap-1">
                <Lock className="w-3 h-3" />
                <span>Drawing result...</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-6 gap-1.5 border-b border-white/[0.06] pb-2.5">
            {(['A', 'B', 'C', 'D', 'E', 'SUM'] as const).map((pos) => (
              <button
                key={pos}
                onClick={() => setSelectedPos(pos)}
                className={`py-2 rounded-t-xl font-black text-xs transition-all ${
                  selectedPos === pos
                    ? 'bg-gradient-to-r from-[#13131C] to-[#311016] text-white shadow-xs'
                    : 'bg-[#16161F] text-zinc-400'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-2">
            <button
              onClick={() => openSlip('size', 'Big', selectedPos === 'SUM' ? 'Big (>=23)' : 'Big (5-9)', 2)}
              className="py-2.5 min-h-[44px] rounded-xl bg-gradient-to-b from-[#FFA852] to-[#FF9B3D] text-white font-black text-xs shadow-xs active:scale-95"
            >
              Big 2X
            </button>
            <button
              onClick={() => openSlip('size', 'Small', selectedPos === 'SUM' ? 'Small (<=22)' : 'Small (0-4)', 2)}
              className="py-2.5 min-h-[44px] rounded-xl bg-gradient-to-b from-[#6BA6FF] to-[#5694F8] text-white font-black text-xs shadow-xs active:scale-95"
            >
              Small 2X
            </button>
            <button
              onClick={() => openSlip('parity', 'Odd', 'Odd', 2)}
              className="py-2.5 rounded-xl bg-gradient-to-b from-indigo-500 to-purple-600 text-white font-black text-xs shadow-xs active:scale-95"
            >
              Odd 2X
            </button>
            <button
              onClick={() => openSlip('parity', 'Even', 'Even', 2)}
              className="py-2.5 rounded-xl bg-gradient-to-b from-emerald-400 to-green-600 text-white font-black text-xs shadow-xs active:scale-95"
            >
              Even 2X
            </button>
          </div>

          {selectedPos !== 'SUM' && (
            <div className="grid grid-cols-5 gap-3 pt-1 place-items-center">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                <button
                  key={d}
                  onClick={() => openSlip('digit', String(d), `Number ${d}`, 9)}
                  className="flex flex-col items-center gap-0.5 active:scale-90 transition-transform"
                >
                  <div className="w-11 h-11 rounded-full border-2 border-violet-500/28 bg-violet-500/15 text-zinc-100 font-black text-base flex items-center justify-center hover:border-[#13131C] hover:text-violet-300">
                    {d}
                  </div>
                  <span className="text-[10px] font-bold text-zinc-400">9X</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#0D0D12] rounded-3xl p-4 shadow-xs border border-white/[0.09]">
          <div className="grid grid-cols-3 gap-2 mb-3">
            {(
              [
                { id: 'history', label: 'Game history' },
                { id: 'chart', label: 'Chart' },
                { id: 'my', label: 'My history' }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveRecordTab(t.id)}
                className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                  activeRecordTab === t.id
                    ? 'bg-gradient-to-r from-[#13131C] to-[#311016] text-white shadow-xs'
                    : 'bg-[#16161F] text-zinc-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeRecordTab === 'history' && (
            <div className="space-y-3">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-gradient-to-r from-[#13131C] to-[#311016] text-white">
                    <th className="py-2 px-2 rounded-l-xl font-bold">Period</th>
                    <th className="py-2 px-1 text-center font-bold">Result</th>
                    <th className="py-2 px-2 rounded-r-xl text-right font-bold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {pagedHistory.map((row) => (
                    <tr key={row.periodNumber} className="hover:bg-violet-500/15">
                      <td className="py-2.5 px-2 font-mono text-[11px] font-bold text-zinc-300">
                        {row.periodNumber}
                      </td>
                      <td className="py-2.5 px-1">
                        <div className="flex items-center justify-center gap-1">
                          {row.digits.map((d, i) => (
                            <span
                              key={i}
                              className="w-5 h-5 rounded-full border border-white/[0.09] bg-[#0D0D12] text-[10px] font-black text-zinc-300 flex items-center justify-center"
                            >
                              {d}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <span className="inline-flex w-6 h-6 rounded-full bg-gradient-to-r from-[#13131C] to-[#311016] text-white text-[11px] font-black items-center justify-center">
                          {row.sum}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex items-center justify-center gap-4 pt-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1.5 rounded-lg bg-violet-500/12 text-violet-300 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-extrabold text-zinc-400">
                  {page}/{totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-1.5 rounded-lg bg-gradient-to-r from-[#13131C] to-[#311016] text-white disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {activeRecordTab === 'chart' && (() => {
            const rowH = 38;
            const polylinePts = chartRows
              .map((r, rIdx) => {
                const v = Math.max(0, Math.min(9, Number(r.digits[cIdx]) || 0));
                const x = v * 100 + 50;
                const y = rIdx * rowH + rowH / 2;
                return `${x},${y}`;
              })
              .join(' ');
            const dotCls = (d: number) =>
              d === 0
                ? 'bg-gradient-to-br from-rose-500 via-rose-500 to-violet-600 text-white shadow-[0_0_8px_rgba(244,63,94,0.45)]'
                : d === 5
                ? 'bg-gradient-to-br from-emerald-500 via-emerald-500 to-violet-600 text-white shadow-[0_0_8px_rgba(16,185,129,0.45)]'
                : d % 2 === 1
                ? 'bg-emerald-500 text-white shadow-[0_0_8px_rgba(16,185,129,0.45)]'
                : 'bg-rose-500 text-white shadow-[0_0_8px_rgba(244,63,94,0.45)]';
            return (
              <div className="space-y-3">
                <div className="flex gap-1.5">
                  {(['A', 'B', 'C', 'D', 'E'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setChartPos(p)}
                      className={`w-9 h-8 rounded-lg font-black text-xs transition-all border ${
                        chartPos === p
                          ? 'bg-gradient-to-r from-[#E11D48] to-[#BE123C] text-white border-[#FDE68A]/45 shadow-sm'
                          : 'bg-[#16161F] text-zinc-400 border-white/[0.07] hover:text-zinc-200'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <div className="text-[10px] space-y-1.5 bg-[#111117] p-2.5 rounded-2xl border border-white/[0.09] overflow-x-auto">
                  <div className="font-bold text-zinc-300 mb-1">Statistic (last {history.length} Periods)</div>
                  {[
                    { label: 'Missing', key: 'missing' as const },
                    { label: 'Avg missing', key: 'avgMissing' as const },
                    { label: 'Frequency', key: 'freq' as const },
                    { label: 'Max consec', key: 'maxConsec' as const }
                  ].map((metric) => (
                    <div key={metric.key} className="grid grid-cols-[68px_repeat(10,1fr)] items-center gap-0.5 text-center">
                      <span className="text-left font-bold text-zinc-400">{metric.label}</span>
                      {chartStats.map((st) => (
                        <span key={st.digit} className="font-mono font-bold text-zinc-300">
                          {st[metric.key]}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>

                <div className="rounded-xl overflow-hidden border border-white/[0.08] bg-[#0B090E]">
                  <div className="bg-gradient-to-r from-[#1A0E10] via-[#2B0F14] to-[#311016] text-white px-2.5 py-2 flex items-center text-[10.5px] font-black">
                    <div className="w-[54px] text-left shrink-0">Period</div>
                    <div className="flex-1 text-center">Position {chartPos} (0–9)</div>
                    <div className="w-[42px] text-right shrink-0">B/S O/E</div>
                  </div>

                  <div className="px-2.5 flex items-stretch">
                    <div className="w-[54px] shrink-0 divide-y divide-white/[0.06]">
                      {chartRows.map((row) => (
                        <div
                          key={`d5cp_${row.periodNumber}`}
                          style={{ height: rowH }}
                          className="flex items-center font-mono text-[10px] font-bold text-zinc-300 tabular-nums pr-1 truncate"
                        >
                          {row.periodNumber.slice(-7)}
                        </div>
                      ))}
                    </div>

                    <div className="flex-1 relative min-w-0">
                      {chartRows.length >= 2 && (
                        <svg
                          viewBox={`0 0 1000 ${chartRows.length * rowH}`}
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
                            points={polylinePts}
                          />
                        </svg>
                      )}

                      <div className="divide-y divide-white/[0.06]">
                        {chartRows.map((row) => {
                          const val = row.digits[cIdx];
                          return (
                            <div
                              key={`d5cm_${row.periodNumber}`}
                              style={{ height: rowH }}
                              className="grid grid-cols-10 place-items-center relative z-20"
                            >
                              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                                <span
                                  key={n}
                                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center font-black text-[9.5px] tabular-nums ${
                                    val === n
                                      ? `${dotCls(n)} scale-110`
                                      : 'border border-white/[0.09] bg-[#161013] text-zinc-500'
                                  }`}
                                >
                                  {n}
                                </span>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="w-[42px] shrink-0 flex flex-col divide-y divide-white/[0.06]">
                      {chartRows.map((row) => {
                        const val = row.digits[cIdx];
                        const isBig = val >= 5;
                        const isOdd = val % 2 !== 0;
                        return (
                          <div
                            key={`d5cb_${row.periodNumber}`}
                            style={{ height: rowH }}
                            className="flex items-center justify-end gap-1"
                          >
                            <span
                              className={`w-[17px] h-[17px] rounded-full text-white font-bold text-[8.5px] flex items-center justify-center ${
                                isBig
                                  ? 'bg-[#92400E] border border-[#E5C88B]/40 text-[#FDF6E7]'
                                  : 'bg-[#1E3A8A] border border-sky-300/35 text-sky-100'
                              }`}
                            >
                              {isBig ? 'B' : 'S'}
                            </span>
                            <span
                              className={`w-[17px] h-[17px] rounded-full text-white font-bold text-[8.5px] flex items-center justify-center ${
                                isOdd ? 'bg-violet-600' : 'bg-emerald-600'
                              }`}
                            >
                              {isOdd ? 'O' : 'E'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {activeRecordTab === 'my' && (
            <div className="space-y-2.5">
              {myModeBets.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-400">No Deshi 5D bets placed yet.</div>
              ) : (
                myModeBets.slice(0, 30).map((b) => {
                  const matchedRow = history.find((r) => r.periodNumber === b.periodNumber);
                  const digitsVal = b.resultDigits || matchedRow?.digits;
                  const sumVal =
                    typeof b.resultSum === 'number'
                      ? b.resultSum
                      : digitsVal
                      ? digitsVal.reduce((acc, d) => acc + d, 0)
                      : matchedRow?.sum;
                  const selStr = String(b.selection || '');
                  const tone =
                    selStr === 'Big'
                      ? 'orange'
                      : selStr === 'Small'
                      ? 'blue'
                      : selStr === 'Odd'
                      ? 'violet'
                      : selStr === 'Even'
                      ? 'green'
                      : 'cyan';
                  return (
                    <LotteryTradeDetailCard
                      key={b.id}
                      isExpanded={expandedBetId === b.id}
                      onToggle={() => setExpandedBetId((prev) => (prev === b.id ? null : b.id))}
                      onCopyOrderNumber={() => showToast('Order number copied!')}
                      item={{
                        id: b.id,
                        orderNumber: b.orderNumber || buildLotteryOrderNumber('D5', b.id),
                        periodNumber: b.periodNumber,
                        orderTime: b.orderTime || fallbackOrderTimestamp(b.periodNumber, b.time, tzOffsetRef.current),
                        purchaseAmount: b.totalAmount,
                        quantity: b.multiplier || 1,
                        selectionShort: selStr,
                        selectionFull: `Pos ${b.position} • ${selStr}`,
                        selectionTone: tone,
                        status: b.status,
                        winAmount: b.winAmount,
                        countdownSec:
                          b.mode === mode && b.periodNumber === currentDisplayPeriod && b.status === 'pending'
                            ? periodInfo.rem
                            : undefined,
                        gameKind: 'd5',
                        d5Result:
                          digitsVal && typeof sumVal === 'number'
                            ? {
                                digits: digitsVal,
                                sum: sumVal,
                                size: sumVal >= 23 ? 'Big' : 'Small',
                                parity: sumVal % 2 === 0 ? 'Even' : 'Odd'
                              }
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

      {betSlip && (() => {
        const isBigSlip = betSlip.selection === 'Big';
        const isSmallSlip = betSlip.selection === 'Small';
        const headerGrad = isBigSlip
          ? 'from-[#FFA852] to-[#FF9B3D]'
          : isSmallSlip
          ? 'from-[#6BA6FF] to-[#5694F8]'
          : 'from-[#08080C] via-[#101018] to-[#13131C]';
        const activeBg = isBigSlip ? 'bg-[#FFA74F]' : isSmallSlip ? 'bg-[#6BA6FF]' : 'bg-[#13131C]';
        const btnGrad = isBigSlip
          ? 'from-[#FFA852] to-[#FF9B3D]'
          : isSmallSlip
          ? 'from-[#6BA6FF] to-[#5694F8]'
          : 'from-[#13131C] to-[#311016]';
        return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[#0D0D12] border-t border-white/[0.09] rounded-t-3xl p-5 space-y-4 shadow-2xl animate-fade-in">
            <div className={`bg-gradient-to-r ${headerGrad} -mx-5 -mt-5 px-5 py-3.5 rounded-t-3xl text-white flex items-center justify-between`}>
              <div>
                <div className="text-xs font-bold text-white/85">Deshi 5D {mode.toUpperCase()} • Pos {selectedPos}</div>
                <div className="text-base font-black">Select: {betSlip.label} ({betSlip.payoutRate}X)</div>
              </div>
              <button onClick={() => setBetSlip(null)} className="p-1 rounded-full hover:bg-white/20">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs font-bold text-zinc-300">
              <span>Balance Unit</span>
              <div className="flex gap-1.5">
                {[1, 10, 100, 1000].map((v) => (
                  <button
                    key={v}
                    onClick={() => setBetBaseAmount(v)}
                    className={`px-3 py-1.5 rounded-xl font-black ${
                      betBaseAmount === v ? `${activeBg} text-white` : 'bg-[#16161F] text-zinc-300'
                    }`}
                  >
                    ৳{v}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-bold text-zinc-300">
              <span>Quantity</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBetMultiplier((m) => Math.max(1, m - 1))}
                  className="w-8 h-8 rounded-xl bg-[#16161F] text-zinc-300 font-black text-base"
                >
                  -
                </button>
                <input
                  type="number"
                  min={1}
                  max={9999}
                  value={betMultiplier || ''}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setBetMultiplier(isNaN(val) ? 1 : Math.min(9999, Math.max(1, val)));
                  }}
                  className="w-16 h-8 rounded-xl border border-white/[0.09] bg-[#0D0D12] text-center font-black text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-[#13131C]"
                />
                <button
                  type="button"
                  onClick={() => setBetMultiplier((m) => Math.min(9999, m + 1))}
                  className={`w-8 h-8 rounded-xl ${activeBg} text-white font-black text-base`}
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex gap-1.5 flex-wrap">
              {[1, 5, 10, 20, 50, 100].map((q) => (
                <button
                  key={q}
                  onClick={() => setBetMultiplier(q)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                    betMultiplier === q ? `${activeBg} text-white` : 'bg-[#16161F] text-zinc-400'
                  }`}
                >
                  X{q}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                onClick={() => setBetSlip(null)}
                className="py-3 rounded-full bg-[#16161F] text-zinc-400 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={confirmBet}
                className={`col-span-2 py-3 rounded-full bg-gradient-to-r ${btnGrad} text-white font-black text-xs shadow-md`}
              >
                Total amount ৳{(betBaseAmount * betMultiplier).toFixed(2)}
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-xs bg-[#0D0D12] border border-white/[0.09] rounded-3xl overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] p-4 text-white text-center font-black text-sm">
              Deshi 5D Rules
            </div>
            <div className="p-4 text-xs text-zinc-400 space-y-2 leading-relaxed">
              <p>Each round draws 5 numbers (A, B, C, D, E) from 0 to 9 plus their total SUM.</p>
              <p><strong>Positions A-E:</strong> Bet Big (5-9), Small (0-4), Odd, Even at 2X, or exact digit 0-9 at 9X.</p>
              <p><strong>SUM:</strong> Bet Big (&gt;=23), Small (&lt;=22), Odd, or Even on the combined total at 2X.</p>
            </div>
            <div className="p-4 pt-0">
              <button
                onClick={() => setShowRulesModal(false)}
                className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#13131C] to-[#311016] text-white font-black text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
