import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Header } from '../components/Header';
import { ChevronRight, X, Award, MessageCircle, CalendarCheck, Plane } from 'lucide-react';
import { getTranslation } from '../utils/i18n';
import { PinkGiftIllustration, PinkAttendanceIllustration } from '../components/PinkActivityIllustrations';
import {
  ActivityAwardSquircleIcon,
  BettingRebateSquircleIcon,
  SuperJackpotSquircleIcon,
  FirstGiftSquircleIcon
} from '../components/AccountIcons';

export const Activity: React.FC = () => {
  const {
    user,
    transactions,
    setActiveTab,
    language
  } = useApp();
  const [showAviatorModal, setShowAviatorModal] = useState(false);

  const aviatorRewardTiers = [
    { mult: '15x', reward: '৳500' },
    { mult: '20x', reward: '৳800' },
    { mult: '30x', reward: '৳1,200' },
    { mult: '50x', reward: '৳1,500' },
    { mult: '80x', reward: '৳3,000' },
    { mult: '120x', reward: '৳5,000' }
  ];

  const BONUS_TYPES = new Set([
    'deposit_bonus',
    'first_deposit_bonus',
    'attendance_bonus',
    'vip_bonus',
    'salary_bonus',
    'activity_award',
    'gift',
    'rebate',
    'commission'
  ]);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const userBonusTxs = transactions.filter(
    (t) => t.userId === user.id && BONUS_TYPES.has(t.type) && Number(t.amount) > 0
  );
  const totalBonus = userBonusTxs.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const todaysBonus = userBonusTxs
    .filter((t) => {
      const parsedMs = Date.parse(t.time);
      return !isNaN(parsedMs) && parsedMs >= todayStart.getTime();
    })
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const lastGiftTx = transactions.find((t) => t.userId === user.id && t.type === 'gift');
  const lastGiftTime = user.lastGiftClaimTime || lastGiftTx?.time || '';

  return (
    <div className="min-h-screen dw-ambient-canvas text-white pb-28">
      <Header title={getTranslation(language, 'activity')} showBack={false} />

      {/* Top Bonus Ledger Hero */}
      <div className="dw-hero-vault text-white px-4 pt-5 pb-12 rounded-b-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-xs text-zinc-400 font-medium">
              {getTranslation(language, 'todaysBonus')}
            </div>
            <div className="text-[26px] font-bold font-display tracking-tight mt-0.5 text-white tabular-nums">
              ৳{todaysBonus.toFixed(2)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-zinc-400 font-medium">
              {getTranslation(language, 'totalBonus')}
            </div>
            <div className="text-[26px] font-bold font-display tracking-tight mt-0.5 dw-champagne-text tabular-nums">
              ৳{totalBonus.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => {
              setActiveTab('transaction-history');
              window.location.hash = '#/transaction-history';
            }}
            className="py-2.5 px-7 rounded-xl dw-btn-primary text-white font-semibold text-xs"
          >
            {getTranslation(language, 'bonusDetails')}
          </button>
        </div>
      </div>

      <div className="px-4 -mt-6 space-y-4">
        {/* Quick 4 Category Buttons */}
        <div className="dw-glass-card rounded-2xl p-3.5 grid grid-cols-4 gap-2 text-center">
          <button
            type="button"
            onClick={() => {
              setActiveTab('activity-award');
              window.location.hash = '#/activity-award';
            }}
            className="flex flex-col items-center gap-1.5 p-1 active:scale-95 transition-all"
          >
            <ActivityAwardSquircleIcon size={46} />
            <span className="text-[11px] font-bold text-zinc-300 leading-tight">
              {getTranslation(language, 'activityAward')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('betting-rebate');
              window.location.hash = '#/betting-rebate';
            }}
            className="flex flex-col items-center gap-1.5 p-1 active:scale-95 transition-all"
          >
            <BettingRebateSquircleIcon size={46} />
            <span className="text-[11px] font-bold text-zinc-300 leading-tight">
              {getTranslation(language, 'bettingRebate')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('super-jackpot');
              window.location.hash = '#/super-jackpot';
            }}
            className="flex flex-col items-center gap-1.5 p-1 active:scale-95 transition-all"
          >
            <SuperJackpotSquircleIcon size={46} />
            <span className="text-[11px] font-bold text-zinc-300 leading-tight">
              {getTranslation(language, 'superJackpot')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('first-gift');
              window.location.hash = '#/first-gift';
            }}
            className="flex flex-col items-center gap-1.5 p-1 active:scale-95 transition-all"
          >
            <FirstGiftSquircleIcon size={46} />
            <span className="text-[11px] font-bold text-zinc-300 leading-tight">
              {getTranslation(language, 'firstGift')}
            </span>
          </button>
        </div>

        {/* Gifts & Daily Check-In Studio Showcase Cards */}
        <div className="grid grid-cols-2 gap-3">
          <div
            onClick={() => {
              setActiveTab('gifts');
              window.location.hash = '#/gifts';
            }}
            className="group dw-glass-card rounded-2xl overflow-hidden cursor-pointer classy-card-hover active:scale-[0.98] flex flex-col"
          >
            <div className="w-full h-28 sm:h-32 relative overflow-hidden flex items-center justify-center bg-[#09080E]">
              <PinkGiftIllustration className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0D0C14] to-transparent pointer-events-none" />
            </div>

            <div className="p-3 flex flex-col justify-between flex-1">
              <div>
                <h4 className="font-bold font-display text-sm text-white group-hover:text-violet-300 transition-colors">
                  {getTranslation(language, 'gifts')}
                </h4>
                <p className="text-[10px] text-zinc-400 mt-0.5 line-clamp-1">
                  {lastGiftTime ? `Last claimed: ${lastGiftTime}` : 'Redeem exclusive gift codes'}
                </p>
              </div>
              <div className="mt-2 pt-2 border-t border-white/[0.06] flex items-center justify-between text-violet-300">
                <span className="text-[10.5px] font-semibold">Redeem Now</span>
                <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </div>

          <div
            onClick={() => {
              setActiveTab('attendence');
              window.location.hash = '#/cheking';
            }}
            className="group dw-glass-card rounded-2xl overflow-hidden cursor-pointer classy-card-hover active:scale-[0.98] flex flex-col"
          >
            <div className="w-full h-28 sm:h-32 relative overflow-hidden flex items-center justify-center bg-[#09080E]">
              <PinkAttendanceIllustration className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0D0C14] to-transparent pointer-events-none" />
            </div>

            <div className="p-3 flex flex-col justify-between flex-1">
              <div>
                <h4 className="font-bold font-display text-sm text-white group-hover:text-violet-300 transition-colors">
                  {getTranslation(language, 'dailySignInMenu')}
                </h4>
                <p className="text-[10px] text-zinc-400 mt-0.5 line-clamp-1">
                  Collect daily streak bonuses
                </p>
              </div>
              <div className="mt-2 pt-2 border-t border-white/[0.06] flex items-center justify-between text-violet-300">
                <span className="text-[10.5px] font-semibold">Check In</span>
                <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Daily Check-In Banner Card */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('attendence');
            window.location.hash = '#/cheking';
          }}
          className="w-full text-left dw-glass-card rounded-2xl overflow-hidden classy-card-hover active:scale-[0.99] group block"
        >
          <div className="w-full overflow-hidden bg-[#0A0911]">
            <img
              src="/assets/media/daily_checkin_banner.png"
              alt="Deshi Win Members Get Rewards On Executing Daily Check-In"
              className="w-full h-auto block group-hover:scale-[1.01] transition-transform duration-300"
              draggable={false}
            />
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <CalendarCheck className="w-4 h-4 text-[#E5C88B] flex-shrink-0" />
              <span className="font-bold font-display text-sm text-white truncate group-hover:text-violet-300 transition-colors">
                Recharge and Get Attendance Bonus
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-violet-300 flex-shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>

        {/* Aviator Multiplier Promo Banner Card */}
        <button
          type="button"
          onClick={() => setShowAviatorModal(true)}
          className="w-full text-left dw-glass-card rounded-2xl overflow-hidden classy-card-hover active:scale-[0.99] group block"
        >
          <div className="w-full overflow-hidden bg-[#0A0911] relative">
            <img
              src="/assets/aistudio/image_61138612.png"
              alt="Aviator Multiplier Bonus Promo"
              className="w-full h-auto block group-hover:scale-[1.01] transition-transform duration-300"
              draggable={false}
            />
            <span className="absolute top-2.5 right-2.5 bg-[#090810]/90 border border-[#E5C88B]/40 backdrop-blur-md px-2.5 py-0.5 rounded-lg text-[10px] font-bold dw-champagne-text">
              UP TO ৳5,000
            </span>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Plane className="w-4 h-4 text-violet-300 flex-shrink-0" />
              <span className="font-bold font-display text-sm text-white truncate group-hover:text-violet-300 transition-colors">
                Aviator High Multiplier Super Bonus
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-violet-300 flex-shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>
      </div>

      {/* Aviator Multiplier Promo Modal */}
      {showAviatorModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAviatorModal(false)}
        >
          <div
            className="w-full max-w-md bg-[#0D0D12] rounded-3xl overflow-hidden shadow-2xl border border-violet-500/20 max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative">
              <img
                src="/assets/aistudio/image_61138612.png"
                alt="Aviator Multiplier Promo"
                className="w-full h-auto block"
                draggable={false}
              />
              <button
                type="button"
                onClick={() => setShowAviatorModal(false)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-900/70 text-white flex items-center justify-center hover:bg-slate-900 active:scale-95"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-zinc-100 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-violet-400" />
                  <span>Aviator Multiplier Rewards</span>
                </h3>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-violet-500/12 text-violet-400 border border-violet-500/28">
                  1x Daily
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {aviatorRewardTiers.map((tier) => (
                  <div
                    key={tier.mult}
                    className="rounded-2xl bg-gradient-to-br from-[#161026] to-[#110C1E] border border-violet-500/20 p-2.5 text-center"
                  >
                    <div className="text-xs font-black text-zinc-300">{tier.mult}</div>
                    <div className="text-sm font-black text-violet-400 mt-0.5 tabular-nums">{tier.reward}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-[#111117] border border-white/[0.09] p-3 space-y-1.5 text-xs text-zinc-400">
                <div className="font-black text-zinc-100 text-[11px] uppercase tracking-wider">Event Rules</div>
                <p>• Minimum single bet requirement: <span className="font-black text-zinc-100">100 Tk</span> in Aviator / Plane.</p>
                <p>• Claim limit: <span className="font-black text-zinc-100">1x per day</span> per verified account.</p>
                <p>• Submit your winning <span className="font-black text-zinc-100">Screenshot + Round ID</span> to Live Customer Service to claim.</p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowAviatorModal(false);
                  setActiveTab('customer-service');
                  window.location.hash = '#/customer-service';
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white font-black text-xs shadow-md active:scale-98 flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Claim via Live Customer Service</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
