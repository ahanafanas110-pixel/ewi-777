import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { EwiWingoMode, WinGoResult } from '../types';
import {
  formatTimeWithOffset,
  getEwiWingoNumberMeta,
  getEwiWingoPeriodInfo,
  getSyncedEwiWingoHistory,
  resolveControlledEwiWingoNumber,
  resolveForcedEwiWingoNumber
} from '../utils/syncedMarkets';
import { ArrowLeft, RefreshCw, Clock, CheckCircle2 } from 'lucide-react';
import { Ewi777Logo } from '../components/BrandLogos';
import { TileEwiWingoImg } from '../components/DashboardArtwork';
import { WinGoBall, WinGoCountdownOverlay } from '../components/WinGoAssets';
import { WinGoResultStage } from '../components/WinGoResultStage';
import { apiUrl } from '../utils/phoneAndApi';
import {
  LotteryTradeDetailCard,
  buildLotteryOrderNumber,
  fallbackOrderTimestamp
} from '../components/LotteryTradeDetailCard';

const MODES: { id: EwiWingoMode; label: string; sec: string }[] = [
  { id: '15s', label: 'Deshi 15s', sec: '15s' },
  { id: '30s', label: 'Deshi 30s', sec: '30s' },
  { id: '1m', label: 'Deshi 1m', sec: '1m' },
  { id: '3m', label: 'Deshi 3m', sec: '3m' }
];

const QUICK_AMOUNTS = [10, 50, 100, 500];
const MULTIPLIERS = [1, 2, 5, 10, 20];

export const EwiWinGo: React.FC = () => {
  const {
    user,
    adminSettings,
    ewiWingoBets,
    marketPools,
    placeEwiWingoBet,
    settleEwiWingoRound,
    popLotteryQueue,
    setActiveTab,
    goBack,
    showToast
  } = useApp();

  const [mode, setMode] = useState<EwiWingoMode>(() => {
    try {
      const init = sessionStorage.getItem('dw_init_ewi_wingo_mode');
      sessionStorage.removeItem('dw_init_ewi_wingo_mode');
      if (init === '15s' || init === '30s' || init === '1m' || init === '3m') return init;
    } catch {}
    return '15s';
  });
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [historyTab, setHistoryTab] = useState<'history' | 'chart' | 'mybets'>('history');
  const [expandedBetId, setExpandedBetId] = useState<string | null>(null);
  const [serverResults, setServerResults] = useState<WinGoResult[]>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [betSpec, setBetSpec] = useState<{
    type: 'color' | 'number' | 'size';
    value: string | number;
    label: string;
    oddsText: string;
  } | null>(null);
  const [stake, setStake] = useState<number>(10);
  const [multiplier, setMultiplier] = useState<number>(1);

  const settledRef = useRef<Set<string>>(new Set());
  const prevActivePeriodRef = useRef<string>('');
  const adminSettingsRef = useRef(adminSettings);
  adminSettingsRef.current = adminSettings;
  const marketPoolsRef = useRef(marketPools);
  marketPoolsRef.current = marketPools;

  const tzOffset = adminSettings.timezoneOffsetMinutes ?? 360;
  const periodInfo = useMemo(() => getEwiWingoPeriodInfo(mode, nowMs, tzOffset), [mode, nowMs, tzOffset]);

  useEffect(() => {
    let cancelled = false;
    const loadResults = async () => {
      try {
        const r = await fetch(apiUrl(`/api/lottery/results?key=${encodeURIComponent(`ewi_wingo_${mode}`)}`), { cache: 'no-store' });
        const ct = r.headers.get('content-type') || '';
        if (r.ok && ct.includes('application/json')) {
          const data = await r.json().catch(() => null);
          if (!cancelled && data && Array.isArray(data.results)) {
            setServerResults(data.results);
          }
        }
      } catch {}
    };
    loadResults();
    const poll = setInterval(loadResults, 2500);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [mode]);

  const historyRows = useMemo(() => {
    const base = getSyncedEwiWingoHistory(mode, 10, nowMs, tzOffset);
    if (serverResults.length === 0) return base;
    const map = new Map<string, WinGoResult>();
    serverResults.forEach((r) => {
      if (r?.periodNumber) map.set(r.periodNumber, r);
    });
    return base.map((row) => map.get(row.periodNumber) || row);
  }, [mode, nowMs, tzOffset, serverResults]);

  useEffect(() => {
    const iv = setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => clearInterval(iv);
  }, []);

  const resolveModeRoundOutcome = (m: EwiWingoMode, p: string): number => {
    const curSettings = adminSettingsRef.current;
    const queuedList = curSettings.queuedEwiWingoOutcomes?.[m] || [];
    const queuedNum = typeof queuedList[0] === 'number' ? queuedList[0] : undefined;
    const forcedOutcome = curSettings.nextEwiWingoOutcomes?.[m] ?? 'AUTO';
    const forcedResolved = resolveForcedEwiWingoNumber(m, p, forcedOutcome, queuedNum);
    if (forcedResolved !== null) {
      if (typeof queuedNum === 'number') {
        popLotteryQueue('ewi_wingo', m);
      }
      return forcedResolved;
    }

    const poolEntry = marketPoolsRef.current?.[`ewi_wingo_${m}_${p}`];
    const poolBets: Array<{ type: 'color' | 'number' | 'size'; value: string | number; totalAmount: number }> = poolEntry
      ? Object.entries(poolEntry.selections || {}).map(([k, total]) => {
          const sep = k.indexOf(':');
          const bType = (sep >= 0 ? k.slice(0, sep) : 'color') as 'color' | 'number' | 'size';
          const rawVal = sep >= 0 ? k.slice(sep + 1) : k;
          return {
            type: bType,
            value: bType === 'number' ? Number(rawVal) : rawVal,
            totalAmount: Number(total) || 0
          };
        })
      : [];
    const localRoundBets = ewiWingoBets
      .filter((x) => x.mode === m && x.periodNumber === p && x.status === 'pending')
      .map((rb) => ({ type: rb.type, value: rb.value, totalAmount: rb.totalAmount }));
    const merged = poolBets.length > 0 ? poolBets : localRoundBets;
    const controlMode = curSettings.gameControlModes?.ewiWingo || 'HIGH_BET_LOSS';
    return resolveControlledEwiWingoNumber(m, p, controlMode, merged);
  };

  useEffect(() => {
    // Also persist settled row whenever the active mode period transitions
    if (prevActivePeriodRef.current && prevActivePeriodRef.current !== periodInfo.period) {
      const prevP = prevActivePeriodRef.current;
      const key = `${mode}:${prevP}`;
      if (!settledRef.current.has(key)) {
        settledRef.current.add(key);
        const resolvedNum = resolveModeRoundOutcome(mode, prevP);
        const meta = getEwiWingoNumberMeta(resolvedNum);
        const settledRow: WinGoResult = {
          periodNumber: prevP,
          number: resolvedNum,
          color: meta.color,
          size: meta.size,
          time: formatTimeWithOffset(nowMs, tzOffset),
          source: 'local'
        };
        setServerResults((prev) => [settledRow, ...prev.filter((r) => r.periodNumber !== prevP)].slice(0, 20));
        fetch(apiUrl('/api/lottery/results'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: `ewi_wingo_${mode}`, result: settledRow })
        }).catch(() => {});
        settleEwiWingoRound(mode, prevP, resolvedNum);
      }
    }
    prevActivePeriodRef.current = periodInfo.period;

    const pendingByPeriod = new Map<string, { mode: EwiWingoMode; periodNumber: string }>();
    for (const b of ewiWingoBets) {
      if (b.status !== 'pending' || b.userId !== user.id) continue;
      const activeForMode = getEwiWingoPeriodInfo(b.mode, nowMs, tzOffset).period;
      if (b.periodNumber !== activeForMode) {
        const key = `${b.mode}:${b.periodNumber}`;
        if (!settledRef.current.has(key)) {
          pendingByPeriod.set(key, { mode: b.mode, periodNumber: b.periodNumber });
        }
      }
    }

    if (pendingByPeriod.size > 0) {
      pendingByPeriod.forEach(({ mode: m, periodNumber: p }, key) => {
        settledRef.current.add(key);
        const resolvedNum = resolveModeRoundOutcome(m, p);
        const meta = getEwiWingoNumberMeta(resolvedNum);
        const settledRow: WinGoResult = {
          periodNumber: p,
          number: resolvedNum,
          color: meta.color,
          size: meta.size,
          time: formatTimeWithOffset(nowMs, tzOffset),
          source: 'local'
        };
        if (m === mode) {
          setServerResults((prev) => [settledRow, ...prev.filter((r) => r.periodNumber !== p)].slice(0, 20));
        }
        fetch(apiUrl('/api/lottery/results'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: `ewi_wingo_${m}`, result: settledRow })
        }).catch(() => {});
        settleEwiWingoRound(m, p, resolvedNum);
      });
    }
  }, [nowMs, periodInfo.period, mode, ewiWingoBets, user.id, tzOffset]);

  const isLocked = periodInfo.timeRemaining <= 5;

  useEffect(() => {
    if (isLocked && drawerOpen) {
      setDrawerOpen(false);
    }
  }, [isLocked, drawerOpen]);

  const openBetDrawer = (
    type: 'color' | 'number' | 'size',
    value: string | number,
    label: string,
    oddsText: string
  ) => {
    if (isLocked) {
      showToast('Betting closed for final 5 seconds!');
      return;
    }
    setBetSpec({ type, value, label, oddsText });
    setStake(10);
    setMultiplier(1);
    setDrawerOpen(true);
  };

  const handleConfirmBet = () => {
    if (!betSpec) return;
    if (isLocked) {
      showToast('Round locked! Wait for next period.');
      return;
    }
    const res = placeEwiWingoBet(mode, periodInfo.period, betSpec.type, betSpec.value, stake, multiplier);
    if (res.success) {
      setDrawerOpen(false);
    } else {
      showToast(res.message);
    }
  };

  const myBets = useMemo(
    () => ewiWingoBets.filter((b) => !user.id || b.userId === user.id).slice(0, 20),
    [ewiWingoBets, user.id]
  );

  const remMins = Math.floor(periodInfo.timeRemaining / 60);
  const remSecs = periodInfo.timeRemaining % 60;

  return (
    <div className="min-h-screen dw-ambient-canvas text-zinc-100 pb-24">
      <div className="sticky top-0 z-30 dw-hero-vault backdrop-blur-md text-white px-4 py-3 flex items-center justify-between shadow-md">
        <button
          type="button"
          onClick={() => goBack('home')}
          className="relative z-20 p-2 -ml-1.5 min-w-[40px] min-h-[40px] rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>
        <div className="flex items-center justify-center gap-2.5">
          <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#E5C88B]/50 shadow-[0_6px_16px_rgba(16,185,129,0.3)] bg-[#06221F] shrink-0">
            <img
              src={TileEwiWingoImg}
              alt="Deshi WinGo"
              className="w-full h-full object-cover"
              draggable={false}
            />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-display font-black text-[15px] tracking-wide text-white">
              Deshi WinGo
            </span>
            <span className="text-[9.5px] font-bold text-[#E5C88B]/90 tracking-wider uppercase">
              Min ৳10 · Live
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setNowMs(Date.now());
          }}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 active:rotate-180 transition-transform"
          aria-label="Refresh"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3.5 space-y-3.5">
        <div className="dw-glass-accent rounded-2xl px-4 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
              Playable Balance
            </div>
            <div className="text-2xl font-extrabold font-display dw-champagne-text tabular-nums leading-tight mt-0.5">
              ৳{Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)).toFixed(2)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('deposit');
              window.location.hash = '#/deposit';
            }}
            className="px-5 py-2.5 rounded-full dw-btn-primary text-white font-bold text-xs active:scale-95"
          >
            Deposit
          </button>
        </div>

        <div className="bg-[#120D10] rounded-2xl p-1.5 border border-white/[0.08] grid grid-cols-4 gap-1.5">
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`py-2.5 rounded-xl text-center transition-all active:scale-95 ${
                  active
                    ? 'bg-gradient-to-b from-[#F43F5E] via-[#DC2626] to-[#991B1B] border border-[#E5C88B]/50 text-white shadow-[0_6px_18px_-6px_rgba(220,38,38,0.65)]'
                    : 'bg-[#191316]/70 border border-white/[0.04] text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <div className="text-xs font-extrabold">{m.sec}</div>
                <div className={`text-[9px] font-bold ${active ? 'text-[#FDE68A]' : 'text-zinc-500'}`}>
                  {m.label}
                </div>
              </button>
            );
          })}
        </div>

        <div className="dw-glass-accent rounded-3xl p-4 text-white space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest bg-red-500/18 border border-red-400/35 px-2.5 py-0.5 rounded-lg text-[#FCA5A5]">
                <Clock className="w-3 h-3" />
                <span>Deshi WinGo {mode}</span>
              </div>
              <div className="text-[10.5px] font-medium text-zinc-400 mt-1.5">
                Period Number
              </div>
              <div className="text-sm font-mono font-bold tracking-wider tabular-nums text-white">
                {periodInfo.period}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[10px] font-bold text-[#E5C88B]/90 uppercase tracking-wider mb-1">
                {isLocked ? 'Drawing...' : 'Time Remaining'}
              </div>
              <div className="flex items-center gap-1 justify-end font-mono text-2xl font-bold tabular-nums">
                <span className="bg-gradient-to-b from-[#1B1316] to-[#0A0708] border border-white/[0.11] text-white px-2.5 py-1 rounded-xl shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)]">
                  {String(remMins).padStart(2, '0')}
                </span>
                <span className="text-[#E5C88B]/60">:</span>
                <span
                  className={`px-2.5 py-1 rounded-xl border shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)] ${
                    isLocked
                      ? 'bg-rose-950/80 border-rose-500/50 text-rose-400'
                      : 'bg-gradient-to-b from-[#1B1316] to-[#0A0708] border-[#E5C88B]/28 text-[#F6D992]'
                  }`}
                >
                  {String(remSecs).padStart(2, '0')}
                </span>
              </div>
            </div>
          </div>

          {historyRows.length > 0 && (
            <WinGoResultStage
              latest={historyRows[0]}
              recent={historyRows}
              isLocked={isLocked}
              label="Latest Draw"
            />
          )}
        </div>

        <div className="dw-glass-card rounded-3xl p-3.5 space-y-3 relative overflow-hidden">
          <WinGoCountdownOverlay seconds={isLocked ? periodInfo.timeRemaining : 0} />

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => openBetDrawer('color', 'green', 'Green', '')}
              className="py-3 min-h-[44px] rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-700 border border-emerald-300/35 text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.45)] active:scale-95 transition-all flex items-center justify-center"
            >
              <span className="font-display font-extrabold text-[13px]">Green</span>
            </button>
            <button
              type="button"
              onClick={() => openBetDrawer('color', 'violet', 'Violet', '4.5X')}
              className="py-3 min-h-[44px] rounded-2xl bg-gradient-to-b from-[#A855F7] via-[#7C3AED] to-[#6D28D9] border border-[#C4B5FD]/40 text-white shadow-[0_8px_20px_-6px_rgba(124,58,237,0.5)] active:scale-95 transition-all flex items-center justify-center"
            >
              <span className="font-display font-extrabold text-[13px]">Violet</span>
            </button>
            <button
              type="button"
              onClick={() => openBetDrawer('color', 'red', 'Red', '')}
              className="py-3 min-h-[44px] rounded-2xl bg-gradient-to-b from-rose-500 to-rose-700 border border-rose-300/35 text-white shadow-[0_8px_18px_-6px_rgba(244,63,94,0.45)] active:scale-95 transition-all flex items-center justify-center"
            >
              <span className="font-display font-extrabold text-[13px]">Red</span>
            </button>
          </div>

          <div className="bg-gradient-to-b from-[#171114] to-[#0E0A0C] p-3 rounded-2xl border border-white/[0.08]">
            <div className="flex items-center justify-between mb-2 px-0.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-300">
                Select Number
              </span>
              <span className="text-[9.5px] font-mono font-bold text-[#E5C88B]">9X PAYOUT</span>
            </div>
            <div className="grid grid-cols-5 gap-2 place-items-center">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                const dotCls =
                  num === 0
                    ? 'bg-gradient-to-r from-rose-500 to-[#7C3AED]'
                    : num === 5
                    ? 'bg-gradient-to-r from-emerald-500 to-[#7C3AED]'
                    : num % 2 === 1
                    ? 'bg-emerald-500'
                    : 'bg-rose-500';
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => openBetDrawer('number', num, `Number ${num}`, '9X')}
                    aria-label={`Bet on number ${num}`}
                    className="w-full aspect-square rounded-2xl bg-[#0A0709] border border-white/[0.06] hover:border-[#E5C88B]/45 flex flex-col items-center justify-center gap-1 shadow-[inset_0_2px_8px_rgba(0,0,0,0.82)] active:scale-90 transition-all"
                  >
                    <WinGoBall number={num} size="md" className="!flex !w-10 !h-10" />
                    <span className={`w-4 h-[3px] rounded-full ${dotCls}`} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => openBetDrawer('size', 'big', 'Big (5-9)', '')}
              className="py-3 min-h-[46px] px-3 rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#D97706] to-[#B45309] border border-[#FDE68A]/40 text-white whitespace-nowrap shadow-[0_8px_22px_-6px_rgba(217,119,6,0.48)] active:scale-[0.98] transition-all flex items-center justify-center"
            >
              <span className="font-display font-extrabold text-[15px] leading-tight">Big</span>
            </button>
            <button
              type="button"
              onClick={() => openBetDrawer('size', 'small', 'Small (0-4)', '')}
              className="py-3 min-h-[46px] px-3 rounded-2xl bg-gradient-to-r from-[#38BDF8] via-[#2563EB] to-[#1D4ED8] border border-sky-200/35 text-white whitespace-nowrap shadow-[0_8px_22px_-6px_rgba(37,99,235,0.45)] active:scale-[0.98] transition-all flex items-center justify-center"
            >
              <span className="font-display font-extrabold text-[15px] leading-tight">Small</span>
            </button>
          </div>
        </div>

        <div className="dw-glass-card rounded-3xl overflow-hidden">
          <div className="p-1.5 bg-[#0E0A0C] border-b border-white/[0.06] grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => setHistoryTab('history')}
              className={`py-2.5 rounded-xl text-[11px] font-bold transition-all ${
                historyTab === 'history'
                  ? 'dw-btn-primary text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              History
            </button>
            <button
              type="button"
              onClick={() => setHistoryTab('chart')}
              className={`py-2.5 rounded-xl text-[11px] font-bold transition-all ${
                historyTab === 'chart'
                  ? 'dw-btn-primary text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Chart
            </button>
            <button
              type="button"
              onClick={() => setHistoryTab('mybets')}
              className={`py-2.5 rounded-xl text-[11px] font-bold transition-all ${
                historyTab === 'mybets'
                  ? 'dw-btn-primary text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              My Bets ({myBets.length})
            </button>
          </div>

          {historyTab === 'history' ? (
            <div className="divide-y divide-white/[0.05] text-xs">
              <div className="grid grid-cols-4 px-3 py-2.5 bg-[#140E11] text-[10px] font-bold uppercase tracking-wider text-zinc-400 text-center">
                <div className="text-left">Period</div>
                <div>Number</div>
                <div>Big/Small</div>
                <div>Color</div>
              </div>
              {historyRows.map((row, idx) => (
                <div
                  key={row.periodNumber}
                  className={`grid grid-cols-4 px-3 py-2.5 items-center text-center ${
                    idx === 0 ? 'bg-[#EF4444]/[0.09]' : ''
                  }`}
                >
                  <div className="text-left font-mono text-[11px] font-semibold text-zinc-300 truncate flex items-center gap-1.5">
                    {idx === 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#E5C88B] shrink-0" />}
                    <span>{row.periodNumber.slice(-7)}</span>
                  </div>
                  <div className="flex items-center justify-center">
                    <WinGoBall number={row.number} size="sm" className="!flex" />
                  </div>
                  <div
                    className={`font-bold capitalize ${
                      row.size === 'big' ? 'text-[#FBBF24]' : 'text-sky-300'
                    }`}
                  >
                    {row.size}
                  </div>
                  <div className="flex items-center justify-center gap-1">
                    {row.color.includes('green') && <span className="w-3 h-3 rounded-full bg-emerald-500" />}
                    {row.color.includes('red') && <span className="w-3 h-3 rounded-full bg-rose-500" />}
                    {row.color.includes('violet') && <span className="w-3 h-3 rounded-full bg-[#8B5CF6]" />}
                  </div>
                </div>
              ))}
            </div>
          ) : historyTab === 'chart' ? (
            (() => {
              const rowH = 44;
              const rows = historyRows.slice(0, 12);
              const polylinePts = rows
                .map((r, idx) => {
                  const num = Math.max(0, Math.min(9, Number(r.number) || 0));
                  const x = num * 100 + 50;
                  const y = idx * rowH + rowH / 2;
                  return `${x},${y}`;
                })
                .join(' ');
              const ballCls = (d: number) =>
                d === 0
                  ? 'bg-gradient-to-br from-rose-500 via-rose-500 to-violet-600 text-white shadow-[0_0_8px_rgba(244,63,94,0.45)]'
                  : d === 5
                  ? 'bg-gradient-to-br from-emerald-500 via-emerald-500 to-violet-600 text-white shadow-[0_0_8px_rgba(16,185,129,0.45)]'
                  : d % 2 === 1
                  ? 'bg-emerald-500 text-white shadow-[0_0_8px_rgba(16,185,129,0.45)]'
                  : 'bg-rose-500 text-white shadow-[0_0_8px_rgba(244,63,94,0.45)]';
              return (
                <div>
                  <div className="bg-gradient-to-r from-[#1A0E10] via-[#2B0F14] to-[#311016] text-white px-3 py-2.5 flex items-center text-[11px] font-black">
                    <div className="w-[24%] text-left">Period</div>
                    <div className="flex-1 text-center">Number</div>
                    <div className="w-7 text-right">B/S</div>
                  </div>
                  <div className="px-3 divide-y divide-white/[0.06]">
                    {rows.length === 0 ? (
                      <div className="py-8 text-center text-xs text-zinc-400">
                        Waiting for Deshi WinGo draws...
                      </div>
                    ) : (
                      <div className="relative flex items-stretch">
                        <div className="w-[24%] divide-y divide-white/[0.06]">
                          {rows.map((row) => (
                            <div
                              key={`dwp_${row.periodNumber}`}
                              style={{ height: rowH }}
                              className="flex items-center font-mono text-[10.5px] font-bold text-zinc-300 tabular-nums truncate pr-1"
                            >
                              {row.periodNumber.slice(-7)}
                            </div>
                          ))}
                        </div>
                        <div className="flex-1 relative">
                          {rows.length >= 2 && (
                            <svg
                              viewBox={`0 0 1000 ${rows.length * rowH}`}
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
                            {rows.map((row) => {
                              const winDigit = Math.max(0, Math.min(9, Number(row.number) || 0));
                              return (
                                <div
                                  key={`dwm_${row.periodNumber}`}
                                  style={{ height: rowH }}
                                  className="grid grid-cols-10 place-items-center relative z-20"
                                >
                                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                                    const isWin = winDigit === d;
                                    return (
                                      <span
                                        key={d}
                                        className={`w-[18px] h-[18px] rounded-full text-[9.5px] font-black flex items-center justify-center tabular-nums ${
                                          isWin
                                            ? `${ballCls(d)} scale-110`
                                            : 'border border-white/[0.09] bg-[#161013] text-zinc-500'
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
                        <div className="w-7 flex flex-col divide-y divide-white/[0.06]">
                          {rows.map((row) => (
                            <div
                              key={`dwb_${row.periodNumber}`}
                              style={{ height: rowH }}
                              className="flex items-center justify-end"
                            >
                              <span
                                className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${
                                  row.size === 'big'
                                    ? 'bg-[#92400E] border border-[#E5C88B]/40 text-[#FDF6E7]'
                                    : 'bg-[#1E3A8A] border border-sky-300/35 text-sky-100'
                                }`}
                              >
                                {row.size === 'big' ? 'B' : 'S'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="p-3 space-y-2.5">
              {myBets.length === 0 ? (
                <div className="text-center py-6 text-xs text-zinc-400 font-semibold">
                  No Deshi WinGo bets placed yet.
                </div>
              ) : (
                myBets.map((b) => {
                  const matchedRow =
                    b.resultNumber !== undefined
                      ? {
                          number: b.resultNumber,
                          color: b.resultColor || ('green' as const),
                          size: b.resultSize || ('small' as const)
                        }
                      : historyRows.find((r) => r.periodNumber === b.periodNumber);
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
                  return (
                    <LotteryTradeDetailCard
                      key={b.id}
                      isExpanded={expandedBetId === b.id}
                      onToggle={() => setExpandedBetId((prev) => (prev === b.id ? null : b.id))}
                      onCopyOrderNumber={() => showToast('Order number copied!')}
                      item={{
                        id: b.id,
                        orderNumber: b.orderNumber || buildLotteryOrderNumber('DW', b.id),
                        periodNumber: b.periodNumber,
                        orderTime: b.orderTime || fallbackOrderTimestamp(b.periodNumber, b.time, tzOffset),
                        purchaseAmount: b.totalAmount,
                        quantity: b.multiplier || 1,
                        selectionShort: shortLabel,
                        selectionFull: `${b.mode.toUpperCase()} • ${b.type === 'number' ? `Number ${valStr}` : shortLabel}`,
                        selectionTone: tone,
                        status: b.status,
                        winAmount: b.winAmount,
                        countdownSec:
                          b.mode === mode && b.periodNumber === periodInfo.period && b.status === 'pending'
                            ? periodInfo.timeRemaining
                            : undefined,
                        gameKind: 'ewi_wingo',
                        wingoResult: matchedRow
                          ? { number: matchedRow.number, color: matchedRow.color, size: matchedRow.size }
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

      {drawerOpen && betSpec && !isLocked && (() => {
        const isBigBet = betSpec.type === 'size' && betSpec.value === 'big';
        const isSmallBet = betSpec.type === 'size' && betSpec.value === 'small';
        const drawerLabelCls = isBigBet
          ? 'text-[#F59E0B]'
          : isSmallBet
          ? 'text-sky-300'
          : 'text-[#E5C88B]';
        const drawerChipCls = isBigBet
          ? 'bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white border-[#FDE68A]/50'
          : isSmallBet
          ? 'bg-gradient-to-r from-[#38BDF8] to-[#2563EB] text-white border-sky-300/50'
          : 'bg-gradient-to-r from-[#EF4444] to-[#B91C1C] text-white border-[#E5C88B]/40';
        const drawerSolidCls = isBigBet
          ? 'bg-[#D97706]'
          : isSmallBet
          ? 'bg-[#2563EB]'
          : 'bg-[#DC2626]';
        const drawerBtnGrad = isBigBet
          ? 'from-[#F59E0B] via-[#D97706] to-[#B45309]'
          : isSmallBet
          ? 'from-[#38BDF8] via-[#2563EB] to-[#1D4ED8]'
          : 'from-[#EF4444] via-[#DC2626] to-[#991B1B]';
        return (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end justify-center">
          <div className="w-full max-w-md bg-[#120D10] border-t border-[#E5C88B]/20 rounded-t-3xl p-5 space-y-4 shadow-2xl animate-scale-up">
            <div className="flex items-center justify-between">
              <div>
                <div className={`text-[10px] font-black uppercase tracking-wider ${drawerLabelCls}`}>
                  Deshi WinGo {mode}
                </div>
                <div className="text-base font-black text-zinc-100">
                  Select: {betSpec.label} ({betSpec.oddsText})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="px-3 py-1 rounded-full bg-[#1C1418] border border-white/[0.08] text-xs font-bold text-zinc-300 hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-zinc-300">
                  Amount (Min ৳10)
                </span>
                <div className="flex items-center gap-1 bg-[#181215] border border-white/[0.12] rounded-xl px-2.5 py-1">
                  <span className={`text-xs font-black ${drawerLabelCls}`}>৳</span>
                  <input
                    type="number"
                    min={10}
                    value={stake || ''}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setStake(isNaN(val) ? 0 : Math.max(0, val));
                    }}
                    onBlur={() => {
                      if (!stake || stake < 10) setStake(10);
                    }}
                    className="w-20 bg-transparent text-right font-mono font-black text-sm text-zinc-100 focus:outline-none tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setStake(amt)}
                    className={`py-2 rounded-xl text-xs font-black border transition-all ${
                      stake === amt
                        ? drawerChipCls
                        : 'bg-[#181215] text-zinc-300 border-white/[0.09] hover:border-white/[0.18]'
                    }`}
                  >
                    ৳{amt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-zinc-300">Multiplier</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMultiplier((m) => Math.max(1, m - 1))}
                    className="w-8 h-8 rounded-lg bg-[#1C1418] border border-white/[0.08] text-zinc-100 font-black text-base flex items-center justify-center"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={multiplier || ''}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setMultiplier(isNaN(val) ? 1 : Math.min(999, Math.max(1, val)));
                    }}
                    className="w-14 h-8 rounded-lg border border-white/[0.12] bg-[#161013] text-center font-mono font-black text-sm text-zinc-100 focus:outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setMultiplier((m) => Math.min(999, m + 1))}
                    className={`w-8 h-8 rounded-lg ${drawerSolidCls} text-white font-black text-base flex items-center justify-center`}
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {MULTIPLIERS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMultiplier(m)}
                    className={`py-2 rounded-xl text-xs font-black border transition-all ${
                      multiplier === m
                        ? drawerChipCls
                        : 'bg-[#181215] text-zinc-300 border-white/[0.09] hover:border-white/[0.18]'
                    }`}
                  >
                    {m}X
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmBet}
              className={`w-full py-3.5 rounded-full bg-gradient-to-r ${drawerBtnGrad} text-white font-black text-sm shadow-md active:scale-98 flex items-center justify-center gap-2 tabular-nums`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Total Bet ৳{(Math.max(10, stake) * Math.max(1, multiplier)).toFixed(2)}</span>
            </button>
          </div>
        </div>
        );
      })()}
    </div>
  );
};
