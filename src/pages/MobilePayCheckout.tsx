import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  HelpCircle,
  Link2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
  XCircle,
  AlertTriangle,
  ChevronRight,
  Send
} from 'lucide-react';
import { parsePayCheckoutRoute, useApp } from '../context/AppContext';
import { apiUrl } from '../utils/phoneAndApi';
import { doc, getDoc } from 'firebase/firestore';
import { db, updateDepositInFirebase } from '../lib/firebase';
import { getDepositBonusForBdt, getDepositBonusTurnover } from '../utils/depositBonus';

export interface PaySessionData {
  orderId: string;
  method: 'Nagad' | 'bKash';
  channel: string;
  amount: number;
  bonusAmount: number;
  bonusTurnover: number;
  payNumber: string;
  status: 'pending' | 'processing' | 'approved' | 'rejected';
  trxSubmitted: boolean;
  trxId?: string;
  rejectionReason?: string;
  checkoutUrl: string;
  createdAtMs: number;
  expiresAtMs: number;
  expired?: boolean;
}

const DEFAULT_PAY_NUMBER = '01874467510';
const NAGAD_APP_LOGO = '/assets/aistudio/image_61b7e7f2.png';
const NAGAD_STEP1_IMG = '/assets/aistudio/image_b73a6fa4.png';
const NAGAD_STEP2_IMG = '/assets/aistudio/image_f105d5aa.png';
const BKASH_APP_LOGO = '/assets/brand/bkash-logo.png';

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const MobilePayCheckout: React.FC = () => {
  const { user, adminSettings, setActiveTab, setHistoryFilterTab, showToast } = useApp();

  const [orderId, setOrderId] = useState<string>(() => parsePayCheckoutRoute()?.orderId || '');
  const [lang, setLang] = useState<'bn' | 'en'>('bn');
  const [showLangMenu, setShowLangMenu] = useState(false);

  const [session, setSession] = useState<PaySessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Flow steps matching video: 'confirm' -> 'instructions' -> ('verifying' when submitted)
  const [step, setStep] = useState<'confirm' | 'instructions'>('confirm');
  const [trxInput, setTrxInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showSubmittedModal, setShowSubmittedModal] = useState(false);
  const [showHowToModal, setShowHowToModal] = useState(false);
  const [showDetailsUnderBanner, setShowDetailsUnderBanner] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [copiedAmt, setCopiedAmt] = useState(false);
  const [copiedNum, setCopiedNum] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const syncRoute = () => {
      const next = parsePayCheckoutRoute()?.orderId || '';
      setOrderId(next);
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const buildSessionFromDoc = useCallback(
    (raw: Record<string, any>, fallbackOrderId: string): PaySessionData => {
      const now = Date.now();
      const createdAtMs = Number(raw.createdAtMs) || now;
      const expiresAtMs = Number(raw.expiresAtMs) || createdAtMs + 10 * 60 * 1000;
      const m: 'Nagad' | 'bKash' = raw.method === 'bKash' ? 'bKash' : 'Nagad';
      const amt = Number(raw.amount || 0);
      const bAmt =
        typeof raw.bonusAmount === 'number' ? raw.bonusAmount : getDepositBonusForBdt(amt);
      const bTurn =
        typeof raw.bonusTurnover === 'number'
          ? raw.bonusTurnover
          : getDepositBonusTurnover(bAmt);
      const trxSubmitted = Boolean(
        raw.trxSubmitted || (raw.trxId && raw.trxId !== fallbackOrderId && raw.status !== 'pending')
      );
      const oid = String(raw.orderId || raw.id || fallbackOrderId);
      const payNum = String(
        raw.payNumber ||
          (m === 'bKash' ? adminSettings.bkashNumber : adminSettings.nagadNumber) ||
          DEFAULT_PAY_NUMBER
      ).trim();
      return {
        orderId: oid,
        method: m,
        channel: String(raw.channel || `${m} Send Money`),
        amount: amt,
        bonusAmount: bAmt,
        bonusTurnover: bTurn,
        payNumber: payNum || DEFAULT_PAY_NUMBER,
        status: (raw.status || 'pending') as PaySessionData['status'],
        trxSubmitted,
        ...(trxSubmitted && raw.trxId ? { trxId: String(raw.trxId) } : {}),
        ...(raw.rejectionReason ? { rejectionReason: String(raw.rejectionReason) } : {}),
        checkoutUrl: `#/pay/${encodeURIComponent(oid)}`,
        createdAtMs,
        expiresAtMs,
        expired: !trxSubmitted && raw.status === 'pending' && now > expiresAtMs
      };
    },
    [adminSettings.bkashNumber, adminSettings.nagadNumber]
  );

  const loadSessionFromFirestore = useCallback(
    async (oid: string): Promise<PaySessionData | null> => {
      try {
        const snap = await getDoc(doc(db, 'deposits', oid));
        if (!snap.exists()) return null;
        return buildSessionFromDoc(snap.data() as Record<string, any>, oid);
      } catch {
        return null;
      }
    },
    [buildSessionFromDoc]
  );

  const fetchSession = useCallback(
    async (silent = false) => {
      if (!orderId) {
        setLoading(false);
        setLoadError('Invalid payment link');
        return;
      }
      if (!silent) setCheckingStatus(true);
      try {
        const res = await fetch(apiUrl(`/api/pay-session/${encodeURIComponent(orderId)}`), {
          cache: 'no-store'
        });
        const ct = res.headers.get('content-type') || '';
        const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
        if (res.ok && data?.success && data?.session) {
          setLoadError(null);
          const s: PaySessionData = data.session;
          setSession(s);
          if (s.trxSubmitted || s.status === 'processing' || s.status === 'approved' || s.status === 'rejected') {
            setStep('instructions');
          }
          return;
        }
        // Fallback to Firestore if backend route is unavailable/stale or order was created client-side
        const fsSession = await loadSessionFromFirestore(orderId);
        if (fsSession) {
          setLoadError(null);
          setSession(fsSession);
          if (
            fsSession.trxSubmitted ||
            fsSession.status === 'processing' ||
            fsSession.status === 'approved' ||
            fsSession.status === 'rejected'
          ) {
            setStep('instructions');
          }
          return;
        }
        if (!silent || !session) {
          setLoadError(data?.message || 'Payment order not found or expired.');
        }
      } catch {
        const fsSession = await loadSessionFromFirestore(orderId);
        if (fsSession) {
          setLoadError(null);
          setSession(fsSession);
          if (
            fsSession.trxSubmitted ||
            fsSession.status === 'processing' ||
            fsSession.status === 'approved' ||
            fsSession.status === 'rejected'
          ) {
            setStep('instructions');
          }
          return;
        }
        if (!silent && !session) {
          setLoadError('Unable to load payment session. Please check your connection.');
        }
      } finally {
        setLoading(false);
        setCheckingStatus(false);
      }
    },
    [orderId, session, loadSessionFromFirestore]
  );

  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    setSession(null);
    setStep('confirm');
    setShowDetailsUnderBanner(false);
    fetchSession(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  // Live auto-poll status after TrxID submission
  useEffect(() => {
    if (!orderId || !session) return;
    if (session.status === 'approved' || session.status === 'rejected') return;
    if (!session.trxSubmitted && session.status !== 'processing') return;
    const t = setInterval(() => {
      fetchSession(true);
    }, 4000);
    return () => clearInterval(t);
  }, [orderId, session, fetchSession]);

  const method: 'Nagad' | 'bKash' = session?.method === 'bKash' ? 'bKash' : 'Nagad';
  const isBkash = method === 'bKash';

  const payNumber = useMemo(() => {
    const raw = String(
      session?.payNumber ||
        (isBkash ? adminSettings.bkashNumber : adminSettings.nagadNumber) ||
        ''
    ).trim();
    return raw || DEFAULT_PAY_NUMBER;
  }, [session?.payNumber, isBkash, adminSettings.bkashNumber, adminSettings.nagadNumber]);

  const amount = Number(session?.amount || 0);
  const bonusAmount = Number(session?.bonusAmount || 0);
  const expiresAtMs = Number(session?.expiresAtMs || nowMs + 10 * 60 * 1000);
  const remainingMs = Math.max(0, expiresAtMs - nowMs);
  const isExpired = Boolean(session && !session.trxSubmitted && session.status === 'pending' && remainingMs <= 0);
  const uniqueShareUrl = useMemo(() => {
    if (typeof window === 'undefined' || !orderId) return '';
    return `${window.location.origin}/#/pay/${encodeURIComponent(orderId)}`;
  }, [orderId]);

  const copyText = async (value: string, kind: 'amt' | 'num' | 'link') => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {}
      document.body.removeChild(ta);
    }
    if (kind === 'amt') {
      setCopiedAmt(true);
      showToast(lang === 'bn' ? 'টাকার পরিমাণ কপি হয়েছে' : 'Amount copied');
      setTimeout(() => setCopiedAmt(false), 1600);
    } else if (kind === 'num') {
      setCopiedNum(true);
      showToast(lang === 'bn' ? `${method} নাম্বার কপি হয়েছে` : `${method} number copied`);
      setTimeout(() => setCopiedNum(false), 1600);
    } else {
      setCopiedLink(true);
      showToast(lang === 'bn' ? 'ইউনিক পেমেন্ট লিংক কপি হয়েছে' : 'Unique payment link copied');
      setTimeout(() => setCopiedLink(false), 1600);
    }
  };

  const handleSubmitTrx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || submitting) return;
    if (isExpired) {
      showToast(
        lang === 'bn'
          ? 'পেমেন্টের সময় শেষ হয়েছে। নতুন অর্ডার তৈরি করুন।'
          : 'This payment session expired. Please create a new order.'
      );
      return;
    }
    const clean = trxInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (clean.length < 6 || clean.length > 32) {
      showToast(
        lang === 'bn'
          ? 'সঠিক ট্রানজেকশন আইডি (TrxID) লিখুন (কমপক্ষে ৬ অক্ষর)'
          : 'Please enter a valid Transaction ID (min 6 characters)'
      );
      return;
    }
    setSubmitting(true);
    const submitViaFirestoreFallback = async () => {
      await updateDepositInFirebase(session.orderId, {
        trxId: clean,
        status: 'processing',
        ...( { trxSubmitted: true, submittedAtMs: Date.now() } as any )
      });
      setSession((prev) =>
        prev
          ? { ...prev, trxId: clean, trxSubmitted: true, status: 'processing', expired: false }
          : prev
      );
      setTrxInput('');
      setShowDetailsUnderBanner(false);
      setShowSubmittedModal(true);
    };
    try {
      const res = await fetch(
        apiUrl(`/api/pay-session/${encodeURIComponent(session.orderId)}/submit-trx`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trxId: clean })
        }
      );
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (res.ok && data?.success) {
        setSession(data.session);
        setTrxInput('');
        setShowDetailsUnderBanner(false);
        setShowSubmittedModal(true);
        return;
      }
      if ((res.status === 400 || res.status === 409) && data?.message) {
        showToast(data.message);
        return;
      }
      // Backend route unavailable/stale or order only exists in Firestore yet
      await submitViaFirestoreFallback();
    } catch {
      try {
        await submitViaFirestoreFallback();
      } catch {
        showToast(lang === 'bn' ? 'নেটওয়ার্ক সমস্যা, আবার চেষ্টা করুন' : 'Network error, please try again');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Theme tokens matching uploaded video: clean crisp light gateway with wallet-branded accents
  const brandPrimary = isBkash ? '#D12053' : '#0B6B58';
  const brandPrimaryHover = isBkash ? '#B81847' : '#085748';
  const brandAccentBg = isBkash ? 'bg-[#FDF2F6] border-[#F8C8DA]' : 'bg-[#FFF5F2] border-[#FFD3C7]';
  const brandAccentText = isBkash ? 'text-[#C81054]' : 'text-[#C92D1E]';
  const brandPillBg = isBkash ? 'bg-[#FCE7F0] text-[#B8104E]' : 'bg-[#FFEAE6] text-[#C92D1E]';
  const brandLogo = isBkash ? BKASH_APP_LOGO : NAGAD_APP_LOGO;

  const isVerifying = Boolean(
    session && (session.trxSubmitted || session.status === 'processing') && session.status !== 'approved' && session.status !== 'rejected'
  );

  const t = {
    paymentAmount: lang === 'bn' ? 'পরিশোধের পরিমাণ' : 'Payment Amount',
    paymentInfo: lang === 'bn' ? 'পেমেন্টের তথ্য' : 'Payment Info',
    paymentWallet: lang === 'bn' ? 'পেমেন্ট ওয়ালেট' : 'Payment Wallet',
    proceedBtn: lang === 'bn' ? 'পেমেন্ট করতে এগিয়ে যান' : 'Proceed to Payment',
    payTo: lang === 'bn' ? `যাকে পেমেন্ট করবেন - ${method}` : `Pay to - ${method}`,
    copy: lang === 'bn' ? 'কপি করুন' : 'Copy',
    copied: lang === 'bn' ? 'কপি হয়েছে' : 'Copied',
    sendHeading:
      lang === 'bn'
        ? `${method}-এ সেন্ড মানি দিয়ে পাঠান`
        : `Transfer with ${method} using Send Money only`,
    howToPay: lang === 'bn' ? 'কীভাবে পেমেন্ট করবেন' : 'How to pay',
    guideSub:
      lang === 'bn'
        ? 'নিচের ছবিতে প্রবেশের অপশন ও লেনদেন আইডির অবস্থান দেখুন।'
        : 'Follow the real app steps below to complete the transfer.',
    sendMoneyOnlyBadge:
      lang === 'bn' ? 'শুধু সেন্ড মানি (Send Money)' : 'SEND MONEY ONLY',
    step1Title: lang === 'bn' ? 'সেন্ড মানি বেছে নিন' : 'Choose Send Money',
    step2Title: lang === 'bn' ? 'লেনদেন আইডি খুঁজুন' : 'Find the Transaction ID',
    warningRed:
      lang === 'bn'
        ? 'শুধু সেন্ড মানি (Send Money) ব্যবহার করুন। ক্যাশ আউট (Cash Out) বা পেমেন্ট (Payment) নয়।'
        : 'Use Send Money only. Do not use Cash Out or Payment.',
    trxLabel: lang === 'bn' ? 'ট্রানজেকশন আইডি' : 'Transaction ID',
    trxPlaceholder: lang === 'bn' ? 'ট্রানজেকশন আইডি লিখুন' : 'Enter Transaction ID',
    submitBtn: lang === 'bn' ? 'জমা দিন' : 'Submit',
    submittingBtn: lang === 'bn' ? 'জমা হচ্ছে...' : 'Submitting...',
    securePay: lang === 'bn' ? '১০০% নিরাপদ পেমেন্ট' : '100% Secure Payment',
    importantWarn: lang === 'bn' ? 'গুরুত্বপূর্ণ সতর্কতা' : 'Important Warning',
    warnBody:
      lang === 'bn'
        ? `লেনদেন আইডি (Transaction ID / TrxID) ভুল দেবেন না: ${method}-এ ট্রান্সফার সম্পন্ন হলে একটি লেনদেন নম্বর তৈরি হবে। সেটি হুবহু কপি করে এখানে লিখুন, নইলে আপনার পেমেন্টটি মিলিয়ে ব্যালেন্স যোগ করতে পারবে না।`
        : `Do not enter an incorrect Transaction ID (TrxID): After completing the ${method} transfer, copy the exact Transaction ID here so your balance can be verified and credited.`,
    modalTitle: lang === 'bn' ? 'সফলভাবে জমা হয়েছে' : 'Submitted Successfully',
    modalBody:
      lang === 'bn'
        ? 'লেনদেনের তথ্য জমা হয়েছে। টাকা পাওয়া যাচাই করার পর পেমেন্টের ফল জানানো হবে।'
        : 'Your transaction details have been submitted. Payment status will be updated right after verification.',
    ok: lang === 'bn' ? 'ঠিক আছে' : 'OK',
    verifyingTitle:
      lang === 'bn' ? 'পেমেন্টের অবস্থা যাচাই করা হচ্ছে' : 'Verifying payment status',
    verifyingDesc:
      lang === 'bn'
        ? 'পেমেন্টের অবস্থা যাচাই করা হচ্ছে। ইতিমধ্যে টাকা পাঠিয়ে থাকলে আবার পাঠাবেন না।'
        : 'Your payment is being verified. If you already sent money, do not pay again.',
    verifyingBannerText:
      lang === 'bn'
        ? 'লেনদেনের তথ্য জমা হয়েছে। পেমেন্ট এখনো নিশ্চিত হয়নি। আবার টাকা পাঠাবেন না।'
        : 'Transaction submitted. Payment is not confirmed yet. Do not pay again.',
    checkStatus:
      lang === 'bn' ? 'অবস্থা দেখুন / আবার চেষ্টা করুন' : 'Check Status / Refresh',
    approvedTitle: lang === 'bn' ? 'পেমেন্ট সফল হয়েছে!' : 'Payment Completed!',
    approvedDesc:
      lang === 'bn'
        ? 'আপনার ব্যালেন্স ও ডিপোজিট বোনাস সফলভাবে অ্যাকাউন্টে যোগ করা হয়েছে।'
        : 'Your deposit and auto bonus have been credited to your wallet.',
    rejectedTitle: lang === 'bn' ? 'পেমেন্ট বাতিল হয়েছে' : 'Payment Declined',
    backWallet: lang === 'bn' ? 'ওয়ালেটে ফিরে যান' : 'Back to Wallet',
    depositAgain: lang === 'bn' ? 'নতুন ডিপোজিট করুন' : 'New Deposit',
    viewHistory: lang === 'bn' ? 'ডিপোজিট হিস্ট্রি দেখুন' : 'View Deposit History',
    uniqueLinkLabel: lang === 'bn' ? 'ইউনিক লিংক' : 'Unique Link'
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#EEF2F0] flex flex-col items-center justify-center p-6 text-slate-700 gap-3">
        <div
          className="w-10 h-10 rounded-full border-4 border-slate-200 animate-spin"
          style={{ borderTopColor: brandPrimary }}
        />
        <p className="text-sm font-bold">{lang === 'bn' ? 'পেমেন্ট পেজ লোড হচ্ছে...' : 'Loading payment page...'}</p>
      </div>
    );
  }

  if (loadError || !session) {
    return (
      <div className="min-h-screen bg-[#EEF2F0] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-md border border-slate-200/80 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-extrabold text-slate-800">
            {lang === 'bn' ? 'পেমেন্ট লিংক পাওয়া যায়নি' : 'Payment Link Unavailable'}
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            {loadError || 'This unique payment link is invalid or has expired.'}
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('deposit', '#/deposit')}
            className="w-full py-3 rounded-xl text-white font-bold text-sm shadow-sm active:scale-[0.98] transition-all"
            style={{ backgroundColor: '#0B6B58' }}
          >
            {t.depositAgain}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen pb-10 transition-colors ${
        isBkash
          ? 'bg-gradient-to-b from-[#FCECF3] via-[#F7F3F5] to-[#EFEAEF]'
          : 'bg-gradient-to-b from-[#F9ECEA] via-[#F1F3F2] to-[#E6ECE9]'
      } text-slate-900`}
    >
      <div className="max-w-md mx-auto">
        {/* Top Bar: Language Toggle + Live Countdown Timer */}
        <header className="px-4 pt-3.5 pb-2 flex items-center justify-between gap-2 relative">
          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={() => setActiveTab(user.isLoggedIn ? 'deposit' : 'home', user.isLoggedIn ? '#/deposit' : '#/')}
              aria-label="Back"
              className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-700 flex items-center justify-center shadow-2xs active:scale-95"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowLangMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 shadow-2xs active:scale-95"
              >
                <Globe className="w-3.5 h-3.5 text-rose-500" />
                <span>{lang === 'bn' ? 'বাংলা' : 'English'}</span>
                <span className="text-[9px] text-slate-400">⌄</span>
              </button>

              {showLangMenu && (
                <div className="absolute top-10 left-0 z-40 w-28 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setLang('bn');
                      setShowLangMenu(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs font-bold transition-colors ${
                      lang === 'bn' ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    বাংলা
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLang('en');
                      setShowLangMenu(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs font-bold transition-colors ${
                      lang === 'en' ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    English
                  </button>
                </div>
              )}
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-xs font-mono font-bold tabular-nums shadow-2xs ${
              remainingMs < 90_000 && !session.trxSubmitted
                ? 'bg-rose-50 border-rose-200 text-rose-600 animate-pulse'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{session.status === 'approved' ? 'PAID' : formatCountdown(remainingMs)}</span>
          </div>
        </header>

        {/* Payment Amount Header Card */}
        <section className="px-4 pt-1 pb-3">
          <div className="bg-white/95 backdrop-blur-xs rounded-2xl px-4 py-3.5 border border-white shadow-[0_8px_24px_-10px_rgba(15,23,42,0.14)] text-center space-y-2">
            <div className="text-[11.5px] font-bold uppercase tracking-wider text-slate-500">
              {t.paymentAmount}
            </div>
            <div className="inline-flex items-center justify-center gap-2.5">
              <span className="text-[32px] font-display font-black tracking-tight text-slate-900 tabular-nums leading-none">
                BDT {amount.toFixed(2)}
              </span>
              <button
                type="button"
                onClick={() => copyText(amount.toFixed(2), 'amt')}
                aria-label="Copy amount"
                className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all active:scale-90 ${
                  copiedAmt
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-600'
                    : isBkash
                    ? 'bg-[#FCE7F0] border-[#F6BFD5] text-[#D12053]'
                    : 'bg-[#FFF0EC] border-[#FFD0C4] text-[#D93D26]'
                }`}
              >
                {copiedAmt ? <Check className="w-4 h-4 stroke-[2.5]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
              {bonusAmount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold tabular-nums">
                  +৳{bonusAmount.toFixed(2)} {lang === 'bn' ? 'অটো বোনাস' : 'Auto Bonus'}
                </span>
              )}
              <button
                type="button"
                onClick={() => copyText(uniqueShareUrl, 'link')}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-[10px] font-mono font-bold text-slate-600 hover:bg-slate-100 active:scale-95 transition-colors"
                title={uniqueShareUrl}
              >
                <Link2 className="w-3 h-3" />
                <span>{session.orderId}</span>
                {copiedLink ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <span className="text-[9.5px] text-slate-400">· {t.uniqueLinkLabel}</span>
                )}
              </button>
            </div>
          </div>
        </section>

        <main className="px-4 space-y-3.5">
          {/* APPROVED STATE */}
          {session.status === 'approved' && (
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-emerald-200 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-black text-slate-900">{t.approvedTitle}</h2>
                <p className="text-xs text-slate-500 leading-relaxed">{t.approvedDesc}</p>
              </div>
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 p-3 text-xs space-y-1.5 text-left">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Order ID</span>
                  <span className="font-mono font-bold text-slate-800">{session.orderId}</span>
                </div>
                {session.trxId && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-semibold">TrxID</span>
                    <span className="font-mono font-bold text-slate-800">{session.trxId}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">{t.paymentAmount}</span>
                  <span className="font-mono font-black text-emerald-700">
                    ৳{(amount + bonusAmount).toFixed(2)}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setHistoryFilterTab('deposit');
                    setActiveTab('transaction-history', '#/transaction-history');
                  }}
                  className="py-3 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs active:scale-95"
                >
                  {t.viewHistory}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('wallet', '#/wallet')}
                  className="py-3 rounded-xl text-white font-bold text-xs shadow-sm active:scale-95"
                  style={{ backgroundColor: brandPrimary }}
                >
                  {t.backWallet}
                </button>
              </div>
            </div>
          )}

          {/* REJECTED STATE */}
          {session.status === 'rejected' && (
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-rose-200 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-rose-50 text-rose-500 flex items-center justify-center">
                <XCircle className="w-9 h-9" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-black text-slate-900">{t.rejectedTitle}</h2>
                <p className="text-xs text-rose-600 font-semibold">
                  {session.rejectionReason ||
                    (lang === 'bn'
                      ? 'লেনদেন আইডি মেলেনি। সঠিক তথ্য দিয়ে নতুন ডিপোজিট করুন।'
                      : 'Transaction ID could not be verified.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('deposit', '#/deposit')}
                className="w-full py-3.5 rounded-xl text-white font-bold text-sm shadow-sm active:scale-[0.98]"
                style={{ backgroundColor: brandPrimary }}
              >
                {t.depositAgain}
              </button>
            </div>
          )}

          {/* VERIFYING CENTERED STATE (matching video 00:22-00:23 when user closes success modal) */}
          {isVerifying && !showDetailsUnderBanner && (
            <div className="bg-white rounded-3xl px-5 py-10 shadow-sm border border-slate-200/80 text-center space-y-4">
              <div
                className="w-14 h-14 mx-auto rounded-full border-4 border-slate-100 animate-spin"
                style={{ borderTopColor: brandPrimary }}
              />
              <div className="space-y-1.5">
                <h2 className="text-xl font-black text-slate-900">{t.verifyingTitle}</h2>
                <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                  {t.verifyingDesc}
                </p>
                {session.trxId && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-[11px] font-mono font-bold text-slate-700 mt-1">
                    <span>TrxID:</span>
                    <span>{session.trxId}</span>
                  </div>
                )}
              </div>
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={checkingStatus}
                  onClick={() => {
                    fetchSession(false);
                    setShowDetailsUnderBanner(true);
                  }}
                  className="w-full py-3.5 rounded-xl text-white font-bold text-sm shadow-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70"
                  style={{ backgroundColor: brandPrimary }}
                >
                  <RefreshCw className={`w-4 h-4 ${checkingStatus ? 'animate-spin' : ''}`} />
                  <span>{t.checkStatus}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('wallet', '#/wallet')}
                  className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs hover:bg-slate-200/70"
                >
                  {t.backWallet}
                </button>
              </div>
            </div>
          )}

          {/* VERIFYING TOP BANNER (matching video 00:24-00:31 when details are also visible below) */}
          {isVerifying && showDetailsUnderBanner && (
            <div className="bg-white rounded-2xl p-3.5 shadow-xs border border-slate-200 space-y-2.5">
              <p className="text-xs font-bold text-slate-700 leading-relaxed">
                {t.verifyingBannerText}
              </p>
              <button
                type="button"
                disabled={checkingStatus}
                onClick={() => fetchSession(false)}
                className="w-full py-2.5 rounded-xl text-white font-bold text-xs shadow-xs active:scale-[0.98] flex items-center justify-center gap-1.5"
                style={{ backgroundColor: brandPrimary }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
                <span>{t.checkStatus}</span>
              </button>
            </div>
          )}

          {/* STEP 1: Confirm Payment Wallet (matching video 00:00-00:03) */}
          {session.status === 'pending' && !session.trxSubmitted && step === 'confirm' && (
            <div className="bg-white rounded-3xl p-5 shadow-md border border-slate-200/80 space-y-4">
              <h2 className="text-[19px] font-black text-slate-900">{t.paymentInfo}</h2>

              <div className="rounded-2xl p-3.5 bg-slate-50 border border-slate-200 flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-white border border-slate-100 flex items-center justify-center flex-shrink-0 shadow-2xs p-0.5">
                  <img
                    src={brandLogo}
                    alt={method}
                    className="w-full h-full object-contain rounded-lg"
                    draggable={false}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-500">{t.paymentWallet}</div>
                  <div
                    className="text-lg font-black leading-tight"
                    style={{ color: isBkash ? '#D12053' : '#0B6B58' }}
                  >
                    {method}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={isExpired}
                onClick={() => setStep('instructions')}
                className="w-full py-3.5 rounded-xl text-white font-extrabold text-[15px] shadow-md active:scale-[0.98] transition-all disabled:opacity-50"
                style={{ backgroundColor: brandPrimary }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = brandPrimaryHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = brandPrimary;
                }}
              >
                {isExpired
                  ? lang === 'bn'
                    ? 'সময় শেষ — নতুন অর্ডার দিন'
                    : 'Expired — Create New Order'
                  : t.proceedBtn}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                <span>{t.securePay}</span>
              </div>
            </div>
          )}

          {/* STEP 2: Full Send Money Instructions + TrxID Submit (matching video 00:04-00:20) */}
          {session.status !== 'approved' &&
            session.status !== 'rejected' &&
            ((step === 'instructions' && !isVerifying) || (isVerifying && showDetailsUnderBanner)) && (
              <div className="bg-white rounded-3xl p-4 shadow-md border border-slate-200/80 space-y-3.5">
                {/* Pay To Number Box */}
                <div className="rounded-2xl p-3 bg-slate-50/90 border border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl overflow-hidden bg-white border border-slate-100 flex items-center justify-center flex-shrink-0 p-0.5">
                      <img
                        src={brandLogo}
                        alt={method}
                        className="w-full h-full object-contain rounded-lg"
                        draggable={false}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-slate-500 truncate">
                        {t.payTo}
                      </div>
                      <div
                        className="text-[19px] font-black font-mono tracking-tight tabular-nums leading-tight"
                        style={{ color: isBkash ? '#C81054' : '#C92D1E' }}
                      >
                        {payNumber}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(payNumber, 'num')}
                    className={`px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 flex-shrink-0 active:scale-95 transition-all ${
                      copiedNum
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                        : isBkash
                        ? 'bg-[#FDF2F6] border-[#F4C4D7] text-[#C81054]'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {copiedNum ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{t.copied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t.copy}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Guide Header */}
                <div className="flex items-start justify-between gap-2 pt-0.5">
                  <div className="min-w-0">
                    <h3
                      className="text-[15.5px] font-black leading-snug"
                      style={{ color: isBkash ? '#C81054' : '#B92418' }}
                    >
                      {t.sendHeading}
                    </h3>
                    <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                      {method} → {method}
                    </div>
                    <p className="text-[11.5px] text-slate-600 mt-0.5 leading-snug">{t.guideSub}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowHowToModal(true)}
                    className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-bold flex items-center gap-0.5 flex-shrink-0 active:scale-95 ${
                      isBkash
                        ? 'bg-[#FDF2F6] border-[#F4C4D7] text-[#C81054]'
                        : 'bg-[#FFF5F2] border-[#FFD3C7] text-[#B92418]'
                    }`}
                  >
                    <span className="whitespace-nowrap">{t.howToPay}</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>

                {/* Send Money Only Guide Card */}
                <div className={`rounded-2xl p-3 border space-y-2.5 ${brandAccentBg}`}>
                  <div className="flex items-center justify-center">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black ${brandPillBg}`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t.sendMoneyOnlyBadge}</span>
                    </span>
                  </div>

                  {!isBkash ? (
                    /* Nagad Real Uploaded Screenshots Guide */
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="bg-white rounded-xl border border-[#FFD8CC] overflow-hidden flex flex-col">
                        <div className="aspect-[4/3] bg-white p-1 flex items-center justify-center overflow-hidden">
                          <img
                            src={NAGAD_STEP1_IMG}
                            alt="Nagad Send Money"
                            className="w-full h-full object-contain"
                            draggable={false}
                          />
                        </div>
                        <div className="px-2 py-1.5 border-t border-slate-100 flex items-center gap-1.5">
                          <span className="w-4 h-4 rounded-full bg-[#E63922] text-white text-[9.5px] font-black flex items-center justify-center flex-shrink-0">
                            1
                          </span>
                          <span className="text-[10.5px] font-extrabold text-[#B92418] truncate">
                            {t.step1Title}
                          </span>
                        </div>
                      </div>

                      <div className="bg-white rounded-xl border border-[#FFD8CC] overflow-hidden flex flex-col">
                        <div className="aspect-[4/3] bg-white p-1 flex items-center justify-center overflow-hidden">
                          <img
                            src={NAGAD_STEP2_IMG}
                            alt="Nagad Transaction ID"
                            className="w-full h-full object-contain"
                            draggable={false}
                          />
                        </div>
                        <div className="px-2 py-1.5 border-t border-slate-100 flex items-center gap-1.5">
                          <span className="w-4 h-4 rounded-full bg-[#E63922] text-white text-[9.5px] font-black flex items-center justify-center flex-shrink-0">
                            2
                          </span>
                          <span className="text-[10.5px] font-extrabold text-[#B92418] truncate">
                            {t.step2Title}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* bKash Clean Send Money Guide Cards */
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="bg-white rounded-xl border border-[#F6C4D8] overflow-hidden flex flex-col">
                        <div className="aspect-[4/3] bg-gradient-to-br from-[#FFF4F8] to-[#FCE3EE] p-2.5 flex flex-col items-center justify-center text-center gap-1.5">
                          <div className="w-10 h-10 rounded-xl bg-[#E2136E] text-white flex items-center justify-center shadow-sm">
                            <Send className="w-5 h-5" />
                          </div>
                          <div className="text-[11px] font-black text-[#B8104E]">
                            {lang === 'bn' ? 'সেন্ড মানি (Send Money)' : 'Send Money'}
                          </div>
                          <div className="text-[9.5px] font-semibold text-slate-600 leading-tight">
                            {lang === 'bn' ? 'bKash অ্যাপ অথবা *247#' : 'bKash App or *247#'}
                          </div>
                        </div>
                        <div className="px-2 py-1.5 border-t border-slate-100 flex items-center gap-1.5">
                          <span className="w-4 h-4 rounded-full bg-[#E2136E] text-white text-[9.5px] font-black flex items-center justify-center flex-shrink-0">
                            1
                          </span>
                          <span className="text-[10.5px] font-extrabold text-[#B8104E] truncate">
                            {t.step1Title}
                          </span>
                        </div>
                      </div>

                      <div className="bg-white rounded-xl border border-[#F6C4D8] overflow-hidden flex flex-col">
                        <div className="aspect-[4/3] bg-gradient-to-br from-[#FFF4F8] to-[#FCE3EE] p-2.5 flex flex-col items-center justify-center text-center gap-1">
                          <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                            <CheckCircle2 className="w-5 h-5" />
                          </div>
                          <div className="text-[10px] font-bold text-slate-600">
                            {lang === 'bn' ? 'সেন্ড মানি সফল' : 'Send Money Successful'}
                          </div>
                          <div className="px-2 py-0.5 rounded bg-white border border-[#F4C4D7] text-[9.5px] font-mono font-black text-[#B8104E]">
                            TrxID: 9AB4X...
                          </div>
                        </div>
                        <div className="px-2 py-1.5 border-t border-slate-100 flex items-center gap-1.5">
                          <span className="w-4 h-4 rounded-full bg-[#E2136E] text-white text-[9.5px] font-black flex items-center justify-center flex-shrink-0">
                            2
                          </span>
                          <span className="text-[10.5px] font-extrabold text-[#B8104E] truncate">
                            {t.step2Title}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Red Warning Pill */}
                  <div className="px-3 py-2 rounded-xl bg-white border border-rose-200 flex items-start gap-2 text-[11px] font-bold text-rose-700 leading-snug">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-500" />
                    <span>{t.warningRed}</span>
                  </div>
                </div>

                {/* Transaction ID Input Form (Hidden once submitted) */}
                {!isVerifying && (
                  <form onSubmit={handleSubmitTrx} className="space-y-3 pt-0.5">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="trx-id-input"
                        className="block text-[12.5px] font-extrabold text-slate-800"
                      >
                        {t.trxLabel}
                      </label>
                      <input
                        id="trx-id-input"
                        type="text"
                        autoComplete="off"
                        value={trxInput}
                        onChange={(e) => setTrxInput(e.target.value.toUpperCase())}
                        placeholder={t.trxPlaceholder}
                        className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-300 text-sm font-mono font-bold text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-500"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || isExpired}
                      className="w-full py-3.5 rounded-xl text-white font-extrabold text-[15px] shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-55"
                      style={{ backgroundColor: brandPrimary }}
                    >
                      <CheckCircle2 className="w-4.5 h-4.5" />
                      <span>{submitting ? t.submittingBtn : t.submitBtn}</span>
                    </button>

                    <div className="flex items-center justify-center gap-1.5 text-[11.5px] font-bold text-emerald-700">
                      <ShieldCheck className="w-4 h-4" />
                      <span>{t.securePay}</span>
                    </div>
                  </form>
                )}

                {/* Important Warning Box */}
                <div className="rounded-2xl p-3 bg-amber-50/90 border border-amber-300/80 space-y-1">
                  <div className="text-[12px] font-black text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <span>{t.importantWarn}</span>
                  </div>
                  <p className="text-[11px] font-medium text-amber-900/85 leading-relaxed">
                    {t.warnBody}
                  </p>
                </div>
              </div>
            )}
        </main>
      </div>

      {/* Success Submitted Modal (matching video 00:21) */}
      {showSubmittedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-slate-900/60 backdrop-blur-[2px]">
          <div className="w-full max-w-xs bg-white rounded-3xl p-6 text-center shadow-2xl space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-black text-slate-900">{t.modalTitle}</h3>
            <p className="text-xs font-medium text-slate-600 leading-relaxed">{t.modalBody}</p>
            <button
              type="button"
              onClick={() => setShowSubmittedModal(false)}
              className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-blue-600 font-black text-sm active:scale-95 transition-all"
            >
              {t.ok}
            </button>
          </div>
        </div>
      )}

      {/* How To Pay Guide Modal */}
      {showHowToModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[2px]">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl space-y-3.5 text-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black flex items-center gap-1.5">
                <HelpCircle className="w-4.5 h-4.5" style={{ color: brandPrimary }} />
                <span>{t.howToPay} ({method})</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowHowToModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2 text-xs font-medium text-slate-600 leading-relaxed list-decimal pl-4">
              <li>
                {lang === 'bn'
                  ? `উপরের কপি বাটনে ট্যাপ করে ${method} নাম্বার (${payNumber}) কপি করুন।`
                  : `Tap Copy above to copy the ${method} number (${payNumber}).`}
              </li>
              <li>
                {lang === 'bn'
                  ? `আপনার ${method} অ্যাপ খুলে "সেন্ড মানি (Send Money)" অপশনটি বেছে নিন।`
                  : `Open your ${method} app and choose "Send Money".`}
              </li>
              <li>
                {lang === 'bn'
                  ? `সঠিক পরিমাণ BDT ${amount.toFixed(2)} পাঠিয়ে দিন (ক্যাশ আউট করবেন না)।`
                  : `Send exact amount BDT ${amount.toFixed(2)} (do not Cash Out).`}
              </li>
              <li>
                {lang === 'bn'
                  ? 'সফল মেসেজ থেকে ট্রানজেকশন আইডি (TrxID) কপি করে নিচের ঘরে দিয়ে জমা দিন।'
                  : 'Copy the Transaction ID (TrxID) from the confirmation screen and submit it below.'}
              </li>
            </ol>
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-600">
              <Smartphone className="w-4 h-4 flex-shrink-0 text-slate-500" />
              <span>
                {lang === 'bn'
                  ? `পেমেন্ট নাম্বার: ${payNumber} (${method} Send Money)`
                  : `Pay Number: ${payNumber} (${method} Send Money)`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowHowToModal(false)}
              className="w-full py-2.5 rounded-xl text-white font-bold text-xs"
              style={{ backgroundColor: brandPrimary }}
            >
              {t.ok}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
