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
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-[#0D0D12] border-b border-white/[0.09] px-4 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setActiveTab('activity');
            window.location.hash = '#/activity';
          }}
          className="p-1.5 -ml-1 rounded-full text-zinc-300 hover:bg-white/[0.09] active:scale-95"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
        </button>
        <h1 className="text-sm font-black text-zinc-100">Activity details</h1>
        <div className="w-7" />
      </div>

      {/* Deep Teal-Cyan Hero Banner */}
      <div className="bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] px-4 py-5 text-white relative overflow-hidden">
        <div className="flex items-center justify-between gap-2 relative z-10">
          <div className="space-y-2 flex-1">
            <h2 className="text-xl font-black tracking-tight">First gift</h2>
            <p className="text-[11px] font-medium text-zinc-300">
              Extra First Deposit tier rewards are available upon deposit approval:
            </p>
            <div className="space-y-1 text-[10.5px] text-white/95 font-medium">
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-[#0D0D12] text-violet-300 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                  1
                </span>
                <span>৳50 welcome gift event is temporarily paused</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-[#0D0D12] text-violet-300 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                  2
                </span>
                <span>Extra First Deposit reward boxes unlock strictly by first deposit tier</span>
              </div>
            </div>
            <div className="inline-block mt-1 px-3 py-1 rounded-full border border-violet-500/25 text-[10px] font-bold text-cyan-50">
              Activity details
            </div>
          </div>

          {/* Gift Box + Coins Illustration */}
          <div className="w-32 h-24 flex-shrink-0 flex items-center justify-center rounded-2xl overflow-hidden bg-violet-500/15 border border-violet-500/25 shadow-sm">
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
        <div className="bg-[#0D0D12] rounded-2xl border border-amber-500/30 shadow-2xs overflow-hidden text-center pb-5">
          <div className="inline-block bg-amber-500 text-white font-black text-xs px-8 py-2 rounded-b-2xl shadow-2xs">
            ৳50 First Gift Temporarily Paused
          </div>
          <div className="mt-4 px-4 space-y-2">
            <div className="text-base font-black text-zinc-100">
              Temporarily Paused
            </div>
            <p className="text-xs text-zinc-400">
              The fixed ৳50 First Deposit Gift event is currently paused. Extra First Deposit reward boxes remain active for eligible deposits!
            </p>
          </div>
        </div>

        {/* 3-Column Conditions / Compensation / Bonus Limit Table */}
        <div className="bg-[#0D0D12] rounded-2xl overflow-hidden border border-violet-500/28 shadow-2xs">
          <div className="bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] text-white grid grid-cols-3 text-center py-3 px-2 text-[11px] font-black leading-tight items-center">
            <div>Conditions of participation</div>
            <div>Reward Type</div>
            <div>Bonus amount</div>
          </div>
          <div className="divide-y divide-white/[0.06] text-xs text-center">
            {compensationRows.map((row) => (
              <div key={row.condition} className="grid grid-cols-3 py-3.5 px-2 items-center gap-1">
                <div className="font-bold text-zinc-100">{row.condition}</div>
                <div className="text-zinc-400 text-[11px] leading-snug">{row.rate}</div>
                <div className="font-black text-violet-400 tabular-nums">{row.limit}</div>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled
          className="w-full py-3.5 rounded-full font-black text-xs bg-[#1E1E28] text-zinc-400 cursor-not-allowed"
        >
          ৳50 First Gift Temporarily Paused
        </button>
      </div>
    </div>
  );
};
