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
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-24">
      {/* Header */}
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
        <h1 className="text-sm font-black text-slate-900">Activity details</h1>
        <div className="w-7" />
      </div>

      {/* Deep Teal-Cyan Hero Banner */}
      <div className="bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] px-4 py-5 text-white relative overflow-hidden">
        <div className="flex items-center justify-between gap-2 relative z-10">
          <div className="space-y-2 flex-1">
            <h2 className="text-xl font-black tracking-tight">First gift</h2>
            <p className="text-[11px] font-medium text-cyan-100">
              Extra First Deposit tier rewards are available upon deposit approval:
            </p>
            <div className="space-y-1 text-[10.5px] text-white/95 font-medium">
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-white text-[#0891B2] font-black text-[10px] flex items-center justify-center flex-shrink-0">
                  1
                </span>
                <span>৳50 welcome gift event is temporarily paused</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-white text-[#0891B2] font-black text-[10px] flex items-center justify-center flex-shrink-0">
                  2
                </span>
                <span>Extra First Deposit reward boxes unlock strictly by first deposit tier</span>
              </div>
            </div>
            <div className="inline-block mt-1 px-3 py-1 rounded-full border border-cyan-200/70 text-[10px] font-bold text-cyan-50">
              Activity details
            </div>
          </div>

          {/* Gift Box + Coins Illustration */}
          <div className="w-28 h-28 flex-shrink-0 flex items-center justify-center">
            <svg width="108" height="108" viewBox="0 0 108 108" fill="none" xmlns="http://www.w3.org/2000/svg">
              <ellipse cx="54" cy="92" rx="42" ry="8" fill="#06B6D4" fillOpacity="0.28" />
              <ellipse cx="26" cy="82" rx="14" ry="5" fill="#22D3EE" />
              <rect x="12" y="62" width="28" height="20" fill="#0891B2" />
              <ellipse cx="26" cy="62" rx="14" ry="5" fill="#67E8F9" />
              <rect x="42" y="48" width="44" height="38" rx="6" fill="#0D9488" />
              <rect x="60" y="48" width="8" height="38" fill="#A5F3FC" />
              <rect x="38" y="34" width="52" height="12" rx="4" transform="rotate(-12 38 34)" fill="#06B6D4" />
              <circle cx="58" cy="36" r="5" fill="#E0F2FE" />
              <circle cx="72" cy="32" r="4" fill="#67E8F9" />
            </svg>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Paused Notice Card */}
        <div className="bg-white rounded-2xl border border-amber-200 shadow-2xs overflow-hidden text-center pb-5">
          <div className="inline-block bg-amber-500 text-white font-black text-xs px-8 py-2 rounded-b-2xl shadow-2xs">
            ৳50 First Gift Temporarily Paused
          </div>
          <div className="mt-4 px-4 space-y-2">
            <div className="text-base font-black text-slate-900">
              Temporarily Paused
            </div>
            <p className="text-xs text-slate-500">
              The fixed ৳50 First Deposit Gift event is currently paused. Extra First Deposit reward boxes remain active for eligible deposits!
            </p>
          </div>
        </div>

        {/* 3-Column Conditions / Compensation / Bonus Limit Table */}
        <div className="bg-white rounded-2xl overflow-hidden border border-cyan-200 shadow-2xs">
          <div className="bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white grid grid-cols-3 text-center py-3 px-2 text-[11px] font-black leading-tight items-center">
            <div>Conditions of participation</div>
            <div>Reward Type</div>
            <div>Bonus amount</div>
          </div>
          <div className="divide-y divide-slate-100 text-xs text-center">
            {compensationRows.map((row) => (
              <div key={row.condition} className="grid grid-cols-3 py-3.5 px-2 items-center gap-1">
                <div className="font-bold text-slate-800">{row.condition}</div>
                <div className="text-slate-600 text-[11px] leading-snug">{row.rate}</div>
                <div className="font-black text-cyan-700 tabular-nums">{row.limit}</div>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled
          className="w-full py-3.5 rounded-full font-black text-xs bg-slate-200 text-slate-500 cursor-not-allowed"
        >
          ৳50 First Gift Temporarily Paused
        </button>
      </div>
    </div>
  );
};
