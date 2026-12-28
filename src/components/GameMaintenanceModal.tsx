import React from 'react';
import { Wrench, ShieldCheck, Headphones, Clock, ArrowLeft, X, LockKeyhole } from 'lucide-react';
import { GameItem } from '../types';
import { resolveGamePosterImage } from './DashboardArtwork';

interface GameMaintenanceModalProps {
  game: GameItem | null;
  onClose: () => void;
  onOpenSupport: () => void;
}

export const GameMaintenanceModal: React.FC<GameMaintenanceModalProps> = ({
  game,
  onClose,
  onOpenSupport
}) => {
  if (!game) return null;

  const posterSrc = resolveGamePosterImage(game.id, game.slug, game.imageUrl);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-maint-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#0D0D12] rounded-3xl border border-violet-500/20 shadow-2xl overflow-hidden text-zinc-100"
      >
        {/* Top Header */}
        <div className="bg-gradient-to-br from-[#0C0C12] via-[#0C0C11] to-[#110E1C] px-5 pt-5 pb-4 border-b border-violet-500/25 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Maintenance Dialog"
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[#0D0D12] border border-white/[0.09] text-zinc-400 hover:text-slate-900 flex items-center justify-center shadow-2xs active:scale-95 transition-transform"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3.5 pr-10">
            <div className="w-16 h-[86px] rounded-2xl overflow-hidden border border-violet-500/25 bg-slate-900 shadow-sm flex-shrink-0">
              {posterSrc ? (
                <img
                  src={posterSrc}
                  alt={game.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover block"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-violet-400">
                  <Wrench className="w-6 h-6" />
                </div>
              )}
            </div>

            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-wider text-violet-400 mb-1">
                <Wrench className="w-3.5 h-3.5 text-violet-400" />
                <span>{game.category || 'Game'} · Scheduled Maintenance</span>
              </div>
              <h3
                id="game-maint-title"
                className="text-lg font-black tracking-tight text-zinc-100 leading-tight uppercase truncate"
              >
                {game.title}
              </h3>
              <p className="text-xs font-semibold text-zinc-400 mt-1 leading-snug">
                Server upgrade and payout sync are currently in progress.
              </p>
            </div>
          </div>
        </div>

        {/* Status Details */}
        <div className="p-5 space-y-4">
          <div className="rounded-2xl bg-[#050507] border border-white/[0.09] divide-y divide-white/[0.08]">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 font-bold text-zinc-400">
                <Wrench className="w-3.5 h-3.5 text-violet-400" />
                <span>Game Engine</span>
              </span>
              <span className="font-black text-amber-400">Upgrading Server</span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 font-bold text-zinc-400">
                <LockKeyhole className="w-3.5 h-3.5 text-emerald-400" />
                <span>Wallet Protection</span>
              </span>
              <span className="font-black text-emerald-400">100% Protected</span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 font-bold text-zinc-400">
                <Clock className="w-3.5 h-3.5 text-violet-400" />
                <span>Status</span>
              </span>
              <span className="font-black text-violet-400">Re-opening Soon</span>
            </div>
          </div>

          <p className="text-xs text-zinc-400 font-medium leading-relaxed">
            Your Deshi Win balance, deposits, and active rewards remain completely safe. Live WinGo, Binary, Gold, Slots, and Deshi Ludo tables remain available to play right now.
          </p>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#13131C] via-[#2B0F14] to-[#311016] text-white font-black text-xs shadow-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Live Games</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSupport();
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-violet-500/12 border border-violet-500/28 text-violet-400 hover:bg-violet-500/25 font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
            >
              <Headphones className="w-4 h-4" />
              <span>24/7 Support</span>
            </button>
          </div>
        </div>

        <div className="bg-[#111117] border-t border-white/[0.06] px-5 py-2.5 flex items-center justify-center gap-1.5 text-[11px] font-bold text-zinc-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Deshi Win Verified Security Notice</span>
        </div>
      </div>
    </div>
  );
};
