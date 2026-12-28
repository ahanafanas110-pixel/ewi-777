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
    <div className="min-h-screen dw-ambient-canvas text-zinc-100 pb-24">
      <header className="sticky top-0 z-30 dw-hero-vault backdrop-blur-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goTab('home', '#/')}
            className="p-1.5 -ml-1 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-zinc-200 hover:bg-white/[0.09] active:scale-95"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          </button>
          <div>
            <h1 className="text-base font-black text-white leading-tight font-['Outfit']">Casino Lobby</h1>
            <p className="text-[10px] font-bold text-fuchsia-300 uppercase tracking-wider">Live Rooms &amp; Crash</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {user.isLoggedIn && (
            <div className="flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-full bg-[#090811] border border-white/[0.09]">
              <span className="text-[11px] font-black dw-champagne-text">৳</span>
              <span className="text-xs font-extrabold tabular-nums text-white max-w-[70px] truncate">
                {Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)).toFixed(2)}
              </span>
              <button
                type="button"
                onClick={() => goTab('deposit', '#/deposit')}
                className="w-6 h-6 rounded-full bg-gradient-to-br from-fuchsia-500 to-indigo-600 text-white flex items-center justify-center active:scale-90"
                aria-label="Deposit"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => goTab('customer-service', '#/customer-service')}
            className="p-1 rounded-full bg-violet-500/15 border border-violet-400/30 active:scale-95"
            aria-label="Customer Care"
          >
            <CustomerServiceLogo size={28} />
          </button>
        </div>
      </header>

      <main className="px-4 pt-4 space-y-4">
        {/* Highlight Banner Card */}
        <div className="dw-glass-accent rounded-2xl p-4 text-white flex items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider dw-champagne-text">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
              <span>Deshi Win Casino</span>
            </div>
            <h2 className="text-lg font-black leading-tight font-['Outfit']">Live Casino Collection</h2>
            <p className="text-[11px] text-zinc-300 font-medium">
              Play Deshi Ludo multiplayer boards &amp; PLANE Crash in crisp Taka (৳) rooms.
            </p>
          </div>
          <div className="w-16 h-16 rounded-2xl bg-white/[0.06] border border-violet-400/25 flex items-center justify-center flex-shrink-0">
            <JackpotWheelPadEmblem size={54} />
          </div>
        </div>

        {/* Game 1: DESHI LUDO */}
        {isGameActive('game_ludo') && (
          <div
            onClick={() => handleLaunch('game_ludo', 'ludo', 'Deshi Ludo')}
            className="dw-glass-card classy-card-hover rounded-2xl p-4 cursor-pointer active:scale-[0.99] transition-all space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-2xl overflow-hidden border border-violet-400/30 flex-shrink-0">
                  <TileLudoIcon size={56} className="w-full h-full" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-black text-base text-white font-['Outfit']">DESHI LUDO</span>
                    <span className="text-[9px] font-black uppercase text-emerald-400">
                      NEW
                    </span>
                    <span className="text-[9px] font-black uppercase text-violet-300">
                      2P / 4P
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 font-semibold truncate mt-0.5">
                    Online Tables &amp; Password Rooms • Stakes ৳20–৳50,000
                  </p>
                </div>
              </div>

              <div className="text-right flex-shrink-0">
                <div className="text-sm font-mono font-black dw-champagne-text tabular-nums">1.9x / 90%</div>
                <div className="text-[10px] text-emerald-400 font-black">Instant Win</div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs">
              <span className="text-zinc-400 font-semibold">৳20 → ৳38 (2P) • 4P Split Mode</span>
              <span className="dw-btn-primary px-4 py-1.5 rounded-xl font-black flex items-center gap-1 whitespace-nowrap">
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
            className="dw-glass-card classy-card-hover rounded-2xl p-4 cursor-pointer active:scale-[0.99] transition-all space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <PlaneGameLogo size={56} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-black text-base text-white font-['Outfit']">PLANE</span>
                    <span className="text-[9px] font-black uppercase text-rose-400">
                      HOT
                    </span>
                    <span className="text-[9px] font-black uppercase text-violet-300">
                      TAKA ৳
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 font-semibold truncate mt-0.5">
                    Flight Multiplier Crash • 3 Simultaneous Bet Slots
                  </p>
                </div>
              </div>

              <div className="text-right flex-shrink-0">
                <div className="text-base font-mono font-black dw-champagne-text tabular-nums">10,000x</div>
                <div className="text-[10px] text-emerald-400 font-black">Max Win</div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs">
              <span className="text-zinc-400 font-semibold">Min Bet ৳10 • Instant Cash Out</span>
              <span className="dw-btn-primary px-4 py-1.5 rounded-xl font-black flex items-center gap-1 whitespace-nowrap">
                <span>Play PLANE</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        )}

        {!isGameActive('game_ludo') && !isGameActive('game_plane') && (
          <div className="dw-glass-card rounded-2xl p-8 text-center text-xs font-semibold text-zinc-400">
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
