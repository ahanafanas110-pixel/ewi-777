import React, { useState } from 'react';
import { useApp, getLocalDateStr } from '../context/AppContext';
import { ArrowLeft, History, CheckCircle2, Wallet, X } from 'lucide-react';

const DAILY_MISSIONS = [
  { key: 'daily_1000', target: 1000, reward: 12 },
  { key: 'daily_10000', target: 10000, reward: 65 },
  { key: 'daily_50000', target: 50000, reward: 300 },
  { key: 'daily_100000', target: 100000, reward: 600 }
];

const WEEKLY_TASKS = [
  { key: 'weekly_200000', target: 200000, reward: 1000 },
  { key: 'weekly_500000', target: 500000, reward: 2800 }
];

export const ActivityAward: React.FC = () => {
  const {
    user,
    bets,
    aviatorBets,
    binaryBets,
    transactions,
    claimActivityAward,
    setActiveTab,
    showToast
  } = useApp();

  const [tab, setTab] = useState<'daily' | 'weekly'>('daily');
  const [showRecords, setShowRecords] = useState(false);

  const today = getLocalDateStr();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayStartMs = todayStart.getTime();
  const weekAgoMs = todayStartMs - 6 * 24 * 60 * 60 * 1000;

  // Calculate user's real today bet volume and 7-day bet volume
  const betTxs = transactions.filter(
    (t) =>
      t.userId === user.id &&
      (t.type === 'lottery_bet' || t.type === 'aviator_bet' || t.type === 'binary_bet' || t.type === 'mines_bet')
  );

  let todayBetAmount = 0;
  let weeklyBetAmount = 0;

  for (const t of betTxs) {
    const parsed = Date.parse(t.time);
    const amt = Math.abs(Number(t.amount) || 0);
    if (!Number.isNaN(parsed)) {
      if (parsed >= todayStartMs) todayBetAmount += amt;
      if (parsed >= weekAgoMs) weeklyBetAmount += amt;
    } else {
      todayBetAmount += amt;
      weeklyBetAmount += amt;
    }
  }

  // Fallback check against active in-memory bets if transaction log didn't record an active round yet
  const memoryBetSum =
    bets.filter((b) => b.userId === user.id).reduce((s, b) => s + (b.totalAmount || 0), 0) +
    aviatorBets.filter((b) => b.userId === user.id).reduce((s, b) => s + (b.amount || 0), 0) +
    binaryBets.filter((b) => b.userId === user.id).reduce((s, b) => s + (b.amount || 0), 0);

  todayBetAmount = Math.round(Math.max(todayBetAmount, memoryBetSum));
  weeklyBetAmount = Math.round(Math.max(weeklyBetAmount, todayBetAmount));

  const claimedMap = user.claimedActivityRewards || {};
  const records = transactions.filter((t) => t.userId === user.id && t.type === 'activity_award');

  const handleAction = (missionKey: string, target: number, reward: number, completed: boolean, claimed: boolean) => {
    if (claimed) {
      showToast('Reward already claimed for this period');
      return;
    }
    if (!completed) {
      setActiveTab('wingo');
      window.location.hash = '#/wingo';
      return;
    }
    const res = claimActivityAward(missionKey, target, reward, tab === 'daily');
    if (!res.success) {
      showToast(res.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-[#0D0D12] border-b border-white/[0.09] px-4 py-3 flex items-center justify-between">
        <button
          onClick={() => {
            setActiveTab('activity');
            window.location.hash = '#/activity';
          }}
          className="p-1.5 -ml-1 rounded-full text-zinc-300 hover:bg-white/[0.09] active:scale-95"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
        </button>

        <h1 className="text-sm font-black text-zinc-100">Activity Award</h1>

        <button
          onClick={() => setShowRecords(true)}
          className="flex items-center gap-1 text-[11px] font-bold text-zinc-400 hover:text-violet-300"
        >
          <History className="w-4 h-4" />
          <span>Collection record</span>
        </button>
      </div>

      {/* Hero Banner */}
      <div className="bg-gradient-to-br from-[#08080C] via-[#101018] to-[#13131C] px-4 py-5 text-white relative overflow-hidden">
        <div className="flex items-center justify-between gap-3 relative z-10">
          <div className="space-y-1.5 flex-1">
            <h2 className="text-xl font-black tracking-tight">Activity Award</h2>
            <p className="text-[11px] text-cyan-50 leading-relaxed font-medium">
              Complete weekly/daily tasks to receive rich rewards
            </p>
            <p className="text-[10px] text-zinc-300/90 leading-relaxed">
              Weekly rewards cannot be accumulated to the next week, and daily rewards cannot be accumulated to the next day.
            </p>
          </div>

          {/* 3D Mystery Cube Illustration */}
          <div className="w-24 h-24 flex-shrink-0 flex items-center justify-center rounded-2xl overflow-hidden bg-violet-500/15 border border-violet-500/25 shadow-sm">
            <img
              src="/assets/media/activity_mystery_cube.jpg"
              alt="Activity Award Mystery Cube"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Daily Mission / Weekly Tasks Tabs */}
      <div className="px-4 pt-4">
        <div className="flex items-center gap-2.5 mb-4">
          <button
            onClick={() => setTab('daily')}
            className={`px-5 py-2 rounded-xl text-xs font-black transition-all ${
              tab === 'daily'
                ? 'bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white shadow-sm'
                : 'bg-[#0D0D12] text-zinc-400 border border-white/[0.09]'
            }`}
          >
            Daily mission
          </button>
          <button
            onClick={() => setTab('weekly')}
            className={`px-5 py-2 rounded-xl text-xs font-bold transition-all ${
              tab === 'weekly'
                ? 'bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white shadow-sm'
                : 'bg-[#0D0D12] text-zinc-400 border border-white/[0.09]'
            }`}
          >
            Weekly tasks
          </button>
        </div>

        {/* Task Cards */}
        <div className="space-y-3.5">
          {(tab === 'daily' ? DAILY_MISSIONS : WEEKLY_TASKS).map((mission) => {
            const currentAmount = tab === 'daily' ? todayBetAmount : weeklyBetAmount;
            const progress = Math.min(currentAmount, mission.target);
            const completed = currentAmount >= mission.target;
            const claimPeriodKey = tab === 'daily' ? today : `week_${Math.floor(todayStartMs / (7 * 86400000))}`;
            const claimed = claimedMap[mission.key] === claimPeriodKey;
            const pct = Math.min(100, Math.round((progress / mission.target) * 100));

            return (
              <div
                key={mission.key}
                className="bg-[#0D0D12] rounded-2xl border border-white/[0.09] shadow-xs overflow-hidden"
              >
                {/* Top Banner Tag + Status */}
                <div className="flex items-center justify-between pr-4 border-b border-white/[0.06]">
                  <div className="bg-emerald-600 text-white text-xs font-black px-4 py-2 rounded-br-2xl">
                    {tab === 'daily' ? 'Daily mission' : 'Weekly task'}
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      claimed
                        ? 'text-emerald-400'
                        : completed
                        ? 'text-violet-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {claimed ? 'Claimed ✓' : completed ? 'Ready to claim' : 'Unfinished'}
                  </span>
                </div>

                {/* Body */}
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-violet-500/12 border border-violet-500/28 text-violet-400 flex items-center justify-center font-black text-[11px]">
                        ৳
                      </div>
                      <span className="text-xs font-bold text-zinc-300">
                        {tab === 'daily' ? 'Daily betting bonus' : 'Weekly betting bonus'}
                      </span>
                      <span className="text-xs font-black text-violet-400 tabular-nums">
                        {progress.toLocaleString()}/{mission.target.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Progress Strip */}
                  <div className="bg-[#111117] rounded-xl px-3 py-2 space-y-1.5 border border-white/[0.09]">
                    <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                      <span>
                        {tab === 'daily'
                          ? `Bet ৳${mission.target.toLocaleString()} today`
                          : `Bet ৳${mission.target.toLocaleString()} this week`}
                      </span>
                      <span className="font-bold text-zinc-300">{pct}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-violet-500/20 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Award Amount Row */}
                  <div className="flex items-center justify-between pt-1 border-t border-white/[0.06]">
                    <span className="text-xs font-semibold text-zinc-400">Award amount</span>
                    <div className="flex items-center gap-1.5 text-violet-400 font-black text-sm tabular-nums">
                      <Wallet className="w-4 h-4 text-violet-400" />
                      <span>৳{mission.reward.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* CTA Button */}
                  <button
                    onClick={() => handleAction(mission.key, mission.target, mission.reward, completed, claimed)}
                    disabled={claimed}
                    className={`w-full py-2.5 rounded-xl font-black text-xs transition-all active:scale-98 flex items-center justify-center gap-1.5 ${
                      claimed
                        ? 'bg-emerald-500/12 text-emerald-400 border border-emerald-500/30 cursor-not-allowed'
                        : completed
                        ? 'bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white shadow-sm'
                        : 'bg-[#0D0D12] border border-cyan-600 text-violet-400 hover:bg-violet-500/18'
                    }`}
                  >
                    {claimed ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Received</span>
                      </>
                    ) : completed ? (
                      <span>Receive ৳{mission.reward}</span>
                    ) : (
                      <span>to complete</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Collection Record Modal */}
      {showRecords && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-[#0D0D12] rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl border border-white/[0.09] max-h-[80vh] flex flex-col">
            <div className="px-4 py-3.5 border-b border-white/[0.09] flex items-center justify-between">
              <span className="font-black text-sm text-zinc-100">Collection record</span>
              <button
                onClick={() => setShowRecords(false)}
                className="p-1 rounded-full hover:bg-white/[0.09] text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
              {records.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 font-medium">
                  No Activity Award claimed yet.
                </div>
              ) : (
                records.map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-2xl bg-[#111117] border border-white/[0.09] flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-zinc-100">{r.title}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{r.time}</div>
                    </div>
                    <span className="text-emerald-400 font-black font-mono tabular-nums">
                      +৳{r.amount.toFixed(2)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
