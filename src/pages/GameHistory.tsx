import React, { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, ChevronDown, Copy, Check } from 'lucide-react';
import { useApp, getLocalDateStr } from '../context/AppContext';
import { WinGoBall } from '../components/WinGoAssets';

type HistoryCategory = 'LOTTERY' | 'SLOTS' | 'CASINO' | 'TRADING';

interface NormalizedHistoryRecord {
  id: string;
  category: HistoryCategory;
  gameKey: string;
  providerLabel: string;
  typeLabel: string;
  timestampStr: string;
  dateKey: string;
  sortTs: number;
  period: string;
  orderNumber: string;
  selection: string;
  totalBet: number;
  actualAmount: number;
  handlingFee: number;
  winnings: number;
  profitLoss: number;
  status: 'won' | 'lost' | 'pending';
  wingoResultNumber?: number;
  k3Dice?: [number, number, number];
  d5Digits?: [number, number, number, number, number];
}

const CATEGORY_TABS: HistoryCategory[] = ['LOTTERY', 'SLOTS', 'CASINO', 'TRADING'];

const GAME_TYPE_OPTIONS: Record<HistoryCategory, Array<{ value: string; label: string }>> = {
  LOTTERY: [
    { value: 'all', label: 'All Lottery' },
    { value: 'wingo_30s', label: 'WinGo 30sec' },
    { value: 'wingo_1m', label: 'WinGo 1 Min' },
    { value: 'wingo_3m', label: 'WinGo 3 Min' },
    { value: 'wingo_5m', label: 'WinGo 5 Min' },
    { value: 'ewi_wingo', label: 'Deshi WinGo' },
    { value: 'k3', label: 'K3' },
    { value: '5d', label: '5D' }
  ],
  SLOTS: [
    { value: 'all', label: 'All Slots' },
    { value: 'mines', label: 'Mines' }
  ],
  CASINO: [
    { value: 'all', label: 'All Casino' },
    { value: 'aviator', label: 'Aviator' },
    { value: 'luckyjet', label: 'Lucky Jet' },
    { value: 'plane', label: 'Plane' },
    { value: 'coinflip', label: 'Coin Flip' },
    { value: 'roulette', label: 'Roulette' },
    { value: 'ludo', label: 'Ludo' },
    { value: 'sports', label: 'Sports' }
  ],
  TRADING: [
    { value: 'all', label: 'All Trading' },
    { value: 'binary', label: 'Binary / Gold' }
  ]
};

function parseTimestamp(timeStr?: string, idStr?: string): number {
  if (timeStr) {
    const normalized = timeStr.includes(' ') && !timeStr.includes('T')
      ? timeStr.replace(' ', 'T')
      : timeStr;
    const p = Date.parse(normalized);
    if (!Number.isNaN(p) && p > 1_000_000_000_000) return p;
    const pRaw = Date.parse(timeStr);
    if (!Number.isNaN(pRaw) && pRaw > 1_000_000_000_000) return pRaw;
  }
  if (idStr) {
    const m = String(idStr).match(/(\d{13})/);
    if (m) return Number(m[1]);
  }
  return Date.now();
}

function formatDateTime(ts: number, tzOffsetMin: number): { full: string; dateKey: string } {
  const shifted = new Date(ts + tzOffsetMin * 60_000);
  const y = shifted.getUTCFullYear();
  const mo = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const h = String(shifted.getUTCHours()).padStart(2, '0');
  const mi = String(shifted.getUTCMinutes()).padStart(2, '0');
  const s = String(shifted.getUTCSeconds()).padStart(2, '0');
  const dateKey = `${y}-${mo}-${d}`;
  return { full: `${dateKey} ${h}:${mi}:${s}`, dateKey };
}

function wingoModeLabel(mode: string): { key: string; label: string } {
  if (mode === '30s') return { key: 'wingo_30s', label: 'WinGo 30sec' };
  if (mode === '1m') return { key: 'wingo_1m', label: 'WinGo 1 Min' };
  if (mode === '3m') return { key: 'wingo_3m', label: 'WinGo 3 Min' };
  return { key: 'wingo_5m', label: 'WinGo 5 Min' };
}

function formatSelectionLabel(type: string, value: string | number): string {
  const valStr = String(value ?? '');
  const cap = valStr ? valStr.charAt(0).toUpperCase() + valStr.slice(1) : '';
  if (type === 'size') return `BigSmall : ${cap}`;
  if (type === 'color') return `Color : ${cap}`;
  if (type === 'number') return `Number : ${valStr}`;
  return cap || valStr;
}

function getOrderNumber(prefix: string, rawOrder?: string, period?: string, id?: string): string {
  if (rawOrder && rawOrder.length >= 12) return rawOrder;
  const digits = String(id || '').replace(/\D/g, '') || String(Date.now());
  const p = String(period || '').replace(/\D/g, '').slice(-8);
  return `${prefix}${p}${digits}`.slice(0, 26);
}

const DIE_PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]]
};

const K3MiniDie: React.FC<{ value: number }> = ({ value }) => {
  const n = Math.min(6, Math.max(1, Math.round(value)));
  const pips = DIE_PIPS[n] || DIE_PIPS[1];
  const isYellow = n === 4;
  return (
    <span
      className={`w-[22px] h-[22px] rounded-[5px] inline-flex items-center justify-center relative shadow-[0_2px_6px_rgba(0,0,0,0.45)] ${
        isYellow
          ? 'bg-gradient-to-br from-[#FCD34D] to-[#F59E0B] border border-amber-200/70'
          : 'bg-gradient-to-br from-[#FF5252] to-[#DC2626] border border-rose-300/60'
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-[18px] h-[18px]">
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={n === 1 ? 15 : 10.5}
            fill={isYellow ? '#DC2626' : '#FFFFFF'}
          />
        ))}
      </svg>
    </span>
  );
};

const TicketDot: React.FC = () => (
  <span className="relative flex items-center justify-center w-3.5 h-3.5 flex-shrink-0">
    <span className="w-3 h-3 rounded-full border border-purple-400/70 bg-purple-500/20 flex items-center justify-center">
      <span className="w-1.5 h-1.5 rounded-full bg-purple-300" />
    </span>
  </span>
);

function getWingoColorBadge(num: number): { label: string; styleClass: string } {
  if (num === 0) {
    return {
      label: 'Red Violet',
      styleClass:
        'bg-[linear-gradient(125deg,#EF4444_0%,#EF4444_50%,#A855F7_50%,#9333EA_100%)] text-white'
    };
  }
  if (num === 5) {
    return {
      label: 'Green Violet',
      styleClass:
        'bg-[linear-gradient(125deg,#10B981_0%,#10B981_50%,#A855F7_50%,#9333EA_100%)] text-white'
    };
  }
  if (num % 2 === 1) {
    return { label: 'Green', styleClass: 'bg-emerald-500 text-white' };
  }
  return { label: 'Red', styleClass: 'bg-rose-500 text-white' };
}

export const GameHistory: React.FC = () => {
  const {
    user,
    bets,
    ewiWingoBets,
    k3Bets,
    d5Bets,
    transactions,
    goBack,
    showToast,
    adminSettings
  } = useApp();

  const [category, setCategory] = useState<HistoryCategory>('LOTTERY');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedGameType, setSelectedGameType] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const tzOffset =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;

  const allRecords = useMemo<NormalizedHistoryRecord[]>(() => {
    const rows: NormalizedHistoryRecord[] = [];
    const uid = user?.id;

    // WinGo bets
    for (const b of bets || []) {
      if (uid && b.userId && b.userId !== uid) continue;
      const sortTs = parseTimestamp(b.orderTime || b.time, b.id);
      const { full, dateKey } = formatDateTime(sortTs, tzOffset);
      const { key, label } = wingoModeLabel(b.mode);
      const totalBet = Number(b.totalAmount ?? b.amount ?? 0);
      const handlingFee = Number((totalBet * 0.02).toFixed(2));
      const actualAmount = Number((totalBet - handlingFee).toFixed(2));
      const winnings = b.status === 'won' ? Number(b.winAmount || 0) : 0;
      const profitLoss =
        b.status === 'won'
          ? Number((winnings - totalBet).toFixed(2))
          : b.status === 'lost'
          ? Number((-totalBet).toFixed(2))
          : 0;
      rows.push({
        id: `wg-${b.id}`,
        category: 'LOTTERY',
        gameKey: key,
        providerLabel: 'ARLottery',
        typeLabel: label,
        timestampStr: full,
        dateKey,
        sortTs,
        period: b.periodNumber || '',
        orderNumber: getOrderNumber('WG', b.orderNumber, b.periodNumber, b.id),
        selection: formatSelectionLabel(b.type, b.value),
        totalBet,
        actualAmount,
        handlingFee,
        winnings,
        profitLoss,
        status: b.status || 'pending',
        wingoResultNumber: typeof b.resultNumber === 'number' ? b.resultNumber : undefined
      });
    }

    // Deshi WinGo bets
    for (const b of ewiWingoBets || []) {
      if (uid && b.userId && b.userId !== uid) continue;
      const sortTs = parseTimestamp(b.orderTime || b.time, b.id);
      const { full, dateKey } = formatDateTime(sortTs, tzOffset);
      const totalBet = Number(b.totalAmount ?? b.amount ?? 0);
      const handlingFee = Number((totalBet * 0.02).toFixed(2));
      const actualAmount = Number((totalBet - handlingFee).toFixed(2));
      const winnings = b.status === 'won' ? Number(b.winAmount || 0) : 0;
      const profitLoss =
        b.status === 'won'
          ? Number((winnings - totalBet).toFixed(2))
          : b.status === 'lost'
          ? Number((-totalBet).toFixed(2))
          : 0;
      rows.push({
        id: `ewi-${b.id}`,
        category: 'LOTTERY',
        gameKey: 'ewi_wingo',
        providerLabel: 'ARLottery',
        typeLabel: `Deshi WinGo ${b.mode || ''}`.trim(),
        timestampStr: full,
        dateKey,
        sortTs,
        period: b.periodNumber || '',
        orderNumber: getOrderNumber('DW', b.orderNumber, b.periodNumber, b.id),
        selection: formatSelectionLabel(b.type, b.value),
        totalBet,
        actualAmount,
        handlingFee,
        winnings,
        profitLoss,
        status: b.status || 'pending',
        wingoResultNumber: typeof b.resultNumber === 'number' ? b.resultNumber : undefined
      });
    }

    // K3 bets
    for (const b of k3Bets || []) {
      if (uid && b.userId && b.userId !== uid) continue;
      const sortTs = parseTimestamp(b.orderTime || b.time, b.id);
      const { full, dateKey } = formatDateTime(sortTs, tzOffset);
      const modeText =
        b.mode === '1m' ? '1 Min' : b.mode === '3m' ? '3 Min' : b.mode === '5m' ? '5 Min' : '10 Min';
      const totalBet = Number(b.totalAmount ?? b.amount ?? 0);
      const handlingFee = Number((totalBet * 0.02).toFixed(2));
      const actualAmount = Number((totalBet - handlingFee).toFixed(2));
      const winnings = b.status === 'won' ? Number(b.winAmount || 0) : 0;
      const profitLoss =
        b.status === 'won'
          ? Number((winnings - totalBet).toFixed(2))
          : b.status === 'lost'
          ? Number((-totalBet).toFixed(2))
          : 0;
      const prettyType = b.betType ? `${b.betType} : ${b.selection}` : `SumBigSmall : ${b.selection}`;
      rows.push({
        id: `k3-${b.id}`,
        category: 'LOTTERY',
        gameKey: 'k3',
        providerLabel: 'ARLottery',
        typeLabel: `K3 ${modeText}`,
        timestampStr: full,
        dateKey,
        sortTs,
        period: b.periodNumber || '',
        orderNumber: getOrderNumber('K3', b.orderNumber, b.periodNumber, b.id),
        selection: prettyType,
        totalBet,
        actualAmount,
        handlingFee,
        winnings,
        profitLoss,
        status: b.status || 'pending',
        k3Dice: Array.isArray(b.resultDice) && b.resultDice.length === 3 ? b.resultDice : undefined
      });
    }

    // 5D bets
    for (const b of d5Bets || []) {
      if (uid && b.userId && b.userId !== uid) continue;
      const sortTs = parseTimestamp(b.orderTime || b.time, b.id);
      const { full, dateKey } = formatDateTime(sortTs, tzOffset);
      const modeText =
        b.mode === '1m' ? '1 Min' : b.mode === '3m' ? '3 Min' : b.mode === '5m' ? '5 Min' : '10 Min';
      const totalBet = Number(b.totalAmount ?? b.amount ?? 0);
      const handlingFee = Number((totalBet * 0.02).toFixed(2));
      const actualAmount = Number((totalBet - handlingFee).toFixed(2));
      const winnings = b.status === 'won' ? Number(b.winAmount || 0) : 0;
      const profitLoss =
        b.status === 'won'
          ? Number((winnings - totalBet).toFixed(2))
          : b.status === 'lost'
          ? Number((-totalBet).toFixed(2))
          : 0;
      rows.push({
        id: `d5-${b.id}`,
        category: 'LOTTERY',
        gameKey: '5d',
        providerLabel: 'ARLottery',
        typeLabel: `5D ${modeText}`,
        timestampStr: full,
        dateKey,
        sortTs,
        period: b.periodNumber || '',
        orderNumber: getOrderNumber('5D', b.orderNumber, b.periodNumber, b.id),
        selection: `${b.position || 'SUM'} : ${b.selection}`,
        totalBet,
        actualAmount,
        handlingFee,
        winnings,
        profitLoss,
        status: b.status || 'pending',
        d5Digits:
          Array.isArray(b.resultDigits) && b.resultDigits.length === 5 ? b.resultDigits : undefined
      });
    }

    // Non-lottery transactions (Slots, Casino, Trading)
    const txMap: Record<
      string,
      { category: HistoryCategory; gameKey: string; provider: string; label: string; isWin: boolean }
    > = {
      mines_bet: { category: 'SLOTS', gameKey: 'mines', provider: 'Slots Arena', label: 'Mines', isWin: false },
      mines_win: { category: 'SLOTS', gameKey: 'mines', provider: 'Slots Arena', label: 'Mines', isWin: true },
      aviator_bet: { category: 'CASINO', gameKey: 'aviator', provider: 'Live Casino', label: 'Aviator', isWin: false },
      aviator_win: { category: 'CASINO', gameKey: 'aviator', provider: 'Live Casino', label: 'Aviator', isWin: true },
      luckyjet_bet: { category: 'CASINO', gameKey: 'luckyjet', provider: 'Live Casino', label: 'Lucky Jet', isWin: false },
      luckyjet_win: { category: 'CASINO', gameKey: 'luckyjet', provider: 'Live Casino', label: 'Lucky Jet', isWin: true },
      plane_bet: { category: 'CASINO', gameKey: 'plane', provider: 'Live Casino', label: 'Plane', isWin: false },
      plane_win: { category: 'CASINO', gameKey: 'plane', provider: 'Live Casino', label: 'Plane', isWin: true },
      coinflip_bet: { category: 'CASINO', gameKey: 'coinflip', provider: 'Live Casino', label: 'Coin Flip', isWin: false },
      coinflip_win: { category: 'CASINO', gameKey: 'coinflip', provider: 'Live Casino', label: 'Coin Flip', isWin: true },
      roulette_bet: { category: 'CASINO', gameKey: 'roulette', provider: 'Live Casino', label: 'Roulette', isWin: false },
      roulette_win: { category: 'CASINO', gameKey: 'roulette', provider: 'Live Casino', label: 'Roulette', isWin: true },
      ludo_bet: { category: 'CASINO', gameKey: 'ludo', provider: 'Live Casino', label: 'Ludo', isWin: false },
      ludo_win: { category: 'CASINO', gameKey: 'ludo', provider: 'Live Casino', label: 'Ludo', isWin: true },
      sports_bet: { category: 'CASINO', gameKey: 'sports', provider: 'Sportsbook', label: 'Sports', isWin: false },
      sports_win: { category: 'CASINO', gameKey: 'sports', provider: 'Sportsbook', label: 'Sports', isWin: true },
      binary_bet: { category: 'TRADING', gameKey: 'binary', provider: 'Binary Trade', label: 'Binary / Gold', isWin: false },
      binary_win: { category: 'TRADING', gameKey: 'binary', provider: 'Binary Trade', label: 'Binary / Gold', isWin: true }
    };

    for (const tx of transactions || []) {
      if (uid && tx.userId && tx.userId !== uid) continue;
      const meta = txMap[tx.type];
      if (!meta) continue;
      const sortTs = parseTimestamp(tx.time, tx.id);
      const { full, dateKey } = formatDateTime(sortTs, tzOffset);
      const amt = Math.abs(Number(tx.amount) || 0);
      rows.push({
        id: `tx-${tx.id}`,
        category: meta.category,
        gameKey: meta.gameKey,
        providerLabel: meta.provider,
        typeLabel: meta.label,
        timestampStr: full,
        dateKey,
        sortTs,
        period: getLocalDateStr(new Date(sortTs), tzOffset).replace(/-/g, ''),
        orderNumber: getOrderNumber(meta.gameKey.slice(0, 2).toUpperCase(), undefined, undefined, tx.id),
        selection: tx.detail || tx.title || (meta.isWin ? 'Payout' : 'Entry'),
        totalBet: meta.isWin ? 0 : amt,
        actualAmount: meta.isWin ? 0 : amt,
        handlingFee: 0,
        winnings: meta.isWin ? amt : 0,
        profitLoss: meta.isWin ? amt : -amt,
        status: meta.isWin ? 'won' : 'lost'
      });
    }

    return rows.sort((a, b) => b.sortTs - a.sortTs);
  }, [bets, ewiWingoBets, k3Bets, d5Bets, transactions, user?.id, tzOffset]);

  const filteredRecords = useMemo(() => {
    return allRecords.filter((rec) => {
      if (rec.category !== category) return false;
      if (selectedGameType !== 'all' && rec.gameKey !== selectedGameType) return false;
      if (selectedDate && rec.dateKey !== selectedDate) return false;
      return true;
    });
  }, [allRecords, category, selectedGameType, selectedDate]);

  const handleCategoryChange = (next: HistoryCategory) => {
    setCategory(next);
    setSelectedGameType('all');
  };

  const handleCopyOrder = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    showToast('Order number copied');
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  };

  const gameOptions = GAME_TYPE_OPTIONS[category];

  return (
    <div className="min-h-screen bg-[#050507] text-white pb-20">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#0A0A10]/95 backdrop-blur-md border-b border-white/[0.06] px-4 py-3.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => goBack('account')}
          aria-label="Back"
          className="w-9 h-9 -ml-1.5 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>
        <h1 className="font-display font-bold text-[17px] tracking-wide text-white">
          Game History
        </h1>
        <div className="w-9" />
      </header>

      <div className="px-3.5 pt-3.5 space-y-3.5">
        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => handleCategoryChange(tab)}
                className={`px-4 py-2 rounded-lg text-[11.5px] font-bold tracking-wider whitespace-nowrap transition-all duration-200 flex-shrink-0 ${
                  active
                    ? 'bg-gradient-to-r from-[#C026D3] via-[#9333EA] to-[#6366F1] text-white shadow-[0_6px_18px_rgba(147,51,234,0.45)] border border-fuchsia-300/35'
                    : 'bg-[#111018] border border-purple-500/45 text-purple-200/90 hover:border-purple-400/75 hover:text-white'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Date & Game Type Filters */}
        <div className="grid grid-cols-2 gap-2.5">
          <label className="relative flex items-center bg-[#0F0E15] border border-white/[0.12] rounded-xl px-3 h-11 cursor-pointer focus-within:border-purple-500/70 transition-colors">
            <span
              className={`text-xs font-medium truncate pr-6 ${
                selectedDate ? 'text-white font-mono tabular-nums' : 'text-zinc-300'
              }`}
            >
              {selectedDate || 'Select Date'}
            </span>
            <Calendar className="w-4 h-4 text-purple-300/80 absolute right-3 pointer-events-none" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              aria-label="Select Date"
            />
          </label>

          <div className="relative flex items-center bg-[#0F0E15] border border-white/[0.12] rounded-xl h-11 focus-within:border-purple-500/70 transition-colors">
            <select
              value={selectedGameType}
              onChange={(e) => setSelectedGameType(e.target.value)}
              aria-label="Select game type"
              className="w-full h-full bg-transparent text-xs font-medium text-zinc-200 pl-3 pr-8 appearance-none focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#12111A] text-white">
                Select game type
              </option>
              {gameOptions
                .filter((opt) => opt.value !== 'all')
                .map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#12111A] text-white">
                    {opt.label}
                  </option>
                ))}
            </select>
            <ChevronDown className="w-4 h-4 text-zinc-300 absolute right-3 pointer-events-none" />
          </div>
        </div>

        {/* Ticket History List */}
        {filteredRecords.length === 0 ? (
          <div className="bg-[#121217] border border-white/[0.07] rounded-2xl py-16 px-6 text-center space-y-2 mt-2">
            <div className="text-sm font-bold text-zinc-200">No game records found</div>
            <div className="text-xs text-zinc-500">
              {selectedDate || selectedGameType !== 'all'
                ? 'Try clearing your date or game filter.'
                : 'Your bets and results will appear here.'}
            </div>
            {(selectedDate || selectedGameType !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDate('');
                  setSelectedGameType('all');
                }}
                className="mt-3 px-4 py-2 rounded-lg bg-purple-500/20 border border-purple-500/40 text-purple-200 text-xs font-semibold hover:bg-purple-500/30 transition-colors"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredRecords.map((rec) => {
              const isWin = rec.status === 'won';
              const isLose = rec.status === 'lost';
              const statusText = isWin ? 'Win' : isLose ? 'Lose' : 'Pending';
              const statusClass = isWin
                ? 'text-emerald-400'
                : isLose
                ? 'text-rose-400'
                : 'text-purple-300';

              return (
                <article
                  key={rec.id}
                  className="relative bg-[#121217] border border-white/[0.07] rounded-2xl px-4 pt-3.5 pb-4 shadow-[0_10px_28px_rgba(0,0,0,0.45)] overflow-hidden"
                >
                  {/* Header row */}
                  <div className="flex items-start justify-between pb-3 border-b border-white/[0.07]">
                    <div>
                      <h2 className="font-display font-bold text-[15px] text-white leading-tight">
                        {rec.providerLabel}
                      </h2>
                      <div className="text-[11px] font-mono text-zinc-400 mt-0.5 tabular-nums">
                        {rec.timestampStr}
                      </div>
                    </div>
                    <span className={`font-bold text-xs pt-1 ${statusClass}`}>{statusText}</span>
                  </div>

                  {/* Timeline Details */}
                  <div className="relative py-3 space-y-2.5 text-[12.5px]">
                    {/* Vertical subtle connecting line */}
                    <span
                      aria-hidden="true"
                      className="absolute left-[6.5px] top-5 bottom-5 w-px bg-purple-500/25"
                    />

                    <div className="relative flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 text-zinc-300 min-w-0">
                        <TicketDot />
                        <span className="text-zinc-300 font-medium">Type</span>
                      </div>
                      <span className="font-semibold text-white text-right truncate">
                        {rec.typeLabel}
                      </span>
                    </div>

                    <div className="relative flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 text-zinc-300">
                        <TicketDot />
                        <span className="text-zinc-300 font-medium">Period</span>
                      </div>
                      <span className="font-mono font-semibold text-white tabular-nums tracking-tight">
                        {rec.period || '—'}
                      </span>
                    </div>

                    <div className="relative space-y-1">
                      <div className="flex items-center gap-2.5 text-zinc-300">
                        <TicketDot />
                        <span className="text-zinc-300 font-medium">Order number</span>
                      </div>
                      <div className="flex items-center justify-end gap-2 pl-6">
                        <span className="font-mono font-semibold text-white text-[12px] tracking-tight break-all text-right tabular-nums">
                          {rec.orderNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyOrder(rec.id, rec.orderNumber)}
                          aria-label="Copy order number"
                          className="p-1 rounded-md text-purple-300/85 hover:text-purple-200 hover:bg-purple-500/15 active:scale-90 transition-all flex-shrink-0"
                        >
                          {copiedId === rec.id ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="relative flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 text-zinc-300">
                        <TicketDot />
                        <span className="text-zinc-300 font-medium">Select</span>
                      </div>
                      <span className="font-semibold text-white text-right max-w-[60%] truncate">
                        {rec.selection}
                      </span>
                    </div>

                    <div className="relative flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 text-zinc-300">
                        <TicketDot />
                        <span className="text-zinc-300 font-medium">Total bet</span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-white tabular-nums">
                        <img
                          src="/assets/brand/gold-coin-transparent.png"
                          alt=""
                          className="w-4 h-4 object-contain select-none"
                          draggable={false}
                        />
                        <span>৳{rec.totalBet.toFixed(2)}</span>
                      </span>
                    </div>
                  </div>

                  {/* Ticket Dashed Divider with Punch Notches */}
                  <div className="relative my-1.5 -mx-4 flex items-center">
                    <span className="w-3.5 h-3.5 -ml-1.5 rounded-full bg-[#050507] border-r border-white/[0.07] flex-shrink-0" />
                    <div className="flex-1 border-t border-dashed border-white/[0.14]" />
                    <span className="w-3.5 h-3.5 -mr-1.5 rounded-full bg-[#050507] border-l border-white/[0.07] flex-shrink-0" />
                  </div>

                  {/* Lottery / Game Results */}
                  <div className="pt-2.5 pb-3.5 space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <TicketDot />
                      <span className="font-bold text-[13.5px] text-white">
                        {rec.category === 'LOTTERY' ? 'Lottery results' : 'Result'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 pl-0">
                      <TicketDot />
                      {typeof rec.wingoResultNumber === 'number' ? (
                        (() => {
                          const num = rec.wingoResultNumber;
                          const isBig = num >= 5;
                          const badge = getWingoColorBadge(num);
                          return (
                            <div className="flex items-center gap-2 flex-wrap">
                              <WinGoBall number={num} size="xs" />
                              <span
                                className={`px-2.5 py-0.5 rounded-[5px] text-[11px] font-bold ${
                                  isBig
                                    ? 'bg-gradient-to-r from-[#C026D3] to-[#9333EA] text-white'
                                    : 'bg-[#60A5FA] text-white'
                                }`}
                              >
                                {isBig ? 'Big' : 'Small'}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-[5px] text-[11px] font-bold ${badge.styleClass}`}
                              >
                                {badge.label}
                              </span>
                            </div>
                          );
                        })()
                      ) : rec.k3Dice ? (
                        <div className="flex items-center gap-1.5">
                          {rec.k3Dice.map((d, idx) => (
                            <K3MiniDie key={idx} value={d} />
                          ))}
                        </div>
                      ) : rec.d5Digits ? (
                        <div className="flex items-center gap-1.5">
                          {rec.d5Digits.map((d, idx) => (
                            <span
                              key={idx}
                              className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 text-white text-[11px] font-mono font-bold inline-flex items-center justify-center"
                            >
                              {d}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-zinc-300">
                          {statusText}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bottom 2x2 Stat Grid */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-[#1C1C23] border border-white/[0.05] rounded-lg py-2.5 px-2 text-center">
                      <div className="font-mono font-bold text-[13.5px] text-white tabular-nums">
                        ৳{rec.actualAmount.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">Actual amount</div>
                    </div>
                    <div className="bg-[#1C1C23] border border-white/[0.05] rounded-lg py-2.5 px-2 text-center">
                      <div className="font-mono font-bold text-[13.5px] text-white tabular-nums">
                        ৳{rec.winnings.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">Winnings</div>
                    </div>
                    <div className="bg-[#1C1C23] border border-white/[0.05] rounded-lg py-2.5 px-2 text-center">
                      <div className="font-mono font-bold text-[13.5px] text-white tabular-nums">
                        ৳{rec.handlingFee.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">Handling fee</div>
                    </div>
                    <div className="bg-[#1C1C23] border border-white/[0.05] rounded-lg py-2.5 px-2 text-center">
                      <div
                        className={`font-mono font-bold text-[13.5px] tabular-nums ${
                          rec.profitLoss > 0
                            ? 'text-emerald-400'
                            : rec.profitLoss < 0
                            ? 'text-rose-400'
                            : 'text-zinc-200'
                        }`}
                      >
                        {rec.profitLoss > 0
                          ? `৳${rec.profitLoss.toFixed(2)}`
                          : rec.profitLoss < 0
                          ? `-৳${Math.abs(rec.profitLoss).toFixed(2)}`
                          : '৳0.00'}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">Profit/loss</div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
