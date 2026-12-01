import React from 'react';
import { useApp } from '../context/AppContext';
import { Header } from '../components/Header';
import { ChevronRight } from 'lucide-react';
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
    language,
  } = useApp();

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
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-28">
      <Header title={getTranslation(language, 'activity')} showBack={false} />

      {/* Top Banner */}
      <div className="bg-gradient-to-br from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white px-4 pt-4 pb-12 rounded-b-[2rem] shadow-md">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-xs text-cyan-100 font-medium">
              {getTranslation(language, 'todaysBonus')}
            </div>
            <div className="text-2xl font-black tracking-tight mt-0.5 tabular-nums">
              ৳{todaysBonus.toFixed(2)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-cyan-100 font-medium">
              {getTranslation(language, 'totalBonus')}
            </div>
            <div className="text-2xl font-black tracking-tight mt-0.5 text-cyan-200 tabular-nums">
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
            className="py-2 px-8 rounded-full bg-white text-slate-900 font-extrabold text-xs shadow-md active:scale-95 transition-transform"
          >
            {getTranslation(language, 'bonusDetails')}
          </button>
        </div>
      </div>

      <div className="px-4 -mt-6 space-y-4">
        {/* Quick 4 Category Buttons */}
        <div className="bg-white rounded-3xl p-4 shadow-2xs border border-slate-200 grid grid-cols-4 gap-2 text-center">
          <button
            type="button"
            onClick={() => {
              setActiveTab('activity-award');
              window.location.hash = '#/activity-award';
            }}
            className="flex flex-col items-center gap-1.5 p-1 active:scale-95 transition-all"
          >
            <ActivityAwardSquircleIcon size={46} />
            <span className="text-[11px] font-bold text-slate-700 leading-tight">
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
            <span className="text-[11px] font-bold text-slate-700 leading-tight">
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
            <span className="text-[11px] font-bold text-slate-700 leading-tight">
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
            <span className="text-[11px] font-bold text-slate-700 leading-tight">
              {getTranslation(language, 'firstGift')}
            </span>
          </button>
        </div>

        {/* Gifts & Daily Check-In Feature Cards */}
        <div className="grid grid-cols-2 gap-3.5">
          <div
            onClick={() => {
              setActiveTab('gifts');
              window.location.hash = '#/gifts';
            }}
            className="group bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-2xs hover:shadow-md cursor-pointer active:scale-97 transition-all flex flex-col"
          >
            <div className="w-full h-28 sm:h-32 relative overflow-hidden flex items-center justify-center bg-slate-100">
              <PinkGiftIllustration className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
              <span className="absolute top-2 right-2 bg-white/95 backdrop-blur-xs px-2 py-0.5 rounded-full text-[9px] font-black text-cyan-700 shadow-xs">
                HOT
              </span>
            </div>

            <div className="p-3 bg-white flex flex-col justify-between flex-1">
              <div>
                <h4 className="font-black text-sm text-slate-900 group-hover:text-cyan-700 transition-colors">
                  {getTranslation(language, 'gifts')}
                </h4>
                <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                  {lastGiftTime ? `Last claimed: ${lastGiftTime}` : 'Redeem exclusive gift codes'}
                </p>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-cyan-700">
                <span className="text-[10px] font-black">Redeem Now</span>
                <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </div>

          <div
            onClick={() => {
              setActiveTab('attendence');
              window.location.hash = '#/cheking';
            }}
            className="group bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-2xs hover:shadow-md cursor-pointer active:scale-97 transition-all flex flex-col"
          >
            <div className="w-full h-28 sm:h-32 relative overflow-hidden flex items-center justify-center bg-slate-100">
              <PinkAttendanceIllustration className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
              <span className="absolute top-2 right-2 bg-white/95 backdrop-blur-xs px-2 py-0.5 rounded-full text-[9px] font-black text-cyan-700 shadow-xs">
                DAILY
              </span>
            </div>

            <div className="p-3 bg-white flex flex-col justify-between flex-1">
              <div>
                <h4 className="font-black text-sm text-slate-900 group-hover:text-cyan-700 transition-colors">
                  {getTranslation(language, 'dailySignInMenu')}
                </h4>
                <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                  {getTranslation(language, 'signInDailyDesc')}
                </p>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-cyan-700">
                <span className="text-[10px] font-black">{getTranslation(language, 'dailySignInMenu')}</span>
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
          className="w-full text-left bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-2xs hover:shadow-md active:scale-[0.99] transition-all group block"
        >
          <div className="w-full aspect-[16/8.6] overflow-hidden bg-cyan-50">
            <img
              src="/assets/activity/daily_checkin_banner.jpg"
              alt="Deshi Win Members Get Rewards On Executing Daily Check-In"
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
              draggable={false}
            />
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-2 bg-white">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-lg leading-none" aria-hidden="true">💰</span>
              <span className="font-black text-sm text-slate-900 truncate group-hover:text-cyan-700 transition-colors">
                Recharge and Get Daily Check-in Bonus
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-cyan-700 flex-shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>
      </div>
    </div>
  );
};
