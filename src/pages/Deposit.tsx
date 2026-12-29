import React, { useEffect, useMemo, useState } from 'react';
import { normalizePhone, useApp } from '../context/AppContext';
import {
  ArrowLeft,
  RefreshCw,
  ShieldCheck,
  Gift,
  AlertCircle,
  Check,
  Receipt,
  ExternalLink,
  Headphones,
  Clock,
  ThumbsUp,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  X
} from 'lucide-react';
import { BkashLogo, NagadLogo } from '../components/PaymentLogos';
import { getTranslation } from '../utils/i18n';
import { PaymentGatewaySlot } from '../types';
import {
  BDT_DEPOSIT_PRESETS,
  getDepositBonusForBdt,
  getDepositBonusTurnover
} from '../utils/depositBonus';
import { apiUrl } from '../utils/phoneAndApi';
import { saveDepositToFirebase } from '../lib/firebase';

type GatewayCategory = 'ewallet' | 'usdt' | 'custom';
type EWalletMethod = 'bKash' | 'Nagad';

const USDT_USD_PRESETS = [2, 10, 50, 100, 500, 1000, 10000, 100000];

export const Deposit: React.FC = () => {
  const {
    user,
    adminSettings,
    depositRequests,
    initiateChannelDeposit,
    verifyChannelDeposit,
    setActiveTab,
    goBack,
    setHistoryFilterTab,
    language,
    showToast,
    syncServerDataNow
  } = useApp();

  const isDepositEnabled = adminSettings.depositEnabled !== false;
  const usdtRateBdt = Math.max(80, Number(adminSettings.usdtRateBdt) || 120);

  const [category, setCategory] = useState<GatewayCategory>('ewallet');
  const [selectedEWallet, setSelectedEWallet] = useState<EWalletMethod>('Nagad');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const [amount, setAmount] = useState<number>(100);
  const [usdAmount, setUsdAmount] = useState<number>(10);

  // API checkout polling state
  const [isCreatingCheckout, setIsCreatingCheckout] = useState(false);
  const [activeCheckoutUrl, setActiveCheckoutUrl] = useState<string | null>(null);
  const [pollingOrderId, setPollingOrderId] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [isRefreshingBal, setIsRefreshingBal] = useState(false);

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
          maxAmount: 100000,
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
          targetType === 'nagad'
            ? adminSettings.nagadNumber || '01874467510'
            : adminSettings.bkashNumber || '01874467510'
        ).trim(),
        accountLabel: `${selectedEWallet} Wallet`,
        minAmount: 100,
        maxAmount: 50000,
        instructions: `Fast ${selectedEWallet} checkout channel — instant auto-credit upon completion`,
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
  const autoBonusBdt = getDepositBonusForBdt(effectiveBdtBase);
  const autoBonusTurnoverBdt = getDepositBonusTurnover(autoBonusBdt);

  const minLimit = Math.max(isUsdt ? 2 : 100, Number(activeChannelObj?.minAmount) || (isUsdt ? 2 : 100));
  const maxLimit = Math.max(minLimit, Number(activeChannelObj?.maxAmount) || (isUsdt ? 100000 : 50000));

  const selectedMethod: 'bKash' | 'Nagad' | 'USDT' = isUsdt
    ? 'USDT'
    : activeChannelObj?.type === 'nagad'
    ? 'Nagad'
    : activeChannelObj?.type === 'usdt'
    ? 'USDT'
    : selectedEWallet;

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
    if (nextCat === 'usdt') {
      if (usdAmount < 2 || usdAmount > 100000) setUsdAmount(10);
    } else if (amount < 100) {
      setAmount(100);
    }
  };

  const goToCustomerCare = () => {
    setActiveTab('customer-service', '#/customer-service');
  };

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

    // Nagad & bKash Send Money Unique-Link Checkout (unless Admin configured an external API channel URL)
    const hasExternalApiUrl = Boolean(activeChannelObj?.apiUrl && String(activeChannelObj.apiUrl).trim());
    if (!hasExternalApiUrl && (selectedMethod === 'Nagad' || selectedMethod === 'bKash')) {
      if (isCreatingCheckout) return;
      setIsCreatingCheckout(true);
      setActiveCheckoutUrl(null);
      const createFirestoreFallbackOrder = async () => {
        const nowMs = Date.now();
        const dateStamp = new Date(nowMs).toISOString().slice(2, 10).replace(/-/g, '');
        const randBytes = new Uint8Array(4);
        crypto.getRandomValues(randBytes);
        const suffix = Array.from(randBytes)
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase();
        const orderId = `DW${dateStamp}${suffix}`;
        const payNumber = String(
          activeChannelObj?.accountNumber ||
            (selectedMethod === 'Nagad' ? adminSettings.nagadNumber : adminSettings.bkashNumber) ||
            '01874467510'
        ).trim();
        const bonusAmt = getDepositBonusForBdt(effectiveBdtBase);
        const bonusTurn = getDepositBonusTurnover(bonusAmt);
        const fallbackDep: any = {
          id: orderId,
          orderId,
          sessionId: orderId,
          ...(activeChannelObj?.id ? { gatewayId: activeChannelObj.id } : {}),
          userId: user.id || 'guest',
          userPhone: user.phone || user.uid || 'Wallet',
          method: selectedMethod,
          channel: activeChannelObj?.name || `${selectedMethod} Send Money`,
          amount: +Number(effectiveBdtBase).toFixed(2),
          bonusAmount: bonusAmt,
          bonusTurnover: bonusTurn,
          payNumber,
          senderNumber: user.phone || user.uid || 'Wallet',
          trxId: '',
          trxSubmitted: false,
          status: 'pending' as const,
          checkoutUrl: `#/pay/${orderId}`,
          expiresAtMs: nowMs + 10 * 60 * 1000,
          ...(user.isDemo ? { isDemo: true } : {}),
          createdAtMs: nowMs,
          time: new Date(nowMs).toISOString().replace('T', ' ').slice(0, 19)
        };
        await saveDepositToFirebase(fallbackDep);
        setActiveTab('pay-checkout', `#/pay/${encodeURIComponent(orderId)}`);
      };
      try {
        const res = await fetch(apiUrl('/api/pay-session/create'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: effectiveBdtBase,
            method: selectedMethod,
            gatewayId: activeChannelObj?.id,
            channel: activeChannelObj?.name || `${selectedMethod} Send Money`,
            userId: user.id,
            uid: user.uid,
            userPhone: user.phone || user.uid || 'Wallet'
          })
        });
        const ct = res.headers.get('content-type') || '';
        const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
        if (res.ok && data?.success && data?.orderId) {
          const uniqueHash = `#/pay/${encodeURIComponent(String(data.orderId))}`;
          setActiveTab('pay-checkout', uniqueHash);
          return;
        }
        // Surface explicit policy/validation rejections (400/403) verbatim
        if ((res.status === 400 || res.status === 403) && data?.message) {
          showToast(data.message);
          return;
        }
        // Endpoint missing/stale/restarting (404/5xx/HTML): create unique order via Firestore directly
        await createFirestoreFallbackOrder();
        return;
      } catch {
        try {
          await createFirestoreFallbackOrder();
          return;
        } catch {
          showToast('Unable to create payment link. Please try again.');
          return;
        }
      } finally {
        setIsCreatingCheckout(false);
      }
    }

    if (isCreatingCheckout) return;
    setIsCreatingCheckout(true);
    setActiveCheckoutUrl(null);
    try {
      const res = await initiateChannelDeposit({
        gatewayId: activeChannelObj?.id,
        amount: effectiveBdtBase,
        method: selectedMethod,
        channel: activeChannelObj?.name || selectedMethod,
        senderNumber: user.phone || user.uid || 'Wallet'
      });
      if (res.success && res.autoCompleted) {
        // Balance updates live in card without blocking toast
      } else if (res.success && res.checkoutUrl) {
        setActiveCheckoutUrl(res.checkoutUrl);
        if (res.orderId) setPollingOrderId(res.orderId);
        setTimeout(() => {
          window.location.href = res.checkoutUrl!;
        }, 350);
      } else if (res.success) {
        if (res.orderId) setPollingOrderId(res.orderId);
      } else {
        showToast(res.message || 'Unable to start channel checkout');
      }
    } finally {
      setIsCreatingCheckout(false);
    }
  };

  return (
    <div className="min-h-screen dw-ambient-canvas text-white pb-24">
      {/* Sticky Header (Pic 1) */}
      <div className="bg-[#120D10]/95 backdrop-blur-md border-b border-white/[0.06] px-3 py-2.5 flex items-center justify-between sticky top-0 z-30">
        <button
          type="button"
          onClick={() => goBack('wallet')}
          aria-label="Back"
          className="relative z-20 p-2 -ml-1 min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-zinc-100 hover:bg-white/[0.08] active:scale-95 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>
        <h2 className="text-[17px] font-bold font-display text-white tracking-tight">
          {getTranslation(language, 'deposit')}
        </h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={goToCustomerCare}
            aria-label="Customer Service"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#F87171] hover:bg-white/[0.08] active:scale-95 transition-all"
          >
            <Headphones className="w-5 h-5 stroke-[2]" />
          </button>
          <button
            type="button"
            onClick={() => {
              setHistoryFilterTab('deposit');
              setActiveTab('transaction-history', '#/transaction-history');
            }}
            aria-label="Deposit History"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#F87171] hover:bg-white/[0.08] active:scale-95 transition-all"
          >
            <Receipt className="w-5 h-5 stroke-[2]" />
          </button>
        </div>
      </div>

      <div className="px-4 pt-3.5 space-y-4">
        {/* Dual Balance Cards (Pic 1) */}
        <div className="grid grid-cols-2 gap-3">
          {/* Cash Balance */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#23191D] to-[#151114] border border-white/[0.1] px-3.5 py-3.5 min-h-[92px] flex flex-col justify-between shadow-[0_10px_28px_-14px_rgba(0,0,0,0.85)]">
            <svg
              aria-hidden="true"
              viewBox="0 0 80 72"
              className="pointer-events-none absolute -left-0.5 bottom-0 w-[68px] h-[60px]"
              fill="none"
            >
              <defs>
                <linearGradient id="depCashWalletWm" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.12)" />
                </linearGradient>
              </defs>
              {/* Two angled folded bills peeking above the wallet */}
              <path d="M16 25 32 10a5 5 0 0 1 6.8 0.3L43 14.5 28 25H16z" fill="url(#depCashWalletWm)" />
              <path d="M31 25l14-10.5a4.5 4.5 0 0 1 6.2 1L56.5 25H31z" fill="url(#depCashWalletWm)" />
              {/* Wallet body with cutout clasp slot */}
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M11 28h46a8 8 0 0 1 8 8v7.5H50.5a10.5 10.5 0 0 0 0 21H65V65a8 8 0 0 1-8 8H11a8 8 0 0 1-8-8V36a8 8 0 0 1 8-8z"
                fill="url(#depCashWalletWm)"
              />
              {/* Rounded pill clasp with hollow ring dot */}
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M50.5 46.5H67a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4H50.5a7.5 7.5 0 0 1 0-15zm4.5 7.5a3 3 0 1 0 6 0 3 3 0 0 0-6 0z"
                fill="url(#depCashWalletWm)"
              />
            </svg>
            <div className="relative z-10 flex items-center justify-center gap-1.5 text-[14px] font-bold text-white">
              <span className="truncate">Cash Balance</span>
              <button
                type="button"
                onClick={() => {
                  setIsRefreshingBal(true);
                  Promise.resolve(syncServerDataNow?.()).finally(() => {
                    window.setTimeout(() => setIsRefreshingBal(false), 600);
                  });
                }}
                aria-label="Refresh balance"
                className="p-0.5 text-zinc-200 hover:text-white active:scale-90 transition-transform flex-shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshingBal ? 'animate-spin text-[#FACC15]' : ''}`} />
              </button>
            </div>
            <div className="relative z-10 text-center text-[23px] font-extrabold font-display text-[#EAB308] tracking-tight tabular-nums leading-none mt-2">
              ৳{user.balance.toLocaleString('en-US', { maximumFractionDigits: 2 })}
            </div>
          </div>

          {/* Withdrawable */}
          <button
            type="button"
            onClick={() => setActiveTab('withdraw', '#/withdraw')}
            className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#23191D] to-[#151114] border border-white/[0.1] px-3.5 py-3.5 min-h-[92px] flex flex-col justify-between text-center active:scale-[0.98] transition-transform shadow-[0_10px_28px_-14px_rgba(0,0,0,0.85)]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 80 76"
              className="pointer-events-none absolute -left-0.5 bottom-0 w-[68px] h-[64px]"
              fill="none"
            >
              <defs>
                <linearGradient id="depWdWalletWm" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.30)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.12)" />
                </linearGradient>
              </defs>
              {/* Wallet body with cutout for curved arrow + clasp slot */}
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M11 31h46a7.5 7.5 0 0 1 7.5 7.5V46H50.5a10.5 10.5 0 0 0 0 21h14v0.5a7.5 7.5 0 0 1-7.5 7.5H11a7.5 7.5 0 0 1-7.5-7.5v-29A7.5 7.5 0 0 1 11 31z"
                fill="url(#depWdWalletWm)"
              />
              {/* Dark cutout border around arrow & filled curved upward-right arrow */}
              <path
                d="M27.5 48c-.5-11 4.5-21 15-26l-5.5-5.5H61l-7.5 19-4.5-5.5c-8.5 3.5-15.5 10-21.5 18z"
                fill="url(#depWdWalletWm)"
                stroke="#1B1316"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              {/* Rounded pill clasp with hollow ring dot */}
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M50.5 49H67a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4H50.5a7.5 7.5 0 0 1 0-15zm4.5 7.5a3 3 0 1 0 6 0 3 3 0 0 0-6 0z"
                fill="url(#depWdWalletWm)"
              />
            </svg>
            <ChevronRight className="w-4 h-4 text-zinc-200 absolute right-2.5 top-1/2 -translate-y-1/2" />
            <div className="relative z-10 text-[14px] font-bold text-white">
              Withdrawable
            </div>
            <div className="relative z-10 text-[23px] font-extrabold font-display text-[#EAB308] tracking-tight tabular-nums leading-none mt-2">
              ৳{Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)).toLocaleString('en-US', { maximumFractionDigits: 2 })}
            </div>
          </button>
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#161013] border border-white/[0.1] text-rose-300 text-xs font-black shadow-xs hover:bg-red-500/18"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Contact Care</span>
            </button>
          </div>
        )}

        {/* Active Deposit Gift Bonus Notice */}
        {activePendingGift && (
          <div className="dw-glass-accent rounded-2xl p-4 text-white space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-[#FCA5A5]">
                <Gift className="w-4 h-4 text-[#E5C88B]" />
                <span>GIFT BONUS ARMED ({activePendingGift.code})</span>
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-[#161013] border border-[#E5C88B]/30 dw-champagne-text text-[10.5px] font-bold">
                +{activePendingGift.pct}%
              </span>
            </div>
            <p className="text-[11px] text-zinc-300 font-medium">
              Reason: {activePendingGift.reason}
            </p>
            <p className="text-[11px] text-zinc-200">
              Depositing ৳{effectiveBdtBase.toLocaleString()} unlocks{' '}
              <strong className="dw-champagne-text">+৳{activePendingGift.bonusAmt.toLocaleString()}</strong> extra gift bonus automatically upon approval!
            </p>
          </div>
        )}

        {/* Deposit Amount Input & 4x2 Preset Grid (Pic 1) */}
        <div className="space-y-3">
          <div className="text-[14px] font-bold text-white tabular-nums px-0.5">
            Deposit amount:{' '}
            <span className="font-semibold text-zinc-100">
              Min: {isUsdt ? `$${minLimit.toLocaleString()}` : `৳${minLimit.toLocaleString()}`}{' '}
              Max: {isUsdt ? `$${maxLimit.toLocaleString()}` : `৳${maxLimit.toLocaleString()}`}
            </span>
          </div>

          {/* Primary Amount Input with Clear X Button */}
          <div className="relative flex items-center rounded-xl bg-[#161215] border border-white/[0.16] focus-within:border-[#EF4444]/80 px-3.5 h-[50px] transition-colors">
            <span className="text-[17px] font-bold text-white pr-3 mr-3 border-r border-white/[0.2] select-none leading-none">
              {isUsdt ? '$' : '৳'}
            </span>
            {isUsdt ? (
              <input
                type="number"
                min={minLimit}
                max={maxLimit}
                step="any"
                value={usdAmount || ''}
                onChange={(e) => setUsdAmount(Number(e.target.value) || 0)}
                className="flex-1 bg-transparent text-[16px] font-bold text-[#EAB308] placeholder-zinc-500 tabular-nums focus:outline-none min-w-0"
                placeholder="Enter USDT amount"
              />
            ) : (
              <input
                type="number"
                min={minLimit}
                max={maxLimit}
                value={amount || ''}
                onChange={(e) => setAmount(Number(e.target.value) || 0)}
                className="flex-1 bg-transparent text-[16px] font-bold text-[#EAB308] placeholder-zinc-500 tabular-nums focus:outline-none min-w-0"
                placeholder={`Min ৳${minLimit}`}
              />
            )}
            <button
              type="button"
              onClick={() => (isUsdt ? setUsdAmount(0) : setAmount(0))}
              aria-label="Clear amount"
              className="w-6 h-6 rounded-full border border-white/30 text-zinc-300 hover:text-white hover:border-white/60 flex items-center justify-center flex-shrink-0 ml-2 active:scale-90 transition-all"
            >
              <X className="w-3.5 h-3.5 stroke-[2.2]" />
            </button>
          </div>

          <div className="text-[13.5px] font-semibold text-zinc-100 tabular-nums px-0.5">
            Get{' '}
            <span className="text-[#EAB308] font-bold">
              ৳{effectiveBdtBase.toLocaleString()}
            </span>{' '}
            + Bonus{' '}
            <span className="text-[#EAB308] font-bold">
              ৳{autoBonusBdt.toLocaleString()}
            </span>
          </div>

          {isUsdt ? (
            <div className="grid grid-cols-4 gap-2">
              {USDT_USD_PRESETS.map((usd) => {
                const active = usdAmount === usd;
                const bdtEq = +(usd * usdtRateBdt).toFixed(0);
                const bAmt = getDepositBonusForBdt(bdtEq);
                return (
                  <button
                    key={usd}
                    type="button"
                    onClick={() => setUsdAmount(usd)}
                    className={`relative py-3 rounded-xl font-extrabold text-[13px] transition-all active:scale-95 tabular-nums overflow-hidden ${
                      active
                        ? 'bg-gradient-to-br from-[#F87171] via-[#E11D48] to-[#991B1B] text-white shadow-[0_6px_18px_rgba(225,29,72,0.48)]'
                        : 'bg-[#1D181B] text-zinc-300 hover:bg-[#272024]'
                    }`}
                  >
                    {bAmt > 0 && (
                      <span
                        className={`absolute top-0 right-0 px-1.5 py-[2px] rounded-bl-lg text-[9px] font-black leading-none ${
                          active
                            ? 'bg-[#FACC15] text-[#1A1214]'
                            : 'bg-gradient-to-r from-[#DC2626] to-[#B91C1C] text-white'
                        }`}
                      >
                        +2%
                      </span>
                    )}
                    <span className="block pt-1">${usd.toLocaleString()}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {BDT_DEPOSIT_PRESETS.map((preset) => {
                const active = amount === preset.amount;
                return (
                  <button
                    key={preset.amount}
                    type="button"
                    onClick={() => setAmount(preset.amount)}
                    className={`relative py-3 px-1 rounded-xl font-extrabold text-[13.5px] transition-all active:scale-95 tabular-nums overflow-hidden ${
                      active
                        ? 'bg-gradient-to-br from-[#F87171] via-[#E11D48] to-[#991B1B] text-white shadow-[0_6px_20px_rgba(225,29,72,0.48)]'
                        : 'bg-[#1D181B] text-zinc-400 hover:text-zinc-100 hover:bg-[#272024]'
                    }`}
                  >
                    <span
                      className={`absolute top-0 right-0 px-1.5 py-[3px] rounded-bl-lg text-[9.5px] font-black leading-none tabular-nums ${
                        active
                          ? 'bg-[#FACC15] text-[#1A1214]'
                          : 'bg-gradient-to-r from-[#DC2626] to-[#B91C1C] text-white'
                      }`}
                    >
                      +{preset.bonus}
                    </span>
                    <span className="block pt-1">৳{preset.amount.toLocaleString()}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Payment methods * matching reference cards with +2% badges */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[14px] font-bold text-white flex items-center gap-1">
              <span>Payment methods</span>
              <span className="text-rose-500 font-black">*</span>
            </span>
            {customOtherGateways.length > 0 && (
              <button
                type="button"
                onClick={() => handleCategorySwitch(category === 'custom' ? 'ewallet' : 'custom')}
                className={`px-2.5 py-1 rounded-full text-[10px] font-black border transition-all ${
                  category === 'custom'
                    ? 'bg-gradient-to-r from-[#E11D48] to-[#B91C1C] text-white border-[#E5C88B]/40'
                    : 'bg-[#181215] text-[#FCA5A5] border-red-500/30 hover:bg-red-500/15'
                }`}
              >
                {category === 'custom' ? 'Back' : `More (${customOtherGateways.length})`}
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {/* Nagad */}
            <button
              type="button"
              onClick={() => {
                handleCategorySwitch('ewallet');
                setSelectedEWallet('Nagad');
              }}
              className={`relative px-2 py-3 rounded-xl flex items-center justify-center gap-1.5 min-h-[54px] transition-all active:scale-95 overflow-visible ${
                category === 'ewallet' && selectedEWallet === 'Nagad'
                  ? 'bg-gradient-to-r from-[#F43F5E] via-[#DC2626] to-[#991B1B] border border-[#FACC15] shadow-[0_6px_22px_rgba(225,29,72,0.5)] text-white'
                  : 'bg-[#1D181B] border border-white/[0.06] text-zinc-400 hover:border-red-500/35'
              }`}
            >
              {category === 'ewallet' && selectedEWallet === 'Nagad' && (
                <span className="absolute -top-2 -left-1.5 w-5 h-5 rounded-full bg-gradient-to-br from-[#F97316] to-[#EF4444] text-white flex items-center justify-center shadow-sm z-10">
                  <ThumbsUp className="w-2.5 h-2.5 fill-white" />
                </span>
              )}
              <span
                className={`absolute top-0 right-0 px-1.5 py-[2px] rounded-bl-lg rounded-tr-xl text-[9.5px] font-black leading-none ${
                  category === 'ewallet' && selectedEWallet === 'Nagad'
                    ? 'bg-[#FACC15] text-[#1A1214]'
                    : 'bg-gradient-to-r from-[#DC2626] to-[#B91C1C] text-white'
                }`}
              >
                +2%
              </span>
              <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                <NagadLogo size="sm" showText={false} />
              </div>
              <span className="text-[12.5px] font-bold whitespace-nowrap">Nagad</span>
              {category === 'ewallet' && selectedEWallet === 'Nagad' && (
                <span className="absolute bottom-0 right-0 w-4 h-4 rounded-tl-lg rounded-br-xl bg-[#D99B26] text-white flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                </span>
              )}
            </button>

            {/* bKash */}
            <button
              type="button"
              onClick={() => {
                handleCategorySwitch('ewallet');
                setSelectedEWallet('bKash');
              }}
              className={`relative px-2 py-3 rounded-xl flex items-center justify-center gap-1.5 min-h-[54px] transition-all active:scale-95 overflow-visible ${
                category === 'ewallet' && selectedEWallet === 'bKash'
                  ? 'bg-gradient-to-r from-[#F43F5E] via-[#DC2626] to-[#991B1B] border border-[#FACC15] shadow-[0_6px_22px_rgba(225,29,72,0.5)] text-white'
                  : 'bg-[#1D181B] border border-white/[0.06] text-zinc-400 hover:border-red-500/35'
              }`}
            >
              {category === 'ewallet' && selectedEWallet === 'bKash' && (
                <span className="absolute -top-2 -left-1.5 w-5 h-5 rounded-full bg-gradient-to-br from-[#F97316] to-[#EF4444] text-white flex items-center justify-center shadow-sm z-10">
                  <ThumbsUp className="w-2.5 h-2.5 fill-white" />
                </span>
              )}
              <span
                className={`absolute top-0 right-0 px-1.5 py-[2px] rounded-bl-lg rounded-tr-xl text-[9.5px] font-black leading-none ${
                  category === 'ewallet' && selectedEWallet === 'bKash'
                    ? 'bg-[#FACC15] text-[#1A1214]'
                    : 'bg-gradient-to-r from-[#DC2626] to-[#B91C1C] text-white'
                }`}
              >
                +2%
              </span>
              <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                <BkashLogo size="sm" showText={false} />
              </div>
              <span className="text-[12.5px] font-bold whitespace-nowrap">bKash</span>
              {category === 'ewallet' && selectedEWallet === 'bKash' && (
                <span className="absolute bottom-0 right-0 w-4 h-4 rounded-tl-lg rounded-br-xl bg-[#D99B26] text-white flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                </span>
              )}
            </button>

            {/* TRC20 / USDT */}
            <button
              type="button"
              onClick={() => handleCategorySwitch('usdt')}
              className={`relative px-2 py-3 rounded-xl flex items-center justify-center gap-1.5 min-h-[54px] transition-all active:scale-95 overflow-visible ${
                category === 'usdt'
                  ? 'bg-gradient-to-r from-[#F43F5E] via-[#DC2626] to-[#991B1B] border border-[#FACC15] shadow-[0_6px_22px_rgba(225,29,72,0.5)] text-white'
                  : 'bg-[#1D181B] border border-white/[0.06] text-zinc-400 hover:border-red-500/35'
              }`}
            >
              {category === 'usdt' && (
                <span className="absolute -top-2 -left-1.5 w-5 h-5 rounded-full bg-gradient-to-br from-[#F97316] to-[#EF4444] text-white flex items-center justify-center shadow-sm z-10">
                  <ThumbsUp className="w-2.5 h-2.5 fill-white" />
                </span>
              )}
              <span
                className={`absolute top-0 right-0 px-1.5 py-[2px] rounded-bl-lg rounded-tr-xl text-[9.5px] font-black leading-none ${
                  category === 'usdt'
                    ? 'bg-[#FACC15] text-[#1A1214]'
                    : 'bg-gradient-to-r from-[#DC2626] to-[#B91C1C] text-white'
                }`}
              >
                +2%
              </span>
              <span className="w-6 h-6 rounded-full bg-[#26A17B] text-white font-black text-xs flex items-center justify-center flex-shrink-0">
                ₮
              </span>
              <span className="text-[12.5px] font-bold whitespace-nowrap">TRC20</span>
              {category === 'usdt' && (
                <span className="absolute bottom-0 right-0 w-4 h-4 rounded-tl-lg rounded-br-xl bg-[#D99B26] text-white flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                </span>
              )}
            </button>
          </div>
        </div>

        {/* USDT Info Card */}
        {isUsdt && (
          <div className="p-3.5 rounded-2xl bg-[#161013] border border-[#E5C88B]/25 space-y-2.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/assets/media/image_fb99f6c5.png"
                  alt="TRC20 USDT Bonus"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-cover border border-[#E5C88B]/35 flex-shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-zinc-100 truncate">
                    {activeChannelObj?.name || 'TRC20 / Binance Pay (USDT)'}
                  </div>
                  <div className="text-[10.5px] font-bold text-[#E5C88B]">
                    $1 = ৳{usdtRateBdt} • +2% Auto Bonus (10x turnover)
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#B91C1C] to-[#EF4444] text-white text-[10px] font-black whitespace-nowrap">
                +2% BONUS
              </span>
            </div>
            {!configuredBinancePayId && (
              <div className="p-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs font-bold text-rose-400">
                Binance Pay ID not configured — please contact Support
              </div>
            )}
          </div>
        )}

        {/* SELECT CHANNEL (Dynamic Names from Admin Panel) */}
        <div className="dw-glass-card rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              {getTranslation(language, 'selectChannel')}
            </span>
            <span className="text-[10.5px] font-semibold text-[#E5C88B] truncate max-w-[60%]">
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
                  className={`p-3 rounded-xl border text-left transition-all active:scale-[0.99] ${
                    isSelected
                      ? 'bg-red-500/15 border-[#EF4444]/70 ring-1 ring-[#EF4444]/25'
                      : 'bg-[#140F12] border-white/[0.08] hover:border-red-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`text-xs font-bold truncate ${isSelected ? 'text-[#FEE2E2]' : 'text-zinc-100'}`}>
                        {ch.name}
                      </span>
                      {ch.apiUrl && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold uppercase">
                          Auto
                        </span>
                      )}
                    </div>
                    <span className="text-[10.5px] font-bold text-zinc-300 tabular-nums">
                      {unitPrefix}{(ch.minAmount || (isUsdt ? 2 : 200)).toLocaleString()} - {unitPrefix}
                      {(ch.maxAmount || (isUsdt ? 100000 : 50000)).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-zinc-400 truncate mt-0.5">
                    {ch.instructions || ch.accountLabel || `${ch.type.toUpperCase()} Channel`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Deposit Tips + Breakdown + Pink-Purple Pay Now CTA */}
        <div className="space-y-3 pt-0.5">
          <div className="dw-glass-card rounded-2xl p-4 space-y-2 text-[12px]">
            {isUsdt && (
              <div className="flex justify-between text-zinc-400 font-medium">
                <span>Exchange ($1 = ৳{usdtRateBdt})</span>
                <span className="tabular-nums text-white font-semibold">
                  ${usdAmount} = ৳{effectiveBdtBase.toLocaleString()}
                </span>
              </div>
            )}
            <div className="flex justify-between text-zinc-400 font-medium">
              <span>Auto-Collected Bonus</span>
              <span className="dw-champagne-text font-bold tabular-nums">
                +৳{autoBonusBdt.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-400 font-medium">
              <span>Bonus Turnover (10x)</span>
              <span className="text-[#E5C88B] font-semibold tabular-nums">
                ৳{autoBonusTurnoverBdt.toFixed(2)}
              </span>
            </div>
            {activePendingGift && (
              <div className="flex justify-between text-emerald-400 font-bold">
                <span>Gift Code ({activePendingGift.code} · +{activePendingGift.pct}%)</span>
                <span className="tabular-nums">+৳{activePendingGift.bonusAmt.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-white font-bold pt-2 border-t border-white/[0.08]">
              <span>Total Deposit Credit</span>
              <span className="dw-champagne-text text-sm font-display tabular-nums">
                ৳{(effectiveBdtBase + autoBonusBdt + (activePendingGift?.bonusAmt || 0)).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="space-y-2 px-0.5">
            <h3 className="text-[14px] font-bold text-white">Deposit tips:</h3>
            <p className="text-[12.5px] text-zinc-300 leading-relaxed">
              1. Each deposit will be credited within 1–5 minutes.
            </p>
            <p className="text-[12.5px] text-zinc-300 leading-relaxed">
              2. After the payment is successful, please return to the Deshi Win deposit page to check your account balance.
            </p>
            <p className="text-[12.5px] text-zinc-300 leading-relaxed">
              3. If your deposit does not arrive within 30 minutes, please contact customer service for help.
            </p>

            <h3 className="text-[14px] font-bold text-white pt-2">Important notes:</h3>
            <p className="text-[12.5px] text-zinc-300 leading-relaxed">
              Please do not modify the payment amount. Avoid reusing saved QR codes or payment accounts for multiple payments.
            </p>
          </div>

          {isDepositEnabled ? (
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={handleProceedDeposit}
                disabled={isCreatingCheckout || (isUsdt && !configuredBinancePayId)}
                className="w-full py-3.5 min-h-[52px] rounded-full bg-gradient-to-r from-[#EF4444] via-[#F43F5E] to-[#B91C1C] text-white font-bold text-[15.5px] shadow-[0_12px_30px_rgba(225,29,72,0.5),inset_0_1px_0_rgba(255,255,255,0.35)] active:scale-[0.98] transition-all hover:brightness-110 disabled:opacity-60"
              >
                {isCreatingCheckout ? 'Connecting Channel...' : 'Pay now'}
              </button>

              {activeCheckoutUrl && (
                <a
                  href={activeCheckoutUrl}
                  target="_top"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-400 font-extrabold text-xs flex items-center justify-center gap-2 hover:bg-emerald-500/25 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Continue to {activeChannelObj?.name || 'Payment'} Checkout →</span>
                </a>
              )}

              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#140F12] border border-white/[0.08] text-[11px] text-zinc-400">
                <span className="flex items-center gap-1.5 font-medium">
                  <Clock className="w-3.5 h-3.5 text-[#FCA5A5] flex-shrink-0" />
                  <span>Need help with deposit?</span>
                </span>
                <button
                  type="button"
                  onClick={goToCustomerCare}
                  className="font-bold text-[#FCA5A5] hover:text-white whitespace-nowrap transition-colors"
                >
                  Customer Care →
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled
              className="w-full py-3.5 rounded-xl bg-[#1C1518] border border-white/[0.08] text-zinc-400 font-bold text-sm cursor-not-allowed uppercase tracking-wider"
            >
              NOW NOT AVAILABLE
            </button>
          )}
        </div>

        {/* Recent Deposit Status Tracker */}
        {myRecentDeposits.length > 0 && (
          <div className="dw-glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold font-display text-white flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-[#FCA5A5]" />
                <span>Recent Deposit Orders</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setHistoryFilterTab('deposit');
                  setActiveTab('transaction-history', '#/transaction-history');
                }}
                className="text-[11px] font-semibold text-[#FCA5A5] hover:text-white transition-colors"
              >
                View All
              </button>
            </div>
            <div className="space-y-2">
              {myRecentDeposits.map((dep) => (
                <div
                  key={dep.id}
                  className="p-3 rounded-xl bg-[#140F12] border border-white/[0.07] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-zinc-100 truncate tabular-nums">
                        {dep.method}
                        {dep.channel ? ` (${dep.channel})` : ''} •{' '}
                        {dep.usdAmount ? `$${dep.usdAmount} / ৳${dep.amount.toFixed(2)}` : `৳${dep.amount.toFixed(2)}`}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400 truncate">
                        Order: {dep.orderId || dep.trxId} • {dep.time}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase flex-shrink-0 ${
                        dep.status === 'approved'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : dep.status === 'processing'
                          ? 'bg-amber-500/20 text-amber-300'
                          : dep.status === 'rejected'
                          ? 'bg-rose-500/20 text-rose-400'
                          : 'bg-amber-500/20 text-amber-400'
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
                  {dep.status === 'approved' && (() => {
                    const bAmt =
                      typeof dep.bonusAmount === 'number'
                        ? dep.bonusAmount
                        : typeof dep.usdtBonus === 'number' && dep.usdtBonus > 0
                        ? dep.usdtBonus
                        : getDepositBonusForBdt(dep.amount);
                    if (bAmt <= 0) return null;
                    const totalGet = +(dep.amount + bAmt).toFixed(2);
                    const bTurn =
                      typeof dep.bonusTurnover === 'number'
                        ? dep.bonusTurnover
                        : getDepositBonusTurnover(bAmt);
                    const isOpen = expandedOrderId === dep.id;
                    return (
                      <div className="rounded-xl bg-[#1A1316] border border-[#E5C88B]/25 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setExpandedOrderId((prev) => (prev === dep.id ? null : dep.id))}
                          className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-white/[0.04] transition-colors"
                        >
                          <span className="text-[11.5px] font-semibold text-zinc-200">You get</span>
                          <span className="flex items-center gap-1 font-mono font-black text-emerald-400 text-xs tabular-nums">
                            <span>৳{totalGet.toFixed(2)}</span>
                            {isOpen ? (
                              <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                            )}
                          </span>
                        </button>
                        {isOpen && (
                          <div className="px-3 pb-2.5 pt-2 border-t border-white/[0.06] space-y-1.5 text-[11px]">
                            <div className="flex items-center justify-between">
                              <span className="text-zinc-400">You pay</span>
                              <span className="font-mono font-semibold text-zinc-200 tabular-nums">
                                ৳{dep.amount.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[#E5C88B] font-semibold">Deposit Bonus</span>
                              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                                +৳{bAmt.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="text-zinc-500">Bonus turnover (10x)</span>
                              <span className="font-mono text-[#E5C88B]/90 tabular-nums">
                                ৳{bTurn.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  {dep.status === 'rejected' && (dep.rejectionReason || dep.adminNote) && (
                    <div className="p-2 rounded-xl bg-rose-500/12 border border-rose-500/30 text-[11px] font-semibold text-rose-400">
                      Reason: {dep.rejectionReason || dep.adminNote}
                    </div>
                  )}
                  {(dep.status === 'pending' || dep.status === 'processing') && dep.checkoutUrl && (
                    dep.checkoutUrl.startsWith('#/pay/') ? (
                      <button
                        type="button"
                        onClick={() => setActiveTab('pay-checkout', dep.checkoutUrl)}
                        className="block w-full py-2.5 min-h-[40px] rounded-xl dw-btn-primary text-white text-center font-bold text-[11px] uppercase tracking-wider"
                      >
                        Complete Payment →
                      </button>
                    ) : (
                      <a
                        href={dep.checkoutUrl}
                        className="block w-full py-2.5 min-h-[40px] rounded-xl dw-btn-primary text-white text-center font-bold text-[11px] uppercase tracking-wider"
                      >
                        Complete Payment →
                      </a>
                    )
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
