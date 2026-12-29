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
  ChevronsRight,
  TrendingUp,
  Layers,
  Coins,
  Crown,
  Flame
} from 'lucide-react';
import luxuryBinaryImg from '../assets/images/luxury_binary_card_1798301816596.jpg';
import luxurySlotsImg from '../assets/images/luxury_slots_card_1798301816959.jpg';
import luxuryGoldImg from '../assets/images/luxury_gold_card_1798301817935.jpg';
import luxuryCasinoImg from '../assets/images/luxury_casino_card_1798301817424.jpg';
import deshiWingo15sImg from '../assets/images/deshi_wingo_15s_1798533519160.jpg';
import deshiWingo3mImg from '../assets/images/deshi_wingo_3m_1798533520016.jpg';
import { Ewi777Logo, LanguageFlagBadge } from '../components/BrandLogos';
import {
  TileWingoImg,
  TileLudoImg,
  TileEwiWingoImg,
  TileEwiK3Img,
  TileEwi5DImg,
  TileBinaryImg,
  TileGoldImg,
  TileAviatorImg,
  TilePlaneImg,
  TileSuperAceImg,
  TileMinesImg,
  TileCoinFlipImg,
  TileLuckyJetImg
} from '../components/DashboardArtwork';
import { GameMaintenanceModal } from '../components/GameMaintenanceModal';
import { HomeLiveBoard } from '../components/HomeLiveBoard';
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
  const { user, language, setActiveTab, setActiveWingoMode, adminSettings } = useApp();
  const langBadge = getLanguageBadge(language);

  const [bannerIdx, setBannerIdx] = useState<number>(0);
  const [activeCustomGame, setActiveCustomGame] = useState<GameItem | null>(null);
  const [maintenanceGame, setMaintenanceGame] = useState<GameItem | null>(null);
  const [lotteryDrawerView, setLotteryDrawerView] = useState<'none' | 'wingo' | 'all'>('none');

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
    }, 3600);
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

  const launchK3WithMode = (k3Mode: '1m' | '3m' | '5m' | '10m', label: string) => {
    try {
      sessionStorage.setItem('dw_init_k3_mode', k3Mode);
    } catch {}
    openGameOrMaintenance('game_k3', 'k3', label, 'Lottery');
  };

  const launchD5WithMode = (d5Mode: '1m' | '3m' | '5m' | '10m', label: string) => {
    try {
      sessionStorage.setItem('dw_init_5d_mode', d5Mode);
    } catch {}
    openGameOrMaintenance('game_5d', '5d', label, 'Lottery');
  };

  const launchDeshiWingoWithMode = (ewiMode: '15s' | '30s' | '1m' | '3m', label: string) => {
    try {
      sessionStorage.setItem('dw_init_ewi_wingo_mode', ewiMode);
    } catch {}
    openGameOrMaintenance('game_ewi_wingo', 'ewi-wingo', label, 'Lottery');
  };

  const WINGO_CARDS = [
    {
      id: 'wingo-30s',
      active: isGameActive('game_wingo_30s'),
      label: 'WINGO 30S',
      img: '/assets/aistudio/image_cbde6028.png',
      onClick: () => {
        setActiveWingoMode('30s');
        openGameOrMaintenance('game_wingo_30s', 'wingo', 'WinGo 30s', 'Lottery');
      }
    },
    {
      id: 'wingo-1m',
      active: isGameActive('game_wingo_1m'),
      label: 'WINGO 1MIN',
      img: '/assets/aistudio/image_3adb402d.png',
      onClick: () => {
        setActiveWingoMode('1m');
        openGameOrMaintenance('game_wingo_1m', 'wingo', 'WinGo 1min', 'Lottery');
      }
    },
    {
      id: 'wingo-3m',
      active: isGameActive('game_wingo_3m'),
      label: 'WINGO 3MIN',
      img: '/assets/aistudio/image_5e2271c1.png',
      onClick: () => {
        setActiveWingoMode('3m');
        openGameOrMaintenance('game_wingo_3m', 'wingo', 'WinGo 3min', 'Lottery');
      }
    },
    {
      id: 'wingo-5m',
      active: isGameActive('game_wingo_5m'),
      label: 'WINGO 5MIN',
      img: '/assets/aistudio/image_5b660d3e.png',
      onClick: () => {
        setActiveWingoMode('5m');
        openGameOrMaintenance('game_wingo_5m', 'wingo', 'WinGo 5min', 'Lottery');
      }
    }
  ].filter((t) => t.active);

  const DESHI_WINGO_CARDS = isGameActive('game_ewi_wingo')
    ? [
        {
          id: 'deshi-wingo-15s',
          label: 'DESHI WINGO 15S',
          img: deshiWingo15sImg,
          onClick: () => launchDeshiWingoWithMode('15s', 'Deshi WinGo 15s')
        },
        {
          id: 'deshi-wingo-30s',
          label: 'DESHI WINGO 30S',
          img: '/assets/aistudio/image_322cc704.png',
          onClick: () => launchDeshiWingoWithMode('30s', 'Deshi WinGo 30s')
        },
        {
          id: 'deshi-wingo-1m',
          label: 'DESHI WINGO 1M',
          img: '/assets/aistudio/image_0d974b2a.png',
          onClick: () => launchDeshiWingoWithMode('1m', 'Deshi WinGo 1m')
        },
        {
          id: 'deshi-wingo-3m',
          label: 'DESHI WINGO 3M',
          img: deshiWingo3mImg,
          onClick: () => launchDeshiWingoWithMode('3m', 'Deshi WinGo 3m')
        }
      ]
    : [];

  const K3_CARDS = isGameActive('game_k3')
    ? [
        {
          id: 'k3-1m',
          label: 'K3 1MIN',
          img: '/assets/aistudio/image_12515a92.png',
          onClick: () => launchK3WithMode('1m', 'Deshi K3 1Min')
        },
        {
          id: 'k3-3m',
          label: 'K3 3MIN',
          img: '/assets/aistudio/image_e94e536d.png',
          onClick: () => launchK3WithMode('3m', 'Deshi K3 3Min')
        },
        {
          id: 'k3-5m',
          label: 'K3 5MIN',
          img: '/assets/aistudio/image_c933e1ad.png',
          onClick: () => launchK3WithMode('5m', 'Deshi K3 5Min')
        },
        {
          id: 'k3-10m',
          label: 'K3 10MIN',
          img: '/assets/aistudio/image_1f074b74.png',
          onClick: () => launchK3WithMode('10m', 'Deshi K3 10Min')
        }
      ]
    : [];

  const D5_CARDS = isGameActive('game_5d')
    ? [
        {
          id: '5d-1m',
          label: '5D 1MIN',
          img: '/assets/aistudio/image_bef96637.png',
          onClick: () => launchD5WithMode('1m', 'Deshi 5D 1Min')
        },
        {
          id: '5d-3m',
          label: '5D 3MIN',
          img: '/assets/aistudio/image_43e0a4dd.png',
          onClick: () => launchD5WithMode('3m', 'Deshi 5D 3Min')
        },
        {
          id: '5d-5m',
          label: '5D 5MIN',
          img: '/assets/aistudio/image_000dc7b4.png',
          onClick: () => launchD5WithMode('5m', 'Deshi 5D 5Min')
        },
        {
          id: '5d-10m',
          label: '5D 10MIN',
          img: '/assets/aistudio/image_b4875f14.png',
          onClick: () => launchD5WithMode('10m', 'Deshi 5D 10Min')
        }
      ]
    : [];

  const totalAllLotteryCount =
    WINGO_CARDS.length + DESHI_WINGO_CARDS.length + K3_CARDS.length + D5_CARDS.length;

  const showWingoHub = sectionToggles.wingoHub !== false && totalAllLotteryCount > 0;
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

  const POPULAR_RANKED_GAMES = [
    { id: 'game_aviator', tab: 'aviator', title: 'Aviator', category: 'Slots' as const, rtp: '97.1%', img: TileAviatorImg, active: isGameActive('game_aviator') },
    {
      id: 'game_wingo_30s',
      tab: 'wingo',
      title: 'WinGo',
      category: 'Lottery' as const,
      rtp: '98.6%',
      img: TileWingoImg,
      active: isGameActive('game_wingo_30s') || isGameActive('game_wingo_1m') || isGameActive('game_wingo_3m') || isGameActive('game_wingo_5m')
    },
    { id: 'game_plane', tab: 'plane', title: 'Aviator Pro', category: 'Casino' as const, rtp: '98.7%', img: TilePlaneImg, active: isGameActive('game_plane') },
    { id: 'game_super_ace', tab: 'super-ace', title: 'Super Ace', category: 'Slots' as const, rtp: '97.9%', img: TileSuperAceImg, active: isGameActive('game_super_ace') },
    { id: 'game_ewi_wingo', tab: 'ewi-wingo', title: 'Deshi WinGo', category: 'Lottery' as const, rtp: '98.8%', img: TileEwiWingoImg, active: isGameActive('game_ewi_wingo') },
    { id: 'game_k3', tab: 'k3', title: 'Deshi K3', category: 'Lottery' as const, rtp: '97.9%', img: TileEwiK3Img, active: isGameActive('game_k3') },
    { id: 'game_5d', tab: '5d', title: 'Deshi 5D', category: 'Lottery' as const, rtp: '97.6%', img: TileEwi5DImg, active: isGameActive('game_5d') },
    { id: 'game_ludo', tab: 'ludo', title: 'Deshi Ludo', category: 'Casino' as const, rtp: '98.3%', img: TileLudoImg, active: isGameActive('game_ludo') },
    { id: 'game_gold_market', tab: 'gold-market', title: 'Gold Market', category: 'Trading' as const, rtp: '98.1%', img: TileGoldImg, active: isGameActive('game_gold_market') },
    { id: 'game_binary', tab: 'binary', title: 'Binary Pro', category: 'Trading' as const, rtp: '97.5%', img: TileBinaryImg, active: isGameActive('game_binary') },
    { id: 'game_mines', tab: 'mines', title: 'Mines', category: 'Slots' as const, rtp: '97.4%', img: TileMinesImg, active: isGameActive('game_mines') },
    { id: 'game_coinflip', tab: 'coinflip', title: 'Coin Flip', category: 'Slots' as const, rtp: '97.0%', img: TileCoinFlipImg, active: isGameActive('game_coinflip') },
    { id: 'game_luckyjet', tab: 'luckyjet', title: 'Lucky Jet', category: 'Slots' as const, rtp: '97.1%', img: TileLuckyJetImg, active: isGameActive('game_luckyjet') }
  ].filter((g) => g.active);

  const primaryCategories = [
    showBinaryCard && {
      key: 'binary',
      title: getTranslation(language, 'binaryPro'),
      sub: 'Live up / down',
      tag: 'Trade',
      art: luxuryBinaryImg,
      icon: TrendingUp,
      onClick: handleBinaryClick
    },
    showSlotsCard && {
      key: 'slots',
      title: getTranslation(language, 'slots'),
      sub: 'Aviator · Mines',
      tag: 'Instant',
      art: luxurySlotsImg,
      icon: Layers,
      onClick: () => goTab('slots')
    },
    showGoldCard && {
      key: 'gold',
      title: getTranslation(language, 'goldMarket'),
      sub: 'XAU / USD live',
      tag: 'Spot',
      art: luxuryGoldImg,
      icon: Coins,
      onClick: handleGoldMarketClick
    },
    showCasinoCard && {
      key: 'casino',
      title: getTranslation(language, 'casino'),
      sub: 'Tables · Plane',
      tag: 'Live',
      art: luxuryCasinoImg,
      icon: Crown,
      onClick: () => goTab('casino')
    }
  ].filter(Boolean) as Array<{
    key: string;
    title: string;
    sub: string;
    tag: string;
    art: string;
    icon: React.ComponentType<{ className?: string }>;
    onClick: () => void;
  }>;

  return (
    <div className="min-h-screen dw-ambient-canvas text-zinc-100 pb-24">
      {/* Frosted Obsidian Top Bar */}
      <header className="sticky top-0 z-30 bg-[#06050B]/90 backdrop-blur-xl border-b border-white/[0.08] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.85)] px-3 py-2 flex items-center justify-between gap-2 min-h-[58px]">
        <button
          type="button"
          onClick={() => goTab('customer-service')}
          aria-label="Customer Service"
          className="w-9 h-9 rounded-xl dw-btn-obsidian flex items-center justify-center text-violet-300 flex-shrink-0"
        >
          <Headphones className="w-4 h-4" />
        </button>

        {/* Centered Official Brand Logo */}
        <div
          onClick={() => goTab('home')}
          className="flex-1 min-w-0 flex items-center justify-center cursor-pointer active:scale-98 transition-transform px-1"
        >
          <Ewi777Logo height={38} logoUrl={adminSettings.appLogoUrl} />
        </div>

        {/* Right Wallet & Language */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {user.isLoggedIn ? (
            <div className="flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-xl dw-btn-obsidian">
              <span className="text-[11px] font-bold text-[#E5C88B]">৳</span>
              <span className="text-xs font-bold tabular-nums text-white max-w-[66px] truncate font-display">
                {Math.max(0, (user.balance || 0) - (user.lockedBalance || 0)).toFixed(2)}
              </span>
              <button
                type="button"
                onClick={() => goTab('deposit')}
                aria-label="Deposit"
                className="w-6 h-6 rounded-lg dw-btn-primary text-white flex items-center justify-center"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.6]" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => goTab('login')}
              className="px-3.5 py-1.5 rounded-xl dw-btn-primary text-white text-[11px] font-bold whitespace-nowrap"
            >
              {getTranslation(language, 'signIn')}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenLanguage}
            className="flex items-center gap-1 px-2 py-1.5 rounded-xl dw-btn-obsidian text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
          >
            <LanguageFlagBadge code={language} size="sm" />
            <span>{langBadge.short}</span>
          </button>
        </div>
      </header>

      <div className="px-3.5 pt-3.5 space-y-5">
        {/* Framed Obsidian Hero Carousel */}
        <div
          className="relative rounded-2xl overflow-hidden bg-[#0A0911] border border-violet-500/25 shadow-[0_20px_44px_-18px_rgba(153,27,27,0.45)] select-none"
          data-banner-active={currentBanner.id}
        >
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
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#050409]/90 via-[#050409]/30 to-transparent pointer-events-none" />
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-violet-300/45 to-transparent pointer-events-none" />
          {allBanners.length > 1 && (
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10">
              {allBanners.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => setBannerIdx(i)}
                  className={`h-[3px] rounded-full transition-all ${
                    i === bannerIdx % allBanners.length
                      ? 'w-7 bg-violet-400 shadow-[0_0_8px_rgba(248,113,113,0.85)]'
                      : 'w-2 bg-white/30 hover:bg-white/55'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Sculpted Dark Notice Ticker */}
        <div className="dw-glass-card rounded-xl px-3 py-2 flex items-center gap-2.5 overflow-hidden">
          <Volume2 className="w-4 h-4 text-violet-400 flex-shrink-0" />
          <div className="flex-1 overflow-hidden whitespace-nowrap text-xs text-zinc-300 font-medium">
            <div className="animate-marquee inline-block">
              {(adminSettings.marqueeText || getTranslation(language, 'marqueeDefault'))
                .replace(/Hney Win|EWI 777|EWI777/gi, 'Deshi Win')
                .replace(/\bHney\b/gi, 'Deshi')}
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('deshi-open-announcement'))}
            className="flex-shrink-0 px-2 py-1 rounded-md bg-violet-500/15 border border-violet-500/30 text-violet-300 hover:bg-violet-500/25 font-semibold text-[10.5px] active:scale-95 whitespace-nowrap flex items-center gap-1 transition-colors"
            title="View USDT +5% Announcement"
          >
            <Megaphone className="w-3 h-3" />
            <span>Notice</span>
          </button>
          <button
            type="button"
            onClick={() => goTab('activity')}
            className="flex-shrink-0 px-2.5 py-1 rounded-md bg-white/[0.07] hover:bg-white/[0.12] text-zinc-100 font-semibold text-[10.5px] active:scale-95 whitespace-nowrap transition-colors"
          >
            {getTranslation(language, 'detail')}
          </button>
        </div>

        {/* 5-Card Vibrant Category Quick Strip (exact reference artwork) */}
        <section aria-label="Game Categories" className="pt-1">
          <div className="grid items-end gap-1.5" style={{ gridTemplateColumns: '1.28fr 1fr 1fr 1fr 1.01fr' }}>
            {[
              {
                key: 'popular',
                label: 'Popular',
                img: '/assets/brand/ref-cat-popular.png',
                onClick: () => {
                  const el = document.getElementById('popular-markets-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  else goTab('slots');
                }
              },
              {
                key: 'lottery',
                label: 'Lottery',
                img: '/assets/brand/ref-cat-lottery.png',
                onClick: () => {
                  setLotteryDrawerView('all');
                  setTimeout(() => {
                    const el = document.getElementById('wingo-hub-section');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 40);
                }
              },
              {
                key: 'mini',
                label: 'Mini games',
                img: '/assets/brand/ref-cat-mini.png',
                onClick: () => openGameOrMaintenance('game_aviator', 'aviator', 'Aviator', 'Crash')
              },
              {
                key: 'slots',
                label: 'Slots',
                img: '/assets/brand/ref-cat-slots.png',
                onClick: () => goTab('slots')
              }
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                aria-label={item.label}
                className="group relative flex items-end justify-center p-0 bg-transparent border-0 active:scale-95 transition-transform duration-150 focus:outline-none"
              >
                <img
                  src={item.img}
                  alt={item.label}
                  className="w-full h-auto block object-contain select-none transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-[1.03]"
                  draggable={false}
                />
              </button>
            ))}

            {/* 5th Card: Ludo (replaces Sports with exact matching rounded card silhouette & 3D crown/dice/pawns) */}
            <button
              type="button"
              onClick={() => openGameOrMaintenance('game_ludo', 'ludo', 'Deshi Ludo', 'Casino')}
              aria-label="Ludo"
              className="group relative flex items-end justify-center p-0 bg-transparent border-0 active:scale-95 transition-transform duration-150 focus:outline-none w-full aspect-[284/408]"
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-[2.5%] bottom-[1%] h-[63.5%] rounded-tl-[24px] rounded-br-[24px] rounded-tr-[20px] rounded-bl-[20px] overflow-hidden shadow-[0_6px_14px_rgba(238,113,65,0.22)]"
                style={{
                  background: 'linear-gradient(145deg, #F6A273 0%, #EF7C4C 52%, #E1633B 100%)'
                }}
              >
                <div
                  className="absolute -left-[22%] -top-[28%] w-[108%] h-[108%] rounded-full"
                  style={{ background: 'rgba(255, 224, 198, 0.22)' }}
                />
                <div
                  className="absolute -right-[24%] -bottom-[32%] w-[98%] h-[98%] rounded-full"
                  style={{ background: 'rgba(214, 72, 34, 0.22)' }}
                />
              </div>
              <img
                src="/assets/brand/ref-cat-ludo-icon.png"
                alt="Ludo"
                className="pointer-events-none absolute top-[12%] left-1/2 -translate-x-1/2 w-[90%] h-auto object-contain select-none drop-shadow-[0_6px_8px_rgba(120,28,8,0.3)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-[1.05]"
                draggable={false}
              />
              <span
                className="relative z-10 pb-[13%] text-white font-semibold tracking-[0.01em] leading-none select-none drop-shadow-[0_1px_2px_rgba(140,42,14,0.3)]"
                style={{ fontSize: 'clamp(10.5px, 3vw, 13px)' }}
              >
                Ludo
              </span>
            </button>
          </div>
        </section>

        {/* Popular Ranked Strip — Editorial Dark Cards */}
        {POPULAR_RANKED_GAMES.length > 0 && (
          <section id="popular-markets-section" aria-label="Popular Games" className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-violet-400" />
                <h2 className="text-[15px] font-bold text-white tracking-tight">
                  Popular Markets
                </h2>
              </div>
              <button
                type="button"
                onClick={() => goTab('slots')}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-violet-400 hover:text-violet-300 active:scale-95 transition-colors"
              >
                <span>View all</span>
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 scrollbar-hide snap-x">
              {POPULAR_RANKED_GAMES.map((game, index) => {
                const rankStr = String(index + 1).padStart(2, '0');
                const rankTone =
                  index === 0
                    ? 'dw-champagne-text'
                    : index < 3
                    ? 'text-violet-300'
                    : 'text-zinc-500';
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => {
                      const rec = getGameRecord(game.id);
                      if (game.id === 'game_super_ace' && rec) {
                        handleCustomGameClick(rec);
                      } else {
                        openGameOrMaintenance(game.id, game.tab, game.title, game.category);
                      }
                    }}
                    className={`group snap-start flex-shrink-0 w-[170px] rounded-xl p-2 pl-3 active:scale-[0.98] classy-card-hover flex items-center justify-between gap-2 text-left ${
                      index === 0 ? 'dw-glass-accent' : 'dw-glass-card'
                    }`}
                  >
                    <div className="min-w-[66px] flex flex-col justify-between py-0.5">
                      <span className={`text-[28px] font-bold font-display tracking-tight tabular-nums leading-none ${rankTone}`}>
                        {rankStr}
                      </span>
                      <span className="text-[11.5px] font-semibold text-white truncate max-w-[74px] mt-1.5 leading-tight">
                        {game.title}
                      </span>
                      <div className="mt-1 leading-none text-[10px] text-zinc-500 tabular-nums">
                        RTP <span className="text-[#E5C88B] font-semibold">{game.rtp}</span>
                      </div>
                    </div>

                    <div className="w-[70px] h-[70px] rounded-lg overflow-hidden bg-[#181215] border border-white/[0.1] shadow-inner flex-shrink-0">
                      <img
                        src={game.img}
                        alt={game.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover scale-[1.06] block transition-transform duration-200 group-hover:scale-110"
                        draggable={false}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Flagship Lottery Deck */}
        {showWingoHub && (
          <div id="wingo-hub-section" className="space-y-3 scroll-mt-20">
            <button
              type="button"
              aria-expanded={lotteryDrawerView !== 'none'}
              aria-label="Lottery Games"
              onClick={() =>
                setLotteryDrawerView((prev) => (prev === 'wingo' ? 'none' : 'wingo'))
              }
              className="group relative block w-full bg-transparent border-0 p-0 text-left focus:outline-none active:scale-[0.985] transition-transform duration-150"
            >
              <img
                src="/assets/brand/lottery-banner-card.png"
                alt="Lottery — WinGo Games"
                draggable={false}
                className={`w-full h-auto block select-none transition-all duration-200 group-hover:brightness-105 ${
                  lotteryDrawerView !== 'none'
                    ? 'drop-shadow-[0_14px_26px_rgba(204,118,52,0.28)]'
                    : 'drop-shadow-[0_10px_22px_rgba(0,0,0,0.55)]'
                }`}
              />
              {/* Sleek warm-bronze glass badge replacing removed white chevron circle */}
              <span
                className="pointer-events-none absolute top-[21%] left-[6%] inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 bg-[#1B1008]/60 backdrop-blur-md border border-[#FDBA74]/45 shadow-[0_6px_18px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.22)] transition-transform duration-200 group-hover:scale-[1.03]"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)] animate-pulse" />
                <span className="text-[10.5px] font-black uppercase tracking-[0.12em] text-[#FFEDD5] leading-none">
                  Play Now
                </span>
                <ChevronRight
                  className={`w-3.5 h-3.5 text-[#FDBA74] stroke-[2.6] transition-transform duration-200 ${
                    lotteryDrawerView === 'wingo' ? 'rotate-90' : ''
                  }`}
                />
              </span>
            </button>

            {lotteryDrawerView === 'wingo' && (
              <div className="rounded-2xl bg-[#111015]/95 border border-white/[0.08] p-3 shadow-[0_16px_38px_-14px_rgba(0,0,0,0.85)] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="inline-flex items-center justify-center rounded-xl px-4 py-1.5 text-white font-bold text-[13px] tracking-wide shadow-[0_6px_16px_rgba(225,29,72,0.3)]"
                    style={{
                      background: 'linear-gradient(135deg, #F97316 0%, #E11D48 100%)'
                    }}
                  >
                    Lottery Games (4)
                  </div>
                  <button
                    type="button"
                    onClick={() => setLotteryDrawerView('none')}
                    aria-label="Close Lottery Games"
                    className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'flagship-wingo',
                      label: 'WINGO',
                      sub: '30s · 1m · 3m · 5m',
                      img: '/assets/aistudio/image_cbde6028.png',
                      scale: 'scale-[1.02]',
                      bg: 'bg-[#7F1D1D]',
                      active:
                        isGameActive('game_wingo_30s') ||
                        isGameActive('game_wingo_1m') ||
                        isGameActive('game_wingo_3m') ||
                        isGameActive('game_wingo_5m'),
                      onClick: () => {
                        setActiveWingoMode('30s');
                        openGameOrMaintenance('game_wingo_30s', 'wingo', 'WinGo', 'Lottery');
                      }
                    },
                    {
                      id: 'flagship-deshi-wingo',
                      label: 'DESHI WINGO',
                      sub: '15s · 30s · 1m · 3m',
                      img: '/assets/aistudio/image_322cc704.png',
                      scale: 'scale-[1.07]',
                      bg: 'bg-[#3B060D]',
                      active: isGameActive('game_ewi_wingo'),
                      onClick: () => launchDeshiWingoWithMode('15s', 'Deshi WinGo')
                    },
                    {
                      id: 'flagship-k3',
                      label: 'DESHI K3',
                      sub: '1m · 3m · 5m · 10m',
                      img: '/assets/aistudio/image_12515a92.png',
                      scale: 'scale-[1.02]',
                      bg: 'bg-[#7C2D12]',
                      active: isGameActive('game_k3'),
                      onClick: () => launchK3WithMode('1m', 'Deshi K3')
                    },
                    {
                      id: 'flagship-5d',
                      label: 'DESHI 5D',
                      sub: '1m · 3m · 5m · 10m',
                      img: '/assets/aistudio/image_bef96637.png',
                      scale: 'scale-[1.02]',
                      bg: 'bg-[#713F12]',
                      active: isGameActive('game_5d'),
                      onClick: () => launchD5WithMode('1m', 'Deshi 5D')
                    }
                  ]
                    .filter((item) => item.active)
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.onClick}
                        className={`group relative aspect-[4/4.4] w-full rounded-2xl overflow-hidden ${item.bg} border border-white/[0.12] shadow-[0_10px_22px_rgba(0,0,0,0.5)] active:scale-[0.96] transition-transform duration-150 focus:outline-none p-0 text-left`}
                      >
                        <img
                          src={item.img}
                          alt={item.label}
                          draggable={false}
                          className={`w-full h-full object-cover object-top ${item.scale} block select-none transition-transform duration-200 group-hover:scale-110`}
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-2.5 pt-6 pb-2.5">
                          <div className="text-[12.5px] font-black uppercase tracking-wide text-white leading-tight drop-shadow">
                            {item.label}
                          </div>
                          <div className="text-[9.5px] font-semibold text-[#FDE68A]/90 mt-0.5 leading-none">
                            {item.sub}
                          </div>
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {lotteryDrawerView === 'all' && (
              <div className="rounded-2xl bg-[#111015]/95 border border-white/[0.08] p-3 shadow-[0_16px_38px_-14px_rgba(0,0,0,0.85)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className="inline-flex items-center justify-center rounded-xl px-4 py-1.5 text-white font-bold text-[13px] tracking-wide shadow-[0_6px_16px_rgba(139,92,246,0.35)]"
                      style={{
                        background: 'linear-gradient(135deg, #D946EF 0%, #8B5CF6 48%, #3B82F6 100%)'
                      }}
                    >
                      All Lottery
                    </div>
                    <span className="text-[11px] font-semibold text-zinc-400">
                      {totalAllLotteryCount} Games
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLotteryDrawerView('none')}
                    aria-label="Close All Lottery"
                    className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {WINGO_CARDS.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400 px-0.5">
                      WinGo
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {WINGO_CARDS.map((card) => (
                        <button
                          key={card.id}
                          type="button"
                          onClick={card.onClick}
                          aria-label={card.label}
                          className="group relative aspect-[315/435] w-full rounded-xl overflow-hidden bg-[#18151D] border border-white/[0.08] shadow-[0_6px_14px_rgba(0,0,0,0.45)] active:scale-[0.95] transition-transform duration-150 focus:outline-none p-0"
                        >
                          <img
                            src={card.img}
                            alt={card.label}
                            draggable={false}
                            className="w-full h-full object-cover block select-none transition-transform duration-200 group-hover:scale-[1.05]"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {DESHI_WINGO_CARDS.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#E5C88B] px-0.5">
                      Deshi WinGo
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {DESHI_WINGO_CARDS.map((card) => (
                        <button
                          key={card.id}
                          type="button"
                          onClick={card.onClick}
                          aria-label={card.label}
                          className="group relative aspect-square w-full rounded-[20px] overflow-hidden bg-[#3B060D] border border-[#E5C88B]/25 shadow-[0_8px_18px_rgba(0,0,0,0.5)] active:scale-[0.96] transition-transform duration-150 focus:outline-none p-0"
                        >
                          <img
                            src={card.img}
                            alt={card.label}
                            draggable={false}
                            className="w-full h-full object-cover scale-[1.05] block select-none transition-transform duration-200 group-hover:scale-[1.09]"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {K3_CARDS.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400 px-0.5">
                      K3 Dice
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {K3_CARDS.map((card) => (
                        <button
                          key={card.id}
                          type="button"
                          onClick={card.onClick}
                          aria-label={card.label}
                          className="group relative aspect-[315/435] w-full rounded-xl overflow-hidden bg-[#18151D] border border-white/[0.08] shadow-[0_6px_14px_rgba(0,0,0,0.45)] active:scale-[0.95] transition-transform duration-150 focus:outline-none p-0"
                        >
                          <img
                            src={card.img}
                            alt={card.label}
                            draggable={false}
                            className="w-full h-full object-cover block select-none transition-transform duration-200 group-hover:scale-[1.05]"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {D5_CARDS.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400 px-0.5">
                      5D Draw
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {D5_CARDS.map((card) => (
                        <button
                          key={card.id}
                          type="button"
                          onClick={card.onClick}
                          aria-label={card.label}
                          className="group relative aspect-[315/435] w-full rounded-xl overflow-hidden bg-[#18151D] border border-white/[0.08] shadow-[0_6px_14px_rgba(0,0,0,0.45)] active:scale-[0.95] transition-transform duration-150 focus:outline-none p-0"
                        >
                          <img
                            src={card.img}
                            alt={card.label}
                            draggable={false}
                            className="w-full h-full object-cover block select-none transition-transform duration-200 group-hover:scale-[1.05]"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Bespoke Animated 3D Obsidian Category Grid */}
        {primaryCategories.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {primaryCategories.map((cat, idx) => (
              <button
                key={cat.key}
                type="button"
                onClick={cat.onClick}
                style={{ animationDelay: `${idx * 0.75}s` }}
                className="group dw-cat-card-animated dw-cat-sheen relative rounded-2xl overflow-hidden min-h-[168px] text-left bg-[#0C080A] border border-red-500/25 flex flex-col justify-end p-0"
              >
                <img
                  src={cat.art}
                  alt={cat.title}
                  referrerPolicy="no-referrer"
                  style={{ animationDelay: `${idx * -2.2}s` }}
                  className="dw-cat-art-motion absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-110"
                  draggable={false}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#080507] via-[#0C080A]/55 to-red-950/10 pointer-events-none"
                />
                <div className="relative z-10 w-full px-3.5 py-3 bg-gradient-to-t from-[#0A0608]/95 via-[#110B0E]/80 to-transparent border-t border-white/[0.06] backdrop-blur-[2px] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-extrabold font-display text-[17px] tracking-[0.04em] uppercase text-white truncate leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                      {cat.title}
                    </div>
                    <div className="text-[11px] font-medium text-[#E5C88B]/85 truncate mt-0.5 tracking-tight">
                      {cat.sub}
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#EF4444] via-[#DC2626] to-[#991B1B] border border-[#E5C88B]/45 text-white shadow-[0_0_16px_rgba(220,38,38,0.5)] group-hover:scale-110 flex items-center justify-center flex-shrink-0 transition-transform">
                    <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Featured Deshi Ludo Spotlight */}
        {showLudoCard && (
          <button
            type="button"
            onClick={() => openGameOrMaintenance('game_ludo', 'ludo', 'Deshi Ludo', 'Casino')}
            className="group relative overflow-hidden w-full rounded-2xl p-4 min-h-[116px] text-left dw-glass-card hover:border-red-400/45 cursor-pointer active:scale-[0.985] classy-card-hover flex items-center justify-between gap-3"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_90%_50%,rgba(185,28,28,0.16),transparent_60%)]"
            />
            <div className="min-w-0 flex-1 relative z-10">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#E5C88B] truncate mb-1">
                {getTranslation(language, 'ludoRoomsTag')}
              </div>
              <div className="font-bold font-display text-[19px] tracking-tight text-white leading-none">
                {getTranslation(language, 'deshiLudo')}
              </div>
              <p className="text-[11px] text-zinc-400 truncate mt-1.5">
                {getTranslation(language, 'ludoSubtitle')}
              </p>
              <div className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl dw-btn-primary text-white font-semibold text-[11px]">
                <span>{getTranslation(language, 'playLudo')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="relative z-10 w-[78px] h-[78px] rounded-xl overflow-hidden border border-white/[0.14] shadow-[0_8px_20px_rgba(0,0,0,0.6)] bg-[#181215] flex-shrink-0">
              <img
                src={TileLudoImg}
                alt={getTranslation(language, 'deshiLudo')}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-[1.06] block transition-transform duration-200 group-hover:scale-110"
                draggable={false}
              />
            </div>
          </button>
        )}

        {/* Custom Admin-Added Games */}
        {customAdminGames.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Gamepad2 className="w-4 h-4 text-[#FCA5A5]" />
                <span>{getTranslation(language, 'featuredGames')}</span>
              </h3>
              <span className="text-[11px] text-zinc-400 tabular-nums">
                {customAdminGames.length} {getTranslation(language, 'liveTag')}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {customAdminGames.map((g) => (
                <div
                  key={g.id}
                  onClick={() => handleCustomGameClick(g)}
                  className="dw-glass-card classy-card-hover rounded-xl p-2.5 cursor-pointer active:scale-[0.98] flex flex-col gap-2"
                >
                  <div className="relative h-24 rounded-lg bg-[#181215] overflow-hidden flex items-center justify-center">
                    {g.imageUrl ? (
                      <img src={g.imageUrl} alt={g.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <Gamepad2 className="w-7 h-7 text-[#FCA5A5]" />
                    )}
                    {g.badge && (
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-gradient-to-r from-[#EF4444] to-[#B91C1C] text-white text-[9px] font-bold uppercase">
                        {g.badge}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-white truncate">{g.title}</div>
                      <div className="text-[10px] text-zinc-500">{g.category}</div>
                    </div>
                    <span className="text-[11px] font-semibold text-[#E5C88B]">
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
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="w-full max-w-md h-[85vh] dw-glass-accent rounded-2xl overflow-hidden flex flex-col shadow-2xl">
            <div className="bg-[#120D10]/95 border-b border-white/[0.08] px-4 py-3 text-white flex items-center justify-between">
              <div className="font-bold text-sm truncate">{activeCustomGame.title}</div>
              <button
                onClick={() => setActiveCustomGame(null)}
                className="p-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 bg-[#040407]">
              {activeCustomGame.url ? (
                <iframe
                  src={activeCustomGame.url}
                  title={activeCustomGame.title}
                  className="w-full h-full border-0"
                  sandbox="allow-scripts allow-same-origin allow-forms"
                />
              ) : (
                <div
                  className="p-5 text-zinc-200 text-sm"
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
    </div>
  );
};
