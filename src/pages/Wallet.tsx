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
  DepositPastelIcon,
  WithdrawPastelIcon,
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
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      <Header title={getTranslation(language, 'wallet')} showBack={false} />

      <div className="p-4 space-y-4">
        <div className="bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] rounded-3xl p-5 text-white shadow-md relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-zinc-300 font-semibold mb-1">
            <span>{getTranslation(language, 'totalBalance')}</span>
            <button
              type="button"
              onClick={() => showToast('Balance updated')}
              className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 active:rotate-180 transition-transform"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="text-3xl font-black tracking-tight mb-3 tabular-nums">
            ৳{(user?.balance || 0).toFixed(2)}
          </div>

          {(user?.lockedBalance || 0) > 0 && (
            <div className="grid grid-cols-2 gap-2 mb-3 bg-black/30 rounded-xl px-3 py-2 border border-violet-500/25 text-[11px] tabular-nums">
              <div>
                <div className="text-violet-300/80 text-[10px] font-bold">{getTranslation(language, 'playableWithdrawable')}</div>
                <div className="font-black text-white">
                  ৳{Math.max(0, (user?.balance || 0) - (user?.lockedBalance || 0)).toFixed(2)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-amber-300 text-[10px] font-bold flex items-center justify-end gap-1">
                  <Lock className="w-2.5 h-2.5" />
                  <span>{getTranslation(language, 'onHoldBlocked')}</span>
                </div>
                <div className="font-black text-amber-200">
                  ৳{(user?.lockedBalance || 0).toFixed(2)}
                </div>
                <div className="text-[9px] text-amber-100/80">{getTranslation(language, 'waitForAdminRelease')}</div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('deposit');
                window.location.hash = '#/deposit';
              }}
              className="py-3 min-h-[44px] rounded-full bg-[#0D0D12] text-zinc-100 font-black text-xs shadow-sm hover:brightness-105 active:scale-98 transition-all flex items-center justify-center gap-1.5"
            >
              <DepositPastelIcon size={18} />
              <span>{getTranslation(language, 'deposit')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('withdraw');
                window.location.hash = '#/withdraw';
              }}
              className="py-3 min-h-[44px] rounded-full bg-white/20 text-white font-black text-xs shadow-sm hover:bg-white/30 active:scale-98 transition-all flex items-center justify-center gap-1.5 backdrop-blur-xs"
            >
              <WithdrawPastelIcon size={18} />
              <span>{getTranslation(language, 'withdraw')}</span>
            </button>
          </div>
        </div>

        <div className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold text-zinc-100">{getTranslation(language, 'turnoverRequirement')}</span>
            <span
              className={`font-black text-xs tabular-nums ${
                remainingTurnover === 0 ? 'text-emerald-400' : 'text-violet-400'
              }`}
            >
              {remainingTurnover === 0
                ? getTranslation(language, 'completedWithdrawAvailable')
                : `৳${remainingTurnover.toFixed(2)}`}
            </span>
          </div>

          <div className="w-full bg-violet-500/20 h-2 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] h-full rounded-full transition-all"
              style={{
                width: `${
                  !user?.turnoverRequired || user.turnoverRequired === 0
                    ? 100
                    : Math.min(100, ((user?.turnoverCompleted || 0) / user.turnoverRequired) * 100)
                }%`
              }}
            />
          </div>

          <div className="flex justify-between text-[10px] text-zinc-400 tabular-nums">
            <span>{getTranslation(language, 'completed')}: ৳{(user?.turnoverCompleted || 0).toFixed(2)}</span>
            <span>{getTranslation(language, 'target')}: ৳{(user?.turnoverRequired || 0).toFixed(2)}</span>
          </div>
        </div>

        <div className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-xs text-zinc-100 flex items-center gap-1.5">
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
              className="text-[11px] font-bold text-white bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] hover:brightness-105 px-3 py-1.5 rounded-full shadow-2xs active:scale-95 transition-all flex items-center gap-1"
            >
              <span>
                {((user.boundWallets || []).length || ((user.boundBkash ? 1 : 0) + (user.boundNagad ? 1 : 0))) >= 2
                  ? 'Modify Wallet'
                  : getTranslation(language, 'addAccount')}
              </span>
            </button>
          </div>

          <p className="text-[10px] text-zinc-400 leading-tight">
            Security Rule: Each account can bind up to <strong>2 E-Wallets</strong>, and each number can only be linked <strong>once</strong> across the platform.
          </p>

          <div className="space-y-2">
            {(user.boundWallets && user.boundWallets.length > 0) ? (
              user.boundWallets.map((w) => (
                <div
                  key={w.id}
                  className="p-3 rounded-2xl bg-[#111117] border border-white/[0.09] flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    {w.type === 'bKash' ? (
                      <BkashLogo size="sm" showText={true} />
                    ) : w.type === 'Nagad' ? (
                      <NagadLogo size="sm" showText={true} />
                    ) : (
                      <span className="px-2 py-1 rounded-lg bg-cyan-600 text-white font-black text-[10px] uppercase">
                        {w.type}
                      </span>
                    )}
                    <div>
                      <div className="font-mono text-xs font-black text-zinc-100 tracking-wide">
                        {w.number}
                      </div>
                      <div className="text-[9px] text-slate-400 mt-0.5">
                        {w.accountName ? `${w.accountName} · ` : ''}{w.addedAt}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] text-violet-400 font-extrabold bg-violet-500/12 px-2 py-0.5 rounded-full border border-violet-500/28">
                    Bound
                  </span>
                </div>
              ))
            ) : (user.boundBkash || user.boundNagad) ? (
              <div className="grid grid-cols-2 gap-2 text-xs">
                {user.boundBkash && (
                  <div className="p-3 rounded-2xl bg-[#111117] border border-white/[0.09] space-y-1">
                    <BkashLogo size="sm" showText={true} />
                    <div className="font-mono text-xs font-black text-zinc-100">
                      {user.boundBkash}
                    </div>
                    <span className="text-[9px] text-violet-400 font-bold block">Bound</span>
                  </div>
                )}
                {user.boundNagad && (
                  <div className="p-3 rounded-2xl bg-[#111117] border border-white/[0.09] space-y-1">
                    <NagadLogo size="sm" showText={true} />
                    <div className="font-mono text-xs font-black text-zinc-100">
                      {user.boundNagad}
                    </div>
                    <span className="text-[9px] text-violet-400 font-bold block">Bound</span>
                  </div>
                )}
              </div>
            ) : (
              <div
                onClick={() => setShowBindModal(true)}
                className="p-4 rounded-2xl border-2 border-dashed border-white/[0.14] text-center cursor-pointer hover:bg-white/[0.06] transition-all"
              >
                <div className="text-xs font-extrabold text-zinc-300">No account linked yet</div>
                <div className="text-[10px] text-violet-400 font-medium mt-0.5">
                  Click here to link your official bKash or Nagad number
                </div>
              </div>
            )}
          </div>
        </div>

        <div
          onClick={() => {
            setActiveTab('safe');
            window.location.hash = '#/safe';
          }}
          className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-2xs flex items-center justify-between cursor-pointer active:scale-98 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-violet-500/12 flex items-center justify-center shadow-2xs">
              <PinkSafePlateLogo size={36} />
            </div>
              <div>
                <div className="font-extrabold text-xs text-zinc-100 flex items-center gap-1.5">
                  <span>{getTranslation(language, 'safeVaultMenu')}</span>
                  <span className="text-[10px] text-violet-400 font-bold">
                    · {getTranslation(language, 'interestRate')}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                  {getTranslation(language, 'balance')}: ৳{(user?.safeBalance || 0).toFixed(2)}
                </div>
              </div>
            </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setHistoryFilterTab('deposit');
              setActiveTab('transaction-history');
              window.location.hash = '#/transaction-history';
            }}
            className="bg-[#0D0D12] rounded-2xl p-3.5 border border-white/[0.09] shadow-2xs flex items-center gap-3 text-left active:scale-98 transition-all"
          >
            <DepositHistoryGridIcon size={36} />
            <div className="min-w-0">
              <div className="font-extrabold text-xs text-zinc-100 truncate">{getTranslation(language, 'myDepositHistory')}</div>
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
            className="bg-[#0D0D12] rounded-2xl p-3.5 border border-white/[0.09] shadow-2xs flex items-center gap-3 text-left active:scale-98 transition-all"
          >
            <WithdrawHistoryGridIcon size={36} />
            <div className="min-w-0">
              <div className="font-extrabold text-xs text-zinc-100 truncate">{getTranslation(language, 'myWithdrawHistory')}</div>
              <div className="text-[10px] text-zinc-400 truncate">{getTranslation(language, 'withdraw')}</div>
            </div>
          </button>

        </div>

        <div className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] mb-3">
            <h3 className="font-extrabold text-xs text-zinc-100 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-zinc-400" />
              <span>Recent Transactions</span>
            </h3>
            <button
              type="button"
              onClick={() => {
                setHistoryFilterTab('all');
                setActiveTab('transaction-history');
                window.location.hash = '#/transaction-history';
              }}
              className="text-[11px] text-violet-400 font-bold hover:underline"
            >
              View All
            </button>
          </div>

          <div className="space-y-2.5">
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
                  <div className="py-6 text-center text-xs text-slate-400 font-semibold">
                    No recent transactions yet.
                  </div>
                );
              }
              return recentList.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3 rounded-2xl bg-[#111117] border border-white/[0.09] flex items-center justify-between text-xs"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-[#0D0D12] border border-white/[0.09] rounded-3xl p-5 w-full max-w-sm shadow-2xl space-y-4">
            <h3 className="font-black text-base text-zinc-100">Withdraw Funds</h3>

            {!user.gmailVerified && (
              <div className="p-3 rounded-2xl bg-amber-500/12 border border-amber-500/30 text-amber-400 text-xs flex items-start justify-between gap-2">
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
                  className="px-2.5 py-1 rounded-full bg-cyan-600 text-white text-[10px] font-black whitespace-nowrap"
                >
                  Verify
                </button>
              </div>
            )}

            {withdrawDisabled && (
              <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-400 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <div>
                  <strong>System Paused:</strong> Withdrawals are currently paused by the administrator.
                </div>
              </div>
            )}

            {remainingTurnover > 0 && (
              <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-400 text-xs flex items-start gap-2">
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
                className={`p-2.5 rounded-2xl text-xs font-bold border-2 transition-all flex items-center justify-between ${
                  withdrawMethod === 'bKash'
                    ? 'bg-violet-500/12 border-cyan-500 text-violet-400 ring-1 ring-cyan-500/30'
                    : 'border-white/[0.09] text-zinc-400 bg-[#0D0D12] hover:bg-white/[0.06]'
                }`}
              >
                <BkashLogo size="sm" showText={true} />
                <span className="text-[10px] text-zinc-400 font-mono">
                  {user.boundBkash ? user.boundBkash.slice(-4) : 'Unset'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setWithdrawMethod('Nagad')}
                className={`p-2.5 rounded-2xl text-xs font-bold border-2 transition-all flex items-center justify-between ${
                  withdrawMethod === 'Nagad'
                    ? 'bg-violet-500/12 border-cyan-500 text-violet-400 ring-1 ring-cyan-500/30'
                    : 'border-white/[0.09] text-zinc-400 bg-[#0D0D12] hover:bg-white/[0.06]'
                }`}
              >
                <NagadLogo size="sm" showText={true} />
                <span className="text-[10px] text-zinc-400 font-mono">
                  {user.boundNagad ? user.boundNagad.slice(-4) : 'Unset'}
                </span>
              </button>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-zinc-300 block mb-1">
                  Withdraw Amount (৳)
                </label>
                <input
                  type="number"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  min={minWithdraw}
                  max={Math.min(50000, Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)))}
                  className="w-full bg-[#111117] border border-white/[0.09] rounded-xl px-3 py-2 font-bold text-zinc-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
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
                <label className="font-bold text-zinc-300 block mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-violet-400" />
                  <span>Enter Login Password (Security Verification)</span>
                </label>
                <input
                  type="password"
                  value={loginPasswordInput}
                  onChange={(e) => setLoginPasswordInput(e.target.value)}
                  placeholder="Enter your account login password"
                  className="w-full bg-[#111117] border border-white/[0.09] rounded-xl px-3 py-2 font-bold text-zinc-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWithdrawModal(false)}
                  className="py-2.5 rounded-full bg-[#16161F] text-zinc-300 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!user.gmailVerified || remainingTurnover > 0 || withdrawDisabled}
                  className="py-2.5 rounded-full bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white font-extrabold text-xs shadow-md disabled:opacity-50"
                >
                  {withdrawDisabled ? 'Paused' : !user.gmailVerified ? 'Verify Gmail First' : 'Confirm Withdraw'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBindModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-[#0D0D12] border border-white/[0.09] rounded-3xl p-5 w-full max-w-sm shadow-2xl space-y-4">
            <h3 className="font-black text-base text-zinc-100">
              Link bKash / Nagad Wallet
            </h3>
            <p className="text-[11px] text-zinc-400 leading-normal">
              Platform rule: Each account supports at most <strong>2 E-Wallets</strong>, and each number can only ever be added <strong>once</strong> across the entire site.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBindType('bKash')}
                className={`p-2.5 rounded-2xl border-2 transition-all flex items-center justify-center ${
                  bindType === 'bKash'
                    ? 'bg-violet-500/12 border-cyan-500 ring-1 ring-cyan-500/30'
                    : 'border-white/[0.09] bg-[#0D0D12] hover:bg-white/[0.06]'
                }`}
              >
                <BkashLogo size="sm" showText={true} />
              </button>
              <button
                type="button"
                onClick={() => setBindType('Nagad')}
                className={`p-2.5 rounded-2xl border-2 transition-all flex items-center justify-center ${
                  bindType === 'Nagad'
                    ? 'bg-violet-500/12 border-cyan-500 ring-1 ring-cyan-500/30'
                    : 'border-white/[0.09] bg-[#0D0D12] hover:bg-white/[0.06]'
                }`}
              >
                <NagadLogo size="sm" showText={true} />
              </button>
            </div>

            <form onSubmit={handleBindSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">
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
                  className="w-full bg-[#111117] border border-white/[0.09] rounded-xl px-3 py-2 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1 flex items-center gap-1">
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
                  className="w-full bg-[#111117] border border-white/[0.09] rounded-xl px-3 py-2 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  required
                />
              </div>

              {bindError && (
                <div className="p-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-400 text-[11px] font-bold flex items-start gap-1.5">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{bindError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowBindModal(false);
                    setBindError(null);
                    setBindPassword('');
                  }}
                  className="py-2.5 rounded-full bg-[#16161F] text-zinc-300 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBinding}
                  className="py-2.5 rounded-full bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white font-extrabold text-xs shadow-md disabled:opacity-60"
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
