import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Headphones
} from 'lucide-react';
import { parseUsdtCheckoutRoute, useApp } from '../context/AppContext';

export const UsdtCheckout: React.FC = () => {
  const {
    user,
    adminSettings,
    depositRequests,
    initiateChannelDeposit,
    verifyChannelDeposit,
    goBack,
    setActiveTab,
    setHistoryFilterTab,
    showToast
  } = useApp();

  const [routeParams, setRouteParams] = useState(() => parseUsdtCheckoutRoute());
  useEffect(() => {
    const onHash = () => setRouteParams(parseUsdtCheckoutRoute());
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, []);

  const usdAmount = Math.min(100000, Math.max(2, Number(routeParams?.usdAmount || 10)));
  const uidTag = routeParams?.uid || user.uid || user.id;
  const binancePayId =
    routeParams?.binanceId ||
    String(
      (adminSettings.paymentGateways || []).find(
        (g) => g.type === 'usdt' && g.active && g.accountNumber
      )?.accountNumber ||
        adminSettings.binancePayId ||
        adminSettings.usdtAddress ||
        ''
    ).trim();

  const usdtGateway = useMemo(
    () =>
      (adminSettings.paymentGateways || []).find(
        (g) => g.type === 'usdt' && g.active !== false
      ) || null,
    [adminSettings.paymentGateways]
  );

  const usdtRateBdt = Math.max(80, Number(adminSettings.usdtRateBdt) || 120);
  const bdtBase = +(usdAmount * usdtRateBdt).toFixed(2);
  const usdtBonus = +(bdtBase * 0.05).toFixed(2);
  const totalCredit = +(bdtBase + usdtBonus).toFixed(2);

  const [binanceSenderId, setBinanceSenderId] = useState('');
  const [binanceTrxId, setBinanceTrxId] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedOrderId, setSubmittedOrderId] = useState<string | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const activeDeposit = useMemo(() => {
    if (!submittedOrderId) return null;
    return (
      depositRequests.find(
        (d) =>
          d.id === submittedOrderId ||
          d.orderId === submittedOrderId ||
          d.trxId === submittedOrderId
      ) || null
    );
  }, [depositRequests, submittedOrderId]);

  useEffect(() => {
    if (!submittedOrderId) return;
    if (
      activeDeposit &&
      (activeDeposit.status === 'approved' || activeDeposit.status === 'rejected')
    ) {
      return;
    }
    const timer = setInterval(() => {
      verifyChannelDeposit(submittedOrderId).catch(() => {});
    }, 4500);
    return () => clearInterval(timer);
  }, [submittedOrderId, activeDeposit, verifyChannelDeposit]);

  const handleCopyBinanceId = async () => {
    if (!binancePayId) return;
    try {
      await navigator.clipboard.writeText(binancePayId);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = binancePayId;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {}
      document.body.removeChild(ta);
    }
    setCopiedId(true);
    showToast('Binance Pay ID copied!');
    setTimeout(() => setCopiedId(false), 1800);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.isLoggedIn) {
      setActiveTab('login');
      return;
    }
    const isDemoUser = Boolean(user.isDemo);
    if (!binancePayId && !isDemoUser) {
      showToast('Binance Pay ID is not configured yet');
      return;
    }
    const resolvedSender = binanceSenderId.trim() || (isDemoUser ? `DEMO_${user.uid || user.id}` : '');
    const resolvedTrx = binanceTrxId.trim().toUpperCase() || (isDemoUser ? `DEMOTRX${Date.now()}` : '');
    if (!resolvedSender || !resolvedTrx) {
      showToast('Please enter your Binance Sender ID and Order / TxID');
      return;
    }
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await initiateChannelDeposit({
        gatewayId: usdtGateway?.id,
        amount: bdtBase,
        method: 'USDT',
        channel: usdtGateway?.name || 'Binance Pay (USDT)',
        senderNumber: resolvedSender,
        usdAmountOverride: usdAmount,
        trxId: resolvedTrx,
        binancePayId: binancePayId || 'DEMO_BINANCE_PAY'
      });
      if (res.success) {
        setSubmittedOrderId(res.orderId || res.depositId || null);
        setBinanceSenderId('');
        setBinanceTrxId('');
        showToast(
          res.autoCompleted
            ? `$${usdAmount} USDT deposit completed & +5% Bonus credited!`
            : `$${usdAmount} USDT payment submitted! Status will update automatically.`
        );
      } else {
        showToast(res.message || 'Unable to submit USDT payment');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleManualVerify = async () => {
    if (!submittedOrderId || isCheckingStatus) return;
    setIsCheckingStatus(true);
    try {
      const res = await verifyChannelDeposit(submittedOrderId);
      if (res.status === 'approved') {
        showToast('Deposit Completed & Credited!');
      } else if (res.status === 'processing') {
        showToast('Payment is Processing');
      } else if (res.status === 'rejected') {
        showToast('Deposit Rejected — see reason below');
      } else {
        showToast('Status: Pending verification');
      }
    } finally {
      setIsCheckingStatus(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      <header className="sticky top-0 z-30 bg-[#0C0C11]/95 backdrop-blur-md border-b border-emerald-500/20 px-4 py-3 flex items-center justify-between shadow-2xs">
        <button
          type="button"
          onClick={() => goBack('deposit')}
          className="p-2 -ml-1.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-zinc-300 hover:bg-white/[0.09] active:scale-95"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>

        <div className="flex items-center gap-2">
          <img
            src="/assets/media/image_fb99f6c5.png"
            alt="USDT"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-lg object-cover border border-emerald-500/30"
          />
          <h1 className="text-sm font-black text-zinc-100">
            USDT Binance Pay Checkout
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setHistoryFilterTab('deposit');
            setActiveTab('transaction-history');
          }}
          className="text-xs font-bold text-violet-400 hover:underline whitespace-nowrap"
        >
          History
        </button>
      </header>

      <div className="max-w-md mx-auto p-4 space-y-4">
        {/* Order Amount Hero Card */}
        <div className="rounded-3xl p-5 bg-gradient-to-br from-[#064E3B] via-[#047857] to-[#21173D] text-white shadow-lg space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="px-2.5 py-0.5 rounded-full bg-white/15 font-black uppercase tracking-wider">
              UID: {uidTag}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-white font-black">
              +5% AUTO BONUS
            </span>
          </div>

          <div className="flex items-baseline justify-between pt-1">
            <div>
              <div className="text-[11px] text-emerald-100 font-semibold">Pay Exact Amount</div>
              <div className="text-3xl font-black tabular-nums">${usdAmount.toLocaleString()} USDT</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-emerald-100 font-semibold">Total Wallet Credit</div>
              <div className="text-xl font-black text-amber-200 tabular-nums">
                ৳{totalCredit.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/15 text-[11px] tabular-nums">
            <div>
              <div className="text-emerald-200">Rate</div>
              <div className="font-black">$1 = ৳{usdtRateBdt}</div>
            </div>
            <div>
              <div className="text-emerald-200">Base BDT</div>
              <div className="font-black">৳{bdtBase.toLocaleString()}</div>
            </div>
            <div className="text-right">
              <div className="text-emerald-200">+5% Bonus</div>
              <div className="font-black text-amber-200">+৳{usdtBonus.toFixed(2)}</div>
            </div>
          </div>
        </div>

        {/* Official Binance Pay ID Card */}
        <div className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Official Binance Pay Destination</span>
            </span>
            <span className="text-[10px] font-black text-emerald-400 bg-emerald-500/12 border border-emerald-500/30 px-2 py-0.5 rounded-full">
              {usdtGateway?.name || 'Binance Pay'}
            </span>
          </div>

          {binancePayId ? (
            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-emerald-400 uppercase">
                  Binance Pay ID / UID
                </div>
                <div className="font-mono font-black text-base text-zinc-100 break-all">
                  {binancePayId}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyBinanceId}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 flex-shrink-0 active:scale-95"
              >
                {copiedId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-xs font-bold text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>Binance Pay ID is currently unavailable. Please contact Live Support.</span>
            </div>
          )}

          <div className="text-[11px] text-zinc-400 bg-[#111117] rounded-2xl p-3 border border-white/[0.09] space-y-1">
            <p>1. Open your Binance App → <strong>Pay → Send</strong>.</p>
            <p>2. Paste the official Binance ID above and send exactly <strong>${usdAmount} USDT</strong>.</p>
            <p>3. Enter your Binance Sender ID and Binance Order / TxID below to complete.</p>
          </div>
        </div>

        {/* Live Submitted Status Tracker OR Submission Form */}
        {activeDeposit ? (
          <div className="bg-[#0D0D12] rounded-3xl p-5 border border-white/[0.09] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-black text-zinc-100">USDT Order Status</div>
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-black uppercase ${
                  activeDeposit.status === 'approved'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : activeDeposit.status === 'processing'
                    ? 'bg-violet-500/20 text-violet-400'
                    : activeDeposit.status === 'rejected'
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'bg-amber-500/20 text-amber-400'
                }`}
              >
                {activeDeposit.status === 'approved'
                  ? 'Completed'
                  : activeDeposit.status === 'processing'
                  ? 'Processing'
                  : activeDeposit.status === 'rejected'
                  ? 'Rejected'
                  : 'Pending'}
              </span>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#111117] border border-white/[0.09]">
              {activeDeposit.status === 'approved' ? (
                <CheckCircle2 className="w-8 h-8 text-emerald-400 flex-shrink-0" />
              ) : activeDeposit.status === 'rejected' ? (
                <XCircle className="w-8 h-8 text-rose-400 flex-shrink-0" />
              ) : (
                <Clock className="w-8 h-8 text-violet-400 flex-shrink-0 animate-pulse" />
              )}
              <div className="min-w-0 text-xs space-y-0.5">
                <div className="font-black text-zinc-100 truncate">
                  Order: {activeDeposit.orderId || activeDeposit.trxId}
                </div>
                <div className="text-zinc-400 font-semibold">
                  Amount: ${activeDeposit.usdAmount || usdAmount} USDT (৳{activeDeposit.amount.toFixed(2)})
                </div>
                <div className="text-[11px] text-zinc-400 font-mono truncate">
                  TxID: {activeDeposit.trxId}
                </div>
              </div>
            </div>

            {activeDeposit.status === 'rejected' && (activeDeposit.rejectionReason || activeDeposit.adminNote) && (
              <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-xs font-bold text-rose-400">
                Rejection Reason: {activeDeposit.rejectionReason || activeDeposit.adminNote}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {activeDeposit.status !== 'approved' && activeDeposit.status !== 'rejected' && (
                <button
                  type="button"
                  onClick={handleManualVerify}
                  disabled={isCheckingStatus}
                  className="py-3 rounded-full bg-cyan-600 hover:bg-cyan-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                  <span>Check Status</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setHistoryFilterTab('deposit');
                  setActiveTab('transaction-history');
                }}
                className={`py-3 rounded-full bg-slate-900 text-white font-black text-xs shadow-sm ${
                  activeDeposit.status === 'approved' || activeDeposit.status === 'rejected'
                    ? 'col-span-2'
                    : ''
                }`}
              >
                View Deposit History →
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmitOrder}
            className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-black text-zinc-100">
                Submit Binance Payment Proof
              </div>
              {user.isDemo && (
                <span className="px-2 py-0.5 rounded-md bg-violet-500/12 border border-violet-500/28 text-[10px] font-black text-violet-400">
                  Demo Instant Credit
                </span>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                Your Binance Pay ID / Sender Phone {user.isDemo ? '(Optional for Demo)' : ''}
              </label>
              <input
                type="text"
                value={binanceSenderId}
                onChange={(e) => setBinanceSenderId(e.target.value)}
                placeholder={user.isDemo ? 'Optional — click Pay for instant credit' : 'e.g. 58291042'}
                className="w-full bg-[#111117] border border-white/[0.09] rounded-xl px-3.5 py-2.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required={!user.isDemo}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                Binance Order ID / TxID {user.isDemo ? '(Optional for Demo)' : ''}
              </label>
              <input
                type="text"
                value={binanceTrxId}
                onChange={(e) => setBinanceTrxId(e.target.value)}
                placeholder={user.isDemo ? 'Auto-generated in Demo Mode' : 'Enter Binance Order ID'}
                className="w-full bg-[#111117] border border-white/[0.09] rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required={!user.isDemo}
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || (!binancePayId && !user.isDemo)}
              className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#059669] via-[#10B981] to-[#21173D] text-white font-black text-sm shadow-md hover:brightness-105 active:scale-98 disabled:opacity-60 uppercase tracking-wider"
            >
              {isSubmitting
                ? 'Submitting Payment...'
                : user.isDemo
                ? `PAY ${usdAmount}$ NOW (INSTANT CREDIT)`
                : `PAY ${usdAmount}$ NOW`}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('live-chat')}
          className="w-full py-2.5 rounded-full bg-[#0D0D12] border border-white/[0.09] text-zinc-300 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-violet-500/18"
        >
          <Headphones className="w-4 h-4 text-violet-400" />
          <span>Need Help? Open Live Chat Support</span>
        </button>
      </div>
    </div>
  );
};
