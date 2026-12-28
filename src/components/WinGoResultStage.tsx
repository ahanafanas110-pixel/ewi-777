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
      glow: 'rgba(139, 92, 246, 0.45)',
      ring: 'border-[#A78BFA]/55',
      orbit: '#8B5CF6',
      badge: 'bg-gradient-to-r from-rose-500/25 to-[#7C3AED]/30 border-[#A78BFA]/40 text-[#EDE9FE]',
      colorName: 'Red · Violet',
      dotColor: 'bg-gradient-to-r from-rose-500 to-[#7C3AED]',
    };
  }
  if (num === 5) {
    return {
      glow: 'rgba(16, 185, 129, 0.45)',
      ring: 'border-emerald-400/55',
      orbit: '#8B5CF6',
      badge: 'bg-gradient-to-r from-emerald-500/25 to-[#7C3AED]/30 border-emerald-400/40 text-emerald-200',
      colorName: 'Green · Violet',
      dotColor: 'bg-gradient-to-r from-emerald-500 to-[#7C3AED]',
    };
  }
  if (num % 2 === 1) {
    return {
      glow: 'rgba(16, 185, 129, 0.42)',
      ring: 'border-emerald-400/50',
      orbit: '#10B981',
      badge: 'bg-emerald-500/20 border-emerald-400/35 text-emerald-300',
      colorName: 'Green',
      dotColor: 'bg-emerald-500',
    };
  }
  return {
    glow: 'rgba(244, 63, 94, 0.42)',
    ring: 'border-rose-400/50',
    orbit: '#F43F5E',
    badge: 'bg-rose-500/20 border-rose-400/35 text-rose-300',
    colorName: 'Red',
    dotColor: 'bg-rose-500',
  };
}

/**
 * Unique animated WinGo live draw & result reveal stage.
 * Smoothly shuffles 0–9 orbs when a new settled period arrives,
 * then locks onto the winning ball with a radial color aura and micro-badges.
 */
export const WinGoResultStage: React.FC<WinGoResultStageProps> = ({
  latest,
  recent,
  isLocked = false,
  label = 'Latest Draw',
}) => {
  const [displayNumber, setDisplayNumber] = useState<number>(latest?.number ?? 0);
  const [isRolling, setIsRolling] = useState(false);
  const [justLanded, setJustLanded] = useState(false);
  const lastPeriodRef = useRef<string>(latest?.periodNumber || '');
  const rollTimerRef = useRef<number | null>(null);
  const landTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!latest) return;

    // First mount: show immediately without jarring shuffle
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
    <div className="rounded-2xl bg-[#090811]/90 border border-white/[0.08] p-3 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
      {/* Main kinetic result spotlight */}
      <div className="flex items-center justify-between gap-3">
        {/* Left: Glowing orbital ball reveal */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
            {/* Color-matched ambient glow */}
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full blur-md transition-all duration-300"
              style={{
                background: theme.glow,
                opacity: isRolling ? 0.9 : justLanded ? 1 : 0.55,
                transform: justLanded ? 'scale(1.18)' : 'scale(1)',
              }}
            />
            {/* Rotating precision orbit ring */}
            <svg
              viewBox="0 0 60 60"
              className={`absolute inset-0 w-full h-full ${isRolling || isLocked ? 'animate-spin' : ''}`}
              style={{ animationDuration: isRolling ? '0.65s' : '2.4s' }}
              aria-hidden="true"
            >
              <circle
                cx="30"
                cy="30"
                r="27"
                fill="none"
                stroke="rgba(255,255,255,0.09)"
                strokeWidth="1.5"
              />
              <circle
                cx="30"
                cy="30"
                r="27"
                fill="none"
                stroke={theme.orbit}
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="34 140"
              />
            </svg>
            {/* Hero 3D Ball */}
            <div
              key={`${latest.periodNumber}-${isRolling ? 'r' : 'f'}`}
              className={`relative z-10 rounded-full p-[2px] border ${theme.ring} bg-[#0B0A13] transition-transform duration-200 ${
                justLanded ? 'scale-110 animate-settle-digit' : isRolling ? 'scale-95' : 'scale-100'
              }`}
            >
              <WinGoBall number={activeNum} size="md" className="!w-10 !h-10" />
            </div>
          </div>

          {/* Result metadata readout */}
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
                {isRolling ? 'Drawing...' : label}
              </span>
              {justLanded && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-[9px] font-black text-amber-200 uppercase tracking-wider animate-settle-digit">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>New</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase tracking-wide ${theme.badge}`}
              >
                {isRolling ? '...' : theme.colorName}
              </span>
              <span
                className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase tracking-wide ${
                  isBig
                    ? 'bg-amber-500/18 border-amber-400/35 text-amber-200'
                    : 'bg-indigo-500/18 border-indigo-400/35 text-indigo-200'
                }`}
              >
                {isRolling ? '...' : isBig ? 'Big' : 'Small'}
              </span>
            </div>

            <div className="text-[10px] font-mono text-zinc-500 tabular-nums truncate">
              #{latest.periodNumber.slice(-8)}
            </div>
          </div>
        </div>

        {/* Right: Recent 5 compact orb trail */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span className="text-[9.5px] font-bold uppercase tracking-wider text-zinc-500">
            Last 5
          </span>
          <div className="flex items-center gap-1">
            {trail.map((item, idx) => (
              <div
                key={`${item.periodNumber}-${idx}`}
                title={`Period ${item.periodNumber}`}
                className={`rounded-full p-[1px] transition-all ${
                  idx === 0
                    ? 'ring-1 ring-[#E5C88B]/70 scale-105'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                <WinGoBall number={item.number} size="xs" className="!w-[22px] !h-[22px]" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Subtle bottom color-momentum dot strip */}
      {trail.length > 0 && (
        <div className="flex items-center justify-between pt-2 border-t border-white/[0.05]">
          <span className="text-[9.5px] font-semibold uppercase tracking-wider text-zinc-500">
            Recent Trend
          </span>
          <div className="flex items-center gap-1.5">
            {trail.map((item, idx) => {
              const t = getNumberTheme(item.number);
              return (
                <div
                  key={`trend-${item.periodNumber}-${idx}`}
                  className="flex items-center gap-1"
                >
                  <span className={`w-2 h-2 rounded-full ${t.dotColor}`} />
                  <span className="text-[10px] font-mono font-bold text-zinc-300 tabular-nums">
                    {item.number}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
