import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft, LayoutGrid, ClipboardList, Crown } from 'lucide-react';

export const SuperJackpot: React.FC = () => {
  const { setActiveTab, showToast } = useApp();
  const [infoTab, setInfoTab] = useState<'none' | 'rule' | 'star'>('none');

  return (
    <div className="min-h-screen dw-ambient-canvas text-zinc-100 pb-24">
      {/* Header */}
      <div className="sticky top-0 z-30 dw-hero-vault backdrop-blur-xl px-4 py-3 flex items-center justify-between">
        <button
          onClick={() => {
            setActiveTab('activity');
            window.location.hash = '#/activity';
          }}
          className="p-1.5 -ml-1 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-zinc-200 hover:bg-white/[0.09] active:scale-95"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
        </button>
        <h1 className="text-sm font-black text-white font-['Outfit']">Super Jackpot</h1>
        <div className="w-10" />
      </div>

      {/* Hero Banner */}
      <div className="dw-hero-vault px-4 py-5 text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 right-6 w-48 h-28 rounded-full bg-fuchsia-600/20 blur-3xl"
        />
        <div className="flex items-center justify-between gap-3 relative z-10">
          <div className="space-y-2 flex-1">
            <h2 className="text-xl font-black tracking-tight dw-champagne-text font-['Outfit']">Super Jackpot</h2>
            <p className="text-[11px] text-zinc-200 leading-relaxed font-medium">
              When you get the Super Jackpot in 【WinGo / Aviator】 Can get 1 additional bonus
            </p>
            <p className="text-[10px] text-zinc-400 leading-relaxed">
              The reward is valid for 30 day, and you will not be able to claim it after it expires!
            </p>
          </div>

          <div className="w-24 h-[74px] rounded-2xl overflow-hidden flex-shrink-0 select-none">
            <img
              src="/assets/aistudio/image_372c4964.png"
              alt="Super Jackpot VIP Chest"
              draggable={false}
              className="w-full h-[145%] max-w-none object-cover object-top"
            />
          </div>
        </div>
      </div>

      <div className="p-4 space-y-3.5">
        <button
          onClick={() => showToast('No pending Super Jackpot bonus available to claim yet')}
          className="dw-btn-obsidian w-full min-h-[44px] py-2.5 rounded-xl text-zinc-200 font-black text-xs flex items-center justify-center gap-2 active:scale-[0.985]"
        >
          <LayoutGrid className="w-4 h-4 text-violet-300" />
          <span>Receive in batches</span>
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setInfoTab(infoTab === 'rule' ? 'none' : 'rule')}
            className={`min-h-[46px] rounded-2xl py-3 px-4 flex items-center justify-center gap-2 text-xs font-bold transition-all ${
              infoTab === 'rule' ? 'dw-btn-primary' : 'dw-glass-card text-zinc-200 hover:border-violet-400/40'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Rule</span>
          </button>

          <button
            onClick={() => setInfoTab(infoTab === 'star' ? 'none' : 'star')}
            className={`min-h-[46px] rounded-2xl py-3 px-4 flex items-center justify-center gap-2 text-xs font-bold transition-all ${
              infoTab === 'star' ? 'dw-btn-primary' : 'dw-glass-card text-zinc-200 hover:border-violet-400/40'
            }`}
          >
            <Crown className="w-4 h-4" />
            <span>Winning star</span>
          </button>
        </div>

        {infoTab === 'rule' && (
          <div className="dw-glass-card rounded-2xl p-4 text-xs text-zinc-300 space-y-2 leading-relaxed">
            <div className="font-black text-white font-['Outfit']">Super Jackpot Rules</div>
            <p>1. Place qualifying bets in WinGo, Aviator Plane, or Mines 777 to enter high-multiplier Jackpot draws.</p>
            <p>2. Hitting a Super Jackpot multiplier grants an extra cash bonus credited here for 30 days.</p>
            <p>3. Unclaimed jackpot rewards expire automatically after 30 days.</p>
          </div>
        )}

        {infoTab === 'star' && (
          <div className="dw-glass-card rounded-2xl p-4 text-xs space-y-2 tabular-nums">
            <div className="font-black text-white font-['Outfit']">Recent Super Jackpot Winners</div>
            <div className="flex items-center justify-between py-1.5 border-b border-white/[0.06]">
              <span className="font-bold text-zinc-200">RAH***88 (WinGo)</span>
              <span className="font-black dw-champagne-text">+৳25,000.00</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-white/[0.06]">
              <span className="font-bold text-zinc-200">TAN***41 (Aviator 124x)</span>
              <span className="font-black dw-champagne-text">+৳18,500.00</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="font-bold text-zinc-200">FAI***09 (Mines 777)</span>
              <span className="font-black dw-champagne-text">+৳12,000.00</span>
            </div>
          </div>
        )}

        <div className="dw-glass-card rounded-2xl p-8 text-center space-y-3">
          <div className="w-28 h-24 mx-auto flex items-center justify-center opacity-70">
            <svg width="110" height="90" viewBox="0 0 110 90" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M18 70C18 52 38 40 58 44C78 48 92 60 94 74H18V70Z" fill="#1E1734" />
              <rect x="34" y="16" width="40" height="50" rx="6" fill="#2A2046" />
              <path d="M40 28H66M40 38H62M40 48H54" stroke="#F87171" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M22 66L28 52L34 66H22Z" fill="#3B2E60" />
              <path d="M80 66L86 48L92 66H80Z" fill="#3B2E60" />
            </svg>
          </div>
          <p className="text-xs font-semibold text-zinc-400">
            You don&apos;t have a big jackpot yet, let&apos;s bet
          </p>
        </div>

        <button
          onClick={() => {
            setActiveTab('wingo');
            window.location.hash = '#/wingo';
          }}
          className="dw-btn-primary w-full min-h-[48px] py-3.5 rounded-2xl font-black text-sm active:scale-[0.985] transition-all"
        >
          Go bet
        </button>
      </div>
    </div>
  );
};
