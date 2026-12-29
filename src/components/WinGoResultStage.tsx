import React, { useEffect, useState, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { WinGoBall } from './WinGoAssets';

interface WinGoHistoryLite {
  periodNumber: string;
  number: number;
  size: 'big' | 'small';
  color: string;
}

interface WinGoResultStageProps {
  latest?: WinGoHistoryLite | null;
  recent: WinGoHistoryLite[];
  isLocked?: boolean;
  label?: string;
}

function getNumberTheme(num: number) {
  if (num === 0) {
    return {
      glow: 'rgba(139, 92, 246, 0.48)',
      sweep: 'from-[#8B5CF6]/18 via-rose-500/10 to-transparent',
      ring: 'border-[#A78BFA]/70',
      orbit: '#A78BFA',
      badge: 'bg-gradient-to-r from-rose-500/25 to-[#7C3AED]/30 border-[#A78BFA]/45 text-[#F3E8FF]',
      colorName: 'Red · Violet',
      accentText: 'text-[#C4B5FD]'
    };
  }
  if (num === 5) {
    return {
      glow: 'rgba(16, 185, 129, 0.46)',
      sweep: 'from-emerald-500/18 via-[#8B5CF6]/10 to-transparent',
      ring: 'border-emerald-400/70',
      orbit: '#34D399',
      badge: 'bg-gradient-to-r from-emerald-500/25 to-[#7C3AED]/30 border-emerald-400/45 text-emerald-200',
      colorName: 'Green · Violet',
      accentText: 'text-emerald-300'
    };
  }
  if (num % 2 === 1) {
    return {
      glow: 'rgba(16, 185, 129, 0.44)',
      sweep: 'from-emerald-500/18 via-emerald-500/6 to-transparent',
      ring: 'border-emerald-400/65',
      orbit: '#10B981',
      badge: 'bg-emerald-500/18 border-emerald-400/40 text-emerald-300',
      colorName: 'Green',
      accentText: 'text-emerald-300'
    };
  }
  return {
    glow: 'rgba(244, 63, 94, 0.46)',
    sweep: 'from-[#EF4444]/20 via-rose-500/8 to-transparent',
    ring: 'border-rose-400/70',
    orbit: '#FB7185',
    badge: 'bg-rose-500/20 border-rose-400/40 text-rose-200',
    colorName: 'Red',
    accentText: 'text-rose-300'
  };
}

/**
 * Unique animated WinGo live draw & result reveal stage.
 * Precision concentric orbital rings, color-reactive ambient sweep,
 * and recessed Last-5 capsule dock.
 */
export const WinGoResultStage: React.FC<WinGoResultStageProps> = ({
  latest,
  recent,
  isLocked = false,
  label = 'Latest Draw'
}) => {
  const [displayNumber, setDisplayNumber] = useState<number>(latest?.number ?? 0);
  const [isRolling, setIsRolling] = useState(false);
  const [justLanded, setJustLanded] = useState(false);
  const lastPeriodRef = useRef<string>(latest?.periodNumber || '');
  const rollTimerRef = useRef<number | null>(null);
  const landTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!latest) return;

    if (!lastPeriodRef.current) {
      lastPeriodRef.current = latest.periodNumber;
      setDisplayNumber(latest.number);
      return;
    }

    if (lastPeriodRef.current !== latest.periodNumber) {
      lastPeriodRef.current = latest.periodNumber;

      if (rollTimerRef.current) window.clearInterval(rollTimerRef.current);
      if (landTimerRef.current) window.clearTimeout(landTimerRef.current);

      setIsRolling(true);
      setJustLanded(false);
      let ticks = 0;
      const totalTicks = 11;

      rollTimerRef.current = window.setInterval(() => {
        ticks += 1;
        if (ticks >= totalTicks) {
          if (rollTimerRef.current) window.clearInterval(rollTimerRef.current);
          setDisplayNumber(latest.number);
          setIsRolling(false);
          setJustLanded(true);
          landTimerRef.current = window.setTimeout(() => {
            setJustLanded(false);
          }, 1800);
        } else {
          setDisplayNumber((ticks * 3 + latest.number) % 10);
        }
      }, 72);
    }

    return () => {
      if (rollTimerRef.current) window.clearInterval(rollTimerRef.current);
      if (landTimerRef.current) window.clearTimeout(landTimerRef.current);
    };
  }, [latest?.periodNumber, latest?.number]);

  if (!latest) return null;

  const activeNum = isRolling ? displayNumber : latest.number;
  const theme = getNumberTheme(activeNum);
  const isBig = activeNum >= 5;
  const trail = recent.slice(0, 5);

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#161015]/95 via-[#0B090E]/96 to-[#130D12]/95 border border-white/[0.09] px-3 py-2.5 shadow-[0_14px_32px_-16px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.07)]">
      {/* Subtle top champagne shimmer hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#E5C88B]/40 to-transparent"
      />
      {/* Color-reactive diagonal ambient sweep behind hero orb */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r ${theme.sweep} transition-colors duration-300`}
      />

      <div className="relative z-10 flex items-center justify-between gap-2.5">
        {/* Left: Concentric Orbital Ball Reveal + Metadata */}
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Exact square concentric stage */}
          <div className="relative w-[54px] h-[54px] aspect-square flex items-center justify-center shrink-0 leading-none">
            {/* Soft color-matched radial aura */}
            <div
              aria-hidden="true"
              className="absolute inset-1 rounded-full blur-md transition-all duration-300 pointer-events-none"
              style={{
                background: theme.glow,
                opacity: isRolling ? 0.9 : justLanded ? 0.95 : 0.45,
                transform: justLanded ? 'scale(1.16)' : 'scale(1)'
              }}
            />

            {/* Precision symmetrical circular orbit ring */}
            <svg
              viewBox="0 0 60 60"
              className={`absolute inset-0 w-full h-full pointer-events-none ${
                isRolling || isLocked ? 'animate-spin' : ''
              }`}
              style={{ animationDuration: isRolling ? '0.6s' : '3s' }}
              aria-hidden="true"
            >
              <circle
                cx="30"
                cy="30"
                r="27"
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="1.2"
              />
              <circle
                cx="30"
                cy="30"
                r="27"
                fill="none"
                stroke={theme.orbit}
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="36 48 16 70"
              />
              <circle cx="30" cy="3" r="2.2" fill={theme.orbit} />
            </svg>

            {/* Tightly centered circular ball socket (flex eliminates inline baseline oval) */}
            <div
              key={`${latest.periodNumber}-${isRolling ? 'r' : 'f'}`}
              className={`relative z-10 w-[44px] h-[44px] aspect-square rounded-full flex items-center justify-center border ${theme.ring} bg-[#09080D]/90 p-[2px] shadow-[0_6px_14px_rgba(0,0,0,0.55)] transition-transform duration-200 ${
                justLanded ? 'scale-105 animate-settle-digit' : isRolling ? 'scale-95' : 'scale-100'
              }`}
            >
              <WinGoBall number={activeNum} size="md" className="!flex !w-full !h-full" />
            </div>
          </div>

          {/* Crisp metadata readout */}
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isRolling ? 'bg-amber-400 animate-ping' : 'bg-[#F43F5E]'
                }`}
              />
              <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-zinc-400 truncate">
                {isRolling ? 'Drawing' : label}
              </span>
              {justLanded && (
                <span className="inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-amber-400/20 border border-amber-300/40 text-[8.5px] font-black text-amber-200 uppercase tracking-wider animate-settle-digit">
                  <Sparkles className="w-2 h-2" />
                  <span>New</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`px-2 py-[2px] rounded-md border text-[9.5px] font-extrabold uppercase tracking-wide leading-tight ${theme.badge}`}
              >
                {isRolling ? '...' : theme.colorName}
              </span>
              <span
                className={`px-2 py-[2px] rounded-md border text-[9.5px] font-extrabold uppercase tracking-wide leading-tight ${
                  isBig
                    ? 'bg-amber-500/18 border-amber-400/40 text-amber-200'
                    : 'bg-sky-500/16 border-sky-400/35 text-sky-200'
                }`}
              >
                {isRolling ? '...' : isBig ? 'Big' : 'Small'}
              </span>
            </div>

            <div className="text-[9.5px] font-mono text-zinc-500 tabular-nums leading-none truncate">
              #{latest.periodNumber.slice(-8)}
            </div>
          </div>
        </div>

        {/* Hairline vertical console divider */}
        <div
          aria-hidden="true"
          className="h-10 w-px bg-gradient-to-b from-transparent via-white/[0.12] to-transparent shrink-0"
        />

        {/* Right: Recessed Last-5 Capsule Dock with exact circular rings */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Last 5
            </span>
          </div>

          <div className="flex items-center gap-1 px-1.5 py-1 rounded-full bg-black/40 border border-white/[0.07] shadow-[inset_0_2px_6px_rgba(0,0,0,0.55)]">
            {trail.map((item, idx) => (
              <div
                key={`${item.periodNumber}-${idx}`}
                title={`Period ${item.periodNumber}`}
                className={`relative aspect-square rounded-full flex items-center justify-center shrink-0 leading-none transition-all ${
                  idx === 0
                    ? 'w-[26px] h-[26px] p-[1.5px] border border-[#E5C88B]/85 shadow-[0_0_10px_rgba(229,200,139,0.35)] bg-[#141016]'
                    : 'w-[22px] h-[22px] opacity-80 hover:opacity-100'
                }`}
              >
                <WinGoBall number={item.number} size="xs" className="!flex !w-full !h-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
