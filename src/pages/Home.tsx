import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { AddToDesktop } from '../components/AddToDesktop';
import {
  Volume2,
  Gamepad2,
  X,
  Plus,
  Headphones,
  Megaphone,
  ChevronRight,
  Star,
  Sparkles,
  Zap,
  Clock
} from 'lucide-react';
import { Ewi777Logo, LanguageFlagBadge } from '../components/BrandLogos';
import {
  TileWingoIcon,
  TileEwiWingoIcon,
  TileEwiK3Icon,
  TileEwi5DIcon,
  TileLudoIcon,
  CatCrash3dImg,
  CatSlots3dImg,
  CatWingo3dImg,
  CatCasino3dImg,
  TileWingoImg
} from '../components/DashboardArtwork';
import { GameMaintenanceModal } from '../components/GameMaintenanceModal';
import { HomeLiveBoard } from '../components/HomeLiveBoard';
import { LuckySpinModal } from '../components/LuckySpinModal';
import { GameItem } from '../types';
import { getLanguageBadge, getTranslation } from '../utils/i18n';

interface HomeProps {
  onOpenLanguage: () => void;
}

const ALLOWED_TABS = [
  'home',
  'wingo',
  'ewi-wingo',
  'k3',
  '5d',
  'casino',
  'slots',
  'aviator',
  'luckyjet',
  'plane',
  'ludo',
  'sports',
  'binary',
  'gold-market',
  'mines',
  'coinflip',
  'activity',
  'promotion',
  'salary',
  'all-chart',
  'gifts',
  'attendence',
  'wallet',
  'withdraw',
  'deposit',
  'vip',
  'safe',
  'account',
  'customer-service'
];

export const Home: React.FC<HomeProps> = ({ onOpenLanguage }) => {
  const {
    user,
    language,
    setActiveTab,
    adminSettings,
    claimFlashPromo,
    showToast
  } = useApp();
  const langBadge = getLanguageBadge(language);

  const [bannerIdx, setBannerIdx] = useState<number>(0);
  const [activeCustomGame, setActiveCustomGame] = useState<GameItem | null>(null);
  const [maintenanceGame, setMaintenanceGame] = useState<GameItem | null>(null);
  const [wingoExpanded, setWingoExpanded] = useState<boolean>(false);
  const [showLuckySpin, setShowLuckySpin] = useState<boolean>(false);
  const [flashNowMs, setFlashNowMs] = useState<number>(() => Date.now());

  const userKeySuffix = user.id || 'guest';
  const [favTabs, setFavTabs] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(`deshi_fav_games_${userKeySuffix}`);
      return raw ? JSON.parse(raw) : ['wingo', 'binary'];
    } catch {
      return ['wingo', 'binary'];
    }
  });
  const [recentTabs, setRecentTabs] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(`deshi_recent_games_${userKeySuffix}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const f = localStorage.getItem(`deshi_fav_games_${userKeySuffix}`);
      if (f) setFavTabs(JSON.parse(f));
      const r = localStorage.getItem(`deshi_recent_games_${userKeySuffix}`);
      if (r) setRecentTabs(JSON.parse(r));
    } catch {}
  }, [userKeySuffix]);

  useEffect(() => {
    if (!adminSettings.flashPromo?.active) return;
    const iv = window.setInterval(() => setFlashNowMs(Date.now()), 1000);
    return () => window.clearInterval(iv);
  }, [adminSettings.flashPromo?.active]);

  const QUICK_GAME_CATALOG: Array<{ tab: string; label: string; badge: string }> = [
    { tab: 'wingo', label: 'WinGo', badge: '30s–5m' },
    { tab: 'ewi-wingo', label: 'Deshi WinGo', badge: '15s+' },
    { tab: 'k3', label: 'Deshi K3', badge: 'Dice' },
    { tab: '5d', label: 'Deshi 5D', badge: '5D' },
    { tab: 'binary', label: 'Binary Pro', badge: 'Up/Down' },
    { tab: 'gold-market', label: 'Gold XAU', badge: 'Live' },
    { tab: 'slots', label: 'Slots & Crash', badge: 'Instant' },
    { tab: 'casino', label: 'Casino', badge: 'Live' },
    { tab: 'ludo', label: 'Deshi Ludo', badge: 'Rooms' }
  ];

  const toggleFavTab = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    setFavTabs((prev) => {
      const next = prev.includes(tabId)
        ? prev.filter((x) => x !== tabId)
        : [tabId, ...prev].slice(0, 6);
      try {
        localStorage.setItem(`deshi_fav_games_${userKeySuffix}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const trackRecentTab = (tabId: string) => {
    if (!QUICK_GAME_CATALOG.some((g) => g.tab === tabId)) return;
    setRecentTabs((prev) => {
      const next = [tabId, ...prev.filter((x) => x !== tabId)].slice(0, 5);
      try {
        localStorage.setItem(`deshi_recent_games_${userKeySuffix}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  interface BannerItem {
    id: string;
    title: string;
    url?: string;
    targetTab?: string;
    link?: string;
  }

  const resolveBannerUrl = (raw?: string) => {
    const u = String(raw || '');
    if (u.includes('image_046bb074')) return '/assets/brand/deshi-banner-1.jpg';
    if (u.includes('image_06ccef65') || u.includes('welcome-200-banner')) return '/assets/brand/deshi-banner-2.jpg';
    if (u.includes('image_d2e764e7')) return '/assets/brand/deshi-banner-3.jpg';
    if (u.includes('image_8c5384f7') || u.includes('image_3c433c14')) return '/assets/brand/deshi-banner-1.jpg';
    return u;
  };

  const adminActiveBanners: BannerItem[] = (adminSettings.banners || [])
    .filter((b) => b.active !== false)
    .slice()
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((b) => ({
      id: b.id,
      title: String(b.title || '').replace(/Hney Win|EWI 777|EWI777/gi, 'Deshi Win'),
      url: resolveBannerUrl(b.url),
      link: b.link,
      targetTab: 'activity'
    }));

  const fallbackOfficialBanners: BannerItem[] = [
    {
      id: 'hero_official_crown',
      title: 'Deshi Win Official Super Jackpot',
      url: '/assets/brand/deshi-banner-1.jpg',
      targetTab: 'wingo'
    },
    {
      id: 'hero_welcome_200_bonus',
      title: 'Deshi Win Welcome Bonus up to 200%',
      url: '/assets/brand/deshi-banner-2.jpg',
      targetTab: 'deposit'
    },
    {
      id: 'hero_usdt_binance_bonus',
      title: 'Deshi Win Recharge USDT Get 5% Bonus',
      url: '/assets/brand/deshi-banner-3.jpg',
      targetTab: 'deposit'
    }
  ];

  const allBanners: BannerItem[] =
    adminActiveBanners.length > 0 ? adminActiveBanners.slice(0, 10) : fallbackOfficialBanners;

  useEffect(() => {
    if (allBanners.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % allBanners.length);
    }, 3200);
    return () => clearInterval(timer);
  }, [allBanners.length]);

  const currentBanner = allBanners[bannerIdx % allBanners.length] || allBanners[0];

  const getGameRecord = (id: string) => (adminSettings.games || []).find((g) => g.id === id);

  const isGameActive = (id: string) => {
    const games = adminSettings.games;
    if (!games || games.length === 0) return true;
    const found = games.find((g) => g.id === id);
    return found ? found.active : true;
  };

  const openGameOrMaintenance = (id: string, tab: string, fallbackTitle: string, category: GameItem['category']) => {
    const found = getGameRecord(id);
    if (found?.maintenance) {
      setMaintenanceGame(found);
      return;
    }
    if (!isGameActive(id)) {
      setMaintenanceGame(
        found || {
          id,
          slug: tab,
          title: fallbackTitle,
          imageUrl: '',
          category,
          sortOrder: 1,
          active: false,
          featured: true,
          maintenance: true,
          targetTab: tab
        }
      );
      return;
    }
    goTab(tab);
  };

  const sectionToggles = adminSettings.sectionToggles || {};

  const customAdminGames = (adminSettings.games || [])
    .filter(
      (g) =>
        g.active &&
        ![
          'game_wingo_30s',
          'game_wingo_1m',
          'game_wingo_3m',
          'game_wingo_5m',
          'game_ewi_wingo',
          'game_k3',
          'game_5d',
          'game_aviator',
          'game_luckyjet',
          'game_plane',
          'game_binary',
          'game_gold_market',
          'game_mines',
          'game_coinflip',
          'game_ludo',
          'game_sports',
          'game_caishen_fishing',
          'game_super_ace',
          'game_pubg_1min',
          'game_chicken_road_2'
        ].includes(g.id)
    )
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const goTab = (tab: string) => {
    trackRecentTab(tab);
    setActiveTab(tab);
    window.location.hash = `#/${tab === 'home' ? '' : tab}`;
  };

  const openAnyBannerLink = (rawLink?: string, fallbackTab?: string) => {
    const link = String(rawLink || '').trim();
    if (link) {
      if (/^(https?:\/\/|tg:\/\/|mailto:|tel:)/i.test(link)) {
        window.location.assign(link);
        return;
      }
      if (/^www\./i.test(link) || (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(link) && !link.startsWith('#') && !link.startsWith('/'))) {
        window.location.assign(`https://${link}`);
        return;
      }
      const cleanTab = link.replace(/^#?\//, '').split('?')[0].trim();
      if (ALLOWED_TABS.includes(cleanTab)) {
        setActiveTab(cleanTab, link.startsWith('#') ? link : `#/${cleanTab}`);
        return;
      }
      if (link.startsWith('#/')) {
        window.location.hash = link;
        return;
      }
      if (link.startsWith('/')) {
        window.location.assign(link);
        return;
      }
    }
    if (fallbackTab && ALLOWED_TABS.includes(fallbackTab)) {
      goTab(fallbackTab);
    } else {
      goTab('wingo');
    }
  };

  const handleBannerAction = () => {
    openAnyBannerLink(currentBanner.link, currentBanner.targetTab);
  };

  const handleGoldMarketClick = () => {
    openGameOrMaintenance('game_gold_market', 'gold-market', 'Gold Trading', 'Trading');
  };

  const handleBinaryClick = () => {
    openGameOrMaintenance('game_binary', 'binary', 'Binary Trading', 'Trading');
  };

  const handleCustomGameClick = (g: GameItem) => {
    if (
      g.maintenance ||
      ['game_caishen_fishing', 'game_super_ace', 'game_pubg_1min', 'game_chicken_road_2'].includes(g.id)
    ) {
      if (g.maintenance !== false || (!g.url && (!g.htmlCode || g.htmlCode.includes('Showcase')))) {
        setMaintenanceGame(g);
        return;
      }
    }
    if (g.targetTab && ALLOWED_TABS.includes(g.targetTab)) {
      goTab(g.targetTab);
      return;
    }
    if (g.htmlCode || g.url) {
      setActiveCustomGame(g);
      return;
    }
    setMaintenanceGame(g);
  };

  const LOTTERY_TILES = [
    {
      id: 'wingo',
      active:
        isGameActive('game_wingo_30s') ||
        isGameActive('game_wingo_1m') ||
        isGameActive('game_wingo_3m') ||
        isGameActive('game_wingo_5m'),
      label: getTranslation(language, 'winGo'),
      icon: <TileWingoIcon size={54} />,
      onClick: () => openGameOrMaintenance('game_wingo_30s', 'wingo', 'WinGo', 'Lottery')
    },
    {
      id: 'ewi-wingo',
      active: isGameActive('game_ewi_wingo'),
      label: getTranslation(language, 'deshiWinGo'),
      icon: <TileEwiWingoIcon size={54} />,
      onClick: () => openGameOrMaintenance('game_ewi_wingo', 'ewi-wingo', 'Deshi WinGo', 'Lottery')
    },
    {
      id: 'k3',
      active: isGameActive('game_k3'),
      label: getTranslation(language, 'deshiK3'),
      icon: <TileEwiK3Icon size={54} />,
      onClick: () => openGameOrMaintenance('game_k3', 'k3', 'Deshi K3', 'Lottery')
    },
    {
      id: '5d',
      active: isGameActive('game_5d'),
      label: getTranslation(language, 'deshi5D'),
      icon: <TileEwi5DIcon size={54} />,
      onClick: () => openGameOrMaintenance('game_5d', '5d', 'Deshi 5D', 'Lottery')
    }
  ].filter((t) => t.active);

  const showWingoHub = sectionToggles.wingoHub !== false && LOTTERY_TILES.length > 0;
  const showBinaryCard = sectionToggles.binary !== false && isGameActive('game_binary');
  const showSlotsCard =
    sectionToggles.slots !== false &&
    (isGameActive('game_aviator') ||
      isGameActive('game_luckyjet') ||
      isGameActive('game_mines') ||
      isGameActive('game_coinflip'));
  const showGoldCard = sectionToggles.goldMarket !== false && isGameActive('game_gold_market');
  const showCasinoCard =
    sectionToggles.casino !== false &&
    (isGameActive('game_ludo') || isGameActive('game_plane'));
  const showLudoCard = sectionToggles.ludo !== false && isGameActive('game_ludo');
  const showLiveBoardSection = sectionToggles.liveBoard !== false;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-28">
      {/* Light Mode Top Bar with Customer Care, Official Deshi Win Logo, Balance & Language */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-3 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => goTab('customer-service')}
          aria-label="Customer Service"
          className="w-9 h-9 rounded-full bg-cyan-50 border border-cyan-200 flex items-center justify-center text-cyan-700 shadow-xs active:scale-95 transition-all flex-shrink-0"
        >
          <Headphones className="w-4 h-4" />
        </button>

        {/* Centered Official Deshi Win Logo */}
        <div
          onClick={() => goTab('home')}
          className="flex-1 min-w-0 flex items-center justify-center cursor-pointer active:scale-98 transition-transform relative px-1"
        >
          <Ewi777Logo height={40} logoUrl={adminSettings.appLogoUrl} />
        </div>

        {/* Right Balance + Deposit + Language */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {user.isLoggedIn ? (
            <div className="flex items-center gap-1 pl-2 pr-1 py-1 rounded-full bg-slate-100 border border-slate-200 shadow-xs">
              <span className="w-4 h-4 rounded-full bg-cyan-500/20 text-cyan-700 text-[10px] font-black flex items-center justify-center">
                ৳
              </span>
              <span className="text-xs font-extrabold tabular-nums text-slate-900 max-w-[64px] truncate">
                {Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)).toFixed(2)}
              </span>
              <button
                type="button"
                onClick={() => goTab('deposit')}
                aria-label="Deposit"
                className="w-5 h-5 rounded-full bg-gradient-to-br from-cyan-500 to-teal-500 text-white flex items-center justify-center shadow-xs active:scale-90 transition-transform"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => goTab('login')}
              className="px-2.5 py-1.5 rounded-full bg-gradient-to-r from-cyan-500 to-teal-500 text-white text-[11px] font-black shadow-xs whitespace-nowrap active:scale-95"
            >
              {getTranslation(language, 'signIn')}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenLanguage}
            className="flex items-center gap-1 px-2 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 active:scale-95 transition-all whitespace-nowrap"
          >
            <LanguageFlagBadge code={language} size="sm" />
            <span>{langBadge.short}</span>
          </button>
        </div>
      </header>

      <div className="px-3.5 pt-3 space-y-4">
        {/* Hero Banner Carousel */}
        <div className="relative rounded-3xl overflow-hidden bg-slate-900 border border-amber-300/60 shadow-[0_10px_28px_rgba(15,23,42,0.14)] select-none">
          <div
            className="flex transition-transform duration-500 ease-out"
            style={{
              transform: `translateX(-${(bannerIdx % allBanners.length) * 100}%)`
            }}
          >
            {allBanners.map((banner, idx) => (
              <div
                key={banner.id || idx}
                onClick={() => openAnyBannerLink(banner.link, banner.targetTab)}
                className="relative h-44 sm:h-48 w-full flex-shrink-0 cursor-pointer overflow-hidden"
              >
                <img
                  src={banner.url}
                  alt={banner.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Marquee Announcement Bar (Directly Below Hero Carousel) */}
        <div className="bg-white rounded-2xl px-3 py-2 border border-cyan-100 shadow-xs flex items-center gap-2 overflow-hidden">
          <div className="w-7 h-7 rounded-full bg-cyan-50 border border-cyan-100 text-cyan-700 flex items-center justify-center flex-shrink-0">
            <Volume2 className="w-4 h-4" />
          </div>
          <div className="flex-1 overflow-hidden whitespace-nowrap text-xs text-slate-600 font-medium">
            <div className="animate-marquee inline-block">
              {(adminSettings.marqueeText || getTranslation(language, 'marqueeDefault'))
                .replace(/Hney Win|EWI 777|EWI777/gi, 'Deshi Win')
                .replace(/\bHney\b/gi, 'Deshi')}
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('deshi-open-announcement'))}
            className="flex-shrink-0 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100 font-bold text-[11px] active:scale-95 whitespace-nowrap flex items-center gap-1"
            title="View USDT +5% Announcement"
          >
            <Megaphone className="w-3 h-3" />
            <span>Notice</span>
          </button>
          <button
            type="button"
            onClick={() => goTab('activity')}
            className="flex-shrink-0 px-2.5 py-1 rounded-full bg-cyan-50 text-cyan-700 hover:bg-cyan-100 font-bold text-[11px] active:scale-95 whitespace-nowrap"
          >
            {getTranslation(language, 'detail')}
          </button>
        </div>

        {/* Active Flash Bonus Drop Banner (Controlled by Admin) */}
        {(() => {
          const promo = adminSettings.flashPromo;
          if (!promo || !promo.active) return null;
          const remSec = Math.max(0, Math.floor((promo.expiresAtMs - flashNowMs) / 1000));
          const slotsLeft = Math.max(0, Number(promo.maxClaims || 0) - Number(promo.claimedCount || 0));
          if (remSec <= 0 || slotsLeft <= 0) return null;
          const alreadyClaimed = user.claimedFlashPromoId === promo.id;
          const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
          const ss = String(remSec % 60).padStart(2, '0');
          return (
            <div className="rounded-2xl bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] p-3.5 text-white shadow-sm border border-cyan-400/30 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                  <Zap className="w-3.5 h-3.5" />
                  <span>Flash Bonus Drop · {mm}:{ss}</span>
                </div>
                <div className="text-sm font-black truncate mt-0.5">{promo.title}</div>
                <div className="text-[11px] text-cyan-100 font-semibold tabular-nums">
                  Reward: ৳{promo.amount} · {slotsLeft} slots left
                </div>
              </div>
              <button
                type="button"
                disabled={alreadyClaimed}
                onClick={() => {
                  const res = claimFlashPromo();
                  showToast(res.message);
                }}
                className={`px-3.5 py-2 rounded-xl font-black text-xs whitespace-nowrap flex-shrink-0 transition-all ${
                  alreadyClaimed
                    ? 'bg-white/20 text-white/80 cursor-not-allowed'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-xs active:scale-95'
                }`}
              >
                {alreadyClaimed ? 'Claimed ✓' : `Claim ৳${promo.amount}`}
              </button>
            </div>
          );
        })()}

        {/* Favorites, Recently Played & Daily Lucky Spin Bar */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setShowLuckySpin(true)}
            className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black shadow-xs active:scale-95 transition-transform whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Lucky Spin</span>
          </button>
          {Array.from(new Set([...favTabs, ...recentTabs]))
            .slice(0, 6)
            .map((tabId) => {
              const info = QUICK_GAME_CATALOG.find((g) => g.tab === tabId);
              if (!info) return null;
              const isFav = favTabs.includes(tabId);
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => goTab(tabId)}
                  className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white border border-slate-200 hover:border-cyan-300 text-xs font-bold text-slate-800 shadow-2xs active:scale-95 transition-all whitespace-nowrap"
                >
                  {isFav ? (
                    <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                  ) : (
                    <Clock className="w-3 h-3 text-cyan-600" />
                  )}
                  <span>{info.label}</span>
                </button>
              );
            })}
        </div>

        {/* Row 1: Unified WINGO TRADING Hub (Expands Inline Below) */}
        {showWingoHub && (
          <div className="space-y-2.5">
            <button
              type="button"
              aria-expanded={wingoExpanded}
              onClick={() => setWingoExpanded((prev) => !prev)}
              className={`group relative overflow-hidden w-full rounded-3xl px-4 py-4 min-h-[112px] text-left bg-gradient-to-br from-[#D8F3FF] via-[#EBF9FF] to-white border transition-all flex items-center justify-between gap-3 active:scale-[0.985] ${
                wingoExpanded
                  ? 'border-sky-400 shadow-[0_12px_26px_rgba(14,165,233,0.16)] ring-2 ring-sky-300/50'
                  : 'border-sky-200/90 shadow-xs hover:border-sky-300'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-white shadow-2xs border border-sky-100 flex items-center justify-center text-sky-700 flex-shrink-0">
                    <ChevronRight
                      className={`w-4 h-4 stroke-[2.8] transition-transform duration-200 ${
                        wingoExpanded ? 'rotate-90' : ''
                      }`}
                    />
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-sky-800">
                    {LOTTERY_TILES.length} Live Markets
                  </span>
                </div>

                <div>
                  <div className="font-black italic text-[19px] tracking-tight text-slate-900 leading-none uppercase">
                    WINGO TRADING
                  </div>
                  <div className="text-[11px] font-bold text-slate-600 mt-1 truncate">
                    WinGo · Deshi WinGo · Deshi K3 · Deshi 5D
                  </div>
                </div>
              </div>

              <div className="w-[82px] h-[72px] rounded-2xl overflow-hidden shadow-sm border-2 border-white bg-white flex-shrink-0 group-hover:scale-105 transition-transform">
                <img
                  src={TileWingoImg}
                  alt="WINGO TRADING"
                  className="w-full h-full object-cover block"
                  draggable={false}
                />
              </div>
            </button>

            {wingoExpanded && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-0.5">
                {LOTTERY_TILES.map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={tile.onClick}
                    className="bg-white rounded-2xl p-3 border border-cyan-100 shadow-xs hover:border-cyan-400 active:scale-97 transition-all flex items-center sm:flex-col sm:text-center gap-2.5 text-left"
                  >
                    <div className="w-13 h-13 rounded-2xl overflow-hidden border border-sky-100 bg-white shadow-2xs flex-shrink-0">
                      {tile.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="font-black text-xs text-slate-900 truncate">{tile.label}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Category Grid (Binary · Slots · Gold Market · Casino) — Clean Contained Cards */}
        {(showBinaryCard || showSlotsCard || showGoldCard || showCasinoCard) && (
          <div className="grid grid-cols-2 gap-3">
            {/* Card 1: Binary */}
            {showBinaryCard && (
              <div
                role="button"
                tabIndex={0}
                onClick={handleBinaryClick}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleBinaryClick(); } }}
                className="group relative overflow-hidden rounded-3xl p-3.5 min-h-[116px] text-left bg-gradient-to-br from-[#D5F2FF] via-[#ECF9FF] to-white border border-sky-200/90 shadow-xs active:scale-[0.98] transition-all flex flex-col justify-between cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-7 h-7 rounded-full bg-white shadow-2xs border border-sky-100 flex items-center justify-center text-sky-700">
                    <ChevronRight className="w-4 h-4 stroke-[2.8]" />
                  </div>
                  <button
                    type="button"
                    aria-label="Favorite Binary"
                    onClick={(e) => toggleFavTab(e, 'binary')}
                    className="p-1 rounded-full bg-white/80 text-slate-400 hover:text-amber-500"
                  >
                    <Star className={`w-3.5 h-3.5 ${favTabs.includes('binary') ? 'text-amber-500 fill-amber-400' : ''}`} />
                  </button>
                </div>
                <div className="flex items-end justify-between gap-2 mt-2">
                  <div className="min-w-0">
                    <div className="font-black italic text-[15px] tracking-tight text-slate-900 leading-tight uppercase truncate">
                      {getTranslation(language, 'binaryPro')}
                    </div>
                    <div className="text-[10.5px] font-bold text-slate-600 mt-0.5 truncate">
                      Live Up / Down
                    </div>
                  </div>
                  <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-xs border-2 border-white bg-white flex-shrink-0 group-hover:scale-105 transition-transform">
                    <img src={CatCrash3dImg} alt="Binary & Crash" className="w-full h-full object-cover block" />
                  </div>
                </div>
              </div>
            )}

            {/* Card 2: Slots / Crash */}
            {showSlotsCard && (
              <div
                role="button"
                tabIndex={0}
                onClick={() => goTab('slots')}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goTab('slots'); } }}
                className="group relative overflow-hidden rounded-3xl p-3.5 min-h-[116px] text-left bg-gradient-to-br from-[#E6E0FF] via-[#F2EEFF] to-white border border-violet-200/90 shadow-xs active:scale-[0.98] transition-all flex flex-col justify-between cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-7 h-7 rounded-full bg-white shadow-2xs border border-violet-100 flex items-center justify-center text-violet-700">
                    <ChevronRight className="w-4 h-4 stroke-[2.8]" />
                  </div>
                  <button
                    type="button"
                    aria-label="Favorite Slots"
                    onClick={(e) => toggleFavTab(e, 'slots')}
                    className="p-1 rounded-full bg-white/80 text-slate-400 hover:text-amber-500"
                  >
                    <Star className={`w-3.5 h-3.5 ${favTabs.includes('slots') ? 'text-amber-500 fill-amber-400' : ''}`} />
                  </button>
                </div>
                <div className="flex items-end justify-between gap-2 mt-2">
                  <div className="min-w-0">
                    <div className="font-black italic text-[15px] tracking-tight text-slate-900 leading-tight uppercase truncate">
                      {getTranslation(language, 'slots')}
                    </div>
                    <div className="text-[10.5px] font-bold text-slate-600 mt-0.5 truncate">
                      Aviator · Mines
                    </div>
                  </div>
                  <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-xs border-2 border-white bg-white flex-shrink-0 group-hover:scale-105 transition-transform">
                    <img src={CatSlots3dImg} alt="Slots & Jackpot" className="w-full h-full object-cover block" />
                  </div>
                </div>
              </div>
            )}

            {/* Card 3: Gold Market */}
            {showGoldCard && (
              <div
                role="button"
                tabIndex={0}
                onClick={handleGoldMarketClick}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleGoldMarketClick(); } }}
                className="group relative overflow-hidden rounded-3xl p-3.5 min-h-[116px] text-left bg-gradient-to-br from-[#CCFBF1] via-[#E6FFFA] to-white border border-teal-200/90 shadow-xs active:scale-[0.98] transition-all flex flex-col justify-between cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-7 h-7 rounded-full bg-white shadow-2xs border border-teal-100 flex items-center justify-center text-teal-700">
                    <ChevronRight className="w-4 h-4 stroke-[2.8]" />
                  </div>
                  <button
                    type="button"
                    aria-label="Favorite Gold Market"
                    onClick={(e) => toggleFavTab(e, 'gold-market')}
                    className="p-1 rounded-full bg-white/80 text-slate-400 hover:text-amber-500"
                  >
                    <Star className={`w-3.5 h-3.5 ${favTabs.includes('gold-market') ? 'text-amber-500 fill-amber-400' : ''}`} />
                  </button>
                </div>
                <div className="flex items-end justify-between gap-2 mt-2">
                  <div className="min-w-0">
                    <div className="font-black italic text-[15px] tracking-tight text-slate-900 leading-tight uppercase truncate">
                      {getTranslation(language, 'goldMarket')}
                    </div>
                    <div className="text-[10.5px] font-bold text-slate-600 mt-0.5 truncate">
                      XAU/USD Live
                    </div>
                  </div>
                  <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-xs border-2 border-white bg-white flex-shrink-0 group-hover:scale-105 transition-transform">
                    <img src={CatWingo3dImg} alt="Gold Trading" className="w-full h-full object-cover block" />
                  </div>
                </div>
              </div>
            )}

            {/* Card 4: Casino & Live Tables */}
            {showCasinoCard && (
              <div
                role="button"
                tabIndex={0}
                onClick={() => goTab('casino')}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goTab('casino'); } }}
                className="group relative overflow-hidden rounded-3xl p-3.5 min-h-[116px] text-left bg-gradient-to-br from-[#FFE0E6] via-[#FFF0F3] to-white border border-rose-200/90 shadow-xs active:scale-[0.98] transition-all flex flex-col justify-between cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-7 h-7 rounded-full bg-white shadow-2xs border border-rose-100 flex items-center justify-center text-rose-600">
                    <ChevronRight className="w-4 h-4 stroke-[2.8]" />
                  </div>
                  <button
                    type="button"
                    aria-label="Favorite Casino"
                    onClick={(e) => toggleFavTab(e, 'casino')}
                    className="p-1 rounded-full bg-white/80 text-slate-400 hover:text-amber-500"
                  >
                    <Star className={`w-3.5 h-3.5 ${favTabs.includes('casino') ? 'text-amber-500 fill-amber-400' : ''}`} />
                  </button>
                </div>
                <div className="flex items-end justify-between gap-2 mt-2">
                  <div className="min-w-0">
                    <div className="font-black italic text-[15px] tracking-tight text-slate-900 leading-tight uppercase truncate">
                      {getTranslation(language, 'casino')}
                    </div>
                    <div className="text-[10.5px] font-bold text-slate-600 mt-0.5 truncate">
                      Plane · Ludo
                    </div>
                  </div>
                  <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-xs border-2 border-white bg-white flex-shrink-0 group-hover:scale-105 transition-transform">
                    <img src={CatCasino3dImg} alt="Casino & Tables" className="w-full h-full object-cover block" />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Featured Deshi Ludo Card */}
        {showLudoCard && (
          <button
            type="button"
            onClick={() => openGameOrMaintenance('game_ludo', 'ludo', 'Deshi Ludo', 'Casino')}
            className="group relative overflow-hidden w-full rounded-3xl px-4 py-4 min-h-[112px] text-left bg-gradient-to-br from-[#CCFBF1] via-[#E6FFFA] to-white border border-teal-200/90 shadow-xs hover:border-teal-300 cursor-pointer active:scale-[0.985] transition-all flex items-center justify-between gap-3 text-slate-900"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-7 h-7 rounded-full bg-white shadow-2xs border border-teal-100 flex items-center justify-center text-teal-700 flex-shrink-0">
                  <ChevronRight className="w-4 h-4 stroke-[2.8]" />
                </div>
                <span className="text-[10.5px] font-black uppercase tracking-wider text-teal-800 truncate">
                  {getTranslation(language, 'ludoRoomsTag')}
                </span>
              </div>
              <div className="font-black italic text-[18px] tracking-tight text-slate-900 leading-none uppercase">
                {getTranslation(language, 'deshiLudo')}
              </div>
              <p className="text-[11px] text-slate-600 font-bold truncate mt-1">
                {getTranslation(language, 'ludoSubtitle')}
              </p>
              <div className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-[11px] shadow-xs group-hover:brightness-105 transition-all">
                <span>{getTranslation(language, 'playLudo')}</span>
                <span>→</span>
              </div>
            </div>
            <div className="w-[74px] h-[74px] rounded-2xl overflow-hidden shadow-sm border-2 border-white bg-white flex-shrink-0 group-hover:scale-105 transition-transform">
              <TileLudoIcon />
            </div>
          </button>
        )}

        {/* Custom Admin-Added Games */}
        {customAdminGames.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
                <Gamepad2 className="w-4 h-4 text-cyan-600" />
                <span>{getTranslation(language, 'featuredGames')}</span>
              </h3>
              <span className="text-[10px] font-bold text-cyan-700 bg-cyan-50 border border-cyan-200 px-2 py-0.5 rounded-full">
                {customAdminGames.length} {getTranslation(language, 'liveTag')}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {customAdminGames.map((g) => (
                <div
                  key={g.id}
                  onClick={() => handleCustomGameClick(g)}
                  className="bg-white rounded-3xl p-3 border border-slate-200 shadow-xs cursor-pointer hover:border-cyan-400 transition-all active:scale-98 flex flex-col gap-2"
                >
                  <div className="relative h-24 rounded-2xl bg-slate-100 overflow-hidden flex items-center justify-center">
                    {g.imageUrl ? (
                      <img src={g.imageUrl} alt={g.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <Gamepad2 className="w-8 h-8 text-cyan-600" />
                    )}
                    {g.badge && (
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-cyan-600 text-white text-[9px] font-black uppercase">
                        {g.badge}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <div className="min-w-0">
                      <div className="font-extrabold text-xs text-slate-800 truncate">{g.title}</div>
                      <div className="text-[10px] text-slate-400">{g.category}</div>
                    </div>
                    <span className="text-[11px] font-black text-cyan-600">
                      {getTranslation(language, 'playNow')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {showLiveBoardSection && <HomeLiveBoard />}

        <AddToDesktop />
      </div>

      {/* Custom Game Embedded Frame Modal */}
      {activeCustomGame && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="w-full max-w-md h-[85vh] bg-white rounded-3xl overflow-hidden border border-cyan-200 flex flex-col shadow-2xl">
            <div className="bg-gradient-to-r from-cyan-600 to-teal-600 px-4 py-3 text-white flex items-center justify-between">
              <div className="font-black text-sm truncate">{activeCustomGame.title}</div>
              <button
                onClick={() => setActiveCustomGame(null)}
                className="p-1 rounded-full bg-white/15 hover:bg-white/25 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 bg-slate-50">
              {activeCustomGame.url ? (
                <iframe
                  src={activeCustomGame.url}
                  title={activeCustomGame.title}
                  className="w-full h-full border-0"
                  sandbox="allow-scripts allow-same-origin allow-forms"
                />
              ) : (
                <div
                  className="p-5 text-slate-900 text-sm"
                  dangerouslySetInnerHTML={{ __html: activeCustomGame.htmlCode || '' }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      <GameMaintenanceModal
        game={maintenanceGame}
        onClose={() => setMaintenanceGame(null)}
        onOpenSupport={() => goTab('customer-service')}
      />

      <LuckySpinModal isOpen={showLuckySpin} onClose={() => setShowLuckySpin(false)} />
    </div>
  );
};
