import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileText,
  Headphones,
  Plus,
  RefreshCw,
  Wallet as WalletIcon,
  Mail,
  ShieldCheck,
  ThumbsUp,
  X
} from 'lucide-react';
import { useApp, getLocalDateStr } from '../context/AppContext';
import { BkashLogo, NagadLogo } from '../components/PaymentLogos';
import { connectGmailWithPopup } from '../lib/firebase';
import { WithdrawalSuccessModal } from '../components/WithdrawalStatusModals';

type EWalletBrand = 'bKash' | 'Nagad' | 'Rocket' | 'Upay';

interface SavedEWallet {
  id: string;
  type: EWalletBrand;
  number: string;
  accountName?: string;
}

const EWALLET_OPTIONS: Array<{ value: EWalletBrand; label: string }> = [
  { value: 'bKash', label: 'BKASH' },
  { value: 'Nagad', label: 'NAGAD' },
  { value: 'Rocket', label: 'ROCKET' },
  { value: 'Upay', label: 'UPAY' }
];

function maskAccountNumber(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '—';
  if (s.length <= 6) return s;
  return `${s.slice(0, 3)}****${s.slice(-3)}`;
}

function maskUsdtAddress(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.length <= 12) return s;
  return `${s.slice(0, 6)}••••${s.slice(-6)}`;
}

const TetherSvgIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
    <circle cx="16" cy="16" r="15" fill="#26A17B" />
    <path
      d="M17.922 17.383v-.002c-.11.008-.677.042-1.942.042-1.01 0-1.721-.03-1.971-.042v.003c-3.888-.171-6.79-.848-6.79-1.658 0-.809 2.902-1.486 6.79-1.66v2.644c.254.018.982.061 1.988.061 1.207 0 1.812-.05 1.925-.06v-2.643c3.88.173 6.775.85 6.775 1.658 0 .81-2.895 1.485-6.775 1.657zm0-3.59v-2.366h5.414V7.819H8.595v3.608h5.414v2.365c-4.4.202-7.709 1.074-7.709 2.118 0 1.044 3.309 1.915 7.709 2.118v7.582h3.913v-7.584c4.393-.202 7.694-1.073 7.694-2.116 0-1.043-3.301-1.914-7.694-2.117z"
      fill="#fff"
    />
  </svg>
);

const EWalletBrandBadge: React.FC<{ type: EWalletBrand }> = ({ type }) => {
  if (type === 'bKash') return <BkashLogo size="sm" showText={false} />;
  if (type === 'Nagad') return <NagadLogo size="sm" showText={false} />;
  return (
    <span className="px-2 py-1 rounded-lg bg-gradient-to-r from-[#13131C] to-[#311016] text-white font-black text-[10px] uppercase">
      {type}
    </span>
  );
};

export const Withdraw: React.FC = () => {
  const {
    user,
    withdrawRequests,
    usdtBindRequests,
    adminSettings,
    withdraw,
    urgeWithdrawOrder,
    bindWallet,
    verifyUserGmail,
    goBack,
    setActiveTab,
    showToast
  } = useApp();

  const [showGmailVerifyModal, setShowGmailVerifyModal] = useState(false);
  const [gmailInput, setGmailInput] = useState('');
  const [gmailBusy, setGmailBusy] = useState(false);
  const [gmailError, setGmailError] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [urgingId, setUrgingId] = useState<string | null>(null);

  const [view, setView] = useState<'main' | 'methods' | 'add_ewallet'>('main');
  const [methodTab, setMethodTab] = useState<'ewallet' | 'usdt'>('ewallet');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Saved E-Wallets merged cleanly from boundWallets + legacy boundBkash/boundNagad (max 2 per user)
  const savedWallets: SavedEWallet[] = useMemo(() => {
    const list: SavedEWallet[] = [];
    const seen = new Set<string>();
    const addUnique = (w: SavedEWallet) => {
      const key = w.number.replace(/\D/g, '');
      if (!key || seen.has(key) || list.length >= 2) return;
      seen.add(key);
      list.push(w);
    };
    if (Array.isArray(user.boundWallets)) {
      user.boundWallets
        .filter((w) => w.type === 'bKash' || w.type === 'Nagad' || w.type === 'Rocket' || w.type === 'Upay')
        .forEach((w) =>
          addUnique({
            id: w.id,
            type: w.type as EWalletBrand,
            number: w.number,
            accountName: w.accountName || ''
          })
        );
    }
    if (user.boundNagad) {
      addUnique({
        id: `legacy_nagad_${user.boundNagad}`,
        type: 'Nagad',
        number: user.boundNagad,
        accountName: ''
      });
    }
    if (user.boundBkash) {
      addUnique({
        id: `legacy_bkash_${user.boundBkash}`,
        type: 'bKash',
        number: user.boundBkash,
        accountName: ''
      });
    }
    return list.slice(0, 2);
  }, [user.boundWallets, user.boundBkash, user.boundNagad]);

  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  useEffect(() => {
    if (savedWallets.length === 0) {
      setSelectedWalletId('');
      return;
    }
    if (!savedWallets.some((w) => w.id === selectedWalletId)) {
      setSelectedWalletId(savedWallets[0].id);
    }
  }, [savedWallets, selectedWalletId]);

  const selectedWallet = useMemo(
    () => savedWallets.find((w) => w.id === selectedWalletId) || savedWallets[0] || null,
    [savedWallets, selectedWalletId]
  );

  // Amounts
  const [bdtInput, setBdtInput] = useState<string>('');
  const [usdtInput, setUsdtInput] = useState<string>('');

  // Add E-Wallet form state (Full name ALWAYS starts blank, never pre-filled)
  const [newType, setNewType] = useState<EWalletBrand | ''>('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerDraft, setPickerDraft] = useState<EWalletBrand>('bKash');
  const [fullNameInput, setFullNameInput] = useState<string>('');
  const [accountInput, setAccountInput] = useState<string>('');
  const [isSavingWallet, setIsSavingWallet] = useState(false);

  const myLatestUsdtBind = useMemo(() => {
    const list = (usdtBindRequests || [])
      .filter((r) => r.userId === user.id || (user.uid && r.uid === user.uid))
      .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
    return list[0] || null;
  }, [usdtBindRequests, user.id, user.uid]);

  // Derived financial constraints
  const isDemoUser = Boolean(user.isDemo);
  const lockedAmt = Math.max(0, Number(user.lockedBalance || 0));
  const totalBalance = Math.max(0, Number(user.balance || 0));
  const withdrawableAmt = Math.max(0, +(totalBalance - lockedAmt).toFixed(2));
  const remainingTurnover = Math.max(0, +((user.turnoverRequired || 0) - (user.turnoverCompleted || 0)).toFixed(2));
  const effectiveRemainingTurnover = isDemoUser ? 0 : remainingTurnover;
  const withdrawDisabled = adminSettings.withdrawEnabled === false;

  const usdtRate = Math.max(80, Number(adminSettings.usdtRateBdt || 120));
  const minEwallet = Math.max(300, Number(adminSettings.minWithdraw) || 300);
  const maxEwallet = 50000;
  const minUsdtBdt = +(10 * usdtRate).toFixed(2);
  const maxUsdtBdt = +(50000 * usdtRate).toFixed(2);

  const rangeMin = methodTab === 'usdt' ? minUsdtBdt : minEwallet;
  const rangeMax = methodTab === 'usdt' ? maxUsdtBdt : maxEwallet;

  const myWithdraws = useMemo(() => {
    return (withdrawRequests || [])
      .filter((w) => w.userId === user.id || (user.uid && w.userId === user.uid))
      .sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
  }, [withdrawRequests, user.id, user.uid]);

  const tzOffset =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;
  const todayStr = getLocalDateStr(new Date(), tzOffset);
  const todayWithdrawCount = useMemo(() => {
    return myWithdraws.filter((w) => {
      if (w.status === 'rejected') return false;
      if (w.createdAtMs) {
        return getLocalDateStr(new Date(w.createdAtMs), tzOffset) === todayStr;
      }
      return String(w.time || '').includes(todayStr);
    }).length;
  }, [myWithdraws, todayStr, tzOffset]);
  const remainingDailyTimes = Math.max(0, 3 - todayWithdrawCount);

  const parsedBdt = Number(bdtInput) || 0;
  const parsedUsdt = Number(usdtInput) || 0;

  // Live inline error message
  const inlineError = useMemo(() => {
    if (!bdtInput.trim() && !usdtInput.trim()) return '';
    if (withdrawDisabled) return 'Withdrawals are currently paused by Administrator';
    if (effectiveRemainingTurnover > 0) return 'Insufficient turnover';
    if (parsedBdt <= 0) return 'Please enter a valid amount';
    if (parsedBdt > withdrawableAmt) return 'Insufficient withdrawable balance';
    if (parsedBdt < rangeMin) {
      return methodTab === 'usdt'
        ? `Minimum USDT withdrawal is 10 USDT (৳${rangeMin.toLocaleString()})`
        : `Minimum withdrawal is ৳${rangeMin.toLocaleString()}`;
    }
    if (parsedBdt > rangeMax) {
      return `Maximum withdrawal is ৳${rangeMax.toLocaleString()}`;
    }
    return '';
  }, [
    bdtInput,
    usdtInput,
    withdrawDisabled,
    effectiveRemainingTurnover,
    parsedBdt,
    withdrawableAmt,
    rangeMin,
    rangeMax,
    methodTab
  ]);

  const canSubmit =
    (isDemoUser || Boolean(user.gmailVerified)) &&
    !withdrawDisabled &&
    effectiveRemainingTurnover <= 0 &&
    parsedBdt >= rangeMin &&
    parsedBdt <= rangeMax &&
    parsedBdt <= withdrawableAmt &&
    (isDemoUser || (methodTab === 'ewallet' ? Boolean(selectedWallet) : Boolean(user.boundUsdt)));

  const handleRefreshBalance = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 550);
    showToast(`Available balance: ৳${withdrawableAmt.toFixed(2)}`);
  };

  const handleBdtChange = (val: string) => {
    const cleaned = val.replace(/[^0-9.]/g, '');
    setBdtInput(cleaned);
    const num = Number(cleaned);
    if (!cleaned || isNaN(num) || num <= 0) {
      setUsdtInput('');
    } else {
      setUsdtInput((num / usdtRate).toFixed(2));
    }
  };

  const handleUsdtChange = (val: string) => {
    const cleaned = val.replace(/[^0-9.]/g, '');
    setUsdtInput(cleaned);
    const num = Number(cleaned);
    if (!cleaned || isNaN(num) || num <= 0) {
      setBdtInput('');
    } else {
      setBdtInput((num * usdtRate).toFixed(2));
    }
  };

  const handleAllClick = () => {
    const capped = Math.min(rangeMax, withdrawableAmt);
    if (capped <= 0) {
      setBdtInput('0');
      setUsdtInput('0');
      showToast('No withdrawable balance available');
      return;
    }
    const fixedStr = capped.toFixed(2);
    setBdtInput(fixedStr);
    setUsdtInput((capped / usdtRate).toFixed(2));
  };

  const handleConnectGmailPopup = async () => {
    if (gmailBusy) return;
    setGmailBusy(true);
    setGmailError('');
    try {
      const popupRes = await connectGmailWithPopup();
      if (popupRes?.email) {
        const res = await verifyUserGmail(popupRes.email);
        if (res.success) {
          setShowGmailVerifyModal(false);
          setGmailInput('');
        } else {
          setGmailError(res.message);
        }
      } else {
        setGmailError(popupRes?.message || 'Enter your @gmail.com address below to verify.');
      }
    } catch {
      setGmailError('Enter your @gmail.com address below to verify.');
    } finally {
      setGmailBusy(false);
    }
  };

  const handleManualGmailVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gmailBusy) return;
    setGmailBusy(true);
    setGmailError('');
    try {
      const res = await verifyUserGmail(gmailInput);
      if (res.success) {
        setShowGmailVerifyModal(false);
        setGmailInput('');
      } else {
        setGmailError(res.message);
      }
    } finally {
      setGmailBusy(false);
    }
  };

  const handleWithdrawSubmit = () => {
    if (!isDemoUser && !user.gmailVerified) {
      showToast('ID Gmail verification is required before withdrawing!');
      setShowGmailVerifyModal(true);
      return;
    }
    if (withdrawDisabled) {
      showToast('Withdrawals are currently paused by Administrator.');
      return;
    }
    if (!isDemoUser && methodTab === 'ewallet' && !selectedWallet) {
      showToast('Please add and select an E-Wallet account first.');
      setView('methods');
      return;
    }
    if (!isDemoUser && methodTab === 'usdt' && !user.boundUsdt) {
      showToast('Submit your USDT address for verification in Customer Service.');
      setActiveTab('customer-service', '#/customer-service?topic=add_usdt');
      return;
    }
    if (effectiveRemainingTurnover > 0) {
      showToast(`Need to bet ৳${effectiveRemainingTurnover.toFixed(2)} more to withdraw!`);
      return;
    }
    if (parsedBdt < rangeMin || parsedBdt > rangeMax) {
      showToast(`Amount must be between ৳${rangeMin.toLocaleString()} and ৳${rangeMax.toLocaleString()}`);
      return;
    }
    if (parsedBdt > withdrawableAmt) {
      showToast('Insufficient withdrawable balance');
      return;
    }

    const res =
      methodTab === 'ewallet'
        ? withdraw(parsedBdt, selectedWallet?.type || 'bKash', undefined, {
            accountNumber: selectedWallet?.number || user.phone || '01700000000',
            accountName: selectedWallet?.accountName || user.nickname || 'Demo User',
            channel: selectedWallet?.type || 'bKash'
          })
        : withdraw(parsedBdt, 'USDT', undefined, {
            accountNumber: user.boundUsdt || 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
            usdAmount: parsedUsdt > 0 ? parsedUsdt : +(parsedBdt / usdtRate).toFixed(2),
            network: user.usdtNetwork || 'TRC20',
            channel: 'USDT'
          });

    if (res.success) {
      setBdtInput('');
      setUsdtInput('');
      setShowSuccessModal(true);
    } else {
      showToast(res.message);
    }
  };

  const handleSaveNewWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newType) {
      showToast('Please choose an E-Wallet type');
      return;
    }
    if (!fullNameInput.trim()) {
      showToast('Please enter full name');
      return;
    }
    const cleanDigits = accountInput.replace(/\D/g, '');
    if (cleanDigits.length < 10 || cleanDigits.length > 16) {
      showToast('Please enter a valid E-Wallet account number');
      return;
    }
    setIsSavingWallet(true);
    try {
      const res = await bindWallet(newType, cleanDigits, undefined, fullNameInput.trim());
      if (res.success) {
        setFullNameInput('');
        setAccountInput('');
        setNewType('');
        setView('methods');
      } else {
        showToast(res.message);
      }
    } finally {
      setIsSavingWallet(false);
    }
  };

  const copyText = (txt: string, label: string) => {
    try {
      navigator.clipboard.writeText(txt);
      showToast(`${label} copied!`);
    } catch {
      showToast(txt);
    }
  };

  const scrollToHistory = () => {
    const el = document.getElementById('withdrawal-history-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // ==================== SUB-VIEW 2: E-WALLET PAYMENT METHOD LIST ====================
  if (view === 'methods') {
    return (
      <div className="min-h-screen dw-ambient-canvas text-white pb-28">
        <div className="sticky top-0 z-30 h-14 dw-hero-vault backdrop-blur-md px-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setView('main')}
            aria-label="Back"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/[0.08] text-zinc-200 hover:text-violet-300 active:scale-95 transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold font-display text-white truncate">E-Wallet Payment Method</h1>
          <div className="w-11" />
        </div>

        <div className="max-w-3xl mx-auto p-4 space-y-3">
          {savedWallets.length === 0 ? (
            <div className="dw-glass-card rounded-2xl border-dashed border-violet-400/35 p-8 text-center space-y-2">
              <WalletIcon className="w-8 h-8 text-violet-300 mx-auto" />
              <div className="text-sm font-bold text-white">No E-Wallet added yet</div>
              <div className="text-xs text-zinc-400">Tap below to add bKash or Nagad.</div>
            </div>
          ) : (
            savedWallets.map((w) => {
              const isSelected = selectedWallet?.id === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setSelectedWalletId(w.id);
                    setView('main');
                  }}
                  className={`w-full text-left rounded-2xl p-4 border transition-all flex items-center justify-between gap-3 active:scale-[0.99] ${
                    isSelected
                      ? 'dw-glass-accent border-violet-400/70 ring-1 ring-violet-500/30'
                      : 'dw-glass-card hover:border-violet-400/40'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <EWalletBrandBadge type={w.type} />
                      <span className="font-black text-sm text-zinc-100 uppercase tracking-wide">
                        {w.type.toUpperCase()}
                      </span>
                    </div>
                    {w.accountName && (
                      <div className="text-xs font-semibold text-zinc-400 truncate">
                        {w.accountName}
                      </div>
                    )}
                    <div className="text-xs font-mono font-bold text-zinc-400 tabular-nums">
                      {maskAccountNumber(w.number)}
                    </div>
                  </div>

                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center border-2 transition-all flex-shrink-0 ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#13131C] to-[#311016] border-cyan-600 text-white'
                        : 'border-white/[0.14] bg-[#0D0D12]'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Sticky bottom Add payment method / Max 2 Limit */}
        <div className="fixed bottom-0 left-0 right-0 z-40 p-3 bg-[#07060D]/95 backdrop-blur-md border-t border-white/[0.08]">
          <div className="max-w-3xl mx-auto">
            {savedWallets.length >= 2 ? (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('customer-service', '#/customer-service?topic=ewallet_info');
                }}
                className="w-full h-12 rounded-xl dw-btn-obsidian text-zinc-100 font-bold text-xs"
              >
                Max 2 Wallets Reached — Modify via Customer Service
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFullNameInput('');
                  setAccountInput('');
                  setNewType('');
                  setPickerDraft('bKash');
                  setView('add_ewallet');
                }}
                className="w-full h-12 rounded-xl dw-btn-primary text-white font-bold text-sm"
              >
                Add payment method ({savedWallets.length}/2)
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== SUB-VIEW 3: ADD E-WALLET ====================
  if (view === 'add_ewallet') {
    const canSaveWallet = Boolean(newType && fullNameInput.trim() && accountInput.replace(/\D/g, '').length >= 10);
    return (
      <div className="min-h-screen dw-ambient-canvas text-white pb-28">
        <div className="sticky top-0 z-30 h-14 dw-hero-vault backdrop-blur-md px-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setView('methods')}
            aria-label="Back"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/[0.08] text-zinc-200 hover:text-violet-300 active:scale-95 transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold font-display text-white truncate">E-Wallet Payment Method</h1>
          <div className="w-11" />
        </div>

        <form onSubmit={handleSaveNewWallet} className="max-w-3xl mx-auto p-4 space-y-5">
          <div className="flex items-center gap-2.5 pt-1">
            <div className="w-9 h-9 rounded-xl dw-btn-primary text-white flex items-center justify-center">
              <WalletIcon className="w-4 h-4" />
            </div>
            <span className="text-base font-bold font-display text-white">E-Wallet</span>
          </div>

          <div className="space-y-4 dw-glass-card rounded-2xl p-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Choose type</label>
              <button
                type="button"
                onClick={() => {
                  setPickerDraft(newType || 'bKash');
                  setPickerOpen(true);
                }}
                className="w-full h-12 rounded-xl bg-[#090811] border border-white/[0.1] px-3.5 flex items-center justify-between text-sm hover:border-violet-400/50 transition-colors"
              >
                <span className={newType ? 'font-bold text-white uppercase' : 'text-zinc-500 font-medium'}>
                  {newType ? EWALLET_OPTIONS.find((o) => o.value === newType)?.label || newType : 'Please choose'}
                </span>
                <ChevronDown className="w-4 h-4 text-zinc-400" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Full name</label>
              <input
                type="text"
                value={fullNameInput}
                onChange={(e) => setFullNameInput(e.target.value)}
                placeholder="Enter full account holder name"
                className="w-full h-12 rounded-xl bg-[#090811] border border-white/[0.1] px-3.5 text-sm font-semibold text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-400/60"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Account</label>
              <input
                type="tel"
                inputMode="numeric"
                value={accountInput}
                onChange={(e) => setAccountInput(e.target.value.replace(/\D/g, '').slice(0, 16))}
                placeholder="Please enter Account"
                className="w-full h-12 rounded-xl bg-[#090811] border border-white/[0.1] px-3.5 text-sm font-semibold text-white placeholder-zinc-500 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-400/60"
                required
              />
            </div>
          </div>

          <div className="fixed bottom-0 left-0 right-0 z-40 p-3 bg-[#07060D]/95 backdrop-blur-md border-t border-white/[0.08]">
            <div className="max-w-3xl mx-auto">
              <button
                type="submit"
                disabled={!canSaveWallet || isSavingWallet}
                className={`w-full h-12 rounded-xl font-bold text-sm transition-all ${
                  canSaveWallet && !isSavingWallet
                    ? 'dw-btn-primary text-white'
                    : 'bg-[#181622] border border-white/[0.08] text-zinc-500 cursor-not-allowed'
                }`}
              >
                {isSavingWallet ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </form>

        {/* Choose Type Bottom Picker Drawer */}
        {pickerOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs">
            <div className="w-full max-w-lg bg-[#0D0D12] rounded-t-3xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-150">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="text-sm font-semibold text-zinc-400 hover:text-slate-800 min-h-[36px] px-2"
                >
                  Cancel
                </button>
                <span className="text-xs font-bold text-slate-400">Select E-Wallet</span>
                <button
                  type="button"
                  onClick={() => {
                    setNewType(pickerDraft);
                    setPickerOpen(false);
                  }}
                  className="text-sm font-black text-violet-400 hover:text-violet-300 min-h-[36px] px-2"
                >
                  Confirm
                </button>
              </div>
              <div className="py-3 divide-y divide-white/[0.06]">
                {EWALLET_OPTIONS.map((opt) => {
                  const active = pickerDraft === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPickerDraft(opt.value)}
                      className={`w-full py-3.5 text-center transition-colors flex items-center justify-center gap-2 ${
                        active
                          ? 'bg-violet-500/15 text-zinc-100 font-black text-base'
                          : 'text-slate-400 font-semibold text-sm hover:text-slate-700'
                      }`}
                    >
                      <EWalletBrandBadge type={opt.value} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== MAIN VIEW: WITHDRAW ====================
  return (
    <div className="min-h-screen dw-ambient-canvas text-white pb-24">
      {/* Top Bar (Pic 3 & 4) */}
      <div className="sticky top-0 z-30 h-14 bg-[#120D10]/95 backdrop-blur-md border-b border-white/[0.06] px-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => goBack('account')}
          aria-label="Back"
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-white/[0.08] text-zinc-100 active:scale-95 transition-all"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>
        <h1 className="text-[17px] font-bold font-display text-white tracking-tight whitespace-nowrap">
          Withdraw
        </h1>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('customer-service', '#/customer-service')}
            aria-label="Customer Service"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#F87171] hover:bg-white/[0.08] active:scale-95 transition-all"
          >
            <Headphones className="w-5 h-5 stroke-[2]" />
          </button>
          <button
            type="button"
            onClick={scrollToHistory}
            aria-label="Withdrawal history"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#F87171] hover:bg-white/[0.08] active:scale-95 transition-all"
          >
            <FileText className="w-5 h-5 stroke-[2]" />
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 pt-3.5 space-y-4">
        {/* Dual Balance Cards (Pic 3) */}
        <div className="grid grid-cols-2 gap-3">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#23191D] to-[#151114] border border-white/[0.1] px-3.5 py-3.5 min-h-[92px] flex flex-col justify-between shadow-[0_10px_28px_-14px_rgba(0,0,0,0.85)]">
            <svg
              aria-hidden="true"
              viewBox="0 0 64 56"
              className="pointer-events-none absolute -left-2 -bottom-2 w-16 h-14 text-white/[0.08]"
              fill="currentColor"
            >
              <path d="M10 14h34a6 6 0 0 1 6 6v4H10a4 4 0 0 1 0-8zm-4 12h48a4 4 0 0 1 4 4v18a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V26zm38 11a4 4 0 1 0 0 8h10v-8H44z" />
            </svg>
            <div className="relative z-10 flex items-center justify-center gap-1.5 text-[14px] font-bold text-white">
              <span className="truncate">Cash Balance</span>
              <button
                type="button"
                onClick={handleRefreshBalance}
                aria-label="Refresh balance"
                className="p-0.5 text-zinc-200 hover:text-white active:scale-90 transition-transform flex-shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#FACC15]' : ''}`} />
              </button>
            </div>
            <div className="relative z-10 text-center text-[23px] font-extrabold font-display text-[#EAB308] tracking-tight tabular-nums leading-none mt-2">
              ৳{totalBalance.toLocaleString('en-US', { maximumFractionDigits: 2 })}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#23191D] to-[#151114] border border-white/[0.1] px-3.5 py-3.5 min-h-[92px] flex flex-col justify-between text-center shadow-[0_10px_28px_-14px_rgba(0,0,0,0.85)]">
            <svg
              aria-hidden="true"
              viewBox="0 0 64 56"
              className="pointer-events-none absolute -left-2 -bottom-2 w-16 h-14 text-white/[0.08]"
              fill="currentColor"
            >
              <path d="M12 22h36a4 4 0 0 1 4 4v20a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6zm18-16l10 10h-6v12h-8V16h-6l10-10z" />
            </svg>
            <div className="relative z-10 text-[14px] font-bold text-white">
              Withdrawable
            </div>
            <div className="relative z-10 text-[23px] font-extrabold font-display text-[#EAB308] tracking-tight tabular-nums leading-none mt-2">
              ৳{withdrawableAmt.toLocaleString('en-US', { maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Gmail ID Verification Required Notice for Withdraw */}
        {!user.gmailVerified && !isDemoUser && (
          <div className="bg-amber-500/12 border border-amber-500/30 rounded-2xl p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center flex-shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-amber-400">
                  Gmail Verification Required for Withdraw
                </div>
                <p className="text-[11px] text-amber-400 leading-snug">
                  Deposits work anytime, but you must verify your Gmail before withdrawing funds.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setGmailError('');
                setShowGmailVerifyModal(true);
              }}
              className="px-3 py-2 rounded-full bg-gradient-to-r from-[#13131C] to-[#311016] text-white text-[11px] font-black shadow-xs whitespace-nowrap flex-shrink-0 active:scale-95"
            >
              Verify Gmail
            </button>
          </div>
        )}
        {isDemoUser && (
          <div className="bg-violet-500/12 border border-violet-500/28 rounded-2xl p-3.5 flex items-center justify-between gap-3">
            <div className="text-xs font-black text-violet-400">
              Demo Mode Active — Withdrawals complete instantly without Gmail verification or turnover lock.
            </div>
          </div>
        )}

        {/* Withdrawal Amount Header & Input (Pic 3 & 4) */}
        <div className="space-y-2.5">
          <div className="text-[14px] font-bold text-white tabular-nums px-0.5">
            Withdrawal amount:{' '}
            <span className="font-semibold text-zinc-100">
              Min: ৳{rangeMin.toLocaleString()} Max: ৳{rangeMax.toLocaleString()}
            </span>
          </div>

          <div className="bg-[#161215] border border-white/[0.16] rounded-xl px-3.5 h-[50px] flex items-center gap-3 focus-within:border-[#EF4444]/80 transition-colors">
            <span className="text-[17px] font-bold text-white pr-3 border-r border-white/[0.2] select-none leading-none">
              ৳
            </span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              value={bdtInput}
              onChange={(e) => handleBdtChange(e.target.value)}
              placeholder="Enter amount"
              className="w-full bg-transparent text-[15px] font-bold text-[#EAB308] placeholder-zinc-500 focus:outline-none tabular-nums min-w-0"
            />
            <button
              type="button"
              onClick={handleAllClick}
              className="pl-3 border-l border-white/[0.2] text-[#F87171] hover:text-white font-bold text-[14px] whitespace-nowrap active:scale-95 transition-all"
            >
              All
            </button>
          </div>

          {methodTab === 'usdt' && (
            <div className="bg-[#161215] border border-white/[0.12] rounded-xl px-3.5 h-[46px] flex items-center gap-2.5 focus-within:border-[#EF4444]/70 transition-colors">
              <TetherSvgIcon className="w-5 h-5 flex-shrink-0" />
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={usdtInput}
                onChange={(e) => handleUsdtChange(e.target.value)}
                placeholder="Please enter USDT amount"
                className="w-full bg-transparent text-[13.5px] font-bold text-white placeholder-zinc-500 focus:outline-none tabular-nums"
              />
            </div>
          )}

          {inlineError && (
            <div className="text-xs font-bold text-rose-400 px-1">{inlineError}</div>
          )}
        </div>

        {/* Bound Account Summary Card (Pic 4) */}
        {methodTab === 'ewallet' ? (
          selectedWallet ? (
            <button
              type="button"
              onClick={() => setView('methods')}
              className="w-full rounded-2xl bg-[#191518] border border-white/[0.08] px-4 py-3.5 flex items-center justify-between text-left hover:border-red-500/35 active:scale-[0.99] transition-all"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex flex-col items-center justify-center gap-1 pr-3.5 border-r border-white/[0.1] min-w-[62px]">
                  <EWalletBrandBadge type={selectedWallet.type} />
                  <span className="text-[11px] font-bold text-white uppercase tracking-wide">
                    {selectedWallet.type.toUpperCase()}
                  </span>
                </div>
                <div className="text-[15px] font-mono font-bold text-zinc-100 tabular-nums truncate">
                  {maskAccountNumber(selectedWallet.number)}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-200 flex-shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setView('methods')}
              className="w-full rounded-2xl bg-[#191518] border border-dashed border-red-400/40 p-4 flex items-center justify-center gap-2 hover:border-red-400/70 transition-colors"
            >
              <div className="w-7 h-7 rounded-lg bg-red-500/15 border border-red-400/40 flex items-center justify-center text-[#F87171]">
                <Plus className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-zinc-200">Add E-Wallet Account</span>
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => {
              setActiveTab('customer-service', '#/customer-service?topic=add_usdt');
            }}
            className="w-full rounded-2xl bg-[#191518] border border-white/[0.08] px-4 py-3.5 flex items-center justify-between text-left hover:border-red-500/35 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex flex-col items-center justify-center gap-1 pr-3.5 border-r border-white/[0.1] min-w-[62px]">
                <TetherSvgIcon className="w-6 h-6" />
                <span className="text-[10.5px] font-bold text-white uppercase">USDT</span>
              </div>
              <div className="min-w-0">
                <div className="text-[13.5px] font-mono font-bold text-zinc-100 truncate">
                  {user.boundUsdt
                    ? maskUsdtAddress(user.boundUsdt)
                    : myLatestUsdtBind?.status === 'pending'
                    ? 'Pending review'
                    : 'Bind USDT Address'}
                </div>
                <div className="text-[10.5px] text-zinc-400 truncate">
                  {user.boundUsdt ? user.usdtNetwork || 'TRC20' : 'Tap to verify via Support'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-zinc-200 flex-shrink-0" />
          </button>
        )}

        {/* Payment methods * Selector (Pic 4 — Crimson/Gold Theme) */}
        <div className="space-y-2.5">
          <div className="text-[14px] font-bold text-white flex items-center gap-1 px-0.5">
            <span>Payment methods</span>
            <span className="text-rose-500 font-black">*</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMethodTab('ewallet');
                setBdtInput('');
                setUsdtInput('');
              }}
              className={`relative px-3 py-3 rounded-xl flex items-center justify-center gap-2 min-h-[54px] transition-all active:scale-95 overflow-visible ${
                methodTab === 'ewallet'
                  ? 'bg-gradient-to-r from-[#F43F5E] via-[#DC2626] to-[#991B1B] border border-[#FACC15] shadow-[0_6px_22px_rgba(225,29,72,0.5)] text-white'
                  : 'bg-[#1D181B] border border-white/[0.06] text-zinc-400 hover:border-red-500/35'
              }`}
            >
              {methodTab === 'ewallet' && (
                <span className="absolute -top-2 -left-1.5 w-5 h-5 rounded-full bg-gradient-to-br from-[#F97316] to-[#EF4444] text-white flex items-center justify-center shadow-sm z-10">
                  <ThumbsUp className="w-2.5 h-2.5 fill-white" />
                </span>
              )}
              <WalletIcon className={`w-5 h-5 ${methodTab === 'ewallet' ? 'text-white' : 'text-[#F87171]'}`} />
              <span className="text-[13.5px] font-bold tracking-wide">E-Wallet</span>
              {methodTab === 'ewallet' && (
                <span className="absolute bottom-0 right-0 w-4 h-4 rounded-tl-lg rounded-br-xl bg-[#D99B26] text-white flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setMethodTab('usdt');
                setBdtInput('');
                setUsdtInput('');
              }}
              className={`relative px-3 py-3 rounded-xl flex items-center justify-center gap-2 min-h-[54px] transition-all active:scale-95 overflow-visible ${
                methodTab === 'usdt'
                  ? 'bg-gradient-to-r from-[#F43F5E] via-[#DC2626] to-[#991B1B] border border-[#FACC15] shadow-[0_6px_22px_rgba(225,29,72,0.5)] text-white'
                  : 'bg-[#1D181B] border border-white/[0.06] text-zinc-400 hover:border-red-500/35'
              }`}
            >
              {methodTab === 'usdt' && (
                <span className="absolute -top-2 -left-1.5 w-5 h-5 rounded-full bg-gradient-to-br from-[#F97316] to-[#EF4444] text-white flex items-center justify-center shadow-sm z-10">
                  <ThumbsUp className="w-2.5 h-2.5 fill-white" />
                </span>
              )}
              <TetherSvgIcon className="w-5 h-5 flex-shrink-0" />
              <span className="text-[13.5px] font-bold tracking-wide">USDT</span>
              {methodTab === 'usdt' && (
                <span className="absolute bottom-0 right-0 w-4 h-4 rounded-tl-lg rounded-br-xl bg-[#D99B26] text-white flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Limits Pills & 24h Arrival Note (Pic 4) */}
        <div className="space-y-2.5">
          <div className="rounded-xl bg-[#191518] border border-white/[0.06] px-4 py-3.5 flex items-center justify-between text-[13px]">
            <span className="text-zinc-400 font-medium">Remaining Withdrawal Limit:</span>
            <span className="text-white font-bold tabular-nums">
              ৳{Math.max(0, rangeMax - myWithdraws.filter((w) => w.status !== 'rejected' && (w.createdAtMs ? getLocalDateStr(new Date(w.createdAtMs), tzOffset) === todayStr : String(w.time || '').includes(todayStr))).reduce((acc, w) => acc + Number(w.amount || 0), 0)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="rounded-xl bg-[#191518] border border-white/[0.06] px-4 py-3.5 flex items-center justify-between text-[13px]">
            <span className="text-zinc-400 font-medium">Withdrawal Daily Limit:</span>
            <span className="text-white font-bold tabular-nums">{remainingDailyTimes}</span>
          </div>

          <div className="pt-1 px-0.5 space-y-1">
            <div className="text-[13.5px] font-bold text-white">Remaining Withdrawal Limit:</div>
            <p className="text-[12.5px] text-zinc-300 leading-relaxed">
              Under normal circumstances, the withdrawal amount will arrive in your account in about{' '}
              <span className="text-[#EAB308] font-bold">24 hours.</span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleWithdrawSubmit}
            className={`w-full h-[52px] rounded-full font-bold text-[15.5px] tracking-wide transition-all duration-200 mt-1 ${
              parsedBdt > 0 && !withdrawDisabled
                ? 'bg-gradient-to-r from-[#EF4444] via-[#F43F5E] to-[#B91C1C] text-white shadow-[0_12px_30px_rgba(225,29,72,0.5),inset_0_1px_0_rgba(255,255,255,0.35)] active:scale-[0.98]'
                : 'bg-[#262124] border border-white/[0.06] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {withdrawDisabled ? 'Withdraw Paused' : 'Withdraw'}
          </button>
        </div>

        {/* Rules / Conditions Card */}
        <div className="dw-glass-card rounded-2xl p-4 space-y-2.5 text-xs text-zinc-400 leading-relaxed">
          <div className="flex items-start gap-2">
            <span className="text-violet-400 text-[10px] mt-1">◆</span>
            <span>
              Need to bet{' '}
              <strong className="text-violet-400 tabular-nums">৳{remainingTurnover.toFixed(2)}</strong> to be able to
              withdraw
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-violet-400 text-[10px] mt-1">◆</span>
            <span>
              Withdraw time <strong className="text-violet-400">00:00-23:55</strong>
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-violet-400 text-[10px] mt-1">◆</span>
            <span>
              Today Remaining Withdrawal Times{' '}
              <strong className="text-violet-400 tabular-nums">{remainingDailyTimes}</strong>
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-violet-400 text-[10px] mt-1">◆</span>
            <span>
              Withdrawal amount range{' '}
              <strong className="text-violet-400 tabular-nums">
                ৳{rangeMin.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}-৳
                {rangeMax.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </strong>
            </span>
          </div>
          {methodTab === 'usdt' && (
            <>
              <div className="flex items-start gap-2">
                <span className="text-violet-400 text-[10px] mt-1">◆</span>
                <span>
                  After withdraw, you need to confirm the blockchain main network 3 times before it arrives at your
                  account.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-violet-400 text-[10px] mt-1">◆</span>
                <span>
                  Please confirm that the operating environment is safe to avoid information being tampered with or
                  leaked.
                </span>
              </div>
            </>
          )}
          <div className="flex items-start gap-2">
            <span className="text-violet-400 text-[10px] mt-1">◆</span>
            <span>
              Please check your registered bank information again before making a withdrawal. If your registered bank
              information is incorrect, our company will not be responsible for any losses you may incur.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-violet-400 text-[10px] mt-1">◆</span>
            <span>If your registered bank information is incorrect, please contact customer service.</span>
          </div>
        </div>

        {/* Inline Withdrawal History Section */}
        <div id="withdrawal-history-section" className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-violet-400" />
              <h2 className="text-base font-black text-zinc-100">Withdrawal history</h2>
            </div>
            <span className="text-xs font-semibold text-slate-400 tabular-nums">
              {myWithdraws.length} records
            </span>
          </div>

          {myWithdraws.length === 0 ? (
            <div className="dw-glass-card rounded-2xl p-8 text-center text-xs font-medium text-zinc-400">
              No withdrawal history yet.
            </div>
          ) : (
            <div className="space-y-3">
              {myWithdraws.map((w) => {
                const statusLabel =
                  w.status === 'completed'
                    ? 'Completed'
                    : w.status === 'rejected'
                    ? 'Rejected'
                    : w.status === 'processing'
                    ? 'Processing'
                    : 'Pending';
                const statusColor =
                  w.status === 'completed'
                    ? 'text-emerald-400'
                    : w.status === 'rejected'
                    ? 'text-rose-400'
                    : w.status === 'processing'
                    ? 'text-violet-300'
                    : 'text-amber-300';
                const orderRef = w.orderId || w.id;
                const typeDisplay =
                  w.method === 'USDT' ? `USDT (${w.network || 'TRC20'})` : `E-Wallet · ${w.method}`;
                return (
                  <div
                    key={w.id}
                    className="dw-glass-card rounded-2xl p-4 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                      <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/25 text-rose-300 font-bold text-[11px] uppercase">
                        Withdraw
                      </span>
                      <span className={`font-bold text-xs ${statusColor}`}>{statusLabel}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400">Balance</span>
                      <span className="font-black text-violet-400 tabular-nums">
                        ৳{Number(w.amount || 0).toFixed(2)}
                        {w.usdAmount ? ` (${Number(w.usdAmount).toFixed(2)} USDT)` : ''}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400">Type</span>
                      <span className="font-bold text-zinc-100">{typeDisplay}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400">Account</span>
                      <span className="font-mono font-semibold text-zinc-300">
                        {w.method === 'USDT' ? maskUsdtAddress(w.number) : maskAccountNumber(w.number)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400">Time</span>
                      <span className="text-zinc-400 tabular-nums">{w.time}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-400 flex-shrink-0">Order number</span>
                      <button
                        type="button"
                        onClick={() => copyText(orderRef, 'Order number')}
                        className="inline-flex items-center gap-1.5 font-mono text-zinc-300 hover:text-violet-300 truncate"
                      >
                        <span className="truncate">{orderRef}</span>
                        <Copy className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      </button>
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <span className="text-zinc-400 flex-shrink-0">Remarks</span>
                      <span className="text-right font-semibold text-zinc-400 max-w-[68%] break-words">
                        {w.status === 'rejected'
                          ? w.userMessage || w.rejectionReason || w.adminNote || 'Returned to wallet'
                          : w.payoutTrxId
                          ? `TrxID: ${w.payoutTrxId}`
                          : w.adminNote || '—'}
                      </span>
                    </div>

                    {(w.status === 'pending' || w.status === 'processing') && (
                      <div className="pt-1.5">
                        <button
                          type="button"
                          disabled={urgingId === w.id}
                          onClick={async () => {
                            setUrgingId(w.id);
                            try {
                              await urgeWithdrawOrder(w.id);
                            } finally {
                              setUrgingId(null);
                            }
                          }}
                          className="w-full min-h-[44px] py-2.5 rounded-xl dw-btn-primary text-white font-bold text-xs tracking-wide disabled:opacity-60 cursor-pointer"
                        >
                          {urgingId === w.id
                            ? 'Sending Priority Request...'
                            : w.urgedAtMs && Date.now() - w.urgedAtMs < 10 * 60 * 1000
                            ? 'Order Urged ✓'
                            : 'Urge Order'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <WithdrawalSuccessModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        isDemo={isDemoUser}
      />

      {/* Gmail Verification Modal for Withdrawal Unlock */}
      {showGmailVerifyModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => !gmailBusy && setShowGmailVerifyModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm dw-glass-accent rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-400/30 text-violet-300 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold font-display text-white">Verify Gmail to Withdraw</h3>
                  <p className="text-[11px] text-zinc-400">
                    Connect your @gmail.com to unlock withdrawals
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={gmailBusy}
                onClick={() => setShowGmailVerifyModal(false)}
                className="p-2 rounded-lg hover:bg-white/[0.08] text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {gmailError && (
              <div className="p-2.5 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-300 text-[11px] font-medium">
                {gmailError}
              </div>
            )}

            <button
              type="button"
              disabled={gmailBusy}
              onClick={handleConnectGmailPopup}
              className="w-full py-2.5 min-h-[44px] rounded-xl dw-btn-obsidian text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Mail className="w-4 h-4 text-rose-400" />
              <span>{gmailBusy ? 'Connecting...' : 'Verify with Google Popup'}</span>
            </button>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-white/[0.09] w-full" />
              <span className="px-3 text-[10px] font-bold text-zinc-500 uppercase">
                OR
              </span>
              <div className="border-t border-white/[0.09] w-full" />
            </div>

            <form onSubmit={handleManualGmailVerify} className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-300 block mb-1">
                  Enter Gmail Address
                </label>
                <input
                  type="email"
                  value={gmailInput}
                  onChange={(e) => setGmailInput(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full bg-[#090811] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs font-medium text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-400/60"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={gmailBusy}
                className="w-full py-2.5 min-h-[44px] rounded-xl dw-btn-primary text-white text-xs font-bold disabled:opacity-50"
              >
                {gmailBusy ? 'Verifying...' : 'Verify Gmail Address'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
