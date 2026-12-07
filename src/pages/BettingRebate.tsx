import React, { useMemo, useState } from 'react';
import { useApp, getLocalDateStr } from '../context/AppContext';
import { ArrowLeft, ShieldCheck, Coins, Award, Clock } from 'lucide-react';

type RebateCategory = 'All' | 'Lottery' | 'Casino' | 'Slots' | 'Trading';

const REBATE_CATEGORIES: Array<{ id: RebateCategory; label: string }> = [
  { id: 'All', label: 'All' },
  { id: 'Lottery', label: 'Lottery' },
  { id: 'Casino', label: 'Casino' },
  { id: 'Slots', label: 'Slots' },
  { id: 'Trading', label: 'Trading' }
];

const WAGER_TYPES_BY_CATEGORY: Record<RebateCategory, Set<string>> = {
  All: new Set([
    'lottery_bet',
    'ewi_wingo_bet',
    'k3_bet',
    'd5_bet',
    'aviator_bet',
    'luckyjet_bet',
    'coinflip_bet',
    'ludo_bet',
    'mines_bet',
    'binary_bet',
    'sports_bet'
  ]),
  Lottery: new Set(['lottery_bet', 'ewi_wingo_bet', 'k3_bet', 'd5_bet']),
  Casino: new Set(['aviator_bet', 'luckyjet_bet', 'coinflip_bet', 'ludo_bet']),
  Slots: new Set(['mines_bet']),
  Trading: new Set(['binary_bet', 'sports_bet'])
};

export const BettingRebate: React.FC = () => {
  const { user, transactions, claimBettingRebate, setActiveTab } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<RebateCategory>('All');
  const [isClaiming, setIsClaiming] = useState(false);

  const vipLevel = Math.min(10, Math.max(0, Number(user?.vipLevel || 0)));
  const rebateRate = +(0.002 + vipLevel * 0.0005).toFixed(4);
  const rebatePctLabel = `${(rebateRate * 100).toFixed(2)}%`;
  const todayKey = getLocalDateStr();

  const {
    totalEligibleVolume,
    categoryVolume,
    claimableRebate,
    todayRebate,
    totalRebate,
    rebateHistory
  } = useMemo(() => {
    const allWagerTypes = WAGER_TYPES_BY_CATEGORY.All;
    const catWagerTypes = WAGER_TYPES_BY_CATEGORY[selectedCategory];

    const userTxs = transactions.filter((t) => t.userId === user.id);

    const eligibleVol = +userTxs
      .filter((t) => allWagerTypes.has(t.type))
      .reduce((sum, t) => sum + Math.abs(Number(t.amount) || 0), 0)
      .toFixed(2);

    const catVol = +userTxs
      .filter((t) => catWagerTypes.has(t.type))
      .reduce((sum, t) => sum + Math.abs(Number(t.amount) || 0), 0)
      .toFixed(2);

    const claimedVol = Math.min(eligibleVol, Math.max(0, Number(user.claimedRebateVolume || 0)));
    const unclaimedVol = Math.max(0, +(eligibleVol - claimedVol).toFixed(2));
    const claimable = +(unclaimedVol * rebateRate).toFixed(2);

    const rebates = userTxs.filter((t) => t.type === 'rebate');
    const totalClaimed = +rebates.reduce((sum, t) => sum + Math.max(0, Number(t.amount) || 0), 0).toFixed(2);
    const todayClaimed = +rebates
      .filter((t) => {
        const parsed = Date.parse(String(t.time || ''));
        if (Number.isFinite(parsed)) {
          return getLocalDateStr(new Date(parsed)) === todayKey;
        }
        return String(t.time || '').includes(todayKey);
      })
      .reduce((sum, t) => sum + Math.max(0, Number(t.amount) || 0), 0)
      .toFixed(2);

    return {
      totalEligibleVolume: eligibleVol,
      categoryVolume: catVol,
      claimableRebate: claimable,
      todayRebate: todayClaimed,
      totalRebate: totalClaimed,
      rebateHistory: rebates
    };
  }, [transactions, user.id, user.claimedRebateVolume, selectedCategory, todayKey, rebateRate]);

  const handleClaimRebate = () => {
    if (isClaiming) return;
    setIsClaiming(true);
    try {
      claimBettingRebate(selectedCategory);
    } finally {
      setTimeout(() => setIsClaiming(false), 300);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-24">
      {/* Top Bar */}
      <div className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setActiveTab('activity');
            window.location.hash = '#/activity';
          }}
          className="p-1.5 -ml-1 rounded-full text-slate-700 hover:bg-slate-100 active:scale-95"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
        </button>
        <h1 className="text-sm font-black text-slate-900 tracking-tight">VIP Cashback &amp; Rebate</h1>
        <div className="w-7" />
      </div>

      {/* Category Filter Tabs (No Rummy) */}
      <div className="px-4 pt-3 pb-2 bg-white border-b border-slate-100">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {REBATE_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all active:scale-95 ${
                  active
                    ? 'bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Main Rebate Card */}
        <div className="bg-white rounded-2xl p-4 border border-cyan-200/80 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-black text-slate-900">
              {selectedCategory === 'All' ? 'All-Total betting rebate' : `${selectedCategory}-Total betting rebate`}
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-50 border border-cyan-200 text-cyan-700 text-[10px] font-black whitespace-nowrap">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-600" />
              <span>VIP{vipLevel} Rate: {rebatePctLabel}</span>
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0891B2] to-[#0D9488] text-white flex items-center justify-center shadow-xs">
                <Coins className="w-5 h-5" />
              </div>
              <div>
                <div className="text-2xl font-black text-cyan-700 tabular-nums leading-tight">
                  ৳{claimableRebate.toFixed(2)}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {selectedCategory} volume: ৳{categoryVolume.toLocaleString()} · Rate: {rebatePctLabel}
                </div>
              </div>
            </div>
            <div className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-black text-xs tabular-nums">
              {rebatePctLabel}
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] font-semibold text-slate-600 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-cyan-600 flex-shrink-0" />
              <span>VIP0 0.20% → VIP10 0.70% (+0.05%/level)</span>
            </div>
            <span className="text-cyan-700 font-black whitespace-nowrap">VIP{vipLevel}</span>
          </div>

          {/* Today Rebate & Total Rebate */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-cyan-50/60 border border-cyan-100 p-3">
              <div className="text-[11px] font-bold text-slate-500">Today rebate</div>
              <div className="text-base font-black text-slate-900 tabular-nums mt-0.5">
                ৳{todayRebate.toFixed(2)}
              </div>
            </div>
            <div className="rounded-xl bg-cyan-50/60 border border-cyan-100 p-3">
              <div className="text-[11px] font-bold text-slate-500">Total rebate</div>
              <div className="text-base font-black text-cyan-700 tabular-nums mt-0.5">
                ৳{totalRebate.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Clock className="w-3.5 h-3.5 text-cyan-600 flex-shrink-0" />
            <span>Automatic code washing at 01:00:00 every morning</span>
          </div>

          <button
            type="button"
            disabled={isClaiming}
            onClick={handleClaimRebate}
            className="w-full py-3 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-sm shadow-md active:scale-98 disabled:opacity-60 transition-transform"
          >
            {isClaiming ? 'Claiming...' : 'One-Click Rebate'}
          </button>
        </div>

        {/* Rebate History */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-cyan-600" />
              <span>Rebate history</span>
            </h2>
            <span className="text-[11px] font-bold text-slate-400 tabular-nums">
              Turnover: ৳{totalEligibleVolume.toLocaleString()}
            </span>
          </div>

          {rebateHistory.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <Coins className="w-6 h-6" />
              </div>
              <div className="text-xs font-bold text-slate-500">No rebate history yet</div>
              <div className="text-[11px] text-slate-400">
                Place bets across Lottery, Casino, Slots, or Trading and tap One-Click Rebate anytime.
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {rebateHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-black text-slate-900 truncate">{item.title}</div>
                    <div className="text-[10px] text-slate-500 truncate mt-0.5">{item.detail}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{item.time}</div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-xs font-black text-emerald-600 tabular-nums">
                      +৳{Number(item.amount || 0).toFixed(2)}
                    </div>
                    <div className="text-[10px] font-bold text-cyan-700">Settled</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
