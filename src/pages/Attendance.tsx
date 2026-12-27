import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ATTENDANCE_TIERS } from '../context/AppContext';
import { ArrowLeft, Check, ChevronRight, History, BookOpen } from 'lucide-react';
import { LanguageFlagBadge } from '../components/BrandLogos';
import { getLanguageBadge } from '../utils/i18n';
import { Language } from '../types';

const LANG_ORDER: Language[] = ['en', 'bn', 'hi', 'ur'];

type AttendanceView = 'main' | 'rules' | 'history';

const CoinStarBadge: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => {
  const dim = size === 'sm' ? 'w-6 h-6' : 'w-12 h-12';
  return (
    <img
      src="/assets/media/attendance_coin.png"
      alt="Reward Coin"
      className={`${dim} object-contain flex-shrink-0 drop-shadow-[0_3px_6px_rgba(245,158,11,0.28)] select-none bg-transparent`}
      draggable={false}
    />
  );
};

export const Attendance: React.FC = () => {
  const {
    user,
    depositRequests,
    transactions,
    attendance,
    claimAttendanceReward,
    language,
    setActiveTab,
    setLanguage,
    showToast
  } = useApp();
  const [subView, setSubView] = useState<AttendanceView>('main');
  const langBadge = getLanguageBadge(language);

  const accumulatedDeposit = useMemo(() => {
    const approvedSum = depositRequests
      .filter((d) => d.status === 'approved' && (d.userId === user.id || (user.phone && d.userPhone === user.phone)))
      .reduce((s, d) => s + Number(d.amount || 0), 0);
    return Math.max(Number(user.totalDeposited || 0), approvedSum);
  }, [depositRequests, user.id, user.phone, user.totalDeposited]);

  const claimedCount = attendance.filter((d) => d.status === 'claimed').length;
  const nextAvailableDay = attendance.find((d) => d.status === 'available');
  const nextLockedPending = attendance.find((d) => d.status === 'locked' && !d.claimed);

  const historyList = useMemo(() => {
    const entries: Array<{ id: string; title: string; amount: number; time: string; timestamp: number }> = [];
    const seenKeys = new Set<string>();

    const stateHist = Array.isArray(user.attendanceState?.history) ? user.attendanceState.history : [];
    stateHist.forEach((h, i) => {
      const key = `${h.day}_${h.time}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      entries.push({
        id: `ah_${h.timestamp || i}_${h.day}`,
        title: `Continuous attendance ${h.day} Day`,
        amount: Number(h.amount || 0),
        time: h.time,
        timestamp: Number(h.timestamp || 0)
      });
    });

    transactions
      .filter((t) => t.userId === user.id && t.type === 'attendance_bonus')
      .forEach((t) => {
        const dayMatch = String(t.title || '').match(/(\d+)/);
        const dayNum = dayMatch ? Number(dayMatch[1]) : 1;
        const key = `${dayNum}_${t.time}`;
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        entries.push({
          id: t.id,
          title: t.title.startsWith('Continuous') ? t.title : `Continuous attendance ${dayNum} Day`,
          amount: Number(t.amount || 0),
          time: t.time,
          timestamp: Date.parse(t.time) || 0
        });
      });

    return entries.sort((a, b) => b.timestamp - a.timestamp);
  }, [user.attendanceState?.history, user.id, transactions]);

  const cycleLanguage = () => {
    const idx = LANG_ORDER.indexOf(language);
    setLanguage(LANG_ORDER[(idx + 1) % LANG_ORDER.length]);
  };

  const handleMainClaim = () => {
    if (!user.isLoggedIn) {
      showToast('Please login first to collect daily attendance');
      setActiveTab('login');
      window.location.hash = '#/login';
      return;
    }
    if (nextAvailableDay) {
      claimAttendanceReward(nextAvailableDay.day);
      return;
    }
    if (nextLockedPending?.lockReason) {
      showToast(nextLockedPending.lockReason);
    }
  };

  const headerTitle =
    subView === 'rules'
      ? 'Game Rules'
      : subView === 'history'
      ? 'Attendence History'
      : 'Attendence Bonus';

  return (
    <div className="min-h-screen pb-24 bg-[#050507] text-zinc-100">
      {/* Sticky Top Header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between bg-[#0D0D12] border-b border-white/[0.09] sticky top-0 z-30">
        <button
          type="button"
          onClick={() => {
            if (subView !== 'main') {
              setSubView('main');
            } else {
              setActiveTab('activity');
              window.location.hash = '#/activity';
            }
          }}
          aria-label="Back"
          className="relative z-20 w-10 h-10 rounded-xl border flex items-center justify-center active:scale-95 transition-all bg-[#111117] border-white/[0.09] text-zinc-100 hover:bg-white/[0.09] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>

        <h1 className="font-black text-base tracking-wide text-zinc-100">
          {headerTitle}
        </h1>

        <button
          type="button"
          onClick={cycleLanguage}
          className="px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 bg-[#111117] border-white/[0.09] text-zinc-100 hover:bg-white/[0.09]"
        >
          <LanguageFlagBadge code={language} size="sm" />
          <span>{langBadge.short}</span>
        </button>
      </div>

      {/* VIEW 1: GAME RULES */}
      {subView === 'rules' && (
        <div className="p-4 space-y-4">
          <div className="bg-[#0D0D12] rounded-2xl overflow-hidden border border-white/[0.09] shadow-xs">
            <table className="w-full text-center text-xs">
              <thead>
                <tr className="bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] text-white font-black">
                  <th className="py-3 px-2">Continuous attendance</th>
                  <th className="py-3 px-2">Accumulated amount</th>
                  <th className="py-3 px-2">Attendance bonus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-bold text-zinc-300 tabular-nums">
                {ATTENDANCE_TIERS.map((tier, idx) => (
                  <tr key={tier.day} className={idx % 2 === 1 ? 'bg-[#111117]/70' : 'bg-[#0D0D12]'}>
                    <td className="py-3 px-2 text-zinc-100 font-extrabold">{tier.day}</td>
                    <td className="py-3 px-2">৳{tier.requiredDeposit.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                    <td className="py-3 px-2 text-violet-300 font-black">৳{tier.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Rules Card */}
          <div className="bg-[#0D0D12] rounded-2xl border border-white/[0.09] shadow-xs overflow-hidden pb-5">
            <div className="flex justify-center mb-3">
              <div className="px-10 py-2 rounded-b-2xl bg-gradient-to-r from-[#13131C] to-[#21173D] text-white font-black text-sm shadow-xs">
                Rules
              </div>
            </div>
            <ul className="px-5 space-y-3 text-xs font-semibold text-zinc-400 leading-relaxed">
              {[
                'The higher the number of consecutive login days, the more rewards you get, up to 7 consecutive days',
                'During the activity, please check once a day',
                'Players with no deposit history cannot claim the bonus',
                'Deposit requirements must be met from day one',
                'The platform reserves the right to final interpretation of this activity',
                'When you encounter problems, please contact customer service'
              ].map((rule, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="w-2 h-2 rotate-45 bg-[#13131C] flex-shrink-0 mt-1.5" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* VIEW 2: ATTENDANCE HISTORY */}
      {subView === 'history' && (
        <div className="p-4 space-y-3">
          {historyList.length === 0 ? (
            <div className="bg-[#0D0D12] rounded-2xl border border-white/[0.09] p-8 text-center space-y-2 shadow-xs">
              <History className="w-9 h-9 text-slate-300 mx-auto" />
              <div className="font-black text-sm text-zinc-100">No Attendance History Yet</div>
              <div className="text-xs text-zinc-400">
                Complete your first deposit of ৳200+ and tap Attendance to collect daily rewards.
              </div>
            </div>
          ) : (
            historyList.map((item) => (
              <div
                key={item.id}
                className="bg-[#0D0D12] rounded-2xl border border-white/[0.09] px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-black text-sm text-zinc-100 truncate">{item.title}</div>
                  <div className="text-[11px] font-mono text-slate-400 mt-1">{item.time}</div>
                </div>
                <div className="flex items-center gap-2 pl-2 pr-4 py-1.5 rounded-full bg-gradient-to-r from-[#13131C] to-[#21173D] text-white font-black text-sm shadow-xs flex-shrink-0 tabular-nums">
                  <CoinStarBadge size="sm" />
                  <span className="min-w-[28px] text-center">{item.amount}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* VIEW 3: MAIN ATTENDANCE BOARD */}
      {subView === 'main' && (
        <div className="space-y-4">
          {/* Hero Attendance Banner */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#08080C] via-[#101018] to-[#13131C] text-white px-4 pt-5 pb-5 shadow-md">
            {/* Subtle decorative glow */}
            <div className="pointer-events-none absolute -right-8 -top-8 w-44 h-44 rounded-full bg-cyan-400/15 blur-2xl" />

            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="space-y-1.5 flex-1">
                <h2 className="text-xl font-black tracking-tight">Attendence Bonus</h2>
                <p className="text-xs text-zinc-300/90 font-medium">
                  Get rewards based on consecutive login days
                </p>

                <div className="pt-1.5">
                  <div className="inline-flex items-center px-3 py-1 rounded-r-full bg-[#0D0D12] text-violet-300 text-xs font-extrabold shadow-xs">
                    Attended consecutively <span className="font-black mx-1 tabular-nums">{claimedCount}</span> Day
                  </div>
                </div>

                <div className="pt-2">
                  <div className="text-[11px] text-zinc-300/80 font-semibold">Accumulated</div>
                  <div className="text-2xl font-black tracking-tight tabular-nums">
                    ৳{accumulatedDeposit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              {/* Right transparent attendance trophy & calendar artwork */}
              <div className="w-28 h-24 flex items-center justify-center flex-shrink-0 pointer-events-none select-none">
                <img
                  src="/assets/aistudio/image_b5280d5f.png"
                  alt="Attendence Bonus"
                  className="w-full h-full object-contain mix-blend-screen drop-shadow-[0_6px_16px_rgba(139,92,246,0.3)]"
                  draggable={false}
                />
              </div>
            </div>

            {/* Rules & History Pills inside Hero */}
            <div className="relative z-10 grid grid-cols-2 gap-3 mt-4">
              <button
                type="button"
                onClick={() => setSubView('rules')}
                className="py-2.5 px-3 rounded-full bg-gradient-to-r from-violet-500 to-orange-500 text-white font-black text-xs shadow-sm active:scale-97 transition-all flex items-center justify-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Game Rules</span>
              </button>
              <button
                type="button"
                onClick={() => setSubView('history')}
                className="py-2.5 px-3 rounded-full bg-gradient-to-r from-violet-500 to-orange-500 text-white font-black text-xs shadow-sm active:scale-97 transition-all flex items-center justify-center gap-1.5"
              >
                <History className="w-3.5 h-3.5" />
                <span>Attendance history</span>
              </button>
            </div>
          </div>

          <div className="px-4 space-y-3">
            {/* Days 1–6 (3 columns x 2 rows matching screenshot) */}
            <div className="grid grid-cols-3 gap-2.5">
              {attendance
                .filter((d) => d.day <= 6)
                .map((day) => {
                  const isClaimed = day.status === 'claimed';
                  const isAvailable = day.status === 'available';
                  return (
                    <button
                      key={day.day}
                      type="button"
                      onClick={() => {
                        if (isAvailable) claimAttendanceReward(day.day);
                        else if (!isClaimed && day.lockReason) showToast(day.lockReason);
                      }}
                      className={`rounded-2xl p-3 flex flex-col items-center justify-center gap-2 min-h-[116px] border transition-all ${
                        isAvailable
                          ? 'bg-gradient-to-b from-[#161026] to-[#140E24] border-cyan-500 ring-2 ring-cyan-400/40 shadow-sm active:scale-95'
                          : isClaimed
                          ? 'bg-emerald-500/15 border-emerald-300 shadow-2xs'
                          : 'bg-[#0D0D12] border-white/[0.09] shadow-2xs'
                      }`}
                    >
                      <span
                        className={`text-sm font-black tabular-nums ${
                          isClaimed ? 'text-emerald-400' : isAvailable ? 'text-violet-300' : 'text-zinc-100'
                        }`}
                      >
                        ৳{day.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>

                      {isClaimed ? (
                        <div className="w-11 h-11 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                          <Check className="w-6 h-6 stroke-[3]" />
                        </div>
                      ) : (
                        <CoinStarBadge />
                      )}

                      <div className="text-center">
                        <div className="text-xs font-bold text-zinc-400">{day.day} Day</div>
                        <div className="text-[9px] font-bold text-slate-400 tabular-nums">
                          Dep ৳{day.requiredDeposit.toLocaleString()}
                        </div>
                      </div>
                    </button>
                  );
                })}
            </div>

            {/* Day 7 Full-Width Grand Card */}
            {(() => {
              const day7 = attendance.find((d) => d.day === 7);
              if (!day7) return null;
              const isClaimed = day7.status === 'claimed';
              const isAvailable = day7.status === 'available';
              return (
                <button
                  type="button"
                  onClick={() => {
                    if (isAvailable) claimAttendanceReward(7);
                    else if (!isClaimed && day7.lockReason) showToast(day7.lockReason);
                  }}
                  className={`w-full rounded-2xl p-4 border transition-all flex items-center justify-between gap-4 ${
                    isAvailable
                      ? 'bg-gradient-to-r from-[#161026] via-[#0C0C11] to-[#140E24] border-cyan-500 ring-2 ring-cyan-400/40 shadow-sm active:scale-98'
                      : isClaimed
                      ? 'bg-emerald-500/15 border-emerald-300 shadow-2xs'
                      : 'bg-[#0D0D12] border-white/[0.09] shadow-2xs'
                  }`}
                >
                  <div className="flex items-center flex-shrink-0">
                    <img
                      src="/assets/media/attendance_gift.png"
                      alt="Day 7 Attendance Gift"
                      className="w-24 h-20 object-contain drop-shadow-[0_4px_10px_rgba(180,83,9,0.22)] select-none bg-transparent"
                      draggable={false}
                    />
                  </div>
                  <div className="flex-1 text-center space-y-1">
                    <div className="flex items-center justify-center gap-2">
                      <span className="h-px w-5 bg-[#1E1E28]" />
                      <span className="text-lg font-black text-zinc-100 tabular-nums">
                        ৳{day7.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                      <span className="h-px w-5 bg-[#1E1E28]" />
                    </div>
                    <div className="text-xs font-bold text-zinc-400">
                      {isClaimed ? 'Claimed • 7 Day' : '7 Day'} (Dep ৳{day7.requiredDeposit.toLocaleString()})
                    </div>
                  </div>
                  <div className="w-6 flex justify-end">
                    {isClaimed && <Check className="w-5 h-5 text-emerald-400 stroke-[3]" />}
                  </div>
                </button>
              );
            })()}

            {/* Main Attendance CTA */}
            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                onClick={handleMainClaim}
                className={`w-full py-3.5 rounded-full font-black text-sm shadow-sm transition-all ${
                  nextAvailableDay
                    ? 'bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white hover:brightness-105 active:scale-98'
                    : 'bg-gradient-to-r from-[#13131C]/60 to-[#21173D]/60 text-white/95'
                }`}
              >
                {nextAvailableDay
                  ? `Attendance (Collect ৳${nextAvailableDay.amount.toFixed(2)})`
                  : 'Attendance'}
              </button>

              {user.isLoggedIn && !nextAvailableDay && nextLockedPending && (
                <div className="rounded-2xl bg-violet-500/12 border border-violet-500/28 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-violet-400">
                    {nextLockedPending.lockReason || 'Check back tomorrow after 12:00 AM'}
                  </span>
                  {accumulatedDeposit < nextLockedPending.requiredDeposit && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('deposit');
                        window.location.hash = '#/deposit';
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#13131C] text-white font-black text-[11px] flex items-center gap-1 flex-shrink-0"
                    >
                      <span>Deposit</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              <div className="text-center text-[11px] font-semibold text-zinc-400">
                Bonus requires 1× turnover before withdrawal. Collect once per day after meeting accumulated deposit.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
