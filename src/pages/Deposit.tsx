import React, { useEffect, useMemo, useState } from 'react';
import { normalizePhone, useApp } from '../context/AppContext';
import {
  ArrowLeft,
  RefreshCw,
  ShieldCheck,
  Gift,
  Lock,
  AlertCircle,
  Check,
  Receipt,
  ExternalLink,
  Copy,
  Headphones,
  Clock
} from 'lucide-react';
import { BkashLogo, NagadLogo } from '../components/PaymentLogos';
import { getTranslation } from '../utils/i18n';
import { PaymentGatewaySlot } from '../types';

type GatewayCategory = 'ewallet' | 'usdt' | 'custom';
type EWalletMethod = 'bKash' | 'Nagad';

const USDT_USD_PRESETS = [2, 5, 10, 20, 50, 100, 200, 400];

export const Deposit: React.FC = () => {
  const {
    user,
    adminSettings,
    depositRequests,
    initiateChannelDeposit,
    verifyChannelDeposit,
    submitDepositRequest,
    claimDepositBonus,
    setActiveTab,
    goBack,
    setHistoryFilterTab,
    language,
    showToast
  } = useApp();

  const isDepositEnabled = adminSettings.depositEnabled !== false;
  const firstBonusAmt = Math.max(1, Number(adminSettings.firstDepositBonusAmount) || 50);
  const usdtRateBdt = Math.max(80, Number(adminSettings.usdtRateBdt) || 120);

  const [category, setCategory] = useState<GatewayCategory>('ewallet');
  const [selectedEWallet, setSelectedEWallet] = useState<EWalletMethod>('bKash');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const [amount, setAmount] = useState<number>(500);
  const [usdAmount, setUsdAmount] = useState<number>(10);

  // Manual channel proof fields
  const [senderNum, setSenderNum] = useState<string>('');
  const [trxId, setTrxId] = useState<string>('');
  const [copiedAcc, setCopiedAcc] = useState(false);

  // API checkout polling state
  const [isCreatingCheckout, setIsCreatingCheckout] = useState(false);
  const [activeCheckoutUrl, setActiveCheckoutUrl] = useState<string | null>(null);
  const [pollingOrderId, setPollingOrderId] = useState<string | null>(null);

  const allConfiguredGateways = useMemo<PaymentGatewaySlot[]>(
    () => (Array.isArray(adminSettings.paymentGateways) ? adminSettings.paymentGateways : []).filter((g) => g.active),
    [adminSettings.paymentGateways]
  );

  const customOtherGateways = useMemo(
    () => allConfiguredGateways.filter((g) => g.type === 'bank' || g.type === 'custom'),
    [allConfiguredGateways]
  );

  // Build active dynamic channels for the current tab (bKash / Nagad / USDT / Custom)
  const channels = useMemo<PaymentGatewaySlot[]>(() => {
    if (category === 'usdt') {
      const configuredUsdt = allConfiguredGateways.filter((g) => g.type === 'usdt');
      if (configuredUsdt.length > 0) return configuredUsdt;
      return [
        {
          id: 'usdt_default',
          name: 'Binance Pay (USDT)',
          type: 'usdt',
          accountNumber: String(adminSettings.binancePayId || adminSettings.usdtAddress || '').trim(),
          accountLabel: 'Binance Pay ID',
          minAmount: 2,
          maxAmount: 400,
          instructions: 'Pay exact USD via Binance Pay (+5% Instant Bonus)',
          active: true
        }
      ];
    }

    if (category === 'custom' && customOtherGateways.length > 0) {
      return customOtherGateways;
    }

    const targetType = selectedEWallet === 'Nagad' ? 'nagad' : 'bkash';
    const matched = allConfiguredGateways.filter((g) => g.type === targetType);
    if (matched.length > 0) return matched;

    return [
      {
        id: `${targetType}_default`,
        name: `${selectedEWallet} Fast Channel`,
        type: targetType,
        accountNumber: String(
          targetType === 'nagad' ? adminSettings.nagadNumber || '' : adminSettings.bkashNumber || ''
        ).trim(),
        accountLabel: `${selectedEWallet} Wallet`,
        minAmount: 200,
        maxAmount: 50000,
        instructions: `Send exact amount to the ${selectedEWallet} number and enter your TrxID`,
        active: true
      }
    ];
  }, [
    category,
    selectedEWallet,
    allConfiguredGateways,
    customOtherGateways,
    adminSettings.binancePayId,
    adminSettings.usdtAddress,
    adminSettings.nagadNumber,
    adminSettings.bkashNumber
  ]);

  const activeChannelObj = useMemo(
    () => channels.find((c) => c.id === selectedChannelId) || channels[0],
    [channels, selectedChannelId]
  );

  useEffect(() => {
    if (channels.length > 0 && !channels.some((c) => c.id === selectedChannelId)) {
      setSelectedChannelId(channels[0].id);
    }
  }, [channels, selectedChannelId]);

  useEffect(() => {
    if (!pollingOrderId) return;
    const dep = depositRequests.find(
      (d) => d.orderId === pollingOrderId || d.id === pollingOrderId
    );
    if (dep && (dep.status === 'approved' || dep.status === 'rejected')) {
      setPollingOrderId(null);
      return;
    }
    const timer = setInterval(() => {
      verifyChannelDeposit(pollingOrderId).catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [pollingOrderId, depositRequests, verifyChannelDeposit]);

  const isUsdt = category === 'usdt';
  const configuredBinancePayId = String(
    (isUsdt ? activeChannelObj?.accountNumber : '') ||
      adminSettings.binancePayId ||
      adminSettings.usdtAddress ||
      ''
  ).trim();

  const effectiveBdtBase = isUsdt ? +(usdAmount * usdtRateBdt).toFixed(2) : amount;
  const usdtAutoBonusBdt = isUsdt ? +(effectiveBdtBase * 0.05).toFixed(2) : 0;

  const presets = [200, 500, 1000, 2000, 3000, 5000, 10000, 20000, 50000];
  const minLimit = Math.max(isUsdt ? 2 : 100, Number(activeChannelObj?.minAmount) || (isUsdt ? 2 : 200));
  const maxLimit = Math.max(minLimit, Number(activeChannelObj?.maxAmount) || (isUsdt ? 400 : 50000));

  const selectedMethod: 'bKash' | 'Nagad' | 'USDT' = isUsdt
    ? 'USDT'
    : activeChannelObj?.type === 'nagad'
    ? 'Nagad'
    : activeChannelObj?.type === 'usdt'
    ? 'USDT'
    : selectedEWallet;

  const hasCompletedDeposit = useMemo(
    () =>
      (Number(user.totalDeposited) || 0) > 0 ||
      depositRequests.some((d) => d.userId === user.id && d.status === 'approved'),
    [user.totalDeposited, user.id, depositRequests]
  );

  const myRecentDeposits = useMemo(() => {
    if (!user.isLoggedIn || !user.id) return [];
    const normPhone = normalizePhone(user.phone || '');
    const seen = new Set<string>();
    const list = [];
    for (const d of depositRequests) {
      const ownsDeposit =
        d.userId === user.id ||
        (normPhone && d.senderNumber && normalizePhone(d.senderNumber) === normPhone) ||
        (normPhone && d.userPhone && normalizePhone(d.userPhone) === normPhone);
      if (!ownsDeposit) continue;
      const key = String(d.sessionId || d.orderId || d.trxId || d.id || '').trim();
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      list.push(d);
      if (list.length >= 6) break;
    }
    return list;
  }, [depositRequests, user.isLoggedIn, user.id, user.phone]);

  const activePendingGift = useMemo(() => {
    const code = String(user.pendingDepositBonusCode || '').trim().toUpperCase();
    if (!code) return null;
    const item = (adminSettings.activeGiftCodes || []).find(
      (c) => c.code.toUpperCase() === code && c.active !== false && c.rewardType === 'deposit_percent'
    );
    if (!item) return null;
    const pct = Number(item.depositBonusPercent || item.amount || 200);
    return {
      code: item.code,
      pct,
      reason: item.reason || item.note || `${pct}% Deposit Gift Bonus`,
      bonusAmt: +((effectiveBdtBase * pct) / 100).toFixed(2)
    };
  }, [user.pendingDepositBonusCode, adminSettings.activeGiftCodes, effectiveBdtBase]);

  const handleCategorySwitch = (nextCat: GatewayCategory) => {
    setCategory(nextCat);
    setActiveCheckoutUrl(null);
    setSenderNum('');
    setTrxId('');
    if (nextCat === 'usdt') {
      if (usdAmount < 2 || usdAmount * usdtRateBdt > 50000) setUsdAmount(10);
    } else if (amount < 200) {
      setAmount(500);
    }
  };

  const copyAccountText = async (txt: string, msg: string) => {
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {}
      document.body.removeChild(ta);
    }
    setCopiedAcc(true);
    showToast(msg);
    setTimeout(() => setCopiedAcc(false), 1800);
  };

  const goToCustomerCare = () => {
    setActiveTab('customer-service', '#/customer-service');
  };

  const hasExternalApi = Boolean(activeChannelObj?.apiUrl && activeChannelObj.apiUrl.trim());

  const handleProceedDeposit = async () => {
    if (!user.isLoggedIn) {
      setActiveTab('login', '#/login');
      return;
    }
    if (!isDepositEnabled) {
      showToast('SITE IS NOT COMING — Deposits are paused by Admin.');
      return;
    }

    // USDT: Route to dedicated checkout page /pay-usdt-{usd}$/uid-{uid}/binance/{binanceId}
    if (isUsdt) {
      if (!Number.isFinite(usdAmount) || usdAmount < minLimit || usdAmount > maxLimit) {
        showToast(`USDT amount must be between $${minLimit} and $${maxLimit}`);
        return;
      }
      if (!configuredBinancePayId) {
        showToast('Binance Pay ID not configured — contact Support');
        return;
      }
      const uidPart = encodeURIComponent(user.uid || user.id);
      const binancePart = encodeURIComponent(configuredBinancePayId);
      setActiveTab('usdt-checkout', `#/pay-usdt-${usdAmount}$/uid-${uidPart}/binance/${binancePart}`);
      return;
    }

    if (amount < minLimit || amount > maxLimit) {
      showToast(`Amount must be between ৳${minLimit.toLocaleString()} and ৳${maxLimit.toLocaleString()}`);
      return;
    }

    if (hasExternalApi) {
      if (isCreatingCheckout) return;
      setIsCreatingCheckout(true);
      setActiveCheckoutUrl(null);
      try {
        const res = await initiateChannelDeposit({
          gatewayId: activeChannelObj?.id,
          amount: effectiveBdtBase,
          method: selectedMethod,
          channel: activeChannelObj?.name || selectedMethod,
          senderNumber: user.phone || ''
        });
        if (res.success && res.autoCompleted) {
          showToast(res.message || `Deposit ৳${effectiveBdtBase} completed automatically!`);
        } else if (res.success && res.checkoutUrl) {
          setActiveCheckoutUrl(res.checkoutUrl);
          if (res.orderId) setPollingOrderId(res.orderId);
          showToast(`Opening ${activeChannelObj?.name || 'Payment'} checkout...`);
          setTimeout(() => {
            window.location.href = res.checkoutUrl!;
          }, 400);
        } else if (res.success) {
          if (res.orderId) setPollingOrderId(res.orderId);
          showToast(res.message || 'Deposit initiated! Verifying automatically...');
        } else {
          showToast(res.message || 'Unable to start channel checkout');
        }
      } finally {
        setIsCreatingCheckout(false);
      }
      return;
    }

    // Manual Channel submission (account number + TrxID)
    if (!senderNum.trim() || !trxId.trim()) {
      showToast('Please enter your Sender Number and Transaction ID (TrxID)');
      return;
    }

    const res = submitDepositRequest(
      effectiveBdtBase,
      selectedMethod,
      activeChannelObj?.name || selectedMethod,
      senderNum.trim(),
      trxId.trim().toUpperCase(),
      {
        gatewayId: activeChannelObj?.id,
        gatewayName: activeChannelObj?.name
      }
    );
    if (res.success) {
      setSenderNum('');
      setTrxId('');
    } else {
      showToast(res.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-24">
      <div className="bg-white/95 backdrop-blur-md px-4 py-3 border-b border-slate-200 flex items-center justify-between sticky top-0 z-30 shadow-2xs">
        <button
          type="button"
          onClick={() => goBack('wallet')}
          aria-label="Back"
          className="relative z-20 p-2 -ml-1.5 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 hover:text-cyan-700 active:scale-95 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>
        <h2 className="text-base font-extrabold text-slate-900">
          {getTranslation(language, 'deposit')}
        </h2>
        <button
          type="button"
          onClick={() => {
            setHistoryFilterTab('deposit');
            setActiveTab('transaction-history', '#/transaction-history');
          }}
          className="text-xs font-bold text-cyan-700 hover:underline whitespace-nowrap"
        >
          {getTranslation(language, 'myDepositHistory')}
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Balance Card */}
        <div className="bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] rounded-3xl p-5 text-white shadow-md relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-cyan-100 font-semibold mb-1">
            <span>{getTranslation(language, 'totalBalance')}</span>
            <button
              type="button"
              onClick={() => showToast('Balance synced')}
              className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 active:rotate-180 transition-transform"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="text-3xl font-black tracking-tight tabular-nums">
            ৳{user.balance.toFixed(2)}
          </div>
          {(user.lockedBalance || 0) > 0 && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-black tabular-nums">
              <Lock className="w-2.5 h-2.5" />
              <span>
                Playable: ৳{Math.max(0, user.balance - (user.lockedBalance || 0)).toFixed(2)} • Hold: ৳
                {(user.lockedBalance || 0).toFixed(2)}
              </span>
            </div>
          )}
          <div className="text-[11px] text-cyan-100 mt-2 flex items-center justify-between gap-2 font-medium">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>24/7 Verified Deshi Win Gateway</span>
            </span>
            <button
              type="button"
              onClick={goToCustomerCare}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold"
            >
              <Headphones className="w-3 h-3" />
              <span>{getTranslation(language, 'supportCare')}</span>
            </button>
          </div>
        </div>

        {/* Admin Deposit Off Notice */}
        {!isDepositEnabled && (
          <div className="bg-gradient-to-br from-rose-700 via-rose-600 to-red-600 rounded-3xl p-5 text-white shadow-md border border-rose-300/60 text-center space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[10px] font-black uppercase tracking-widest">
              <AlertCircle className="w-3.5 h-3.5 text-rose-100" />
              <span>Gateway Paused</span>
            </div>
            <h3 className="text-2xl font-black tracking-wide uppercase">
              SITE IS NOT COMING
            </h3>
            <p className="text-xs text-rose-50 font-medium leading-relaxed max-w-sm mx-auto">
              NOW NOT AVAILABLE — Deposit service is temporarily paused by the administrator. Please try again shortly or contact Customer Care.
            </p>
            <button
              type="button"
              onClick={goToCustomerCare}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-rose-700 text-xs font-black shadow-xs hover:bg-rose-50"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Contact Care</span>
            </button>
          </div>
        )}

        {/* Active Deposit Gift Bonus Notice */}
        {activePendingGift && (
          <div className="bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] rounded-3xl p-4 text-white shadow-md border border-cyan-300/50 space-y-1">
            <div className="flex items-center justify-between text-xs font-black">
              <span className="flex items-center gap-1.5 text-cyan-200">
                <Gift className="w-4 h-4" />
                <span>GIFT BONUS ARMED ({activePendingGift.code})</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white text-[#0B2235] text-[10px] font-black">
                +{activePendingGift.pct}%
              </span>
            </div>
            <p className="text-[11px] text-cyan-100 font-semibold">
              Reason: {activePendingGift.reason}
            </p>
            <p className="text-[11px] text-white/95">
              Depositing ৳{effectiveBdtBase.toLocaleString()} unlocks{' '}
              <strong className="text-cyan-200">+৳{activePendingGift.bonusAmt.toLocaleString()}</strong> extra gift bonus automatically upon approval!
            </p>
          </div>
        )}

        {/* One-Time Deposit Bonus Card */}
        {!user.hasClaimedDepositBonus && (
          <div
            className={`rounded-3xl p-4 shadow-xs flex items-center justify-between border ${
              hasCompletedDeposit
                ? 'bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white border-transparent'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            <div>
              <div
                className={`flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider ${
                  hasCompletedDeposit ? 'text-cyan-100' : 'text-cyan-700'
                }`}
              >
                <Gift className="w-3.5 h-3.5" />
                <span>{getTranslation(language, 'depositBonusCenter')}</span>
              </div>
              <div className={`font-extrabold text-sm mt-0.5 ${hasCompletedDeposit ? 'text-white' : 'text-slate-900'}`}>
                {hasCompletedDeposit
                  ? `${getTranslation(language, 'claimDepositBonus')} (৳${firstBonusAmt})`
                  : `${getTranslation(language, 'unlockDepositBonus')} (৳${firstBonusAmt})`}
              </div>
              <div className={`text-[10px] ${hasCompletedDeposit ? 'text-cyan-50' : 'text-slate-500'}`}>
                {hasCompletedDeposit
                  ? `${getTranslation(language, 'claim')} ৳${firstBonusAmt}`
                  : getTranslation(language, 'unlockDepositBonus')}
              </div>
            </div>
            {hasCompletedDeposit ? (
              <button
                type="button"
                onClick={() => claimDepositBonus()}
                className="px-4 py-2 rounded-full bg-white text-slate-900 font-black text-xs shadow-sm active:scale-95 transition-all hover:bg-cyan-50 flex-shrink-0"
              >
                {getTranslation(language, 'claim')} ৳{firstBonusAmt}
              </button>
            ) : (
              <div className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-500 font-bold text-[11px] flex items-center gap-1 flex-shrink-0">
                <Lock className="w-3 h-3" />
                <span>{getTranslation(language, 'locked')}</span>
              </div>
            )}
          </div>
        )}

        {/* Unified Payment Method Cards: bKash, Nagad & USDT (+5% Bonus) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              {getTranslation(language, 'rechargeMethod')}
            </span>
            {customOtherGateways.length > 0 && (
              <button
                type="button"
                onClick={() => handleCategorySwitch(category === 'custom' ? 'ewallet' : 'custom')}
                className={`px-2.5 py-1 rounded-full text-[10px] font-black border transition-all ${
                  category === 'custom'
                    ? 'bg-cyan-600 text-white border-cyan-600'
                    : 'bg-white text-cyan-700 border-cyan-200 hover:bg-cyan-50'
                }`}
              >
                {category === 'custom' ? 'Back to bKash / Nagad / USDT' : `More Channels (${customOtherGateways.length})`}
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => {
                handleCategorySwitch('ewallet');
                setSelectedEWallet('bKash');
              }}
              className={`relative p-2.5 rounded-2xl flex flex-col items-center justify-between gap-1.5 border-2 transition-all active:scale-95 min-h-[88px] ${
                category === 'ewallet' && selectedEWallet === 'bKash'
                  ? 'bg-cyan-50/90 border-cyan-500 shadow-sm ring-2 ring-cyan-500/20'
                  : 'bg-white border-slate-200 hover:border-cyan-400/50'
              }`}
            >
              <div className="h-10 flex items-center justify-center">
                <BkashLogo size="md" showText={true} />
              </div>
              <span className="text-[11px] font-black text-slate-800">bKash</span>
              {category === 'ewallet' && selectedEWallet === 'bKash' && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-cyan-600 text-white flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                handleCategorySwitch('ewallet');
                setSelectedEWallet('Nagad');
              }}
              className={`relative p-2.5 rounded-2xl flex flex-col items-center justify-between gap-1.5 border-2 transition-all active:scale-95 min-h-[88px] ${
                category === 'ewallet' && selectedEWallet === 'Nagad'
                  ? 'bg-cyan-50/90 border-cyan-500 shadow-sm ring-2 ring-cyan-500/20'
                  : 'bg-white border-slate-200 hover:border-cyan-400/50'
              }`}
            >
              <div className="h-10 flex items-center justify-center">
                <NagadLogo size="md" showText={true} />
              </div>
              <span className="text-[11px] font-black text-slate-800">Nagad</span>
              {category === 'ewallet' && selectedEWallet === 'Nagad' && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-cyan-600 text-white flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleCategorySwitch('usdt')}
              className={`relative p-2 rounded-2xl flex flex-col items-center justify-between gap-1 border-2 transition-all active:scale-95 min-h-[88px] ${
                category === 'usdt'
                  ? 'bg-emerald-50/90 border-emerald-500 shadow-sm ring-2 ring-emerald-500/20'
                  : 'bg-white border-slate-200 hover:border-emerald-400/60'
              }`}
            >
              <span className="absolute -top-2 right-1.5 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black shadow-xs">
                +5% BONUS
              </span>
              <img
                src="/assets/aistudio/image_fb99f6c5.png"
                alt="USDT +5% Bonus"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-xl object-cover"
              />
              <span className="text-[11px] font-black text-slate-900">USDT</span>
            </button>
          </div>
        </div>

        {/* USDT Info Card */}
        {isUsdt && (
          <div className="p-4 rounded-2xl bg-white border border-emerald-300 space-y-2.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/assets/aistudio/image_fb99f6c5.png"
                  alt="USDT +5% Bonus"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-cover border border-emerald-200 flex-shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-slate-900 truncate">
                    {activeChannelObj?.name || 'Binance Pay (USDT)'}
                  </div>
                  <div className="text-[10px] font-bold text-emerald-700">
                    $1 = ৳{usdtRateBdt} • +5% Instant Auto Bonus
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black whitespace-nowrap">
                +5% BONUS
              </span>
            </div>
            {!configuredBinancePayId && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                Binance Pay ID not configured — please contact Support
              </div>
            )}
          </div>
        )}

        {/* SELECT CHANNEL (Dynamic Names from Admin Panel) */}
        <div className="bg-white rounded-3xl p-4 shadow-2xs border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              {getTranslation(language, 'selectChannel')}
            </span>
            <span className="text-[10px] font-bold text-cyan-700 truncate max-w-[60%]">
              {activeChannelObj?.name || selectedMethod}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {channels.map((ch) => {
              const isSelected = activeChannelObj?.id === ch.id;
              const unitPrefix = isUsdt ? '$' : '৳';
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setSelectedChannelId(ch.id);
                    setActiveCheckoutUrl(null);
                  }}
                  className={`p-3 rounded-2xl border text-left transition-all active:scale-95 ${
                    isSelected
                      ? 'bg-cyan-50/70 border-cyan-500 ring-1 ring-cyan-500/30 shadow-2xs'
                      : 'bg-slate-50 border-slate-200 hover:border-cyan-400/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`text-xs font-extrabold truncate ${isSelected ? 'text-cyan-800' : 'text-slate-800'}`}>
                        {ch.name}
                      </span>
                      {ch.apiUrl && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-black uppercase">
                          Auto
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-black text-slate-700 tabular-nums">
                      {unitPrefix}{(ch.minAmount || (isUsdt ? 2 : 200)).toLocaleString()} - {unitPrefix}
                      {(ch.maxAmount || (isUsdt ? 400 : 50000)).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 truncate mt-0.5">
                    {ch.instructions || ch.accountLabel || `${ch.type.toUpperCase()} Channel`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Manual Transfer Account Box + Proof Inputs when selected non-USDT channel has no external API */}
        {!isUsdt && !hasExternalApi && activeChannelObj && (
          <div className="bg-white rounded-3xl p-4 shadow-2xs border border-cyan-200 space-y-3">
            {activeChannelObj.accountNumber ? (
              <div className="p-3 rounded-2xl bg-cyan-50/70 border border-cyan-200 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-cyan-700 uppercase">
                    {activeChannelObj.name} ({activeChannelObj.accountLabel || activeChannelObj.type})
                  </div>
                  <div className="font-mono font-black text-sm text-slate-900 truncate">
                    {activeChannelObj.accountNumber}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyAccountText(activeChannelObj.accountNumber, 'Channel number copied!')}
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white text-[11px] font-black flex items-center gap-1 flex-shrink-0"
                >
                  {copiedAcc ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedAcc ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
                No receiver account number configured for this channel yet. Ask Support or Admin to configure it.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={senderNum}
                onChange={(e) => setSenderNum(e.target.value)}
                placeholder="Your Sender Number"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
              <input
                type="text"
                value={trxId}
                onChange={(e) => setTrxId(e.target.value)}
                placeholder="Transaction ID (TrxID)"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-mono font-bold uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
          </div>
        )}

        {/* DEPOSIT AMOUNT */}
        <div className="bg-white rounded-3xl p-4 shadow-2xs border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700">
              {isUsdt ? 'Select Amount ($ USDT)' : getTranslation(language, 'depositAmount')}
            </span>
            <span className="text-[11px] font-extrabold text-cyan-700 tabular-nums">
              {isUsdt
                ? `$${minLimit} - $${maxLimit} USDT`
                : `৳${minLimit.toLocaleString()} - ৳${maxLimit.toLocaleString()}`}
            </span>
          </div>

          {isUsdt ? (
            <>
              <div className="grid grid-cols-4 gap-2">
                {USDT_USD_PRESETS.map((usd) => (
                  <button
                    key={usd}
                    type="button"
                    onClick={() => setUsdAmount(usd)}
                    className={`py-2 min-h-[40px] rounded-xl font-extrabold text-xs border transition-all active:scale-95 tabular-nums ${
                      usdAmount === usd
                        ? 'bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] border-transparent text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-cyan-400'
                    }`}
                  >
                    ${usd.toLocaleString()}
                  </button>
                ))}
              </div>

              <div className="relative pt-1">
                <span className="absolute inset-y-0 left-3.5 top-1 flex items-center text-cyan-700 font-black text-base">
                  $
                </span>
                <input
                  type="number"
                  min={minLimit}
                  max={maxLimit}
                  step="any"
                  value={usdAmount || ''}
                  onChange={(e) => setUsdAmount(Number(e.target.value) || 0)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-9 pr-16 py-3 text-sm font-black text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  placeholder="Enter USDT amount"
                />
                <span className="absolute inset-y-0 right-3.5 top-1 flex items-center text-[11px] font-black text-slate-500">
                  USDT
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {presets.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAmount(p)}
                    className={`py-2.5 min-h-[44px] rounded-xl font-extrabold text-xs border transition-all active:scale-95 tabular-nums ${
                      amount === p
                        ? 'bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] border-transparent text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-cyan-400'
                    }`}
                  >
                    ৳{p.toLocaleString()}
                  </button>
                ))}
              </div>

              <div className="relative pt-1">
                <span className="absolute inset-y-0 left-3.5 top-1 flex items-center text-cyan-700 font-black text-base">
                  ৳
                </span>
                <input
                  type="number"
                  min={minLimit}
                  max={maxLimit}
                  value={amount || ''}
                  onChange={(e) => setAmount(Number(e.target.value) || 0)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-9 pr-4 py-3 text-sm font-black text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  placeholder={`Min ৳${minLimit}`}
                />
              </div>
            </>
          )}

          {/* Breakdown Box */}
          <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-1.5 text-[11px]">
            {isUsdt && (
              <div className="flex justify-between text-slate-600 font-bold">
                <span>Exchange Conversion ($1 = ৳{usdtRateBdt})</span>
                <span className="tabular-nums text-slate-900">
                  ${usdAmount} = ৳{effectiveBdtBase.toLocaleString()}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-500 font-semibold">
              <span>Selected Channel</span>
              <span className="text-slate-800 font-bold">{activeChannelObj?.name || selectedMethod}</span>
            </div>
            <div className="flex justify-between text-slate-500 font-semibold">
              <span>Turnover Requirement (1x)</span>
              <span className="text-slate-800 font-bold tabular-nums">
                ৳{effectiveBdtBase.toLocaleString()}
              </span>
            </div>
            {isUsdt && (
              <div className="flex justify-between text-emerald-700 font-black">
                <span>USDT Auto Bonus (+5%)</span>
                <span className="tabular-nums">+৳{usdtAutoBonusBdt.toFixed(2)}</span>
              </div>
            )}
            {activePendingGift && (
              <div className="flex justify-between text-emerald-700 font-extrabold">
                <span>Gift Code ({activePendingGift.code} · +{activePendingGift.pct}%)</span>
                <span className="tabular-nums">+৳{activePendingGift.bonusAmt.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-900 font-black pt-1 border-t border-slate-200">
              <span>Total Deposit Credit</span>
              <span className="text-cyan-700 tabular-nums">
                ৳{(effectiveBdtBase + usdtAutoBonusBdt + (activePendingGift?.bonusAmt || 0)).toFixed(2)}
              </span>
            </div>
          </div>

          {isDepositEnabled ? (
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleProceedDeposit}
                disabled={isCreatingCheckout || (isUsdt && !configuredBinancePayId)}
                className="w-full py-3.5 min-h-[48px] rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-sm shadow-md active:scale-98 transition-all hover:brightness-105 disabled:opacity-60 uppercase tracking-wider"
              >
                {isCreatingCheckout
                  ? 'Connecting Channel...'
                  : isUsdt
                  ? `PAY ${usdAmount}$`
                  : hasExternalApi
                  ? `PAY ৳${amount.toLocaleString()}`
                  : `SUBMIT ৳${amount.toLocaleString()} (${activeChannelObj?.name || selectedMethod})`}
              </button>

              {activeCheckoutUrl && (
                <a
                  href={activeCheckoutUrl}
                  target="_top"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold text-xs flex items-center justify-center gap-2 hover:bg-emerald-100 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Continue to {activeChannelObj?.name || 'Payment'} Checkout →</span>
                </a>
              )}

              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                <span className="flex items-center gap-1.5 font-medium">
                  <Clock className="w-3.5 h-3.5 text-cyan-700 flex-shrink-0" />
                  <span>Need help with deposit?</span>
                </span>
                <button
                  type="button"
                  onClick={goToCustomerCare}
                  className="font-black text-cyan-700 hover:underline whitespace-nowrap"
                >
                  Customer Care →
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled
              className="w-full py-3.5 rounded-full bg-slate-200 text-slate-500 font-black text-sm shadow-xs cursor-not-allowed uppercase tracking-wider"
            >
              NOW NOT AVAILABLE
            </button>
          )}
        </div>

        {/* Recent Deposit Status Tracker */}
        {myRecentDeposits.length > 0 && (
          <div className="bg-white rounded-3xl p-4 shadow-2xs border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-cyan-700" />
                <span>Recent Deposit Orders</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setHistoryFilterTab('deposit');
                  setActiveTab('transaction-history', '#/transaction-history');
                }}
                className="text-[11px] font-bold text-cyan-700 hover:underline"
              >
                View All
              </button>
            </div>
            <div className="space-y-2">
              {myRecentDeposits.map((dep) => (
                <div
                  key={dep.id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-slate-900 truncate tabular-nums">
                        {dep.method}
                        {dep.channel ? ` (${dep.channel})` : ''} •{' '}
                        {dep.usdAmount ? `$${dep.usdAmount} / ৳${dep.amount.toFixed(2)}` : `৳${dep.amount.toFixed(2)}`}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 truncate">
                        Order: {dep.orderId || dep.trxId} • {dep.time}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase flex-shrink-0 ${
                        dep.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-700'
                          : dep.status === 'processing'
                          ? 'bg-sky-100 text-sky-700'
                          : dep.status === 'rejected'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {dep.status === 'approved'
                        ? 'Completed'
                        : dep.status === 'processing'
                        ? 'Processing'
                        : dep.status === 'rejected'
                        ? 'Rejected'
                        : 'Pending'}
                    </span>
                  </div>
                  {dep.status === 'rejected' && (dep.rejectionReason || dep.adminNote) && (
                    <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700">
                      Reason: {dep.rejectionReason || dep.adminNote}
                    </div>
                  )}
                  {(dep.status === 'pending' || dep.status === 'processing') && dep.checkoutUrl && (
                    <a
                      href={dep.checkoutUrl}
                      className="block w-full py-2 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white text-center font-black text-[11px] uppercase tracking-wider shadow-2xs"
                    >
                      Complete Payment →
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
