import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import { AppProvider, useApp, PUBLIC_UNAUTH_TABS, getLocalDateStr, isAdminPhoneOwner } from './context/AppContext';
import { Toast } from './components/Toast';
import { BottomNav } from './components/BottomNav';
import { LanguageModal } from './components/LanguageModal';
import { PageSkeleton } from './components/PageSkeleton';
import { NotificationModal } from './components/NotificationModal';
import { AddToDesktopModal } from './components/AddToDesktop';
import { AnnouncementModal } from './components/AnnouncementModal';
import { Ewi777Logo } from './components/BrandLogos';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { ForgotPassword } from './pages/ForgotPassword';
import { LiveChat } from './pages/LiveChat';
import { WelcomeLanding } from './components/WelcomeLanding';
import { TopNotificationBanner } from './components/TopNotificationBanner';
import { FloatingRefreshDrawer } from './components/FloatingRefreshDrawer';
import { RechargeRequiredToast, triggerRechargeRequiredToast } from './components/RechargeRequiredToast';
import { WithdrawalReturnedModal } from './components/WithdrawalStatusModals';
import { WithdrawRequest } from './types';

const DEPOSIT_GATED_GAME_TABS = new Set([
  'wingo',
  'ewi-wingo',
  'k3',
  '5d',
  'aviator',
  'aviator-plane',
  'luckyjet',
  'plane',
  'mines',
  'coinflip',
  'ludo',
  'slots',
  'casino',
  'gold-market',
  'binary',
  'binary-market',
  'trade'
]);

const CHUNK_ERR_RE =
  /Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    const maxRetries = 2;
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await loader();
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err || '');
        if (!CHUNK_ERR_RE.test(msg) || attempt >= maxRetries) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
      }
    }

    const finalMsg = lastError instanceof Error ? lastError.message : String(lastError || '');
    if (CHUNK_ERR_RE.test(finalMsg) && typeof window !== 'undefined') {
      try {
        const lastReload = Number(sessionStorage.getItem('ewi_chunk_reload_at') || 0);
        if (Date.now() - lastReload > 15000) {
          sessionStorage.setItem('ewi_chunk_reload_at', String(Date.now()));
          window.location.reload();
          return await new Promise<{ default: T }>(() => {});
        }
      } catch {}
    }

    throw lastError;
  });
}

const Activity = lazyWithRetry(() => import('./pages/Activity').then((m) => ({ default: m.Activity })));
const Promotion = lazyWithRetry(() => import('./pages/Promotion').then((m) => ({ default: m.Promotion })));
const PartnerRewards = lazyWithRetry(() => import('./pages/PromotionPages').then((m) => ({ default: m.PartnerRewards })));
const SubordinateData = lazyWithRetry(() => import('./pages/PromotionPages').then((m) => ({ default: m.SubordinateData })));
const CommissionDetail = lazyWithRetry(() => import('./pages/PromotionPages').then((m) => ({ default: m.CommissionDetail })));
const AgentLineService = lazyWithRetry(() => import('./pages/PromotionPages').then((m) => ({ default: m.AgentLineService })));
const RebateRatio = lazyWithRetry(() => import('./pages/PromotionPages').then((m) => ({ default: m.RebateRatio })));
const InvitationRecords = lazyWithRetry(() => import('./pages/PromotionPages').then((m) => ({ default: m.InvitationRecords })));
const Wallet = lazyWithRetry(() => import('./pages/Wallet').then((m) => ({ default: m.Wallet })));
const Withdraw = lazyWithRetry(() => import('./pages/Withdraw').then((m) => ({ default: m.Withdraw })));
const Account = lazyWithRetry(() => import('./pages/Account').then((m) => ({ default: m.Account })));
const Register = lazyWithRetry(() => import('./pages/Register').then((m) => ({ default: m.Register })));
const WinGo = lazyWithRetry(() => import('./pages/WinGo').then((m) => ({ default: m.WinGo })));
const Deposit = lazyWithRetry(() => import('./pages/Deposit').then((m) => ({ default: m.Deposit })));
const Safe = lazyWithRetry(() => import('./pages/Safe').then((m) => ({ default: m.Safe })));
const Vip = lazyWithRetry(() => import('./pages/Vip').then((m) => ({ default: m.Vip })));
const TransactionHistory = lazyWithRetry(() => import('./pages/TransactionHistory').then((m) => ({ default: m.TransactionHistory })));
const CustomerService = lazyWithRetry(() => import('./pages/CustomerService').then((m) => ({ default: m.CustomerService })));
const UsdtCheckout = lazyWithRetry(() => import('./pages/UsdtCheckout').then((m) => ({ default: m.UsdtCheckout })));
const MobilePayCheckout = lazyWithRetry(() => import('./pages/MobilePayCheckout').then((m) => ({ default: m.MobilePayCheckout })));
const Admin = lazyWithRetry(() => import('./pages/Admin').then((m) => ({ default: m.Admin })));
const BinaryMarket = lazyWithRetry(() => import('./pages/BinaryMarket').then((m) => ({ default: m.BinaryMarket })));
const AviatorPlane = lazyWithRetry(() => import('./pages/AviatorPlane').then((m) => ({ default: m.AviatorPlane })));
const LuckyJetGame = lazyWithRetry(() => import('./pages/LuckyJetGame').then((m) => ({ default: m.LuckyJetGame })));
const CoinFlipGame = lazyWithRetry(() => import('./pages/CoinFlipGame').then((m) => ({ default: m.CoinFlipGame })));
const Salary = lazyWithRetry(() => import('./pages/Salary').then((m) => ({ default: m.Salary })));
const Gifts = lazyWithRetry(() => import('./pages/Gifts').then((m) => ({ default: m.Gifts })));
const Attendance = lazyWithRetry(() => import('./pages/Attendance').then((m) => ({ default: m.Attendance })));
const ChangeNickname = lazyWithRetry(() => import('./pages/ChangeNickname').then((m) => ({ default: m.ChangeNickname })));
const ChangeLoginPassword = lazyWithRetry(() => import('./pages/ChangeLoginPassword').then((m) => ({ default: m.ChangeLoginPassword })));
const LanguagePage = lazyWithRetry(() => import('./pages/LanguagePage').then((m) => ({ default: m.LanguagePage })));
const MinesGame = lazyWithRetry(() => import('./pages/MinesGame').then((m) => ({ default: m.MinesGame })));
const ActivityAward = lazyWithRetry(() => import('./pages/ActivityAward').then((m) => ({ default: m.ActivityAward })));
const BettingRebate = lazyWithRetry(() => import('./pages/BettingRebate').then((m) => ({ default: m.BettingRebate })));
const SuperJackpot = lazyWithRetry(() => import('./pages/SuperJackpot').then((m) => ({ default: m.SuperJackpot })));
const FirstGift = lazyWithRetry(() => import('./pages/FirstGift').then((m) => ({ default: m.FirstGift })));
const K3Game = lazyWithRetry(() => import('./pages/K3Game').then((m) => ({ default: m.K3Game })));
const D5Game = lazyWithRetry(() => import('./pages/D5Game').then((m) => ({ default: m.D5Game })));
const GameStatistics = lazyWithRetry(() => import('./pages/GameStatistics').then((m) => ({ default: m.GameStatistics })));
const GameHistory = lazyWithRetry(() => import('./pages/GameHistory').then((m) => ({ default: m.GameHistory })));
const EwiWinGo = lazyWithRetry(() => import('./pages/EwiWinGo').then((m) => ({ default: m.EwiWinGo })));
const AllCharts = lazyWithRetry(() => import('./pages/AllCharts').then((m) => ({ default: m.AllCharts })));
const PlaneGame = lazyWithRetry(() => import('./pages/PlaneGame').then((m) => ({ default: m.PlaneGame })));
const CasinoLobby = lazyWithRetry(() => import('./pages/CasinoLobby').then((m) => ({ default: m.CasinoLobby })));
const SlotsLobby = lazyWithRetry(() => import('./pages/SlotsLobby').then((m) => ({ default: m.SlotsLobby })));
const LudoGame = lazyWithRetry(() => import('./pages/LudoGame').then((m) => ({ default: m.LudoGame })));
const MentorPanel = lazyWithRetry(() => import('./pages/MentorPanel').then((m) => ({ default: m.MentorPanel })));
const PrivacyAndRisk = lazyWithRetry(() => import('./pages/PrivacyAndRisk').then((m) => ({ default: m.PrivacyAndRisk })));
import { ExtraFirstDepositModal } from './components/AccountIcons';
import { WinGoResultPopupModal } from './components/WinGoAssets';
import { CustomerServiceLogo } from './components/BrandLogos';
import { Wrench, ShieldCheck, Ban, PowerOff, LogOut, Headphones, LockKeyhole, RefreshCw } from 'lucide-react';

export const ADMIN_ACCESS_ROUTE = '/admin-ewi777-panel-009';
export const MENTOR_ACCESS_ROUTE = '/mentor-ewi777-panel';

const isLegacyAdminPath = (): boolean => {
  if (typeof window === 'undefined') return false;
  const p = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const h = window.location.hash.replace(/^#+/, '').split('?')[0].replace(/\/+$/, '').toLowerCase();
  return p === '/admin' || h === '/admin' || h === 'admin';
};

export const isAuthorizedAdminRoute = (): boolean => {
  if (typeof window === 'undefined') return false;
  const p = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const h = window.location.hash.replace(/^#+/, '').split('?')[0].replace(/\/+$/, '').toLowerCase();
  return p === ADMIN_ACCESS_ROUTE || h === ADMIN_ACCESS_ROUTE || h === 'admin-ewi777-panel-009';
};

export const isAuthorizedMentorRoute = (): boolean => {
  if (typeof window === 'undefined') return false;
  const p = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const h = window.location.hash.replace(/^#+/, '').split('?')[0].replace(/\/+$/, '').toLowerCase();
  return (
    p === MENTOR_ACCESS_ROUTE ||
    p.startsWith(`${MENTOR_ACCESS_ROUTE}/`) ||
    p === '/mentor-ewi-panel-009' ||
    p.startsWith('/mentor-ewi-panel-009/') ||
    h === MENTOR_ACCESS_ROUTE ||
    h === 'mentor-ewi777-panel' ||
    h.startsWith(`${MENTOR_ACCESS_ROUTE}/`) ||
    h.startsWith('mentor-ewi777-panel/') ||
    h === '/mentor-ewi-panel-009' ||
    h === 'mentor-ewi-panel-009' ||
    h.startsWith('/mentor-ewi-panel-009/') ||
    h.startsWith('mentor-ewi-panel-009/')
  );
};

const MainApp: React.FC = () => {
  const {
    user,
    depositRequests,
    logout,
    activeTab,
    setActiveTab,
    isNavigating,
    adminSettings,
    wingoResultPopup,
    clearWingoResultPopup,
    setFirstDepositModalOpen,
    visitorIpInfo,
    refreshUserLockStatus,
    withdrawRequests
  } = useApp();
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [returnedWithdrawPopup, setReturnedWithdrawPopup] = useState<WithdrawRequest | null>(null);
  const lastMainTabRef = useRef<string>('');
  const prevWithdrawStatusRef = useRef<Map<string, string>>(new Map());
  const seenReturnedUserRef = useRef<string>('');

  // Enforce deposit-required gate even on direct hash URL entry or page reload
  useEffect(() => {
    if (!user.isLoggedIn) return;
    if (!DEPOSIT_GATED_GAME_TABS.has(activeTab)) return;
    if (isAdminPhoneOwner(user) || user.role === 'ADMIN' || user.isMentor) return;
    const normPhone = String(user.phone || '').replace(/\D/g, '').slice(-10);
    const hasApprovedDep = depositRequests.some((d) => {
      if (d.status !== 'approved') return false;
      const dPhone = String(d.userPhone || d.senderNumber || '').replace(/\D/g, '').slice(-10);
      return (
        d.userId === user.id ||
        (user.uid && d.userId === user.uid) ||
        (normPhone.length >= 6 && dPhone === normPhone)
      );
    });
    if (Number(user.totalDeposited || 0) <= 0 && !hasApprovedDep) {
      triggerRechargeRequiredToast();
      setActiveTab('home', '#/');
    }
  }, [activeTab, user, depositRequests, setActiveTab]);

  // Redirect legacy #/sports route directly to #/ludo
  useEffect(() => {
    if (activeTab === 'sports') {
      setActiveTab('ludo', '#/ludo');
    }
  }, [activeTab, setActiveTab]);

  // Detect returned/rejected withdrawals once per order and display WithdrawalReturnedModal
  useEffect(() => {
    if (!user.isLoggedIn || !user.id) {
      seenReturnedUserRef.current = '';
      prevWithdrawStatusRef.current.clear();
      setReturnedWithdrawPopup(null);
      return;
    }

    const storageKey = `ewi777_seen_returned_wd_${user.id}`;
    const readSeenSet = (): Set<string> => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) return new Set(arr.filter((x) => typeof x === 'string'));
        }
      } catch {}
      return new Set<string>();
    };

    const userWds = withdrawRequests.filter((w) => w.userId === user.id);
    const seenSet = readSeenSet();

    // First mount for this user: avoid flooding very old historical rejections,
    // only pop the latest recent rejection (within 24h) if unseen
    if (seenReturnedUserRef.current !== user.id) {
      seenReturnedUserRef.current = user.id;
      const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
      const rejectedWds = userWds.filter((w) => w.status === 'rejected');
      let candidateToShow: WithdrawRequest | null = null;
      rejectedWds.forEach((w) => {
        const wdTs = Number(w.rejectedAtMs || w.createdAtMs || 0);
        const isRecent = wdTs >= cutoffMs;
        if (!seenSet.has(w.id)) {
          if (isRecent && !candidateToShow) {
            candidateToShow = w;
          } else {
            seenSet.add(w.id);
          }
        }
      });
      try {
        localStorage.setItem(storageKey, JSON.stringify(Array.from(seenSet).slice(-100)));
      } catch {}
      const nextMap = new Map<string, string>();
      userWds.forEach((w) => nextMap.set(w.id, w.status));
      prevWithdrawStatusRef.current = nextMap;
      if (candidateToShow) {
        setReturnedWithdrawPopup(candidateToShow);
      }
      return;
    }

    // Live updates while logged in: detect transition to rejected or newly received unseen rejection
    let newlyReturned: WithdrawRequest | null = null;
    const nextMap = new Map<string, string>();
    for (const w of userWds) {
      const prevSt = prevWithdrawStatusRef.current.get(w.id);
      nextMap.set(w.id, w.status);
      if (w.status === 'rejected' && !seenSet.has(w.id)) {
        const transitionedLive = prevSt === 'pending' || prevSt === 'processing';
        const recentRej = Number(w.rejectedAtMs || w.createdAtMs || 0) >= Date.now() - 24 * 60 * 60 * 1000;
        if ((transitionedLive || recentRej) && !newlyReturned) {
          newlyReturned = w;
        }
      }
    }
    prevWithdrawStatusRef.current = nextMap;
    if (newlyReturned) {
      setReturnedWithdrawPopup(newlyReturned);
    }
  }, [withdrawRequests, user.isLoggedIn, user.id]);

  const acknowledgeReturnedWithdraw = (wd: WithdrawRequest | null) => {
    if (wd && user.id) {
      const storageKey = `ewi777_seen_returned_wd_${user.id}`;
      try {
        const raw = localStorage.getItem(storageKey);
        const arr = raw ? JSON.parse(raw) : [];
        const set = new Set<string>(Array.isArray(arr) ? arr : []);
        set.add(wd.id);
        localStorage.setItem(storageKey, JSON.stringify(Array.from(set).slice(-100)));
      } catch {}
    }
    setReturnedWithdrawPopup(null);
  };

  // Draggable Customer Service Floating Icon state
  const [csPos, setCsPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? Math.max(12, Math.min(window.innerWidth - 68, (window.innerWidth + Math.min(window.innerWidth, 448)) / 2 - 68)) : 310,
    y: typeof window !== 'undefined' ? Math.max(80, window.innerHeight - 152) : 540
  }));
  const csDragRef = React.useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const handleCsPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    csDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: csPos.x,
      origY: csPos.y,
      moved: false
    };
  };

  const handleCsPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = csDragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 6) {
      drag.moved = true;
    }
    const maxX = Math.max(12, window.innerWidth - 62);
    const maxY = Math.max(60, window.innerHeight - 76);
    setCsPos({
      x: Math.max(8, Math.min(maxX, drag.origX + dx)),
      y: Math.max(56, Math.min(maxY, drag.origY + dy))
    });
  };

  const handleCsPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = csDragRef.current;
    csDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    if (!drag?.moved) {
      setActiveTab('customer-service');
      window.location.hash = '#/customer-service';
    }
  };

  // Block Ctrl+U / Cmd+Option+U view-source shortcut globally
  useEffect(() => {
    const blockViewSource = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'u') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockViewSource, true);
    return () => window.removeEventListener('keydown', blockViewSource, true);
  }, []);

  // Direct secret route #/admin-ewi777-panel-009 opens Admin Login & Panel directly; legacy /admin remains gated
  useEffect(() => {
    const canOpenLegacyAdmin = isAdminPhoneOwner(user);
    const validateAdminRoute = () => {
      if (isLegacyAdminPath()) {
        if (window.location.pathname.toLowerCase() === '/admin') {
          window.history.replaceState(null, '', '/');
        }
        if (canOpenLegacyAdmin) {
          window.location.hash = `#${ADMIN_ACCESS_ROUTE}`;
          setActiveTab('admin');
          return;
        }
        const targetTab = user.isLoggedIn ? 'home' : 'login';
        window.location.hash = targetTab === 'home' ? '#/' : '#/login';
        setActiveTab(targetTab);
        return;
      }
      if (isAuthorizedAdminRoute()) {
        if (window.location.hash !== `#${ADMIN_ACCESS_ROUTE}`) {
          window.location.hash = `#${ADMIN_ACCESS_ROUTE}`;
        }
        setActiveTab('admin');
      }
      if (isAuthorizedMentorRoute()) {
        const cleanH = window.location.hash.toLowerCase();
        if (!cleanH.includes('mentor-ewi777-panel') && !cleanH.includes('mentor-ewi-panel-009')) {
          window.location.hash = `#${MENTOR_ACCESS_ROUTE}`;
        }
      }
    };
    validateAdminRoute();
    window.addEventListener('hashchange', validateAdminRoute);
    window.addEventListener('popstate', validateAdminRoute);
    return () => {
      window.removeEventListener('hashchange', validateAdminRoute);
      window.removeEventListener('popstate', validateAdminRoute);
    };
  }, [user, setActiveTab]);

  // Trigger Extra First Deposit bonus popup ONLY AFTER user's first deposit is completed and NO tier claimed yet
  useEffect(() => {
    if (!user.isLoggedIn) {
      lastMainTabRef.current = '';
      setFirstDepositModalOpen(false);
      return;
    }

    const curDep = Number(user.totalDeposited) || 0;
    const hasCompletedAnyDeposit =
      curDep > 0 ||
      depositRequests.some((d) => d.userId === user.id && d.status === 'approved');

    const claimedMap = user.claimedFirstDepositTiers || {};
    const hasClaimedAnyTier = Object.values(claimedMap).some(Boolean);

    if (!hasCompletedAnyDeposit || hasClaimedAnyTier) {
      setFirstDepositModalOpen(false);
      return;
    }

    const MAIN_TABS = ['home', 'salary', 'activity', 'promotion', 'wallet', 'account'];
    if (MAIN_TABS.includes(activeTab) && lastMainTabRef.current !== activeTab) {
      lastMainTabRef.current = activeTab;
      const hiddenToday = localStorage.getItem('ewi777_fd_hide_date') === getLocalDateStr();
      if (!hiddenToday) {
        setFirstDepositModalOpen(true);
      }
    }
  }, [
    user.isLoggedIn,
    user.id,
    user.totalDeposited,
    user.claimedFirstDepositTiers,
    depositRequests,
    activeTab,
    setFirstDepositModalOpen
  ]);

  const isAuthBlocked = !user.isLoggedIn && !PUBLIC_UNAUTH_TABS.has(activeTab);

  const renderCurrentView = () => {
    if (!user.isLoggedIn && activeTab === 'home') {
      return <WelcomeLanding onOpenLanguage={() => setShowLanguageModal(true)} />;
    }
    if (isAuthBlocked) {
      return <Login onOpenLanguage={() => setShowLanguageModal(true)} />;
    }
    switch (activeTab) {
      case 'home':
        return <Home onOpenLanguage={() => setShowLanguageModal(true)} />;
      case 'casino':
        return <CasinoLobby />;
      case 'slots':
        return <SlotsLobby />;
      case 'activity':
        return <Activity />;
      case 'promotion':
        return <Promotion />;
      case 'partners-reward':
        return <PartnerRewards />;
      case 'subordinate-data':
        return <SubordinateData />;
      case 'commission-detail':
      case 'commission-detai':
        return <CommissionDetail />;
      case 'agent-line-customer-service':
      case 'agent-line-service':
        return <AgentLineService />;
      case 'rebate-ratio':
        return <RebateRatio />;
      case 'invitation-records':
        return <InvitationRecords />;
      case 'wallet':
        return <Wallet />;
      case 'withdraw':
        return <Withdraw />;
      case 'account':
        return <Account onOpenLanguage={() => setShowLanguageModal(true)} />;
      case 'login':
        return <Login onOpenLanguage={() => setShowLanguageModal(true)} />;
      case 'register':
      case 'registration':
        return <Register onOpenLanguage={() => setShowLanguageModal(true)} />;
      case 'forgot-password':
        return <ForgotPassword onOpenLanguage={() => setShowLanguageModal(true)} />;
      case 'wingo':
        return <WinGo />;
      case 'deposit':
        return <Deposit />;
      case 'safe':
        return <Safe />;
      case 'vip':
        return <Vip />;
      case 'transaction-history':
        return <TransactionHistory />;
      case 'customer-service':
        return <CustomerService />;
      case 'live-chat':
        return <LiveChat />;
      case 'usdt-checkout':
        return <UsdtCheckout />;
      case 'pay-checkout':
        return <MobilePayCheckout />;
      case 'admin':
        return isAuthorizedAdminRoute() ? (
          <Admin />
        ) : user.isLoggedIn ? (
          <Home onOpenLanguage={() => setShowLanguageModal(true)} />
        ) : (
          <Login onOpenLanguage={() => setShowLanguageModal(true)} />
        );
      case 'mentor':
        return <MentorPanel />;
      case 'ludo':
      case 'sports':
        return <LudoGame />;
      case 'gold-market':
        return <BinaryMarket initialMarketMode="gold" />;
      case 'binary':
      case 'binary-market':
      case 'trade':
        return <BinaryMarket initialMarketMode="binary" />;
      case 'aviator':
      case 'aviator-plane':
        return <AviatorPlane />;
      case 'luckyjet':
        return <LuckyJetGame />;
      case 'plane':
        return <PlaneGame />;
      case 'coinflip':
        return <CoinFlipGame />;
      case 'salary':
        return <Salary />;
      case 'gifts':
        return <Gifts />;
      case 'attendence':
      case 'attendance':
        return <Attendance />;
      case 'change-nickname':
        return <ChangeNickname />;
      case 'change-login-password':
        return <ChangeLoginPassword />;
      case 'language':
        return <LanguagePage />;
      case 'privacy-&-risk':
        return <PrivacyAndRisk />;
      case 'mines':
        return <MinesGame />;
      case 'activity-award':
        return <ActivityAward />;
      case 'betting-rebate':
        return <BettingRebate />;
      case 'super-jackpot':
        return <SuperJackpot />;
      case 'first-gift':
        return <FirstGift />;
      case 'k3':
        return <K3Game />;
      case '5d':
        return <D5Game />;
      case 'ewi-wingo':
        return <EwiWinGo />;
      case 'all-chart':
        return <AllCharts />;
      case 'game-statistics':
        return <GameStatistics />;
      case 'game-history':
        return <GameHistory />;
      default:
        return <Home onOpenLanguage={() => setShowLanguageModal(true)} />;
    }
  };

  if (activeTab === 'admin' && isAuthorizedAdminRoute()) {
    return (
      <div className="min-h-screen w-full bg-[#050507] text-zinc-100 selection:bg-cyan-500 selection:text-white">
        {isNavigating ? (
          <PageSkeleton />
        ) : (
          <Suspense fallback={<PageSkeleton />}>
            <Admin />
          </Suspense>
        )}
        <Toast />
      </div>
    );
  }

  if (activeTab === 'mentor' || isAuthorizedMentorRoute()) {
    return (
      <div className="min-h-screen w-full bg-[#050507] text-zinc-100 selection:bg-cyan-500 selection:text-white">
        {isNavigating ? (
          <PageSkeleton />
        ) : (
          <Suspense fallback={<PageSkeleton />}>
            <MentorPanel />
          </Suspense>
        )}
        <Toast />
      </div>
    );
  }

  const isGuestWelcome = activeTab === 'home' && !user.isLoggedIn;
  const showBottomNav =
    !isGuestWelcome &&
    [
      'home',
      'all-chart',
      'salary',
      'activity',
      'promotion',
      'wallet',
      'account'
    ].includes(activeTab);

  const isAdminAllowedAccess = isAuthorizedAdminRoute();
  const isAdminBypass = isAdminPhoneOwner(user) || isAdminAllowedAccess;
  const isSiteOff = adminSettings.siteEnabled === false && !isAdminBypass;
  const isGlobalMaintenance = Boolean(adminSettings.maintenanceMode) && !isAdminBypass;
  const isIpBanned = Boolean(visitorIpInfo?.isBannedIp && !isAdminBypass);
  const isUserBanned = Boolean(user.isLoggedIn && user.isBanned);
  const isUserLocked = Boolean(user.isLoggedIn && user.isLocked && !isAdminBypass);

  if (isIpBanned) {
    return (
      <div className="min-h-screen bg-[#050507] flex flex-col items-center justify-center p-6 text-center text-zinc-100">
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-rose-600 to-red-700 text-white flex items-center justify-center shadow-lg mb-5">
          <Ban className="w-10 h-10" />
        </div>
        <h1 className="text-xl font-black text-zinc-100 mb-2">Access Restricted (IP Blocked)</h1>
        <p className="text-xs font-semibold text-rose-400 bg-rose-500/12 border border-rose-500/30 px-3 py-1.5 rounded-xl mb-3">
          IP: {visitorIpInfo.ip || 'Detected'}
        </p>
        <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
          Your network IP has been restricted from accessing Deshi Win by the platform security administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex justify-center bg-[#000000] selection:bg-violet-600 selection:text-white">
      {/* Mobile Frame Container (Pure Stealth Black & Royal Amethyst) */}
      <div className="w-full max-w-md min-h-screen bg-[#050507] text-zinc-100 flex flex-col relative border-x border-white/[0.06] overflow-x-hidden">
        {isSiteOff ? (
          <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#050507] to-[#110C1E]">
            <div className="mb-5 drop-shadow-md">
              <Ewi777Logo height={56} logoUrl={adminSettings.appLogoUrl} />
            </div>
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-cyan-600 to-teal-500 text-white flex items-center justify-center shadow-lg mb-4">
              <PowerOff className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-black text-zinc-100 tracking-wide uppercase mb-2">
              SITE IS NOT COMING
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-xs mb-6">
              {adminSettings.appName || 'Deshi Win'} platform access is currently paused by the administrator. Please check back later.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-cyan-600 to-teal-500 text-white font-black text-xs shadow-md active:scale-95"
            >
              Refresh Status
            </button>
          </div>
        ) : isGlobalMaintenance ? (
          <div className="min-h-screen flex flex-col items-center justify-center p-5 bg-gradient-to-b from-[#050507] via-[#0A0A10]/60 to-[#110C1E]">
            <div className="mb-5 drop-shadow-md">
              <Ewi777Logo height={56} logoUrl={adminSettings.appLogoUrl} />
            </div>
            <div className="w-full max-w-sm bg-[#0D0D12] rounded-3xl border border-violet-500/20 shadow-xl overflow-hidden text-left">
              <div className="bg-gradient-to-br from-[#0C0C12] via-[#0C0C11] to-[#110E1C] px-5 pt-5 pb-4 border-b border-violet-500/20 flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-600 to-teal-500 text-white flex items-center justify-center shadow-md flex-shrink-0">
                  <Wrench className="w-7 h-7" />
                </div>
                <div>
                  <div className="text-[10.5px] font-black uppercase tracking-wider text-violet-400">
                    Scheduled Upgrade
                  </div>
                  <h1 className="text-lg font-black text-zinc-100 leading-tight">
                    {adminSettings.appName || 'Deshi Win'} Maintenance
                  </h1>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-xs text-zinc-400 font-medium leading-relaxed">
                  We are upgrading our game servers and wallet pipelines to give you faster settlements and smoother play. Access will resume shortly.
                </p>

                <div className="rounded-2xl bg-[#050507] border border-white/[0.09] divide-y divide-white/[0.08]">
                  <div className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>System Status</span>
                    </span>
                    <span className="font-black text-amber-400">Server Upgrade</span>
                  </div>
                  <div className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-400 flex items-center gap-1.5">
                      <LockKeyhole className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Funds &amp; Deposits</span>
                    </span>
                    <span className="font-black text-emerald-400">100% Safe</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#13131C] via-[#2B0F14] to-[#311016] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-transform"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Check Status</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('customer-service');
                      window.location.hash = '#/customer-service';
                    }}
                    className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-violet-500/12 border border-violet-500/28 text-violet-400 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    <span>Support</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : isUserBanned ? (
          <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#050507] to-[#1A0D14]">
            <div className="mb-5 drop-shadow-md">
              <Ewi777Logo height={52} logoUrl={adminSettings.appLogoUrl} />
            </div>
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-rose-600 to-red-700 text-white flex items-center justify-center shadow-lg mb-5">
              <Ban className="w-10 h-10" />
            </div>
            <h1 className="text-xl font-black text-zinc-100 mb-1.5">Account Suspended</h1>
            <p className="text-xs font-bold text-rose-400 bg-rose-500/20 border border-rose-500/30 px-3 py-1.5 rounded-xl mb-4 max-w-xs">
              Reason: {user.banReason || 'Restricted by Administrator'}
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-xs mb-6">
              Your account access is currently restricted by the platform administrator.
            </p>
            <div className="flex flex-col gap-2.5 w-full max-w-xs">
              <button
                onClick={() => logout()}
                className="w-full py-2.5 rounded-full bg-[#0D0D12] border border-white/[0.09] text-zinc-300 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : isUserLocked && activeTab !== 'customer-service' ? (
          <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#050507] via-[#0A0A10]/45 to-amber-50/70">
            <div className="mb-5 drop-shadow-md">
              <Ewi777Logo height={52} logoUrl={adminSettings.appLogoUrl} />
            </div>
            <div className="w-full max-w-sm bg-[#0D0D12] rounded-3xl border border-amber-500/30 shadow-xl overflow-hidden text-left">
              <div className="bg-gradient-to-br from-[#1A140B] via-[#0C0C11] to-[#1A0D14] px-5 pt-5 pb-4 border-b border-amber-500/20 flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-rose-600 text-white flex items-center justify-center shadow-md flex-shrink-0">
                  <LockKeyhole className="w-7 h-7" />
                </div>
                <div>
                  <div className="text-[10.5px] font-black uppercase tracking-wider text-rose-400">
                    Multi-Device Protection
                  </div>
                  <h1 className="text-lg font-black text-zinc-100 leading-tight">
                    Account Security Locked
                  </h1>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-xs font-bold text-rose-400 bg-rose-500/12 border border-rose-500/30 px-3.5 py-2.5 rounded-2xl leading-relaxed">
                  {user.lockReason ||
                    'Locked automatically because this ID logged in or played on two mobile devices simultaneously.'}
                </p>

                <p className="text-xs text-zinc-400 font-medium leading-relaxed">
                  Your funds remain safe. For security verification, please contact Customer Support or ask the Administrator to unlock your ID from the Admin Panel.
                </p>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      refreshUserLockStatus();
                    }}
                    className="flex-1 min-h-[44px] px-3 py-2.5 rounded-2xl bg-gradient-to-r from-[#13131C] via-[#2B0F14] to-[#311016] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-transform"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh Status</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('customer-service');
                      window.location.hash = '#/customer-service';
                    }}
                    className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-violet-500/12 border border-violet-500/28 text-violet-400 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    <span>Support</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => logout()}
                  className="w-full py-2.5 rounded-2xl bg-[#111117] border border-white/[0.09] text-zinc-300 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-white/[0.09] active:scale-98"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {isNavigating ? (
              <PageSkeleton />
            ) : (
              <Suspense fallback={<PageSkeleton />}>{renderCurrentView()}</Suspense>
            )}

            {showBottomNav && !isNavigating && <BottomNav />}

            {user.isLoggedIn &&
              activeTab !== 'customer-service' &&
              activeTab !== 'live-chat' &&
              activeTab !== 'agent-line-customer-service' &&
              activeTab !== 'usdt-checkout' &&
              activeTab !== 'pay-checkout' &&
              activeTab !== 'privacy-&-risk' &&
              activeTab !== 'login' &&
              activeTab !== 'register' &&
              activeTab !== 'registration' &&
              activeTab !== 'forgot-password' && (
                <button
                  type="button"
                  onPointerDown={handleCsPointerDown}
                  onPointerMove={handleCsPointerMove}
                  onPointerUp={handleCsPointerUp}
                  style={{ left: csPos.x, top: csPos.y, touchAction: 'none' }}
                  aria-label="Customer Service"
                  title="24/7 Customer Service (Drag to move)"
                  className="fixed z-30 w-13 h-13 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing active:scale-95 transition-transform select-none"
                >
                  <CustomerServiceLogo size={50} />
                </button>
              )}
          </>
        )}

        <FloatingRefreshDrawer />
        <RechargeRequiredToast />
        <TopNotificationBanner />
        <Toast />
        <NotificationModal />
        <AnnouncementModal />
        <AddToDesktopModal />
        <ExtraFirstDepositModal />
        <WinGoResultPopupModal popup={wingoResultPopup} onClose={clearWingoResultPopup} />
        <WithdrawalReturnedModal
          withdraw={returnedWithdrawPopup}
          onViewWallet={() => {
            acknowledgeReturnedWithdraw(returnedWithdrawPopup);
            setActiveTab('wallet', '#/wallet');
          }}
          onWithdrawAgain={() => {
            acknowledgeReturnedWithdraw(returnedWithdrawPopup);
            setActiveTab('withdraw', '#/withdraw');
          }}
          onDismiss={() => acknowledgeReturnedWithdraw(returnedWithdrawPopup)}
        />
        <LanguageModal
          isOpen={showLanguageModal}
          onClose={() => setShowLanguageModal(false)}
        />
      </div>
    </div>
  );
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; recoveryAttempts: number }
> {
  private recoveryTimer: number | null = null;

  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, recoveryAttempts: 0 };
  }

  static getDerivedStateFromError(): Partial<{ hasError: boolean }> {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('AppErrorBoundary caught error:', error);
    const msg = error instanceof Error ? error.message : String(error || '');
    const isChunkLoadErr = CHUNK_ERR_RE.test(msg);
    if (isChunkLoadErr) {
      try {
        const lastReload = Number(sessionStorage.getItem('ewi_chunk_reload_at') || 0);
        if (Date.now() - lastReload > 15000) {
          sessionStorage.setItem('ewi_chunk_reload_at', String(Date.now()));
          window.location.reload();
          return;
        }
      } catch {}
    }
    if (this.state.recoveryAttempts < 2) {
      if (this.recoveryTimer) window.clearTimeout(this.recoveryTimer);
      this.recoveryTimer = window.setTimeout(() => {
        this.setState((prev) => ({
          hasError: false,
          recoveryAttempts: prev.recoveryAttempts + 1
        }));
      }, 120);
    }
  }

  componentWillUnmount() {
    if (this.recoveryTimer) window.clearTimeout(this.recoveryTimer);
  }

  render() {
    if (this.state.hasError && this.state.recoveryAttempts < 2) {
      return <div className="min-h-screen bg-[#050507]" />;
    }
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050507] flex flex-col items-center justify-center p-6 text-center text-zinc-100 gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#14141D] to-[#2B0F14] text-white font-black text-xs shadow-md active:scale-95"
          >
            Reload App
          </button>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, recoveryAttempts: 0 });
              window.location.hash = '#/';
            }}
            className="px-6 py-2 rounded-full bg-[#0D0D12] border border-white/[0.09] text-zinc-300 font-bold text-xs active:scale-95"
          >
            Return to Home
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <MainApp />
      </AppProvider>
    </AppErrorBoundary>
  );
}
