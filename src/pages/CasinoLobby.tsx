import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft, ArrowRight, Plus, ShieldCheck } from 'lucide-react';
import { CustomerServiceLogo } from '../components/BrandLogos';
import { PlaneGameLogo, TileLudoIcon, JackpotWheelPadEmblem } from '../components/DashboardArtwork';
import { GameMaintenanceModal } from '../components/GameMaintenanceModal';
import { GameItem } from '../types';

export const CasinoLobby: React.FC = () => {
  const { user, adminSettings, setActiveTab } = useApp();
  const [maintenanceGame, setMaintenanceGame] = useState<GameItem | null>(null);

  const isGameActive = (id: string) => {
    const games = adminSettings.games;
    if (!games || games.length === 0) return true;
    const found = games.find((g) => g.id === id);
    return found ? found.active : true;
  };

  const goTab = (tab: string, hash: string) => {
    setActiveTab(tab);
    window.location.hash = hash;
  };

  const handleLaunch = (id: string, tab: string, title: string) => {
    const found = (adminSettings.games || []).find((g) => g.id === id);
    if (found?.maintenance || !isGameActive(id)) {
      setMaintenanceGame(
        found || {
          id,
          slug: tab,
          title,
          imageUrl: '',
          category: 'Casino',
          sortOrder: 1,
          active: false,
          featured: true,
          maintenance: true,
          targetTab: tab
        }
      );
      return;
    }
    goTab(tab, `#/${tab}`);
  };

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      {/* Light Mode Header */}
      <header className="sticky top-0 z-30 bg-[#0C0C11]/95 backdrop-blur-md border-b border-white/[0.09] px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goTab('home', '#/')}
            className="p-1.5 -ml-1 rounded-full text-zinc-300 hover:bg-white/[0.09] active:scale-95"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          </button>
          <div>
            <h1 className="text-base font-black text-zinc-100 leading-tight">Casino Lobby</h1>
            <p className="text-[10px] font-bold text-violet-400 uppercase tracking-wider">Live Rooms &amp; Crash</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {user.isLoggedIn && (
            <div className="flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-[#16161F] border border-white/[0.09]">
              <span className="text-[11px] font-black text-violet-400">৳</span>
              <span className="text-xs font-extrabold tabular-nums text-zinc-100 max-w-[70px] truncate">
                {Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)).toFixed(2)}
              </span>
              <button
                type="button"
                onClick={() => goTab('deposit', '#/deposit')}
                className="w-5 h-5 rounded-full bg-cyan-600 text-white flex items-center justify-center active:scale-90"
                aria-label="Deposit"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => goTab('customer-service', '#/customer-service')}
            className="p-1 rounded-full bg-violet-500/12 border border-violet-500/28 active:scale-95"
            aria-label="Customer Care"
          >
            <CustomerServiceLogo size={28} />
          </button>
        </div>
      </header>

      <main className="px-4 pt-4 space-y-4">
        {/* Highlight Banner Card */}
        <div className="rounded-2xl bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] p-4 text-white border border-violet-500/25 flex items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-white/15 text-[10px] font-black uppercase tracking-wider text-amber-200">
              <ShieldCheck className="w-3 h-3" />
              <span>Deshi Win Casino</span>
            </div>
            <h2 className="text-lg font-black leading-tight">Live Casino Collection</h2>
            <p className="text-[11px] text-cyan-50 font-medium">
              Play Deshi Ludo multiplayer boards &amp; PLANE Crash in crisp Taka (৳) rooms.
            </p>
          </div>
          <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-xs border border-violet-500/25 flex items-center justify-center flex-shrink-0 shadow-md">
            <JackpotWheelPadEmblem size={54} />
          </div>
        </div>

        {/* Game 1: DESHI LUDO */}
        {isGameActive('game_ludo') && (
          <div
            onClick={() => handleLaunch('game_ludo', 'ludo', 'Deshi Ludo')}
            className="bg-[#0D0D12] rounded-3xl p-4 border border-violet-500/28 shadow-sm hover:border-cyan-400 cursor-pointer active:scale-99 transition-all space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-2xl overflow-hidden border border-violet-500/28 flex-shrink-0 shadow-xs">
                  <TileLudoIcon size={56} className="w-full h-full" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-black text-base text-zinc-100">DESHI LUDO</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase">
                      NEW
                    </span>
                    <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-400 text-[9px] font-black uppercase">
                      2P / 4P
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 font-semibold truncate mt-0.5">
                    Online Tables &amp; Password Rooms • Stakes ৳20–৳50,000
                  </p>
                </div>
              </div>

              <div className="text-right flex-shrink-0">
                <div className="text-sm font-mono font-black text-violet-400 tabular-nums">1.9x / 90%</div>
                <div className="text-[10px] text-emerald-400 font-black">Instant Win</div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs">
              <span className="text-zinc-400 font-semibold">৳20 → ৳38 (2P) • 4P Split Mode</span>
              <span className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#14141D] to-[#1E1638] text-white font-black flex items-center gap-1 shadow-xs whitespace-nowrap">
                <span>Play Ludo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        )}

        {/* Game 2: PLANE */}
        {isGameActive('game_plane') && (
          <div
            onClick={() => handleLaunch('game_plane', 'plane', 'PLANE')}
            className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-sm hover:border-cyan-400 cursor-pointer active:scale-99 transition-all space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <PlaneGameLogo size={56} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-black text-base text-zinc-100">PLANE</span>
                    <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[9px] font-black uppercase">
                      HOT
                    </span>
                    <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-400 text-[9px] font-black uppercase">
                      TAKA ৳
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 font-semibold truncate mt-0.5">
                    Flight Multiplier Crash • 3 Simultaneous Bet Slots
                  </p>
                </div>
              </div>

              <div className="text-right flex-shrink-0">
                <div className="text-base font-mono font-black text-violet-400 tabular-nums">10,000x</div>
                <div className="text-[10px] text-emerald-400 font-black">Max Win</div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs">
              <span className="text-zinc-400 font-semibold">Min Bet ৳10 • Instant Cash Out</span>
              <span className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#14141D] to-[#1E1638] text-white font-black flex items-center gap-1 shadow-xs whitespace-nowrap">
                <span>Play PLANE</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        )}

        {!isGameActive('game_ludo') && !isGameActive('game_plane') && (
          <div className="bg-[#0D0D12] rounded-3xl p-8 border border-white/[0.09] text-center text-xs font-semibold text-zinc-400">
            No live casino rooms are open right now.
          </div>
        )}
      </main>
      <GameMaintenanceModal
        game={maintenanceGame}
        onClose={() => setMaintenanceGame(null)}
        onOpenSupport={() => goTab('customer-service', '#/customer-service')}
      />
    </div>
  );
};
