import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Header } from '../components/Header';
import {
  RefreshCw,
  Clock,
  ChevronRight,
  Lock,
  Smartphone,
  AlertTriangle,
  Mail
} from 'lucide-react';
import { BkashLogo, NagadLogo } from '../components/PaymentLogos';
import { getTranslation } from '../utils/i18n';
import { PinkSafePlateLogo } from '../components/BrandLogos';
import {
  DepositWalletFlatIcon,
  WithdrawCardFlatIcon,
  DepositHistoryGridIcon,
  WithdrawHistoryGridIcon
} from '../components/AccountIcons';
import { isValidBdFullPhone } from '../utils/phoneAndApi';

export const Wallet: React.FC = () => {
  const {
    user,
    transactions,
    withdraw,
    bindWallet,
    setActiveTab,
    setHistoryFilterTab,
    language,
    showToast,
    adminSettings,
  } = useApp();

  const minWithdraw = Math.max(300, adminSettings.minWithdraw || 300);
  const withdrawDisabled = adminSettings.withdrawEnabled === false;

  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<string>(String(Math.max(500, minWithdraw)));
  const [withdrawMethod, setWithdrawMethod] = useState<'bKash' | 'Nagad'>('bKash');
  const [loginPasswordInput, setLoginPasswordInput] = useState('');

  // Wallet binding modal
  const [showBindModal, setShowBindModal] = useState(false);
  const [bindType, setBindType] = useState<'bKash' | 'Nagad'>('bKash');
  const [bindNumberInput, setBindNumberInput] = useState('');
  const [bindPassword, setBindPassword] = useState('');
  const [bindError, setBindError] = useState<string | null>(null);
  const [isBinding, setIsBinding] = useState(false);

  const remainingTurnover = Math.max(0, (user?.turnoverRequired || 0) - (user?.turnoverCompleted || 0));

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(withdrawAmount);
    if (isNaN(amt) || amt < minWithdraw) {
      showToast(`Minimum withdrawal amount is ৳${minWithdraw}`);
      return;
    }
    if (amt > 50000) {
      showToast('Maximum withdrawal amount is ৳50,000');
      return;
    }
    const res = withdraw(amt, withdrawMethod, loginPasswordInput);
    if (res.success) {
      setShowWithdrawModal(false);
      setLoginPasswordInput('');
    } else {
      showToast(res.message);
    }
  };

  const handleBindSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBinding) return;
    setBindError(null);

    const digits = bindNumberInput.replace(/\D/g, '');
    const normalized = digits.startsWith('0') ? digits.slice(0, 11) : `0${digits}`.slice(0, 11);
    if (!/^01[3-9]\d{8}$/.test(normalized)) {
      const msg = 'Please enter a valid 11-digit mobile number';
      setBindError(msg);
      showToast(msg);
      return;
    }

    setIsBinding(true);
    try {
      const res = await bindWallet(bindType, normalized, bindPassword);
      if (res.success) {
        setShowBindModal(false);
        setBindNumberInput('');
        setBindPassword('');
        setBindError(null);
      } else {
        setBindError(res.message);
        showToast(res.message);
      }
    } finally {
      setIsBinding(false);
    }
  };

  return (
    <div className="min-h-screen dw-ambient-canvas text-zinc-100 pb-24">
      <Header title={getTranslation(language, 'wallet')} showBack={false} />

      <div className="p-4 space-y-4">
        <div className="dw-glass-accent rounded-[26px] p-5 text-white relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-8 w-44 h-44 rounded-full bg-fuchsia-600/20 blur-[54px]"
          />
          <div className="relative flex items-center justify-between text-xs text-zinc-300 font-semibold mb-1.5">
            <span>{getTranslation(language, 'totalBalance')}</span>
            <button
              type="button"
              onClick={() => showToast('Balance updated')}
              aria-label="Refresh balance"
              className="w-8 h-8 rounded-xl bg-white/[0.08] border border-white/[0.12] flex items-center justify-center hover:bg-white/[0.15] active:rotate-180 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5 text-violet-200" />
            </button>
          </div>

          <div className="relative text-[32px] leading-none font-display font-extrabold tracking-tight mb-4 tabular-nums">
            ৳{(user?.balance || 0).toFixed(2)}
          </div>

          {(user?.lockedBalance || 0) > 0 && (
            <div className="relative grid grid-cols-2 gap-2 mb-3.5 bg-black/35 rounded-xl px-3 py-2.5 border border-violet-500/25 text-[11px] tabular-nums">
              <div>
                <div className="text-violet-300/80 text-[10px] font-bold">{getTranslation(language, 'playableWithdrawable')}</div>
                <div className="font-bold text-white">
                  ৳{Math.max(0, (user?.balance || 0) - (user?.lockedBalance || 0)).toFixed(2)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-amber-300 text-[10px] font-bold flex items-center justify-end gap-1">
                  <Lock className="w-2.5 h-2.5" />
                  <span>{getTranslation(language, 'onHoldBlocked')}</span>
                </div>
                <div className="font-bold text-amber-200">
                  ৳{(user?.lockedBalance || 0).toFixed(2)}
                </div>
                <div className="text-[9px] text-amber-100/80">{getTranslation(language, 'waitForAdminRelease')}</div>
              </div>
            </div>
          )}

          <div className="relative grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('deposit');
                window.location.hash = '#/deposit';
              }}
              className="py-3 min-h-[46px] rounded-xl dw-btn-primary text-white font-display font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <DepositWalletFlatIcon size={22} />
              <span>{getTranslation(language, 'deposit')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('withdraw');
                window.location.hash = '#/withdraw';
              }}
              className="py-3 min-h-[46px] rounded-xl dw-btn-obsidian text-zinc-100 font-display font-bold text-xs flex items-center justify-center gap-2"
            >
              <WithdrawCardFlatIcon size={22} />
              <span>{getTranslation(language, 'withdraw')}</span>
            </button>
          </div>
        </div>

        <div className="dw-glass-card rounded-[22px] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-zinc-100">{getTranslation(language, 'turnoverRequirement')}</span>
            <span
              className={`font-bold text-xs tabular-nums ${
                remainingTurnover === 0 ? 'text-emerald-400' : 'text-violet-300'
              }`}
            >
              {remainingTurnover === 0
                ? getTranslation(language, 'completedWithdrawAvailable')
                : `৳${remainingTurnover.toFixed(2)}`}
            </span>
          </div>

          <div className="w-full bg-white/[0.08] h-2 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-fuchsia-500 via-purple-500 to-indigo-400 h-full rounded-full transition-all shadow-[0_0_12px_rgba(239,68,68,0.45)]"
              style={{
                width: `${
                  !user?.turnoverRequired || user.turnoverRequired === 0
                    ? 100
                    : Math.min(100, ((user?.turnoverCompleted || 0) / user.turnoverRequired) * 100)
                }%`
              }}
            />
          </div>

          <div className="flex justify-between text-[10.5px] text-zinc-400 font-mono tabular-nums">
            <span>{getTranslation(language, 'completed')}: ৳{(user?.turnoverCompleted || 0).toFixed(2)}</span>
            <span>{getTranslation(language, 'target')}: ৳{(user?.turnoverRequired || 0).toFixed(2)}</span>
          </div>
        </div>

        <div className="dw-glass-card rounded-[22px] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-xs text-zinc-100 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-violet-400" />
              <span>{getTranslation(language, 'withdrawalAccounts')} ({Math.min(2, (user.boundWallets || []).length || ((user.boundBkash ? 1 : 0) + (user.boundNagad ? 1 : 0)))}/2)</span>
            </h3>
            <button
              type="button"
              onClick={() => {
                const count = (user.boundWallets || []).length || ((user.boundBkash ? 1 : 0) + (user.boundNagad ? 1 : 0));
                if (count >= 2) {
                  showToast('Maximum 2 wallets per ID! Use Customer Service -> Modify E-Wallet Information.');
                  setActiveTab('customer-service', '#/customer-service?topic=ewallet_info');
                  return;
                }
                setShowBindModal(true);
              }}
              className="text-[11px] font-bold text-white dw-btn-primary px-3.5 py-1.5 rounded-xl whitespace-nowrap flex items-center gap-1"
            >
              <span>
                {((user.boundWallets || []).length || ((user.boundBkash ? 1 : 0) + (user.boundNagad ? 1 : 0))) >= 2
                  ? 'Modify Wallet'
                  : getTranslation(language, 'addAccount')}
              </span>
            </button>
          </div>

          <p className="text-[10.5px] text-zinc-400 leading-relaxed">
            Security Rule: Each account can bind up to <strong className="text-zinc-200">2 E-Wallets</strong>, and each number can only be linked <strong className="text-zinc-200">once</strong> across the platform.
          </p>

          <div className="space-y-2">
            {(user.boundWallets && user.boundWallets.length > 0) ? (
              user.boundWallets.map((w) => (
                <div
                  key={w.id}
                  className="p-3 rounded-2xl bg-[#090811] border border-white/[0.08] flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    {w.type === 'bKash' ? (
                      <BkashLogo size="sm" showText={true} />
                    ) : w.type === 'Nagad' ? (
                      <NagadLogo size="sm" showText={true} />
                    ) : (
                      <span className="px-2 py-1 rounded-lg bg-violet-600 text-white font-bold text-[10px] uppercase">
                        {w.type}
                      </span>
                    )}
                    <div>
                      <div className="font-mono text-xs font-bold text-zinc-100 tracking-wide tabular-nums">
                        {w.number}
                      </div>
                      <div className="text-[10px] text-zinc-500 mt-0.5">
                        {w.accountName ? `${w.accountName} · ` : ''}{w.addedAt}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] text-emerald-400 font-bold">
                    Bound
                  </span>
                </div>
              ))
            ) : (user.boundBkash || user.boundNagad) ? (
              <div className="grid grid-cols-2 gap-2 text-xs">
                {user.boundBkash && (
                  <div className="p-3 rounded-2xl bg-[#090811] border border-white/[0.08] space-y-1">
                    <BkashLogo size="sm" showText={true} />
                    <div className="font-mono text-xs font-bold text-zinc-100 tabular-nums">
                      {user.boundBkash}
                    </div>
                    <span className="text-[10px] text-emerald-400 font-semibold block">Bound</span>
                  </div>
                )}
                {user.boundNagad && (
                  <div className="p-3 rounded-2xl bg-[#090811] border border-white/[0.08] space-y-1">
                    <NagadLogo size="sm" showText={true} />
                    <div className="font-mono text-xs font-bold text-zinc-100 tabular-nums">
                      {user.boundNagad}
                    </div>
                    <span className="text-[10px] text-emerald-400 font-semibold block">Bound</span>
                  </div>
                )}
              </div>
            ) : (
              <div
                onClick={() => setShowBindModal(true)}
                className="p-4 rounded-2xl border border-dashed border-violet-500/35 bg-violet-500/[0.05] text-center cursor-pointer hover:bg-violet-500/[0.1] transition-all"
              >
                <div className="text-xs font-bold text-zinc-200">No account linked yet</div>
                <div className="text-[10.5px] text-violet-300 font-medium mt-0.5">
                  Click here to link your official bKash or Nagad number
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveTab('safe');
            window.location.hash = '#/safe';
          }}
          className="w-full dw-glass-card classy-card-hover rounded-[22px] p-4 flex items-center justify-between cursor-pointer active:scale-[0.99] transition-all text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center">
              <PinkSafePlateLogo size={34} />
            </div>
            <div>
              <div className="font-bold text-xs text-zinc-100 flex items-center gap-1.5">
                <span>{getTranslation(language, 'safeVaultMenu')}</span>
                <span className="text-[10px] text-amber-300 font-semibold">
                  · {getTranslation(language, 'interestRate')}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5 font-mono tabular-nums">
                {getTranslation(language, 'balance')}: ৳{(user?.safeBalance || 0).toFixed(2)}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-zinc-500" />
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setHistoryFilterTab('deposit');
              setActiveTab('transaction-history');
              window.location.hash = '#/transaction-history';
            }}
            className="dw-glass-card classy-card-hover rounded-2xl p-3.5 flex items-center gap-3 text-left active:scale-[0.98] transition-all"
          >
            <DepositHistoryGridIcon size={36} />
            <div className="min-w-0">
              <div className="font-bold text-xs text-zinc-100 truncate">{getTranslation(language, 'myDepositHistory')}</div>
              <div className="text-[10px] text-zinc-400 truncate">bKash / Nagad</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              setHistoryFilterTab('withdraw');
              setActiveTab('transaction-history');
              window.location.hash = '#/transaction-history';
            }}
            className="dw-glass-card classy-card-hover rounded-2xl p-3.5 flex items-center gap-3 text-left active:scale-[0.98] transition-all"
          >
            <WithdrawHistoryGridIcon size={36} />
            <div className="min-w-0">
              <div className="font-bold text-xs text-zinc-100 truncate">{getTranslation(language, 'myWithdrawHistory')}</div>
              <div className="text-[10px] text-zinc-400 truncate">{getTranslation(language, 'withdraw')}</div>
            </div>
          </button>
        </div>

        <div className="dw-glass-card rounded-[22px] p-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.08] mb-3">
            <h3 className="font-bold text-xs text-zinc-100 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-violet-400" />
              <span>Recent Transactions</span>
            </h3>
            <button
              type="button"
              onClick={() => {
                setHistoryFilterTab('all');
                setActiveTab('transaction-history');
                window.location.hash = '#/transaction-history';
              }}
              className="text-[11px] text-violet-300 font-semibold hover:text-fuchsia-300 hover:underline"
            >
              View All
            </button>
          </div>

          <div className="space-y-2">
            {(() => {
              const recentList = user.isLoggedIn && user.id
                ? transactions
                    .filter(
                      (tx) =>
                        tx.userId === user.id &&
                        !((tx.type === 'admin_hold' || tx.type === 'admin_release') && Math.abs(Number(tx.amount) || 0) === 0)
                    )
                    .slice(0, 5)
                : [];
              if (recentList.length === 0) {
                return (
                  <div className="py-6 text-center text-xs text-zinc-500 font-medium">
                    No recent transactions yet.
                  </div>
                );
              }
              return recentList.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3 rounded-xl bg-[#090811] border border-white/[0.07] flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-zinc-100">{tx.title}</div>
                    <div className="text-[10px] text-zinc-400 mt-0.5">{tx.time}</div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`font-black tabular-nums ${
                        tx.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {tx.amount >= 0 ? `+৳${tx.amount.toFixed(2)}` : `-৳${Math.abs(tx.amount).toFixed(2)}`}
                    </div>
                    <span
                      className={`text-[10px] font-bold ${
                        tx.status === 'success'
                          ? 'text-emerald-400'
                          : tx.status === 'rejected'
                          ? 'text-rose-400'
                          : 'text-violet-400'
                      }`}
                    >
                      {tx.status === 'success' ? 'Completed' : tx.status === 'rejected' ? 'Rejected' : 'Pending'}
                    </span>
                  </div>
                </div>
              ));
            })()}
          </div>
        </div>
      </div>

      {showWithdrawModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="dw-glass-accent rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4">
            <h3 className="font-bold font-display text-base text-white">Withdraw Funds</h3>

            {!user.gmailVerified && (
              <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-300 text-xs flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Mail className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
                  <div>
                    <strong>Gmail Verify Required:</strong> Verify your Gmail in Account before withdrawing. (Deposits remain open.)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowWithdrawModal(false);
                    setActiveTab('account', '#/account');
                  }}
                  className="px-2.5 py-1 rounded-lg dw-btn-primary text-white text-[10px] font-bold whitespace-nowrap"
                >
                  Verify
                </button>
              </div>
            )}

            {withdrawDisabled && (
              <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <div>
                  <strong>System Paused:</strong> Withdrawals are currently paused by the administrator.
                </div>
              </div>
            )}

            {remainingTurnover > 0 && (
              <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <div>
                  <strong>Turnover Warning:</strong> You must complete ৳{remainingTurnover.toFixed(2)} more turnover in games/binary before withdrawing.
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWithdrawMethod('bKash')}
                className={`p-2.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-between ${
                  withdrawMethod === 'bKash'
                    ? 'bg-violet-500/18 border-violet-400/70 text-violet-200 ring-1 ring-violet-500/30'
                    : 'border-white/[0.08] text-zinc-400 bg-[#090811] hover:border-violet-400/35'
                }`}
              >
                <BkashLogo size="sm" showText={true} />
                <span className="text-[10px] text-zinc-400 font-mono tabular-nums">
                  {user.boundBkash ? user.boundBkash.slice(-4) : 'Unset'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setWithdrawMethod('Nagad')}
                className={`p-2.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-between ${
                  withdrawMethod === 'Nagad'
                    ? 'bg-violet-500/18 border-violet-400/70 text-violet-200 ring-1 ring-violet-500/30'
                    : 'border-white/[0.08] text-zinc-400 bg-[#090811] hover:border-violet-400/35'
                }`}
              >
                <NagadLogo size="sm" showText={true} />
                <span className="text-[10px] text-zinc-400 font-mono tabular-nums">
                  {user.boundNagad ? user.boundNagad.slice(-4) : 'Unset'}
                </span>
              </button>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-zinc-300 block mb-1">
                  Withdraw Amount (৳)
                </label>
                <input
                  type="number"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  min={minWithdraw}
                  max={Math.min(50000, Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)))}
                  className="w-full bg-[#090811] border border-white/[0.1] rounded-xl px-3.5 py-2.5 font-bold text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-400/60"
                  required
                />
                <div className="flex justify-between text-[10px] text-zinc-400 mt-1 tabular-nums">
                  <span>
                    Withdrawable: ৳{Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)).toFixed(2)}
                  </span>
                  <span>Min: ৳{minWithdraw} · Max: ৳50,000</span>
                </div>
              </div>

              <div>
                <label className="font-semibold text-zinc-300 block mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-violet-400" />
                  <span>Enter Login Password (Security Verification)</span>
                </label>
                <input
                  type="password"
                  value={loginPasswordInput}
                  onChange={(e) => setLoginPasswordInput(e.target.value)}
                  placeholder="Enter your account login password"
                  className="w-full bg-[#090811] border border-white/[0.1] rounded-xl px-3.5 py-2.5 font-medium text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-400/60"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWithdrawModal(false)}
                  className="py-2.5 min-h-[42px] rounded-xl dw-btn-obsidian text-zinc-200 font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!user.gmailVerified || remainingTurnover > 0 || withdrawDisabled}
                  className="py-2.5 min-h-[42px] rounded-xl dw-btn-primary text-white font-bold text-xs disabled:opacity-50"
                >
                  {withdrawDisabled ? 'Paused' : !user.gmailVerified ? 'Verify Gmail First' : 'Confirm Withdraw'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBindModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="dw-glass-accent rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4">
            <h3 className="font-bold font-display text-base text-white">
              Link bKash / Nagad Wallet
            </h3>
            <p className="text-[11px] text-zinc-400 leading-normal">
              Platform rule: Each account supports at most <strong className="text-zinc-200">2 E-Wallets</strong>, and each number can only ever be added <strong className="text-zinc-200">once</strong> across the entire site.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBindType('bKash')}
                className={`p-2.5 rounded-xl border transition-all flex items-center justify-center ${
                  bindType === 'bKash'
                    ? 'bg-violet-500/18 border-violet-400/70 ring-1 ring-violet-500/30'
                    : 'border-white/[0.08] bg-[#090811] hover:border-violet-400/35'
                }`}
              >
                <BkashLogo size="sm" showText={true} />
              </button>
              <button
                type="button"
                onClick={() => setBindType('Nagad')}
                className={`p-2.5 rounded-xl border transition-all flex items-center justify-center ${
                  bindType === 'Nagad'
                    ? 'bg-violet-500/18 border-violet-400/70 ring-1 ring-violet-500/30'
                    : 'border-white/[0.08] bg-[#090811] hover:border-violet-400/35'
                }`}
              >
                <NagadLogo size="sm" showText={true} />
              </button>
            </div>

            <form onSubmit={handleBindSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  11-Digit {bindType} Number
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  value={bindNumberInput}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
                    setBindNumberInput(digits);
                    if (bindError) setBindError(null);
                  }}
                  placeholder="01XXXXXXXXX"
                  className="w-full bg-[#090811] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs font-bold font-mono text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-400/60 tabular-nums"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-violet-400" />
                  <span>Account Login Password</span>
                </label>
                <input
                  type="password"
                  value={bindPassword}
                  onChange={(e) => {
                    setBindPassword(e.target.value);
                    if (bindError) setBindError(null);
                  }}
                  placeholder="Enter your registration/login password"
                  className="w-full bg-[#090811] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs font-medium text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-400/60"
                  required
                />
              </div>

              {bindError && (
                <div className="p-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-300 text-[11px] font-semibold flex items-start gap-1.5">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{bindError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowBindModal(false);
                    setBindError(null);
                    setBindPassword('');
                  }}
                  className="py-2.5 min-h-[42px] rounded-xl dw-btn-obsidian text-zinc-200 font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBinding}
                  className="py-2.5 min-h-[42px] rounded-xl dw-btn-primary text-white font-bold text-xs disabled:opacity-60"
                >
                  {isBinding ? 'Verifying...' : 'Bind Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
