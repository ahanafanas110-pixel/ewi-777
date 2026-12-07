import React, { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X, TrendingUp, TrendingDown } from 'lucide-react';
import { useApp, getLocalDateStr } from '../context/AppContext';

interface ProfitCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface DaySummary {
  dateKey: string;
  deposits: number;
  withdraws: number;
  bets: number;
  wins: number;
  net: number;
  count: number;
}

function parseTxMs(timeStr?: string, idStr?: string): number {
  if (timeStr) {
    const parsed = Date.parse(timeStr);
    if (Number.isFinite(parsed) && parsed > 1000000000000) return parsed;
  }
  if (idStr) {
    const match = idStr.match(/(\d{13})/);
    if (match) return Number(match[1]);
  }
  return Date.now();
}

export const ProfitCalendarModal: React.FC<ProfitCalendarModalProps> = ({ isOpen, onClose }) => {
  const { user, transactions, adminSettings } = useApp();
  const tzOffset =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;

  const todayKey = getLocalDateStr(new Date(), tzOffset);
  const [viewDate, setViewDate] = useState(() => {
    const [y, m] = todayKey.split('-').map(Number);
    return { year: y || new Date().getFullYear(), month: (m || 1) - 1 };
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const dayMap = useMemo(() => {
    const map = new Map<string, DaySummary>();
    const userTxs = transactions.filter((t) => !user.id || t.userId === user.id);

    for (const tx of userTxs) {
      const ts = parseTxMs(tx.time, tx.id);
      const dKey = getLocalDateStr(new Date(ts), tzOffset);
      const cur = map.get(dKey) || {
        dateKey: dKey,
        deposits: 0,
        withdraws: 0,
        bets: 0,
        wins: 0,
        net: 0,
        count: 0
      };
      const tType = String(tx.type || '');
      const amt = Number(tx.amount || 0);
      if (tType === 'deposit') {
        cur.deposits += Math.abs(amt);
      } else if (tType === 'withdraw') {
        cur.withdraws += Math.abs(amt);
      } else if (tType.endsWith('_bet')) {
        cur.bets += Math.abs(amt);
        cur.net -= Math.abs(amt);
      } else if (tType.endsWith('_win')) {
        cur.wins += Math.abs(amt);
        cur.net += Math.abs(amt);
      } else if (amt > 0) {
        cur.wins += amt;
        cur.net += amt;
      }
      cur.count += 1;
      map.set(dKey, cur);
    }
    return map;
  }, [transactions, user.id, tzOffset]);

  const monthStats = useMemo(() => {
    const prefix = `${viewDate.year}-${String(viewDate.month + 1).padStart(2, '0')}`;
    let totalNet = 0;
    let totalBets = 0;
    let totalWins = 0;
    let activeDays = 0;
    dayMap.forEach((summary, key) => {
      if (key.startsWith(prefix)) {
        totalNet += summary.net;
        totalBets += summary.bets;
        totalWins += summary.wins;
        if (summary.count > 0) activeDays += 1;
      }
    });
    return {
      totalNet: +totalNet.toFixed(2),
      totalBets: +totalBets.toFixed(2),
      totalWins: +totalWins.toFixed(2),
      activeDays
    };
  }, [dayMap, viewDate]);

  if (!isOpen) return null;

  const firstDayOfMonth = new Date(viewDate.year, viewDate.month, 1).getDay();
  const daysInMonth = new Date(viewDate.year, viewDate.month + 1, 0).getDate();
  const monthLabel = new Date(viewDate.year, viewDate.month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  const shiftMonth = (delta: number) => {
    setViewDate((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const selectedSummary = dayMap.get(selectedDateKey) || {
    dateKey: selectedDateKey,
    deposits: 0,
    withdraws: 0,
    bets: 0,
    wins: 0,
    net: 0,
    count: 0
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
      >
        <div className="bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] px-5 py-4 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/15 flex items-center justify-center">
              <Calendar className="w-4 h-4 text-cyan-200" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">Profit &amp; Loss Calendar</h3>
              <p className="text-[11px] text-cyan-100">Daily real gaming P&amp;L overview</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
            aria-label="Close Profit Calendar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8FAFC]">
          {/* Monthly KPI Strip */}
          <div className="grid grid-cols-3 gap-2 tabular-nums">
            <div className="bg-white rounded-2xl p-2.5 border border-slate-200 text-center">
              <div className="text-[10px] font-bold text-slate-500">Month P&amp;L</div>
              <div
                className={`text-sm font-black mt-0.5 ${
                  monthStats.totalNet >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {monthStats.totalNet >= 0 ? '+' : '-'}৳{Math.abs(monthStats.totalNet).toFixed(0)}
              </div>
            </div>
            <div className="bg-white rounded-2xl p-2.5 border border-slate-200 text-center">
              <div className="text-[10px] font-bold text-slate-500">Wagered</div>
              <div className="text-sm font-black text-slate-900 mt-0.5">
                ৳{monthStats.totalBets.toFixed(0)}
              </div>
            </div>
            <div className="bg-white rounded-2xl p-2.5 border border-slate-200 text-center">
              <div className="text-[10px] font-bold text-slate-500">Returns</div>
              <div className="text-sm font-black text-cyan-700 mt-0.5">
                ৳{monthStats.totalWins.toFixed(0)}
              </div>
            </div>
          </div>

          {/* Month Switcher + Calendar Grid */}
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                aria-label="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-black text-slate-900">{monthLabel}</span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                aria-label="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-black text-slate-400">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                <div key={idx} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 tabular-nums">
              {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
                <div key={`empty-${idx}`} className="h-11" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const dKey = `${viewDate.year}-${String(viewDate.month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                const summary = dayMap.get(dKey);
                const selected = selectedDateKey === dKey;
                const hasActivity = Boolean(summary && summary.count > 0);
                const isPos = summary ? summary.net >= 0 : true;

                return (
                  <button
                    key={dKey}
                    type="button"
                    onClick={() => setSelectedDateKey(dKey)}
                    className={`h-11 rounded-xl border text-center flex flex-col items-center justify-center transition-all ${
                      selected
                        ? 'border-cyan-600 bg-cyan-50 ring-1 ring-cyan-500'
                        : hasActivity
                        ? isPos
                          ? 'border-emerald-200 bg-emerald-50/70'
                          : 'border-rose-200 bg-rose-50/70'
                        : 'border-slate-100 bg-slate-50/50 hover:bg-slate-100'
                    }`}
                  >
                    <span className="text-[11px] font-black text-slate-800 leading-none">{dayNum}</span>
                    {hasActivity && summary && (
                      <span
                        className={`text-[9px] font-black mt-0.5 leading-none ${
                          summary.net >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {summary.net >= 0 ? '+' : '-'}
                        {Math.abs(summary.net) >= 1000
                          ? `${(Math.abs(summary.net) / 1000).toFixed(1)}k`
                          : Math.abs(summary.net).toFixed(0)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Detail */}
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-2.5 tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900">
                Breakdown · {selectedDateKey}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-xs font-black ${
                  selectedSummary.net >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {selectedSummary.net >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                <span>
                  {selectedSummary.net >= 0 ? '+' : '-'}৳{Math.abs(selectedSummary.net).toFixed(2)}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Deposits</span>
                <span className="font-black text-emerald-700">৳{selectedSummary.deposits.toFixed(0)}</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Withdraws</span>
                <span className="font-black text-rose-600">৳{selectedSummary.withdraws.toFixed(0)}</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Total Bet</span>
                <span className="font-black text-slate-900">৳{selectedSummary.bets.toFixed(0)}</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Wins/Bonus</span>
                <span className="font-black text-cyan-700">৳{selectedSummary.wins.toFixed(0)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
