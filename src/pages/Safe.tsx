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
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      {/* Top Bar */}
      <div className="bg-[#0D0D12] px-4 py-3 border-b border-white/[0.09] flex items-center justify-between sticky top-0 z-30 shadow-2xs">
        <button
          type="button"
          onClick={() => goBack('account')}
          aria-label="Back"
          className="relative z-20 p-2 -ml-1.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-zinc-300 hover:bg-white/[0.09] hover:text-violet-300 active:scale-95 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>
        <h2 className="text-base font-extrabold text-zinc-100">
          {getTranslation(language, 'safe')}
        </h2>
        <div className="w-6" />
      </div>

      <div className="p-4 space-y-4">
        {/* Banner with Interest Rate */}
        <div className="text-center text-xs font-bold text-violet-400">
          {getTranslation(language, 'interestRate')}
        </div>

        {/* Safe Vault Card */}
        <div className="bg-gradient-to-br from-[#08080C] via-[#101018] to-[#13131C] rounded-3xl p-5 text-white shadow-md relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <PinkSafePlateLogo size={36} />
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/15 text-xs font-bold border border-white/20">
              <Shield className="w-3.5 h-3.5 text-violet-300" />
              <span>{getTranslation(language, 'financialSecurity')}</span>
            </div>
          </div>

          <div className="text-xs text-zinc-300 font-medium">
            {getTranslation(language, 'safeVaultBalance')}
          </div>
          <div className="text-3xl font-black mt-1 tabular-nums">৳{user.safeBalance.toFixed(2)}</div>
        </div>

        {/* Transfer Box */}
        <div className="bg-[#0D0D12] rounded-3xl p-5 shadow-xs border border-white/[0.09] space-y-4">
          <div className="flex border-b border-white/[0.09]">
            <button
              onClick={() => setActiveTabMode('in')}
              className={`flex-1 pb-3 text-xs font-bold text-center border-b-2 transition-all ${
                activeTab === 'in'
                  ? 'border-cyan-600 text-violet-400'
                  : 'border-transparent text-slate-400'
              }`}
            >
              {getTranslation(language, 'transferIn')}
            </button>
            <button
              onClick={() => setActiveTabMode('out')}
              className={`flex-1 pb-3 text-xs font-bold text-center border-b-2 transition-all ${
                activeTab === 'out'
                  ? 'border-cyan-600 text-violet-400'
                  : 'border-transparent text-slate-400'
              }`}
            >
              {getTranslation(language, 'transferOut')}
            </button>
          </div>

          {/* Amount input & presets */}
          <div>
            <div className="flex items-center justify-between text-xs text-zinc-400 font-bold mb-2">
              <span>{getTranslation(language, 'depositAmount')} (Min ৳200)</span>
              <button
                type="button"
                onClick={() => {
                  const unlocked = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
                  setCustomAmount(activeTab === 'in' ? unlocked.toString() : user.safeBalance.toString());
                }}
                className="text-violet-400 font-black text-xs hover:underline"
              >
                All
              </button>
            </div>
            <input
              type="number"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              className="w-full bg-[#111117] border border-white/[0.09] rounded-2xl px-4 py-3 text-sm font-black text-zinc-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>

          {/* Multipliers */}
          <div className="grid grid-cols-4 gap-2">
            {multipliers.map((mul) => (
              <button
                key={mul}
                onClick={() => handleSelectMultiplier(mul)}
                className={`py-2 rounded-xl text-xs font-black border transition-all ${
                  amountMultiplier === mul
                    ? 'bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white border-transparent shadow-xs'
                    : 'bg-[#111117] border-white/[0.09] text-zinc-300 hover:bg-white/[0.09]'
                }`}
              >
                {mul}x
              </button>
            ))}
          </div>

          {/* Amount Available & Info */}
          <div className="bg-[#111117] rounded-2xl p-3 text-xs space-y-1.5 border border-white/[0.09]">
            <div className="flex items-center justify-between font-semibold text-zinc-300">
              <span>{getTranslation(language, 'amountAvailable')}</span>
              <span className="font-mono font-bold tabular-nums">
                ৳{activeTab === 'in'
                  ? Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2)).toFixed(2)
                  : user.safeBalance.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>{getTranslation(language, 'estimatedRevenue24h')}</span>
              <span className="text-violet-400 font-bold tabular-nums">
                ৳{((Number(customAmount) || 0) * 0.00006 * 48).toFixed(2)}
              </span>
            </div>
          </div>

          <button
            onClick={handleTransfer}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white font-extrabold text-sm shadow-sm active:scale-98 transition-all hover:brightness-105"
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
