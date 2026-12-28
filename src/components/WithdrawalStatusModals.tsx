import React from 'react';
import { Check } from 'lucide-react';
import { WithdrawRequest } from '../types';

interface WithdrawalSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDemo?: boolean;
}

export const WithdrawalSuccessModal: React.FC<WithdrawalSuccessModalProps> = ({
  isOpen,
  onClose,
  isDemo
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[105] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[330px] bg-[#0D0D12] rounded-3xl px-6 pt-8 pb-6 border border-violet-500/20 shadow-2xl text-center space-y-5 relative overflow-hidden"
      >
        {/* Celebratory Checkmark Badge + Confetti Accents (Cyan-Teal Brand Palette) */}
        <div className="relative flex items-center justify-center pt-1 pb-1">
          <span className="absolute -top-1 left-14 w-3 h-1 bg-amber-400 rounded-full rotate-[28deg]" />
          <span className="absolute top-3 left-11 w-2.5 h-2.5 bg-emerald-500 rounded-full" />
          <span className="absolute bottom-2 left-12 w-2.5 h-1 bg-cyan-400 rounded-full -rotate-[24deg]" />
          <span className="absolute -top-2 right-16 w-2 h-2 bg-cyan-500 rounded-full" />
          <span className="absolute top-1 right-11 w-3.5 h-1 bg-amber-400 rounded-full -rotate-[52deg]" />
          <span className="absolute bottom-2 right-12 w-3 h-3 border-2 border-cyan-500 border-t-transparent rounded-full rotate-45" />

          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#13131C] via-[#2B0F14] to-[#311016] text-white flex items-center justify-center shadow-[0_10px_28px_rgba(42, 52, 87,0.38)] ring-4 ring-cyan-50">
            <Check className="w-8 h-8 stroke-[3.2]" />
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-lg font-black text-zinc-100 tracking-tight">
            Withdrawal request successful
          </h3>
          <p className="text-xs font-medium text-zinc-400 leading-relaxed">
            {isDemo
              ? 'Your demo withdrawal was completed instantly! Check your withdrawal history below.'
              : 'We will complete the withdrawal within 2 hours! Please wait patiently...'}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-3 rounded-full bg-gradient-to-r from-[#13131C] via-[#2B0F14] to-[#311016] text-white font-black text-sm shadow-md hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
        >
          Confirm
        </button>
      </div>
    </div>
  );
};

interface WithdrawalReturnedModalProps {
  withdraw: WithdrawRequest | null;
  onViewWallet: () => void;
  onWithdrawAgain: () => void;
  onDismiss: () => void;
}

export const WithdrawalReturnedModal: React.FC<WithdrawalReturnedModalProps> = ({
  withdraw,
  onViewWallet,
  onWithdrawAgain,
  onDismiss
}) => {
  if (!withdraw) return null;

  const orderRef = withdraw.orderId || withdraw.id;
  const methodDisplay =
    withdraw.method === 'USDT' ? 'USDT' : `E-Wallet (${withdraw.method})`;

  return (
    <div
      className="fixed inset-0 z-[106] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
      onClick={onDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[338px] bg-[#0D0D12] rounded-3xl px-6 pt-7 pb-6 border border-violet-500/20 shadow-2xl text-center space-y-5"
      >
        <div className="flex justify-center">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-violet-500 to-orange-500 text-white flex items-center justify-center shadow-[0_8px_22px_rgba(245,158,11,0.34)] ring-4 ring-amber-50">
            <span className="text-2xl font-black leading-none select-none">!</span>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-lg font-black text-zinc-100 tracking-tight">
            Withdrawal returned
          </h3>

          <p className="text-[13px] font-semibold text-zinc-300 leading-relaxed">
            Your {methodDisplay} withdrawal order{' '}
            <span className="font-mono font-bold text-zinc-100 break-all">
              {orderRef}
            </span>{' '}
            (amount{' '}
            <span className="font-black text-violet-400 tabular-nums">
              ৳{Number(withdraw.amount || 0).toFixed(2)}
            </span>
            ) has been returned.{' '}
            {withdraw.skipAutoRefund
              ? 'Please review your wallet balance and remarks.'
              : 'The funds are back in your wallet balance.'}
          </p>

          {(withdraw.userMessage || withdraw.rejectionReason) && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-500/25 text-[11px] font-bold text-amber-400">
              {withdraw.userMessage || withdraw.rejectionReason}
            </div>
          )}

          <p className="text-xs font-medium text-zinc-400 leading-relaxed">
            Please resubmit your withdrawal request. We recommend staying in the app for 15–30 minutes after submitting it.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onViewWallet}
            className="min-h-[44px] py-2.5 px-3 rounded-full bg-[#0D0D12] border-2 border-cyan-500 text-violet-400 hover:bg-violet-500/18 font-black text-xs active:scale-[0.98] transition-all cursor-pointer"
          >
            View Wallet
          </button>
          <button
            type="button"
            onClick={onWithdrawAgain}
            className="min-h-[44px] py-2.5 px-3 rounded-full bg-gradient-to-r from-[#13131C] via-[#2B0F14] to-[#311016] text-white font-black text-xs shadow-md hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
          >
            Withdraw Again
          </button>
        </div>
      </div>
    </div>
  );
};
