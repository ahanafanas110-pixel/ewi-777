import React, { useMemo, useState } from 'react';
import { useApp, getLocalDateStr } from '../context/AppContext';
import { ArrowLeft } from 'lucide-react';

type StatsPeriod = 'today' | 'yesterday' | 'week' | 'month';

function parseTxTimestamp(timeStr?: string, idStr?: string): number {
  if (timeStr) {
    const parsed = Date.parse(timeStr);
    if (!Number.isNaN(parsed) && parsed > 1000000000000) return parsed;
  }
  if (idStr) {
    const m = idStr.match(/(\d{13})/);
    if (m) return Number(m[1]);
  }
  return Date.now();
}

export const GameStatistics: React.FC = () => {
  const { user, transactions, setActiveTab, adminSettings } = useApp();
  const [period, setPeriod] = useState<StatsPeriod>('today');

  const tzOffset =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;

  const stats = useMemo(() => {
    const now = Date.now();
    const todayKey = getLocalDateStr(new Date(now), tzOffset);
    const yesterdayKey = getLocalDateStr(new Date(now - 86400000), tzOffset);
    const weekStartMs = now - 7 * 86400000;
    const monthPrefix = todayKey.slice(0, 7);

    const userTxs = transactions.filter((t) => !user.id || t.userId === user.id);

    const inPeriod = (timeStr?: string, idStr?: string): boolean => {
      const ts = parseTxTimestamp(timeStr, idStr);
      const dKey = getLocalDateStr(new Date(ts), tzOffset);
      if (period === 'today') return dKey === todayKey;
      if (period === 'yesterday') return dKey === yesterdayKey;
      if (period === 'week') return ts >= weekStartMs;
      return dKey.startsWith(monthPrefix);
    };

    const categories = {
      lottery: { bet: 0, count: 0, win: 0 },
      video: { bet: 0, count: 0, win: 0 },
      trading: { bet: 0, count: 0, win: 0 },
      slot: { bet: 0, count: 0, win: 0 }
    };

    for (const tx of userTxs) {
      if (!inPeriod(tx.time, tx.id)) continue;
      const amt = Math.abs(Number(tx.amount) || 0);
      if (
        tx.type === 'lottery_bet' ||
        tx.type === 'ewi_wingo_bet' ||
        tx.type === 'k3_bet' ||
        tx.type === 'd5_bet'
      ) {
        categories.lottery.bet += amt;
        categories.lottery.count += 1;
      } else if (
        tx.type === 'lottery_win' ||
        tx.type === 'ewi_wingo_win' ||
        tx.type === 'k3_win' ||
        tx.type === 'd5_win'
      ) {
        categories.lottery.win += amt;
      } else if (
        tx.type === 'aviator_bet' ||
        tx.type === 'luckyjet_bet' ||
        tx.type === 'coinflip_bet'
      ) {
        categories.video.bet += amt;
        categories.video.count += 1;
      } else if (
        tx.type === 'aviator_win' ||
        tx.type === 'luckyjet_win' ||
        tx.type === 'coinflip_win'
      ) {
        categories.video.win += amt;
      } else if (tx.type === 'binary_bet') {
        categories.trading.bet += amt;
        categories.trading.count += 1;
      } else if (tx.type === 'binary_win') {
        categories.trading.win += amt;
      } else if (tx.type === 'mines_bet') {
        categories.slot.bet += amt;
        categories.slot.count += 1;
      } else if (tx.type === 'mines_win') {
        categories.slot.win += amt;
      }
    }

    const totalBet =
      categories.lottery.bet +
      categories.video.bet +
      categories.trading.bet +
      categories.slot.bet;

    return {
      totalBet,
      lottery: categories.lottery,
      video: categories.video,
      trading: categories.trading,
      slot: categories.slot
    };
  }, [transactions, user.id, period, tzOffset]);

  const sections = [
    {
      key: 'lottery',
      title: 'Lottery',
      subtitle: 'WinGo · Deshi WinGo · K3 · 5D',
      imgSrc: '/assets/media/stat_lottery_3d.jpg',
      data: stats.lottery
    },
    {
      key: 'video',
      title: 'Casino & Crash',
      subtitle: 'PLANE · Aviator · Lucky Jet · Coin Flip',
      imgSrc: '/assets/media/stat_casino_3d.jpg',
      data: stats.video
    },
    {
      key: 'trading',
      title: 'Trading',
      subtitle: 'Binary & Gold',
      imgSrc: '',
      data: stats.trading
    },
    {
      key: 'slot',
      title: 'Slot',
      subtitle: 'Mines 777',
      imgSrc: '/assets/media/stat_slots_3d.jpg',
      data: stats.slot
    }
  ];

  const periodTabs: { id: StatsPeriod; label: string }[] = [
    { id: 'today', label: 'Today' },
    { id: 'yesterday', label: 'Yesterday' },
    { id: 'week', label: 'This week' },
    { id: 'month', label: 'This month' }
  ];

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-[#0C0C11]/95 backdrop-blur-md border-b border-violet-500/20 px-4 py-3 flex items-center justify-between shadow-2xs">
        <button
          type="button"
          onClick={() => {
            setActiveTab('account');
            window.location.hash = '#/account';
          }}
          className="p-1.5 -ml-1 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-zinc-300 hover:bg-violet-500/18 active:scale-95"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
        </button>
        <h1 className="text-base font-black text-zinc-100 tracking-tight">Game statistics</h1>
        <div className="w-9" />
      </div>

      <div className="p-4 space-y-4">
        {/* Timeframe Switcher */}
        <div className="grid grid-cols-4 gap-2">
          {periodTabs.map((t) => {
            const active = period === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setPeriod(t.id)}
                className={`py-2 px-1.5 rounded-xl text-[11px] font-black transition-all active:scale-95 truncate ${
                  active
                    ? 'bg-gradient-to-r from-[#C026D3] via-[#9333EA] to-[#6366F1] text-white shadow-[0_4px_14px_rgba(147,51,234,0.35)]'
                    : 'bg-[#121218] text-zinc-400 border border-white/[0.09] hover:border-purple-400/50'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Total Bet Hero Card */}
        <div className="bg-[#121218] rounded-2xl py-6 px-4 border border-purple-500/25 shadow-sm text-center relative overflow-hidden">
          <div className="flex items-center justify-center gap-2 relative z-10">
            <img
              src="/assets/brand/gold-coin-transparent.png"
              alt=""
              aria-hidden="true"
              className="w-6 h-6 object-contain flex-shrink-0"
              draggable={false}
            />
            <span className="text-3xl font-black text-purple-300 tracking-tight tabular-nums">
              ৳{stats.totalBet.toFixed(2)}
            </span>
          </div>
          <div className="text-xs font-bold text-zinc-400 mt-1.5 relative z-10">
            Total bet
          </div>
        </div>

        {/* Category Breakdown List Card */}
        <div className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-sm divide-y divide-white/[0.06]">
          {sections.map((sec) => {
            return (
              <div key={sec.key} className="py-3.5 first:pt-1 last:pb-1 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-2xl overflow-hidden shadow-xs border border-violet-500/20 bg-violet-500/12 flex items-center justify-center flex-shrink-0">
                      {sec.imgSrc ? (
                        <img
                          src={sec.imgSrc}
                          alt={sec.title}
                          className="w-full h-full object-cover"
                          draggable={false}
                        />
                      ) : (
                        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
                          <defs>
                            <linearGradient id="statTradeBg" x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor="#F4F5FA" />
                              <stop offset="100%" stopColor="#CFD5E8" />
                            </linearGradient>
                            <linearGradient id="statTradeBar" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#6D28D9" />
                              <stop offset="100%" stopColor="#14141D" />
                            </linearGradient>
                          </defs>
                          <rect width="48" height="48" rx="12" fill="url(#statTradeBg)" />
                          <rect x="11" y="23" width="6" height="14" rx="2" fill="#1E1638" />
                          <line x1="14" y1="18" x2="14" y2="23" stroke="#13131C" strokeWidth="2" strokeLinecap="round" />
                          <rect x="21" y="15" width="6" height="22" rx="2" fill="url(#statTradeBar)" />
                          <line x1="24" y1="10" x2="24" y2="15" stroke="#14141D" strokeWidth="2" strokeLinecap="round" />
                          <rect x="31" y="19" width="6" height="18" rx="2" fill="#3E4D78" />
                          <line x1="34" y1="13" x2="34" y2="19" stroke="#1E253D" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-black text-zinc-100 leading-tight">
                        {sec.title}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-400">
                        {sec.subtitle}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pl-2 relative space-y-2.5">
                  <div
                    className="absolute left-[14px] top-3 bottom-3 w-px border-l border-dashed border-purple-400/40 pointer-events-none"
                    aria-hidden="true"
                  />

                  <div className="flex items-center justify-between text-xs relative">
                    <div className="flex items-center gap-2.5">
                      <span className="w-3.5 h-3.5 rounded-full bg-violet-500/12 border border-cyan-400 flex items-center justify-center relative z-10">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-600" />
                      </span>
                      <span className="text-zinc-400 font-semibold">Total bet</span>
                    </div>
                    <span className="font-extrabold text-zinc-100 tabular-nums">
                      ৳{sec.data.bet.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs relative">
                    <div className="flex items-center gap-2.5">
                      <span className="w-3.5 h-3.5 rounded-full bg-violet-500/12 border border-sky-300 flex items-center justify-center relative z-10">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                      </span>
                      <span className="text-zinc-400 font-semibold">Number of bets</span>
                    </div>
                    <span className="font-extrabold text-zinc-100 tabular-nums">
                      {sec.data.count}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs relative">
                    <div className="flex items-center gap-2.5">
                      <span className="w-3.5 h-3.5 rounded-full bg-violet-500/12 border border-teal-300 flex items-center justify-center relative z-10">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                      </span>
                      <span className="text-zinc-400 font-semibold">Winning amount</span>
                    </div>
                    <span className="font-black text-violet-400 tabular-nums">
                      ৳{sec.data.win.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
