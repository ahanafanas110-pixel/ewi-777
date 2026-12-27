import React from 'react';
import { Copy, Check } from 'lucide-react';
import type { WinGoResult } from '../types';

export interface LotteryTradeCardData {
  id: string;
  orderNumber: string;
  periodNumber: string;
  orderTime: string;
  purchaseAmount: number;
  quantity: number;
  selectionShort: string;
  selectionFull: string;
  selectionTone: 'orange' | 'blue' | 'green' | 'red' | 'violet' | 'cyan' | 'slate';
  status: 'pending' | 'won' | 'lost';
  winAmount?: number;
  countdownSec?: number;
  gameKind: 'wingo' | 'ewi_wingo' | 'k3' | 'd5';
  wingoResult?: {
    number: number;
    color: WinGoResult['color'];
    size: 'big' | 'small';
  };
  k3Result?: {
    dice: [number, number, number];
    sum: number;
    size: 'Big' | 'Small';
    parity: 'Even' | 'Odd';
  };
  d5Result?: {
    digits: [number, number, number, number, number];
    sum: number;
    size: 'Big' | 'Small';
    parity: 'Even' | 'Odd';
  };
}

interface LotteryTradeDetailCardProps {
  item: LotteryTradeCardData;
  isExpanded: boolean;
  onToggle: () => void;
  onCopyOrderNumber?: (orderNo: string) => void;
}

const BADGE_BG: Record<LotteryTradeCardData['selectionTone'], string> = {
  orange: 'bg-gradient-to-br from-[#FFA852] to-[#FF9B3D] text-white',
  blue: 'bg-gradient-to-br from-[#6BA6FF] to-[#5694F8] text-white',
  green: 'bg-gradient-to-br from-emerald-500 to-emerald-600 text-white',
  red: 'bg-gradient-to-br from-rose-500 to-rose-600 text-white',
  violet: 'bg-gradient-to-br from-purple-500 to-purple-700 text-white',
  cyan: 'bg-gradient-to-br from-cyan-500 to-teal-600 text-white',
  slate: 'bg-gradient-to-br from-slate-600 to-slate-800 text-white'
};

export function buildLotteryOrderNumber(prefix: 'WG' | 'DW' | 'K3' | 'D5', id: string, epochMs?: number): string {
  const d = new Date(epochMs || Date.now());
  const stamp = [
    d.getUTCFullYear(),
    String(d.getUTCMonth() + 1).padStart(2, '0'),
    String(d.getUTCDate()).padStart(2, '0'),
    String(d.getUTCHours()).padStart(2, '0'),
    String(d.getUTCMinutes()).padStart(2, '0'),
    String(d.getUTCSeconds()).padStart(2, '0')
  ].join('');
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (Math.imul(31, hash) + id.charCodeAt(i)) >>> 0;
  }
  const tail = `${String(hash).padStart(10, '0')}${String((hash * 2654435761) >>> 0).slice(0, 4)}`.slice(0, 14);
  return `${prefix}${stamp}${tail}`;
}

export function formatFullOrderTimestamp(epochMs = Date.now(), offsetMinutes = 360): string {
  const shifted = new Date(epochMs + offsetMinutes * 60000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  const ss = String(shifted.getUTCSeconds()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}:${ss}`;
}

export function fallbackOrderTimestamp(periodNumber: string, shortTime: string, offsetMinutes = 360): string {
  const digits = String(periodNumber || '').replace(/[^0-9]/g, '');
  if (digits.length >= 8 && (digits.startsWith('202') || digits.startsWith('203'))) {
    const y = digits.slice(0, 4);
    const m = digits.slice(4, 6);
    const d = digits.slice(6, 8);
    if (/^\d{2}:\d{2}:\d{2}$/.test(shortTime)) {
      return `${y}-${m}-${d} ${shortTime}`;
    }
    return `${y}-${m}-${d} ${shortTime || '00:00:00'}`;
  }
  const shifted = new Date(Date.now() + offsetMinutes * 60000);
  const datePart = shifted.toISOString().slice(0, 10);
  return shortTime && shortTime.length >= 10 ? shortTime : `${datePart} ${shortTime || '00:00:00'}`;
}

export const LotteryTradeDetailCard: React.FC<LotteryTradeDetailCardProps> = ({
  item,
  isExpanded,
  onToggle,
  onCopyOrderNumber
}) => {
  const [copied, setCopied] = React.useState(false);

  const taxAmount = +(item.purchaseAmount * 0.02).toFixed(2);
  const amountAfterTax = +Math.max(0, item.purchaseAmount - taxAmount).toFixed(2);
  const netWinAmount =
    item.status === 'won'
      ? Number(item.winAmount || 0)
      : item.status === 'lost'
      ? -item.purchaseAmount
      : 0;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    const text = item.orderNumber;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
    onCopyOrderNumber?.(text);
  };

  return (
    <div className="bg-[#0D0D12] rounded-2xl border border-white/[0.09] shadow-2xs overflow-hidden transition-all">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        className="w-full px-3.5 py-3 flex items-center justify-between gap-2.5 text-left hover:bg-white/[0.08] active:bg-white/[0.10] transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-xs px-1 text-center leading-tight shadow-xs flex-shrink-0 ${BADGE_BG[item.selectionTone]}`}
          >
            <span className="truncate max-w-full">{item.selectionShort}</span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-extrabold text-[13px] text-zinc-100 tabular-nums truncate">
                {item.periodNumber}
              </span>
              <span className="text-[10px] text-zinc-400 leading-none">
                {isExpanded ? '▴' : '▾'}
              </span>
            </div>
            <div className="text-[11px] font-medium text-zinc-400 mt-0.5 tabular-nums">
              {item.orderTime}
            </div>
          </div>
        </div>

        <div className="text-right flex-shrink-0">
          <div className="flex justify-end">
            <span
              className={`inline-flex items-center justify-center min-w-[66px] px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold ${
                item.status === 'won'
                  ? 'border-emerald-500/70 text-emerald-400 bg-emerald-500/15'
                  : item.status === 'lost'
                  ? 'border-rose-400/70 text-rose-400 bg-rose-500/15'
                  : 'border-purple-500/60 text-purple-300 bg-purple-500/15'
              }`}
            >
              {item.status === 'won'
                ? 'Win'
                : item.status === 'lost'
                ? 'Lose'
                : typeof item.countdownSec === 'number'
                ? `${item.countdownSec}s`
                : 'Pending'}
            </span>
          </div>
          <div
            className={`text-xs font-black mt-1 tabular-nums flex items-center justify-end gap-1 ${
              item.status === 'won'
                ? 'text-emerald-400'
                : item.status === 'lost'
                ? 'text-rose-400'
                : 'text-purple-300'
            }`}
          >
            <img
              src="/assets/brand/gold-coin-transparent.png"
              alt=""
              aria-hidden="true"
              className="w-3.5 h-3.5 object-contain flex-shrink-0"
              draggable={false}
            />
            <span>
              {item.status === 'won'
                ? `+৳${netWinAmount.toFixed(2)}`
                : item.status === 'lost'
                ? `-৳${item.purchaseAmount.toFixed(2)}`
                : `৳${item.purchaseAmount.toFixed(2)}`}
            </span>
          </div>
        </div>
      </button>

      {isExpanded && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-white/[0.06] bg-[#0D0D12] space-y-2 animate-fade-in">
          <div className="text-sm font-black text-zinc-100">Details</div>

          <div className="bg-[#111117] rounded-xl px-3 py-2.5 space-y-1">
            <div className="text-[11px] font-semibold text-zinc-400">Order number</div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-zinc-100 break-all tabular-nums">
                {item.orderNumber}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="p-1.5 rounded-lg bg-[#0D0D12] border border-white/[0.09] text-zinc-400 hover:text-violet-300 hover:border-cyan-300 active:scale-95 flex-shrink-0"
                aria-label="Copy Order Number"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="bg-[#111117] rounded-xl px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-400">Period</span>
            <span className="font-mono font-bold text-zinc-100 tabular-nums">{item.periodNumber}</span>
          </div>

          <div className="bg-[#111117] rounded-xl px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-400">Purchase amount</span>
            <span className="font-bold text-zinc-100 tabular-nums">৳{item.purchaseAmount.toFixed(2)}</span>
          </div>

          <div className="bg-[#111117] rounded-xl px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-400">Quantity</span>
            <span className="font-bold text-zinc-100 tabular-nums">{item.quantity}</span>
          </div>

          <div className="bg-[#111117] rounded-xl px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-400">Amount after tax</span>
            <span className="font-extrabold text-rose-500 tabular-nums">৳{amountAfterTax.toFixed(2)}</span>
          </div>

          <div className="bg-[#111117] rounded-xl px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-400">Tax</span>
            <span className="font-bold text-zinc-300 tabular-nums">৳{taxAmount.toFixed(2)}</span>
          </div>

          <div className="bg-[#111117] rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-zinc-400">Result</span>
            <div className="flex items-center justify-end gap-1.5 flex-wrap font-extrabold">
              {item.status === 'pending' ? (
                <span className="text-violet-300">Waiting result...</span>
              ) : item.wingoResult ? (
                <>
                  <span className="text-zinc-100 tabular-nums">{item.wingoResult.number}</span>
                  {(item.wingoResult.color === 'green' || item.wingoResult.color === 'green-violet') && (
                    <span className="text-emerald-400">Green</span>
                  )}
                  {(item.wingoResult.color === 'red' || item.wingoResult.color === 'red-violet') && (
                    <span className="text-rose-400">Red</span>
                  )}
                  {item.wingoResult.color.includes('violet') && (
                    <span className="text-purple-600">Violet</span>
                  )}
                  <span className={item.wingoResult.size === 'big' ? 'text-[#F97316]' : 'text-[#3B82F6]'}>
                    {item.wingoResult.size === 'big' ? 'Big' : 'Small'}
                  </span>
                </>
              ) : item.k3Result ? (
                <>
                  <span className="font-mono text-zinc-100 tabular-nums">
                    [{item.k3Result.dice.join('-')}]
                  </span>
                  <span className="text-zinc-100 tabular-nums">Sum {item.k3Result.sum}</span>
                  <span className={item.k3Result.size === 'Big' ? 'text-[#F97316]' : 'text-[#3B82F6]'}>
                    {item.k3Result.size}
                  </span>
                  <span className={item.k3Result.parity === 'Even' ? 'text-emerald-400' : 'text-indigo-600'}>
                    {item.k3Result.parity}
                  </span>
                </>
              ) : item.d5Result ? (
                <>
                  <span className="font-mono text-zinc-100 tabular-nums">
                    {item.d5Result.digits.join(' ')}
                  </span>
                  <span className="text-zinc-400 tabular-nums">Sum {item.d5Result.sum}</span>
                  <span className={item.d5Result.size === 'Big' ? 'text-[#F97316]' : 'text-[#3B82F6]'}>
                    {item.d5Result.size}
                  </span>
                  <span className={item.d5Result.parity === 'Even' ? 'text-emerald-400' : 'text-indigo-600'}>
                    {item.d5Result.parity}
                  </span>
                </>
              ) : (
                <span className="text-zinc-400">Settled</span>
              )}
            </div>
          </div>

          <div className="bg-[#111117] rounded-xl px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-400">Select</span>
            <span className="font-bold text-zinc-100">{item.selectionFull}</span>
          </div>

          <div className="bg-[#111117] rounded-xl px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-400">Status</span>
            <span
              className={`font-extrabold ${
                item.status === 'won'
                  ? 'text-emerald-400'
                  : item.status === 'lost'
                  ? 'text-rose-400'
                  : 'text-violet-300'
              }`}
            >
              {item.status === 'won' ? 'Win' : item.status === 'lost' ? 'Lose' : 'Pending'}
            </span>
          </div>

          <div className="bg-[#111117] rounded-xl px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-400">Win/lose</span>
            <span
              className={`font-extrabold tabular-nums ${
                item.status === 'won'
                  ? 'text-emerald-400'
                  : item.status === 'lost'
                  ? 'text-rose-400'
                  : 'text-violet-300'
              }`}
            >
              {item.status === 'won'
                ? `+ ৳${netWinAmount.toFixed(2)}`
                : item.status === 'lost'
                ? `- ৳${item.purchaseAmount.toFixed(2)}`
                : 'Pending'}
            </span>
          </div>

          <div className="bg-[#111117] rounded-xl px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-400">Order time</span>
            <span className="font-mono font-bold text-zinc-300 tabular-nums">{item.orderTime}</span>
          </div>
        </div>
      )}
    </div>
  );
};
