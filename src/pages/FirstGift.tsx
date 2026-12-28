import React from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft } from 'lucide-react';

export const FirstGift: React.FC = () => {
  const { setActiveTab } = useApp();

  const compensationRows = [
    {
      condition: 'First deposit ৳500+',
      rate: 'Extra First Deposit Box',
      limit: '৳88.00'
    },
    {
      condition: 'First deposit ৳1,000+',
      rate: 'Extra First Deposit Box',
      limit: '৳158.00'
    },
    {
      condition: 'First deposit ৳5,000+',
      rate: 'Extra First Deposit Box',
      limit: '৳588.00'
    }
  ];

  return (
    <div className="min-h-screen dw-ambient-canvas text-white pb-24">
      {/* Header */}
      <div className="sticky top-0 z-30 dw-hero-vault backdrop-blur-md px-4 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setActiveTab('activity');
            window.location.hash = '#/activity';
          }}
          className="p-2 -ml-1.5 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-zinc-200 hover:bg-white/[0.08] hover:text-violet-300 active:scale-95 transition-all"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
        </button>
        <h1 className="text-sm font-bold font-display text-white">Activity details</h1>
        <div className="w-10" />
      </div>

      {/* Hero Banner */}
      <div className="dw-hero-vault px-4 py-5 text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 right-0 w-40 h-40 rounded-full bg-fuchsia-500/20 blur-3xl"
        />
        <div className="flex items-center justify-between gap-3 relative z-10">
          <div className="space-y-2 flex-1">
            <h2 className="text-xl font-bold font-display tracking-tight text-white">First gift</h2>
            <p className="text-[11px] font-medium text-zinc-300">
              Extra First Deposit tier rewards are available upon deposit approval:
            </p>
            <div className="space-y-1.5 text-[10.5px] text-zinc-200 font-medium">
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-md bg-violet-500/20 border border-violet-400/30 text-violet-200 font-bold text-[10px] flex items-center justify-center flex-shrink-0">
                  1
                </span>
                <span>৳50 welcome gift event is temporarily paused</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-md bg-violet-500/20 border border-violet-400/30 text-violet-200 font-bold text-[10px] flex items-center justify-center flex-shrink-0">
                  2
                </span>
                <span>Extra First Deposit reward boxes unlock strictly by first deposit tier</span>
              </div>
            </div>
          </div>

          {/* Gift Box + Coins Illustration */}
          <div className="w-32 h-24 flex-shrink-0 flex items-center justify-center rounded-2xl overflow-hidden bg-[#090811] border border-violet-400/30 shadow-lg">
            <img
              src="/assets/media/first_gift_hero.jpg"
              alt="First Gift Treasure Chest"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Paused Notice Card */}
        <div className="dw-glass-card rounded-2xl border-amber-500/35 overflow-hidden text-center pb-5">
          <div className="inline-block bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs px-8 py-2 rounded-b-xl">
            ৳50 First Gift Temporarily Paused
          </div>
          <div className="mt-4 px-4 space-y-2">
            <div className="text-base font-bold font-display text-white">
              Temporarily Paused
            </div>
            <p className="text-xs text-zinc-400">
              The fixed ৳50 First Deposit Gift event is currently paused. Extra First Deposit reward boxes remain active for eligible deposits!
            </p>
          </div>
        </div>

        {/* 3-Column Conditions / Compensation / Bonus Limit Table */}
        <div className="dw-glass-card rounded-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-[#1A1230] via-[#261844] to-[#1A1230] border-b border-violet-400/25 text-white grid grid-cols-3 text-center py-3 px-2 text-[11px] font-bold leading-tight items-center">
            <div>Conditions of participation</div>
            <div>Reward Type</div>
            <div>Bonus amount</div>
          </div>
          <div className="divide-y divide-white/[0.06] text-xs text-center">
            {compensationRows.map((row) => (
              <div key={row.condition} className="grid grid-cols-3 py-3.5 px-2 items-center gap-1">
                <div className="font-semibold text-white">{row.condition}</div>
                <div className="text-zinc-400 text-[11px] leading-snug">{row.rate}</div>
                <div className="font-bold dw-champagne-text tabular-nums">{row.limit}</div>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled
          className="w-full py-3.5 min-h-[46px] rounded-xl font-bold text-xs bg-[#181622] border border-white/[0.08] text-zinc-500 cursor-not-allowed"
        >
          ৳50 First Gift Temporarily Paused
        </button>
      </div>
    </div>
  );
};
