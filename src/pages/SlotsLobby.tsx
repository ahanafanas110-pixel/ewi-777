import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft, ArrowRight, Plus, ShieldCheck } from 'lucide-react';
import { CustomerServiceLogo } from '../components/BrandLogos';
import { GameMaintenanceModal } from '../components/GameMaintenanceModal';
import { MiniGamesPadEmblem, TileAviatorImg, TileCoinFlipImg } from '../components/DashboardArtwork';
import { GameItem } from '../types';
import luckyJetPilotCleanImg from '../assets/images/lucky_jet_pilot_clean_1795168517207.jpg';

export const SlotsLobby: React.FC = () => {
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
          category: 'Slots',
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
            <h1 className="text-base font-black text-white leading-tight font-['Outfit']">Slots &amp; Arcade</h1>
            <p className="text-[10px] font-bold text-fuchsia-300 uppercase tracking-wider">4 Instant Games</p>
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
        {/* Banner Header */}
        <div className="dw-glass-accent rounded-2xl p-4 text-white flex items-center justify-between gap-3 relative overflow-hidden">
          <div className="space-y-1 relative z-10">
            <div className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider dw-champagne-text">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
              <span>Deshi Win Slots Hub</span>
            </div>
            <h2 className="text-lg font-black leading-tight font-['Outfit']">Lucky Jet, Aviator, Mines &amp; Coin Flip</h2>
            <p className="text-[11px] text-zinc-300 font-medium">
              Instant round settlements, crash flights, mines &amp; coin flip play in Taka (৳).
            </p>
          </div>
          <div className="w-16 h-16 rounded-2xl bg-white/[0.06] border border-violet-400/25 flex items-center justify-center flex-shrink-0">
            <MiniGamesPadEmblem size={54} />
          </div>
        </div>

        {/* Slots Games */}
        <div className="grid grid-cols-1 gap-3">
          {isGameActive('game_luckyjet') && (
            <div
              onClick={() => handleLaunch('game_luckyjet', 'luckyjet', 'Lucky Jet')}
              className="dw-glass-card classy-card-hover rounded-2xl p-4 cursor-pointer active:scale-[0.99] transition-all flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={luckyJetPilotCleanImg}
                  alt="Lucky Jet"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover border border-violet-400/30 flex-shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-base text-white font-['Outfit']">Lucky Jet</span>
                    <span className="text-[9px] font-black uppercase text-violet-300">
                      3 SLOTS
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 font-semibold truncate">Up to 10,000x • Fast Cash Out</p>
                </div>
              </div>
              <span className="dw-btn-primary px-3.5 py-2 rounded-xl font-black text-xs flex items-center gap-1 flex-shrink-0 whitespace-nowrap">
                <span>Play</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          )}

          {isGameActive('game_aviator') && (
            <div
              onClick={() => handleLaunch('game_aviator', 'aviator', 'Aviator Plane')}
              className="dw-glass-card classy-card-hover rounded-2xl p-4 cursor-pointer active:scale-[0.99] transition-all flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={TileAviatorImg}
                  alt="Aviator Plane"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover border border-rose-400/30 flex-shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-base text-white font-['Outfit']">Aviator Plane</span>
                    <span className="text-[9px] font-black uppercase text-rose-400">
                      HOT
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 font-semibold truncate">Up to 10,000x • Real-time Flight</p>
                </div>
              </div>
              <span className="dw-btn-primary px-3.5 py-2 rounded-xl font-black text-xs flex items-center gap-1 flex-shrink-0 whitespace-nowrap">
                <span>Play</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          )}

          {isGameActive('game_mines') && (
            <div
              onClick={() => handleLaunch('game_mines', 'mines', 'Mines 777')}
              className="dw-glass-card classy-card-hover rounded-2xl p-4 cursor-pointer active:scale-[0.99] transition-all flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/assets/aistudio/image_9134a507.png"
                  alt="Mines 777"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover border border-emerald-400/30 flex-shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-base text-white font-['Outfit']">Mines 777</span>
                    <span className="text-[9px] font-black uppercase text-emerald-400">
                      500X
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 font-semibold truncate">5×5 Gems Grid • Instant Cashout</p>
                </div>
              </div>
              <span className="dw-btn-primary px-3.5 py-2 rounded-xl font-black text-xs flex items-center gap-1 flex-shrink-0 whitespace-nowrap">
                <span>Play</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          )}

          {isGameActive('game_coinflip') && (
            <div
              onClick={() => handleLaunch('game_coinflip', 'coinflip', 'Coin Flip')}
              className="dw-glass-card classy-card-hover rounded-2xl p-4 cursor-pointer active:scale-[0.99] transition-all flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={TileCoinFlipImg}
                  alt="Coin Flip"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover border border-amber-400/35 flex-shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-base text-white font-['Outfit']">Coin Flip</span>
                  </div>
                  <p className="text-[11px] text-zinc-400 font-semibold truncate">Gold vs Silver • 30s Synced Rounds</p>
                </div>
              </div>
              <span className="dw-btn-primary px-3.5 py-2 rounded-xl font-black text-xs flex items-center gap-1 flex-shrink-0 whitespace-nowrap">
                <span>Flip</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          )}

          {!isGameActive('game_luckyjet') &&
            !isGameActive('game_aviator') &&
            !isGameActive('game_mines') &&
            !isGameActive('game_coinflip') && (
              <div className="dw-glass-card rounded-2xl p-8 text-center text-xs font-semibold text-zinc-400">
                No slots games are currently available.
              </div>
            )}
        </div>
      </main>
      <GameMaintenanceModal
        game={maintenanceGame}
        onClose={() => setMaintenanceGame(null)}
        onOpenSupport={() => goTab('customer-service', '#/customer-service')}
      />
    </div>
  );
};
