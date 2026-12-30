import React, { useState, useEffect, useRef, useId } from 'react';
import { useApp } from '../context/AppContext';
import { K3Mode, K3Result } from '../types';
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
import { TileEwiK3Img } from '../components/DashboardArtwork';
import { computeDailyIssueInfo, nextIssueFromLatest } from '../utils/lotteryApi';
import {
  formatTimeWithOffset,
  getSyncedK3History,
  parseK3ForcedOutcome,
  resolveControlledK3Dice
} from '../utils/syncedMarkets';
import { apiUrl } from '../utils/phoneAndApi';
import {
  LotteryTradeDetailCard,
  buildLotteryOrderNumber,
  fallbackOrderTimestamp
} from '../components/LotteryTradeDetailCard';

const K3_TOTAL_MULTIPLIERS: Record<number, number> = {
  3: 207.36,
  4: 69.12,
  5: 34.56,
  6: 20.74,
  7: 13.83,
  8: 9.88,
  9: 8.3,
  10: 7.68,
  11: 7.68,
  12: 8.3,
  13: 9.88,
  14: 13.83,
  15: 20.74,
  16: 34.56,
  17: 69.12,
  18: 207.36
};

const K3_RULE_TIPS: Record<string, { title: string; body: string }> = {
  '2same_match': {
    title: '2 Matching Numbers (13.83X)',
    body: 'Choose one or more double numbers (11–66). You win if at least two of the 3 rolled dice show your selected digit (including triples).'
  },
  '2same_pair': {
    title: 'A Pair of Unique Numbers (69.12X)',
    body: 'Pick a matching pair (11–66) from the top row and a different single digit (1–6) from the bottom row. Wins if the 3 rolled dice match that exact pair + single number.'
  },
  '3same_exact': {
    title: '3 of the Same Number (207.36X)',
    body: 'Pick exact triples (111–666). Wins if all 3 rolled dice land on that exact number.'
  },
  '3same_any': {
    title: 'Any 3 of the Same Number (34.56X)',
    body: 'Wins whenever all 3 rolled dice show any matching triple (111, 222, 333, 444, 555, or 666).'
  },
  'diff_3': {
    title: '3 Different Numbers (34.56X)',
    body: 'Select 3 or more numbers (1–6) to form unique 3-dice combinations. Wins if all 3 rolled dice are distinct and match one of your chosen combinations.'
  },
  'diff_consec': {
    title: '3 Continuous Numbers (8.64X)',
    body: 'Wins if the 3 rolled dice form any sequential run in any order: 1-2-3, 2-3-4, 3-4-5, or 4-5-6.'
  },
  'diff_2': {
    title: '2 Different Numbers (6.91X)',
    body: 'Select 2 or more numbers (1–6) to form pairs. Wins if both digits of any chosen pair appear among the 3 rolled dice.'
  }
};

const K3TotalBall: React.FC<{ num: number; active?: boolean }> = ({ num, active = false }) => {
  const isRed = num % 2 === 1; // 3,5,7,9,11,13,15,17 red; 4,6,8,10,12,14,16,18 green
  const rimBackground = isRed
    ? 'linear-gradient(155deg, #FF6464 0%, #EC3A3A 60%, #C82323 100%)'
    : 'linear-gradient(155deg, #4FE18E 0%, #25B864 60%, #19944E 100%)';
  const innerGradient = isRed
    ? 'radial-gradient(circle at 38% 30%, #FFFFFF 0%, #FFF1F1 65%, #FACBC9 100%)'
    : 'radial-gradient(circle at 38% 30%, #FFFFFF 0%, #ECFFF4 65%, #BFF2D4 100%)';
  const textColor = isRed ? 'text-[#E33838]' : 'text-[#21A65B]';

  return (
    <div
      className={`relative w-12 h-12 rounded-full inline-flex items-center justify-center select-none overflow-hidden transition-transform ${
        active
          ? 'ring-2 ring-[#13131C] ring-offset-2 scale-105 shadow-[0_6px_14px_rgba(28, 36, 62,0.3)]'
          : 'shadow-[0_4px_10px_rgba(15,23,42,0.16)]'
      }`}
      style={{ background: rimBackground }}
    >
      <span className="pointer-events-none absolute top-[1px] left-1/2 -translate-x-1/2 w-[34%] h-[12%] rounded-full bg-[#0E0E15]/85" />
      <span className="pointer-events-none absolute bottom-[1px] left-1/2 -translate-x-1/2 w-[34%] h-[11%] rounded-full bg-white/45" />
      <span className="pointer-events-none absolute left-[1px] top-1/2 -translate-y-1/2 w-[11%] h-[32%] rounded-full bg-white/60" />
      <span className="pointer-events-none absolute right-[1px] top-1/2 -translate-y-1/2 w-[11%] h-[32%] rounded-full bg-white/45" />
      <span
        className="relative z-10 w-8 h-8 rounded-full flex items-center justify-center shadow-[inset_0_2px_4px_rgba(0,0,0,0.08)]"
        style={{ background: innerGradient }}
      >
        <span className={`font-black leading-none tracking-tight tabular-nums ${num >= 10 ? 'text-[17px]' : 'text-[19px]'} ${textColor}`}>
          {num}
        </span>
      </span>
    </div>
  );
};

interface K3SlipItem {
  betType: string;
  selection: string;
  label: string;
  payoutRate: number;
}

const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[27, 27], [73, 73]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[27, 27], [73, 27], [27, 73], [73, 73]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]],
  6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]]
};

const ADJACENT_FACES: Record<number, { top: number; left: number; right: number }> = {
  1: { top: 1, left: 3, right: 5 },
  2: { top: 2, left: 3, right: 1 },
  3: { top: 3, left: 4, right: 6 },
  4: { top: 4, left: 2, right: 6 },
  5: { top: 5, left: 4, right: 6 },
  6: { top: 6, left: 4, right: 5 }
};

function renderFacePips(faceVal: number) {
  const coords = PIP_LAYOUTS[faceVal] || PIP_LAYOUTS[1];
  const isYellow = faceVal === 1 || faceVal === 4;
  const r = faceVal === 1 ? 21 : faceVal === 2 || faceVal === 4 ? 11.5 : 10.5;
  return coords.map(([cx, cy], i) => (
    <circle
      key={i}
      cx={cx}
      cy={cy}
      r={r}
      fill={isYellow ? '#FFE600' : '#FFFFFF'}
    />
  ));
}

const Dice3DSvg: React.FC<{ value: number; size?: number; rolling?: boolean }> = ({
  value,
  size = 64,
  rolling = false
}) => {
  const uid = useId().replace(/:/g, '');
  const v = Math.min(6, Math.max(1, Math.round(value)));
  const faces = ADJACENT_FACES[v] || ADJACENT_FACES[1];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`flex-shrink-0 select-none transition-transform duration-100 ${
        rolling ? 'scale-105 animate-pulse' : ''
      }`}
      style={{ filter: 'drop-shadow(0 5px 6px rgba(0,0,0,0.34))' }}
    >
      <defs>
        <clipPath id={`clip_${uid}`}>
          <path d="M44 13.2 Q50 10 56 13.2 L80 25.8 Q86 29 86 35.5 L86 64.5 Q86 71 80 74.2 L56 86.8 Q50 90 44 86.8 L20 74.2 Q14 71 14 64.5 L14 35.5 Q14 29 20 25.8 Z" />
        </clipPath>
        <linearGradient id={`top_${uid}`} x1="50" y1="10" x2="50" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF6B78" />
          <stop offset="100%" stopColor="#FF3347" />
        </linearGradient>
        <linearGradient id={`left_${uid}`} x1="14" y1="29" x2="50" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F42539" />
          <stop offset="100%" stopColor="#CC0F24" />
        </linearGradient>
        <linearGradient id={`right_${uid}`} x1="50" y1="48" x2="86" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#CA1025" />
          <stop offset="100%" stopColor="#940717" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#clip_${uid})`}>
        <polygon points="50,10 86,29 50,48 14,29" fill={`url(#top_${uid})`} />
        <polygon points="14,29 50,48 50,90 14,71" fill={`url(#left_${uid})`} />
        <polygon points="50,48 86,29 86,71 50,90" fill={`url(#right_${uid})`} />
        <path
          d="M14 29 L50 48 L86 29 M50 48 L50 90"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <g transform="matrix(0.36 0.19 -0.36 0.19 50 10)">
          {renderFacePips(faces.top)}
        </g>
        <g transform="matrix(0.36 0.19 0 0.42 14 29)">
          {renderFacePips(faces.left)}
        </g>
        <g transform="matrix(0.36 -0.19 0 0.42 50 48)">
          {renderFacePips(faces.right)}
        </g>
      </g>
    </svg>
  );
};

export const K3Game: React.FC = () => {
  const {
    user,
    adminSettings,
    k3Bets,
    marketPools,
    placeK3Bet,
    settleK3Round,
    popLotteryQueue,
    setActiveTab,
    goBack,
    showToast,
    syncServerDataNow,
    unreadNotificationsCount,
    setIsNotificationOpen,
    markNotificationsRead
  } = useApp();

  const [mode, setMode] = useState<K3Mode>(() => {
    try {
      const init = sessionStorage.getItem('dw_init_k3_mode');
      sessionStorage.removeItem('dw_init_k3_mode');
      if (init === '1m' || init === '3m' || init === '5m' || init === '10m') return init;
    } catch {}
    return '1m';
  });
  const [periodInfo, setPeriodInfo] = useState(() => computeDailyIssueInfo('k3', mode));
  const [apiPeriod, setApiPeriod] = useState<string>('');
  const [history, setHistory] = useState<K3Result[]>([]);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [rollingDice, setRollingDice] = useState<[number, number, number]>([1, 5, 6]);
  const [activeBetTab, setActiveBetTab] = useState<'total' | '2same' | '3same' | 'different'>('total');
  const [activeRecordTab, setActiveRecordTab] = useState<'history' | 'chart' | 'my'>('history');
  const [chartTarget, setChartTarget] = useState<'sum' | 'd1' | 'd2' | 'd3'>('sum');
  const [expandedBetId, setExpandedBetId] = useState<string | null>(null);
  const [page, setPage] = useState<number>(1);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);

  const [activeRuleTip, setActiveRuleTip] = useState<{ title: string; body: string } | null>(null);
  const [selected2Match, setSelected2Match] = useState<number[]>([]);
  const [selected2PairTop, setSelected2PairTop] = useState<number[]>([]);
  const [selected2PairBot, setSelected2PairBot] = useState<number[]>([]);
  const [selected3Exact, setSelected3Exact] = useState<number[]>([]);
  const [selected3Any, setSelected3Any] = useState<boolean>(false);
  const [selectedDiff3, setSelectedDiff3] = useState<number[]>([]);
  const [selectedDiffConsec, setSelectedDiffConsec] = useState<boolean>(false);
  const [selectedDiff2, setSelectedDiff2] = useState<number[]>([]);

  const [betSlipItems, setBetSlipItems] = useState<K3SlipItem[] | null>(null);
  const [betBaseAmount, setBetBaseAmount] = useState<number>(10);
  const [betMultiplier, setBetMultiplier] = useState<number>(1);

  const activePeriodRef = useRef<string>('');
  const lastLatestIssueRef = useRef<string>('');
  const prevRemRef = useRef<number>(periodInfo.rem);
  const rollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const k3BetsRef = useRef(k3Bets);
  const marketPoolsRef = useRef(marketPools);
  const settleK3Ref = useRef(settleK3Round);
  const popQueueRef = useRef(popLotteryQueue);
  const adminSettingsRef = useRef(adminSettings);
  const controlModeRef = useRef(adminSettings.gameControlModes?.k3 || 'AUTO');
  const tzOffsetRef = useRef(adminSettings.timezoneOffsetMinutes ?? 360);

  useEffect(() => {
    k3BetsRef.current = k3Bets;
    marketPoolsRef.current = marketPools;
    settleK3Ref.current = settleK3Round;
    popQueueRef.current = popLotteryQueue;
    adminSettingsRef.current = adminSettings;
    controlModeRef.current = adminSettings.gameControlModes?.k3 || 'AUTO';
    tzOffsetRef.current = adminSettings.timezoneOffsetMinutes ?? 360;
  }, [k3Bets, marketPools, settleK3Round, popLotteryQueue, adminSettings]);

  useEffect(() => {
    if (!isRolling) return;
    let frame = 0;
    const spinId = setInterval(() => {
      frame += 1;
      setRollingDice([
        ((frame * 2) % 6) + 1,
        ((frame * 3 + 2) % 6) + 1,
        ((frame * 5 + 4) % 6) + 1
      ]);
    }, 85);
    return () => clearInterval(spinId);
  }, [isRolling]);

  useEffect(() => {
    setPage(1);
    setApiPeriod('');
    setIsRolling(false);
    const info = computeDailyIssueInfo('k3', mode);
    setPeriodInfo(info);
    activePeriodRef.current = info.period;
    prevRemRef.current = info.rem;

    const initialList = getSyncedK3History(mode, info.period, 50, Date.now());
    setHistory(initialList);
    if (initialList[0]?.periodNumber) {
      lastLatestIssueRef.current = initialList[0].periodNumber;
    }

    let cancelled = false;
    const syncK3ServerResults = async () => {
      try {
        const res = await fetch(apiUrl(`/api/lottery/results?key=${encodeURIComponent(`k3_${mode}`)}`), { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json().catch(() => null);
          if (!cancelled && data && Array.isArray(data.results) && data.results.length > 0) {
            setHistory((prev) => {
              const map = new Map<string, K3Result>();
              data.results.forEach((r: K3Result) => {
                if (r?.periodNumber) map.set(r.periodNumber, r);
              });
              const merged = [...data.results, ...prev.filter((r) => !map.has(r.periodNumber))];
              return merged.slice(0, 50);
            });
          }
        }
      } catch {}
    };
    syncK3ServerResults();

    const timer = setInterval(() => {
      const next = computeDailyIssueInfo('k3', mode);
      setPeriodInfo(next);
      const rolledOver = next.rem > prevRemRef.current;
      prevRemRef.current = next.rem;

      if (rolledOver) {
        const resolvingPeriod = activePeriodRef.current || next.period;
        const nextPeriodStr = nextIssueFromLatest(resolvingPeriod) || next.period;
        activePeriodRef.current = nextPeriodStr;
        setApiPeriod(nextPeriodStr);
        setBetSlipItems(null);
        setIsRolling(true);

        const normalizeK3Bet = (betType: string, selection: string, totalAmount: number) => {
          if (betType === 'total_num') return { betType: 'sum', selection, totalAmount };
          if (betType === 'total_prop') {
            return {
              betType: selection === 'Big' || selection === 'Small' ? 'size' : 'parity',
              selection,
              totalAmount
            };
          }
          if (betType === '2same_match' || betType === '2same_pair') {
            return { betType: '2same', selection, totalAmount };
          }
          if (betType === '3same_exact' || betType === '3same_any') {
            return { betType: '3same', selection, totalAmount };
          }
          return { betType: 'diff', selection, totalAmount };
        };

        const activeLocalBets = k3BetsRef.current
          .filter((b) => b.mode === mode && b.periodNumber === resolvingPeriod && b.status === 'pending')
          .map((b) => normalizeK3Bet(b.betType, b.selection, b.totalAmount));

        const poolEntry = marketPoolsRef.current?.[`k3_${mode}_${resolvingPeriod}`];
        const poolBets = poolEntry
          ? Object.entries(poolEntry.selections || {}).map(([key, total]) => {
              const sepIdx = key.indexOf(':');
              const bType = sepIdx >= 0 ? key.slice(0, sepIdx) : 'total_prop';
              const sel = sepIdx >= 0 ? key.slice(sepIdx + 1) : key;
              return normalizeK3Bet(bType, sel, Number(total) || 0);
            })
          : [];

        const mergedBets = poolBets.length > 0 ? poolBets : activeLocalBets;
        const queuedSpec = adminSettingsRef.current.queuedK3Outcomes?.[mode]?.[0];
        const forcedSpec = adminSettingsRef.current.nextK3Outcomes?.[mode];
        const forcedDice =
          parseK3ForcedOutcome(queuedSpec, mode, resolvingPeriod) ||
          parseK3ForcedOutcome(forcedSpec, mode, resolvingPeriod);
        if (queuedSpec && parseK3ForcedOutcome(queuedSpec, mode, resolvingPeriod)) {
          popQueueRef.current('k3', mode);
        }
        const drawnDice =
          forcedDice ||
          resolveControlledK3Dice(
            mode,
            resolvingPeriod,
            controlModeRef.current,
            mergedBets
          );

        if (rollTimeoutRef.current) clearTimeout(rollTimeoutRef.current);
        rollTimeoutRef.current = setTimeout(() => {
          rollTimeoutRef.current = null;
          if (cancelled) return;
          const sum = drawnDice[0] + drawnDice[1] + drawnDice[2];
          const uniq = new Set(drawnDice).size;
          const pattern =
            uniq === 1 ? '3 same numbers' : uniq === 2 ? '2 same numbers' : '3 different numbers';
          const newRow: K3Result = {
            periodNumber: resolvingPeriod,
            dice: drawnDice,
            sum,
            size: sum >= 11 ? 'Big' : 'Small',
            parity: sum % 2 === 0 ? 'Even' : 'Odd',
            pattern,
            time: formatTimeWithOffset(Date.now(), tzOffsetRef.current)
          };
          setHistory((prev) => [newRow, ...prev.filter((r) => r.periodNumber !== resolvingPeriod)].slice(0, 50));
          lastLatestIssueRef.current = resolvingPeriod;
          fetch(apiUrl('/api/lottery/results'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: `k3_${mode}`, result: newRow })
          }).catch(() => {});
          settleK3Ref.current(mode, resolvingPeriod, drawnDice);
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
  const displayedDice: [number, number, number] = isRolling
    ? rollingDice
    : history[0]?.dice || [1, 5, 6];
  const minStr = String(Math.floor(periodInfo.rem / 60)).padStart(2, '0');
  const secStr = String(periodInfo.rem % 60).padStart(2, '0');

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(history.length / pageSize));
  const pagedHistory = history.slice((page - 1) * pageSize, page * pageSize);
  const myModeBets = k3Bets.filter((b) => b.mode === mode);

  const buildComboItems = (tab: '2same' | '3same' | 'different'): K3SlipItem[] => {
    const items: K3SlipItem[] = [];
    if (tab === '2same') {
      [...selected2Match].sort((a, b) => a - b).forEach((d) => {
        items.push({ betType: '2same_match', selection: `${d}${d}`, label: `${d}${d}`, payoutRate: 13.83 });
      });
      [...selected2PairTop].sort((a, b) => a - b).forEach((p) => {
        [...selected2PairBot].sort((a, b) => a - b).forEach((s) => {
          if (p !== s) {
            items.push({ betType: '2same_pair', selection: `${p}${p}#${s}`, label: `${p}${p}+${s}`, payoutRate: 69.12 });
          }
        });
      });
    } else if (tab === '3same') {
      [...selected3Exact].sort((a, b) => a - b).forEach((d) => {
        items.push({ betType: '3same_exact', selection: `${d}${d}${d}`, label: `${d}${d}${d}`, payoutRate: 207.36 });
      });
      if (selected3Any) {
        items.push({ betType: '3same_any', selection: 'ANY', label: 'Any 3 Same', payoutRate: 34.56 });
      }
    } else if (tab === 'different') {
      const s3 = [...selectedDiff3].sort((a, b) => a - b);
      for (let i = 0; i < s3.length; i++) {
        for (let j = i + 1; j < s3.length; j++) {
          for (let k = j + 1; k < s3.length; k++) {
            const combo = `${s3[i]},${s3[j]},${s3[k]}`;
            items.push({ betType: 'diff_3', selection: combo, label: `${s3[i]}${s3[j]}${s3[k]}`, payoutRate: 34.56 });
          }
        }
      }
      if (selectedDiffConsec) {
        items.push({ betType: 'diff_consec', selection: 'CONSEC', label: '3 Continuous', payoutRate: 8.64 });
      }
      const s2 = [...selectedDiff2].sort((a, b) => a - b);
      for (let i = 0; i < s2.length; i++) {
        for (let j = i + 1; j < s2.length; j++) {
          const combo = `${s2[i]},${s2[j]}`;
          items.push({ betType: 'diff_2', selection: combo, label: `${s2[i]}&${s2[j]}`, payoutRate: 6.91 });
        }
      }
    }
    return items;
  };

  const pendingComboItems =
    activeBetTab === 'total' ? [] : buildComboItems(activeBetTab);

  const clearCurrentComboSelections = () => {
    setSelected2Match([]);
    setSelected2PairTop([]);
    setSelected2PairBot([]);
    setSelected3Exact([]);
    setSelected3Any(false);
    setSelectedDiff3([]);
    setSelectedDiffConsec(false);
    setSelectedDiff2([]);
  };

  const openSlip = (betType: string, selection: string, label: string, payoutRate: number) => {
    if (isLocked) {
      showToast('Betting locked for final 5 seconds');
      return;
    }
    setBetBaseAmount(10);
    setBetMultiplier(1);
    setBetSlipItems([{ betType, selection, label, payoutRate }]);
  };

  const openMultiSlip = (items: K3SlipItem[]) => {
    if (isLocked) {
      showToast('Betting locked for final 5 seconds');
      return;
    }
    if (items.length === 0) return;
    setBetBaseAmount(10);
    setBetMultiplier(1);
    setBetSlipItems(items);
  };

  const confirmBet = () => {
    if (!betSlipItems || betSlipItems.length === 0) return;
    if (isLocked) {
      showToast('Betting closed for final 5 seconds');
      setBetSlipItems(null);
      return;
    }
    const perItemCost = +(betBaseAmount * betMultiplier).toFixed(2);
    const totalCost = +(perItemCost * betSlipItems.length).toFixed(2);
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (!user.isLoggedIn) {
      showToast('Please log in first to place Deshi K3 bets!');
      return;
    }
    if (playableBal < totalCost) {
      showToast(`Need ৳${totalCost.toFixed(2)} playable balance for ${betSlipItems.length} bet(s)!`);
      return;
    }

    let placedCount = 0;
    for (const item of betSlipItems) {
      const res = placeK3Bet(
        mode,
        currentDisplayPeriod,
        item.betType,
        item.selection,
        betBaseAmount,
        betMultiplier,
        item.payoutRate
      );
      if (!res.success) {
        showToast(res.message);
        break;
      }
      placedCount += 1;
    }

    if (placedCount > 0) {
      showToast(
        placedCount === 1
          ? `Bet placed: ${betSlipItems[0].label} (৳${perItemCost.toFixed(2)})`
          : `Placed ${placedCount} Deshi K3 bets (৳${totalCost.toFixed(2)})!`
      );
      setBetSlipItems(null);
      clearCurrentComboSelections();
    }
  };

  const handleSubmitComboBet = () => {
    if (activeBetTab === 'total') return;
    const items = buildComboItems(activeBetTab);
    if (items.length === 0) {
      if (activeBetTab === '2same') {
        showToast('Pick 2 matching numbers or a pair + unique number');
      } else if (activeBetTab === '3same') {
        showToast('Pick a 3-same number or Any 3 of the same number');
      } else {
        showToast('Pick 3+ different, 3 continuous, or 2+ different numbers');
      }
      return;
    }
    openMultiSlip(items);
  };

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
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-[#E5C88B]/50 shadow-[0_6px_16px_rgba(99,102,241,0.35)] bg-[#0F1035] shrink-0">
              <img
                src={TileEwiK3Img}
                alt="Deshi K3"
                className="w-full h-full object-cover"
                draggable={false}
              />
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-display font-black text-[15px] tracking-wide text-white">Deshi K3</span>
              <span className="text-[8.5px] font-bold uppercase tracking-[0.18em] text-[#E5C88B]/90 mt-0.5">
                Dice Draw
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
          {(['1m', '3m', '5m', '10m'] as K3Mode[]).map((m) => {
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
                  <span>K3</span>
                </span>
                <span className={`text-[13px] font-extrabold font-display tracking-tight leading-tight tabular-nums ${active ? 'text-white' : 'text-zinc-300'}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="bg-[#0D0D12] rounded-3xl p-4 shadow-xs border border-white/[0.09] space-y-3.5 relative overflow-hidden">
          <div className="flex items-start justify-between gap-2">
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
              <div className="text-lg font-black text-zinc-100 tabular-nums tracking-tight mt-1">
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

          <div className="relative rounded-2xl p-[9px] bg-gradient-to-b from-[#00B86B] via-[#009F57] to-[#008946] shadow-[0_6px_14px_rgba(0,137,70,0.28)] border border-[#4ADE80]/50">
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

            <div className="bg-[#003F23] rounded-xl p-[6px] grid grid-cols-3 gap-[6px] shadow-[inset_0_3px_8px_rgba(0,0,0,0.5)]">
              {displayedDice.map((d, idx) => (
                <div
                  key={idx}
                  className="h-[88px] rounded-[10px] relative overflow-hidden bg-gradient-to-b from-[#5A676A] via-[#A0AEB1] to-[#627073] flex items-center justify-center shadow-[inset_0_6px_10px_rgba(0,0,0,0.38),inset_0_-6px_10px_rgba(0,0,0,0.35)] border border-white/15"
                >
                  <Dice3DSvg value={d} size={66} rolling={isRolling} />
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

          <div className="grid grid-cols-4 gap-1.5 bg-[#16161F] p-1 rounded-2xl">
            {(
              [
                { id: 'total', label: 'Total' },
                { id: '2same', label: '2 same' },
                { id: '3same', label: '3 same' },
                { id: 'different', label: 'Different' }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveBetTab(t.id)}
                className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                  activeBetTab === t.id
                    ? 'bg-gradient-to-r from-[#13131C] to-[#311016] text-white shadow-xs'
                    : 'text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeBetTab === 'total' && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-y-3 gap-x-2 place-items-center">
                {Array.from({ length: 16 }, (_, i) => i + 3).map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => openSlip('total_num', String(num), `Total ${num}`, K3_TOTAL_MULTIPLIERS[num])}
                    className="flex flex-col items-center gap-1 group active:scale-95 transition-transform"
                  >
                    <K3TotalBall num={num} />
                    <span className="text-[11px] font-bold text-zinc-400 tabular-nums group-hover:text-violet-300">
                      {K3_TOTAL_MULTIPLIERS[num]}X
                    </span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openSlip('total_prop', 'Small', 'Small (3-10)', 2)}
                  className="py-2.5 min-h-[44px] rounded-xl bg-gradient-to-b from-[#6BA6FF] to-[#5694F8] text-white font-black text-xs shadow-xs active:scale-95 transition-transform"
                >
                  <div className="text-[13px] leading-tight">Small</div>
                  <div className="text-[11px] opacity-95 font-bold tabular-nums">2X</div>
                </button>
                <button
                  type="button"
                  onClick={() => openSlip('total_prop', 'Big', 'Big (11-18)', 2)}
                  className="py-2.5 min-h-[44px] rounded-xl bg-gradient-to-b from-[#FFA852] to-[#FF9B3D] text-white font-black text-xs shadow-xs active:scale-95 transition-transform"
                >
                  <div className="text-[13px] leading-tight">Big</div>
                  <div className="text-[11px] opacity-95 font-bold tabular-nums">2X</div>
                </button>
                <button
                  type="button"
                  onClick={() => openSlip('total_prop', 'Even', 'Even Sum', 2)}
                  className="py-2.5 rounded-xl bg-gradient-to-b from-[#22C55E] to-[#16A34A] text-white font-black text-xs shadow-xs active:scale-95 transition-transform"
                >
                  <div className="text-[13px] leading-tight">Even</div>
                  <div className="text-[11px] opacity-95 font-bold tabular-nums">2X</div>
                </button>
                <button
                  type="button"
                  onClick={() => openSlip('total_prop', 'Odd', 'Odd Sum', 2)}
                  className="py-2.5 rounded-xl bg-gradient-to-b from-[#FB5B5B] to-[#EF4444] text-white font-black text-xs shadow-xs active:scale-95 transition-transform"
                >
                  <div className="text-[13px] leading-tight">Odd</div>
                  <div className="text-[11px] opacity-95 font-bold tabular-nums">2X</div>
                </button>
              </div>
            </div>
          )}

          {activeBetTab === '2same' && (
            <div className="space-y-4 text-xs">
              <div>
                <div className="flex items-center gap-1.5 font-bold text-zinc-100 mb-2">
                  <span>
                    2 matching numbers: odds(<span className="text-violet-300 tabular-nums">13.83</span>)
                  </span>
                  <button
                    type="button"
                    aria-label="2 matching numbers rule"
                    onClick={() => setActiveRuleTip(K3_RULE_TIPS['2same_match'])}
                    className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black inline-flex items-center justify-center hover:brightness-110 active:scale-95"
                  >
                    ?
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((d) => {
                    const active = selected2Match.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          setSelected2Match((prev) =>
                            active ? prev.filter((x) => x !== d) : [...prev, d]
                          )
                        }
                        className={`relative py-3 rounded-xl font-black text-sm tabular-nums transition-all active:scale-95 ${
                          active
                            ? 'bg-gradient-to-b from-[#EF4444] to-[#7E22CE] text-white shadow-sm ring-2 ring-purple-300'
                            : 'bg-violet-500/15 text-[#6B21A8] border border-violet-500/28 hover:bg-purple-100'
                        }`}
                      >
                        {d}{d}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 font-bold text-zinc-100 mb-2">
                  <span>
                    A pair of unique numbers: odds(<span className="text-violet-300 tabular-nums">69.12</span>)
                  </span>
                  <button
                    type="button"
                    aria-label="A pair of unique numbers rule"
                    onClick={() => setActiveRuleTip(K3_RULE_TIPS['2same_pair'])}
                    className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black inline-flex items-center justify-center hover:brightness-110 active:scale-95"
                  >
                    ?
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5 mb-2">
                  {[1, 2, 3, 4, 5, 6].map((d) => {
                    const active = selected2PairTop.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setSelected2PairTop((prev) =>
                            active ? prev.filter((x) => x !== d) : [...prev, d]
                          );
                          setSelected2PairBot((b) => b.filter((x) => x !== d));
                        }}
                        className={`py-2.5 rounded-xl font-black text-sm tabular-nums transition-all active:scale-95 ${
                          active
                            ? 'bg-gradient-to-b from-[#FB7185] to-[#E11D48] text-white shadow-sm ring-2 ring-rose-300'
                            : 'bg-rose-500/15 text-[#BE123C] border border-rose-500/30 hover:bg-rose-100'
                        }`}
                      >
                        {d}{d}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((d) => {
                    const active = selected2PairBot.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setSelected2PairBot((prev) =>
                            active ? prev.filter((x) => x !== d) : [...prev, d]
                          );
                          setSelected2PairTop((t) => t.filter((x) => x !== d));
                        }}
                        className={`py-2.5 rounded-xl font-black text-sm tabular-nums transition-all active:scale-95 ${
                          active
                            ? 'bg-gradient-to-b from-[#10B981] to-[#059669] text-white shadow-sm ring-2 ring-emerald-300'
                            : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeBetTab === '3same' && (
            <div className="space-y-4 text-xs">
              <div>
                <div className="flex items-center gap-1.5 font-bold text-zinc-100 mb-2">
                  <span>
                    3 of the same number: odds(<span className="text-violet-300 tabular-nums">207.36</span>)
                  </span>
                  <button
                    type="button"
                    aria-label="3 of the same number rule"
                    onClick={() => setActiveRuleTip(K3_RULE_TIPS['3same_exact'])}
                    className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black inline-flex items-center justify-center hover:brightness-110 active:scale-95"
                  >
                    ?
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((d) => {
                    const active = selected3Exact.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          setSelected3Exact((prev) =>
                            active ? prev.filter((x) => x !== d) : [...prev, d]
                          )
                        }
                        className={`py-3 rounded-xl font-black text-[13px] tabular-nums transition-all active:scale-95 ${
                          active
                            ? 'bg-gradient-to-b from-[#EF4444] to-[#7E22CE] text-white shadow-sm ring-2 ring-purple-300'
                            : 'bg-violet-500/15 text-[#6B21A8] border border-violet-500/28 hover:bg-purple-100'
                        }`}
                      >
                        {d}{d}{d}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 font-bold text-zinc-100 mb-2">
                  <span>
                    Any 3 of the same number: odds(<span className="text-violet-300 tabular-nums">34.56</span>)
                  </span>
                  <button
                    type="button"
                    aria-label="Any 3 of the same number rule"
                    onClick={() => setActiveRuleTip(K3_RULE_TIPS['3same_any'])}
                    className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black inline-flex items-center justify-center hover:brightness-110 active:scale-95"
                  >
                    ?
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected3Any((v) => !v)}
                  className={`w-full py-3 rounded-xl font-black text-xs transition-all active:scale-98 ${
                    selected3Any
                      ? 'bg-gradient-to-r from-[#FB7185] to-[#E11D48] text-white shadow-sm ring-2 ring-rose-300'
                      : 'bg-rose-500/15 text-[#BE123C] border border-rose-500/30 hover:bg-rose-100'
                  }`}
                >
                  Any 3 of the same number: odds
                </button>
              </div>
            </div>
          )}

          {activeBetTab === 'different' && (
            <div className="space-y-4 text-xs">
              <div>
                <div className="flex items-center gap-1.5 font-bold text-zinc-100 mb-2">
                  <span>
                    3 different numbers: odds(<span className="text-violet-300 tabular-nums">34.56</span>)
                  </span>
                  <button
                    type="button"
                    aria-label="3 different numbers rule"
                    onClick={() => setActiveRuleTip(K3_RULE_TIPS['diff_3'])}
                    className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black inline-flex items-center justify-center hover:brightness-110 active:scale-95"
                  >
                    ?
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((d) => {
                    const active = selectedDiff3.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          setSelectedDiff3((prev) =>
                            active ? prev.filter((x) => x !== d) : [...prev, d]
                          )
                        }
                        className={`py-2.5 rounded-xl font-black text-sm tabular-nums transition-all active:scale-95 ${
                          active
                            ? 'bg-gradient-to-b from-[#EF4444] to-[#7E22CE] text-white shadow-sm ring-2 ring-purple-300'
                            : 'bg-violet-500/15 text-[#6B21A8] border border-violet-500/28 hover:bg-purple-100'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 font-bold text-zinc-100 mb-2">
                  <span>
                    3 continuous numbers: odds(<span className="text-violet-300 tabular-nums">8.64</span>)
                  </span>
                  <button
                    type="button"
                    aria-label="3 continuous numbers rule"
                    onClick={() => setActiveRuleTip(K3_RULE_TIPS['diff_consec'])}
                    className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black inline-flex items-center justify-center hover:brightness-110 active:scale-95"
                  >
                    ?
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDiffConsec((v) => !v)}
                  className={`w-full py-2.5 rounded-xl font-black text-xs transition-all active:scale-98 ${
                    selectedDiffConsec
                      ? 'bg-gradient-to-r from-[#FB7185] to-[#E11D48] text-white shadow-sm ring-2 ring-rose-300'
                      : 'bg-rose-500/15 text-[#BE123C] border border-rose-500/30 hover:bg-rose-100'
                  }`}
                >
                  3 continuous numbers
                </button>
              </div>

              <div>
                <div className="flex items-center gap-1.5 font-bold text-zinc-100 mb-2">
                  <span>
                    2 different numbers: odds(<span className="text-violet-300 tabular-nums">6.91</span>)
                  </span>
                  <button
                    type="button"
                    aria-label="2 different numbers rule"
                    onClick={() => setActiveRuleTip(K3_RULE_TIPS['diff_2'])}
                    className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black inline-flex items-center justify-center hover:brightness-110 active:scale-95"
                  >
                    ?
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((d) => {
                    const active = selectedDiff2.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          setSelectedDiff2((prev) =>
                            active ? prev.filter((x) => x !== d) : [...prev, d]
                          )
                        }
                        className={`py-2.5 rounded-xl font-black text-sm tabular-nums transition-all active:scale-95 ${
                          active
                            ? 'bg-gradient-to-b from-[#EF4444] to-[#7E22CE] text-white shadow-sm ring-2 ring-purple-300'
                            : 'bg-violet-500/15 text-[#6B21A8] border border-violet-500/28 hover:bg-purple-100'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeBetTab !== 'total' && (
            <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                {pendingComboItems.length > 0 ? (
                  <div className="space-y-0.5">
                    <div className="text-[11px] font-black text-violet-300 tabular-nums">
                      {pendingComboItems.length} {pendingComboItems.length === 1 ? 'bet' : 'bets'} selected
                    </div>
                    <div className="text-[11px] font-semibold text-zinc-400 truncate">
                      {pendingComboItems.slice(0, 6).map((i) => i.label).join(', ')}
                      {pendingComboItems.length > 6 ? ` +${pendingComboItems.length - 6} more` : ''}
                    </div>
                  </div>
                ) : (
                  <span className="text-[11px] font-semibold text-zinc-400">
                    Tap numbers above to build your bet
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                {pendingComboItems.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCurrentComboSelections}
                    className="px-3 py-2 rounded-full bg-[#16161F] text-zinc-300 font-bold text-xs hover:bg-white/[0.12] active:scale-95"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSubmitComboBet}
                  disabled={isLocked}
                  className="px-4 py-2 rounded-full bg-gradient-to-r from-[#13131C] via-[#2B0F14] to-[#311016] text-white font-black text-xs shadow-sm active:scale-95 disabled:opacity-50"
                >
                  Bet Now
                </button>
              </div>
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
                    <th className="py-2 px-1 text-center font-bold">Sum</th>
                    <th className="py-2 px-2 rounded-r-xl text-right font-bold">Results</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {pagedHistory.map((row) => (
                    <tr key={row.periodNumber} className="hover:bg-violet-500/15">
                      <td className="py-2.5 px-2 font-mono text-[11px] font-bold text-zinc-300">
                        {row.periodNumber}
                      </td>
                      <td className="py-2.5 px-1 text-center text-[11px] font-bold text-zinc-300">
                        <span className="font-black text-zinc-100 mr-1">{row.sum}</span>
                        <span className={row.size === 'Big' ? 'text-[#F97316]' : 'text-[#3B82F6]'}>{row.size}</span>{' '}
                        <span className={row.parity === 'Even' ? 'text-emerald-400' : 'text-indigo-600'}>{row.parity}</span>
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center justify-end gap-1">
                          {row.dice.map((d, i) => (
                            <Dice3DSvg key={i} value={d} size={20} />
                          ))}
                        </div>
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
            const rows = history.slice(0, 15);
            const rowH = 38;
            const values = chartTarget === 'sum'
              ? Array.from({ length: 16 }, (_, i) => i + 3)
              : [1, 2, 3, 4, 5, 6];
            const getRowVal = (r: K3Result) =>
              chartTarget === 'sum'
                ? r.sum
                : chartTarget === 'd1'
                ? r.dice[0]
                : chartTarget === 'd2'
                ? r.dice[1]
                : r.dice[2];
            const colCount = values.length;
            const polylinePts = rows
              .map((r, idx) => {
                const v = getRowVal(r);
                const cIdx = Math.max(0, values.indexOf(v));
                const x = (cIdx + 0.5) * (1000 / colCount);
                const y = idx * rowH + rowH / 2;
                return `${x},${y}`;
              })
              .join(' ');
            const dotCls = (val: number) =>
              val % 2 === 1
                ? 'bg-emerald-500 text-white shadow-[0_0_8px_rgba(16,185,129,0.45)]'
                : 'bg-rose-500 text-white shadow-[0_0_8px_rgba(244,63,94,0.45)]';

            return (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'sum', label: 'Sum 3–18' },
                      { id: 'd1', label: 'Die 1' },
                      { id: 'd2', label: 'Die 2' },
                      { id: 'd3', label: 'Die 3' }
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setChartTarget(t.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold transition-all border ${
                        chartTarget === t.id
                          ? 'bg-gradient-to-r from-[#E11D48] to-[#BE123C] text-white border-[#FDE68A]/45 shadow-sm'
                          : 'bg-[#16161F] text-zinc-400 border-white/[0.07] hover:text-zinc-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl overflow-hidden border border-white/[0.08] bg-[#0B090E]">
                  <div className="bg-gradient-to-r from-[#1A0E10] via-[#2B0F14] to-[#311016] text-white px-2.5 py-2 flex items-center text-[10.5px] font-black">
                    <div className="w-[54px] text-left shrink-0">Period</div>
                    <div className="flex-1 text-center">
                      {chartTarget === 'sum' ? 'Total Sum (3–18)' : `${chartTarget.toUpperCase()} Value (1–6)`}
                    </div>
                    <div className="w-6 text-right shrink-0">B/S</div>
                  </div>

                  {rows.length === 0 ? (
                    <div className="py-8 text-center text-xs text-zinc-400">
                      Waiting for Deshi K3 draws...
                    </div>
                  ) : (
                    <div className="px-2.5 relative flex items-stretch divide-x divide-white/[0.04]">
                      <div className="w-[54px] shrink-0 divide-y divide-white/[0.06]">
                        {rows.map((row) => (
                          <div
                            key={`k3cp_${row.periodNumber}`}
                            style={{ height: rowH }}
                            className="flex items-center font-mono text-[10px] font-bold text-zinc-300 tabular-nums pr-1 truncate"
                          >
                            {row.periodNumber.slice(-6)}
                          </div>
                        ))}
                      </div>

                      <div className="flex-1 relative min-w-0">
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
                              strokeWidth={chartTarget === 'sum' ? '5' : '3.5'}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={polylinePts}
                            />
                          </svg>
                        )}

                        <div className="divide-y divide-white/[0.06]">
                          {rows.map((row) => {
                            const winVal = getRowVal(row);
                            return (
                              <div
                                key={`k3cm_${row.periodNumber}`}
                                style={{ height: rowH, gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
                                className="grid place-items-center relative z-20"
                              >
                                {values.map((v) => {
                                  const isWin = v === winVal;
                                  return (
                                    <span
                                      key={v}
                                      className={`rounded-full font-black flex items-center justify-center tabular-nums ${
                                        chartTarget === 'sum'
                                          ? 'w-[15px] h-[15px] text-[8px]'
                                          : 'w-[22px] h-[22px] text-[10.5px]'
                                      } ${
                                        isWin
                                          ? `${dotCls(v)} scale-110`
                                          : 'border border-white/[0.08] bg-[#141016] text-zinc-500'
                                      }`}
                                    >
                                      {v}
                                    </span>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="w-6 shrink-0 flex flex-col divide-y divide-white/[0.06]">
                        {rows.map((row) => {
                          const isBig = row.sum >= 11;
                          return (
                            <div
                              key={`k3cb_${row.periodNumber}`}
                              style={{ height: rowH }}
                              className="flex items-center justify-end"
                            >
                              <span
                                className={`w-[18px] h-[18px] rounded-full text-[9px] font-bold flex items-center justify-center ${
                                  isBig
                                    ? 'bg-[#92400E] border border-[#E5C88B]/40 text-[#FDF6E7]'
                                    : 'bg-[#1E3A8A] border border-sky-300/35 text-sky-100'
                                }`}
                              >
                                {isBig ? 'B' : 'S'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {activeRecordTab === 'my' && (
            <div className="space-y-2.5">
              {myModeBets.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-400">No Deshi K3 bets placed yet.</div>
              ) : (
                myModeBets.slice(0, 30).map((b) => {
                  const matchedRow = history.find((r) => r.periodNumber === b.periodNumber);
                  const diceVal = b.resultDice || matchedRow?.dice;
                  const sumVal =
                    typeof b.resultSum === 'number'
                      ? b.resultSum
                      : diceVal
                      ? diceVal[0] + diceVal[1] + diceVal[2]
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
                        orderNumber: b.orderNumber || buildLotteryOrderNumber('K3', b.id),
                        periodNumber: b.periodNumber,
                        orderTime: b.orderTime || fallbackOrderTimestamp(b.periodNumber, b.time, tzOffsetRef.current),
                        purchaseAmount: b.totalAmount,
                        quantity: b.multiplier || 1,
                        selectionShort: selStr.length <= 6 ? selStr : selStr.slice(0, 6),
                        selectionFull: `${b.betType.replace(/_/g, ' ').toUpperCase()}: ${selStr}`,
                        selectionTone: tone,
                        status: b.status,
                        winAmount: b.winAmount,
                        countdownSec:
                          b.mode === mode && b.periodNumber === currentDisplayPeriod && b.status === 'pending'
                            ? periodInfo.rem
                            : undefined,
                        gameKind: 'k3',
                        k3Result:
                          diceVal && typeof sumVal === 'number'
                            ? {
                                dice: diceVal,
                                sum: sumVal,
                                size: sumVal >= 11 ? 'Big' : 'Small',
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

      {betSlipItems && betSlipItems.length > 0 && (() => {
        const singleSel = betSlipItems.length === 1 ? betSlipItems[0].selection : '';
        const isBigSlip = singleSel === 'Big';
        const isSmallSlip = singleSel === 'Small';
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
            <div className={`bg-gradient-to-r ${headerGrad} -mx-5 -mt-5 px-5 py-3.5 rounded-t-3xl text-white flex items-center justify-between gap-2`}>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white/85">
                  Deshi K3 {mode.toUpperCase()} · {betSlipItems.length} {betSlipItems.length === 1 ? 'selection' : 'combinations'}
                </div>
                <div className="text-sm font-black truncate">
                  {betSlipItems.length === 1
                    ? `${betSlipItems[0].label} (${betSlipItems[0].payoutRate}X)`
                    : betSlipItems.slice(0, 4).map((i) => i.label).join(', ') +
                      (betSlipItems.length > 4 ? ` +${betSlipItems.length - 4}` : '')}
                </div>
              </div>
              <button type="button" onClick={() => setBetSlipItems(null)} className="p-1 rounded-full hover:bg-white/20 flex-shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs font-bold text-zinc-300">
              <span>Balance Unit</span>
              <div className="flex gap-1.5">
                {[1, 10, 100, 1000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setBetBaseAmount(v)}
                    className={`px-3 py-1.5 rounded-xl font-black tabular-nums ${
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
                  type="button"
                  onClick={() => setBetMultiplier(q)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black tabular-nums ${
                    betMultiplier === q ? `${activeBg} text-white` : 'bg-[#16161F] text-zinc-400'
                  }`}
                >
                  X{q}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBetSlipItems(null)}
                className="py-3 rounded-full bg-[#16161F] text-zinc-400 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmBet}
                className={`col-span-2 py-3 rounded-full bg-gradient-to-r ${btnGrad} text-white font-black text-xs shadow-md tabular-nums`}
              >
                Total amount ৳{(betBaseAmount * betMultiplier * betSlipItems.length).toFixed(2)}
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {activeRuleTip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={() => setActiveRuleTip(null)}
        >
          <div
            className="w-full max-w-xs bg-[#0D0D12] border border-white/[0.09] rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] px-4 py-3 text-white font-black text-xs flex items-center justify-between">
              <span>{activeRuleTip.title}</span>
              <button type="button" onClick={() => setActiveRuleTip(null)} className="p-0.5 rounded-full hover:bg-white/20">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 text-xs text-zinc-400 leading-relaxed">{activeRuleTip.body}</div>
            <div className="px-4 pb-4">
              <button
                type="button"
                onClick={() => setActiveRuleTip(null)}
                className="w-full py-2 rounded-full bg-gradient-to-r from-[#13131C] to-[#311016] text-white font-black text-xs"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-xs bg-[#0D0D12] border border-white/[0.09] rounded-3xl overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] p-4 text-white text-center font-black text-sm">
              Deshi K3 Rules
            </div>
            <div className="p-4 text-xs text-zinc-400 space-y-2 leading-relaxed">
              <p>3 dice roll each round (each 1-6).</p>
              <p><strong>Total:</strong> Predict the exact sum (3-18) up to 207.36X, or Small (3-10) / Big (11-18) / Even / Odd at 2X.</p>
              <p><strong>2 Same:</strong> Bet matching pairs (13.83X) or an exact pair + unique number (69.12X).</p>
              <p><strong>3 Same:</strong> Bet exact triples (207.36X) or Any 3 of the same number (34.56X).</p>
              <p><strong>Different:</strong> Bet 3 different numbers (34.56X), 3 continuous numbers (8.64X), or 2 different numbers (6.91X).</p>
            </div>
            <div className="p-4 pt-0">
              <button
                type="button"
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
