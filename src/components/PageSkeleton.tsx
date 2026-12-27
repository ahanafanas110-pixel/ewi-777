import React from 'react';

export const PageSkeleton: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#050507] p-4 space-y-4 pb-24">
      <div className="fixed top-0 left-0 right-0 max-w-md mx-auto z-50 h-[2px] bg-white/[0.06] overflow-hidden">
        <div className="h-full bg-gradient-to-r from-violet-700 via-violet-500 to-purple-400 animate-[shimmer_1.1s_infinite] w-2/3" />
      </div>

      <div className="flex items-center justify-between py-2">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-[#14141C] skeleton-shimmer" />
          <div className="w-24 h-5 rounded-md bg-[#14141C] skeleton-shimmer" />
        </div>
        <div className="flex gap-2">
          <div className="w-9 h-9 rounded-lg bg-[#14141C] skeleton-shimmer" />
          <div className="w-9 h-9 rounded-lg bg-[#14141C] skeleton-shimmer" />
        </div>
      </div>

      <div className="h-44 rounded-2xl bg-[#0D0D12] border border-white/[0.08] skeleton-shimmer p-5 flex flex-col justify-between">
        <div className="space-y-2">
          <div className="w-24 h-3.5 rounded bg-white/[0.08]" />
          <div className="w-48 h-6 rounded bg-white/[0.08]" />
          <div className="w-36 h-3 rounded bg-white/[0.06]" />
        </div>
        <div className="w-28 h-8 rounded-lg bg-violet-500/20" />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="h-28 rounded-xl bg-[#0D0D12] border border-white/[0.08] p-3.5 flex flex-col justify-between">
          <div className="w-9 h-9 rounded-lg bg-[#181822] skeleton-shimmer" />
          <div className="w-20 h-4 rounded bg-[#181822] skeleton-shimmer" />
        </div>
        <div className="h-28 rounded-xl bg-[#0D0D12] border border-white/[0.08] p-3.5 flex flex-col justify-between">
          <div className="w-9 h-9 rounded-lg bg-[#181822] skeleton-shimmer" />
          <div className="w-20 h-4 rounded bg-[#181822] skeleton-shimmer" />
        </div>
      </div>

      <div className="bg-[#0D0D12] rounded-2xl p-4 border border-white/[0.08] space-y-2.5">
        <div className="w-28 h-4 rounded bg-[#181822] skeleton-shimmer" />
        <div className="h-12 rounded-xl bg-[#14141C] skeleton-shimmer" />
        <div className="h-12 rounded-xl bg-[#14141C] skeleton-shimmer" />
        <div className="h-12 rounded-xl bg-[#14141C] skeleton-shimmer" />
      </div>
    </div>
  );
};
