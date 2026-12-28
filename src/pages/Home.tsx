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
import { Ewi777Logo, LanguageFlagBadge } from '../components/BrandLogos';
import {
  TileWingoIcon,
  TileEwiWingoIcon,
  TileEwiK3Icon,
  TileEwi5DIcon,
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
  const { user, language, setActiveTab, adminSettings } = useApp();
  const langBadge = getLanguageBadge(language);

  const [bannerIdx, setBannerIdx] = useState<number>(0);
  const [activeCustomGame, setActiveCustomGame] = useState<GameItem | null>(null);
  const [maintenanceGame, setMaintenanceGame] = useState<GameItem | null>(null);
  const [wingoExpanded, setWingoExpanded] = useState<boolean>(false);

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

  const LOTTERY_TILES = [
    {
      id: 'wingo',
      active:
        isGameActive('game_wingo_30s') ||
        isGameActive('game_wingo_1m') ||
        isGameActive('game_wingo_3m') ||
        isGameActive('game_wingo_5m'),
      label: getTranslation(language, 'winGo'),
      meta: '30s · 1m · 3m · 5m',
      icon: <TileWingoIcon size={40} />,
      onClick: () => openGameOrMaintenance('game_wingo_30s', 'wingo', 'WinGo', 'Lottery')
    },
    {
      id: 'ewi-wingo',
      active: isGameActive('game_ewi_wingo'),
      label: getTranslation(language, 'deshiWinGo'),
      meta: 'Fast draw',
      icon: <TileEwiWingoIcon size={40} />,
      onClick: () => openGameOrMaintenance('game_ewi_wingo', 'ewi-wingo', 'Deshi WinGo', 'Lottery')
    },
    {
      id: 'k3',
      active: isGameActive('game_k3'),
      label: getTranslation(language, 'deshiK3'),
      meta: 'Dice market',
      icon: <TileEwiK3Icon size={40} />,
      onClick: () => openGameOrMaintenance('game_k3', 'k3', 'Deshi K3', 'Lottery')
    },
    {
      id: '5d',
      active: isGameActive('game_5d'),
      label: getTranslation(language, 'deshi5D'),
      meta: '5-digit draw',
      icon: <TileEwi5DIcon size={40} />,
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

        {/* 5-Card Vibrant Category Quick Strip */}
        <section aria-label="Game Categories" className="pt-4">
          <div className="grid grid-cols-5 gap-2">
            {[
              {
                key: 'popular',
                label: 'Popular',
                img: '/assets/brand/cat-popular.png',
                bg: 'linear-gradient(155deg, #93C5FD 0%, #3B82F6 55%, #2563EB 100%)',
                radius: 'rounded-tl-[26px] rounded-tr-[14px] rounded-bl-[20px] rounded-br-[22px]',
                shadow: 'shadow-[0_10px_22px_-10px_rgba(59,130,246,0.65)]',
                onClick: () => {
                  const el = document.getElementById('popular-markets-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  else goTab('slots');
                }
              },
              {
                key: 'lottery',
                label: 'Lottery',
                img: '/assets/brand/cat-lottery.png',
                bg: 'linear-gradient(155deg, #67E8F9 0%, #22D3EE 55%, #06B6D4 100%)',
                radius: 'rounded-tl-[18px] rounded-tr-[18px] rounded-bl-[22px] rounded-br-[22px]',
                shadow: 'shadow-[0_10px_22px_-10px_rgba(34,211,238,0.6)]',
                onClick: () => {
                  setWingoExpanded(true);
                  setTimeout(() => {
                    const el = document.getElementById('wingo-hub-section');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 40);
                }
              },
              {
                key: 'mini',
                label: 'Mini games',
                img: '/assets/brand/cat-original.png',
                bg: 'linear-gradient(155deg, #FDE2D2 0%, #F9B89C 55%, #F59E82 100%)',
                radius: 'rounded-tl-[18px] rounded-tr-[18px] rounded-bl-[22px] rounded-br-[22px]',
                shadow: 'shadow-[0_10px_22px_-10px_rgba(245,158,130,0.55)]',
                onClick: () => openGameOrMaintenance('game_aviator', 'aviator', 'Aviator', 'Crash')
              },
              {
                key: 'slots',
                label: 'Slots',
                img: '/assets/brand/cat-slots.png',
                bg: 'linear-gradient(155deg, #FCA5A5 0%, #F87171 50%, #EF4444 100%)',
                radius: 'rounded-tl-[18px] rounded-tr-[18px] rounded-bl-[22px] rounded-br-[22px]',
                shadow: 'shadow-[0_10px_22px_-10px_rgba(239,68,68,0.65)]',
                onClick: () => goTab('slots')
              },
              {
                key: 'sports',
                label: 'Sports',
                img: '/assets/brand/cat-sports.png',
                bg: 'linear-gradient(155deg, #FDBA74 0%, #FB923C 55%, #F97316 100%)',
                radius: 'rounded-tl-[14px] rounded-tr-[26px] rounded-bl-[22px] rounded-br-[20px]',
                shadow: 'shadow-[0_10px_22px_-10px_rgba(249,115,22,0.65)]',
                onClick: () => goTab('sports')
              }
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                style={{ background: item.bg }}
                className={`group relative ${item.radius} ${item.shadow} h-[72px] pt-7 pb-1.5 px-1 flex flex-col items-center justify-end text-center border border-white/25 overflow-visible active:scale-95 transition-transform duration-150`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
                >
                  <span className="absolute -right-4 -top-4 w-16 h-16 rounded-full bg-white/20" />
                  <span className="absolute -left-5 bottom-0 w-14 h-14 rounded-full bg-white/12" />
                </span>
                <img
                  src={item.img}
                  alt={item.label}
                  className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 w-[54px] h-[54px] object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105"
                  draggable={false}
                />
                <span className="relative z-10 text-[10px] sm:text-[11px] font-bold text-white leading-tight tracking-tight drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)] whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            ))}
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
                        RTP <span className="text-violet-300 font-semibold">{game.rtp}</span>
                      </div>
                    </div>

                    <div className="w-[70px] h-[70px] rounded-lg overflow-hidden bg-[#151320] border border-white/[0.1] shadow-inner flex-shrink-0">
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

        {/* Flagship WinGo Trading Deck */}
        {showWingoHub && (
          <div id="wingo-hub-section" className="space-y-2.5">
            <button
              type="button"
              aria-expanded={wingoExpanded}
              onClick={() => setWingoExpanded((prev) => !prev)}
              className={`group relative overflow-hidden w-full rounded-2xl p-4 min-h-[112px] text-left dw-glass-accent classy-card-hover flex items-center justify-between gap-3 active:scale-[0.985] ${
                wingoExpanded ? 'border-violet-400/70' : ''
              }`}
            >
              <div className="min-w-0 flex-1 space-y-2 relative z-10">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg dw-btn-primary text-white flex items-center justify-center flex-shrink-0">
                    <ChevronRight
                      className={`w-4 h-4 stroke-[2.5] transition-transform duration-200 ${
                        wingoExpanded ? 'rotate-90' : ''
                      }`}
                    />
                  </span>
                  <span className="text-[11px] font-medium text-violet-200/90">
                    {LOTTERY_TILES.length} live markets · instant settle
                  </span>
                </div>

                <div>
                  <div className="font-bold font-display text-[21px] tracking-tight text-white leading-none">
                    WinGo Trading
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-1.5 truncate">
                    WinGo · Deshi WinGo · Deshi K3 · Deshi 5D
                  </div>
                </div>
              </div>

              <div className="relative z-10 w-[76px] h-[88px] rounded-xl overflow-hidden border border-violet-300/30 shadow-[0_10px_24px_rgba(0,0,0,0.65)] bg-[#8B0D18] flex-shrink-0">
                <img
                  src={TileWingoImg}
                  alt="WinGo Trading"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center block transition-transform duration-200 group-hover:scale-105"
                  draggable={false}
                />
              </div>
            </button>

            {wingoExpanded && (
              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                {LOTTERY_TILES.map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={tile.onClick}
                    className="dw-glass-card rounded-xl p-3 hover:border-violet-500/45 active:scale-[0.98] transition-colors flex items-center gap-2.5 text-left"
                  >
                    <div className="flex-shrink-0 w-10 h-10 rounded-lg overflow-hidden bg-[#151320] flex items-center justify-center">
                      {tile.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-white truncate">{tile.label}</div>
                      <div className="text-[10px] text-zinc-400 truncate mt-0.5">{tile.meta}</div>
                    </div>
                  </button>
                ))}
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
                className="group dw-cat-card-animated dw-cat-sheen relative rounded-2xl overflow-hidden min-h-[168px] text-left bg-[#07060C] border border-purple-500/30 flex flex-col justify-end p-0"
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
                  className="absolute inset-0 bg-gradient-to-t from-[#040309] via-[#06040D]/55 to-purple-950/10 pointer-events-none"
                />
                <div className="relative z-10 w-full px-3.5 py-3 bg-gradient-to-t from-[#05030C]/95 via-[#070412]/80 to-transparent border-t border-white/[0.06] backdrop-blur-[2px] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-extrabold font-display text-[17px] tracking-[0.04em] uppercase text-white truncate leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                      {cat.title}
                    </div>
                    <div className="text-[11px] font-medium text-violet-200/85 truncate mt-0.5 tracking-tight">
                      {cat.sub}
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#E11D48] via-[#DC2626] to-[#991B1B] border border-fuchsia-300/45 text-white shadow-[0_0_16px_rgba(220,38,38,0.55)] group-hover:scale-110 flex items-center justify-center flex-shrink-0 transition-transform">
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
            className="group relative overflow-hidden w-full rounded-2xl p-4 min-h-[116px] text-left dw-glass-card hover:border-violet-500/45 cursor-pointer active:scale-[0.985] classy-card-hover flex items-center justify-between gap-3"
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
            <div className="relative z-10 w-[78px] h-[78px] rounded-xl overflow-hidden border border-white/[0.14] shadow-[0_8px_20px_rgba(0,0,0,0.6)] bg-[#151320] flex-shrink-0">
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
                <Gamepad2 className="w-4 h-4 text-violet-400" />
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
                  <div className="relative h-24 rounded-lg bg-[#14141D] overflow-hidden flex items-center justify-center">
                    {g.imageUrl ? (
                      <img src={g.imageUrl} alt={g.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <Gamepad2 className="w-7 h-7 text-violet-400" />
                    )}
                    {g.badge && (
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-violet-600 text-white text-[9px] font-bold uppercase">
                        {g.badge}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-white truncate">{g.title}</div>
                      <div className="text-[10px] text-zinc-500">{g.category}</div>
                    </div>
                    <span className="text-[11px] font-semibold text-violet-400">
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
            <div className="bg-[#090811]/95 border-b border-white/[0.08] px-4 py-3 text-white flex items-center justify-between">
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
