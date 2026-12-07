import React, { useMemo } from 'react';
import { WinGoResult } from '../types';

interface WingoRoadmapPanelProps {
  results: WinGoResult[];
}

export const WingoRoadmapPanel: React.FC<WingoRoadmapPanelProps> = ({ results }) => {
  const recent = useMemo(() => results.slice(0, 30), [results]);

  const { bigPct, smallPct, greenPct, redPct, streakText, digitCounts, maxCount } = useMemo(() => {
    const counts = Array.from({ length: 10 }, () => 0);
    let bigCount = 0;
    let greenCount = 0;
    let redCount = 0;

    for (const r of recent) {
      const n = Number(r.number);
      if (n >= 0 && n <= 9) counts[n] += 1;
      if (r.size === 'big') bigCount += 1;
      if (String(r.color).includes('green')) greenCount += 1;
      else redCount += 1;
    }

    const total = Math.max(1, recent.length);
    const bPct = Math.round((bigCount / total) * 100);
    const gPct = Math.round((greenCount / total) * 100);

    let streakCount = 0;
    const firstSize = recent[0]?.size;
    if (firstSize) {
      for (const r of recent) {
        if (r.size === firstSize) streakCount++;
        else break;
      }
    }

    return {
      bigPct: bPct,
      smallPct: 100 - bPct,
      greenPct: gPct,
      redPct: 100 - gPct,
      streakText: firstSize ? `${streakCount}× ${firstSize.toUpperCase()} streak` : 'No data',
      digitCounts: counts,
      maxCount: Math.max(1, ...counts)
    };
  }, [recent]);

  if (recent.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-slate-500">
        Waiting for round results to build live trend roadmap...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Big/Small & Color Ratios */}
      <div className="grid grid-cols-2 gap-2.5 tabular-nums">
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-black">
            <span className="text-[#0891B2]">BIG {bigPct}%</span>
            <span className="text-blue-600">SMALL {smallPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-blue-500 overflow-hidden flex">
            <div className="h-full bg-[#0891B2]" style={{ width: `${bigPct}%` }} />
          </div>
          <div className="text-[10px] font-bold text-slate-500">{streakText}</div>
        </div>

        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-black">
            <span className="text-emerald-600">GREEN {greenPct}%</span>
            <span className="text-rose-600">RED {redPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-rose-500 overflow-hidden flex">
            <div className="h-full bg-emerald-500" style={{ width: `${greenPct}%` }} />
          </div>
          <div className="text-[10px] font-bold text-slate-500">Last {recent.length} rounds</div>
        </div>
      </div>

      {/* 30-Round Bead Plate Grid */}
      <div>
        <div className="flex items-center justify-between text-[11px] font-black text-slate-700 mb-2">
          <span>30-Round Bead Plate (Newest Top-Left)</span>
          <span className="text-slate-400 font-semibold">Digit · Size</span>
        </div>
        <div className="grid grid-cols-6 gap-1.5 tabular-nums">
          {recent.map((r) => {
            const isGreen = String(r.color).includes('green');
            const isViolet = String(r.color).includes('violet');
            return (
              <div
                key={r.periodNumber}
                className={`rounded-xl p-1.5 border text-center flex flex-col items-center justify-center ${
                  isViolet
                    ? 'bg-violet-50 border-violet-300 text-violet-900'
                    : isGreen
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <span className="text-xs font-black leading-none">{r.number}</span>
                <span className="text-[9px] font-extrabold uppercase opacity-75 mt-0.5">
                  {r.size === 'big' ? 'B' : 'S'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hot / Cold Digit Frequency (0-9) */}
      <div>
        <div className="text-[11px] font-black text-slate-700 mb-2">
          Digit Frequency (Last {recent.length} Rounds)
        </div>
        <div className="grid grid-cols-10 gap-1 items-end h-20 pt-2 px-1 bg-slate-50 rounded-2xl border border-slate-200 pb-2 tabular-nums">
          {digitCounts.map((count, digit) => {
            const pct = Math.max(12, Math.round((count / maxCount) * 100));
            const isHot = count === maxCount && count > 0;
            return (
              <div key={digit} className="flex flex-col items-center justify-end h-full gap-1">
                <span className="text-[9px] font-black text-slate-500 leading-none">{count}</span>
                <div className="w-full flex-1 flex items-end justify-center px-0.5">
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      isHot ? 'bg-gradient-to-t from-[#0891B2] to-[#06B6D4]' : 'bg-slate-300'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[10px] font-black text-slate-800 leading-none">{digit}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
