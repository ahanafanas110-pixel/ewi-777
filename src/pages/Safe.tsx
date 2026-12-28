import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft, Shield } from 'lucide-react';
import { getTranslation } from '../utils/i18n';
import { PinkSafePlateLogo } from '../components/BrandLogos';

export const Safe: React.FC = () => {
  const { user, transferSafe, goBack, language, showToast } = useApp();
  const [activeTab, setActiveTabMode] = useState<'in' | 'out'>('in');
  const [amountMultiplier, setAmountMultiplier] = useState<number>(2);
  const [customAmount, setCustomAmount] = useState<string>('200');

  const multipliers = [2, 5, 10, 50, 100, 200, 500, 1000];

  const handleSelectMultiplier = (mul: number) => {
    setAmountMultiplier(mul);
    setCustomAmount((mul * 100).toString());
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(customAmount);
    if (activeTab === 'in' && (isNaN(amt) || amt < 200)) {
      showToast('Minimum Safe Vault deposit is ৳200');
      return;
    }
    const res = transferSafe(amt, activeTab);
    if (!res.success) {
      showToast(res.message);
    }
  };

  return (
    <div className="min-h-screen dw-ambient-canvas text-white pb-24">
      {/* Top Bar */}
      <div className="dw-hero-vault px-4 py-3 flex items-center justify-between sticky top-0 z-30 backdrop-blur-md">
        <button
          type="button"
          onClick={() => goBack('account')}
          aria-label="Back"
          className="relative z-20 p-2 -ml-1.5 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-zinc-300 hover:bg-white/[0.08] hover:text-violet-300 active:scale-95 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>
        <h2 className="text-base font-bold font-display text-white">
          {getTranslation(language, 'safe')}
        </h2>
        <div className="w-10" />
      </div>

      <div className="p-4 space-y-4">
        {/* Banner with Interest Rate */}
        <div className="text-center text-xs font-semibold text-violet-300">
          {getTranslation(language, 'interestRate')}
        </div>

        {/* Safe Vault Card */}
        <div className="dw-glass-accent rounded-2xl p-5 text-white relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-fuchsia-500/20 blur-3xl"
          />
          <div className="relative z-10 flex items-center justify-between mb-3">
            <PinkSafePlateLogo size={38} />
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#090811]/70 text-xs font-semibold text-violet-200 border border-violet-400/25">
              <Shield className="w-3.5 h-3.5 text-[#E5C88B]" />
              <span>{getTranslation(language, 'financialSecurity')}</span>
            </div>
          </div>

          <div className="relative z-10 text-xs text-zinc-400 font-medium">
            {getTranslation(language, 'safeVaultBalance')}
          </div>
          <div className="relative z-10 text-3xl font-bold font-display dw-champagne-text mt-1 tabular-nums">
            ৳{user.safeBalance.toFixed(2)}
          </div>
        </div>

        {/* Transfer Box */}
        <div className="dw-glass-card rounded-2xl p-5 space-y-4">
          <div className="flex border-b border-white/[0.08]">
            <button
              type="button"
              onClick={() => setActiveTabMode('in')}
              className={`flex-1 pb-3 text-xs font-bold text-center border-b-2 transition-all ${
                activeTab === 'in'
                  ? 'border-fuchsia-400 text-white'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {getTranslation(language, 'transferIn')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTabMode('out')}
              className={`flex-1 pb-3 text-xs font-bold text-center border-b-2 transition-all ${
                activeTab === 'out'
                  ? 'border-fuchsia-400 text-white'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {getTranslation(language, 'transferOut')}
            </button>
          </div>

          {/* Amount input & presets */}
          <div>
            <div className="flex items-center justify-between text-xs text-zinc-400 font-semibold mb-2">
              <span>{getTranslation(language, 'depositAmount')} (Min ৳200)</span>
              <button
                type="button"
                onClick={() => {
                  const unlocked = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
                  setCustomAmount(activeTab === 'in' ? unlocked.toString() : user.safeBalance.toString());
                }}
                className="text-violet-300 font-bold text-xs hover:text-white transition-colors"
              >
                All
              </button>
            </div>
            <input
              type="number"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              className="w-full bg-[#090811] border border-white/[0.1] rounded-xl px-4 py-3 text-sm font-bold text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-400/60"
            />
          </div>

          {/* Multipliers */}
          <div className="grid grid-cols-4 gap-2">
            {multipliers.map((mul) => (
              <button
                key={mul}
                type="button"
                onClick={() => handleSelectMultiplier(mul)}
                className={`py-2.5 rounded-xl text-xs font-bold border transition-all tabular-nums ${
                  amountMultiplier === mul
                    ? 'dw-btn-primary text-white border-transparent'
                    : 'bg-[#090811] border-white/[0.08] text-zinc-300 hover:border-violet-400/40'
                }`}
              >
                {mul}x
              </button>
            ))}
          </div>

          {/* Amount Available & Info */}
          <div className="bg-[#090811] rounded-xl p-3.5 text-xs space-y-2 border border-white/[0.07]">
            <div className="flex items-center justify-between font-medium text-zinc-300">
              <span>{getTranslation(language, 'amountAvailable')}</span>
              <span className="font-mono font-bold text-white tabular-nums">
                ৳{activeTab === 'in'
                  ? Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2)).toFixed(2)
                  : user.safeBalance.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>{getTranslation(language, 'estimatedRevenue24h')}</span>
              <span className="dw-champagne-text font-bold tabular-nums">
                ৳{((Number(customAmount) || 0) * 0.00006 * 48).toFixed(2)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTransfer}
            className="w-full py-3.5 min-h-[48px] rounded-xl dw-btn-primary text-white font-bold text-sm"
          >
            {activeTab === 'in'
              ? getTranslation(language, 'transferIn')
              : getTranslation(language, 'transferOut')}
          </button>
        </div>
      </div>
    </div>
  );
};
