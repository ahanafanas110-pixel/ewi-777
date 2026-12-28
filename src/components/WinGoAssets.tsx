import React, { useEffect } from 'react';
import { WinGoPopupResult } from '../types';

interface WinGoBallProps {
  number: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Glossy 3D Lottery Ball (0–9) matching official WinGo 3D ball aesthetic:
 * - 0: Red + Violet diagonal split rim, Violet numeral
 * - 5: Green + Violet diagonal split rim, Green-Violet numeral
 * - 1, 3, 7, 9: Green rim, Green numeral
 * - 2, 4, 6, 8: Red rim, Red numeral
 */
export const WinGoBall: React.FC<WinGoBallProps> = ({
  number,
  size = 'md',
  className = ''
}) => {
  const n = Math.min(9, Math.max(0, Math.round(number)));
  const [imgFailed, setImgFailed] = React.useState(false);

  const sizeMap = {
    xs: { outer: 'w-6 h-6', inner: 'w-[15px] h-[15px]', text: 'text-[10px]' },
    sm: { outer: 'w-7 h-7', inner: 'w-[18px] h-[18px]', text: 'text-xs' },
    md: { outer: 'w-12 h-12', inner: 'w-8 h-8', text: 'text-xl' },
    lg: { outer: 'w-14 h-14', inner: 'w-9 h-9', text: 'text-2xl' }
  }[size];

  if (!imgFailed) {
    return (
      <div
        className={`relative rounded-full inline-flex items-center justify-center select-none flex-shrink-0 ${sizeMap.outer} ${className}`}
      >
        <img
          src={`/assets/brand/wingo-ball-${n}.png`}
          alt={`WinGo ${n}`}
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(15,23,42,0.18)] select-none"
        />
      </div>
    );
  }

  const isZero = n === 0;
  const isFive = n === 5;
  const isGreen = [1, 3, 7, 9].includes(n);

  const rimBackground = isZero
    ? 'linear-gradient(135deg, #F04444 0%, #EE3B3B 49%, #A84BF9 51%, #9939F5 100%)'
    : isFive
    ? 'linear-gradient(135deg, #3BD47E 0%, #24B865 49%, #A84BF9 51%, #9939F5 100%)'
    : isGreen
    ? 'linear-gradient(155deg, #4FE18E 0%, #25B864 60%, #19944E 100%)'
    : 'linear-gradient(155deg, #FF6464 0%, #EC3A3A 60%, #C82323 100%)';

  const innerGradient = isZero
    ? 'radial-gradient(circle at 38% 30%, #FFFFFF 0%, #F9EEFF 65%, #E7CEFF 100%)'
    : isFive
    ? 'radial-gradient(circle at 38% 30%, #FFFFFF 0%, #F1ECFF 65%, #DEC8FF 100%)'
    : isGreen
    ? 'radial-gradient(circle at 38% 30%, #FFFFFF 0%, #ECFFF4 65%, #BFF2D4 100%)'
    : 'radial-gradient(circle at 38% 30%, #FFFFFF 0%, #FFF1F1 65%, #FACBC9 100%)';

  const digitColorClass = isZero
    ? 'text-[#993CF4]'
    : isFive
    ? 'bg-gradient-to-br from-[#28B86A] via-[#6F78DC] to-[#993CF4] bg-clip-text text-transparent'
    : isGreen
    ? 'text-[#21A65B]'
    : 'text-[#E33838]';

  return (
    <div
      className={`relative rounded-full inline-flex items-center justify-center select-none shadow-[0_4px_10px_rgba(15,23,42,0.18)] overflow-hidden flex-shrink-0 ${sizeMap.outer} ${className}`}
      style={{ background: rimBackground }}
    >
      <span
        className={`relative z-10 rounded-full flex items-center justify-center shadow-[inset_0_2px_4px_rgba(0,0,0,0.08)] ${sizeMap.inner}`}
        style={{ background: innerGradient }}
      >
        <span className={`font-black leading-none tracking-tight ${sizeMap.text} ${digitColorClass}`}>
          {n}
        </span>
      </span>
    </div>
  );
};

interface CountdownOverlayProps {
  seconds: number;
}

export const WinGoCountdownOverlay: React.FC<CountdownOverlayProps> = ({ seconds }) => {
  if (seconds > 5 || seconds <= 0) return null;

  const pct = Math.max(0, Math.min(1, seconds / 5));
  const circumference = 2 * Math.PI * 52;
  const dashOffset = circumference * (1 - pct);

  return (
    <div
      className="absolute inset-0 z-20 rounded-2xl bg-[#050507]/80 backdrop-blur-[6px] flex flex-col items-center justify-center px-6 select-none"
      role="status"
      aria-live="polite"
    >
      <div className="relative w-32 h-32 flex items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute inset-2 rounded-full bg-violet-500/20 blur-xl"
        />
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
          <defs>
            <linearGradient id="wingoLockGrad" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="50%" stopColor="#F43F5E" />
              <stop offset="100%" stopColor="#DC2626" />
            </linearGradient>
          </defs>
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="rgba(9,8,17,0.85)"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="6"
          />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="url(#wingoLockGrad)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 280ms linear' }}
          />
        </svg>
        <span
          key={seconds}
          className="absolute text-[54px] font-display font-black leading-none text-white tabular-nums drop-shadow-[0_0_24px_rgba(220,38,38,0.65)] animate-settle-digit"
        >
          {seconds}
        </span>
      </div>
      <span className="mt-2.5 text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#E5C88B]">
        Drawing Result
      </span>
    </div>
  );
};

interface ResultPopupModalProps {
  popup: WinGoPopupResult | null;
  onClose: () => void;
}

/**
 * WinGo WIN / LOSE Result Modal matching uploaded reference cards:
 * - Bold italic glowing WIN (amber/gold) or LOSE (coral/red) above frosted card
 * - Winning amount (red) / Lost amount (blue) + bold numeric readout
 * - Mode label (WinGo 30sec / 1min / 3min / 5min)
 * - Divider + Period + Result pills (Small/Big, Red/Green, optional Violet, ringed number)
 * - Red "I Know" action button
 */
export const WinGoResultPopupModal: React.FC<ResultPopupModalProps> = ({ popup, onClose }) => {
  useEffect(() => {
    if (!popup) return;
    const timeout = setTimeout(() => {
      onClose();
    }, 6500);
    return () => clearTimeout(timeout);
  }, [popup, onClose]);

  if (!popup) return null;

  const isWin = popup.status === 'won';
  const modeLabel =
    popup.mode === '30s'
      ? 'WinGo 30sec'
      : popup.mode === '1m'
      ? 'WinGo 1min'
      : popup.mode === '3m'
      ? 'WinGo 3min'
      : 'WinGo 5min';
  const displayTitle = popup.gameLabel || modeLabel;

  const hasGreen = popup.resultColor.includes('green');
  const hasViolet = popup.resultColor.includes('violet');
  const isSmall = popup.resultSize === 'small';
  const num = popup.resultNumber;

  const ballBadgeColor =
    num === 0 || [1, 3, 7, 9].includes(num)
      ? 'bg-[#109B4B]'
      : num === 5
      ? 'bg-gradient-to-br from-[#109B4B] to-[#7C3AED]'
      : 'bg-[#EA3838]';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/65 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[320px] flex flex-col items-center relative pt-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glowing WIN / LOSE Title above card edge */}
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 z-20 pointer-events-none select-none"
          style={{
            textShadow: isWin
              ? '0 0 28px rgba(216, 190, 139, 0.55), 0 4px 12px rgba(0, 0, 0, 0.7)'
              : '0 0 28px rgba(239, 68, 68, 0.65), 0 4px 12px rgba(0, 0, 0, 0.7)'
          }}
        >
          <span
            className={`text-[44px] font-black font-display italic tracking-wider uppercase leading-none bg-clip-text text-transparent ${
              isWin
                ? 'bg-gradient-to-b from-[#FFF3D1] via-[#E5C88B] to-[#B98F47]'
                : 'bg-gradient-to-b from-[#FFB4B4] via-[#F43F5E] to-[#9F1239]'
            }`}
          >
            {isWin ? 'WIN' : 'LOSE'}
          </span>
        </div>

        {/* Smoked Obsidian Glass Result Card */}
        <div
          className={`w-full rounded-2xl px-6 pt-8 pb-6 dw-glass-accent text-center ${
            isWin ? 'border-[#E5C88B]/45' : 'border-rose-500/45'
          }`}
        >
          {/* Winning / Lost amount */}
          <div
            className={`text-xs font-semibold uppercase tracking-[0.14em] mb-1 ${
              isWin ? 'text-[#E5C88B]' : 'text-rose-400'
            }`}
          >
            {isWin ? 'Winning amount' : 'Lost amount'}
          </div>
          <div
            className={`text-[40px] font-bold font-display tracking-tight tabular-nums leading-none ${
              isWin ? 'dw-champagne-text' : 'text-rose-400'
            }`}
          >
            ৳{popup.amount.toFixed(2)}
          </div>

          {/* Game Name */}
          <div className="text-[15px] font-bold font-display text-white mt-4 mb-3">
            {displayTitle}
          </div>

          <div className="dw-hairline-gradient my-3" />

          {/* Period & Result Rows */}
          <div className="space-y-2.5 text-xs text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400 font-medium">Period</span>
              <span className="font-mono font-semibold text-zinc-100 tabular-nums tracking-tight">
                {popup.periodNumber}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400 font-medium">Result</span>
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                {Array.isArray(popup.badges) && popup.badges.length > 0 ? (
                  popup.badges.map((badge, idx) => {
                    const toneCls =
                      badge.tone === 'green'
                        ? 'bg-emerald-600/90 border border-emerald-400/35'
                        : badge.tone === 'red'
                        ? 'bg-rose-600/90 border border-rose-400/35'
                        : badge.tone === 'violet'
                        ? 'bg-violet-600/90 border border-violet-400/35'
                        : badge.tone === 'orange'
                        ? 'bg-amber-700/90 border border-amber-400/35'
                        : badge.tone === 'blue'
                        ? 'bg-indigo-700/90 border border-indigo-400/35'
                        : badge.tone === 'amber'
                        ? 'bg-[#2B2316] border border-[#E5C88B]/35 text-[#E5C88B]'
                        : 'bg-zinc-700/90 border border-white/15';
                    return (
                      <span
                        key={`${badge.label}-${idx}`}
                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold text-white ${toneCls}`}
                      >
                        {badge.label}
                      </span>
                    );
                  })
                ) : (
                  <>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold text-white border ${
                        isSmall
                          ? 'bg-indigo-700/90 border-indigo-400/35'
                          : 'bg-amber-700/90 border-amber-400/35'
                      }`}
                    >
                      {isSmall ? 'Small' : 'Big'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold text-white border ${
                        hasGreen
                          ? 'bg-emerald-600/90 border-emerald-400/35'
                          : 'bg-rose-600/90 border-rose-400/35'
                      }`}
                    >
                      {hasGreen ? 'Green' : 'Red'}
                    </span>
                    {hasViolet && (
                      <span className="px-2 py-0.5 rounded-md text-[10.5px] font-bold text-white bg-[#7C3AED]/90 border border-[#C4B5FD]/35">
                        Violet
                      </span>
                    )}
                    <span
                      className={`w-6 h-6 rounded-full border border-white/60 flex items-center justify-center text-[11px] font-black text-white ${ballBadgeColor}`}
                    >
                      {num}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Bottom "Confirm" Button */}
          <button
            type="button"
            onClick={onClose}
            className="mt-6 w-full py-3 rounded-xl dw-btn-primary text-white font-bold text-sm"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
