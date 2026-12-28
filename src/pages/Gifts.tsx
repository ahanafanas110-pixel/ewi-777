import React, { useMemo, useState } from 'react';
import { useApp, normalizePhone } from '../context/AppContext';
import { Header } from '../components/Header';
import { Gift, Clock, CheckCircle2, Ticket, ArrowRight, Info } from 'lucide-react';
import { getTranslation } from '../utils/i18n';
import { PinkGiftIllustration } from '../components/PinkActivityIllustrations';

export const Gifts: React.FC = () => {
  const { user, adminSettings, transactions, claimGiftCode, language, showToast, setActiveTab } = useApp();
  const [giftInput, setGiftInput] = useState('');
  const [isRedeeming, setIsRedeeming] = useState(false);

  const giftTransactions = transactions.filter((t) => t.userId === user.id && t.type === 'gift');
  const lastGiftTx = giftTransactions[0];
  const lastGiftTime = user.lastGiftClaimTime || lastGiftTx?.time || '';
  const lastGiftCode = user.lastGiftCode || '';
  const lastGiftAmount = user.lastGiftAmount ?? lastGiftTx?.amount;
  const lastGiftReason = user.lastGiftReason || '';

  const pendingBonusCodeObj = useMemo(() => {
    const pCode = String(user.pendingDepositBonusCode || '').trim().toUpperCase();
    if (!pCode) return null;
    return (
      adminSettings.activeGiftCodes.find((c) => c.code.toUpperCase() === pCode) || {
        code: pCode,
        depositBonusPercent: 200,
        reason: 'Deposit Gift Bonus Active'
      }
    );
  }, [user.pendingDepositBonusCode, adminSettings.activeGiftCodes]);

  // Show active UID-specific gift codes assigned specifically to this user
  const mySpecialOffers = useMemo(() => {
    const myUid = String(user.uid || '').trim().toUpperCase();
    if (!myUid) return [];
    const claimerKey = normalizePhone(user.phone || '') || user.id;
    const now = Date.now();
    return (adminSettings.activeGiftCodes || []).filter((gc) => {
      if (gc.active === false) return false;
      if (gc.expiresAt && gc.expiresAt > 0 && now > gc.expiresAt) return false;
      if ((gc.claimedCount || 0) >= (gc.maxClaims || 1)) return false;
      const targetRaw = String(gc.targetUid || '').trim().toUpperCase();
      if (!targetRaw || targetRaw === 'ALL') return false;
      const allowed = targetRaw.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
      if (!allowed.includes(myUid)) return false;
      const claimedBy = Array.isArray(gc.claimedBy) ? gc.claimedBy : [];
      if (claimerKey && claimedBy.includes(claimerKey)) return false;
      return true;
    });
  }, [adminSettings.activeGiftCodes, user.uid, user.phone, user.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRedeeming) return;
    if (!giftInput.trim()) {
      showToast('Please enter a gift code');
      return;
    }
    setIsRedeeming(true);
    try {
      const res = await claimGiftCode(giftInput);
      if (res.success) {
        setGiftInput('');
      } else {
        showToast(res.message);
      }
    } finally {
      setIsRedeeming(false);
    }
  };

  return (
    <div className="min-h-screen dw-ambient-canvas text-white pb-24">
      <Header
        title={getTranslation(language, 'gifts')}
        showBack
        onBack={() => setActiveTab('activity')}
      />

      {/* Hero Gift Header */}
      <div className="dw-hero-vault px-4 pt-5 pb-12 text-white rounded-b-2xl relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 right-0 w-40 h-40 rounded-full bg-fuchsia-500/20 blur-3xl"
        />
        <div className="relative z-10 flex items-center gap-4">
          <div className="w-28 h-20 rounded-2xl overflow-hidden border border-violet-400/35 shadow-lg flex-shrink-0 bg-[#090811]">
            <PinkGiftIllustration className="w-full h-full" />
          </div>
          <div>
            <h2 className="text-lg font-bold font-display tracking-tight text-white">Gift Code Exchange</h2>
            <p className="text-xs text-zinc-300 mt-0.5 leading-relaxed">
              Redeem official Deshi Win fixed rewards or Deposit Bonus codes (up to 200%+).
            </p>
          </div>
        </div>
      </div>

      <div className="px-4 -mt-7 space-y-4 relative z-20">
        {/* Active Pending Deposit Bonus Banner */}
        {pendingBonusCodeObj && (
          <div className="dw-glass-accent rounded-2xl p-4 text-white space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-violet-300">
                <Ticket className="w-3.5 h-3.5 text-[#E5C88B]" />
                <span>Deposit Bonus Armed ({pendingBonusCodeObj.code})</span>
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-[#090811] border border-violet-400/30 dw-champagne-text font-bold text-[10px] whitespace-nowrap">
                +{Number((pendingBonusCodeObj as any).depositBonusPercent || (pendingBonusCodeObj as any).amount || 200)}% BONUS
              </span>
            </div>
            {(pendingBonusCodeObj as any).reason || (pendingBonusCodeObj as any).note ? (
              <div className="text-xs text-zinc-300 font-medium flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 flex-shrink-0 text-violet-300" />
                <span>Reason: {(pendingBonusCodeObj as any).reason || (pendingBonusCodeObj as any).note}</span>
              </div>
            ) : null}
            <p className="text-[11px] text-zinc-300 leading-relaxed">
              Complete a deposit now — once approved,{' '}
              <strong className="dw-champagne-text">+{Number((pendingBonusCodeObj as any).depositBonusPercent || 200)}% of your deposit amount</strong> will auto-credit to your balance!
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveTab('deposit');
                window.location.hash = '#/deposit';
              }}
              className="w-full py-2.5 min-h-[44px] rounded-xl dw-btn-primary text-white font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <span>Deposit Now &amp; Claim Bonus</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Redeem Box */}
        <div className="dw-glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold font-display text-white">
            <Ticket className="w-4 h-4 text-[#E5C88B]" />
            <span>Redeem Promotion Code</span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="text"
              value={giftInput}
              onChange={(e) => setGiftInput(e.target.value)}
              placeholder="Enter gift code (e.g. DESHIWINVIP)"
              className="w-full bg-[#090811] border border-white/[0.1] rounded-xl px-4 py-3.5 text-sm font-bold text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-400/60 uppercase tracking-wider"
            />
            <button
              type="submit"
              disabled={isRedeeming}
              className="w-full min-h-[48px] py-3.5 rounded-xl dw-btn-primary text-white font-bold text-sm disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <Gift className="w-4 h-4" />
              <span>{isRedeeming ? 'Verifying Code...' : getTranslation(language, 'receive')}</span>
            </button>
          </form>

          <p className="text-[11px] text-zinc-400 leading-relaxed">
            Each active code can only be redeemed once per user. Deposit bonus codes can be activated before depositing or claimed right after deposit approval.
          </p>
        </div>

        {/* Personal UID-Targeted Gift Offers from Admin */}
        {mySpecialOffers.length > 0 && (
          <div className="dw-glass-card rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-violet-300">
              <Gift className="w-4 h-4 text-[#E5C88B]" />
              <span>Exclusive Gift Offers for Your UID</span>
            </div>
            <div className="space-y-2">
              {mySpecialOffers.map((offer) => {
                const isDepPct = offer.rewardType === 'deposit_percent';
                const pct = Number(offer.depositBonusPercent || offer.amount || 200);
                const reasonLabel = offer.reason || offer.note || (isDepPct ? `${pct}% Deposit Bonus` : 'Special VIP Reward');
                return (
                  <div
                    key={offer.code}
                    className="p-3 rounded-xl bg-[#090811] border border-white/[0.08] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white">{offer.code}</span>
                        <span className="dw-champagne-text font-bold text-[10.5px]">
                          {isDepPct ? `${pct}% DEPOSIT BONUS` : `৳${Number(offer.amount).toFixed(0)}`}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 font-medium">
                        Reason: {reasonLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGiftInput(offer.code)}
                      className="px-3.5 py-2 rounded-xl dw-btn-primary text-white font-bold text-[11px] flex-shrink-0"
                    >
                      Use
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Last Gift Code Status */}
        <div className="dw-glass-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-white">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Last Gift Code Received</span>
            </span>
          </div>
          {lastGiftTime ? (
            <div className="p-3 rounded-xl bg-[#090811] border border-white/[0.07] flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-white">
                  {lastGiftCode ? `Code: ${lastGiftCode}` : 'Gift Reward'}
                </div>
                {lastGiftReason && (
                  <div className="text-[11px] text-violet-300 font-medium mt-0.5">
                    Reason: {lastGiftReason}
                  </div>
                )}
                <div className="text-[11px] text-zinc-400 font-mono mt-0.5 tabular-nums">{lastGiftTime}</div>
              </div>
              {lastGiftAmount !== undefined && (
                <div className="font-bold text-emerald-400 font-mono text-sm tabular-nums flex-shrink-0">
                  +৳{Number(lastGiftAmount).toFixed(2)}
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[#090811] border border-white/[0.06] text-center text-xs text-zinc-400">
              No gift code claimed yet
            </div>
          )}
        </div>

        {/* Gift Code Claim History */}
        <div className="dw-glass-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
            <Clock className="w-4 h-4 text-violet-300" />
            <span>Claim History</span>
          </div>

          {giftTransactions.length === 0 ? (
            <div className="py-6 text-center text-xs text-zinc-400">
              Your redeemed gift codes will appear here.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {giftTransactions.map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between text-xs gap-2">
                  <div className="min-w-0 pr-2">
                    <div className="font-bold text-white truncate">{tx.title}</div>
                    <div className="text-[11px] text-violet-300 font-medium truncate">{tx.detail}</div>
                    <div className="text-[10px] text-zinc-500 font-mono mt-0.5 tabular-nums">{tx.time}</div>
                  </div>
                  <div className="font-bold text-emerald-400 font-mono tabular-nums flex-shrink-0">
                    +৳{tx.amount.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
