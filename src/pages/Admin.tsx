import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, getLeastBetWinningNumber, normalizePhone, DEFAULT_BANNERS, isAdminPhoneOwner } from '../context/AppContext';
import {
  LayoutDashboard,
  Users,
  Gamepad2,
  Flame,
  Image as ImageIcon,
  Megaphone,
  ArrowDownCircle,
  ArrowUpCircle,
  Gift,
  Settings,
  LogOut,
  Search,
  Download,
  Plus,
  Minus,
  Edit3,
  Trash2,
  Power,
  Star,
  Code2,
  Copy,
  X,
  DollarSign,
  Sliders,
  Bell,
  Ban,
  CheckCircle2,
  XCircle,
  KeyRound,
  Lock,
  Phone,
  ShieldCheck,
  CreditCard,
  History,
  ArrowLeft,
  Layers,
  RefreshCw,
  Eye,
  EyeOff,
  Globe,
  Clock,
  ShieldAlert,
  Wifi,
  Rocket,
  UserCheck,
  Shield,
  Unlock,
  Trophy,
  Headphones,
  MessageSquare,
  Send,
  TicketCheck,
  PhoneCall,
  Calendar,
  Wrench,
  Dices,
  Zap,
  BarChart3,
  TrendingUp,
  Sparkles
} from 'lucide-react';
import { Ewi777Logo } from '../components/BrandLogos';
import { resolveGamePosterImage } from '../components/DashboardArtwork';
import { ImageInputField } from '../components/ImageInputField';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import {
  getNextBinaryCandlePreview,
  formatOffsetLabel,
  getEwiWingoPeriodInfo,
  getSyncedEwiWingoHistory,
  getEwiWingoNumberMeta,
  getSyncedK3Dice,
  getSyncedD5Digits
} from '../utils/syncedMarkets';
import { computeDailyIssueInfo } from '../utils/lotteryApi';
import { apiUrl } from '../utils/phoneAndApi';
import { BINARY_MARKET_MAP } from '../constants/markets';
import { saveUserToFirebase, updateUserInFirebase, deleteUserFromFirebase } from '../lib/firebase';

function getDateKeyWithOffset(ms: number, offsetMinutes = 360): string {
  const d = new Date(ms + offsetMinutes * 60 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
import {
  ActiveAdminSession,
  D5Mode,
  EwiWingoMode,
  GameItem,
  GiftCodeItem,
  K3Mode,
  MarketControlMode,
  MinesPatternMode,
  PaymentGatewaySlot,
  SupportCategory,
  SupportMessage,
  UsdtBindRequest,
  EwalletModifyRequest,
  User,
  WinGoBet,
  WinGoMode
} from '../types';

type AdminNavTab =
  | 'dashboard'
  | 'users'
  | 'user_directory'
  | 'leaders'
  | 'agents'
  | 'same_ip'
  | 'games'
  | 'wingo'
  | 'banners'
  | 'broadcast'
  | 'deposits'
  | 'withdraws'
  | 'support'
  | 'giftcodes'
  | 'access_logs'
  | 'mentors'
  | 'demo'
  | 'settings';

const ADMIN_SUPPORT_CAT_META: Record<SupportCategory, { label: string; cls: string }> = {
  salary: { label: 'Salary', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  deposit_problem: { label: 'Deposit', cls: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
  withdraw_problem: { label: 'Withdraw', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  usdt_kyc: { label: 'USDT/KYC', cls: 'bg-purple-100 text-purple-800 border-purple-200' },
  account_password: { label: 'Account', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  general: { label: 'General', cls: 'bg-slate-100 text-slate-700 border-slate-200' }
};

function inferAdminSupportCategory(input: { category?: SupportCategory; topic?: string; text?: string }): SupportCategory {
  if (input.category && ADMIN_SUPPORT_CAT_META[input.category]) return input.category;
  if (input.topic === 'salary_inquiry' || input.topic === 'agent_consultation') return 'salary';
  if (input.topic === 'deposit_not_received') return 'deposit_problem';
  if (input.topic === 'withdrawal_problem') return 'withdraw_problem';
  if (input.topic === 'add_usdt') return 'usdt_kyc';
  if (input.topic === 'change_login_password') return 'account_password';
  const s = (input.text || '').toLowerCase();
  if (/(salary|বেতন|স্যালারি|commission|refer|agent|টিম)/i.test(s)) return 'salary';
  if (/(deposit|trx|txid|bkash|nagad|রিচার্জ|ডিপোজিট)/i.test(s)) return 'deposit_problem';
  if (/(withdraw|payout|উইথড্র|টাকা আসে)/i.test(s)) return 'withdraw_problem';
  if (/(usdt|binance|trc20|kyc|nid)/i.test(s)) return 'usdt_kyc';
  if (/(password|login|otp|পাসওয়ার্ড)/i.test(s)) return 'account_password';
  return 'general';
}

function formatElapsedDuration(enteredAtMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - (Number(enteredAtMs) || nowMs)) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins < 60) return `${mins}m ${secs}s ago`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) return `${hrs}h ${remMins}m ago`;
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  return `${days}d ${remHrs}h ago`;
}

function formatStaySeconds(staySeconds?: number, lastSeenAtMs?: number, enteredAtMs?: number): string {
  const derived =
    typeof staySeconds === 'number' && staySeconds >= 0
      ? Math.round(staySeconds)
      : lastSeenAtMs && enteredAtMs
      ? Math.max(0, Math.round((lastSeenAtMs - enteredAtMs) / 1000))
      : 0;
  if (derived < 60) return `${derived}s`;
  const mins = Math.floor(derived / 60);
  const secs = derived % 60;
  if (mins < 60) return `${mins}m ${secs}s`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m`;
}

const AdminLiveClock: React.FC<{ mode: 'datetime' | 'time' }> = React.memo(({ mode }) => {
  const [label, setLabel] = useState(() =>
    mode === 'datetime' ? new Date().toLocaleString('en-GB') : new Date().toTimeString().slice(0, 8)
  );
  useEffect(() => {
    const iv = setInterval(() => {
      const d = new Date();
      setLabel(mode === 'datetime' ? d.toLocaleString('en-GB') : d.toTimeString().slice(0, 8));
    }, 1000);
    return () => clearInterval(iv);
  }, [mode]);
  return <>{label}</>;
});

export const Admin: React.FC = () => {
  const {
    user,
    adminSettings,
    isAdminLoggedIn,
    adminLogin,
    adminLogout,
    updateAdminSettings,
    depositRequests,
    withdrawRequests,
    approveDeposit,
    markDepositProcessing,
    rejectDeposit,
    updateWithdrawStatus,
    adjustRejectedWithdrawBalance,
    supportMessages,
    supportTickets,
    sendSupportMessage,
    updateSupportTicketStatus,
    allUsers,
    referrals,
    transactions,
    setUserTurnover,
    toggleUserBan,
    adminModifyUserBalance,
    holdUserBalance,
    releaseLockedBalance,
    adminUpdateUserRole,
    adminToggleUserMentor,
    adminDeleteUser,
    adminSendUserNotice,
    sendBroadcastNotice,
    deleteBroadcastNotice,
    setActiveTab,
    showToast,
    wingoMarkets,
    bets,
    globalWingoBets,
    globalLotteryBets,
    aviatorBets,
    binaryBets,
    k3Bets,
    d5Bets,
    ewiWingoBets,
    syncServerDataNow,
    marketPools,
    adminAccessLogs,
    logAdminAccessEntry,
    heartbeatAdminAccess,
    kickAdminSession,
    banIpGlobally,
    unbanIpGlobally,
    visitorIpInfo,
    sportsBets,
    usdtBindRequests,
    reviewUsdtBindRequest,
    ewalletModifyRequests,
    reviewEwalletModifyRequest,
    resetAllMembers
  } = useApp();

  // Admin Login Form (Direct 1-Step Verification + Single-Session Lock)
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [isVerifyingLogin, setIsVerifyingLogin] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [sessionConflict, setSessionConflict] = useState<ActiveAdminSession | null>(null);

  // Navigation & Scoped Clock (avoids re-rendering All Users table every 1s while scrolling)
  const [navTab, setNavTab] = useState<AdminNavTab>('dashboard');
  const adminMainScrollRef = useRef<HTMLElement | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (navTab === 'wingo' || navTab === 'access_logs') {
      const t = setInterval(() => setNowMs(Date.now()), 1000);
      return () => clearInterval(t);
    }
    const t = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(t);
  }, [navTab]);

  useEffect(() => {
    if (adminMainScrollRef.current) {
      adminMainScrollRef.current.scrollTop = 0;
    }
  }, [navTab]);

  // Automatically record every visitor IP + Entry Time + live stay duration when entering /admin-ewi777-panel-009
  useEffect(() => {
    let sid = '';
    try {
      sid = sessionStorage.getItem('ewi_admin_visit_sid') || '';
      if (!sid) {
        sid = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        sessionStorage.setItem('ewi_admin_visit_sid', sid);
      }
    } catch {
      sid = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }
    logAdminAccessEntry('visit', undefined, sid).catch(() => {});
    const hbInterval = setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        heartbeatAdminAccess(sid).catch(() => {});
      }
    }, 15000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        heartbeatAdminAccess(sid).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(hbInterval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // =================== ALL USERS & TABLE PAGINATION STATE ===================
  const ADMIN_PAGE_SIZE = 25;
  const [usersPage, setUsersPage] = useState(1);
  const [depositsPage, setDepositsPage] = useState(1);
  const [withdrawsPage, setWithdrawsPage] = useState(1);
  const [accessLogsPage, setAccessLogsPage] = useState(1);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | 'USER' | 'AGENT' | 'LEADER' | 'BANNED' | 'MULTI_IP' | 'VPN' | 'HAS_WALLET'>('ALL');
  const [sameIpModalGroup, setSameIpModalGroup] = useState<{ ip: string; users: any[] } | null>(null);
  const [reviewingEwalletId, setReviewingEwalletId] = useState<string | null>(null);
  const [controlUser, setControlUser] = useState<User | null>(null);
  const [controlModalTab, setControlModalTab] = useState<'controls' | 'logins' | 'wallets' | 'bonuses' | 'trades'>('controls');
  const [financeDateDraft, setFinanceDateDraft] = useState<string>(() =>
    getDateKeyWithOffset(Date.now(), adminSettings.timezoneOffsetMinutes ?? 360)
  );
  const [balanceModalUser, setBalanceModalUser] = useState<User | null>(null);
  const [balAction, setBalAction] = useState<'add' | 'deduct' | 'set'>('add');
  const [balAmount, setBalAmount] = useState('');
  const [balReason, setBalReason] = useState('');
  const [balLocked, setBalLocked] = useState(false);
  const [balTurnover, setBalTurnover] = useState('');
  const [txHistoryModalUser, setTxHistoryModalUser] = useState<User | null>(null);
  const [cardsModalUser, setCardsModalUser] = useState<User | null>(null);
  const [noticeModalUser, setNoticeModalUser] = useState<User | null>(null);
  const [personalNoticeText, setPersonalNoticeText] = useState('');
  const [turnoverDraft, setTurnoverDraft] = useState('');
  const [holdDraft, setHoldDraft] = useState('');
  const [releaseDraft, setReleaseDraft] = useState('');
  const [releaseTurnoverDraft, setReleaseTurnoverDraft] = useState('');
  const [releaseModalUser, setReleaseModalUser] = useState<User | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<User | null>(null);

  useEffect(() => {
    if (controlUser?.id) {
      setControlModalTab('controls');
    }
  }, [controlUser?.id]);

  // =================== GAMES MANAGEMENT STATE ===================
  const [gameSearch, setGameSearch] = useState('');
  const [htmlModalGame, setHtmlModalGame] = useState<GameItem | null>(null);
  const [editGameModal, setEditGameModal] = useState<Partial<GameItem> | null>(null);

  // =================== WINGO / DESHI WINGO / K3 / 5D ENGINE STATE ===================
  const [engineTab, setEngineTab] = useState<'wingo' | 'ewi_wingo' | 'k3' | 'd5'>('wingo');
  const [selectedWingoMode, setSelectedWingoMode] = useState<WinGoMode>('1m');
  const [selectedEwiMode, setSelectedEwiMode] = useState<EwiWingoMode>('15s');
  const [selectedK3Mode, setSelectedK3Mode] = useState<K3Mode>('1m');
  const [selectedD5Mode, setSelectedD5Mode] = useState<D5Mode>('1m');
  const [k3DicePick, setK3DicePick] = useState<[number, number, number]>([1, 5, 6]);
  const [d5DigitPick, setD5DigitPick] = useState<[number, number, number, number, number]>([1, 3, 5, 7, 9]);
  const [adminLotteryResults, setAdminLotteryResults] = useState<Record<string, any>>({});
  const [wingoSyncPath, setWingoSyncPath] = useState(adminSettings.wingoSyncPath || 'wingo');
  const [wingoPattern, setWingoPattern] = useState(adminSettings.wingoPattern || '1,2,3,4,5');
  const [showSyncDataModal, setShowSyncDataModal] = useState(false);

  useEffect(() => {
    if (!isAdminLoggedIn || navTab !== 'wingo' || engineTab === 'wingo') return;
    const key =
      engineTab === 'ewi_wingo'
        ? `ewi_wingo_${selectedEwiMode}`
        : engineTab === 'k3'
        ? `k3_${selectedK3Mode}`
        : `d5_${selectedD5Mode}`;
    let cancelled = false;
    const loadAdminResults = async () => {
      try {
        const res = await fetch(apiUrl(`/api/lottery/results?key=${encodeURIComponent(key)}`), { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json().catch(() => null);
          if (!cancelled && data && Array.isArray(data.results) && data.results.length > 0) {
            setAdminLotteryResults((prev) => ({ ...prev, [key]: data.results[0] }));
          }
        }
      } catch {}
    };
    loadAdminResults();
    const timer = setInterval(loadAdminResults, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isAdminLoggedIn, navTab, engineTab, selectedEwiMode, selectedK3Mode, selectedD5Mode]);

  // =================== BANNERS STATE ===================
  const [bannerModal, setBannerModal] = useState<{
    id?: string;
    title: string;
    url: string;
    link: string;
    sortOrder: number;
    active: boolean;
  } | null>(null);

  // =================== BROADCAST STATE ===================
  const [brdTitle, setBrdTitle] = useState('');
  const [brdMessage, setBrdMessage] = useState('');
  const [brdTarget, setBrdTarget] = useState<'all' | 'vip' | 'active'>('all');
  const [marqueeDraft, setMarqueeDraft] = useState(adminSettings.marqueeText || '');
  const [popupTitleDraft, setPopupTitleDraft] = useState(adminSettings.popupTitle || '');
  const [popupMsgDraft, setPopupMsgDraft] = useState(adminSettings.popupMessage || '');
  const [popupImageDraft, setPopupImageDraft] = useState(adminSettings.popupImageUrl || '');
  const [popupEnabledDraft, setPopupEnabledDraft] = useState(Boolean(adminSettings.enableSystemPopup));
  const [flashTitleDraft, setFlashTitleDraft] = useState(
    adminSettings.flashPromo?.title || 'Flash Cash Rain'
  );
  const [flashAmountDraft, setFlashAmountDraft] = useState(
    String(adminSettings.flashPromo?.amount || 50)
  );
  const [flashMaxClaimsDraft, setFlashMaxClaimsDraft] = useState(
    String(adminSettings.flashPromo?.maxClaims || 50)
  );
  const [flashDurationMinDraft, setFlashDurationMinDraft] = useState('30');
  const [flashVerifiedOnlyDraft, setFlashVerifiedOnlyDraft] = useState(
    Boolean(adminSettings.flashPromo?.verifiedOnly)
  );

  // =================== DEPOSITS & WITHDRAWS FILTER STATE ===================
  const [depSearch, setDepSearch] = useState('');
  const [depFilter, setDepFilter] = useState<'pending' | 'processing' | 'approved' | 'rejected' | 'all'>('pending');
  const [depChannelFilter, setDepChannelFilter] = useState<'all' | 'bkash_nagad' | 'binary_usdt'>('all');
  const [wdFilter, setWdFilter] = useState<'pending' | 'processing' | 'completed' | 'rejected' | 'all'>('pending');
  const [rejectWithdrawModal, setRejectWithdrawModal] = useState<{
    id: string;
    userName: string;
    amount: number;
  } | null>(null);
  const [rejectWithdrawReason, setRejectWithdrawReason] = useState<string>(
    'আপনি কিছুক্ষণ পর আবার চেষ্টা করুন ধন্যবাদ'
  );
  const [rejectTurnoverPenalty, setRejectTurnoverPenalty] = useState('');
  const [rejectDepositModal, setRejectDepositModal] = useState<{
    id: string;
    userPhone: string;
    amount: number;
    usdAmount?: number;
  } | null>(null);
  const [rejectDepositReason, setRejectDepositReason] = useState<string>(
    'Payment verification failed — invalid TrxID or amount mismatch'
  );

  // =================== SUPPORT & LIVE CHAT + USDT BIND + E-WALLET ADMIN STATE ===================
  const [supportSubTab, setSupportSubTab] = useState<'tickets' | 'chat' | 'password' | 'usdt_bind' | 'ewallet_modify'>('tickets');
  const [supportChannelFilter, setSupportChannelFilter] = useState<'all' | 'support' | 'mentor_chat' | 'agent_line'>('all');
  const [supportCategoryFilter, setSupportCategoryFilter] = useState<'all' | SupportCategory>('all');
  const [ticketReplyDrafts, setTicketReplyDrafts] = useState<Record<string, string>>({});
  const [activeChatUserId, setActiveChatUserId] = useState<string>('');
  const [adminChatDraft, setAdminChatDraft] = useState('');
  const [isSendingAdminChatImg, setIsSendingAdminChatImg] = useState(false);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [usdtRejectModal, setUsdtRejectModal] = useState<UsdtBindRequest | null>(null);
  const [usdtRejectReason, setUsdtRejectReason] = useState('Document image unclear or USDT address mismatch — please resubmit');
  const [ewalletRejectModal, setEwalletRejectModal] = useState<EwalletModifyRequest | null>(null);
  const [ewalletRejectReason, setEwalletRejectReason] = useState('Submitted E-Wallet details or photos do not match — please resubmit');
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [isResettingMembers, setIsResettingMembers] = useState(false);

  // =================== GIFT CODES STATE ===================
  const [giftSearch, setGiftSearch] = useState('');
  const [targetUserSearch, setTargetUserSearch] = useState('');
  const [claimHistoryCode, setClaimHistoryCode] = useState<GiftCodeItem | null>(null);
  const [giftModal, setGiftModal] = useState<{
    isEdit: boolean;
    originalCode?: string;
    code: string;
    rewardType: 'fixed' | 'deposit_percent';
    amount: string;
    depositBonusPercent: string;
    maxClaims: string;
    turnoverAmount: string;
    expiryDate: string;
    minRequiredBalance: string;
    targetUid: string;
    reason: string;
    note: string;
    active: boolean;
  } | null>(null);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkCount, setBulkCount] = useState('5');
  const [bulkRewardType, setBulkRewardType] = useState<'fixed' | 'deposit_percent'>('fixed');
  const [bulkAmount, setBulkAmount] = useState('100');
  const [bulkDepositPercent, setBulkDepositPercent] = useState('200');
  const [bulkMaxClaims, setBulkMaxClaims] = useState('1');
  const [bulkTurnover, setBulkTurnover] = useState('100');
  const [bulkReason, setBulkReason] = useState('VIP Gift Reward');
  const [bulkNote, setBulkNote] = useState('VIP Gift');

  // =================== APP SETTINGS STATE ===================
  const [bkashNum, setBkashNum] = useState(adminSettings.bkashNumber);
  const [nagadNum, setNagadNum] = useState(adminSettings.nagadNumber);
  const [usdtAddr, setUsdtAddr] = useState(adminSettings.usdtAddress || '');
  const [binancePayIdDraft, setBinancePayIdDraft] = useState(adminSettings.binancePayId || '');
  const [firstDepBonusDraft, setFirstDepBonusDraft] = useState(
    String(adminSettings.firstDepositBonusAmount ?? 50)
  );
  const [minWd, setMinWd] = useState(String(Math.max(300, adminSettings.minWithdraw || 300)));
  const [referPct, setReferPct] = useState(String(adminSettings.referCommissionPercent ?? 10));
  const [usdtRateDraft, setUsdtRateDraft] = useState(String(adminSettings.usdtRateBdt ?? 120));
  const [pkrRateDraft, setPkrRateDraft] = useState(String(adminSettings.pkrRateBdt ?? 0.43));
  const [depositInstr, setDepositInstr] = useState(adminSettings.depositInstructions);
  const [isRefreshingFinance, setIsRefreshingFinance] = useState(false);

  const [appNameDraft, setAppNameDraft] = useState(adminSettings.appName || 'Deshi Win');
  const [appLogoDraft, setAppLogoDraft] = useState(adminSettings.appLogoUrl || '');
  const [welcomeImageDraft, setWelcomeImageDraft] = useState(adminSettings.welcomeImageUrl || '');
  const [supportLinkDraft, setSupportLinkDraft] = useState(adminSettings.supportLink || '');
  const [supportPhoneDraft, setSupportPhoneDraft] = useState(adminSettings.supportPhone || '');
  const [adminLoginPhoneDraft, setAdminLoginPhoneDraft] = useState('');
  const [adminLoginPassDraft, setAdminLoginPassDraft] = useState('');
  const [ipSearch, setIpSearch] = useState('');
  const [ipReport, setIpReport] = useState<{
    multiIpGroups: Array<{
      ip: string;
      count: number;
      hasVpn: boolean;
      country: string;
      isp: string;
      users: any[];
    }>;
    vpnUsers: any[];
    totalTrackedUsers: number;
  } | null>(null);
  const [isLoadingIpReport, setIsLoadingIpReport] = useState(false);
  const [confirmBanIp, setConfirmBanIp] = useState<string | null>(null);
  const [crashControlGame, setCrashControlGame] = useState<'aviator' | 'luckyjet' | 'plane'>('aviator');
  const [crashLiveData, setCrashLiveData] = useState<{ state: any; pool: any } | null>(null);
  const [isCrashForcing, setIsCrashForcing] = useState(false);

  const [depEnabled, setDepEnabled] = useState(adminSettings.depositEnabled !== false);
  const [wdEnabled, setWdEnabled] = useState(adminSettings.withdrawEnabled !== false);
  const [giftEnabled, setGiftEnabled] = useState(adminSettings.giftCodeEnabled !== false);
  const [regEnabled, setRegEnabled] = useState(adminSettings.registrationEnabled !== false);
  const [maintMode, setMaintMode] = useState(Boolean(adminSettings.maintenanceMode));
  const [siteEnabledDraft, setSiteEnabledDraft] = useState(adminSettings.siteEnabled !== false);
  const [tzOffsetDraft, setTzOffsetDraft] = useState<number>(adminSettings.timezoneOffsetMinutes ?? 360);
  const [ctrlEwiWingo, setCtrlEwiWingo] = useState<MarketControlMode>(adminSettings.gameControlModes?.ewiWingo || 'HIGH_BET_LOSS');
  const [ctrlK3, setCtrlK3] = useState<MarketControlMode>(adminSettings.gameControlModes?.k3 || 'AUTO');
  const [ctrlD5, setCtrlD5] = useState<MarketControlMode>(adminSettings.gameControlModes?.d5 || 'AUTO');
  const [ctrlMines, setCtrlMines] = useState<MarketControlMode>(adminSettings.gameControlModes?.mines || 'AUTO');
  const [ctrlBinary, setCtrlBinary] = useState<MarketControlMode>(adminSettings.gameControlModes?.binary || 'AUTO');
  const [ctrlCoinFlip, setCtrlCoinFlip] = useState<MarketControlMode>(adminSettings.gameControlModes?.coinflip || 'AUTO');
  const [minesPatternDraft, setMinesPatternDraft] = useState<MinesPatternMode>(adminSettings.minesPattern || 'RANDOM');
  const [binaryBiasDraft, setBinaryBiasDraft] = useState<'AUTO' | 'BULL' | 'BEAR'>(adminSettings.binaryNextCandleBias || 'AUTO');

  // User-ID Mentor Assignment & Rejected Withdraw Adjustment State
  const [assignMentorQuery, setAssignMentorQuery] = useState('');
  const [adjustingWithdrawId, setAdjustingWithdrawId] = useState<string | null>(null);

  // Demo Accounts State & Helpers
  const [demoPhoneInput, setDemoPhoneInput] = useState('');
  const [demoPassInput, setDemoPassInput] = useState('');
  const [demoInitBalInput, setDemoInitBalInput] = useState('5000');
  const [demoNicknameInput, setDemoNicknameInput] = useState('');
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoFeedback, setDemoFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [serverDemoUsers, setServerDemoUsers] = useState<User[]>([]);
  const [demoCustomBalMap, setDemoCustomBalMap] = useState<Record<string, string>>({});
  const [latestCreatedDemo, setLatestCreatedDemo] = useState<{
    phone: string;
    password: string;
    uid: string;
    balance: number;
    nickname: string;
  } | null>(null);

  const getStoredAdminPhone = (): string => {
    try {
      const stored =
        sessionStorage.getItem('ewi777_admin_phone') ||
        localStorage.getItem('ewi777_admin_phone') ||
        '';
      if (stored) return normalizePhone(stored);
    } catch {}
    if (user?.phone && (isAdminPhoneOwner(user) || user.role === 'ADMIN')) {
      return normalizePhone(user.phone);
    }
    return '';
  };

  const buildAdminApiHeaders = () => {
    let adminToken = '';
    let sid = '';
    try {
      adminToken =
        sessionStorage.getItem('ewi777_admin_token') ||
        localStorage.getItem('ewi777_admin_token') ||
        '';
      sid =
        sessionStorage.getItem('ewi777_admin_session_id') ||
        localStorage.getItem('ewi777_admin_session_id') ||
        '';
    } catch {}
    const admPhone = getStoredAdminPhone();
    return {
      'Content-Type': 'application/json',
      ...(adminToken ? { 'x-admin-session': adminToken, Authorization: `Bearer ${adminToken}` } : {}),
      ...(sid ? { 'x-admin-session-id': sid } : {}),
      ...(admPhone ? { 'x-admin-phone': admPhone } : {})
    };
  };

  const generateUniqueLocalDemoPhone = (existingList: User[]): string => {
    const existingSet = new Set(existingList.map((u) => normalizePhone(u.phone || '')).filter(Boolean));
    const prefixes = ['017', '018', '019', '016', '015', '013'];
    for (let i = 0; i < 25; i++) {
      const pfx = prefixes[Math.floor(Math.random() * prefixes.length)];
      const tail = String(Math.floor(10000000 + Math.random() * 89999999));
      const candidate = `${pfx}${tail}`;
      if (!existingSet.has(candidate)) return candidate;
    }
    return `019${String(Date.now()).slice(-8)}`;
  };

  const fetchAdminDemoUsers = async () => {
    try {
      const headers = buildAdminApiHeaders();
      if (!headers['x-admin-session']) return;
      const res = await fetch(apiUrl('/api/admin/demo-users'), {
        cache: 'no-store',
        headers
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      const list = Array.isArray(data?.users) ? data.users : Array.isArray(data?.demoUsers) ? data.demoUsers : null;
      if (res.ok && data?.success && list) {
        setServerDemoUsers(list);
      }
    } catch {}
  };

  useEffect(() => {
    if (!isAdminLoggedIn) return;
    if (navTab === 'demo') {
      fetchAdminDemoUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminLoggedIn, navTab]);

  const handleCopyTextSafe = async (txt: string, label = 'Copied!') => {
    try {
      await navigator.clipboard.writeText(txt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {}
      document.body.removeChild(ta);
    }
    showToast(label);
  };

  const handleGenerateRandomDemoInputs = () => {
    const prefixes = ['017', '018', '019', '016', '015', '013'];
    const pfx = prefixes[Math.floor(Math.random() * prefixes.length)];
    const tail = String(Math.floor(10000000 + Math.random() * 90000000));
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let pass = '';
    for (let i = 0; i < 8; i++) {
      pass += chars[Math.floor(Math.random() * chars.length)];
    }
    setDemoPhoneInput(`${pfx}${tail}`);
    setDemoPassInput(pass);
    setDemoNicknameInput(`Demo_${tail.slice(-4)}`);
  };

  const createDemoUserViaFallback = async (useRandom: boolean): Promise<boolean> => {
    const combinedUsers = [...allUsers, ...serverDemoUsers];
    const requestedPhone = useRandom ? '' : normalizePhone(demoPhoneInput.trim());
    if (!useRandom && demoPhoneInput.trim() && !requestedPhone) {
      setDemoFeedback({ type: 'error', text: 'Enter a valid 11-digit BD phone number (01XXXXXXXXX).' });
      return false;
    }
    const cleanPhone = requestedPhone || generateUniqueLocalDemoPhone(combinedUsers);
    const duplicate = combinedUsers.find((u) => normalizePhone(u.phone || '') === cleanPhone);
    if (duplicate) {
      setDemoFeedback({ type: 'error', text: `Phone ${cleanPhone} already exists. Use another number or click Random.` });
      return false;
    }
    const cleanPass =
      (!useRandom ? demoPassInput.trim() : '') ||
      `DW${Math.random().toString(36).slice(2, 6).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
    const nowMs = Date.now();
    const demoUid = String(Math.floor(700000 + Math.random() * 299999));
    const initBal = Math.max(0, +(Number(demoInitBalInput) || 0).toFixed(2));
    const demoId = `demo_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanNick = (!useRandom ? demoNicknameInput.trim() : '') || `Demo_${demoUid.slice(-4)}`;
    const demoUser: User = {
      id: demoId,
      uid: demoUid,
      phone: cleanPhone,
      email: '',
      verifiedEmail: `demo.${demoUid}@deshiwin.demo`,
      gmailVerified: true,
      gmailVerifiedAt: new Date(nowMs).toISOString(),
      nickname: cleanNick,
      avatar: '',
      balance: initBal,
      safeBalance: 0,
      lockedBalance: 0,
      vipLevel: 0,
      exp: 0,
      totalDeposited: 0,
      totalWithdrawn: 0,
      inviteCode: `DM${demoUid}`,
      referredBy: '',
      lastLogin: new Date(nowMs).toLocaleString(),
      isLoggedIn: false,
      loginPassword: cleanPass,
      turnoverRequired: 0,
      turnoverCompleted: 0,
      isBanned: false,
      role: 'USER',
      isDemo: true,
      isMentor: false,
      createdAt: new Date(nowMs).toISOString(),
      updatedAt: nowMs
    };
    await saveUserToFirebase(demoUser).catch(() => {});
    fetch(apiUrl('/api/users/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: demoId, userPhone: cleanPhone, fallbackUser: demoUser, patch: demoUser })
    }).catch(() => {});
    const creds = {
      phone: cleanPhone,
      password: cleanPass,
      uid: demoUid,
      balance: initBal,
      nickname: cleanNick
    };
    setLatestCreatedDemo(creds);
    setServerDemoUsers((prev) => [demoUser, ...prev.filter((u) => u.id !== demoUser.id)]);
    if (!useRandom) {
      setDemoPhoneInput('');
      setDemoPassInput('');
      setDemoNicknameInput('');
    }
    syncServerDataNow().catch(() => {});
    setDemoFeedback({ type: 'success', text: `Demo account created (${creds.phone} / ${creds.password}).` });
    return true;
  };

  const handleCreateDemoAccount = async (e?: React.FormEvent, useRandom = false) => {
    if (e) e.preventDefault();
    if (demoBusy) return;
    setDemoFeedback(null);
    setDemoBusy(true);
    try {
      const headers = buildAdminApiHeaders();
      if (!headers['x-admin-session']) {
        await createDemoUserViaFallback(useRandom);
        return;
      }
      const res = await fetch(apiUrl('/api/admin/demo-users'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'create',
          phone: useRandom ? '' : demoPhoneInput.trim(),
          password: useRandom ? '' : demoPassInput.trim(),
          nickname: useRandom ? '' : demoNicknameInput.trim(),
          initialBalance: Number(demoInitBalInput) || 0
        })
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!data || res.status === 401 || res.status === 403 || res.status === 404 || res.status >= 500 || !ct.includes('application/json')) {
        await createDemoUserViaFallback(useRandom);
        return;
      }
      if (!res.ok || !data?.success || !data.user) {
        setDemoFeedback({ type: 'error', text: data?.message || 'Please check phone or inputs and try again.' });
        return;
      }
      const created = data.user as User;
      saveUserToFirebase(created).catch(() => {});
      const creds = {
        phone: String(data.credentials?.phone || created.phone || ''),
        password: String(data.credentials?.password || created.loginPassword || ''),
        uid: String(created.uid || ''),
        balance: Number(created.balance || 0),
        nickname: String(created.nickname || 'Demo Tester')
      };
      setLatestCreatedDemo(creds);
      setServerDemoUsers((prev) => [created, ...prev.filter((u) => u.id !== created.id)]);
      if (!useRandom) {
        setDemoPhoneInput('');
        setDemoPassInput('');
        setDemoNicknameInput('');
      }
      syncServerDataNow().catch(() => {});
      setDemoFeedback({ type: 'success', text: `Demo account created (${creds.phone} / ${creds.password}).` });
    } catch {
      await createDemoUserViaFallback(useRandom).catch(() => {
        setDemoFeedback({ type: 'error', text: 'Server error creating demo account.' });
      });
    } finally {
      setDemoBusy(false);
    }
  };

  const applyDemoActionFallback = async (
    targetUserId: string,
    action: 'set_balance' | 'delete',
    balance?: number
  ) => {
    const target = [...serverDemoUsers, ...allUsers].find(
      (u) => u.isDemo === true && (u.id === targetUserId || u.uid === targetUserId)
    );
    if (!target) {
      setDemoFeedback({ type: 'error', text: 'Demo user not found.' });
      return;
    }
    if (action === 'delete') {
      await deleteUserFromFirebase(target.id).catch(() => {});
      fetch(apiUrl('/api/users/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: target.id, deleteUser: true })
      }).catch(() => {});
      setServerDemoUsers((prev) => prev.filter((u) => u.id !== target.id));
      syncServerDataNow().catch(() => {});
      setDemoFeedback({ type: 'success', text: `Demo account ${target.uid} deleted.` });
      return;
    }
    const nextBal = Math.max(0, +(Number(balance ?? 0) || 0).toFixed(2));
    const updatedUser: User = {
      ...target,
      balance: nextBal,
      turnoverRequired: 0,
      updatedAt: Date.now()
    };
    await updateUserInFirebase(target.id, { balance: nextBal, turnoverRequired: 0, updatedAt: updatedUser.updatedAt }, updatedUser).catch(() => {});
    fetch(apiUrl('/api/users/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: target.id, fallbackUser: updatedUser, patch: { balance: nextBal, turnoverRequired: 0, updatedAt: updatedUser.updatedAt } })
    }).catch(() => {});
    setServerDemoUsers((prev) => {
      const exists = prev.some((u) => u.id === target.id);
      return exists ? prev.map((u) => (u.id === target.id ? updatedUser : u)) : [updatedUser, ...prev];
    });
    syncServerDataNow().catch(() => {});
    setDemoFeedback({ type: 'success', text: `Demo balance updated to ৳${nextBal.toLocaleString()}.` });
  };

  const handleDemoUserAction = async (
    targetUserId: string,
    action: 'set_balance' | 'delete',
    balance?: number
  ) => {
    if (demoBusy) return;
    setDemoFeedback(null);
    setDemoBusy(true);
    try {
      const headers = buildAdminApiHeaders();
      if (!headers['x-admin-session']) {
        await applyDemoActionFallback(targetUserId, action, balance);
        return;
      }
      const res = await fetch(apiUrl('/api/admin/demo-users'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action,
          userId: targetUserId,
          ...(balance !== undefined ? { balance } : {})
        })
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!data || res.status === 401 || res.status === 403 || res.status === 404 || res.status >= 500) {
        await applyDemoActionFallback(targetUserId, action, balance);
        return;
      }
      if (!res.ok || !data?.success) {
        setDemoFeedback({ type: 'error', text: data?.message || 'Action failed.' });
        return;
      }
      if (action === 'delete') {
        deleteUserFromFirebase(targetUserId).catch(() => {});
        setServerDemoUsers((prev) => prev.filter((u) => u.id !== targetUserId));
        setDemoFeedback({ type: 'success', text: 'Demo account deleted.' });
      } else if (data.user) {
        updateUserInFirebase(targetUserId, { balance: data.user.balance, turnoverRequired: 0 }, data.user).catch(() => {});
        setServerDemoUsers((prev) =>
          prev.map((u) => (u.id === targetUserId ? { ...u, ...data.user } : u))
        );
        setDemoFeedback({ type: 'success', text: `Demo balance set to ৳${Number(data.user.balance || 0).toLocaleString()}.` });
      }
      syncServerDataNow().catch(() => {});
    } catch {
      await applyDemoActionFallback(targetUserId, action, balance).catch(() => {
        setDemoFeedback({ type: 'error', text: 'Server request failed.' });
      });
    } finally {
      setDemoBusy(false);
    }
  };

  // Unlimited Dynamic Payment Channels Editor State (bKash / Nagad / USDT / API Channels)
  const buildDefaultGateways = (list?: PaymentGatewaySlot[]): PaymentGatewaySlot[] => {
    if (Array.isArray(list) && list.length > 0) {
      return list.map((g, i) => ({
        ...g,
        id: g.id || `ch_${i + 1}`,
        name: g.name || `Channel #${i + 1}`,
        type: (g.type === 'rocket' || g.type === 'bank' ? 'custom' : g.type) || 'bkash',
        accountNumber: g.accountNumber || '',
        minAmount: Number(g.minAmount) || (g.type === 'usdt' ? 2 : 200),
        maxAmount: Number(g.maxAmount) || (g.type === 'usdt' ? 100000 : 50000),
        active: g.active !== false
      }));
    }
    return [
      {
        id: 'ch_bkash_1',
        name: 'bKash Instant Channel',
        type: 'bkash',
        accountNumber: adminSettings.bkashNumber || '',
        accountLabel: 'bKash Wallet',
        minAmount: 200,
        maxAmount: 50000,
        instructions: 'Send exact amount to the bKash number and submit TrxID',
        autoComplete: false,
        active: true
      },
      {
        id: 'ch_nagad_1',
        name: 'Nagad Instant Channel',
        type: 'nagad',
        accountNumber: adminSettings.nagadNumber || '',
        accountLabel: 'Nagad Wallet',
        minAmount: 200,
        maxAmount: 50000,
        instructions: 'Send exact amount to the Nagad number and submit TrxID',
        autoComplete: false,
        active: true
      },
      {
        id: 'ch_usdt_1',
        name: 'Binance Pay (USDT)',
        type: 'usdt',
        accountNumber: adminSettings.binancePayId || adminSettings.usdtAddress || '',
        accountLabel: 'Binance Pay ID',
        minAmount: 2,
        maxAmount: 100000,
        instructions: 'Pay exact USD via Binance Pay (+5% Auto Bonus)',
        autoComplete: false,
        active: true
      }
    ];
  };
  const [gwSlots, setGwSlots] = useState<PaymentGatewaySlot[]>(() => buildDefaultGateways(adminSettings.paymentGateways));

  // Single-Session Admin 12s Heartbeat Check
  useEffect(() => {
    if (!isAdminLoggedIn) return;
    const runHeartbeat = async () => {
      let sid = '';
      let adminToken = '';
      try {
        sid =
          sessionStorage.getItem('ewi777_admin_session_id') ||
          localStorage.getItem('ewi777_admin_session_id') ||
          '';
        adminToken =
          sessionStorage.getItem('ewi777_admin_token') ||
          localStorage.getItem('ewi777_admin_token') ||
          '';
      } catch {}
      if (!sid) return;
      try {
        const ipv4Hdr: Record<string, string> =
          visitorIpInfo?.ip && /^\d{1,3}(?:\.\d{1,3}){3}$/.test(visitorIpInfo.ip)
            ? { 'x-client-ipv4': visitorIpInfo.ip }
            : {};
        const hdrs: Record<string, string> = {
          ...ipv4Hdr,
          ...buildAdminApiHeaders()
        };
        const res = await fetch(apiUrl('/api/admin/sessions'), {
          method: 'POST',
          headers: hdrs,
          body: JSON.stringify({ action: 'heartbeat', sessionId: sid })
        });
        const data = await res.json().catch(() => null);
        if (res.status === 409 || data?.kicked) {
          showToast('Admin session ended from another device.');
          adminLogout();
        } else if (res.status === 401 || res.status === 403) {
          showToast('Admin session expired. Please log in again.');
          adminLogout();
        }
      } catch {}
    };
    const hbTimer = setInterval(runHeartbeat, 12000);
    return () => clearInterval(hbTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminLoggedIn]);

  // Keep draft inputs hydrated whenever server settings sync or admin logs in
  const settingsSyncSignature = JSON.stringify({
    bkash: adminSettings.bkashNumber,
    nagad: adminSettings.nagadNumber,
    usdt: adminSettings.usdtAddress,
    binancePayId: adminSettings.binancePayId,
    firstDepBonus: adminSettings.firstDepositBonusAmount,
    minWd: adminSettings.minWithdraw,
    refer: adminSettings.referCommissionPercent,
    usdtRate: adminSettings.usdtRateBdt,
    pkrRate: adminSettings.pkrRateBdt,
    instr: adminSettings.depositInstructions,
    appName: adminSettings.appName,
    logo: adminSettings.appLogoUrl,
    welcomeImg: adminSettings.welcomeImageUrl,
    supLink: adminSettings.supportLink,
    supPhone: adminSettings.supportPhone,
    dep: adminSettings.depositEnabled,
    wd: adminSettings.withdrawEnabled,
    gift: adminSettings.giftCodeEnabled,
    reg: adminSettings.registrationEnabled,
    maint: adminSettings.maintenanceMode,
    siteEn: adminSettings.siteEnabled,
    tz: adminSettings.timezoneOffsetMinutes,
    ctrl: adminSettings.gameControlModes,
    mPat: adminSettings.minesPattern,
    bBias: adminSettings.binaryNextCandleBias,
    marquee: adminSettings.marqueeText,
    pTitle: adminSettings.popupTitle,
    pMsg: adminSettings.popupMessage,
    pEn: adminSettings.enableSystemPopup,
    wPath: adminSettings.wingoSyncPath,
    wPat: adminSettings.wingoPattern,
    gateways: adminSettings.paymentGateways
  });
  useEffect(() => {
    setBkashNum(adminSettings.bkashNumber || '');
    setNagadNum(adminSettings.nagadNumber || '');
    setUsdtAddr(adminSettings.usdtAddress || '');
    setBinancePayIdDraft(adminSettings.binancePayId || '');
    setFirstDepBonusDraft(String(adminSettings.firstDepositBonusAmount ?? 50));
    setMinWd(String(Math.max(300, adminSettings.minWithdraw || 300)));
    setReferPct(String(adminSettings.referCommissionPercent ?? 10));
    setUsdtRateDraft(String(adminSettings.usdtRateBdt ?? 120));
    setPkrRateDraft(String(adminSettings.pkrRateBdt ?? 0.43));
    setDepositInstr(adminSettings.depositInstructions || '');
    setAppNameDraft(adminSettings.appName || 'Deshi Win');
    setAppLogoDraft(adminSettings.appLogoUrl || '');
    setWelcomeImageDraft(adminSettings.welcomeImageUrl || '');
    setSupportLinkDraft(adminSettings.supportLink || '');
    setSupportPhoneDraft(adminSettings.supportPhone || '');
    setDepEnabled(adminSettings.depositEnabled !== false);
    setWdEnabled(adminSettings.withdrawEnabled !== false);
    setGiftEnabled(adminSettings.giftCodeEnabled !== false);
    setRegEnabled(adminSettings.registrationEnabled !== false);
    setMaintMode(Boolean(adminSettings.maintenanceMode));
    setSiteEnabledDraft(adminSettings.siteEnabled !== false);
    setTzOffsetDraft(adminSettings.timezoneOffsetMinutes ?? 360);
    setCtrlEwiWingo(adminSettings.gameControlModes?.ewiWingo || 'HIGH_BET_LOSS');
    setCtrlK3(adminSettings.gameControlModes?.k3 || 'AUTO');
    setCtrlD5(adminSettings.gameControlModes?.d5 || 'AUTO');
    setCtrlMines(adminSettings.gameControlModes?.mines || 'AUTO');
    setCtrlBinary(adminSettings.gameControlModes?.binary || 'AUTO');
    setCtrlCoinFlip(adminSettings.gameControlModes?.coinflip || 'AUTO');
    setMinesPatternDraft(adminSettings.minesPattern || 'RANDOM');
    setBinaryBiasDraft(adminSettings.binaryNextCandleBias || 'AUTO');
    setMarqueeDraft(adminSettings.marqueeText || '');
    setPopupTitleDraft(adminSettings.popupTitle || '');
    setPopupMsgDraft(adminSettings.popupMessage || '');
    setPopupEnabledDraft(Boolean(adminSettings.enableSystemPopup));
    setWingoSyncPath(adminSettings.wingoSyncPath || 'wingo');
    setWingoPattern(adminSettings.wingoPattern || '1,2,3,4,5');
    if (Array.isArray(adminSettings.paymentGateways) && adminSettings.paymentGateways.length > 0) {
      setGwSlots(buildDefaultGateways(adminSettings.paymentGateways));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminLoggedIn, settingsSyncSignature]);

  // =================== PASSWORD RECOVERY TICKETS ===================
  const [pwRequests, setPwRequests] = useState<any[]>([]);
  const [tempPasswords, setTempPasswords] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isAdminLoggedIn) return;
    const loadPwReqs = async () => {
      try {
        const res = await fetch(apiUrl('/api/password-requests'), { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json().catch(() => null);
          if (data?.success && Array.isArray(data.requests)) {
            setPwRequests(data.requests);
            return;
          }
        }
      } catch {}
      try {
        const saved = localStorage.getItem('ewi777_pw_requests');
        if (saved) setPwRequests(JSON.parse(saved));
      } catch {}
    };
    loadPwReqs();
    const timer = setInterval(loadPwReqs, 4000);
    return () => clearInterval(timer);
  }, [isAdminLoggedIn]);

  // =================== COMPUTED STATS (STRICT DEMO ISOLATION) ===================
  const gamesList = adminSettings.games || [];
  const realUsers = useMemo(() => allUsers.filter((u) => !u.isDemo), [allUsers]);
  const demoUsers = useMemo(() => {
    const map = new Map<string, User>();
    allUsers
      .filter((u) => u.isDemo === true)
      .forEach((u) => map.set(u.id, u));
    serverDemoUsers
      .filter((u) => u.isDemo === true)
      .forEach((u) => map.set(u.id, { ...(map.get(u.id) || {}), ...u }));
    return Array.from(map.values()).sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));
  }, [allUsers, serverDemoUsers]);
  const demoUserKeySet = useMemo(() => {
    const s = new Set<string>();
    demoUsers.forEach((u) => {
      if (u.id) s.add(u.id);
      if (u.uid) s.add(u.uid);
      const np = normalizePhone(u.phone || '');
      if (np) s.add(np);
    });
    return s;
  }, [demoUsers]);
  const isDemoRecord = (rec: { isDemo?: boolean; userId?: string; userPhone?: string }) =>
    Boolean(
      rec.isDemo ||
        (rec.userId && demoUserKeySet.has(rec.userId)) ||
        (rec.userPhone && demoUserKeySet.has(normalizePhone(rec.userPhone)))
    );

  const totalUserBalance = useMemo(
    () => realUsers.reduce((sum, u) => sum + (Number(u.balance) || 0), 0),
    [realUsers]
  );
  const bannedCount = useMemo(() => realUsers.filter((u) => u.isBanned).length, [realUsers]);
  const pendingDepCount = useMemo(
    () => depositRequests.filter((d) => !isDemoRecord(d) && (d.status === 'pending' || d.status === 'processing')).length,
    [depositRequests, demoUserKeySet]
  );
  const pendingWdCount = useMemo(
    () => withdrawRequests.filter((w) => !isDemoRecord(w) && (w.status === 'pending' || w.status === 'processing')).length,
    [withdrawRequests, demoUserKeySet]
  );
  const openTicketsCount = useMemo(
    () => supportTickets.filter((t) => t.status !== 'resolved').length,
    [supportTickets]
  );
  const supportThreads = useMemo(() => {
    const map = new Map<
      string,
      {
        userId: string;
        userUid: string;
        userPhone: string;
        userNickname: string;
        messages: SupportMessage[];
        lastTs: number;
        hasAgentLine: boolean;
        hasMentorChat: boolean;
        hasSupport: boolean;
        latestChannel: 'support' | 'agent_line' | 'mentor_chat';
        category: SupportCategory;
      }
    >();
    supportMessages.forEach((m) => {
      const key = m.userId || 'unknown';
      const ch: 'support' | 'agent_line' | 'mentor_chat' =
        m.channel === 'agent_line'
          ? 'agent_line'
          : m.channel === 'mentor_chat'
          ? 'mentor_chat'
          : 'support';
      const inferred = inferAdminSupportCategory({ category: m.category, text: m.text });
      const existing = map.get(key) || {
        userId: key,
        userUid: m.userUid || key,
        userPhone: m.userPhone || '',
        userNickname: m.userNickname || m.userPhone || 'Member',
        messages: [],
        lastTs: 0,
        hasAgentLine: false,
        hasMentorChat: false,
        hasSupport: false,
        latestChannel: ch,
        category: inferred
      };
      existing.messages.push(m);
      if (ch === 'agent_line') existing.hasAgentLine = true;
      else if (ch === 'mentor_chat') existing.hasMentorChat = true;
      else existing.hasSupport = true;
      if (m.sender === 'user' && inferred !== 'general') {
        existing.category = inferred;
      }
      const msgTs = Number(m.timestamp) || 0;
      if (msgTs >= existing.lastTs) {
        existing.latestChannel = ch;
      }
      if (m.userUid && (!existing.userUid || existing.userUid === key)) existing.userUid = m.userUid;
      if (m.userPhone && !existing.userPhone) existing.userPhone = m.userPhone;
      if (m.userNickname && existing.userNickname === 'Member') existing.userNickname = m.userNickname;
      existing.lastTs = Math.max(existing.lastTs, msgTs);
      map.set(key, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.lastTs - a.lastTs);
  }, [supportMessages]);
  const pendingUsdtBindCount = useMemo(
    () => (usdtBindRequests || []).filter((r) => r.status === 'pending').length,
    [usdtBindRequests]
  );
  const pendingEwalletModifyCount = useMemo(
    () => (ewalletModifyRequests || []).filter((r) => r.status === 'pending').length,
    [ewalletModifyRequests]
  );
  const openSupportCount = openTicketsCount + pendingUsdtBindCount + pendingEwalletModifyCount;

  const tzOffsetMin =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;

  const financialStats = useMemo(() => {
    const todayKey = getDateKeyWithOffset(Date.now(), tzOffsetMin);
    const targetDateKey = financeDateDraft || todayKey;

    const resolveDateKey = (rec: { createdAtMs?: number; id?: string; time?: string }): string => {
      let ms = 0;
      if (typeof rec.createdAtMs === 'number' && rec.createdAtMs > 0) {
        ms = rec.createdAtMs;
      } else {
        const m = String(rec.id || '').match(/_(\d{13})(?:_|$)/);
        if (m) {
          ms = Number(m[1]) || 0;
        } else if (rec.time) {
          const parsed = Date.parse(rec.time);
          if (Number.isFinite(parsed) && parsed > 0) ms = parsed;
        }
      }
      if (ms > 0) return getDateKeyWithOffset(ms, tzOffsetMin);
      const raw = String(rec.time || '');
      const isoMatch = raw.match(/^(\d{4}-\d{2}-\d{2})/);
      if (isoMatch) return isoMatch[1];
      return todayKey;
    };

    const dailyMap = new Map<
      string,
      { dateKey: string; depAmount: number; depCount: number; wdAmount: number; wdCount: number }
    >();

    const ensureDay = (dk: string) => {
      let row = dailyMap.get(dk);
      if (!row) {
        row = { dateKey: dk, depAmount: 0, depCount: 0, wdAmount: 0, wdCount: 0 };
        dailyMap.set(dk, row);
      }
      return row;
    };

    let totalDep = 0;
    let totalDepCount = 0;
    depositRequests.forEach((d) => {
      if (d.status !== 'approved' || isDemoRecord(d)) return;
      const amt = Math.max(0, Number(d.amount) || 0);
      totalDep += amt;
      totalDepCount += 1;
      const dk = resolveDateKey(d);
      const row = ensureDay(dk);
      row.depAmount += amt;
      row.depCount += 1;
    });

    let totalWd = 0;
    let totalWdCount = 0;
    withdrawRequests.forEach((w) => {
      if (w.status !== 'completed' || isDemoRecord(w)) return;
      const amt = Math.max(0, Number(w.amount) || 0);
      totalWd += amt;
      totalWdCount += 1;
      const dk = resolveDateKey(w);
      const row = ensureDay(dk);
      row.wdAmount += amt;
      row.wdCount += 1;
    });

    const todayRow = dailyMap.get(todayKey) || { dateKey: todayKey, depAmount: 0, depCount: 0, wdAmount: 0, wdCount: 0 };
    const selectedRow = dailyMap.get(targetDateKey) || { dateKey: targetDateKey, depAmount: 0, depCount: 0, wdAmount: 0, wdCount: 0 };

    const dailyRows = Array.from(dailyMap.values())
      .map((r) => ({
        ...r,
        profit: +(r.depAmount - r.wdAmount).toFixed(2)
      }))
      .sort((a, b) => (b.dateKey > a.dateKey ? 1 : b.dateKey < a.dateKey ? -1 : 0));

    // Per-Channel Deposit & Withdraw Breakdown (bKash, Nagad, USDT, plus dynamic gateways)
    const chMap = new Map<
      string,
      { channel: string; depAmount: number; depCount: number; wdAmount: number; wdCount: number }
    >();
    const ensureCh = (label: string) => {
      const key = label.trim() || 'Other';
      let item = chMap.get(key);
      if (!item) {
        item = { channel: key, depAmount: 0, depCount: 0, wdAmount: 0, wdCount: 0 };
        chMap.set(key, item);
      }
      return item;
    };
    ['bKash', 'Nagad', 'USDT'].forEach((baseCh) => ensureCh(baseCh));
    (adminSettings.paymentGateways || []).forEach((gw) => {
      if (gw?.name) ensureCh(gw.name);
    });

    depositRequests.forEach((d) => {
      if (d.status !== 'approved' || isDemoRecord(d)) return;
      const label = d.gatewayName || d.channel || d.method || 'bKash';
      const item = ensureCh(label);
      item.depAmount += Math.max(0, Number(d.amount) || 0);
      item.depCount += 1;
    });

    withdrawRequests.forEach((w) => {
      if (w.status !== 'completed' || isDemoRecord(w)) return;
      const label = w.channel || w.method || 'bKash';
      const item = ensureCh(label);
      item.wdAmount += Math.max(0, Number(w.amount) || 0);
      item.wdCount += 1;
    });

    const channelRows = Array.from(chMap.values()).map((c) => ({
      ...c,
      depAmount: +c.depAmount.toFixed(2),
      wdAmount: +c.wdAmount.toFixed(2),
      profit: +(c.depAmount - c.wdAmount).toFixed(2)
    }));

    return {
      todayKey,
      targetDateKey,
      todayDep: +todayRow.depAmount.toFixed(2),
      todayDepCount: todayRow.depCount,
      todayWd: +todayRow.wdAmount.toFixed(2),
      todayWdCount: todayRow.wdCount,
      todayProfit: +(todayRow.depAmount - todayRow.wdAmount).toFixed(2),
      selectedDep: +selectedRow.depAmount.toFixed(2),
      selectedDepCount: selectedRow.depCount,
      selectedWd: +selectedRow.wdAmount.toFixed(2),
      selectedWdCount: selectedRow.wdCount,
      selectedProfit: +(selectedRow.depAmount - selectedRow.wdAmount).toFixed(2),
      totalDep: +totalDep.toFixed(2),
      totalDepCount,
      totalWd: +totalWd.toFixed(2),
      totalWdCount,
      totalProfit: +(totalDep - totalWd).toFixed(2),
      dailyRows,
      channelRows
    };
  }, [depositRequests, withdrawRequests, adminSettings.paymentGateways, tzOffsetMin, financeDateDraft, demoUserKeySet]);
  const giftClaimedTotal = useMemo(
    () =>
      adminSettings.activeGiftCodes.reduce(
        (sum, c) => sum + (Number(c.amount) || 0) * (Number(c.claimedCount) || 0),
        0
      ),
    [adminSettings.activeGiftCodes]
  );
  const activeBannersCount = useMemo(
    () => (adminSettings.banners || []).filter((b) => b.active !== false).length,
    [adminSettings.banners]
  );
  const recentGiftClaims = useMemo(() => {
    const records: Array<{ code: string; nickname: string; contact: string; amount: number; time: string }> = [];
    adminSettings.activeGiftCodes.forEach((c) => {
      (c.claimRecords || []).forEach((rec) => {
        records.push({
          code: c.code,
          nickname: rec.nickname,
          contact: rec.contact,
          amount: rec.amount,
          time: rec.time
        });
      });
    });
    return records.slice(0, 8);
  }, [adminSettings.activeGiftCodes]);

  const fetchIpSecurityReport = React.useCallback(async () => {
    setIsLoadingIpReport(true);
    try {
      let adminToken = '';
      let sid = '';
      try {
        adminToken =
          sessionStorage.getItem('ewi777_admin_token') ||
          localStorage.getItem('ewi777_admin_token') ||
          '';
        sid =
          sessionStorage.getItem('ewi777_admin_session_id') ||
          localStorage.getItem('ewi777_admin_session_id') ||
          '';
      } catch {}
      const hdrs: Record<string, string> = {
        ...(visitorIpInfo?.ip && /^\d{1,3}(?:\.\d{1,3}){3}$/.test(visitorIpInfo.ip)
          ? { 'x-client-ipv4': visitorIpInfo.ip }
          : {}),
        ...(adminToken ? { 'x-admin-session': adminToken, Authorization: `Bearer ${adminToken}` } : {}),
        ...(sid ? { 'x-admin-session-id': sid } : {}),
        ...(user?.phone ? { 'x-admin-phone': normalizePhone(user.phone) } : {})
      };
      const res = await fetch(apiUrl('/api/security/ip-report'), { cache: 'no-store', headers: hdrs });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (data?.success) {
          setIpReport({
            multiIpGroups: Array.isArray(data.multiIpGroups) ? data.multiIpGroups : [],
            vpnUsers: Array.isArray(data.vpnUsers) ? data.vpnUsers : [],
            totalTrackedUsers: Number(data.totalTrackedUsers) || 0
          });
        }
      }
    } catch {
      // fallback derived cleanly from allUsers below
    } finally {
      setIsLoadingIpReport(false);
    }
  }, [user?.phone, visitorIpInfo?.ip]);

  const lastIpReportFetchedRef = useRef(0);

  useEffect(() => {
    if (!isAdminLoggedIn) return;
    if (Date.now() - lastIpReportFetchedRef.current > 20000) {
      lastIpReportFetchedRef.current = Date.now();
      fetchIpSecurityReport();
    }
  }, [isAdminLoggedIn, fetchIpSecurityReport]);

  useEffect(() => {
    if (isAdminLoggedIn && (navTab === 'access_logs' || navTab === 'users')) {
      if (Date.now() - lastIpReportFetchedRef.current > 15000) {
        lastIpReportFetchedRef.current = Date.now();
        fetchIpSecurityReport();
      }
    }
  }, [isAdminLoggedIn, navTab, fetchIpSecurityReport]);

  useEffect(() => {
    setUsersPage(1);
  }, [userSearch, userRoleFilter]);

  useEffect(() => {
    setDepositsPage(1);
  }, [depSearch, depFilter, depChannelFilter]);

  useEffect(() => {
    setWithdrawsPage(1);
  }, [wdFilter]);

  useEffect(() => {
    setAccessLogsPage(1);
  }, [ipSearch]);

  useEffect(() => {
    if (!isAdminLoggedIn || navTab !== 'wingo') return;
    let active = true;
    const pollCrash = async () => {
      try {
        const res = await fetch(apiUrl(`/api/crash/state?game=${crashControlGame}`), {
          cache: 'no-store'
        });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json().catch(() => null);
          if (active && data?.success) {
            setCrashLiveData({ state: data.state, pool: data.pool });
          }
        }
      } catch {}
    };
    pollCrash();
    const timer = setInterval(pollCrash, 1500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isAdminLoggedIn, navTab, crashControlGame]);

  const effectiveIpReport = useMemo(() => {
    const ipBuckets = new Map<string, any[]>();
    const vpnMap = new Map<string, any>();

    const normalizeIp = (ip?: string) => {
      const s = String(ip || '').trim().replace(/^::ffff:/i, '');
      if (!s || s === 'Unknown' || s === '0.0.0.0' || s === '127.0.0.1' || s === '::1' || s.toLowerCase() === 'localhost') {
        return '';
      }
      return s;
    };
    const isPublicIp = (ip: string) =>
      Boolean(ip) && !ip.startsWith('10.') && !ip.startsWith('192.168.') && !/^172\.(1[6-9]|2\d|3[01])\./.test(ip);

    const upsertUserIntoBuckets = (raw: any) => {
      if (!raw || !raw.id || raw.isDemo) return;
      const liveMatch = realUsers.find(
        (x) => x.id === raw.id || (raw.uid && x.uid === raw.uid) || (raw.phone && x.phone === raw.phone)
      );
      const merged = liveMatch ? { ...raw, ...liveMatch } : raw;
      if (merged.isDemo) return;
      const rawLast = normalizeIp(merged.lastIp);
      const rawReg = normalizeIp(merged.registeredIp);
      const rawHist: string[] = Array.isArray(merged.ipHistory)
        ? merged.ipHistory.map((ip: string) => normalizeIp(ip)).filter(Boolean)
        : [];
      const candidatePool = Array.from(new Set([rawLast, rawReg, ...rawHist].filter(Boolean)));
      const hasAnyPublic = candidatePool.some(isPublicIp);
      const usableList = hasAnyPublic ? candidatePool.filter(isPublicIp) : candidatePool;
      const primaryIp =
        (rawLast && (!hasAnyPublic || isPublicIp(rawLast)) ? rawLast : '') ||
        usableList[0] ||
        '';
      const regIp =
        (rawReg && (!hasAnyPublic || isPublicIp(rawReg)) ? rawReg : '') ||
        primaryIp ||
        '';
      const histIps = hasAnyPublic ? rawHist.filter(isPublicIp) : rawHist;
      const summary = {
        id: merged.id,
        uid: merged.uid || 'N/A',
        nickname: merged.nickname || 'Member',
        phone: merged.phone || merged.email || '',
        balance: Number(merged.balance) || 0,
        registeredIp: regIp || primaryIp || 'Unknown',
        lastIp: primaryIp || 'Unknown',
        ipHistory: histIps,
        isVpn: Boolean(merged.isVpn || merged.vpnDetected),
        vpnReason: merged.vpnReason || '',
        ipCountry: merged.ipCountry || '',
        ipIsp: merged.ipIsp || '',
        isBanned: Boolean(merged.isBanned),
        lastLogin: merged.lastLogin || ''
      };
      if (summary.isVpn) {
        vpnMap.set(summary.id, summary);
      }
      const ips = new Set<string>();
      if (primaryIp) ips.add(primaryIp);
      if (regIp) ips.add(regIp);
      histIps.forEach((hIp) => ips.add(hIp));
      ips.forEach((ipAddr) => {
        const list = ipBuckets.get(ipAddr) || [];
        if (!list.some((x) => x.id === summary.id)) {
          list.push(summary);
          ipBuckets.set(ipAddr, list);
        }
      });
    };

    realUsers.forEach(upsertUserIntoBuckets);
    (ipReport?.vpnUsers || []).forEach(upsertUserIntoBuckets);
    (ipReport?.multiIpGroups || []).forEach((g) => (g.users || []).forEach(upsertUserIntoBuckets));

    const multiIpGroups = Array.from(ipBuckets.entries())
      .filter(([, usersList]) => usersList.length >= 2)
      .map(([ip, usersList]) => ({
        ip,
        count: usersList.length,
        hasVpn: usersList.some((x) => x.isVpn),
        country: usersList.find((x) => x.ipCountry)?.ipCountry || '',
        isp: usersList.find((x) => x.ipIsp)?.ipIsp || '',
        users: usersList
      }))
      .sort((a, b) => b.count - a.count);

    return {
      ipBuckets,
      multiIpGroups,
      vpnUsers: Array.from(vpnMap.values()),
      totalTrackedUsers: Math.max(realUsers.length, ipReport?.totalTrackedUsers || 0)
    };
  }, [realUsers, ipReport]);

  const getUserIpClusterInfo = (u: Partial<User>) => {
    if (u.isDemo) return { ip: '', count: 0, peers: [] };
    const rawIps = [
      u.lastIp,
      u.registeredIp,
      ...(Array.isArray(u.ipHistory) ? u.ipHistory : [])
    ];
    const ips = Array.from(
      new Set(
        rawIps
          .map((x) => String(x || '').trim().replace(/^::ffff:/i, ''))
          .filter((x) => Boolean(x && x !== 'Unknown' && x !== '0.0.0.0' && x !== '127.0.0.1' && x !== '::1'))
      )
    );
    const peerMap = new Map<string, { id: string; uid: string; nickname: string; isBanned?: boolean }>();
    let bestIp = ips[0] || '';
    let bestLen = 0;
    ips.forEach((ipAddr) => {
      const list = effectiveIpReport.ipBuckets.get(ipAddr) || [];
      if (list.length > bestLen) {
        bestLen = list.length;
        bestIp = ipAddr;
      }
      list.forEach((peer: any) => {
        const key = String(peer.uid || peer.id || '');
        if (!key || peerMap.has(key)) return;
        peerMap.set(key, {
          id: String(peer.id || ''),
          uid: String(peer.uid || ''),
          nickname: String(peer.nickname || 'Member'),
          isBanned: Boolean(peer.isBanned)
        });
      });
    });
    const peers = Array.from(peerMap.values());
    return {
      ip: bestIp,
      count: Math.max(bestLen, peers.length),
      peers
    };
  };

  const getUserIpClusterCount = (u: Partial<User>): number => getUserIpClusterInfo(u).count;

  const userTeamAuditMap = useMemo(() => {
    const normalizeInvCode = (v?: string) => String(v || '').trim().toUpperCase();
    const isDeposited = (u: User) => Number(u.totalDeposited || 0) > 0;
    const approvedDepByUid = new Map<string, number>();
    const approvedDepById = new Map<string, number>();
    (depositRequests || []).forEach((d) => {
      if (d.status !== 'approved') return;
      const amt = Number(d.amount || 0);
      if (amt <= 0) return;
      if (d.userId) approvedDepById.set(String(d.userId), (approvedDepById.get(String(d.userId)) || 0) + amt);
      const depUid = (d as any).userUid;
      if (depUid) approvedDepByUid.set(String(depUid).toUpperCase(), (approvedDepByUid.get(String(depUid).toUpperCase()) || 0) + amt);
    });
    const getDepAmount = (u: User) => {
      const fromUser = Number(u.totalDeposited || 0);
      const fromReqs = Math.max(
        approvedDepById.get(String(u.id || '')) || 0,
        approvedDepByUid.get(String(u.uid || '').toUpperCase()) || 0
      );
      return Math.max(fromUser, fromReqs);
    };

    const byInvite = new Map<string, User[]>();
    realUsers.forEach((m) => {
      const code = normalizeInvCode(m.referredBy);
      if (!code) return;
      const arr = byInvite.get(code) || [];
      arr.push(m);
      byInvite.set(code, arr);
    });

    const out = new Map<
      string,
      {
        l1Count: number;
        l2Count: number;
        l3Count: number;
        l1Depositors: number;
        l2Depositors: number;
        l3Depositors: number;
        totalDepositors: number;
        l1Deposit: number;
        l2Deposit: number;
        l3Deposit: number;
        totalTeamDeposit: number;
        allLevels25Ok: boolean;
        teamDirty: boolean;
        teamMultiIpCount: number;
        teamVpnCount: number;
      }
    >();

    realUsers.forEach((root) => {
      const rootCode = normalizeInvCode(root.inviteCode);
      const l1 = rootCode ? byInvite.get(rootCode) || [] : [];
      const seen = new Set<string>([root.id]);
      const l1Unique = l1.filter((u) => {
        if (!u.id || seen.has(u.id)) return false;
        seen.add(u.id);
        return true;
      });
      const l2Unique: User[] = [];
      l1Unique.forEach((child) => {
        const cCode = normalizeInvCode(child.inviteCode);
        if (!cCode) return;
        (byInvite.get(cCode) || []).forEach((g) => {
          if (!g.id || seen.has(g.id)) return;
          seen.add(g.id);
          l2Unique.push(g);
        });
      });
      const l3Unique: User[] = [];
      l2Unique.forEach((child) => {
        const cCode = normalizeInvCode(child.inviteCode);
        if (!cCode) return;
        (byInvite.get(cCode) || []).forEach((gg) => {
          if (!gg.id || seen.has(gg.id)) return;
          seen.add(gg.id);
          l3Unique.push(gg);
        });
      });

      const l1Deposit = l1Unique.reduce((s, u) => s + getDepAmount(u), 0);
      const l2Deposit = l2Unique.reduce((s, u) => s + getDepAmount(u), 0);
      const l3Deposit = l3Unique.reduce((s, u) => s + getDepAmount(u), 0);
      const totalTeamDeposit = l1Deposit + l2Deposit + l3Deposit;
      const l1Depositors = l1Unique.filter((u) => isDeposited(u) || getDepAmount(u) > 0).length;
      const l2Depositors = l2Unique.filter((u) => isDeposited(u) || getDepAmount(u) > 0).length;
      const l3Depositors = l3Unique.filter((u) => isDeposited(u) || getDepAmount(u) > 0).length;
      const totalDepositors = l1Depositors + l2Depositors + l3Depositors;
      const minPerLevel = totalTeamDeposit * 0.25;
      const allLevels25Ok =
        totalTeamDeposit >= 3000 &&
        l1Deposit >= minPerLevel &&
        l2Deposit >= minPerLevel &&
        l3Deposit >= minPerLevel;

      const scope = [root, ...l1Unique, ...l2Unique, ...l3Unique];
      let teamVpnCount = 0;
      let teamMultiIpCount = 0;
      scope.forEach((m) => {
        if (m.isVpn) teamVpnCount += 1;
        if (getUserIpClusterCount(m) >= 2) teamMultiIpCount += 1;
      });
      out.set(root.id, {
        l1Count: l1Unique.length,
        l2Count: l2Unique.length,
        l3Count: l3Unique.length,
        l1Depositors,
        l2Depositors,
        l3Depositors,
        totalDepositors,
        l1Deposit,
        l2Deposit,
        l3Deposit,
        totalTeamDeposit,
        allLevels25Ok,
        teamDirty: teamVpnCount > 0 || teamMultiIpCount > 0,
        teamMultiIpCount,
        teamVpnCount
      });
    });

    return out;
  }, [allUsers, depositRequests, effectiveIpReport]);

  const getDisplayRole = (u: Partial<User>): 'USER' | 'AGENT' | 'LEADER' => {
    if (u.role === 'LEADER') return 'LEADER';
    if (u.role === 'AGENT') return 'AGENT';
    return 'USER';
  };

  const userDepositAuditMap = useMemo(() => {
    const todayKey = getDateKeyWithOffset(Date.now(), tzOffsetMin);
    const resolveDepMs = (rec: { createdAtMs?: number; id?: string; time?: string }): number => {
      if (typeof rec.createdAtMs === 'number' && rec.createdAtMs > 0) return rec.createdAtMs;
      const m = String(rec.id || '').match(/_(\d{13})(?:_|$)/);
      if (m) return Number(m[1]) || 0;
      if (rec.time) {
        const parsed = Date.parse(rec.time);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
      return 0;
    };

    const map = new Map<
      string,
      {
        todayDepositAmount: number;
        todayDepositCount: number;
        lastDepositAmount: number;
        lastDepositTime: string;
        lastDepositStatus: string;
      }
    >();

    const nonDemoDeps = (depositRequests || []).filter((d) => !isDemoRecord(d));

    realUsers.forEach((u) => {
      const normUPhone = normalizePhone(u.phone || '');
      const matched = nonDemoDeps.filter(
        (d) =>
          d.userId === u.id ||
          (u.uid && (d as any).userUid === u.uid) ||
          (normUPhone && d.userPhone && normalizePhone(d.userPhone) === normUPhone)
      );

      let todayDepositAmount = 0;
      let todayDepositCount = 0;
      const approvedSorted = matched
        .filter((d) => d.status === 'approved')
        .sort((a, b) => resolveDepMs(b) - resolveDepMs(a));

      approvedSorted.forEach((d) => {
        const ms = resolveDepMs(d);
        const dk = ms > 0 ? getDateKeyWithOffset(ms, tzOffsetMin) : String(d.time || '').slice(0, 10);
        if (dk === todayKey) {
          todayDepositAmount += Math.max(0, Number(d.amount) || 0);
          todayDepositCount += 1;
        }
      });

      const anySorted = matched.slice().sort((a, b) => resolveDepMs(b) - resolveDepMs(a));
      const latest = approvedSorted[0] || anySorted[0];
      const latestMs = latest ? resolveDepMs(latest) : 0;
      const formattedTime = latest
        ? latest.time || (latestMs > 0 ? new Date(latestMs).toLocaleString('en-GB', { hour12: true }) : '—')
        : '—';

      map.set(u.id, {
        todayDepositAmount: +todayDepositAmount.toFixed(2),
        todayDepositCount,
        lastDepositAmount: latest ? Math.max(0, Number(latest.amount) || 0) : 0,
        lastDepositTime: formattedTime,
        lastDepositStatus: latest ? String(latest.status || '') : ''
      });
    });

    return map;
  }, [realUsers, depositRequests, tzOffsetMin, demoUserKeySet]);

  const handleInspectSecurityUser = (summary: any) => {
    const found =
      allUsers.find(
        (u) =>
          u.id === summary.id ||
          (summary.uid && u.uid === summary.uid) ||
          (summary.phone && u.phone === summary.phone)
      ) || ({
        ...summary,
        safeBalance: 0,
        vipLevel: 0,
        exp: 0,
        totalDeposited: 0,
        inviteCode: '',
        avatar: '',
        isLoggedIn: false,
        turnoverRequired: 0,
        turnoverCompleted: 0
      } as User);
    setControlUser(found);
    setTurnoverDraft(String(found.turnoverRequired || 0));
  };

  const handleBanAllOnIp = (ipAddr: string, clusterUsers: any[]) => {
    const unbannedTargets = clusterUsers.filter((cu) => {
      const live = allUsers.find((u) => u.id === cu.id || (cu.uid && u.uid === cu.uid));
      return live ? !live.isBanned : !cu.isBanned;
    });
    if (unbannedTargets.length === 0) {
      showToast(`All accounts on ${ipAddr} are already banned`);
      setConfirmBanIp(null);
      return;
    }
    unbannedTargets.forEach((cu) => {
      toggleUserBan(cu.id, `Multi-account cluster detected on IP ${ipAddr}`);
    });
    setConfirmBanIp(null);
    showToast(`Banned ${unbannedTargets.length} accounts sharing IP ${ipAddr}`);
    setTimeout(() => fetchIpSecurityReport(), 400);
  };

  const handleForceCrashNow = async () => {
    if (isCrashForcing) return;
    setIsCrashForcing(true);
    try {
      const res = await fetch(apiUrl('/api/crash/admin-force'), {
        method: 'POST',
        headers: buildAdminApiHeaders(),
        body: JSON.stringify({ game: crashControlGame })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.message || 'Unable to force crash right now');
      } else {
        setCrashLiveData({ state: data.state, pool: data.pool });
        showToast(`${crashControlGame.toUpperCase()} crashed at ${Number(data.state?.crashPoint || 1).toFixed(2)}x`);
      }
    } catch {
      showToast('Crash server unavailable');
    } finally {
      setIsCrashForcing(false);
    }
  };

  // =================== HANDLERS ===================
  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifyingLogin) return;
    setLoginError(null);
    setSessionConflict(null);

    if (!adminPhone.trim() || !adminPass.trim()) {
      setLoginError('Please enter both Admin Phone and Password');
      return;
    }
    setIsVerifyingLogin(true);
    try {
      const res = await adminLogin(adminPhone.trim(), adminPass.trim());
      if (!res.success) {
        setLoginError(res.message);
        if (res.sessionConflict) setSessionConflict(res.sessionConflict);
      } else {
        setLoginError(null);
        setSessionConflict(null);
        setAdminPhone('');
        setAdminPass('');
      }
    } finally {
      setIsVerifyingLogin(false);
    }
  };

  const copyTextSafely = (text: string, label = 'Copied!') => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast(label))
        .catch(() => {
          try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            showToast(label);
          } catch {
            showToast('Copy failed');
          }
        });
    } else {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(label);
      } catch {
        showToast('Copy failed');
      }
    }
  };

  const handleExportUsersCsv = () => {
    const header = [
      'UID',
      'Nickname',
      'Phone',
      'Email',
      'IP',
      'Same_IP_IDs',
      'VPN',
      'L1_Depositors',
      'L2_Depositors',
      'L3_Depositors',
      'Team_Deposit_BDT',
      'Balance',
      'Deposited',
      'Withdrawn',
      'Role',
      'Status',
      'Joined'
    ];
    const rows = realUsers.map((u) => {
      const cluster = getUserIpClusterInfo(u);
      const team = userTeamAuditMap.get(u.id);
      return [
        u.uid,
        `"${(u.nickname || '').replace(/"/g, '""')}"`,
        u.phone || '',
        u.email || '',
        u.lastIp || u.registeredIp || 'Unknown',
        cluster.count,
        u.isVpn ? 'YES' : 'NO',
        team?.l1Depositors || 0,
        team?.l2Depositors || 0,
        team?.l3Depositors || 0,
        Number(team?.totalTeamDeposit || 0).toFixed(2),
        Number(u.balance || 0).toFixed(2),
        Number(u.totalDeposited || 0).toFixed(2),
        Number(u.totalWithdrawn || 0).toFixed(2),
        getDisplayRole(u),
        u.isBanned ? 'BANNED' : 'ACTIVE',
        u.createdAt || u.lastLogin || ''
      ];
    });
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ewi777_users_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Users CSV exported!');
  };

  const handleForceOutcome = (outcome: 'AUTO' | 'RED' | 'GREEN' | 'VIOLET' | number) => {
    updateAdminSettings({
      nextWingoOutcome: outcome,
      nextWingoOutcomes: {
        ...(adminSettings.nextWingoOutcomes || { '30s': 'AUTO', '1m': 'AUTO', '3m': 'AUTO', '5m': 'AUTO' }),
        [selectedWingoMode]: outcome
      }
    });
    showToast(`FORCE RESULT -> WinGo ${selectedWingoMode}: ${outcome}`);
  };

  const handleQueueNumber = (num: number) => {
    const curQueue = adminSettings.queuedWingoOutcomes?.[selectedWingoMode] || [];
    const nextQueue = [...curQueue, num];
    updateAdminSettings({
      queuedWingoOutcomes: {
        ...(adminSettings.queuedWingoOutcomes || {}),
        [selectedWingoMode]: nextQueue
      }
    });
    showToast(`Queued #${num} for WinGo ${selectedWingoMode} (${nextQueue.length} in queue)`);
  };

  const handleClearQueue = () => {
    updateAdminSettings({
      queuedWingoOutcomes: {
        ...(adminSettings.queuedWingoOutcomes || {}),
        [selectedWingoMode]: []
      }
    });
    showToast(`Queue cleared for WinGo ${selectedWingoMode}`);
  };

  const handleForceEwiWingo = (outcome: 'AUTO' | 'RED' | 'GREEN' | 'VIOLET' | number) => {
    updateAdminSettings({
      nextEwiWingoOutcomes: {
        ...(adminSettings.nextEwiWingoOutcomes || { '15s': 'AUTO', '30s': 'AUTO', '1m': 'AUTO', '3m': 'AUTO' }),
        [selectedEwiMode]: outcome
      }
    });
    showToast(`FORCE RESULT -> Deshi WinGo ${selectedEwiMode}: ${outcome}`);
  };

  const handleQueueEwiWingo = (num: number) => {
    const curQueue = adminSettings.queuedEwiWingoOutcomes?.[selectedEwiMode] || [];
    const nextQueue = [...curQueue, num];
    updateAdminSettings({
      queuedEwiWingoOutcomes: {
        ...(adminSettings.queuedEwiWingoOutcomes || {}),
        [selectedEwiMode]: nextQueue
      }
    });
    showToast(`Queued #${num} for Deshi WinGo ${selectedEwiMode} (${nextQueue.length} in queue)`);
  };

  const handleClearEwiWingoQueue = () => {
    updateAdminSettings({
      queuedEwiWingoOutcomes: {
        ...(adminSettings.queuedEwiWingoOutcomes || {}),
        [selectedEwiMode]: []
      }
    });
    showToast(`Queue cleared for Deshi WinGo ${selectedEwiMode}`);
  };

  const handleForceK3 = (spec: string) => {
    updateAdminSettings({
      nextK3Outcomes: {
        ...(adminSettings.nextK3Outcomes || { '1m': 'AUTO', '3m': 'AUTO', '5m': 'AUTO', '10m': 'AUTO' }),
        [selectedK3Mode]: spec
      }
    });
    showToast(`FORCE RESULT -> Deshi K3 ${selectedK3Mode}: ${spec}`);
  };

  const handleQueueK3 = (spec: string) => {
    const curQueue = adminSettings.queuedK3Outcomes?.[selectedK3Mode] || [];
    const nextQueue = [...curQueue, spec];
    updateAdminSettings({
      queuedK3Outcomes: {
        ...(adminSettings.queuedK3Outcomes || {}),
        [selectedK3Mode]: nextQueue
      }
    });
    showToast(`Queued ${spec} for Deshi K3 ${selectedK3Mode} (${nextQueue.length} in queue)`);
  };

  const handleClearK3Queue = () => {
    updateAdminSettings({
      queuedK3Outcomes: {
        ...(adminSettings.queuedK3Outcomes || {}),
        [selectedK3Mode]: []
      }
    });
    showToast(`Queue cleared for Deshi K3 ${selectedK3Mode}`);
  };

  const handleForceD5 = (spec: string) => {
    updateAdminSettings({
      nextD5Outcomes: {
        ...(adminSettings.nextD5Outcomes || { '1m': 'AUTO', '3m': 'AUTO', '5m': 'AUTO', '10m': 'AUTO' }),
        [selectedD5Mode]: spec
      }
    });
    showToast(`FORCE RESULT -> Deshi 5D ${selectedD5Mode}: ${spec}`);
  };

  const handleQueueD5 = (spec: string) => {
    const curQueue = adminSettings.queuedD5Outcomes?.[selectedD5Mode] || [];
    const nextQueue = [...curQueue, spec];
    updateAdminSettings({
      queuedD5Outcomes: {
        ...(adminSettings.queuedD5Outcomes || {}),
        [selectedD5Mode]: nextQueue
      }
    });
    showToast(`Queued ${spec} for Deshi 5D ${selectedD5Mode} (${nextQueue.length} in queue)`);
  };

  const handleClearD5Queue = () => {
    updateAdminSettings({
      queuedD5Outcomes: {
        ...(adminSettings.queuedD5Outcomes || {}),
        [selectedD5Mode]: []
      }
    });
    showToast(`Queue cleared for Deshi 5D ${selectedD5Mode}`);
  };

  const handleSaveGame = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editGameModal?.title?.trim()) {
      showToast('Game title is required');
      return;
    }
    const existing = adminSettings.games || [];
    const slug =
      editGameModal.slug?.trim() ||
      editGameModal.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (editGameModal.id) {
      const updated = existing.map((g) =>
        g.id === editGameModal.id ? ({ ...g, ...editGameModal, slug } as GameItem) : g
      );
      updateAdminSettings({ games: updated });
      showToast('Game updated successfully!');
    } else {
      const created: GameItem = {
        id: `game_${Date.now()}`,
        slug,
        title: editGameModal.title.trim(),
        imageUrl: editGameModal.imageUrl?.trim() || '',
        category: (editGameModal.category as any) || 'Slots',
        url: editGameModal.url?.trim() || '',
        htmlCode: editGameModal.htmlCode || '',
        badge: editGameModal.badge?.trim() || 'HOT',
        price: editGameModal.price?.trim() || '',
        sortOrder: Number(editGameModal.sortOrder) || existing.length + 1,
        active: editGameModal.active !== false,
        featured: Boolean(editGameModal.featured),
        maintenance: Boolean(editGameModal.maintenance),
        targetTab: editGameModal.targetTab || 'wingo'
      };
      updateAdminSettings({ games: [...existing, created] });
      showToast('New game added!');
    }
    setEditGameModal(null);
  };

  const handleSaveBanner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerModal?.url.trim()) {
      showToast('Banner Image URL or upload is required');
      return;
    }
    const cur = adminSettings.banners || [];
    if (!bannerModal.id && cur.length >= 10) {
      showToast('Maximum 10 banners allowed! Edit or delete an existing banner first.');
      return;
    }
    if (bannerModal.id) {
      const next = cur
        .map((b) =>
          b.id === bannerModal.id
            ? {
                ...b,
                title: bannerModal.title.trim() || 'Official Banner',
                url: bannerModal.url.trim(),
                link: bannerModal.link.trim(),
                sortOrder: bannerModal.sortOrder,
                active: bannerModal.active
              }
            : b
        )
        .slice(0, 10);
      updateAdminSettings({ banners: next });
      showToast('Banner updated & synced!');
    } else {
      const created = {
        id: `ban_${Date.now()}`,
        title: bannerModal.title.trim() || 'Official Promotion',
        url: bannerModal.url.trim(),
        link: bannerModal.link.trim(),
        sortOrder: bannerModal.sortOrder,
        active: bannerModal.active
      };
      updateAdminSettings({ banners: [created, ...cur].slice(0, 10) });
      showToast('Banner published to all phones!');
    }
    setBannerModal(null);
  };

  const generateGiftCodeName = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 6; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
    return `DESHI${suffix}`;
  };

  const handleSaveGiftCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!giftModal) return;
    const codeUpper = giftModal.code.trim().toUpperCase();
    if (!codeUpper) {
      showToast('Gift code cannot be empty');
      return;
    }
    const isDepPct = giftModal.rewardType === 'deposit_percent';
    const depPct = Math.max(1, Number(giftModal.depositBonusPercent) || 200);
    const amt = isDepPct ? depPct : Math.max(1, Number(giftModal.amount) || 0);
    const maxC = Math.max(1, Number(giftModal.maxClaims) || 1);
    const turn = Math.max(0, Number(giftModal.turnoverAmount) || 0);
    const minBal = Math.max(0, Number(giftModal.minRequiredBalance) || 0);
    const expiresAt = giftModal.expiryDate ? new Date(giftModal.expiryDate).getTime() : 0;
    const reasonClean = giftModal.reason.trim() || giftModal.note.trim() || (isDepPct ? `${depPct}% Deposit Bonus` : 'Admin Gift Bonus');

    const existingList = adminSettings.activeGiftCodes;
    const cleanTargetUid = giftModal.targetUid.trim().toUpperCase();
    if (giftModal.isEdit && giftModal.originalCode) {
      const updated = existingList.map((c) =>
        c.code === giftModal.originalCode
          ? {
              ...c,
              code: codeUpper,
              rewardType: giftModal.rewardType,
              amount: amt,
              depositBonusPercent: isDepPct ? depPct : undefined,
              maxClaims: maxC,
              turnoverAmount: turn,
              expiresAt: isNaN(expiresAt) ? 0 : expiresAt,
              minRequiredBalance: minBal,
              targetUid: cleanTargetUid || undefined,
              reason: reasonClean,
              note: giftModal.note.trim() || reasonClean,
              active: giftModal.active
            }
          : c
      );
      updateAdminSettings({ activeGiftCodes: updated });
      showToast(`Gift code ${codeUpper} updated!`);
    } else {
      const created: GiftCodeItem = {
        code: codeUpper,
        rewardType: giftModal.rewardType,
        amount: amt,
        ...(isDepPct ? { depositBonusPercent: depPct } : {}),
        maxClaims: maxC,
        claimedCount: 0,
        turnoverAmount: turn,
        expiresAt: isNaN(expiresAt) ? 0 : expiresAt,
        createdAt: Date.now(),
        claimedBy: [],
        claimRecords: [],
        active: giftModal.active,
        minRequiredBalance: minBal,
        targetUid: cleanTargetUid || undefined,
        reason: reasonClean,
        note: giftModal.note.trim() || reasonClean
      };
      updateAdminSettings({
        activeGiftCodes: [created, ...existingList.filter((c) => c.code !== codeUpper)]
      });
      showToast(`Gift code ${codeUpper} created!`);
    }
    setTargetUserSearch('');
    setGiftModal(null);
  };

  const handleBulkGenerateCodes = (e: React.FormEvent) => {
    e.preventDefault();
    const count = Math.min(50, Math.max(1, Number(bulkCount) || 1));
    const isDepPct = bulkRewardType === 'deposit_percent';
    const depPct = Math.max(1, Number(bulkDepositPercent) || 200);
    const amt = isDepPct ? depPct : Math.max(1, Number(bulkAmount) || 100);
    const maxC = Math.max(1, Number(bulkMaxClaims) || 1);
    const turn = Math.max(0, Number(bulkTurnover) || 0);
    const reasonClean = bulkReason.trim() || bulkNote.trim() || (isDepPct ? `${depPct}% Deposit Bonus` : 'VIP Gift Reward');
    const generated: GiftCodeItem[] = [];
    for (let i = 0; i < count; i++) {
      generated.push({
        code: generateGiftCodeName(),
        rewardType: bulkRewardType,
        amount: amt,
        ...(isDepPct ? { depositBonusPercent: depPct } : {}),
        maxClaims: maxC,
        claimedCount: 0,
        turnoverAmount: turn,
        createdAt: Date.now() + i,
        claimedBy: [],
        claimRecords: [],
        active: true,
        minRequiredBalance: 0,
        reason: reasonClean,
        note: bulkNote.trim() || reasonClean
      });
    }
    updateAdminSettings({
      activeGiftCodes: [...generated, ...adminSettings.activeGiftCodes]
    });
    setBulkModalOpen(false);
    showToast(`Generated ${count} ${isDepPct ? `${depPct}% Deposit Bonus` : 'Gift'} codes!`);
  };

  const handleResolvePwTicket = async (id: string, matchedPassword: string | null) => {
    const newPass = tempPasswords[id] || matchedPassword || '123456';
    try {
      let adminToken = '';
      let sid = '';
      try {
        adminToken =
          sessionStorage.getItem('ewi777_admin_token') ||
          localStorage.getItem('ewi777_admin_token') ||
          '';
        sid =
          sessionStorage.getItem('ewi777_admin_session_id') ||
          localStorage.getItem('ewi777_admin_session_id') ||
          '';
      } catch {}
      await fetch(apiUrl('/api/password-requests/resolve'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminToken ? { 'x-admin-session': adminToken, Authorization: `Bearer ${adminToken}` } : {}),
          ...(sid ? { 'x-admin-session-id': sid } : {}),
          ...(user?.phone ? { 'x-admin-phone': normalizePhone(user.phone) } : {})
        },
        body: JSON.stringify({ id, tempPassword: newPass })
      });
    } catch {}
    const updated = pwRequests.map((r) =>
      r.id === id ? { ...r, status: 'resolved', tempPassword: newPass } : r
    );
    setPwRequests(updated);
    localStorage.setItem('ewi777_pw_requests', JSON.stringify(updated));
    showToast(`Password recovery resolved (${newPass})`);
  };

  // =================== LOGIN VIEW ===================
  if (!isAdminLoggedIn) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveTab(user.isLoggedIn ? 'home' : 'login', user.isLoggedIn ? '#/' : '#/login')}
              className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:text-slate-900 active:scale-95"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-50 border border-cyan-200">
              <span className="w-2 h-2 rounded-full bg-cyan-600" />
              <span className="text-[11px] font-bold text-cyan-800">
                Restricted Admin Portal
              </span>
            </div>
          </div>

          <div className="text-center space-y-2.5">
            <div className="inline-flex mx-auto">
              <Ewi777Logo height={48} logoUrl={adminSettings.appLogoUrl} />
            </div>
            <h1 className="font-black text-xl tracking-tight text-slate-900">SUPER CONTROLLER</h1>
            <p className="text-xs text-slate-500">
              Enter Administrator Phone &amp; Password to open Deshi Win Control Center
            </p>
          </div>

          <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-cyan-600" />
                <span>Admin Mobile Number</span>
              </label>
              <input
                type="tel"
                required
                value={adminPhone}
                onChange={(e) => {
                  setAdminPhone(e.target.value);
                  if (loginError) setLoginError(null);
                }}
                placeholder="Enter Admin Phone"
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-cyan-600" />
                <span>Admin Password</span>
              </label>
              <div className="relative">
                <input
                  type={showAdminPass ? 'text' : 'password'}
                  required
                  value={adminPass}
                  onChange={(e) => {
                    setAdminPass(e.target.value);
                    if (loginError) setLoginError(null);
                  }}
                  placeholder="Enter Admin Password"
                  className="w-full px-4 pr-11 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPass((p) => !p)}
                  aria-label={showAdminPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 p-1"
                >
                  {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {sessionConflict && (
              <div className="p-3.5 rounded-xl bg-cyan-50 border border-cyan-300 text-xs text-slate-800 space-y-2">
                <div className="font-black text-[#0891B2] uppercase">Active Session Locked On Another Device</div>
                <div className="font-mono text-[11px]">
                  Device: <strong>{sessionConflict.deviceName}</strong> • IP: <strong>{sessionConflict.ip}</strong>
                </div>
                <div className="text-[10px] text-slate-500">
                  Signed in: {sessionConflict.loggedInAt}. Take over that session now to enter on this device.
                </div>
                <button
                  type="button"
                  disabled={isVerifyingLogin}
                  onClick={async () => {
                    if (isVerifyingLogin || !adminPhone.trim() || !adminPass.trim()) return;
                    setIsVerifyingLogin(true);
                    setLoginError(null);
                    try {
                      const res = await adminLogin(adminPhone.trim(), adminPass.trim(), true);
                      if (!res.success) {
                        setLoginError(res.message);
                      } else {
                        setSessionConflict(null);
                        setAdminPhone('');
                        setAdminPass('');
                      }
                    } finally {
                      setIsVerifyingLogin(false);
                    }
                  }}
                  className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-black text-xs transition-all active:scale-98 disabled:opacity-60"
                >
                  {isVerifyingLogin ? 'Taking Over...' : 'Force Take Over & Login'}
                </button>
              </div>
            )}

            {loginError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 text-center">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={isVerifyingLogin}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-sm shadow-sm active:scale-98 transition-all hover:brightness-105 disabled:opacity-60"
            >
              {isVerifyingLogin ? 'Verifying...' : 'Open Super Controller'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // =================== FILTERED LISTS (REAL ACCOUNTS ONLY IN CORE QUEUES) ===================
  const filteredUsers = realUsers.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    const hasWallet = Boolean(
      (u.boundWallets && u.boundWallets.length > 0) || u.boundBkash || u.boundNagad || u.boundUsdt
    );
    const matchesSearch =
      !q ||
      (u.nickname || '').toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.verifiedEmail || '').toLowerCase().includes(q) ||
      (u.uid || '').toLowerCase().includes(q) ||
      (u.boundBkash || '').toLowerCase().includes(q) ||
      (u.boundNagad || '').toLowerCase().includes(q) ||
      (u.boundUsdt || '').toLowerCase().includes(q) ||
      Boolean(u.boundWallets?.some((w) => (w.number || '').toLowerCase().includes(q) || (w.accountName || '').toLowerCase().includes(q))) ||
      (u.lastIp || '').toLowerCase().includes(q) ||
      (u.registeredIp || '').toLowerCase().includes(q) ||
      (u.ipCountry || '').toLowerCase().includes(q) ||
      (u.ipIsp || '').toLowerCase().includes(q);
    if (!matchesSearch) return false;
    const role = getDisplayRole(u);
    if (userRoleFilter === 'ALL') return true;
    if (userRoleFilter === 'HAS_WALLET') return hasWallet;
    if (userRoleFilter === 'BANNED') return Boolean(u.isBanned);
    if (userRoleFilter === 'MULTI_IP') return getUserIpClusterCount(u) >= 2;
    if (userRoleFilter === 'VPN') return Boolean(u.isVpn);
    return role === userRoleFilter;
  });

  const filteredGames = gamesList
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((g) => {
      const q = gameSearch.trim().toLowerCase();
      return !q || g.title.toLowerCase().includes(q) || g.category.toLowerCase().includes(q);
    });

  const filteredDeposits = depositRequests.filter((d) => {
    if (isDemoRecord(d)) return false;
    const q = depSearch.trim().toLowerCase();
    const matchesQ =
      !q ||
      (d.userPhone || '').toLowerCase().includes(q) ||
      (d.trxId || '').toLowerCase().includes(q) ||
      (d.senderNumber || '').toLowerCase().includes(q) ||
      (d.orderId || '').toLowerCase().includes(q) ||
      (d.sessionId || '').toLowerCase().includes(q) ||
      (d.id || '').toLowerCase().includes(q);
    if (!matchesQ) return false;
    if (depChannelFilter !== 'all') {
      const mLower = String(d.method || '').toLowerCase();
      const chLower = String(d.channel || '').toLowerCase();
      const isBinaryUsdt = mLower === 'usdt' || chLower.includes('usdt') || chLower.includes('binary') || chLower.includes('binance');
      if (depChannelFilter === 'binary_usdt' && !isBinaryUsdt) return false;
      if (depChannelFilter === 'bkash_nagad' && isBinaryUsdt) return false;
    }
    if (depFilter === 'all') return true;
    return d.status === depFilter;
  });

  const filteredWithdraws = withdrawRequests.filter((w) => {
    if (isDemoRecord(w)) return false;
    if (wdFilter === 'all') return true;
    return w.status === wdFilter;
  });

  const filteredGiftCodes = adminSettings.activeGiftCodes.filter((c) => {
    const q = giftSearch.trim().toLowerCase();
    return (
      !q ||
      c.code.toLowerCase().includes(q) ||
      (c.note || '').toLowerCase().includes(q) ||
      (c.reason || '').toLowerCase().includes(q) ||
      (c.targetUid || '').toLowerCase().includes(q)
    );
  });

  const navItems: Array<{ id: AdminNavTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'users', label: 'All Users', icon: <Users className="w-4 h-4" /> },
    { id: 'user_directory', label: 'User', icon: <Users className="w-4 h-4" />, badge: realUsers.length || undefined },
    { id: 'leaders', label: 'Leader', icon: <Trophy className="w-4 h-4" />, badge: realUsers.filter((u) => getDisplayRole(u) === 'LEADER').length || undefined },
    { id: 'agents', label: 'Agent', icon: <ShieldCheck className="w-4 h-4" />, badge: realUsers.filter((u) => getDisplayRole(u) === 'AGENT').length || undefined },
    { id: 'same_ip', label: 'Same IP', icon: <ShieldAlert className="w-4 h-4" />, badge: effectiveIpReport.multiIpGroups.length || undefined },
    { id: 'games', label: 'Games', icon: <Gamepad2 className="w-4 h-4" /> },
    { id: 'wingo', label: 'WinGo / K3 / 5D', icon: <Flame className="w-4 h-4" /> },
    { id: 'banners', label: 'Banners', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'broadcast', label: 'Broadcast', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'deposits', label: 'Deposits', icon: <ArrowDownCircle className="w-4 h-4" />, badge: pendingDepCount || undefined },
    { id: 'withdraws', label: 'Withdraws', icon: <ArrowUpCircle className="w-4 h-4" />, badge: pendingWdCount || undefined },
    { id: 'support', label: 'Support & Chat', icon: <Headphones className="w-4 h-4" />, badge: openSupportCount || undefined },
    { id: 'giftcodes', label: 'Gift Codes', icon: <Gift className="w-4 h-4" /> },
    { id: 'mentors', label: 'Mentor Control', icon: <UserCheck className="w-4 h-4" />, badge: realUsers.filter((u) => u.isMentor).length || undefined },
    { id: 'demo', label: 'Demo Accounts', icon: <KeyRound className="w-4 h-4" />, badge: demoUsers.length || undefined },
    { id: 'access_logs', label: 'IP & Entry Logs', icon: <Globe className="w-4 h-4" />, badge: adminAccessLogs.length || undefined },
    { id: 'settings', label: 'App Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const tabTitles: Record<AdminNavTab, string> = {
    dashboard: 'DASHBOARD',
    users: 'ALL USERS',
    user_directory: 'USER DEPOSIT & IP AUDIT',
    leaders: 'LEADER ACCOUNTS',
    agents: 'AGENT ACCOUNTS',
    same_ip: 'SAME IP CLUSTER AUDIT',
    games: 'GAMES MANAGEMENT',
    wingo: 'WINGO / DESHI WINGO / K3 / 5D ENGINE',
    banners: 'BANNERS',
    broadcast: 'SYSTEM BROADCAST',
    deposits: 'DEPOSITS',
    withdraws: 'WITHDRAWS',
    support: 'SUPPORT TICKETS & DESHI WIN LIVE CHAT',
    giftcodes: 'GIFT CODES',
    mentors: 'MENTOR GOVERNANCE & AUDIT',
    demo: 'ISOLATED DEMO ACCOUNT GENERATOR',
    access_logs: 'VISITOR IP & ENTRY TIMELINE',
    settings: 'APP SETTINGS'
  };

  // Current WinGo Market Data
  const activeMarket = wingoMarkets[selectedWingoMode];
  const latestWingoResult = activeMarket?.history?.[0];
  const activePeriod = activeMarket?.period || '';
  const activeRem = activeMarket?.timeRemaining || 0;
  const activeQueue = adminSettings.queuedWingoOutcomes?.[selectedWingoMode] || [];
  const forcedSetting =
    adminSettings.nextWingoOutcomes?.[selectedWingoMode] ??
    adminSettings.nextWingoOutcome ??
    'AUTO';

  const getBallBg = (num: number) => {
    if (num === 0) return 'bg-gradient-to-br from-rose-500 to-purple-600';
    if (num === 5) return 'bg-gradient-to-br from-emerald-500 to-purple-600';
    if ([1, 3, 7, 9].includes(num)) return 'bg-emerald-500';
    return 'bg-rose-500';
  };

  return (
    <div className="h-[100dvh] overflow-hidden bg-[#F8FAFC] text-slate-900 flex flex-col md:flex-row font-sans">
      {/* =================== LEFT FIXED SIDEBAR (DESKTOP) =================== */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 z-30">
        {/* Brand Box */}
        <div className="p-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="flex-shrink-0">
              <Ewi777Logo height={44} logoUrl={adminSettings.appLogoUrl} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-black tracking-wider text-slate-900 truncate">
                CONTROLLER
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>Synced Live</span>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const active = navTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setNavTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer Actions */}
        <div className="p-3 border-t border-slate-200 space-y-2">
          <button
            type="button"
            onClick={() => setActiveTab(user.isLoggedIn ? 'home' : 'login')}
            className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to App</span>
          </button>
          <button
            type="button"
            onClick={adminLogout}
            className="w-full py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-black flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* =================== MAIN CONTENT AREA =================== */}
      <div className="flex-1 md:pl-60 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Bar */}
        <header className="flex-shrink-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 md:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab(user.isLoggedIn ? 'home' : 'login')}
              className="md:hidden p-1.5 rounded-lg bg-slate-100 text-slate-700"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base md:text-lg font-black tracking-wider bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] bg-clip-text text-transparent">
              {tabTitles[navTab]}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono text-slate-500 hidden sm:inline">
              <AdminLiveClock mode="datetime" />
            </span>
            <button
              type="button"
              onClick={adminLogout}
              className="md:hidden px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Mobile Horizontal Nav Strip */}
        <div className="md:hidden flex-shrink-0 flex gap-1.5 overflow-x-auto px-3 py-2 bg-white border-b border-slate-200 no-scrollbar">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setNavTab(item.id)}
              className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold ${
                navTab === item.id
                  ? 'bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="px-1.5 rounded-full bg-rose-600 text-white text-[9px] font-black">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* =================== TAB BODY =================== */}
        <main
          ref={adminMainScrollRef}
          className="flex-1 overflow-y-auto [overflow-anchor:none] overscroll-y-contain p-4 md:p-6 space-y-6 max-w-[1400px] w-full mx-auto"
        >
          {/* Quick Top Action Bar beside Dashboard & All Users */}
          <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap items-center gap-1.5 shadow-2xs">
            {(
              [
                { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
                { id: 'users', label: 'All Users', icon: <Users className="w-3.5 h-3.5" />, count: realUsers.length },
                { id: 'user_directory', label: 'User', icon: <Users className="w-3.5 h-3.5" />, count: realUsers.length },
                { id: 'leaders', label: 'Leader', icon: <Trophy className="w-3.5 h-3.5" />, count: realUsers.filter((u) => getDisplayRole(u) === 'LEADER').length },
                { id: 'agents', label: 'Agent', icon: <ShieldCheck className="w-3.5 h-3.5" />, count: realUsers.filter((u) => getDisplayRole(u) === 'AGENT').length },
                { id: 'same_ip', label: 'Same IP', icon: <ShieldAlert className="w-3.5 h-3.5" />, count: effectiveIpReport.multiIpGroups.length }
              ] as Array<{ id: AdminNavTab; label: string; icon: React.ReactNode; count?: number }>
            ).map((qb) => {
              const active = navTab === qb.id;
              return (
                <button
                  key={qb.id}
                  type="button"
                  onClick={() => setNavTab(qb.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white shadow-xs'
                      : 'bg-slate-50 hover:bg-cyan-50 text-slate-700 border border-slate-200/80'
                  }`}
                >
                  {qb.icon}
                  <span>{qb.label}</span>
                  {qb.count !== undefined && (
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        active ? 'text-cyan-200' : 'text-cyan-700'
                      }`}
                    >
                      ({qb.count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* ---------------- 1. DASHBOARD ---------------- */}
          {navTab === 'dashboard' && (
            <div className="space-y-5">
              {/* Row 1 KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs">
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">TOTAL USERS</div>
                    <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">{realUsers.length}</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-100 text-cyan-700 flex items-center justify-center flex-shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs">
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">TOTAL GAMES</div>
                    <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">{gamesList.length}</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 text-sky-700 flex items-center justify-center flex-shrink-0">
                    <Gamepad2 className="w-5 h-5" />
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">TOTAL BALANCE</div>
                    <div className="text-xl sm:text-2xl font-black text-emerald-700 font-mono tabular-nums mt-1 truncate">
                      ৳{totalUserBalance.toFixed(2)}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                    <DollarSign className="w-5 h-5" />
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs">
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">BANNED USERS</div>
                    <div className="text-2xl font-black text-rose-600 font-mono tabular-nums mt-1">{bannedCount}</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                    <Ban className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* Row 2 KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <button
                  type="button"
                  onClick={() => setNavTab('deposits')}
                  className="bg-white border border-slate-200 hover:border-cyan-300 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs text-left transition-colors"
                >
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">PENDING DEP</div>
                    <div className="text-2xl font-black text-cyan-700 font-mono tabular-nums mt-1">{pendingDepCount}</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-100 text-cyan-700 flex items-center justify-center flex-shrink-0">
                    <ArrowDownCircle className="w-5 h-5" />
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setNavTab('withdraws')}
                  className="bg-white border border-slate-200 hover:border-rose-300 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs text-left transition-colors"
                >
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">PENDING WD</div>
                    <div className="text-2xl font-black text-rose-600 font-mono tabular-nums mt-1">{pendingWdCount}</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                    <ArrowUpCircle className="w-5 h-5" />
                  </div>
                </button>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">GIFT CLAIMED ৳</div>
                    <div className="text-xl sm:text-2xl font-black text-cyan-700 font-mono tabular-nums mt-1 truncate">
                      ৳{giftClaimedTotal.toFixed(2)}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center flex-shrink-0">
                    <Gift className="w-5 h-5" />
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs">
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">ACTIVE BANNERS</div>
                    <div className="text-2xl font-black text-slate-900 font-mono tabular-nums mt-1">{activeBannersCount}</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center flex-shrink-0">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* Financial Profit Summary (Today + Selected Date + All Time + Daily Ledger) */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-black text-cyan-700 tracking-wider uppercase flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4" />
                      <span>DAILY &amp; TOTAL FINANCIAL PROFIT SUMMARY</span>
                    </h3>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Approved Deposits minus Completed Withdraws ({formatOffsetLabel(tzOffsetMin)})
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-cyan-700" />
                      <span>Check Date:</span>
                    </label>
                    <input
                      type="date"
                      value={financeDateDraft}
                      onChange={(e) => setFinanceDateDraft(e.target.value || financialStats.todayKey)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-bold text-slate-800"
                    />
                  </div>
                </div>

                {/* Today + Selected Date + All Time Cards */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                    <div className="text-[10px] font-bold text-emerald-700 uppercase">Today Deposit</div>
                    <div className="text-lg font-black font-mono text-emerald-700 mt-0.5">
                      ৳{financialStats.todayDep.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500">{financialStats.todayDepCount} approved</div>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200">
                    <div className="text-[10px] font-bold text-rose-700 uppercase">Today Withdraw</div>
                    <div className="text-lg font-black font-mono text-rose-600 mt-0.5">
                      ৳{financialStats.todayWd.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500">{financialStats.todayWdCount} completed</div>
                  </div>
                  <div className="p-3 rounded-xl bg-cyan-50/80 border border-cyan-200">
                    <div className="text-[10px] font-bold text-cyan-800 uppercase">Today Net Profit</div>
                    <div
                      className={`text-lg font-black font-mono mt-0.5 ${
                        financialStats.todayProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {financialStats.todayProfit >= 0 ? '+' : '-'}৳
                      {Math.abs(financialStats.todayProfit).toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500">{financialStats.todayKey}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Total Deposit</div>
                    <div className="text-lg font-black font-mono text-emerald-700 mt-0.5">
                      ৳{financialStats.totalDep.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500">{financialStats.totalDepCount} approved</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Total Withdraw</div>
                    <div className="text-lg font-black font-mono text-rose-600 mt-0.5">
                      ৳{financialStats.totalWd.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500">{financialStats.totalWdCount} completed</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0B2235] text-white border border-slate-800">
                    <div className="text-[10px] font-bold text-cyan-200 uppercase">Total Net Profit</div>
                    <div
                      className={`text-lg font-black font-mono mt-0.5 ${
                        financialStats.totalProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {financialStats.totalProfit >= 0 ? '+' : '-'}৳
                      {Math.abs(financialStats.totalProfit).toLocaleString()}
                    </div>
                    <div className="text-[10px] text-cyan-100/75">All-Time</div>
                  </div>
                </div>

                {/* Selected Date Readout (when browsing historical dates) */}
                {financialStats.targetDateKey !== financialStats.todayKey && (
                  <div className="p-3 rounded-xl bg-cyan-50/70 border border-cyan-200 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
                    <span className="font-black text-cyan-900">
                      Date Filter ({financialStats.targetDateKey}):
                    </span>
                    <div className="flex flex-wrap items-center gap-4 font-mono">
                      <span className="text-emerald-700 font-bold">
                        Deposit: ৳{financialStats.selectedDep.toLocaleString()} ({financialStats.selectedDepCount})
                      </span>
                      <span className="text-rose-600 font-bold">
                        Withdraw: ৳{financialStats.selectedWd.toLocaleString()} ({financialStats.selectedWdCount})
                      </span>
                      <span
                        className={`font-black ${
                          financialStats.selectedProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        Net Profit: {financialStats.selectedProfit >= 0 ? '+' : '-'}৳
                        {Math.abs(financialStats.selectedProfit).toLocaleString()}
                      </span>
                    </div>
                  </div>
                )}

                {/* 14-Day Revenue & Deposit/Withdraw SVG Analytics Chart */}
                {financialStats.dailyRows.length > 0 && (() => {
                  const chartRows = [...financialStats.dailyRows].slice(0, 14).reverse();
                  const maxVal = Math.max(
                    100,
                    ...chartRows.map((r) => Math.max(r.depAmount, r.wdAmount))
                  );
                  const chartW = Math.max(360, chartRows.length * 44);
                  const chartH = 148;
                  const padL = 10;
                  const padB = 24;
                  const plotH = chartH - padB - 14;
                  return (
                    <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-800 uppercase tracking-wider">
                          <BarChart3 className="w-3.5 h-3.5 text-cyan-700" />
                          <span>14-Day Cashflow Analytics</span>
                        </div>
                        <div className="flex items-center gap-3 text-[10px] font-bold text-slate-600">
                          <span className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                            <span>Deposits</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
                            <span>Withdraws</span>
                          </span>
                          <span className="text-cyan-700 hidden sm:inline">(Click any day to inspect)</span>
                        </div>
                      </div>

                      <div className="w-full overflow-x-auto no-scrollbar">
                        <svg
                          viewBox={`0 0 ${chartW} ${chartH}`}
                          className="w-full min-w-[340px] h-36 select-none"
                        >
                          {[0.25, 0.5, 0.75, 1].map((pct) => {
                            const y = 14 + plotH * (1 - pct);
                            return (
                              <line
                                key={pct}
                                x1={padL}
                                y1={y}
                                x2={chartW - 8}
                                y2={y}
                                stroke="#E2E8F0"
                                strokeWidth="1"
                                strokeDasharray="3 3"
                              />
                            );
                          })}
                          <line
                            x1={padL}
                            y1={14 + plotH}
                            x2={chartW - 8}
                            y2={14 + plotH}
                            stroke="#CBD5E1"
                            strokeWidth="1"
                          />
                          {chartRows.map((row, idx) => {
                            const slotW = (chartW - padL - 12) / chartRows.length;
                            const gx = padL + idx * slotW + slotW * 0.16;
                            const barW = Math.max(6, Math.min(13, slotW * 0.28));
                            const depH = Math.max(2, (row.depAmount / maxVal) * plotH);
                            const wdH = Math.max(2, (row.wdAmount / maxVal) * plotH);
                            const selected = row.dateKey === financialStats.targetDateKey;
                            return (
                              <g
                                key={row.dateKey}
                                onClick={() => setFinanceDateDraft(row.dateKey)}
                                className="cursor-pointer"
                              >
                                {selected && (
                                  <rect
                                    x={padL + idx * slotW + 2}
                                    y={6}
                                    width={slotW - 4}
                                    height={plotH + 10}
                                    rx="6"
                                    fill="#ECFEFF"
                                    stroke="#06B6D4"
                                    strokeWidth="1"
                                  />
                                )}
                                <rect
                                  x={gx}
                                  y={14 + plotH - depH}
                                  width={barW}
                                  height={depH}
                                  rx="3"
                                  fill="#10B981"
                                >
                                  <title>{`${row.dateKey} Deposit: ৳${row.depAmount.toLocaleString()}`}</title>
                                </rect>
                                <rect
                                  x={gx + barW + 3}
                                  y={14 + plotH - wdH}
                                  width={barW}
                                  height={wdH}
                                  rx="3"
                                  fill="#F43F5E"
                                >
                                  <title>{`${row.dateKey} Withdraw: ৳${row.wdAmount.toLocaleString()}`}</title>
                                </rect>
                                <text
                                  x={padL + idx * slotW + slotW / 2}
                                  y={chartH - 6}
                                  textAnchor="middle"
                                  fontSize="9"
                                  fontWeight={selected ? '800' : '600'}
                                  fill={selected ? '#0E7490' : '#64748B'}
                                >
                                  {row.dateKey.slice(5)}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    </div>
                  );
                })()}

                {/* Day-by-Day Historical Breakdown Table */}
                {financialStats.dailyRows.length > 0 && (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="max-h-52 overflow-y-auto overflow-x-auto">
                      <table className="w-full text-left text-xs tabular-nums">
                        <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase border-b border-slate-200 sticky top-0">
                          <tr>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2">Deposit (Count)</th>
                            <th className="px-3 py-2">Withdraw (Count)</th>
                            <th className="px-3 py-2 text-right">Net Profit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono">
                          {financialStats.dailyRows.map((row) => (
                            <tr
                              key={row.dateKey}
                              onClick={() => setFinanceDateDraft(row.dateKey)}
                              className={`cursor-pointer hover:bg-slate-50 ${
                                row.dateKey === financialStats.targetDateKey ? 'bg-cyan-50/50' : ''
                              }`}
                            >
                              <td className="px-3 py-2 font-bold text-slate-800">
                                {row.dateKey}
                                {row.dateKey === financialStats.todayKey ? ' (Today)' : ''}
                              </td>
                              <td className="px-3 py-2 text-emerald-700 font-bold">
                                ৳{row.depAmount.toLocaleString()} ({row.depCount})
                              </td>
                              <td className="px-3 py-2 text-rose-600 font-bold">
                                ৳{row.wdAmount.toLocaleString()} ({row.wdCount})
                              </td>
                              <td
                                className={`px-3 py-2 text-right font-black ${
                                  row.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {row.profit >= 0 ? '+' : '-'}৳{Math.abs(row.profit).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                {/* Per-Channel Deposit / Withdraw / Net Profit Breakdown */}
                <div className="border border-cyan-200/80 rounded-xl overflow-hidden">
                  <div className="bg-cyan-50/70 px-3 py-2 flex items-center justify-between border-b border-cyan-100">
                    <span className="text-[11px] font-black text-cyan-900 uppercase tracking-wider">
                      Per-Channel Deposit, Withdraw &amp; Net Profit Breakdown
                    </span>
                    <span className="text-[10px] font-bold text-slate-500">bKash · Nagad · USDT · Custom Gateways</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2">Channel</th>
                          <th className="px-3 py-2">Approved Deposits</th>
                          <th className="px-3 py-2">Completed Withdraws</th>
                          <th className="px-3 py-2 text-right">Net Profit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {financialStats.channelRows.map((row) => (
                          <tr key={row.channel} className="hover:bg-slate-50">
                            <td className="px-3 py-2 font-sans font-black text-slate-800">{row.channel}</td>
                            <td className="px-3 py-2 text-emerald-700 font-bold">
                              ৳{row.depAmount.toLocaleString()} ({row.depCount})
                            </td>
                            <td className="px-3 py-2 text-rose-600 font-bold">
                              ৳{row.wdAmount.toLocaleString()} ({row.wdCount})
                            </td>
                            <td
                              className={`px-3 py-2 text-right font-black ${
                                row.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              {row.profit >= 0 ? '+' : '-'}৳{Math.abs(row.profit).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Row 3 Recent Activity Columns */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Recent Deposits */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black text-cyan-700 tracking-wider">↘ RECENT DEPOSITS</h3>
                    <button
                      type="button"
                      onClick={() => setNavTab('deposits')}
                      className="text-[10px] text-slate-500 hover:text-slate-900 font-bold"
                    >
                      View All →
                    </button>
                  </div>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {depositRequests.length === 0 ? (
                      <div className="text-xs text-slate-500 py-6 text-center">No deposits yet</div>
                    ) : (
                      depositRequests.slice(0, 8).map((d) => (
                        <div
                          key={d.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-800">{d.userPhone || d.senderNumber}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              ৳{d.amount.toFixed(2)} • {d.method}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${
                              d.status === 'approved'
                                ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                                : d.status === 'rejected'
                                ? 'bg-rose-50 border border-rose-200 text-rose-600'
                                : 'bg-cyan-50 text-cyan-700'
                            }`}
                          >
                            {d.status === 'approved' ? 'COMPLETE' : d.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Recent Withdraws */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black text-rose-600 tracking-wider">↗ RECENT WITHDRAWS</h3>
                    <button
                      type="button"
                      onClick={() => setNavTab('withdraws')}
                      className="text-[10px] text-slate-500 hover:text-slate-900 font-bold"
                    >
                      View All →
                    </button>
                  </div>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {withdrawRequests.length === 0 ? (
                      <div className="text-xs text-slate-500 py-6 text-center">No withdraws yet</div>
                    ) : (
                      withdrawRequests.slice(0, 8).map((w) => (
                        <div
                          key={w.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-800">{w.userName || w.userPhone}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              ৳{w.amount.toFixed(2)} • {w.method}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${
                              w.status === 'completed'
                                ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                                : w.status === 'rejected'
                                ? 'bg-rose-50 border border-rose-200 text-rose-600'
                                : w.status === 'processing'
                                ? 'bg-cyan-500/20 text-cyan-700'
                                : 'bg-blue-500/20 text-cyan-700'
                            }`}
                          >
                            {w.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Recent Gift Claims */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black text-cyan-700 tracking-wider">🎁 RECENT GIFT CLAIMS</h3>
                    <button
                      type="button"
                      onClick={() => setNavTab('giftcodes')}
                      className="text-[10px] text-slate-500 hover:text-slate-900 font-bold"
                    >
                      View All →
                    </button>
                  </div>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {recentGiftClaims.length === 0 ? (
                      <div className="text-xs text-slate-500 py-6 text-center">No gift claims yet</div>
                    ) : (
                      recentGiftClaims.map((rc, i) => (
                        <div
                          key={`${rc.code}_${i}`}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-800">{rc.nickname || rc.contact}</div>
                            <div className="text-[10px] text-slate-500 font-mono">{rc.code}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-700 text-[10px] font-black font-mono">
                            +৳{rc.amount.toFixed(2)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Row 4: Live Admin Panel Visitor IP & Entry Duration Feed */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-cyan-700" />
                    <h3 className="text-xs font-black text-cyan-700 tracking-wider uppercase">
                      RECENT ADMIN VISITORS (IP & ENTRY TIME)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNavTab('access_logs')}
                    className="text-[10px] text-slate-700 hover:text-cyan-700 font-bold px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    Open Full IP Monitor ({adminAccessLogs.length}) →
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {adminAccessLogs.length === 0 ? (
                    <div className="col-span-full text-xs text-slate-500 py-5 text-center">
                      No IP access entries recorded yet.
                    </div>
                  ) : (
                    adminAccessLogs.slice(0, 6).map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-mono font-black text-slate-900 flex items-center gap-1.5">
                            <span className="text-cyan-700">{log.ip}</span>
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono truncate mt-0.5">
                            Entry: {log.enteredAt}
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                              log.action === 'login_success'
                                ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                                : log.action === 'login_failed'
                                ? 'bg-rose-50 border border-rose-200 text-rose-600'
                                : log.action === 'login_step1'
                                ? 'bg-cyan-50 text-cyan-700'
                                : 'bg-blue-500/20 text-cyan-700'
                            }`}
                          >
                            {log.action.replace('_', ' ')}
                          </span>
                          <div className="text-[10px] text-cyan-700 font-mono font-bold mt-1">
                            {formatElapsedDuration(log.enteredAtMs, nowMs)} • Stay {formatStaySeconds(log.staySeconds, log.lastSeenAtMs, log.enteredAtMs)}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ---------------- 2. ALL USERS ---------------- */}
          {navTab === 'users' && (
            <div className="space-y-4">
              {/* Filter & Actions Bar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search name, phone, UID, wallet number..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-cyan-400"
                    />
                  </div>
                  <select
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value as any)}
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 outline-none"
                  >
                    <option value="ALL">All Users</option>
                    <option value="HAS_WALLET">Has Withdraw Wallet</option>
                    <option value="USER">USER</option>
                    <option value="AGENT">AGENT</option>
                    <option value="LEADER">LEADER</option>
                    <option value="MULTI_IP">Multi-IP Accounts</option>
                    <option value="VPN">VPN Users</option>
                    <option value="BANNED">BANNED</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setUserRoleFilter((f) => (f === 'HAS_WALLET' ? 'ALL' : 'HAS_WALLET'))}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border transition-all ${
                      userRoleFilter === 'HAS_WALLET'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    Has Wallet: {realUsers.filter((u) => Boolean((u.boundWallets && u.boundWallets.length > 0) || u.boundBkash || u.boundNagad || u.boundUsdt)).length}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserRoleFilter((f) => (f === 'MULTI_IP' ? 'ALL' : 'MULTI_IP'))}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border transition-all ${
                      userRoleFilter === 'MULTI_IP'
                        ? 'bg-cyan-600 text-white border-cyan-600'
                        : 'bg-cyan-50 text-cyan-800 border-cyan-200 hover:bg-cyan-100'
                    }`}
                  >
                    Multi-IP: {realUsers.filter((u) => getUserIpClusterCount(u) >= 2).length}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserRoleFilter((f) => (f === 'VPN' ? 'ALL' : 'VPN'))}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border transition-all ${
                      userRoleFilter === 'VPN'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    VPN Flagged: {realUsers.filter((u) => Boolean(u.isVpn)).length}
                  </button>
                  <span className="text-xs text-slate-500 font-mono">{filteredUsers.length} shown</span>
                </div>

                <button
                  onClick={handleExportUsersCsv}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-black text-slate-900 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-700" />
                  <span>EXPORT CSV</span>
                </button>
              </div>

              {/* Users Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">USER</th>
                        <th className="px-4 py-3">UID</th>
                        <th className="px-4 py-3">WITHDRAW WALLETS</th>
                        <th className="px-4 py-3">IP &amp; MULTI-ID</th>
                        <th className="px-4 py-3">L1 / L2 / L3 TEAM</th>
                        <th className="px-4 py-3">PASSWORD</th>
                        <th className="px-4 py-3">BALANCE</th>
                        <th className="px-4 py-3">DEPOSIT</th>
                        <th className="px-4 py-3">WITHDRAW</th>
                        <th className="px-4 py-3">ROLE</th>
                        <th className="px-4 py-3">JOINED</th>
                        <th className="px-4 py-3 text-right">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={12} className="py-10 text-center text-slate-500">
                            No users match your search.
                          </td>
                        </tr>
                      ) : (
                          filteredUsers
                          .slice((usersPage - 1) * ADMIN_PAGE_SIZE, usersPage * ADMIN_PAGE_SIZE)
                          .map((u) => {
                          const role = getDisplayRole(u);
                          const cluster = getUserIpClusterInfo(u);
                          const team = userTeamAuditMap.get(u.id);
                          const displayIp = u.lastIp || u.registeredIp || 'Unknown';
                          return (
                            <tr key={u.id} className="hover:bg-slate-50 transition-colors align-top">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white font-black text-xs flex items-center justify-center overflow-hidden flex-shrink-0">
                                    {u.avatar ? (
                                      <img src={u.avatar} alt="" className="w-full h-full object-cover" />
                                    ) : (
                                      (u.nickname || 'U')[0].toUpperCase()
                                    )}
                                  </div>
                                  <div>
                                      <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                                        <span>{u.nickname}</span>
                                        {u.isMentor && (
                                          <span className="px-1.5 py-0.2 rounded bg-teal-600 text-[9px] text-white font-black">
                                            MENTOR
                                          </span>
                                        )}
                                        {u.isBanned && (
                                          <span className="px-1.5 py-0.2 rounded bg-rose-600 text-[9px] text-white font-black">
                                            BANNED
                                          </span>
                                        )}
                                      </div>
                                    <div className="text-[10px] text-slate-500 font-mono">
                                      {u.phone || u.email || u.id}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono font-bold text-slate-700">{u.uid}</td>
                              <td className="px-4 py-3 min-w-[170px]">
                                {(() => {
                                  const walletList: Array<{ type: string; number: string }> = [];
                                  const seenW = new Set<string>();
                                  const addW = (type: string, num?: string) => {
                                    const clean = String(num || '').trim();
                                    const k = normalizePhone(clean) || clean.replace(/\D/g, '');
                                    if (!clean || !k || seenW.has(k)) return;
                                    seenW.add(k);
                                    walletList.push({ type, number: clean });
                                  };
                                  (u.boundWallets || []).forEach((w) => addW(w.type, w.number));
                                  addW('bKash', u.boundBkash);
                                  addW('Nagad', u.boundNagad);
                                  if (walletList.length === 0 && !u.boundUsdt) {
                                    return <span className="text-[11px] text-slate-400">Not bound</span>;
                                  }
                                  return (
                                    <div className="space-y-1">
                                      {walletList.map((w) => (
                                        <button
                                          key={`${u.id}_${w.type}_${w.number}`}
                                          type="button"
                                          onClick={() => copyTextSafely(w.number, `Copied ${w.type}: ${w.number}`)}
                                          className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-100 hover:bg-cyan-50 border border-slate-200 text-[10px] font-mono text-slate-800 w-fit"
                                          title="Copy wallet number"
                                        >
                                          <span className={`font-black ${w.type === 'bKash' ? 'text-[#E2136E]' : w.type === 'Nagad' ? 'text-orange-600' : 'text-cyan-700'}`}>
                                            {w.type}
                                          </span>
                                          <span className="font-bold">{w.number}</span>
                                          <Copy className="w-2.5 h-2.5 text-slate-400" />
                                        </button>
                                      ))}
                                      {u.boundUsdt && (
                                        <button
                                          type="button"
                                          onClick={() => copyTextSafely(u.boundUsdt || '', 'Copied USDT address')}
                                          className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-mono text-emerald-800 max-w-[165px]"
                                          title={u.boundUsdt}
                                        >
                                          <span className="font-black">USDT</span>
                                          <span className="truncate">{u.boundUsdt}</span>
                                        </button>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>
                              <td className="px-4 py-3 min-w-[180px]">
                                <div className="font-mono font-bold text-[11px] text-cyan-800">{displayIp}</div>
                                {u.registeredIp && u.registeredIp !== displayIp && (
                                  <div className="text-[10px] font-mono text-slate-500">
                                    Reg: {u.registeredIp}
                                  </div>
                                )}
                                <div className="mt-1 flex flex-wrap items-center gap-1">
                                  {u.isVpn ? (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-600 text-[9px] text-white font-black">
                                      VPN DETECTED
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[9px] text-emerald-700 font-black">
                                      CLEAN IP
                                    </span>
                                  )}
                                  {cluster.count >= 2 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const ipKey = cluster.ip || displayIp;
                                        const bucket = effectiveIpReport.ipBuckets.get(ipKey) || cluster.peers;
                                        setSameIpModalGroup({ ip: ipKey, users: bucket });
                                      }}
                                      className="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 border border-amber-300 text-[9px] text-amber-900 font-black tabular-nums transition-colors"
                                      title="Click to view all accounts on this IP"
                                    >
                                      SAME IP ({cluster.count} IDs)
                                    </button>
                                  )}
                                </div>
                                {u.isVpn && (
                                  <div className="text-[10px] text-rose-700 font-bold mt-0.5">
                                    {u.vpnReason || u.ipIsp || 'Proxy/Datacenter'} {u.ipCountry ? `(${u.ipCountry})` : ''}
                                  </div>
                                )}
                                {cluster.count >= 2 && (
                                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                                    {cluster.peers.map((peer) => (
                                      <button
                                        key={peer.uid || peer.id}
                                        type="button"
                                        onClick={() => handleInspectSecurityUser(peer)}
                                        className={`px-1.5 py-0.2 rounded font-mono font-bold border transition-colors ${
                                          peer.uid === u.uid
                                            ? 'bg-cyan-600 text-white border-cyan-600'
                                            : peer.isBanned
                                            ? 'bg-rose-50 text-rose-700 border-rose-200 line-through'
                                            : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                        }`}
                                        title={`Inspect ${peer.nickname} (${peer.uid})`}
                                      >
                                        {peer.uid || peer.id}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 min-w-[205px]">
                                <div className="font-mono text-[10px] font-bold text-slate-800 space-y-0.5 tabular-nums">
                                  <div>
                                    L1: <span className="text-cyan-700">{team?.l1Depositors || 0}/{team?.l1Count || 0}</span> · ৳{Math.round(team?.l1Deposit || 0).toLocaleString()}
                                  </div>
                                  <div>
                                    L2: <span className="text-cyan-700">{team?.l2Depositors || 0}/{team?.l2Count || 0}</span> · ৳{Math.round(team?.l2Deposit || 0).toLocaleString()}
                                  </div>
                                  <div>
                                    L3: <span className="text-cyan-700">{team?.l3Depositors || 0}/{team?.l3Count || 0}</span> · ৳{Math.round(team?.l3Deposit || 0).toLocaleString()}
                                  </div>
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-black border tabular-nums ${
                                      team?.allLevels25Ok && (team?.totalDepositors || 0) >= 5
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-slate-100 text-slate-700 border-slate-200'
                                    }`}
                                  >
                                    {team?.totalDepositors || 0}/5 · ৳{Math.round(team?.totalTeamDeposit || 0).toLocaleString()} {team?.allLevels25Ok ? '· 25%+ OK' : '· Need 25%+'}
                                  </span>
                                  {team?.teamDirty ? (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[9px] font-black">
                                      Team Same IP/VPN
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-black">
                                      Team Clean
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono">
                                {u.loginPassword ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(u.loginPassword || '').catch(() => {});
                                      showToast(`Copied password for ${u.uid}`);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-cyan-700 text-[11px] font-bold"
                                    title="Click to copy password"
                                  >
                                    <span>{u.loginPassword}</span>
                                    <Copy className="w-3 h-3" />
                                  </button>
                                ) : (
                                  <span className="text-slate-600">—</span>
                                )}
                              </td>
                              <td className="px-4 py-3 font-mono font-black text-cyan-700">
                                <div>৳{Number(u.balance || 0).toFixed(2)}</div>
                                {Number(u.lockedBalance || 0) > 0 && (
                                  <div className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-[9px] font-black text-amber-800">
                                    <Lock className="w-2.5 h-2.5" />
                                    <span>Hold: ৳{Number(u.lockedBalance || 0).toFixed(2)}</span>
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 font-mono font-bold text-emerald-600">
                                ৳{Number(u.totalDeposited || 0).toFixed(2)}
                              </td>
                              <td className="px-4 py-3 font-mono font-bold text-rose-600">
                                ৳{Number(u.totalWithdrawn || 0).toFixed(2)}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                    role === 'LEADER'
                                      ? 'bg-purple-50 border border-purple-200 text-purple-700'
                                      : role === 'AGENT'
                                      ? 'bg-cyan-50 border border-cyan-200 text-cyan-700'
                                      : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                                  }`}
                                >
                                  {role}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                                {(u.createdAt || u.lastLogin || '').slice(0, 10) || '—'}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {Number(u.lockedBalance || 0) > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReleaseModalUser(u);
                                        setReleaseDraft('');
                                      }}
                                      className="px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black inline-flex items-center gap-1 active:scale-95"
                                      title="Release Partial or Full Hold Balance"
                                    >
                                      <Unlock className="w-3 h-3" />
                                      <span>Release</span>
                                    </button>
                                  ) : Number(u.balance || 0) > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => holdUserBalance(u.id)}
                                      className="px-2 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black inline-flex items-center gap-1 active:scale-95"
                                      title="Hold Balance (Block Gameplay & Withdraw)"
                                    >
                                      <Lock className="w-3 h-3" />
                                      <span>Hold</span>
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    onClick={() => adminToggleUserMentor(u.id, !u.isMentor)}
                                    className={`px-2 py-1.5 rounded-lg text-[10px] font-black inline-flex items-center gap-1 active:scale-95 transition-colors ${
                                      u.isMentor
                                        ? 'bg-teal-600 hover:bg-teal-700 text-white'
                                        : 'bg-slate-100 hover:bg-teal-50 text-slate-700 border border-slate-200'
                                    }`}
                                    title={u.isMentor ? 'Revoke Mentor Portal access' : 'Assign as Mentor'}
                                  >
                                    <UserCheck className="w-3 h-3" />
                                    <span>{u.isMentor ? 'Mentor ✓' : 'Make Mentor'}</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      setControlUser(u);
                                      setTurnoverDraft(String(u.turnoverRequired || 0));
                                      setHoldDraft('');
                                      setReleaseDraft('');
                                    }}
                                    className="p-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white active:scale-95"
                                    title="User Control"
                                  >
                                    <Sliders className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setBalanceModalUser(u);
                                      setBalAction('add');
                                      setBalAmount('');
                                      setBalReason('');
                                      setBalLocked(false);
                                      setBalTurnover('');
                                    }}
                                    className="p-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white active:scale-95"
                                    title="Modify Balance"
                                  >
                                    <DollarSign className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                {filteredUsers.length > ADMIN_PAGE_SIZE && (() => {
                  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / ADMIN_PAGE_SIZE));
                  const safePage = Math.min(usersPage, totalPages);
                  return (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50/70 text-xs">
                      <span className="text-slate-500 font-mono">
                        Page {safePage} of {totalPages} ({filteredUsers.length} users)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold disabled:opacity-40"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => setUsersPage((p) => Math.min(totalPages, p + 1))}
                          className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white font-bold disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* ---------------- USER DEPOSIT & IP DIRECTORY TAB ---------------- */}
          {navTab === 'user_directory' && (() => {
            const q = userSearch.trim().toLowerCase();
            const directoryRows = realUsers.filter((u) => {
              if (!q) return true;
              const depIp = u.lastIp || u.registeredIp || '';
              return (
                (u.uid || '').toLowerCase().includes(q) ||
                (u.phone || '').toLowerCase().includes(q) ||
                (u.nickname || '').toLowerCase().includes(q) ||
                depIp.toLowerCase().includes(q)
              );
            });
            return (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search UID, Number, Nickname, or IP Address..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-cyan-50 border border-cyan-200 text-cyan-800 font-black font-mono">
                      Users: {directoryRows.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNavTab('same_ip')}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-black"
                    >
                      Same IP Groups: {effectiveIpReport.multiIpGroups.length}
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3">UID</th>
                          <th className="px-4 py-3">NUMBER</th>
                          <th className="px-4 py-3">TODAY DEPOSIT AMOUNT</th>
                          <th className="px-4 py-3">LAST DEPOSIT AMOUNT</th>
                          <th className="px-4 py-3">LAST DEPOSIT TIME</th>
                          <th className="px-4 py-3">IP ADDRESS (CLICK FOR SAME-IP IDs)</th>
                          <th className="px-4 py-3 text-right">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {directoryRows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-slate-500">
                              No user records found.
                            </td>
                          </tr>
                        ) : (
                          directoryRows.map((u) => {
                            const depAudit = userDepositAuditMap.get(u.id);
                            const cluster = getUserIpClusterInfo(u);
                            const displayIp = cluster.ip || u.lastIp || u.registeredIp || 'Unknown';
                            const clusterUsersList =
                              (displayIp !== 'Unknown' ? effectiveIpReport.ipBuckets.get(displayIp) : undefined) ||
                              (cluster.peers.length > 0 ? cluster.peers : [u]);
                            return (
                              <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                                <td className="px-4 py-3 font-mono font-black text-slate-900">
                                  <div>{u.uid || u.id}</div>
                                  <div className="text-[10px] font-sans font-semibold text-slate-500 flex items-center gap-1 mt-0.5">
                                    <span>{u.nickname || 'Member'}</span>
                                    <span className="px-1.5 py-0.2 rounded bg-slate-100 text-[9px] font-black text-slate-600">
                                      {getDisplayRole(u)}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-4 py-3 font-mono font-bold text-slate-800">
                                  {u.phone || u.email || '—'}
                                </td>
                                <td className="px-4 py-3 font-mono font-black text-emerald-700 tabular-nums">
                                  ৳{(depAudit?.todayDepositAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  {(depAudit?.todayDepositCount || 0) > 0 && (
                                    <div className="text-[10px] font-sans font-bold text-emerald-600">
                                      {depAudit?.todayDepositCount} approved today
                                    </div>
                                  )}
                                </td>
                                <td className="px-4 py-3 font-mono font-black text-cyan-700 tabular-nums">
                                  {depAudit && depAudit.lastDepositAmount > 0 ? (
                                    <>
                                      ৳{depAudit.lastDepositAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      {depAudit.lastDepositStatus && depAudit.lastDepositStatus !== 'approved' && (
                                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[9px] font-black uppercase">
                                          {depAudit.lastDepositStatus}
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <span className="text-slate-400">৳0.00</span>
                                  )}
                                </td>
                                <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                                  {depAudit?.lastDepositTime || '—'}
                                </td>
                                <td className="px-4 py-3">
                                  {displayIp !== 'Unknown' ? (
                                    <button
                                      type="button"
                                      onClick={() => setSameIpModalGroup({ ip: displayIp, users: clusterUsersList })}
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-mono font-bold transition-all ${
                                        cluster.count >= 2
                                          ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                                          : 'bg-slate-50 hover:bg-cyan-50 border-slate-200 text-cyan-800'
                                      }`}
                                      title="Click to inspect all accounts sharing this IP"
                                    >
                                      <Globe className="w-3.5 h-3.5 flex-shrink-0" />
                                      <span>{displayIp}</span>
                                      {cluster.count >= 2 && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[9px] font-black font-sans">
                                          {cluster.count} IDs
                                        </span>
                                      )}
                                    </button>
                                  ) : (
                                    <span className="text-slate-400 font-mono text-[11px]">Unknown</span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setControlUser(u);
                                      setTurnoverDraft(String(u.turnoverRequired || 0));
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[10px] font-black"
                                  >
                                    Inspect
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ---------------- LEADER & AGENT ROLE TABLES ---------------- */}
          {(navTab === 'leaders' || navTab === 'agents') && (() => {
            const targetRole = navTab === 'leaders' ? 'LEADER' : 'AGENT';
            const roleRows = realUsers.filter((u) => {
              if (getDisplayRole(u) !== targetRole) return false;
              const q = userSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                (u.uid || '').toLowerCase().includes(q) ||
                (u.phone || '').toLowerCase().includes(q) ||
                (u.nickname || '').toLowerCase().includes(q) ||
                (u.lastIp || '').toLowerCase().includes(q)
              );
            });
            return (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-slate-900">
                      {targetRole === 'LEADER' ? 'Leader Accounts Directory' : 'Agent Accounts Directory'} ({roleRows.length})
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Assign or change user roles to {targetRole} from any user&apos;s Control modal or switch directly below.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative min-w-[200px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder={`Search ${targetRole} UID, phone, name...`}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-cyan-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3">UID &amp; NAME</th>
                          <th className="px-4 py-3">NUMBER</th>
                          <th className="px-4 py-3">TODAY DEPOSIT</th>
                          <th className="px-4 py-3">LAST DEPOSIT &amp; TIME</th>
                          <th className="px-4 py-3">BALANCE</th>
                          <th className="px-4 py-3">IP ADDRESS</th>
                          <th className="px-4 py-3 text-right">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {roleRows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-slate-500">
                              No {targetRole} accounts yet. Open any user in All Users → Control → ASSIGN ROLE → {targetRole}.
                            </td>
                          </tr>
                        ) : (
                          roleRows.map((u) => {
                            const depAudit = userDepositAuditMap.get(u.id);
                            const cluster = getUserIpClusterInfo(u);
                            const displayIp = cluster.ip || u.lastIp || u.registeredIp || 'Unknown';
                            const clusterUsersList =
                              (displayIp !== 'Unknown' ? effectiveIpReport.ipBuckets.get(displayIp) : undefined) || [u];
                            return (
                              <tr key={u.id} className="hover:bg-slate-50">
                                <td className="px-4 py-3">
                                  <div className="font-mono font-black text-slate-900">{u.uid}</div>
                                  <div className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                                    <span>{u.nickname}</span>
                                    <span
                                      className={`px-1.5 py-0.2 rounded text-[9px] font-black ${
                                        targetRole === 'LEADER'
                                          ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                          : 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                                      }`}
                                    >
                                      {targetRole}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-4 py-3 font-mono font-bold text-slate-700">{u.phone || u.email || '—'}</td>
                                <td className="px-4 py-3 font-mono font-black text-emerald-700">
                                  ৳{(depAudit?.todayDepositAmount || 0).toLocaleString()}
                                </td>
                                <td className="px-4 py-3 font-mono text-slate-700">
                                  <div className="font-black text-cyan-700">
                                    ৳{(depAudit?.lastDepositAmount || 0).toLocaleString()}
                                  </div>
                                  <div className="text-[10px] text-slate-500">{depAudit?.lastDepositTime || '—'}</div>
                                </td>
                                <td className="px-4 py-3 font-mono font-black text-slate-900">
                                  ৳{Number(u.balance || 0).toFixed(2)}
                                </td>
                                <td className="px-4 py-3">
                                  {displayIp !== 'Unknown' ? (
                                    <button
                                      type="button"
                                      onClick={() => setSameIpModalGroup({ ip: displayIp, users: clusterUsersList })}
                                      className={`px-2 py-1 rounded-lg border font-mono text-[11px] font-bold ${
                                        cluster.count >= 2
                                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                                          : 'bg-slate-50 border-slate-200 text-cyan-800'
                                      }`}
                                    >
                                      {displayIp} {cluster.count >= 2 ? `(${cluster.count} IDs)` : ''}
                                    </button>
                                  ) : (
                                    <span className="text-slate-400 font-mono text-[11px]">Unknown</span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => adminUpdateUserRole(u.id, 'USER')}
                                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 text-[10px] font-black border border-slate-200"
                                    >
                                      Set USER
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setControlUser(u)}
                                      className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[10px] font-black"
                                    >
                                      Controls
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ---------------- SAME IP MULTI-ACCOUNT MONITOR TAB ---------------- */}
          {navTab === 'same_ip' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                    <span>Same-IP Account Clusters ({effectiveIpReport.multiIpGroups.length})</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Click any IP cluster below to inspect every linked ID, deposit totals, balance, or ban all accounts on that IP.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fetchIpSecurityReport()}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingIpReport ? 'animate-spin' : ''}`} />
                  <span>Sync IPs</span>
                </button>
              </div>

              {effectiveIpReport.multiIpGroups.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
                  No shared-IP clusters detected yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {effectiveIpReport.multiIpGroups.map((grp) => (
                    <div
                      key={grp.ip}
                      className="bg-white border border-amber-200 rounded-2xl p-4 space-y-3 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono font-black text-sm text-slate-900 flex items-center gap-2">
                            <Globe className="w-4 h-4 text-amber-600" />
                            <span>{grp.ip}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {grp.country || 'Unknown Country'} {grp.isp ? `• ${grp.isp}` : ''}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-xs font-black tabular-nums">
                          {grp.count} IDs
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {grp.users.map((cu: any) => (
                          <button
                            key={cu.id}
                            type="button"
                            onClick={() => handleInspectSecurityUser(cu)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold border ${
                              cu.isBanned
                                ? 'bg-rose-50 border-rose-200 text-rose-700 line-through'
                                : 'bg-slate-50 hover:bg-cyan-50 border-slate-200 text-slate-800'
                            }`}
                          >
                            {cu.uid || cu.id} · {cu.phone || cu.nickname}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setSameIpModalGroup({ ip: grp.ip, users: grp.users })}
                          className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black"
                        >
                          View All {grp.count} IDs
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ---------------- 3. GAMES MANAGEMENT ---------------- */}
          {navTab === 'games' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={gameSearch}
                      onChange={(e) => setGameSearch(e.target.value)}
                      placeholder="Search game..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-cyan-400"
                    />
                  </div>
                  <span className="text-xs text-slate-500 font-mono">{filteredGames.length} games</span>
                </div>

                <button
                  onClick={() =>
                    setEditGameModal({
                      title: '',
                      imageUrl: '',
                      category: 'Slots',
                      url: '',
                      htmlCode: '',
                      badge: 'HOT',
                      price: '',
                      sortOrder: gamesList.length + 1,
                      active: true,
                      featured: false
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>ADD GAME</span>
                </button>
              </div>

              {/* 1-Click Homepage Section Visibility Controller (OFF hides completely) */}
              <div className="bg-white border border-cyan-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black text-cyan-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Power className="w-4 h-4 text-cyan-700" />
                      <span>1-Click Homepage Games &amp; Sections Visibility</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Turn any item OFF to hide it completely across Home and Lobbies immediately.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {([
                    { key: 'wingoHub' as const, label: 'Wingo Trading Hub' },
                    { key: 'binary' as const, label: 'Binary Trading' },
                    { key: 'goldMarket' as const, label: 'Gold Trading' },
                    { key: 'slots' as const, label: 'Super Slots Lobby' },
                    { key: 'casino' as const, label: 'Casino & Crash' },
                    { key: 'ludo' as const, label: 'Deshi Ludo' },
                    { key: 'featuredShowcase' as const, label: '4 Showcase Games' },
                    { key: 'liveBoard' as const, label: 'Winning & Chart' }
                  ]).map((sec) => {
                    const isOn = adminSettings.sectionToggles?.[sec.key] !== false;
                    return (
                      <button
                        key={sec.key}
                        type="button"
                        onClick={async () => {
                          const nextVal = !isOn;
                          await updateAdminSettings({
                            sectionToggles: {
                              ...(adminSettings.sectionToggles || {}),
                              [sec.key]: nextVal
                            }
                          });
                          showToast(`${sec.label}: ${nextVal ? 'ON (Visible)' : 'OFF (Hidden)'}`);
                        }}
                        className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all active:scale-98 ${
                          isOn
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                        }`}
                      >
                        <span className="text-[11px] font-black truncate">{sec.label}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase flex-shrink-0 ${
                            isOn ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                          }`}
                        >
                          {isOn ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">LOGO</th>
                        <th className="px-4 py-3">NAME</th>
                        <th className="px-4 py-3">CATEGORY</th>
                        <th className="px-4 py-3">STATUS</th>
                        <th className="px-4 py-3">FEATURED</th>
                        <th className="px-4 py-3 text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredGames.map((g) => {
                        const thumbUrl = resolveGamePosterImage(g.id, g.slug, g.imageUrl);
                        return (
                        <tr key={g.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-50 to-teal-50 border border-slate-200 flex items-center justify-center overflow-hidden font-black text-xs text-slate-900">
                              {thumbUrl ? (
                                <img src={thumbUrl} alt={g.title} className="w-full h-full object-cover" />
                              ) : (
                                g.title.slice(0, 2).toUpperCase()
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">{g.title}</div>
                            <div className="text-[10px] text-slate-500 font-mono">/{g.slug}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2.5 py-0.5 rounded-md bg-blue-500/20 text-blue-700 text-[10px] font-bold">
                              {g.category}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1">
                              <span
                                className={`px-2.5 py-0.5 rounded-md text-[10px] font-black ${
                                  g.active
                                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                                    : 'bg-rose-50 border border-rose-200 text-rose-600'
                                }`}
                              >
                                {g.active ? 'LIVE' : 'OFFLINE'}
                              </span>
                              {g.maintenance && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-black">
                                  MAINT
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {g.featured ? (
                              <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-700 text-[10px] font-black">
                                ★ FEATURED
                              </span>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => setHtmlModalGame(g)}
                                className="p-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white"
                                title="View HTML Source"
                              >
                                <Code2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditGameModal({ ...g })}
                                className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800"
                                title="Edit Game"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  const next = gamesList.map((item) =>
                                    item.id === g.id ? { ...item, featured: !item.featured } : item
                                  );
                                  updateAdminSettings({ games: next });
                                  showToast(!g.featured ? 'Featured ★' : 'Unfeatured');
                                }}
                                className={`p-2 rounded-lg ${
                                  g.featured
                                    ? 'bg-cyan-100 text-cyan-700'
                                    : 'bg-slate-100 text-slate-500 hover:text-slate-900'
                                }`}
                                title="Toggle Featured"
                              >
                                <Star className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  const next = gamesList.map((item) =>
                                    item.id === g.id ? { ...item, maintenance: !item.maintenance } : item
                                  );
                                  updateAdminSettings({ games: next });
                                  showToast(!g.maintenance ? `${g.title} set to Maintenance` : `${g.title} Maintenance cleared`);
                                }}
                                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black flex items-center gap-1 ${
                                  g.maintenance
                                    ? 'bg-amber-500 text-white hover:bg-amber-600'
                                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                                }`}
                                title="1-Click Toggle Maintenance"
                              >
                                <Wrench className="w-3.5 h-3.5" />
                                <span>{g.maintenance ? 'Maint ON' : 'Maint OFF'}</span>
                              </button>
                              <button
                                onClick={() => {
                                  const next = gamesList.map((item) =>
                                    item.id === g.id ? { ...item, active: !item.active } : item
                                  );
                                  updateAdminSettings({ games: next });
                                  showToast(!g.active ? `${g.title} is now LIVE` : `${g.title} hidden (OFF)`);
                                }}
                                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black flex items-center gap-1 ${
                                  g.active
                                    ? 'bg-emerald-600/20 hover:bg-rose-100 text-emerald-800 hover:text-rose-700'
                                    : 'bg-rose-600 text-white hover:bg-emerald-600'
                                }`}
                                title="1-Click Turn OFF / ON"
                              >
                                <Power className="w-3.5 h-3.5" />
                                <span>{g.active ? 'Turn OFF' : 'Turn ON'}</span>
                              </button>
                              <button
                                onClick={() => {
                                  const next = gamesList.filter((item) => item.id !== g.id);
                                  updateAdminSettings({ games: next });
                                  showToast('Game deleted');
                                }}
                                className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                                title="Delete Game"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- 4. UNIFIED WINGO / DESHI WINGO / K3 / 5D ENGINE ---------------- */}
          {navTab === 'wingo' && (() => {
            const tzOffset = adminSettings.timezoneOffsetMinutes ?? 360;
            const ewiInfo = getEwiWingoPeriodInfo(selectedEwiMode, nowMs, tzOffset);
            const k3Info = computeDailyIssueInfo('k3', selectedK3Mode, nowMs);
            const d5Info = computeDailyIssueInfo('d5', selectedD5Mode, nowMs);

            const engineTabs: Array<{ id: 'wingo' | 'ewi_wingo' | 'k3' | 'd5'; label: string; rem: number }> = [
              { id: 'wingo', label: 'WinGo', rem: activeRem },
              { id: 'ewi_wingo', label: 'Deshi WinGo', rem: ewiInfo.timeRemaining },
              { id: 'k3', label: 'Deshi K3', rem: k3Info.rem },
              { id: 'd5', label: 'Deshi 5D', rem: d5Info.rem }
            ];

            return (
            <div className="space-y-4">
              {/* Top Game Engine Switcher */}
              <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {engineTabs.map((et) => (
                    <button
                      key={et.id}
                      type="button"
                      onClick={() => setEngineTab(et.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all border ${
                        engineTab === et.id
                          ? 'bg-gradient-to-r from-[#0891B2] to-[#06B6D4] text-white border-cyan-500 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-cyan-400'
                      }`}
                    >
                      <span>{et.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                          engineTab === et.id ? 'bg-white/20 text-white' : 'bg-white text-cyan-700 border border-slate-200'
                        }`}
                      >
                        {et.rem}s
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => syncServerDataNow()}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-cyan-700 text-xs font-black flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sync Live Pools</span>
                </button>
              </div>

              {engineTab === 'wingo' && (
              <>
              {/* Top Sync Path Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="text-xs font-black text-cyan-700 tracking-wider">⚡ USER APP SYNC PATH</div>
                <div className="text-[11px] text-slate-500">
                  Live market synchronization for WinGo 30s, 1m, 3m, and 5m. Set instant or queued outcomes below.
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={wingoSyncPath}
                    onChange={(e) => setWingoSyncPath(e.target.value)}
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      updateAdminSettings({ wingoSyncPath });
                      showToast('Sync path saved!');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black"
                  >
                    SAVE PATH
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const t0 = performance.now();
                      try {
                        const r = await fetch(apiUrl('/api/settings'), { cache: 'no-store' });
                        const ct = r.headers.get('content-type') || '';
                        const ms = Math.round(performance.now() - t0);
                        showToast(r.ok && ct.includes('application/json') ? `Sync live OK (${ms}ms)` : `Firebase Sync Active (${ms}ms)`);
                      } catch {
                        showToast('Sync endpoint unreachable');
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-500/40 text-emerald-700 text-xs font-black"
                  >
                    TEST WRITE
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSyncDataModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-purple-600/20 border border-purple-500/40 text-purple-700 text-xs font-black"
                  >
                    VIEW DATA
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                  {['wingo/30s', 'wingo/1m', 'wingo/3m', 'wingo/5m', 'wingo/data'].map((p) => (
                    <span
                      key={p}
                      className="px-2 py-0.5 rounded bg-cyan-50 border border-blue-800/60 text-cyan-700"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>

              {/* Mode Selector Bar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-black text-slate-500">WINGO TYPE:</span>
                  <select
                    value={selectedWingoMode}
                    onChange={(e) => setSelectedWingoMode(e.target.value as WinGoMode)}
                    className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 outline-none"
                  >
                    <option value="30s">Wingo 30s</option>
                    <option value="1m">Wingo 1 Minute</option>
                    <option value="3m">Wingo 3 Minutes</option>
                    <option value="5m">Wingo 5 Minutes</option>
                  </select>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                      forcedSetting === 'AUTO'
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                        : 'bg-cyan-50 text-cyan-700'
                    }`}
                  >
                    {forcedSetting === 'AUTO' ? 'AUTO' : `FORCED: ${forcedSetting}`}
                  </span>
                </div>
                <span className="text-xs font-mono text-slate-500">Tick: <AdminLiveClock mode="time" /></span>
              </div>

              {/* Dual Column: Force Result Now + Queue Next Result */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left: Force Result Now */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-black text-slate-900">⚡ FORCE RESULT NOW</div>
                    <span className="text-[10px] text-slate-500">Instant Sync to App</span>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div>
                        <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">CURRENT RESULT</div>
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-black text-white shadow-lg ${getBallBg(
                            latestWingoResult?.number ?? 0
                          )}`}
                        >
                          {latestWingoResult?.number ?? 0}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold text-slate-500 uppercase">PERIOD ID</div>
                        <div className="text-sm font-mono font-black text-cyan-700">{activePeriod}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          NEXT IN:{' '}
                          <span className="text-rose-600 font-black">
                            {String(Math.floor(activeRem / 60)).padStart(2, '0')}:
                            {String(activeRem % 60).padStart(2, '0')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="px-3 py-2 rounded-xl bg-purple-50 border border-purple-200 text-center min-w-[72px]">
                      <div className="text-[9px] font-black text-purple-700 uppercase">QUEUED</div>
                      <div className="text-sm font-mono font-black text-slate-900 mt-0.5">
                        {activeQueue.length > 0 ? activeQueue[0] : '—'}
                      </div>
                    </div>
                  </div>

                  {/* Quick Color Force */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => handleForceOutcome('RED')}
                      className={`py-2.5 rounded-xl font-black text-xs text-white transition-all ${
                        forcedSetting === 'RED'
                          ? 'bg-rose-600 ring-2 ring-rose-300'
                          : 'bg-rose-600/80 hover:bg-rose-600'
                      }`}
                    >
                      🔴 RED NOW
                    </button>
                    <button
                      onClick={() => handleForceOutcome('GREEN')}
                      className={`py-2.5 rounded-xl font-black text-xs text-white transition-all ${
                        forcedSetting === 'GREEN'
                          ? 'bg-emerald-600 ring-2 ring-emerald-300'
                          : 'bg-emerald-600/80 hover:bg-emerald-600'
                      }`}
                    >
                      🟢 GREEN NOW
                    </button>
                    <button
                      onClick={() => handleForceOutcome('VIOLET')}
                      className={`py-2.5 rounded-xl font-black text-xs text-white transition-all ${
                        forcedSetting === 'VIOLET'
                          ? 'bg-purple-600 ring-2 ring-purple-300'
                          : 'bg-purple-600/80 hover:bg-purple-600'
                      }`}
                    >
                      🟣 VIOLET NOW
                    </button>
                  </div>

                  {/* Force Exact Number */}
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 uppercase mb-2">
                      FORCE EXACT NUMBER (OR RESET AUTO)
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                        <button
                          key={n}
                          onClick={() => handleForceOutcome(n)}
                          className={`py-2.5 rounded-xl font-mono font-black text-sm border transition-all ${
                            forcedSetting === n
                              ? 'bg-cyan-600 border-cyan-300 text-white shadow-md'
                              : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-cyan-500'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => handleForceOutcome('AUTO')}
                      className={`mt-2 w-full py-2 rounded-xl font-black text-xs border transition-all ${
                        forcedSetting === 'AUTO'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-500'
                      }`}
                    >
                      ↺ RESET TO AUTO (LEAST-BET / LIVE ENGINE)
                    </button>
                  </div>
                </div>

                {/* Right: Queue Next Result */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-black text-slate-900">⏱ QUEUE NEXT RESULT</div>
                    <span className="text-[10px] text-slate-500">Auto Applies on Next Shift</span>
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                      <button
                        key={n}
                        onClick={() => handleQueueNumber(n)}
                        className="py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-purple-400 font-mono font-black text-sm text-slate-900 active:scale-95"
                      >
                        {n}
                      </button>
                    ))}
                  </div>

                  {activeQueue.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold text-purple-700 mr-1">QUEUE:</span>
                      {activeQueue.map((qNum, i) => (
                        <span
                          key={i}
                          className={`w-6 h-6 rounded-full text-xs font-black text-white flex items-center justify-center ${getBallBg(
                            qNum
                          )}`}
                        >
                          {qNum}
                        </span>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={handleClearQueue}
                    className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-black"
                  >
                    ✕ CLEAR QUEUE
                  </button>

                  <div className="space-y-3 pt-1">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">MODE</label>
                      <select
                        value={forcedSetting === 'AUTO' ? 'Auto' : 'Manual'}
                        onChange={(e) => {
                          if (e.target.value === 'Auto') {
                            handleForceOutcome('AUTO');
                          } else if (forcedSetting === 'AUTO') {
                            handleForceOutcome('GREEN');
                          }
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                      >
                        <option value="Auto">Auto</option>
                        <option value="Manual">Manual</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                        PERIOD (sec)
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={activeMarket?.durationSeconds || 60}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-bold text-slate-700"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">PATTERN</label>
                      <input
                        type="text"
                        value={wingoPattern}
                        onChange={(e) => setWingoPattern(e.target.value)}
                        onBlur={() => updateAdminSettings({ wingoPattern })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Bet Distribution Monitor (All Connected Phones Real-Time Pool) */}
              {(() => {
                const mergedRoundMap = new Map<string, WinGoBet>();
                [...globalWingoBets, ...bets].forEach((b) => {
                  if (b.periodNumber === activePeriod && b.mode === selectedWingoMode && b.status === 'pending') {
                    mergedRoundMap.set(b.id, b);
                  }
                });
                const roundBets = Array.from(mergedRoundMap.values());
                const totalRoundPool = roundBets.reduce((acc, b) => acc + b.totalAmount, 0);

                const numAmounts: Record<number, { amount: number; count: number }> = {};
                for (let i = 0; i <= 9; i++) {
                  const matching = roundBets.filter((b) => b.type === 'number' && Number(b.value) === i);
                  numAmounts[i] = {
                    amount: matching.reduce((acc, b) => acc + b.totalAmount, 0),
                    count: matching.length
                  };
                }

                const greenBets = roundBets.filter((b) => b.type === 'color' && b.value === 'green');
                const violetBets = roundBets.filter((b) => b.type === 'color' && b.value === 'violet');
                const redBets = roundBets.filter((b) => b.type === 'color' && b.value === 'red');
                const bigBets = roundBets.filter((b) => b.type === 'size' && b.value === 'big');
                const smallBets = roundBets.filter((b) => b.type === 'size' && b.value === 'small');

                const greenAmt = greenBets.reduce((acc, b) => acc + b.totalAmount, 0);
                const violetAmt = violetBets.reduce((acc, b) => acc + b.totalAmount, 0);
                const redAmt = redBets.reduce((acc, b) => acc + b.totalAmount, 0);
                const bigAmt = bigBets.reduce((acc, b) => acc + b.totalAmount, 0);
                const smallAmt = smallBets.reduce((acc, b) => acc + b.totalAmount, 0);

                const smartLeastNum = getLeastBetWinningNumber(roundBets);

                return (
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-cyan-700">
                          LIVE BET POOL — WINGO {selectedWingoMode.toUpperCase()} (৳{totalRoundPool.toFixed(2)})
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {roundBets.length} live bets across all mobile devices • Period {activePeriod}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-cyan-50 text-cyan-700 text-[10px] font-black">
                          {totalRoundPool === 0 ? 'Random (৳0 Pool)' : `Smart Least Target: #${smartLeastNum}`}
                        </span>
                        <button
                          onClick={() => syncServerDataNow()}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-cyan-700"
                          title="Sync Live Bets Now"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Color Pool Breakdown */}
                    <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col">
                        <span className="text-[10px] font-bold text-emerald-700">GREEN ({greenBets.length})</span>
                        <span className="font-black text-slate-900 text-sm mt-0.5">৳{greenAmt.toFixed(0)}</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 flex flex-col">
                        <span className="text-[10px] font-bold text-purple-700">VIOLET ({violetBets.length})</span>
                        <span className="font-black text-slate-900 text-sm mt-0.5">৳{violetAmt.toFixed(0)}</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex flex-col">
                        <span className="text-[10px] font-bold text-rose-700">RED ({redBets.length})</span>
                        <span className="font-black text-slate-900 text-sm mt-0.5">৳{redAmt.toFixed(0)}</span>
                      </div>
                    </div>

                    {/* Big / Small Pool Breakdown */}
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                        <span className="text-cyan-700 font-bold">BIG 5-9 ({bigBets.length})</span>
                        <span className="font-black text-slate-900">৳{bigAmt.toFixed(0)}</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                        <span className="text-cyan-700 font-bold">SMALL 0-4 ({smallBets.length})</span>
                        <span className="font-black text-slate-900">৳{smallAmt.toFixed(0)}</span>
                      </div>
                    </div>

                    {/* Numbers 0-9 Breakdown (Click any number to Force Result) */}
                    <div>
                      <div className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">
                        NUMBERS 0-9 WAGERED (CLICK TO FORCE)
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 text-center font-mono">
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                          <button
                            key={n}
                            onClick={() => handleForceOutcome(n)}
                            className={`p-2 rounded-xl border transition-all active:scale-95 ${
                              forcedSetting === n
                                ? 'bg-cyan-50 border-cyan-400'
                                : n === smartLeastNum && totalRoundPool > 0
                                ? 'bg-cyan-50 border-cyan-500'
                                : 'bg-slate-50 border-slate-200 hover:border-slate-600'
                            }`}
                          >
                            <div className="font-black text-slate-900">{n}</div>
                            <div className="text-[10px] text-cyan-700 font-bold">৳{numAmounts[n]?.amount || 0}</div>
                            <div className="text-[9px] text-slate-500">{numAmounts[n]?.count || 0}x</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Live Mobile Bettors Feed */}
                    {roundBets.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 space-y-1.5 max-h-48 overflow-y-auto">
                        <div className="text-[10px] font-bold text-slate-500 uppercase">
                          ACTIVE MOBILE BETS ({roundBets.length})
                        </div>
                        {roundBets.map((rb) => (
                          <div
                            key={rb.id}
                            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-slate-900">{rb.userPhone || rb.nickname || 'Player'}</span>
                              <span className="mx-1.5 text-slate-600">•</span>
                              <span className="font-black uppercase text-cyan-700">
                                {rb.type}: {String(rb.value).toUpperCase()}
                              </span>
                            </div>
                            <div className="font-mono font-black text-cyan-700 flex-shrink-0">
                              ৳{rb.totalAmount.toFixed(0)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
              </>
              )}

              {/* ---------------- DESHI WINGO ENGINE TAB ---------------- */}
              {engineTab === 'ewi_wingo' && (() => {
                const forcedEwi = adminSettings.nextEwiWingoOutcomes?.[selectedEwiMode] ?? 'AUTO';
                const ewiQueue = adminSettings.queuedEwiWingoOutcomes?.[selectedEwiMode] || [];
                const syncedHist = getSyncedEwiWingoHistory(selectedEwiMode, 1, nowMs, tzOffset);
                const latestServerEwi = adminLotteryResults[`ewi_wingo_${selectedEwiMode}`];
                const latestNum = typeof latestServerEwi?.number === 'number'
                  ? latestServerEwi.number
                  : (syncedHist[0]?.number ?? 0);

                const poolKey = `ewi_wingo_${selectedEwiMode}_${ewiInfo.period}`;
                const poolEntry = marketPools?.[poolKey];
                const roundBets = globalLotteryBets.filter(
                  (b) => b.game === 'ewi_wingo' && b.mode === selectedEwiMode && b.periodNumber === ewiInfo.period && b.status === 'pending'
                );

                const getPoolStat = (key: string, filterFn: (b: typeof roundBets[number]) => boolean) => {
                  const pAmt = Number(poolEntry?.selections?.[key] || 0);
                  const pCnt = Number(poolEntry?.selectionCounts?.[key] || 0);
                  const matching = roundBets.filter(filterFn);
                  const bAmt = matching.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
                  return {
                    amount: Math.max(pAmt, bAmt),
                    count: Math.max(pCnt, matching.length)
                  };
                };

                const greenStat = getPoolStat('color:green', (b) => b.betType === 'color' && b.selection === 'green');
                const violetStat = getPoolStat('color:violet', (b) => b.betType === 'color' && b.selection === 'violet');
                const redStat = getPoolStat('color:red', (b) => b.betType === 'color' && b.selection === 'red');
                const bigStat = getPoolStat('size:big', (b) => b.betType === 'size' && b.selection === 'big');
                const smallStat = getPoolStat('size:small', (b) => b.betType === 'size' && b.selection === 'small');

                const numStats: Record<number, { amount: number; count: number }> = {};
                let leastNum = 0;
                let leastAmt = Infinity;
                for (let n = 0; n <= 9; n++) {
                  numStats[n] = getPoolStat(`number:${n}`, (b) => b.betType === 'number' && Number(b.selection) === n);
                  if (numStats[n].amount < leastAmt) {
                    leastAmt = numStats[n].amount;
                    leastNum = n;
                  }
                }
                const totalPoolAmt = Math.max(
                  Number(poolEntry?.totalAmount || 0),
                  roundBets.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0)
                );

                return (
                  <div className="space-y-4">
                    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-xs font-black text-slate-500">DESHI WINGO TYPE:</span>
                        <select
                          value={selectedEwiMode}
                          onChange={(e) => setSelectedEwiMode(e.target.value as EwiWingoMode)}
                          className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 outline-none"
                        >
                          <option value="15s">Deshi WinGo 15s</option>
                          <option value="30s">Deshi WinGo 30s</option>
                          <option value="1m">Deshi WinGo 1 Minute</option>
                          <option value="3m">Deshi WinGo 3 Minutes</option>
                        </select>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            forcedEwi === 'AUTO'
                              ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                              : 'bg-cyan-50 text-cyan-700'
                          }`}
                        >
                          {forcedEwi === 'AUTO' ? 'AUTO' : `FORCED: ${forcedEwi}`}
                        </span>
                      </div>
                      <span className="text-xs font-mono text-slate-500">Tick: <AdminLiveClock mode="time" /></span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-black text-slate-900">⚡ FORCE RESULT NOW (DESHI WINGO)</div>
                          <span className="text-[10px] text-slate-500">Instant Sync to App</span>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div>
                              <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">LAST RESULT</div>
                              <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-black text-white shadow-lg ${getBallBg(latestNum)}`}>
                                {latestNum}
                              </div>
                            </div>
                            <div className="space-y-1">
                              <div className="text-[10px] font-bold text-slate-500 uppercase">PERIOD ID</div>
                              <div className="text-sm font-mono font-black text-cyan-700">{ewiInfo.period}</div>
                              <div className="text-[10px] text-slate-500 font-mono">
                                NEXT IN:{' '}
                                <span className="text-rose-600 font-black tabular-nums">
                                  {String(Math.floor(ewiInfo.timeRemaining / 60)).padStart(2, '0')}:
                                  {String(ewiInfo.timeRemaining % 60).padStart(2, '0')}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="px-3 py-2 rounded-xl bg-purple-50 border border-purple-200 text-center min-w-[72px]">
                            <div className="text-[9px] font-black text-purple-700 uppercase">QUEUED</div>
                            <div className="text-sm font-mono font-black text-slate-900 mt-0.5">
                              {ewiQueue.length > 0 ? ewiQueue[0] : '—'}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => handleForceEwiWingo('RED')}
                            className={`py-2.5 rounded-xl font-black text-xs text-white transition-all ${forcedEwi === 'RED' ? 'bg-rose-600 ring-2 ring-rose-300' : 'bg-rose-600/80 hover:bg-rose-600'}`}
                          >
                            🔴 RED NOW
                          </button>
                          <button
                            onClick={() => handleForceEwiWingo('GREEN')}
                            className={`py-2.5 rounded-xl font-black text-xs text-white transition-all ${forcedEwi === 'GREEN' ? 'bg-emerald-600 ring-2 ring-emerald-300' : 'bg-emerald-600/80 hover:bg-emerald-600'}`}
                          >
                            🟢 GREEN NOW
                          </button>
                          <button
                            onClick={() => handleForceEwiWingo('VIOLET')}
                            className={`py-2.5 rounded-xl font-black text-xs text-white transition-all ${forcedEwi === 'VIOLET' ? 'bg-purple-600 ring-2 ring-purple-300' : 'bg-purple-600/80 hover:bg-purple-600'}`}
                          >
                            🟣 VIOLET NOW
                          </button>
                        </div>

                        <div>
                          <div className="text-[10px] font-bold text-slate-500 uppercase mb-2">FORCE EXACT NUMBER (0-9)</div>
                          <div className="grid grid-cols-5 gap-2">
                            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                              <button
                                key={n}
                                onClick={() => handleForceEwiWingo(n)}
                                className={`py-2.5 rounded-xl font-mono font-black text-sm border transition-all ${
                                  forcedEwi === n
                                    ? 'bg-cyan-600 border-cyan-300 text-white shadow-md'
                                    : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-cyan-500'
                                }`}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                          <button
                            onClick={() => handleForceEwiWingo('AUTO')}
                            className={`mt-2 w-full py-2 rounded-xl font-black text-xs border transition-all ${
                              forcedEwi === 'AUTO'
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-500'
                            }`}
                          >
                            ↺ RESET TO AUTO ({ctrlEwiWingo})
                          </button>
                        </div>
                      </div>

                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-black text-slate-900">⏱ QUEUE NEXT RESULT (DESHI WINGO)</div>
                          <span className="text-[10px] text-slate-500">Auto Consumes Next Round</span>
                        </div>
                        <div className="grid grid-cols-5 gap-2">
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                            <button
                              key={n}
                              onClick={() => handleQueueEwiWingo(n)}
                              className="py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-purple-400 font-mono font-black text-sm text-slate-900 active:scale-95"
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                        {ewiQueue.length > 0 && (
                          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-bold text-purple-700 mr-1">QUEUE:</span>
                            {ewiQueue.map((qNum, i) => (
                              <span
                                key={i}
                                className={`w-6 h-6 rounded-full text-xs font-black text-white flex items-center justify-center ${getBallBg(qNum)}`}
                              >
                                {qNum}
                              </span>
                            ))}
                          </div>
                        )}
                        <button
                          onClick={handleClearEwiWingoQueue}
                          className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-black"
                        >
                          ✕ CLEAR QUEUE
                        </button>
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                          <div className="font-black text-slate-800">Active Control Strategy: {ctrlEwiWingo}</div>
                          <div>Round Duration: {ewiInfo.durationSeconds}s • Color meta: {getEwiWingoNumberMeta(latestNum).color.toUpperCase()} ({getEwiWingoNumberMeta(latestNum).size.toUpperCase()})</div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-black text-cyan-700">
                            LIVE BET POOL — DESHI WINGO {selectedEwiMode.toUpperCase()} (৳{totalPoolAmt.toFixed(2)})
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {Math.max(Number(poolEntry?.betCount || 0), roundBets.length)} live bets • Period {ewiInfo.period}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-cyan-50 text-cyan-700 text-[10px] font-black">
                          {totalPoolAmt === 0 ? 'Random (৳0 Pool)' : `Lowest Number: #${leastNum}`}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col">
                          <span className="text-[10px] font-bold text-emerald-700">GREEN ({greenStat.count})</span>
                          <span className="font-black text-slate-900 text-sm mt-0.5">৳{greenStat.amount.toFixed(0)}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 flex flex-col">
                          <span className="text-[10px] font-bold text-purple-700">VIOLET ({violetStat.count})</span>
                          <span className="font-black text-slate-900 text-sm mt-0.5">৳{violetStat.amount.toFixed(0)}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex flex-col">
                          <span className="text-[10px] font-bold text-rose-700">RED ({redStat.count})</span>
                          <span className="font-black text-slate-900 text-sm mt-0.5">৳{redStat.amount.toFixed(0)}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                          <span className="text-cyan-700 font-bold">BIG 5-9 ({bigStat.count})</span>
                          <span className="font-black text-slate-900">৳{bigStat.amount.toFixed(0)}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                          <span className="text-cyan-700 font-bold">SMALL 0-4 ({smallStat.count})</span>
                          <span className="font-black text-slate-900">৳{smallStat.amount.toFixed(0)}</span>
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">NUMBERS 0-9 WAGERED (CLICK TO FORCE)</div>
                        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 text-center font-mono">
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                            <button
                              key={n}
                              onClick={() => handleForceEwiWingo(n)}
                              className={`p-2 rounded-xl border transition-all active:scale-95 ${
                                forcedEwi === n ? 'bg-cyan-50 border-cyan-400' : 'bg-slate-50 border-slate-200 hover:border-cyan-500'
                              }`}
                            >
                              <div className="font-black text-slate-900">{n}</div>
                              <div className="text-[10px] text-cyan-700 font-bold">৳{numStats[n].amount.toFixed(0)}</div>
                              <div className="text-[9px] text-slate-500">{numStats[n].count}x</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {roundBets.length > 0 && (
                        <div className="pt-2 border-t border-slate-200 space-y-1.5 max-h-48 overflow-y-auto">
                          <div className="text-[10px] font-bold text-slate-500 uppercase">ACTIVE MOBILE BETS ({roundBets.length})</div>
                          {roundBets.map((rb) => (
                            <div key={rb.id} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                              <div className="min-w-0">
                                <span className="font-bold text-slate-900">{rb.userPhone || rb.nickname || 'Player'}</span>
                                <span className="mx-1.5 text-slate-600">•</span>
                                <span className="font-black uppercase text-cyan-700">{rb.betType}: {rb.selection.toUpperCase()}</span>
                              </div>
                              <div className="font-mono font-black text-cyan-700 flex-shrink-0">৳{Number(rb.totalAmount).toFixed(0)}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* ---------------- DESHI K3 ENGINE TAB ---------------- */}
              {engineTab === 'k3' && (() => {
                const forcedK3 = adminSettings.nextK3Outcomes?.[selectedK3Mode] || 'AUTO';
                const k3Queue = adminSettings.queuedK3Outcomes?.[selectedK3Mode] || [];
                const latestServerK3 = adminLotteryResults[`k3_${selectedK3Mode}`];
                const lastDice: [number, number, number] = Array.isArray(latestServerK3?.dice) && latestServerK3.dice.length === 3
                  ? latestServerK3.dice
                  : getSyncedK3Dice(selectedK3Mode, String(BigInt(k3Info.period) - 1n));
                const lastSum = lastDice[0] + lastDice[1] + lastDice[2];

                const poolKey = `k3_${selectedK3Mode}_${k3Info.period}`;
                const poolEntry = marketPools?.[poolKey];
                const roundBets = globalLotteryBets.filter(
                  (b) => b.game === 'k3' && b.mode === selectedK3Mode && b.periodNumber === k3Info.period && b.status === 'pending'
                );

                const sumStats: Record<number, { amount: number; count: number }> = {};
                for (let s = 3; s <= 18; s++) {
                  const key1 = `total_num:${s}`;
                  const key2 = `sum:${s}`;
                  const pAmt = Number(poolEntry?.selections?.[key1] || 0) + Number(poolEntry?.selections?.[key2] || 0);
                  const pCnt = Number(poolEntry?.selectionCounts?.[key1] || 0) + Number(poolEntry?.selectionCounts?.[key2] || 0);
                  const matching = roundBets.filter((b) => (b.betType === 'total_num' || b.betType === 'sum') && Number(b.selection) === s);
                  const bAmt = matching.reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0);
                  sumStats[s] = { amount: Math.max(pAmt, bAmt), count: Math.max(pCnt, matching.length) };
                }

                const aggType = (labelFn: (sel: string, bt: string) => boolean, poolKeys: string[]) => {
                  const pAmt = poolKeys.reduce((acc, k) => acc + Number(poolEntry?.selections?.[k] || 0), 0);
                  const pCnt = poolKeys.reduce((acc, k) => acc + Number(poolEntry?.selectionCounts?.[k] || 0), 0);
                  const matching = roundBets.filter((b) => labelFn(b.selection, b.betType));
                  const bAmt = matching.reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0);
                  return { amount: Math.max(pAmt, bAmt), count: Math.max(pCnt, matching.length) };
                };

                const bigSt = aggType((s) => s === 'Big', ['total_type:Big', 'size:Big']);
                const smallSt = aggType((s) => s === 'Small', ['total_type:Small', 'size:Small']);
                const oddSt = aggType((s) => s === 'Odd', ['total_type:Odd', 'parity:Odd']);
                const evenSt = aggType((s) => s === 'Even', ['total_type:Even', 'parity:Even']);
                const twoSameSt = aggType((_s, bt) => bt.includes('2same'), Object.keys(poolEntry?.selections || {}).filter((k) => k.startsWith('2same')));
                const threeSameSt = aggType((_s, bt) => bt.includes('3same'), Object.keys(poolEntry?.selections || {}).filter((k) => k.startsWith('3same')));
                const diffSt = aggType((_s, bt) => bt.includes('diff') || bt.includes('consec'), Object.keys(poolEntry?.selections || {}).filter((k) => k.includes('diff') || k.includes('consec')));

                const totalPoolAmt = Math.max(
                  Number(poolEntry?.totalAmount || 0),
                  roundBets.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0)
                );

                return (
                  <div className="space-y-4">
                    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-xs font-black text-slate-500">DESHI K3 TYPE:</span>
                        <select
                          value={selectedK3Mode}
                          onChange={(e) => setSelectedK3Mode(e.target.value as K3Mode)}
                          className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 outline-none"
                        >
                          <option value="1m">Deshi K3 1 Minute</option>
                          <option value="3m">Deshi K3 3 Minutes</option>
                          <option value="5m">Deshi K3 5 Minutes</option>
                          <option value="10m">Deshi K3 10 Minutes</option>
                        </select>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            forcedK3 === 'AUTO'
                              ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                              : 'bg-cyan-50 text-cyan-700'
                          }`}
                        >
                          {forcedK3 === 'AUTO' ? 'AUTO' : `FORCED: ${forcedK3}`}
                        </span>
                      </div>
                      <span className="text-xs font-mono text-slate-500">Tick: <AdminLiveClock mode="time" /></span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-black text-slate-900">⚡ FORCE RESULT NOW (DESHI K3)</div>
                          <span className="text-[10px] text-slate-500">Instant Sync to App</span>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">LAST DICE RESULT</div>
                            <div className="flex items-center gap-1.5">
                              {lastDice.map((d, idx) => (
                                <span key={idx} className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-black text-base flex items-center justify-center shadow-sm">
                                  {d}
                                </span>
                              ))}
                              <span className="ml-1.5 text-xs font-black text-slate-800">
                                Sum {lastSum} • {lastSum >= 11 ? 'Big' : 'Small'} • {lastSum % 2 === 0 ? 'Even' : 'Odd'}
                              </span>
                            </div>
                            <div className="text-xs font-mono font-black text-cyan-700 pt-1">Period: {k3Info.period}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              NEXT IN:{' '}
                              <span className="text-rose-600 font-black tabular-nums">
                                {String(Math.floor(k3Info.rem / 60)).padStart(2, '0')}:{String(k3Info.rem % 60).padStart(2, '0')}
                              </span>
                            </div>
                          </div>
                          <div className="px-3 py-2 rounded-xl bg-purple-50 border border-purple-200 text-center min-w-[78px]">
                            <div className="text-[9px] font-black text-purple-700 uppercase">QUEUED</div>
                            <div className="text-xs font-mono font-black text-slate-900 mt-0.5">
                              {k3Queue.length > 0 ? k3Queue[0] : '—'}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-5 gap-1.5">
                          {(['BIG', 'SMALL', 'ODD', 'EVEN', 'TRIPLE'] as const).map((preset) => (
                            <button
                              key={preset}
                              onClick={() => handleForceK3(preset)}
                              className={`py-2 rounded-xl font-black text-[11px] border transition-all ${
                                forcedK3 === preset
                                  ? 'bg-cyan-600 border-cyan-400 text-white shadow-sm'
                                  : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-cyan-500'
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>

                        <div>
                          <div className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">EXACT 3-DICE PICKER</div>
                          <div className="flex items-center gap-2">
                            {k3DicePick.map((val, idx) => (
                              <select
                                key={idx}
                                value={val}
                                onChange={(e) => {
                                  const next = [...k3DicePick] as [number, number, number];
                                  next[idx] = Number(e.target.value);
                                  setK3DicePick(next);
                                }}
                                className="flex-1 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-black text-sm text-slate-900 text-center"
                              >
                                {[1, 2, 3, 4, 5, 6].map((d) => (
                                  <option key={d} value={d}>D{idx + 1}: {d}</option>
                                ))}
                              </select>
                            ))}
                            <button
                              type="button"
                              onClick={() => handleForceK3(k3DicePick.join(','))}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black whitespace-nowrap"
                            >
                              FORCE DICE
                            </button>
                          </div>
                        </div>

                        <button
                          onClick={() => handleForceK3('AUTO')}
                          className={`w-full py-2 rounded-xl font-black text-xs border transition-all ${
                            forcedK3 === 'AUTO'
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-500'
                          }`}
                        >
                          ↺ RESET TO AUTO ({ctrlK3})
                        </button>
                      </div>

                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-black text-slate-900">⏱ QUEUE NEXT RESULT (DESHI K3)</div>
                          <span className="text-[10px] text-slate-500">Auto Consumes Next Round</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {['BIG', 'SMALL', 'ODD', 'EVEN', 'TRIPLE'].map((preset) => (
                            <button
                              key={preset}
                              onClick={() => handleQueueK3(preset)}
                              className="py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-purple-400 font-black text-xs text-slate-900 active:scale-95"
                            >
                              + {preset}
                            </button>
                          ))}
                          <button
                            onClick={() => handleQueueK3(k3DicePick.join(','))}
                            className="py-2.5 rounded-xl bg-purple-50 border border-purple-200 hover:border-purple-400 font-mono font-black text-xs text-purple-800 active:scale-95"
                          >
                            + [{k3DicePick.join('-')}]
                          </button>
                        </div>

                        {k3Queue.length > 0 && (
                          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-bold text-purple-700 mr-1">QUEUE:</span>
                            {k3Queue.map((qItem, i) => (
                              <span key={i} className="px-2 py-0.5 rounded-full bg-purple-600 text-white text-[11px] font-mono font-black">
                                {qItem}
                              </span>
                            ))}
                          </div>
                        )}

                        <button
                          onClick={handleClearK3Queue}
                          className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-black"
                        >
                          ✕ CLEAR QUEUE
                        </button>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-black text-cyan-700">
                            LIVE BET POOL — DESHI K3 {selectedK3Mode.toUpperCase()} (৳{totalPoolAmt.toFixed(2)})
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {Math.max(Number(poolEntry?.betCount || 0), roundBets.length)} live bets • Period {k3Info.period}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex justify-between items-center">
                          <span className="font-bold text-amber-700">BIG ({bigSt.count})</span>
                          <span className="font-black text-slate-900">৳{bigSt.amount.toFixed(0)}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200 flex justify-between items-center">
                          <span className="font-bold text-cyan-700">SMALL ({smallSt.count})</span>
                          <span className="font-black text-slate-900">৳{smallSt.amount.toFixed(0)}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex justify-between items-center">
                          <span className="font-bold text-rose-700">ODD ({oddSt.count})</span>
                          <span className="font-black text-slate-900">৳{oddSt.amount.toFixed(0)}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                          <span className="font-bold text-emerald-700">EVEN ({evenSt.count})</span>
                          <span className="font-black text-slate-900">৳{evenSt.amount.toFixed(0)}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                          <span className="font-bold text-slate-600">2 SAME ({twoSameSt.count})</span>
                          <span className="font-black text-slate-900">৳{twoSameSt.amount.toFixed(0)}</span>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                          <span className="font-bold text-slate-600">3 SAME ({threeSameSt.count})</span>
                          <span className="font-black text-slate-900">৳{threeSameSt.amount.toFixed(0)}</span>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                          <span className="font-bold text-slate-600">DIFF ({diffSt.count})</span>
                          <span className="font-black text-slate-900">৳{diffSt.amount.toFixed(0)}</span>
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">SUMS 3-18 WAGERED (CLICK TO FORCE SUM)</div>
                        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 text-center font-mono">
                          {Array.from({ length: 16 }, (_, idx) => idx + 3).map((s) => (
                            <button
                              key={s}
                              onClick={() => handleForceK3(`SUM:${s}`)}
                              className={`p-2 rounded-xl border transition-all active:scale-95 ${
                                forcedK3 === `SUM:${s}` ? 'bg-cyan-50 border-cyan-400' : 'bg-slate-50 border-slate-200 hover:border-cyan-500'
                              }`}
                            >
                              <div className="font-black text-slate-900">{s}</div>
                              <div className="text-[10px] text-cyan-700 font-bold">৳{sumStats[s].amount.toFixed(0)}</div>
                              <div className="text-[9px] text-slate-500">{sumStats[s].count}x</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {roundBets.length > 0 && (
                        <div className="pt-2 border-t border-slate-200 space-y-1.5 max-h-48 overflow-y-auto">
                          <div className="text-[10px] font-bold text-slate-500 uppercase">ACTIVE MOBILE BETS ({roundBets.length})</div>
                          {roundBets.map((rb) => (
                            <div key={rb.id} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                              <div className="min-w-0">
                                <span className="font-bold text-slate-900">{rb.userPhone || rb.nickname || 'Player'}</span>
                                <span className="mx-1.5 text-slate-600">•</span>
                                <span className="font-black uppercase text-cyan-700">{rb.betType}: {rb.selection}</span>
                              </div>
                              <div className="font-mono font-black text-cyan-700 flex-shrink-0">৳{Number(rb.totalAmount).toFixed(0)}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* ---------------- DESHI 5D ENGINE TAB ---------------- */}
              {engineTab === 'd5' && (() => {
                const forcedD5 = adminSettings.nextD5Outcomes?.[selectedD5Mode] || 'AUTO';
                const d5Queue = adminSettings.queuedD5Outcomes?.[selectedD5Mode] || [];
                const latestServerD5 = adminLotteryResults[`d5_${selectedD5Mode}`];
                const lastDigits: [number, number, number, number, number] =
                  Array.isArray(latestServerD5?.digits) && latestServerD5.digits.length === 5
                    ? latestServerD5.digits
                    : getSyncedD5Digits(selectedD5Mode, String(BigInt(d5Info.period) - 1n));
                const lastSum = lastDigits.reduce((a, b) => a + b, 0);

                const poolKey = `d5_${selectedD5Mode}_${d5Info.period}`;
                const poolEntry = marketPools?.[poolKey];
                const roundBets = globalLotteryBets.filter(
                  (b) => b.game === 'd5' && b.mode === selectedD5Mode && b.periodNumber === d5Info.period && b.status === 'pending'
                );

                const getD5SumStat = (sel: string, bt: string) => {
                  const key = `SUM:${bt}:${sel}`;
                  const pAmt = Number(poolEntry?.selections?.[key] || 0);
                  const pCnt = Number(poolEntry?.selectionCounts?.[key] || 0);
                  const matching = roundBets.filter((b) => b.position === 'SUM' && b.selection === sel);
                  const bAmt = matching.reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0);
                  return { amount: Math.max(pAmt, bAmt), count: Math.max(pCnt, matching.length) };
                };

                const sumBigSt = getD5SumStat('Big', 'size');
                const sumSmallSt = getD5SumStat('Small', 'size');
                const sumOddSt = getD5SumStat('Odd', 'parity');
                const sumEvenSt = getD5SumStat('Even', 'parity');

                const posStats = (['A', 'B', 'C', 'D', 'E'] as const).map((pos) => {
                  const pKeys = Object.keys(poolEntry?.selections || {}).filter((k) => k.startsWith(`${pos}:`));
                  const pAmt = pKeys.reduce((acc, k) => acc + Number(poolEntry?.selections?.[k] || 0), 0);
                  const pCnt = pKeys.reduce((acc, k) => acc + Number(poolEntry?.selectionCounts?.[k] || 0), 0);
                  const matching = roundBets.filter((b) => b.position === pos);
                  const bAmt = matching.reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0);
                  return { pos, amount: Math.max(pAmt, bAmt), count: Math.max(pCnt, matching.length) };
                });

                const totalPoolAmt = Math.max(
                  Number(poolEntry?.totalAmount || 0),
                  roundBets.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0)
                );

                return (
                  <div className="space-y-4">
                    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-xs font-black text-slate-500">DESHI 5D TYPE:</span>
                        <select
                          value={selectedD5Mode}
                          onChange={(e) => setSelectedD5Mode(e.target.value as D5Mode)}
                          className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 outline-none"
                        >
                          <option value="1m">Deshi 5D 1 Minute</option>
                          <option value="3m">Deshi 5D 3 Minutes</option>
                          <option value="5m">Deshi 5D 5 Minutes</option>
                          <option value="10m">Deshi 5D 10 Minutes</option>
                        </select>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            forcedD5 === 'AUTO'
                              ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                              : 'bg-cyan-50 text-cyan-700'
                          }`}
                        >
                          {forcedD5 === 'AUTO' ? 'AUTO' : `FORCED: ${forcedD5}`}
                        </span>
                      </div>
                      <span className="text-xs font-mono text-slate-500">Tick: <AdminLiveClock mode="time" /></span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-black text-slate-900">⚡ FORCE RESULT NOW (DESHI 5D)</div>
                          <span className="text-[10px] text-slate-500">Instant Sync to App</span>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">LAST 5D RESULT</div>
                            <div className="flex items-center gap-1.5">
                              {lastDigits.map((dg, idx) => (
                                <span key={idx} className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0891B2] to-[#0E7490] text-white font-black text-sm flex items-center justify-center shadow-sm">
                                  {dg}
                                </span>
                              ))}
                              <span className="ml-1 text-xs font-black text-slate-800">
                                Sum {lastSum} • {lastSum >= 23 ? 'Big' : 'Small'}
                              </span>
                            </div>
                            <div className="text-xs font-mono font-black text-cyan-700 pt-1">Period: {d5Info.period}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              NEXT IN:{' '}
                              <span className="text-rose-600 font-black tabular-nums">
                                {String(Math.floor(d5Info.rem / 60)).padStart(2, '0')}:{String(d5Info.rem % 60).padStart(2, '0')}
                              </span>
                            </div>
                          </div>
                          <div className="px-3 py-2 rounded-xl bg-purple-50 border border-purple-200 text-center min-w-[82px]">
                            <div className="text-[9px] font-black text-purple-700 uppercase">QUEUED</div>
                            <div className="text-xs font-mono font-black text-slate-900 mt-0.5">
                              {d5Queue.length > 0 ? d5Queue[0] : '—'}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                          {(['SUM_BIG', 'SUM_SMALL', 'SUM_ODD', 'SUM_EVEN'] as const).map((preset) => (
                            <button
                              key={preset}
                              onClick={() => handleForceD5(preset)}
                              className={`py-2 rounded-xl font-black text-[11px] border transition-all ${
                                forcedD5 === preset
                                  ? 'bg-cyan-600 border-cyan-400 text-white shadow-sm'
                                  : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-cyan-500'
                              }`}
                            >
                              {preset.replace('SUM_', 'SUM ')}
                            </button>
                          ))}
                        </div>

                        <div>
                          <div className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">EXACT 5-DIGIT PICKER (A-E)</div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(['A', 'B', 'C', 'D', 'E'] as const).map((posLabel, idx) => (
                              <select
                                key={posLabel}
                                value={d5DigitPick[idx]}
                                onChange={(e) => {
                                  const next = [...d5DigitPick] as [number, number, number, number, number];
                                  next[idx] = Number(e.target.value);
                                  setD5DigitPick(next);
                                }}
                                className="flex-1 min-w-[54px] px-2 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-black text-xs text-slate-900 text-center"
                              >
                                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((dg) => (
                                  <option key={dg} value={dg}>{posLabel}:{dg}</option>
                                ))}
                              </select>
                            ))}
                            <button
                              type="button"
                              onClick={() => handleForceD5(d5DigitPick.join(','))}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black whitespace-nowrap"
                            >
                              FORCE 5D
                            </button>
                          </div>
                        </div>

                        <button
                          onClick={() => handleForceD5('AUTO')}
                          className={`w-full py-2 rounded-xl font-black text-xs border transition-all ${
                            forcedD5 === 'AUTO'
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-500'
                          }`}
                        >
                          ↺ RESET TO AUTO ({ctrlD5})
                        </button>
                      </div>

                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-black text-slate-900">⏱ QUEUE NEXT RESULT (DESHI 5D)</div>
                          <span className="text-[10px] text-slate-500">Auto Consumes Next Round</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {['SUM_BIG', 'SUM_SMALL', 'SUM_ODD', 'SUM_EVEN'].map((preset) => (
                            <button
                              key={preset}
                              onClick={() => handleQueueD5(preset)}
                              className="py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-purple-400 font-black text-xs text-slate-900 active:scale-95"
                            >
                              + {preset.replace('SUM_', 'SUM ')}
                            </button>
                          ))}
                          <button
                            onClick={() => handleQueueD5(d5DigitPick.join(','))}
                            className="col-span-2 sm:col-span-2 py-2.5 rounded-xl bg-purple-50 border border-purple-200 hover:border-purple-400 font-mono font-black text-xs text-purple-800 active:scale-95"
                          >
                            + [{d5DigitPick.join('-')}]
                          </button>
                        </div>

                        {d5Queue.length > 0 && (
                          <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-bold text-purple-700 mr-1">QUEUE:</span>
                            {d5Queue.map((qItem, i) => (
                              <span key={i} className="px-2 py-0.5 rounded-full bg-purple-600 text-white text-[11px] font-mono font-black">
                                {qItem}
                              </span>
                            ))}
                          </div>
                        )}

                        <button
                          onClick={handleClearD5Queue}
                          className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-black"
                        >
                          ✕ CLEAR QUEUE
                        </button>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-black text-cyan-700">
                            LIVE BET POOL — DESHI 5D {selectedD5Mode.toUpperCase()} (৳{totalPoolAmt.toFixed(2)})
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {Math.max(Number(poolEntry?.betCount || 0), roundBets.length)} live bets • Period {d5Info.period}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex justify-between items-center">
                          <span className="font-bold text-amber-700">SUM BIG ({sumBigSt.count})</span>
                          <span className="font-black text-slate-900">৳{sumBigSt.amount.toFixed(0)}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200 flex justify-between items-center">
                          <span className="font-bold text-cyan-700">SUM SMALL ({sumSmallSt.count})</span>
                          <span className="font-black text-slate-900">৳{sumSmallSt.amount.toFixed(0)}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex justify-between items-center">
                          <span className="font-bold text-rose-700">SUM ODD ({sumOddSt.count})</span>
                          <span className="font-black text-slate-900">৳{sumOddSt.amount.toFixed(0)}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                          <span className="font-bold text-emerald-700">SUM EVEN ({sumEvenSt.count})</span>
                          <span className="font-black text-slate-900">৳{sumEvenSt.amount.toFixed(0)}</span>
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">POSITION A-E POOL BREAKDOWN</div>
                        <div className="grid grid-cols-5 gap-2 text-center font-mono">
                          {posStats.map((ps) => (
                            <div key={ps.pos} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                              <div className="font-black text-slate-900">Pos {ps.pos}</div>
                              <div className="text-[11px] text-cyan-700 font-bold">৳{ps.amount.toFixed(0)}</div>
                              <div className="text-[9px] text-slate-500">{ps.count} bets</div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {roundBets.length > 0 && (
                        <div className="pt-2 border-t border-slate-200 space-y-1.5 max-h-48 overflow-y-auto">
                          <div className="text-[10px] font-bold text-slate-500 uppercase">ACTIVE MOBILE BETS ({roundBets.length})</div>
                          {roundBets.map((rb) => (
                            <div key={rb.id} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                              <div className="min-w-0">
                                <span className="font-bold text-slate-900">{rb.userPhone || rb.nickname || 'Player'}</span>
                                <span className="mx-1.5 text-slate-600">•</span>
                                <span className="font-black uppercase text-cyan-700">
                                  {rb.position || 'SUM'} · {rb.betType}: {rb.selection}
                                </span>
                              </div>
                              <div className="font-mono font-black text-cyan-700 flex-shrink-0">৳{Number(rb.totalAmount).toFixed(0)}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* 4-MODE MARKET & GAME ENGINE CONTROLLER + BINARY NEXT CANDLE PREVIEW */}
              {(() => {
                const goldSpec = BINARY_MARKET_MAP['XAU/USD'];
                const btcSpec = BINARY_MARKET_MAP['BTC/USDT'];
                const goldNext = goldSpec
                  ? getNextBinaryCandlePreview(goldSpec, binaryBiasDraft, nowMs, tzOffsetDraft)
                  : null;
                const btcNext = btcSpec
                  ? getNextBinaryCandlePreview(btcSpec, binaryBiasDraft, nowMs, tzOffsetDraft)
                  : null;
                const controlOptions: Array<{ value: MarketControlMode; label: string }> = [
                  { value: 'AUTO', label: 'AUTO (Balanced RNG)' },
                  { value: 'HIGH_BET_LOSS', label: 'HIGH BET LOSS (Low Side Wins)' },
                  { value: 'HIGH_BET_WIN', label: 'HIGH BET WIN (Heavy Side Wins)' },
                  { value: 'LOW_BET_WIN', label: 'LOW BET WIN (Minority Side Wins)' },
                  { value: 'LOW_BET_LOSS', label: 'LOW BET LOSS (Minority Side Loses)' }
                ];

                return (
                  <div className="bg-white border border-cyan-200 rounded-2xl p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-black text-cyan-700 tracking-wider">
                          4-MODE MARKET &amp; GAME ENGINE CONTROLLER
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Control Deshi K3, Deshi 5D, Mines 777, Binary &amp; Gold Market, and Coin Flip live payout pools.
                        </p>
                      </div>
                      <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-emerald-600">
                        Live Pool Sync ({Object.keys(marketPools || {}).length} active pools)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">DESHI WINGO MODE</label>
                        <select
                          value={ctrlEwiWingo}
                          onChange={(e) => setCtrlEwiWingo(e.target.value as MarketControlMode)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold"
                        >
                          {controlOptions.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">DESHI K3 MODE</label>
                        <select
                          value={ctrlK3}
                          onChange={(e) => setCtrlK3(e.target.value as MarketControlMode)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold"
                        >
                          {controlOptions.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">DESHI 5D MODE</label>
                        <select
                          value={ctrlD5}
                          onChange={(e) => setCtrlD5(e.target.value as MarketControlMode)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold"
                        >
                          {controlOptions.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">MINES 777 MODE</label>
                        <select
                          value={ctrlMines}
                          onChange={(e) => setCtrlMines(e.target.value as MarketControlMode)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold"
                        >
                          {controlOptions.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">BINARY &amp; GOLD MODE</label>
                        <select
                          value={ctrlBinary}
                          onChange={(e) => setCtrlBinary(e.target.value as MarketControlMode)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold"
                        >
                          {controlOptions.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">COIN FLIP MODE</label>
                        <select
                          value={ctrlCoinFlip}
                          onChange={(e) => setCtrlCoinFlip(e.target.value as MarketControlMode)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold"
                        >
                          {controlOptions.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">MINES PATTERN</label>
                        <select
                          value={minesPatternDraft}
                          onChange={(e) => setMinesPatternDraft(e.target.value as MinesPatternMode)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-cyan-700 font-bold"
                        >
                          <option value="RANDOM">RANDOM (Fair / 4-Mode)</option>
                          <option value="FIRST_WIN_SECOND_LOSS">1st Safe → 2nd Boom</option>
                          <option value="THREE_WIN_TEN_LOSS">3 Win Rounds → 10 Loss Rounds</option>
                        </select>
                      </div>
                    </div>

                    {/* Binary Next Candle Bias + Live Preview */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-end bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">
                          BINARY NEXT CANDLE BIAS
                        </label>
                        <select
                          value={binaryBiasDraft}
                          onChange={(e) => setBinaryBiasDraft(e.target.value as 'AUTO' | 'BULL' | 'BEAR')}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 font-bold text-xs"
                        >
                          <option value="AUTO">AUTO (Natural Chart)</option>
                          <option value="BULL">FORCE BULL (Green Up)</option>
                          <option value="BEAR">FORCE BEAR (Red Down)</option>
                        </select>
                      </div>

                      {goldNext && (
                        <div className="p-2.5 rounded-xl bg-white border border-cyan-500/25 flex items-center justify-between text-xs">
                          <div>
                            <div className="text-[10px] font-bold text-cyan-700">
                              NEXT XAU/USD CANDLE ({goldNext.timeLabel} {formatOffsetLabel(tzOffsetDraft)})
                            </div>
                            <div className="text-[11px] font-mono text-slate-700 mt-0.5">
                              O: {goldNext.open.toFixed(2)} → C: {goldNext.close.toFixed(2)}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-1 rounded-lg font-black text-[11px] ${
                              goldNext.direction === 'BULL'
                                ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                                : 'bg-rose-50 border border-rose-200 text-rose-600'
                            }`}
                          >
                            {goldNext.direction === 'BULL' ? '▲ BULL GREEN' : '▼ BEAR RED'} ({goldNext.secUntilNext}s)
                          </span>
                        </div>
                      )}

                      {btcNext && (
                        <div className="p-2.5 rounded-xl bg-white border border-cyan-500/25 flex items-center justify-between text-xs">
                          <div>
                            <div className="text-[10px] font-bold text-cyan-700">
                              NEXT BTC/USDT CANDLE ({btcNext.timeLabel})
                            </div>
                            <div className="text-[11px] font-mono text-slate-700 mt-0.5">
                              O: {btcNext.open.toFixed(2)} → C: {btcNext.close.toFixed(2)}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-1 rounded-lg font-black text-[11px] ${
                              btcNext.direction === 'BULL'
                                ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                                : 'bg-rose-50 border border-rose-200 text-rose-600'
                            }`}
                          >
                            {btcNext.direction === 'BULL' ? '▲ BULL GREEN' : '▼ BEAR RED'}
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        updateAdminSettings({
                          gameControlModes: {
                            ewiWingo: ctrlEwiWingo,
                            k3: ctrlK3,
                            d5: ctrlD5,
                            mines: ctrlMines,
                            binary: ctrlBinary,
                            coinflip: ctrlCoinFlip
                          },
                          minesPattern: minesPatternDraft,
                          binaryNextCandleBias: binaryBiasDraft
                        })
                      }
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] hover:brightness-110 text-white font-black text-xs shadow-md"
                    >
                      SAVE ENGINE CONTROLS &amp; APPLY LIVE
                    </button>
                  </div>
                );
              })()}

              {/* CRASH GAME CONTROLS (AVIATOR PLANE / LUCKY JET / PLANE) */}
              {(() => {
                const st = crashLiveData?.state;
                const pl = crashLiveData?.pool;
                const activeBets = Array.isArray(pl?.bets)
                  ? pl.bets.filter((b: any) => b.status === 'active')
                  : [];
                const phase = st?.phase || 'waiting';
                const crashHistory: number[] = Array.isArray(st?.crashHistory) ? st.crashHistory : [];
                const gameTabs: Array<{ id: 'aviator' | 'luckyjet' | 'plane'; label: string }> = [
                  { id: 'aviator', label: 'Aviator Plane' },
                  { id: 'luckyjet', label: 'Lucky Jet' },
                  { id: 'plane', label: 'PLANE' }
                ];

                return (
                  <div className="bg-white border border-cyan-500/30 rounded-2xl p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Rocket className="w-4 h-4 text-cyan-700" />
                        <div>
                          <h3 className="text-xs font-black text-cyan-700 tracking-wider">
                            CRASH GAME LIVE CONTROLS
                          </h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Monitor active bet pools and trigger instant round crash across Aviator Plane, Lucky Jet &amp; PLANE.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
                        {gameTabs.map((gt) => (
                          <button
                            key={gt.id}
                            type="button"
                            onClick={() => setCrashControlGame(gt.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap transition-all ${
                              crashControlGame === gt.id
                                ? 'bg-cyan-500/20 text-cyan-700 border border-cyan-400/40'
                                : 'text-slate-500 hover:text-slate-900'
                            }`}
                          >
                            {gt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[10px] font-bold text-slate-500 uppercase">PHASE</div>
                        <div
                          className={`text-xs font-black mt-1 uppercase ${
                            phase === 'flying'
                              ? 'text-emerald-600'
                              : phase === 'crashed'
                              ? 'text-rose-600'
                              : 'text-cyan-700'
                          }`}
                        >
                          {phase}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[10px] font-bold text-slate-500 uppercase">MULTIPLIER</div>
                        <div className="text-sm font-mono font-black text-cyan-700 tabular-nums mt-0.5">
                          {Number(st?.currentMultiplier || 1).toFixed(2)}x
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[10px] font-bold text-slate-500 uppercase">ROUND POOL</div>
                        <div className="text-sm font-mono font-black text-slate-900 tabular-nums mt-0.5">
                          ৳{Number(pl?.totalPool || st?.totalPool || 0).toFixed(0)}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[10px] font-bold text-slate-500 uppercase">PAID OUT</div>
                        <div className="text-sm font-mono font-black text-cyan-700 tabular-nums mt-0.5">
                          ৳{Number(pl?.totalPaidOut || st?.totalPaidOut || 0).toFixed(0)}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 col-span-2 sm:col-span-1">
                        <div className="text-[10px] font-bold text-slate-500 uppercase">ACTIVE BETS</div>
                        <div className="text-sm font-mono font-black text-emerald-600 tabular-nums mt-0.5">
                          {activeBets.length}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-[11px] font-mono text-slate-500">
                        Round ID: <span className="text-slate-800 font-bold">{st?.roundId || '—'}</span>
                        {phase === 'waiting' && st?.countdownRemaining !== undefined && (
                          <span className="ml-2 text-cyan-700">· Takeoff in {Number(st.countdownRemaining).toFixed(1)}s</span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={phase !== 'flying' || isCrashForcing}
                        onClick={handleForceCrashNow}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-slate-100 disabled:text-slate-500 text-white text-xs font-black whitespace-nowrap transition-all active:scale-95"
                      >
                        {isCrashForcing
                          ? 'Crashing...'
                          : phase === 'flying'
                          ? `Force Crash ${crashControlGame.toUpperCase()} Now`
                          : 'Waiting for Flight'}
                      </button>
                    </div>

                    {crashHistory.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200">
                        <span className="text-[10px] font-bold text-slate-500 mr-1">RECENT:</span>
                        {crashHistory.slice(0, 10).map((m, idx) => (
                          <span
                            key={idx}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-black tabular-nums ${
                              m >= 2
                                ? 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/30'
                                : 'bg-rose-500/15 text-rose-700 border border-rose-500/30'
                            }`}
                          >
                            {Number(m).toFixed(2)}x
                          </span>
                        ))}
                      </div>
                    )}

                    {activeBets.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 space-y-1.5 max-h-40 overflow-y-auto">
                        <div className="text-[10px] font-bold text-slate-500 uppercase">
                          LIVE {crashControlGame.toUpperCase()} BETTORS ({activeBets.length})
                        </div>
                        {activeBets.map((b: any) => (
                          <div
                            key={b.id}
                            className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                          >
                            <span className="font-bold text-slate-800 truncate">
                              {b.nickname || b.userId}
                            </span>
                            <span className="font-mono font-black text-cyan-700 tabular-nums">
                              ৳{Number(b.amount || 0).toFixed(0)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
            );
          })()}

          {/* ---------------- 5. BANNERS ---------------- */}
          {navTab === 'banners' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs text-slate-500 font-mono">
                  {(adminSettings.banners || []).length} / 10 banners (Synced to All Phones)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      updateAdminSettings({
                        banners: DEFAULT_BANNERS,
                        bannersCustomized: false
                      });
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-cyan-700 text-xs font-bold flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>RESTORE 3 DEFAULT</span>
                  </button>
                  <button
                    onClick={() => {
                      if ((adminSettings.banners || []).length >= 10) {
                        showToast('Maximum 10 banners limit reached. Delete an existing banner first.');
                        return;
                      }
                      setBannerModal({
                        title: '',
                        url: '',
                        link: '#/wingo',
                        sortOrder: (adminSettings.banners || []).length + 1,
                        active: true
                      });
                    }}
                    className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>ADD BANNER</span>
                  </button>
                </div>
              </div>

              {(adminSettings.banners || []).length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
                  No custom banners added yet. Click "+ ADD BANNER" above.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(adminSettings.banners || []).map((b) => (
                    <div
                      key={b.id}
                      className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
                    >
                      <div className="h-36 bg-slate-50 relative">
                        <img src={b.url} alt={b.title} className="w-full h-full object-cover" />
                        <span
                          className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md text-[10px] font-black ${
                            b.active !== false
                              ? 'bg-emerald-500 text-white'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {b.active !== false ? 'ENABLED' : 'DISABLED'}
                        </span>
                      </div>
                      <div className="p-3.5 space-y-3">
                        <div>
                          <div className="font-black text-sm text-slate-900">{b.title}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            Link: {b.link || 'Home Default'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              const next = (adminSettings.banners || []).map((item) =>
                                item.id === b.id ? { ...item, active: item.active === false } : item
                              );
                              updateAdminSettings({ banners: next });
                            }}
                            className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600/30"
                            title="Enable / Disable"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              setBannerModal({
                                id: b.id,
                                title: b.title,
                                url: b.url,
                                link: b.link || '',
                                sortOrder: b.sortOrder || 0,
                                active: b.active !== false
                              })
                            }
                            className="p-2 rounded-lg bg-slate-100 text-slate-800 hover:bg-slate-200"
                            title="Edit Banner"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              updateAdminSettings({
                                banners: (adminSettings.banners || []).filter((x) => x.id !== b.id)
                              });
                            }}
                            className="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                            title="Delete Banner"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ---------------- 6. BROADCAST ---------------- */}
          {navTab === 'broadcast' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Send Broadcast */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-xs font-black text-cyan-700 tracking-wider">SEND BROADCAST</h3>
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {[
                          {
                            label: 'Payouts Active',
                            title: 'Instant Withdrawals Active',
                            msg: 'All bKash & Nagad withdrawal channels are running fast. Verified IDs receive instant payouts.'
                          },
                          {
                            label: 'Flash Drop Alert',
                            title: 'Flash Cash Rain Live!',
                            msg: 'Limited Flash Bonus Drop is open on Home & Activity right now. Claim before slots run out!'
                          },
                          {
                            label: 'Maintenance',
                            title: 'Scheduled Upgrade Notice',
                            msg: 'Quick server optimization in progress for 10 minutes. All balances and active rounds remain safe.'
                          },
                          {
                            label: 'Security',
                            title: 'Account Protection Reminder',
                            msg: 'Verify your @gmail.com in Account to keep withdrawals unlocked and protect your wallet.'
                          }
                        ].map((tpl) => (
                          <button
                            key={tpl.label}
                            type="button"
                            onClick={() => {
                              setBrdTitle(tpl.title);
                              setBrdMessage(tpl.msg);
                            }}
                            className="px-2 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-[10px] font-bold text-cyan-800"
                          >
                            + {tpl.label}
                          </button>
                        ))}
                      </div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">TITLE</label>
                      <input
                        type="text"
                        value={brdTitle}
                        onChange={(e) => setBrdTitle(e.target.value)}
                        placeholder="Announcement title"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">MESSAGE</label>
                      <textarea
                        rows={4}
                        value={brdMessage}
                        onChange={(e) => setBrdMessage(e.target.value)}
                        placeholder="Write broadcast notice..."
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">TARGET</label>
                      <select
                        value={brdTarget}
                        onChange={(e) => setBrdTarget(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                      >
                        <option value="all">All Users</option>
                        <option value="vip">VIP Users</option>
                        <option value="active">Active Bettors</option>
                      </select>
                    </div>
                    <button
                      onClick={() => {
                        if (!brdTitle.trim() || !brdMessage.trim()) {
                          showToast('Please enter title and message');
                          return;
                        }
                        sendBroadcastNotice(brdTitle, brdMessage, brdTarget);
                        setBrdTitle('');
                        setBrdMessage('');
                      }}
                      className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black"
                    >
                      SEND NOTICE
                    </button>
                  </div>
                </div>

                {/* Popup / Marquee */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-xs font-black text-cyan-700 tracking-wider">POPUP / MARQUEE ANNOUNCEMENT</h3>
                  <div className="space-y-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                        MARQUEE TEXT
                      </label>
                      <input
                        type="text"
                        value={marqueeDraft}
                        onChange={(e) => setMarqueeDraft(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                        POPUP TITLE
                      </label>
                      <input
                        type="text"
                        value={popupTitleDraft}
                        onChange={(e) => setPopupTitleDraft(e.target.value)}
                        placeholder="ANNOUNCEMENT"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <ImageInputField
                        label="POPUP POSTER IMAGE (UPLOAD, COPY-PASTE OR URL)"
                        value={popupImageDraft}
                        onChange={setPopupImageDraft}
                        placeholder="Paste image, upload file, or enter URL..."
                        maxDim={720}
                        quality={0.78}
                        maxLength={310000}
                        onToast={showToast}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                        POPUP MESSAGE
                      </label>
                      <textarea
                        rows={3}
                        value={popupMsgDraft}
                        onChange={(e) => setPopupMsgDraft(e.target.value)}
                        placeholder="Write multiline announcement notice..."
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={popupEnabledDraft}
                        onChange={(e) => setPopupEnabledDraft(e.target.checked)}
                        className="rounded"
                      />
                      <span>Enable System Popup</span>
                    </label>
                    <button
                      onClick={() => {
                        updateAdminSettings({
                          marqueeText: marqueeDraft,
                          popupTitle: popupTitleDraft,
                          popupMessage: popupMsgDraft,
                          popupImageUrl: popupImageDraft,
                          enableSystemPopup: popupEnabledDraft
                        });
                      }}
                      className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black"
                    >
                      SAVE POPUP &amp; CONFIG
                    </button>
                  </div>
                </div>
              </div>

              {/* Flash Bonus / Promo Rain Campaign Builder */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black text-cyan-700 tracking-wider uppercase flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-amber-500" />
                      <span>FLASH BONUS / PROMO RAIN CAMPAIGN BUILDER</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Launch a limited-time instant cash drop displayed live on Home &amp; Activity pages.
                    </p>
                  </div>
                  {adminSettings.flashPromo?.active && adminSettings.flashPromo.expiresAtMs > Date.now() && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-black tabular-nums">
                      LIVE · {adminSettings.flashPromo.claimedCount}/{adminSettings.flashPromo.maxClaims} Claimed
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Campaign Title
                    </label>
                    <input
                      type="text"
                      value={flashTitleDraft}
                      onChange={(e) => setFlashTitleDraft(e.target.value)}
                      placeholder="Flash Cash Rain"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Bonus Amount (৳)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={10000}
                      value={flashAmountDraft}
                      onChange={(e) => setFlashAmountDraft(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Max Claim Slots
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={flashMaxClaimsDraft}
                      onChange={(e) => setFlashMaxClaimsDraft(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Duration (Minutes)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={1440}
                      value={flashDurationMinDraft}
                      onChange={(e) => setFlashDurationMinDraft(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900 tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={flashVerifiedOnlyDraft}
                      onChange={(e) => setFlashVerifiedOnlyDraft(e.target.checked)}
                      className="rounded"
                    />
                    <span>Require Gmail ID Verified to claim</span>
                  </label>

                  <div className="flex items-center gap-2">
                    {adminSettings.flashPromo?.active && (
                      <button
                        type="button"
                        onClick={() => {
                          updateAdminSettings({
                            flashPromo: {
                              ...adminSettings.flashPromo!,
                              active: false
                            }
                          });
                          showToast('Flash Bonus campaign ended.');
                        }}
                        className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-black"
                      >
                        End Campaign
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const title = flashTitleDraft.trim() || 'Flash Cash Rain';
                        const amount = Math.max(5, Math.min(10000, Number(flashAmountDraft) || 50));
                        const maxClaims = Math.max(1, Math.min(5000, Number(flashMaxClaimsDraft) || 50));
                        const mins = Math.max(1, Math.min(1440, Number(flashDurationMinDraft) || 30));
                        const now = Date.now();
                        updateAdminSettings({
                          flashPromo: {
                            id: `fp_${now}`,
                            title,
                            amount,
                            maxClaims,
                            claimedCount: 0,
                            createdAt: new Date(now).toISOString(),
                            expiresAtMs: now + mins * 60_000,
                            active: true,
                            verifiedOnly: flashVerifiedOnlyDraft
                          }
                        });
                        showToast(`Flash Bonus "${title}" (৳${amount}) launched for ${mins}m!`);
                      }}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white text-xs font-black shadow-xs hover:brightness-110 active:scale-98 flex items-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5 text-amber-300" />
                      <span>Launch Flash Drop</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* History */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <h3 className="text-xs font-black text-slate-500 tracking-wider">HISTORY</h3>
                {(adminSettings.broadcasts || []).length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center">No broadcast history yet</div>
                ) : (
                  <div className="space-y-2">
                    {(adminSettings.broadcasts || []).map((b) => (
                      <div
                        key={b.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-bold text-xs text-slate-900">{b.title}</div>
                          <div className="text-[11px] text-slate-700">{b.message}</div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            {b.time} • Target: {b.target}
                          </div>
                        </div>
                        <button
                          onClick={() => deleteBroadcastNotice(b.id)}
                          className="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------------- 7. DEPOSITS ---------------- */}
          {navTab === 'deposits' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 tabular-nums">
                <div className="bg-white border border-emerald-200 rounded-2xl p-3">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Today Deposit</div>
                  <div className="text-base font-black font-mono text-emerald-700 mt-0.5">
                    ৳{financialStats.todayDep.toLocaleString()}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-3">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">All-Time Deposit</div>
                  <div className="text-base font-black font-mono text-slate-900 mt-0.5">
                    ৳{financialStats.totalDep.toLocaleString()}
                  </div>
                </div>
                <div className="bg-white border border-cyan-200 rounded-2xl p-3">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Today Net Profit</div>
                  <div
                    className={`text-base font-black font-mono mt-0.5 ${
                      financialStats.todayProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {financialStats.todayProfit >= 0 ? '+' : '-'}৳{Math.abs(financialStats.todayProfit).toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 tabular-nums">
                {financialStats.channelRows.map((ch) => (
                  <div key={ch.channel} className="bg-white border border-slate-200 rounded-xl px-3 py-2">
                    <div className="text-[10px] font-black text-slate-600 truncate">{ch.channel}</div>
                    <div className="text-xs font-mono font-black text-emerald-700 mt-0.5">
                      +৳{ch.depAmount.toLocaleString()} ({ch.depCount})
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={depSearch}
                      onChange={(e) => setDepSearch(e.target.value)}
                      placeholder="Search phone, TrxID, or Order ID..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                    />
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isRefreshingFinance}
                      onClick={async () => {
                        setIsRefreshingFinance(true);
                        try {
                          await syncServerDataNow();
                          showToast('Deposits refreshed');
                        } finally {
                          setIsRefreshingFinance(false);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] hover:brightness-110 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingFinance ? 'animate-spin' : ''}`} />
                      <span>Refresh Deposits</span>
                    </button>
                    <span className="text-xs text-slate-500 font-mono">{filteredDeposits.length} requests</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {([
                      { id: 'pending', label: 'Pending' },
                      { id: 'processing', label: 'Processing' },
                      { id: 'approved', label: 'Completed' },
                      { id: 'rejected', label: 'Rejected' },
                      { id: 'all', label: 'All' }
                    ] as const).map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setDepFilter(tab.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                          depFilter === tab.id
                            ? 'bg-cyan-50 border-cyan-500 text-cyan-700'
                            : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {([
                      { id: 'all', label: 'All Channels' },
                      { id: 'bkash_nagad', label: 'bKash & Nagad' },
                      { id: 'binary_usdt', label: 'USDT / Binance' }
                    ] as const).map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setDepChannelFilter(ch.id)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition-all ${
                          depChannelFilter === ch.id
                            ? 'bg-gradient-to-r from-[#0891B2] to-[#0D9488] border-transparent text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">USER &amp; UID</th>
                        <th className="px-4 py-3">AMOUNT</th>
                        <th className="px-4 py-3">CHANNEL</th>
                        <th className="px-4 py-3">TrxID</th>
                        <th className="px-4 py-3">DATE</th>
                        <th className="px-4 py-3">STATUS</th>
                        <th className="px-4 py-3 text-right">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredDeposits.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-500">
                            No Deposits Found
                          </td>
                        </tr>
                      ) : (
                        filteredDeposits
                          .slice((depositsPage - 1) * ADMIN_PAGE_SIZE, depositsPage * ADMIN_PAGE_SIZE)
                          .map((d) => {
                          const depUser = allUsers.find((u) => u.id === d.userId || (d.userPhone && u.phone === d.userPhone));
                          return (
                            <tr key={d.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3">
                                <div className="font-bold text-slate-900">{d.userPhone}</div>
                                <div className="text-[10px] text-cyan-700 font-mono font-bold">
                                  UID: {depUser?.uid || d.userId}
                                </div>
                                <div className="text-[10px] text-slate-500 font-mono">From: {d.senderNumber}</div>
                              </td>
                              <td className="px-4 py-3 font-mono font-black text-emerald-600">
                                {d.usdAmount ? (
                                  <div>
                                    <div>${d.usdAmount} USDT</div>
                                    <div className="text-[10px] text-slate-500">৳{d.amount.toFixed(2)}</div>
                                  </div>
                                ) : (
                                  `৳${d.amount.toFixed(2)}`
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-bold text-slate-800">{d.method}</div>
                                {(d.channel || d.gatewayName) && (
                                  <div className="text-[10px] font-semibold text-cyan-700">
                                    {d.gatewayName || d.channel}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 font-mono font-bold text-cyan-700">
                                <div>{d.trxId}</div>
                                <div className="text-[10px] text-slate-500 font-normal">
                                  Order: {d.orderId || d.id}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{d.time}</td>
                              <td className="px-4 py-3">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                    d.status === 'approved'
                                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                                      : d.status === 'rejected'
                                      ? 'bg-rose-50 border border-rose-200 text-rose-600'
                                      : d.status === 'processing'
                                      ? 'bg-sky-100 border border-sky-200 text-sky-700'
                                      : 'bg-amber-50 border border-amber-200 text-amber-800'
                                  }`}
                                >
                                  {d.status === 'approved'
                                    ? 'Completed'
                                    : d.status === 'rejected'
                                    ? 'Rejected'
                                    : d.status === 'processing'
                                    ? 'Processing'
                                    : 'Pending'}
                                </span>
                                {d.status === 'rejected' && (d.rejectionReason || d.adminNote) && (
                                  <div className="text-[10px] text-rose-600 mt-1 max-w-[180px] break-words">
                                    {d.rejectionReason || d.adminNote}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                {d.status === 'pending' || d.status === 'processing' ? (
                                  <div className="inline-flex gap-1.5 flex-wrap justify-end">
                                    {d.status === 'pending' && (
                                      <button
                                        type="button"
                                        onClick={() => markDepositProcessing(d.id)}
                                        className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-black"
                                      >
                                        PROCESSING
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => approveDeposit(d.id)}
                                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black"
                                    >
                                      COMPLETE
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRejectDepositReason('Payment verification failed — invalid TrxID or amount mismatch');
                                        setRejectDepositModal({
                                          id: d.id,
                                          userPhone: d.userPhone,
                                          amount: d.amount,
                                          usdAmount: d.usdAmount
                                        });
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black"
                                    >
                                      REJECT
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-slate-600">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                {filteredDeposits.length > ADMIN_PAGE_SIZE && (() => {
                  const totalPages = Math.max(1, Math.ceil(filteredDeposits.length / ADMIN_PAGE_SIZE));
                  const safePage = Math.min(depositsPage, totalPages);
                  return (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50/70 text-xs">
                      <span className="text-slate-500 font-mono">
                        Page {safePage} of {totalPages} ({filteredDeposits.length} requests)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setDepositsPage((p) => Math.max(1, p - 1))}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold disabled:opacity-40"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => setDepositsPage((p) => Math.min(totalPages, p + 1))}
                          className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white font-bold disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* ---------------- 8. WITHDRAWS ---------------- */}
          {navTab === 'withdraws' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 tabular-nums">
                <div className="bg-white border border-rose-200 rounded-2xl p-3">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Today Withdraw</div>
                  <div className="text-base font-black font-mono text-rose-600 mt-0.5">
                    ৳{financialStats.todayWd.toLocaleString()}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-3">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">All-Time Withdraw</div>
                  <div className="text-base font-black font-mono text-slate-900 mt-0.5">
                    ৳{financialStats.totalWd.toLocaleString()}
                  </div>
                </div>
                <div className="bg-white border border-cyan-200 rounded-2xl p-3">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Total Net Profit</div>
                  <div
                    className={`text-base font-black font-mono mt-0.5 ${
                      financialStats.totalProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {financialStats.totalProfit >= 0 ? '+' : '-'}৳{Math.abs(financialStats.totalProfit).toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 tabular-nums">
                {financialStats.channelRows.map((ch) => (
                  <div key={ch.channel} className="bg-white border border-slate-200 rounded-xl px-3 py-2">
                    <div className="text-[10px] font-black text-slate-600 truncate">{ch.channel}</div>
                    <div className="text-xs font-mono font-black text-rose-600 mt-0.5">
                      -৳{ch.wdAmount.toLocaleString()} ({ch.wdCount})
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {([
                    { id: 'pending', label: 'Pending' },
                    { id: 'processing', label: 'Processing' },
                    { id: 'completed', label: 'Completed' },
                    { id: 'rejected', label: 'Rejected' },
                    { id: 'all', label: 'All' }
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setWdFilter(tab.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                        wdFilter === tab.id
                          ? 'bg-cyan-50 border-blue-500 text-cyan-700'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isRefreshingFinance}
                    onClick={async () => {
                      setIsRefreshingFinance(true);
                      try {
                        await syncServerDataNow();
                        showToast('Refreshed withdrawal list');
                      } finally {
                        setIsRefreshingFinance(false);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] hover:brightness-110 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingFinance ? 'animate-spin' : ''}`} />
                    <span>Refresh Withdraws</span>
                  </button>
                  <span className="text-xs text-slate-500 font-mono whitespace-nowrap">
                    {filteredWithdraws.length} requests
                  </span>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">USER &amp; UID</th>
                        <th className="px-4 py-3">AMOUNT</th>
                        <th className="px-4 py-3">METHOD</th>
                        <th className="px-4 py-3">ACCOUNT NAME</th>
                        <th className="px-4 py-3">NUMBER / WALLET</th>
                        <th className="px-4 py-3">DATE</th>
                        <th className="px-4 py-3">STATUS</th>
                        <th className="px-4 py-3 text-right">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredWithdraws.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-slate-500">
                            No Withdraw Requests Found
                          </td>
                        </tr>
                      ) : (
                        filteredWithdraws
                          .slice((withdrawsPage - 1) * ADMIN_PAGE_SIZE, withdrawsPage * ADMIN_PAGE_SIZE)
                          .map((w) => {
                          const wdUser = allUsers.find((u) => u.id === w.userId || (w.userPhone && u.phone === w.userPhone));
                          return (
                            <tr key={w.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3">
                                <div className="font-bold text-slate-900">{w.userName}</div>
                                <div className="text-[10px] text-cyan-700 font-mono font-bold">
                                  UID: {wdUser?.uid || w.userId}
                                </div>
                                <div className="text-[10px] text-slate-500 font-mono">{w.userPhone}</div>
                              </td>
                              <td className="px-4 py-3 font-mono font-black text-rose-600">
                                ৳{w.amount.toFixed(2)}
                                {w.usdAmount && (
                                  <div className="text-[10px] text-slate-500">{w.usdAmount} USDT</div>
                                )}
                              </td>
                              <td className="px-4 py-3 font-bold text-slate-700">{w.method}</td>
                              <td className="px-4 py-3 font-bold text-slate-900">
                                {w.accountName || '—'}
                              </td>
                              <td className="px-4 py-3 font-mono font-bold text-cyan-700">{w.number}</td>
                              <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{w.time}</td>
                              <td className="px-4 py-3">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                    w.status === 'completed'
                                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                                      : w.status === 'rejected'
                                      ? 'bg-rose-50 border border-rose-200 text-rose-600'
                                      : w.status === 'processing'
                                      ? 'bg-sky-100 border border-sky-200 text-sky-700'
                                      : 'bg-amber-50 border border-amber-200 text-amber-800'
                                  }`}
                                >
                                  {w.status === 'completed'
                                    ? 'Completed'
                                    : w.status === 'rejected'
                                    ? 'Rejected'
                                    : w.status === 'processing'
                                    ? 'Processing'
                                    : 'Pending'}
                                </span>
                                {w.payoutTrxId && (
                                  <div className="text-[10px] font-mono text-emerald-700/95 mt-0.5">
                                    TrxID: {w.payoutTrxId}
                                  </div>
                                )}
                                {w.status === 'rejected' && (w.rejectionReason || w.adminNote) && (
                                  <div className="text-[10px] text-rose-600 mt-1 max-w-[180px] break-words">
                                    {w.rejectionReason || w.adminNote}
                                  </div>
                                )}
                                {w.status === 'rejected' && (
                                  <div className="mt-1">
                                    {Number(w.manualBalanceDelta || 0) > 0 ? (
                                      <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-mono font-bold text-emerald-700">
                                        Added +৳{Number(w.manualBalanceDelta || 0).toFixed(0)}
                                      </span>
                                    ) : Number(w.manualBalanceDelta || 0) < 0 ? (
                                      <span className="inline-block px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-[10px] font-mono font-bold text-rose-700">
                                        Deducted -৳{Math.abs(Number(w.manualBalanceDelta || 0)).toFixed(0)}
                                      </span>
                                    ) : w.skipAutoRefund ? (
                                      <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-mono font-bold text-slate-600">
                                        No Auto-Refund
                                      </span>
                                    ) : null}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                {w.status === 'pending' || w.status === 'processing' ? (
                                  <div className="inline-flex gap-1 flex-wrap justify-end">
                                    {w.status === 'pending' && (
                                      <button
                                        type="button"
                                        onClick={() => updateWithdrawStatus(w.id, 'processing')}
                                        className="px-2 py-1 rounded-md bg-sky-600 text-white text-[10px] font-black whitespace-nowrap"
                                      >
                                        PROCESSING
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => updateWithdrawStatus(w.id, 'completed')}
                                      className="px-2 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-black whitespace-nowrap"
                                    >
                                      COMPLETE
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRejectWithdrawReason('আপনি কিছুক্ষণ পর আবার চেষ্টা করুন ধন্যবাদ');
                                        setRejectTurnoverPenalty('');
                                        setRejectWithdrawModal({
                                          id: w.id,
                                          userName: w.userName,
                                          amount: w.amount
                                        });
                                      }}
                                      className="px-2 py-1 rounded-md bg-rose-600 text-white text-[10px] font-black"
                                    >
                                      REJECT
                                    </button>
                                  </div>
                                ) : w.status === 'rejected' ? (
                                  <div className="inline-flex items-center gap-1.5 justify-end">
                                    <button
                                      type="button"
                                      disabled={adjustingWithdrawId === w.id}
                                      onClick={async () => {
                                        setAdjustingWithdrawId(w.id);
                                        try {
                                          await adjustRejectedWithdrawBalance(w.id, 'add');
                                        } finally {
                                          setAdjustingWithdrawId(null);
                                        }
                                      }}
                                      title={`Add ৳${w.amount.toFixed(0)} back to user balance`}
                                      className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-black shadow-sm whitespace-nowrap"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>৳{w.amount.toFixed(0)}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={adjustingWithdrawId === w.id}
                                      onClick={async () => {
                                        setAdjustingWithdrawId(w.id);
                                        try {
                                          await adjustRejectedWithdrawBalance(w.id, 'deduct');
                                        } finally {
                                          setAdjustingWithdrawId(null);
                                        }
                                      }}
                                      title={`Deduct ৳${w.amount.toFixed(0)} from user balance`}
                                      className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[11px] font-black shadow-sm whitespace-nowrap"
                                    >
                                      <Minus className="w-3 h-3" />
                                      <span>৳{w.amount.toFixed(0)}</span>
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-slate-600">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                {filteredWithdraws.length > ADMIN_PAGE_SIZE && (() => {
                  const totalPages = Math.max(1, Math.ceil(filteredWithdraws.length / ADMIN_PAGE_SIZE));
                  const safePage = Math.min(withdrawsPage, totalPages);
                  return (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50/70 text-xs">
                      <span className="text-slate-500 font-mono">
                        Page {safePage} of {totalPages} ({filteredWithdraws.length} requests)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setWithdrawsPage((p) => Math.max(1, p - 1))}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold disabled:opacity-40"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => setWithdrawsPage((p) => Math.min(totalPages, p + 1))}
                          className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white font-bold disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* ---------------- 9. GIFT CODES ---------------- */}
          {navTab === 'giftcodes' && (
            <div className="space-y-4">
              {/* Top Search & Create Buttons */}
              <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={giftSearch}
                      onChange={(e) => setGiftSearch(e.target.value)}
                      placeholder="Search gift code..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                    />
                  </div>
                  <span className="text-xs text-slate-500 font-mono">
                    {adminSettings.activeGiftCodes.length} codes
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTargetUserSearch('');
                      setGiftModal({
                        isEdit: false,
                        code: generateGiftCodeName(),
                        rewardType: 'deposit_percent',
                        amount: '200',
                        depositBonusPercent: '200',
                        maxClaims: '1',
                        turnoverAmount: '0',
                        expiryDate: '',
                        minRequiredBalance: '0',
                        targetUid: '',
                        reason: '200% Deposit Bonus Reward',
                        note: '200% Deposit Bonus',
                        active: true
                      });
                    }}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white text-xs font-black flex items-center gap-1 shadow-sm"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>+ 200% DEP BONUS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-900 text-xs font-black flex items-center gap-1"
                  >
                    <Layers className="w-3.5 h-3.5 text-purple-700" />
                    <span>+ BULK</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTargetUserSearch('');
                      setGiftModal({
                        isEdit: false,
                        code: generateGiftCodeName(),
                        rewardType: 'fixed',
                        amount: '500',
                        depositBonusPercent: '200',
                        maxClaims: '50',
                        turnoverAmount: '500',
                        expiryDate: '',
                        minRequiredBalance: '0',
                        targetUid: '',
                        reason: 'Special Admin Gift Reward',
                        note: '',
                        active: true
                      });
                    }}
                    className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>CREATE</span>
                  </button>
                </div>
              </div>

              {/* 4 Summary Cards */}
              {(() => {
                const codes = adminSettings.activeGiftCodes;
                const activeCount = codes.filter(
                  (c) =>
                    c.active !== false &&
                    c.claimedCount < c.maxClaims &&
                    (!c.expiresAt || c.expiresAt === 0 || Date.now() <= c.expiresAt)
                ).length;
                const totalClaims = codes.reduce((s, c) => s + (c.claimedCount || 0), 0);
                return (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="bg-white border border-slate-200 rounded-2xl p-4">
                      <div className="text-[10px] font-bold text-slate-500">TOTAL</div>
                      <div className="text-2xl font-black text-purple-700 font-mono mt-1">{codes.length}</div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-4">
                      <div className="text-[10px] font-bold text-slate-500">ACTIVE</div>
                      <div className="text-2xl font-black text-emerald-600 font-mono mt-1">{activeCount}</div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-4">
                      <div className="text-[10px] font-bold text-slate-500">CLAIMS</div>
                      <div className="text-2xl font-black text-cyan-700 font-mono mt-1">{totalClaims}</div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-4">
                      <div className="text-[10px] font-bold text-slate-500">PAID ৳</div>
                      <div className="text-2xl font-black text-cyan-700 font-mono mt-1">
                        ৳{giftClaimedTotal.toFixed(2)}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Gift Codes Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">CODE</th>
                        <th className="px-4 py-3">REWARD</th>
                        <th className="px-4 py-3">CLAIMED / MAX</th>
                        <th className="px-4 py-3">EXPIRY</th>
                        <th className="px-4 py-3">REASON &amp; TARGET USER</th>
                        <th className="px-4 py-3">STATUS</th>
                        <th className="px-4 py-3 text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredGiftCodes.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-500">
                            No gift codes created yet. Click "+ 200% DEP BONUS" or "+ CREATE" above!
                          </td>
                        </tr>
                      ) : (
                        filteredGiftCodes.map((gc) => {
                          const isExpired = Boolean(gc.expiresAt && gc.expiresAt > 0 && Date.now() > gc.expiresAt);
                          const isExhausted = (gc.claimedCount || 0) >= (gc.maxClaims || 1);
                          const isInactive = gc.active === false;
                          const isDepPct = gc.rewardType === 'deposit_percent';
                          const pctVal = Number(gc.depositBonusPercent || gc.amount || 200);
                          const claimedDisplay = Math.max(Number(gc.claimedCount || 0), Array.isArray(gc.claimRecords) ? gc.claimRecords.length : 0);
                          const targetUserMatch = gc.targetUid
                            ? allUsers.find((u) => String(u.uid || '').toUpperCase() === String(gc.targetUid || '').toUpperCase())
                            : undefined;
                          const statusLabel = isInactive
                            ? 'INACTIVE'
                            : isExpired
                            ? 'EXPIRED'
                            : isExhausted
                            ? 'EXHAUSTED'
                            : 'ACTIVE';
                          return (
                            <tr key={gc.code} className="hover:bg-slate-50">
                              <td className="px-4 py-3">
                                <div className="font-mono font-black text-slate-900">{gc.code}</div>
                                <button
                                  type="button"
                                  onClick={() => copyTextSafely(gc.code, `Copied ${gc.code}`)}
                                  className="text-[10px] text-cyan-700 hover:underline mt-0.5 flex items-center gap-1"
                                >
                                  <Copy className="w-2.5 h-2.5" />
                                  <span>Copy</span>
                                </button>
                              </td>
                              <td className="px-4 py-3 font-mono font-black">
                                {isDepPct ? (
                                  <span className="px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-700 text-[11px]">
                                    +{pctVal}% DEPOSIT
                                  </span>
                                ) : (
                                  <span className="text-cyan-700">৳{Number(gc.amount).toFixed(2)}</span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() => setClaimHistoryCode(gc)}
                                  className="px-2.5 py-1 rounded-lg bg-cyan-600/25 hover:bg-cyan-600/40 border border-cyan-300 text-cyan-700 font-mono font-black text-[11px] flex items-center gap-1.5"
                                >
                                  <Users className="w-3 h-3" />
                                  <span>{claimedDisplay} / {gc.maxClaims}</span>
                                </button>
                              </td>
                              <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                                {gc.expiresAt && gc.expiresAt > 0
                                  ? new Date(gc.expiresAt).toLocaleString()
                                  : 'No Expiry'}
                              </td>
                              <td className="px-4 py-3 text-slate-700 max-w-[230px]">
                                <div className="font-semibold text-slate-900 truncate">
                                  {gc.reason || gc.note || `Turnover: ৳${gc.turnoverAmount ?? gc.amount}`}
                                </div>
                                <div className="text-[10px] font-mono text-cyan-700 mt-0.5 truncate">
                                  User: {gc.targetUid ? `${targetUserMatch ? `${targetUserMatch.nickname} · ` : ''}${gc.targetUid}` : 'ALL USERS'}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                                    statusLabel === 'ACTIVE'
                                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                                      : statusLabel === 'INACTIVE'
                                      ? 'bg-cyan-50 text-cyan-700'
                                      : 'bg-rose-50 border border-rose-200 text-rose-600'
                                  }`}
                                >
                                  {statusLabel}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setClaimHistoryCode(gc)}
                                    className="px-2 py-1.5 rounded-lg bg-cyan-600 text-white text-[10px] font-black flex items-center gap-1"
                                    title="View Claimants"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>{claimedDisplay}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTargetUserSearch('');
                                      setGiftModal({
                                        isEdit: true,
                                        originalCode: gc.code,
                                        code: gc.code,
                                        rewardType: gc.rewardType === 'deposit_percent' ? 'deposit_percent' : 'fixed',
                                        amount: String(gc.amount),
                                        depositBonusPercent: String(gc.depositBonusPercent || gc.amount || 200),
                                        maxClaims: String(gc.maxClaims),
                                        turnoverAmount: String(gc.turnoverAmount ?? gc.amount),
                                        expiryDate:
                                          gc.expiresAt && gc.expiresAt > 0
                                            ? new Date(gc.expiresAt).toISOString().slice(0, 16)
                                            : '',
                                        minRequiredBalance: String(gc.minRequiredBalance || 0),
                                        targetUid: gc.targetUid || '',
                                        reason: gc.reason || gc.note || '',
                                        note: gc.note || '',
                                        active: gc.active !== false
                                      });
                                    }}
                                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800"
                                    title="Edit Gift Code"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = adminSettings.activeGiftCodes.map((x) =>
                                        x.code === gc.code ? { ...x, active: x.active === false } : x
                                      );
                                      updateAdminSettings({ activeGiftCodes: next });
                                      showToast(gc.active === false ? 'ACTIVATED' : 'DEACTIVATED');
                                    }}
                                    className={`p-1.5 rounded-lg ${
                                      gc.active !== false
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-cyan-50 text-cyan-700'
                                    }`}
                                    title="Activate / Deactivate"
                                  >
                                    <Power className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateAdminSettings({
                                        activeGiftCodes: adminSettings.activeGiftCodes.filter(
                                          (x) => x.code !== gc.code
                                        )
                                      });
                                      showToast(`Gift code ${gc.code} deleted`);
                                    }}
                                    className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                                    title="Delete Gift Code"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- 10. APP SETTINGS ---------------- */}
          {navTab === 'settings' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Local Payment Gateway */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h3 className="text-xs font-black text-cyan-700 tracking-wider">LOCAL PAYMENT GATEWAY</h3>
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                        bKash Personal / Agent Number
                      </label>
                      <input
                        type="text"
                        value={bkashNum}
                        onChange={(e) => setBkashNum(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                        Nagad Personal / Agent Number
                      </label>
                      <input
                        type="text"
                        value={nagadNum}
                        onChange={(e) => setNagadNum(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                        USDT (TRC20 Wallet Address)
                      </label>
                      <input
                        type="text"
                        value={usdtAddr}
                        onChange={(e) => setUsdtAddr(e.target.value)}
                        placeholder="T..."
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                        Binance Pay ID (Merchant ID shown on Deposit &amp; USDT Checkout)
                      </label>
                      <input
                        type="text"
                        value={binancePayIdDraft}
                        onChange={(e) => setBinancePayIdDraft(e.target.value)}
                        placeholder="Enter merchant Binance Pay ID"
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">
                          Min Withdraw ৳
                        </label>
                        <input
                          type="number"
                          value={minWd}
                          onChange={(e) => setMinWd(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">
                          First Dep Bonus ৳
                        </label>
                        <input
                          type="number"
                          value={firstDepBonusDraft}
                          onChange={(e) => setFirstDepBonusDraft(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">
                          Refer Commission %
                        </label>
                        <input
                          type="number"
                          value={referPct}
                          onChange={(e) => setReferPct(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-cyan-50/70 border border-cyan-200">
                      <div>
                        <label className="text-[11px] font-bold text-cyan-800 block mb-1">
                          USD Dollar Rate (1 USD = ৳ BDT)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={usdtRateDraft}
                          onChange={(e) => setUsdtRateDraft(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-cyan-200 font-mono font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-cyan-800 block mb-1">
                          PKR Rupee Rate (1 PKR = ৳ BDT)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={pkrRateDraft}
                          onChange={(e) => setPkrRateDraft(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-cyan-200 font-mono font-bold text-slate-900"
                        />
                      </div>
                      <p className="col-span-2 text-[10px] font-semibold text-cyan-700">
                        Used across Binary Pro &amp; Gold Market (BDT / USD / PKR) + Deposit/Withdraw conversions. Users pay ৳5 per trade currency switch.
                      </p>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                        Deposit Instructions
                      </label>
                      <textarea
                        rows={2}
                        value={depositInstr}
                        onChange={(e) => setDepositInstr(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                      />
                    </div>
                    <button
                      onClick={() =>
                        updateAdminSettings({
                          bkashNumber: bkashNum.trim(),
                          nagadNumber: nagadNum.trim(),
                          rocketNumber: '',
                          usdtAddress: usdtAddr.trim(),
                          binancePayId: binancePayIdDraft.trim(),
                          firstDepositBonusAmount: Math.max(0, Number(firstDepBonusDraft) || 0),
                          minWithdraw: Math.max(300, Number(minWd) || 300),
                          referCommissionPercent: Math.max(0, Number(referPct) || 0),
                          usdtRateBdt: Math.max(80, Number(usdtRateDraft) || 120),
                          pkrRateBdt: Math.max(0.1, Number(pkrRateDraft) || 0.43),
                          depositInstructions: depositInstr.trim()
                        })
                      }
                      className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black text-xs"
                    >
                      SAVE GATEWAY NUMBERS
                    </button>
                  </div>
                </div>

                {/* App Identity */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h3 className="text-xs font-black text-cyan-700 tracking-wider">APP IDENTITY</h3>
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">APP NAME</label>
                      <input
                        type="text"
                        value={appNameDraft}
                        onChange={(e) => setAppNameDraft(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900"
                      />
                    </div>
                    <ImageInputField
                      label="APP LOGO (UPLOAD, COPY-PASTE OR URL — Blank = Official Crest)"
                      value={appLogoDraft}
                      onChange={setAppLogoDraft}
                      placeholder="Paste logo image, upload file, or enter URL..."
                      maxDim={512}
                      quality={0.84}
                      resetLabel="Official Logo"
                      onReset={() => {
                        setAppLogoDraft('');
                        updateAdminSettings({ appLogoUrl: '' });
                        showToast('Restored Official Crown Logo everywhere!');
                      }}
                      onToast={showToast}
                    />
                    <ImageInputField
                      label='WELCOME PAGE HERO ARTWORK (UPLOAD, COPY-PASTE OR URL)'
                      value={welcomeImageDraft}
                      onChange={setWelcomeImageDraft}
                      previewUrl="/assets/media/image_6ac45c67.png"
                      placeholder="Paste image, upload file, or enter URL..."
                      maxDim={720}
                      quality={0.78}
                      resetLabel="Default"
                      onReset={() => {
                        setWelcomeImageDraft('');
                        updateAdminSettings({ welcomeImageUrl: '' });
                        showToast('Restored default Welcome Artwork!');
                      }}
                      onToast={showToast}
                    />
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                        SUPPORT LINK (Telegram)
                      </label>
                      <input
                        type="text"
                        value={supportLinkDraft}
                        onChange={(e) => setSupportLinkDraft(e.target.value)}
                        placeholder="https://t.me/..."
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                        PHONE / WHATSAPP
                      </label>
                      <input
                        type="text"
                        value={supportPhoneDraft}
                        onChange={(e) => setSupportPhoneDraft(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
                      />
                    </div>
                    <button
                      onClick={() =>
                        updateAdminSettings({
                          appName: appNameDraft.trim() || 'Deshi Win',
                          appLogoUrl: appLogoDraft.trim(),
                          welcomeImageUrl: welcomeImageDraft.trim(),
                          supportLink: supportLinkDraft.trim(),
                          supportPhone: supportPhoneDraft.trim()
                        })
                      }
                      className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black text-xs mt-2"
                    >
                      SAVE IDENTITY
                    </button>
                  </div>
                </div>
              </div>

              {/* Dynamic Unlimited Payment Channels & API Configuration */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black text-cyan-700 tracking-wider uppercase flex items-center gap-1.5">
                      <Globe className="w-4 h-4" />
                      <span>Dynamic Payment Channels &amp; API Manager</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Add unlimited custom channels for bKash, Nagad, or USDT. Channel Names replace generic labels on the Deposit page and support Auto-Complete APIs.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setGwSlots((prev) => [
                          ...prev,
                          {
                            id: `ch_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                            name: `Channel #${prev.length + 1}`,
                            type: 'bkash',
                            accountNumber: '',
                            accountLabel: 'Merchant / Personal',
                            minAmount: 200,
                            maxAmount: 50000,
                            instructions: 'Instant auto-credit payment channel',
                            apiUrl: '',
                            statusApiUrl: '',
                            withdrawApiUrl: '',
                            withdrawStatusApiUrl: '',
                            webhookSecret: '',
                            apiKey: '',
                            autoComplete: true,
                            active: true
                          }
                        ])
                      }
                      className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-black text-xs flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Channel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateAdminSettings({ paymentGateways: gwSlots });
                        showToast(`Saved ${gwSlots.length} Payment Channel(s)!`);
                      }}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white font-black text-xs"
                    >
                      SAVE CHANNELS
                    </button>
                  </div>
                </div>

                {/* Unified Deposit + Withdraw Webhook URL Helper */}
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-black text-emerald-800 uppercase">
                        Unified Deposit &amp; Withdraw Auto-Webhook URL (POST)
                      </div>
                      <div className="font-mono text-[11px] text-emerald-900 truncate">
                        {`${window.location.origin}/api/channels/webhook`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(`${window.location.origin}/api/channels/webhook`).catch(() => {});
                        showToast('Webhook URL copied!');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black whitespace-nowrap"
                    >
                      COPY WEBHOOK
                    </button>
                  </div>
                  <div className="text-[10px] text-emerald-800/80 font-mono">
                    Supports: {`{ orderId, status: "Deposit Complete" | "completed" }`} or {`{ withdrawalId, status: "completed" | "rejected", rejectionReason }`}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {gwSlots.map((slot, idx) => (
                    <div key={slot.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black text-[#0891B2] uppercase">
                          Channel #{idx + 1}
                        </span>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(slot.autoComplete)}
                              onChange={(e) =>
                                setGwSlots((prev) =>
                                  prev.map((g, gi) => (gi === idx ? { ...g, autoComplete: e.target.checked } : g))
                                )
                              }
                            />
                            <span>Auto-Complete</span>
                          </label>
                          <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={slot.active}
                              onChange={(e) =>
                                setGwSlots((prev) =>
                                  prev.map((g, gi) => (gi === idx ? { ...g, active: e.target.checked } : g))
                                )
                              }
                            />
                            <span>Active</span>
                          </label>
                          {gwSlots.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setGwSlots((prev) => prev.filter((_, gi) => gi !== idx))}
                              className="p-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                              title="Remove channel"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Channel Name (Shown to Users)</label>
                          <input
                            type="text"
                            value={slot.name}
                            onChange={(e) =>
                              setGwSlots((prev) =>
                                prev.map((g, gi) => (gi === idx ? { ...g, name: e.target.value } : g))
                              )
                            }
                            placeholder="e.g. bKash VIP API"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Method Type</label>
                          <select
                            value={slot.type}
                            onChange={(e) =>
                              setGwSlots((prev) =>
                                prev.map((g, gi) =>
                                  gi === idx ? { ...g, type: e.target.value as PaymentGatewaySlot['type'] } : g
                                )
                              )
                            }
                            className="w-full px-2 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-800"
                          >
                            <option value="bkash">bKash</option>
                            <option value="nagad">Nagad</option>
                            <option value="usdt">USDT / Binance Pay</option>
                            <option value="custom">Custom Channel</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                          Account Number / Binance Pay ID (Optional if using Checkout API)
                        </label>
                        <input
                          type="text"
                          value={slot.accountNumber}
                          onChange={(e) =>
                            setGwSlots((prev) =>
                              prev.map((g, gi) => (gi === idx ? { ...g, accountNumber: e.target.value } : g))
                            )
                          }
                          placeholder="Wallet number or Binance ID"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono font-bold text-slate-900"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Checkout Create API URL (POST)</label>
                          <input
                            type="text"
                            value={slot.apiUrl || ''}
                            onChange={(e) =>
                              setGwSlots((prev) =>
                                prev.map((g, gi) => (gi === idx ? { ...g, apiUrl: e.target.value } : g))
                              )
                            }
                            placeholder="https://.../checkout/create"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono text-[11px] text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Verify Deposit API URL (GET)</label>
                          <input
                            type="text"
                            value={slot.statusApiUrl || ''}
                            onChange={(e) =>
                              setGwSlots((prev) =>
                                prev.map((g, gi) => (gi === idx ? { ...g, statusApiUrl: e.target.value } : g))
                              )
                            }
                            placeholder="https://.../status/:orderId"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono text-[11px] text-slate-900"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-amber-700 block mb-0.5">Withdraw Payout API URL (POST)</label>
                          <input
                            type="text"
                            value={slot.withdrawApiUrl || ''}
                            onChange={(e) =>
                              setGwSlots((prev) =>
                                prev.map((g, gi) => (gi === idx ? { ...g, withdrawApiUrl: e.target.value } : g))
                              )
                            }
                            placeholder="https://.../withdraw/create"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 font-mono text-[11px] text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-amber-700 block mb-0.5">Withdraw Status API URL (GET)</label>
                          <input
                            type="text"
                            value={slot.withdrawStatusApiUrl || ''}
                            onChange={(e) =>
                              setGwSlots((prev) =>
                                prev.map((g, gi) => (gi === idx ? { ...g, withdrawStatusApiUrl: e.target.value } : g))
                              )
                            }
                            placeholder="https://.../withdraw/status/:withdrawalId"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 font-mono text-[11px] text-slate-900"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">API Key</label>
                          <input
                            type="text"
                            value={slot.apiKey || ''}
                            onChange={(e) =>
                              setGwSlots((prev) =>
                                prev.map((g, gi) => (gi === idx ? { ...g, apiKey: e.target.value } : g))
                              )
                            }
                            placeholder="x-api-key"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Webhook Secret</label>
                          <input
                            type="text"
                            value={slot.webhookSecret || ''}
                            onChange={(e) =>
                              setGwSlots((prev) =>
                                prev.map((g, gi) => (gi === idx ? { ...g, webhookSecret: e.target.value } : g))
                              )
                            }
                            placeholder="Optional secret"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Min</label>
                          <input
                            type="number"
                            value={slot.minAmount ?? 200}
                            onChange={(e) =>
                              setGwSlots((prev) =>
                                prev.map((g, gi) => (gi === idx ? { ...g, minAmount: Number(e.target.value) || 0 } : g))
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Max</label>
                          <input
                            type="number"
                            value={slot.maxAmount ?? 50000}
                            onChange={(e) =>
                              setGwSlots((prev) =>
                                prev.map((g, gi) => (gi === idx ? { ...g, maxAmount: Number(e.target.value) || 0 } : g))
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                        <span className="truncate">Channel Webhook: {`/api/channels/webhook/${slot.id}`}</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(`${window.location.origin}/api/channels/webhook/${slot.id}`).catch(() => {});
                            showToast(`Copied webhook for ${slot.name}`);
                          }}
                          className="text-cyan-700 font-black whitespace-nowrap"
                        >
                          Copy
                        </button>
                      </div>

                      <input
                        type="text"
                        value={slot.instructions || ''}
                        onChange={(e) =>
                          setGwSlots((prev) =>
                            prev.map((g, gi) => (gi === idx ? { ...g, instructions: e.target.value } : g))
                          )
                        }
                        placeholder="Short user instruction shown under channel"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Secret Admin Panel Credentials */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-black text-cyan-700 tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>CHANGE ADMIN LOGIN CREDENTIALS</span>
                  </h3>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-cyan-700">
                    Protected Route Active • SHA-256 Hashed
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Leave blank to keep existing credentials. New values are hashed (SHA-256) before saving — zero plaintext numbers or passwords are ever exposed.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">
                      New Admin Phone Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={adminLoginPhoneDraft}
                      onChange={(e) => setAdminLoginPhoneDraft(e.target.value)}
                      placeholder="Enter new admin phone"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">
                      New Admin Password (Optional)
                    </label>
                    <input
                      type="password"
                      value={adminLoginPassDraft}
                      onChange={(e) => setAdminLoginPassDraft(e.target.value)}
                      placeholder="Enter new password (min 4 chars)"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const cleanPhone = normalizePhone(adminLoginPhoneDraft.trim()) || adminLoginPhoneDraft.trim();
                    const cleanPass = adminLoginPassDraft.trim();
                    if (!cleanPhone && !cleanPass) {
                      showToast('Enter a new Admin Phone or Password to update');
                      return;
                    }
                    if (cleanPhone && cleanPhone.length < 4) {
                      showToast('Admin Phone must be at least 4 digits');
                      return;
                    }
                    if (cleanPass && cleanPass.length < 4) {
                      showToast('Password must be at least 4 characters');
                      return;
                    }
                    let adminToken = '';
                    let sid = '';
                    try {
                      adminToken =
                        sessionStorage.getItem('ewi777_admin_token') ||
                        localStorage.getItem('ewi777_admin_token') ||
                        '';
                      sid =
                        sessionStorage.getItem('ewi777_admin_session_id') ||
                        localStorage.getItem('ewi777_admin_session_id') ||
                        '';
                    } catch {}
                    try {
                      const res = await fetch(apiUrl('/api/settings'), {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          ...(adminToken ? { 'x-admin-session': adminToken, Authorization: `Bearer ${adminToken}` } : {}),
                          ...(sid ? { 'x-admin-session-id': sid } : {}),
                          ...(user?.phone ? { 'x-admin-phone': normalizePhone(user.phone) } : {})
                        },
                        body: JSON.stringify({
                          ...(cleanPhone ? { newAdminPhone: cleanPhone } : {}),
                          ...(cleanPass ? { newAdminPassword: cleanPass } : {})
                        })
                      });
                      const data = await res.json().catch(() => null);
                      if (res.ok && data?.success) {
                        setAdminLoginPhoneDraft('');
                        setAdminLoginPassDraft('');
                        showToast('Admin credentials updated on server');
                      } else {
                        showToast(data?.message || 'Unable to update admin credentials');
                      }
                    } catch {
                      showToast('Network error updating admin credentials');
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black text-xs"
                >
                  SAVE ADMIN CREDENTIALS
                </button>
              </div>

              {/* Global System Switches */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h3 className="text-xs font-black text-cyan-700 tracking-wider">GLOBAL SYSTEM SWITCHES</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">Master Site Power</label>
                    <select
                      value={siteEnabledDraft ? 'ON' : 'OFF'}
                      onChange={(e) => setSiteEnabledDraft(e.target.value === 'ON')}
                      className={`w-full px-3 py-2.5 rounded-xl bg-slate-50 border font-black ${
                        siteEnabledDraft
                          ? 'border-emerald-500/60 text-emerald-600'
                          : 'border-rose-500/60 text-rose-600'
                      }`}
                    >
                      <option value="ON">SITE ON (Live)</option>
                      <option value="OFF">SITE OFF (SITE IS NOT COMING)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">System Timezone</label>
                    <select
                      value={String(tzOffsetDraft)}
                      onChange={(e) => setTzOffsetDraft(Number(e.target.value))}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-cyan-700"
                    >
                      <option value="360">UTC+6:00 Bangladesh (Dhaka)</option>
                      <option value="330">UTC+5:30 India (IST)</option>
                      <option value="0">UTC+0:00 Universal (UTC)</option>
                      <option value="240">UTC+4:00 UAE (Dubai)</option>
                      <option value="480">UTC+8:00 Singapore (SGT)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">Deposit System</label>
                    <select
                      value={depEnabled ? 'ENABLED' : 'DISABLED'}
                      onChange={(e) => setDepEnabled(e.target.value === 'ENABLED')}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900"
                    >
                      <option value="ENABLED">ENABLED</option>
                      <option value="DISABLED">DISABLED</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">Withdraw System</label>
                    <select
                      value={wdEnabled ? 'ENABLED' : 'DISABLED'}
                      onChange={(e) => setWdEnabled(e.target.value === 'ENABLED')}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900"
                    >
                      <option value="ENABLED">ENABLED</option>
                      <option value="DISABLED">DISABLED</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">Gift Code Claim</label>
                    <select
                      value={giftEnabled ? 'ENABLED' : 'DISABLED'}
                      onChange={(e) => setGiftEnabled(e.target.value === 'ENABLED')}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900"
                    >
                      <option value="ENABLED">ENABLED</option>
                      <option value="DISABLED">DISABLED</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 block mb-1">User Registration</label>
                    <select
                      value={regEnabled ? 'ENABLED' : 'DISABLED'}
                      onChange={(e) => setRegEnabled(e.target.value === 'ENABLED')}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900"
                    >
                      <option value="ENABLED">ENABLED</option>
                      <option value="DISABLED">DISABLED</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-cyan-700 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={maintMode}
                    onChange={(e) => setMaintMode(e.target.checked)}
                    className="rounded"
                  />
                  <span>Enable System Maintenance Mode</span>
                </label>

                <button
                  onClick={() =>
                    updateAdminSettings({
                      siteEnabled: siteEnabledDraft,
                      timezoneOffsetMinutes: tzOffsetDraft,
                      depositEnabled: depEnabled,
                      withdrawEnabled: wdEnabled,
                      giftCodeEnabled: giftEnabled,
                      registrationEnabled: regEnabled,
                      maintenanceMode: maintMode
                    })
                  }
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] hover:brightness-110 text-white font-black text-xs"
                >
                  SAVE GLOBAL SYSTEM
                </button>
              </div>

              {/* Password Recovery Tickets */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-cyan-700 tracking-wider flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4" />
                    <span>PASSWORD RECOVERY REQUESTS</span>
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">
                    {pwRequests.filter((r) => r.status === 'pending').length} pending
                  </span>
                </div>
                {pwRequests.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center">No recovery tickets submitted</div>
                ) : (
                  <div className="space-y-2">
                    {pwRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900">{req.phone}</div>
                          <div className="text-[10px] text-slate-500">{req.note} • {req.time}</div>
                        </div>
                        {req.status === 'pending' ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={tempPasswords[req.id] ?? req.matchedPassword ?? ''}
                              onChange={(e) =>
                                setTempPasswords((p) => ({ ...p, [req.id]: e.target.value }))
                              }
                              placeholder="Temp password"
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-900 w-32"
                            />
                            <button
                              onClick={() => handleResolvePwTicket(req.id, req.matchedPassword)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black text-[11px]"
                            >
                              RESOLVE
                            </button>
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-600 text-[10px] font-black">
                            RESOLVED ({req.tempPassword})
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {/* Danger Zone: Full Member Reset (Keep Admin & Gateways Intact) */}
              <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-black text-rose-700 tracking-wider flex items-center gap-1.5 uppercase">
                    <ShieldAlert className="w-4 h-4" />
                    <span>FULL MEMBER RESET (DANGER ZONE)</span>
                  </h3>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 font-bold">
                    Wipes All Non-Admin Members &amp; Records
                  </span>
                </div>
                <p className="text-[11px] text-rose-800">
                  Deletes every member account, deposit, withdraw, bet, ticket, USDT bind request, and signed-in session across server &amp; Firestore, while preserving Admin credentials and payment channels. Type <strong>RESET</strong> to confirm.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    value={resetConfirmText}
                    onChange={(e) => setResetConfirmText(e.target.value)}
                    placeholder="Type RESET to confirm"
                    className="px-3.5 py-2.5 rounded-xl bg-white border border-rose-300 text-xs font-mono font-black text-slate-900 w-48"
                  />
                  <button
                    type="button"
                    disabled={isResettingMembers || resetConfirmText.trim() !== 'RESET'}
                    onClick={async () => {
                      setIsResettingMembers(true);
                      try {
                        const res = await resetAllMembers();
                        if (res.success) {
                          setResetConfirmText('');
                        } else {
                          showToast(res.message || 'Reset failed');
                        }
                      } finally {
                        setIsResettingMembers(false);
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-black text-xs"
                  >
                    {isResettingMembers ? 'Resetting Members...' : 'CONFIRM FULL MEMBER RESET'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =================== VISITOR IP, MULTI-ACCOUNT & VPN SECURITY MONITOR =================== */}
          {navTab === 'access_logs' && (
            <div className="space-y-4">
              {/* Active Admin Single-Session Lock & Global IP Unblock Controls */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                <div className="bg-white border border-cyan-200 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-[#0891B2] uppercase tracking-wider flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" />
                      <span>Active Admin Session</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => kickAdminSession()}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-black hover:bg-rose-100"
                    >
                      Kick Active Session
                    </button>
                  </div>
                  {adminSettings.activeAdminSession ? (
                    <div className="text-xs space-y-1 font-mono">
                      <div className="font-bold text-slate-900">
                        {adminSettings.activeAdminSession.deviceName}
                      </div>
                      <div className="text-[11px] text-[#0891B2]">
                        IP: {adminSettings.activeAdminSession.ip}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Active since {adminSettings.activeAdminSession.loggedInAt}
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500">No session record synced.</div>
                  )}
                </div>

                <div className="bg-white border border-rose-200 rounded-2xl p-4 space-y-2">
                  <div className="text-[10px] font-black text-rose-700 uppercase tracking-wider">
                    Global Banned IPs ({(adminSettings.bannedIps || []).length})
                  </div>
                  {(adminSettings.bannedIps || []).length === 0 ? (
                    <div className="text-xs text-slate-500">No IPs globally banned.</div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {(adminSettings.bannedIps || []).map((ipAddr) => (
                        <div
                          key={ipAddr}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-mono font-bold text-rose-700"
                        >
                          <span>{ipAddr}</span>
                          <button
                            type="button"
                            onClick={() => unbanIpGlobally(ipAddr)}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-white text-emerald-700 font-black"
                          >
                            Unban
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Security KPI Strip + Refresh */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white border border-cyan-200 rounded-2xl p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-black text-cyan-700 uppercase tracking-wider">
                      Same-IP Multi-Account Clusters
                    </div>
                    <div className="text-2xl font-mono font-black text-slate-900 tabular-nums mt-1">
                      {effectiveIpReport.multiIpGroups.length}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-cyan-600/15 text-cyan-700 flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                </div>

                <div className="bg-white border border-rose-500/35 rounded-2xl p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-black text-rose-700 uppercase tracking-wider">
                      VPN / Proxy Flagged Accounts
                    </div>
                    <div className="text-2xl font-mono font-black text-slate-900 tabular-nums mt-1">
                      {effectiveIpReport.vpnUsers.length}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-700 flex items-center justify-center">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                </div>

                <div className="bg-white border border-cyan-500/30 rounded-2xl p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-black text-cyan-700 uppercase tracking-wider">
                      Tracked Accounts / IP Logs
                    </div>
                    <div className="text-2xl font-mono font-black text-slate-900 tabular-nums mt-1">
                      {effectiveIpReport.totalTrackedUsers} / {adminAccessLogs.length}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-700 flex items-center justify-center">
                    <Wifi className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* Search & Scan Controls */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-[220px]">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={ipSearch}
                      onChange={(e) => setIpSearch(e.target.value)}
                      placeholder="Search by IP, ISP, Country, UID or Phone..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-cyan-400"
                    />
                  </div>
                  <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
                    {adminAccessLogs.length} entries
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isLoadingIpReport}
                  onClick={() => {
                    syncServerDataNow();
                    fetchIpSecurityReport();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingIpReport ? 'animate-spin' : ''}`} />
                  <span>REFRESH SECURITY SCAN</span>
                </button>
              </div>

              {/* 1. SAME-IP MULTI-ACCOUNT CLUSTERS */}
              <div className="bg-white border border-cyan-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black text-cyan-700 uppercase tracking-wider">
                      Same-IP Multi-Account Clusters ({effectiveIpReport.multiIpGroups.length})
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      IP addresses used by 2 or more registered member accounts. Inspect individual accounts or ban an entire cluster.
                    </p>
                  </div>
                </div>

                {effectiveIpReport.multiIpGroups.length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                    No multi-account IP clusters detected across tracked accounts.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {effectiveIpReport.multiIpGroups
                      .filter((grp) => {
                        const q = ipSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          grp.ip.toLowerCase().includes(q) ||
                          (grp.isp || '').toLowerCase().includes(q) ||
                          (grp.country || '').toLowerCase().includes(q) ||
                          grp.users.some(
                            (m) =>
                              (m.uid || '').toLowerCase().includes(q) ||
                              (m.nickname || '').toLowerCase().includes(q) ||
                              (m.phone || '').toLowerCase().includes(q)
                          )
                        );
                      })
                      .map((grp) => {
                        const unbannedCount = grp.users.filter((cu) => {
                          const live = allUsers.find((u) => u.id === cu.id || (cu.uid && u.uid === cu.uid));
                          return live ? !live.isBanned : !cu.isBanned;
                        }).length;
                        return (
                          <div
                            key={grp.ip}
                            className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-mono font-black text-cyan-700">{grp.ip}</span>
                                <span className="px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-700 font-black text-[10px] tabular-nums">
                                  {grp.count} accounts
                                </span>
                                {grp.hasVpn && (
                                  <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 font-black text-[10px]">
                                    VPN DETECTED
                                  </span>
                                )}
                                {(grp.isp || grp.country) && (
                                  <span className="text-[11px] text-slate-500">
                                    {[grp.isp, grp.country].filter(Boolean).join(' · ')}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                {confirmBanIp === grp.ip ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleBanAllOnIp(grp.ip, grp.users)}
                                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black whitespace-nowrap"
                                    >
                                      Confirm Ban ({unbannedCount})
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmBanIp(null)}
                                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold whitespace-nowrap"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={unbannedCount === 0}
                                    onClick={() => setConfirmBanIp(grp.ip)}
                                    className="px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 disabled:bg-slate-100 disabled:text-slate-500 text-white text-[11px] font-black flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <Ban className="w-3 h-3" />
                                    <span>
                                      {unbannedCount === 0 ? 'All Banned' : `Ban All on IP (${unbannedCount})`}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {grp.users.map((m) => {
                                const liveMatch = allUsers.find((u) => u.id === m.id || (m.uid && u.uid === m.uid));
                                const isMemberBanned = Boolean(liveMatch ? liveMatch.isBanned : m.isBanned);
                                const isMemberVpn = Boolean(liveMatch ? liveMatch.isVpn : m.isVpn);
                                return (
                                  <div
                                    key={m.id}
                                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-bold text-slate-900 flex items-center gap-1.5 truncate">
                                        <span className="truncate">{m.nickname}</span>
                                        {isMemberVpn && (
                                          <span className="px-1.5 py-0.2 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[9px] font-black">
                                            VPN
                                          </span>
                                        )}
                                        {isMemberBanned && (
                                          <span className="px-1.5 py-0.2 rounded bg-rose-600 text-white text-[9px] font-black">
                                            BANNED
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[10px] font-mono text-slate-500 truncate">
                                        UID: {m.uid} · {m.phone || 'N/A'} · ৳{Number(m.balance || 0).toFixed(0)}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleInspectSecurityUser(m)}
                                      className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[10px] font-black flex-shrink-0 whitespace-nowrap"
                                    >
                                      Inspect
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* 2. VPN / PROXY FLAGGED ACCOUNTS */}
              <div className="bg-white border border-rose-500/30 rounded-2xl p-4 space-y-3">
                <div>
                  <h3 className="text-xs font-black text-rose-700 uppercase tracking-wider">
                    VPN / Proxy Flagged Accounts ({effectiveIpReport.vpnUsers.length})
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Members flagged for VPN, datacenter proxy, or Tor/relay traffic based on network heuristics.
                  </p>
                </div>

                {effectiveIpReport.vpnUsers.length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                    No VPN or proxy-flagged accounts detected right now.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5">MEMBER</th>
                          <th className="px-3 py-2.5">IP &amp; NETWORK</th>
                          <th className="px-3 py-2.5">DETECTION REASON</th>
                          <th className="px-3 py-2.5 text-right">ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {effectiveIpReport.vpnUsers
                          .filter((vu) => {
                            const q = ipSearch.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              (vu.nickname || '').toLowerCase().includes(q) ||
                              (vu.uid || '').toLowerCase().includes(q) ||
                              (vu.phone || '').toLowerCase().includes(q) ||
                              (vu.lastIp || '').toLowerCase().includes(q) ||
                              (vu.ipIsp || '').toLowerCase().includes(q) ||
                              (vu.ipCountry || '').toLowerCase().includes(q) ||
                              (vu.vpnReason || '').toLowerCase().includes(q)
                            );
                          })
                          .map((vu) => {
                            const liveMatch = allUsers.find((u) => u.id === vu.id || (vu.uid && u.uid === vu.uid));
                            const isVpnBanned = Boolean(liveMatch ? liveMatch.isBanned : vu.isBanned);
                            return (
                              <tr key={vu.id} className="hover:bg-slate-50">
                                <td className="px-3 py-2.5">
                                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                    <span>{vu.nickname}</span>
                                    {isVpnBanned && (
                                      <span className="px-1.5 py-0.2 rounded bg-rose-600 text-[9px] text-white font-black">
                                        BANNED
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-500">
                                    UID: {vu.uid} · {vu.phone || 'N/A'}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 font-mono">
                                  <div className="text-cyan-700 font-bold">{vu.lastIp || vu.registeredIp}</div>
                                  <div className="text-[10px] text-slate-500">
                                    {[vu.ipIsp, vu.ipCountry].filter(Boolean).join(' · ') || 'Network unknown'}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <span className="inline-block px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-700 text-[10px] font-bold">
                                    {vu.vpnReason || 'VPN / Proxy Flagged'}
                                  </span>
                                </td>
                                <td className="px-3 py-2.5 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleInspectSecurityUser(vu)}
                                      className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[10px] font-black whitespace-nowrap"
                                    >
                                      Inspect
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        toggleUserBan(
                                          vu.id,
                                          vu.vpnReason
                                            ? `VPN / Proxy detected: ${vu.vpnReason}`
                                            : 'VPN / Proxy usage prohibited'
                                        )
                                      }
                                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black whitespace-nowrap ${
                                        isVpnBanned
                                          ? 'bg-emerald-700/60 hover:bg-emerald-600 text-emerald-100'
                                          : 'bg-rose-600 hover:bg-rose-500 text-white'
                                      }`}
                                    >
                                      {isVpnBanned ? 'Unban' : 'Ban'}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* 3. ACCESS LOGS TIMELINE TABLE */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">IP &amp; VPN SECURITY</th>
                        <th className="px-4 py-3">STATUS / ACTION</th>
                        <th className="px-4 py-3">ENTRY TIME</th>
                        <th className="px-4 py-3">ELAPSED DURATION (কতক্ষণ আগে)</th>
                        <th className="px-4 py-3">IDENTITY</th>
                        <th className="px-4 py-3">DEVICE / BROWSER</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(() => {
                        const q = ipSearch.trim().toLowerCase();
                        const filtered = adminAccessLogs.filter(
                          (l) =>
                            !q ||
                            (l.ip || '').toLowerCase().includes(q) ||
                            (l.action || '').toLowerCase().includes(q) ||
                            (l.userAgent || '').toLowerCase().includes(q) ||
                            (l.phoneAttempt || '').toLowerCase().includes(q) ||
                            (l.isp || '').toLowerCase().includes(q) ||
                            (l.country || '').toLowerCase().includes(q)
                        );
                        if (filtered.length === 0) {
                          return (
                            <tr>
                              <td colSpan={6} className="py-10 text-center text-slate-500">
                                No admin panel access logs match your filter.
                              </td>
                            </tr>
                          );
                        }
                        const pagedLogs = filtered.slice(
                          (accessLogsPage - 1) * ADMIN_PAGE_SIZE,
                          accessLogsPage * ADMIN_PAGE_SIZE
                        );
                        return pagedLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono font-black text-cyan-700">
                                  {log.ip || 'Unknown'}
                                </span>
                                {log.isVpn ? (
                                  <span
                                    title={log.vpnReason || 'VPN / Proxy Detected'}
                                    className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 border border-rose-500/40 text-rose-700 text-[9px] font-black uppercase"
                                  >
                                    VPN / PROXY
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 text-[9px] font-black uppercase">
                                    CLEAN
                                  </span>
                                )}
                              </div>
                              {(log.isp || log.country || log.vpnReason) && (
                                <div className="text-[10px] text-slate-500 mt-0.5">
                                  {[log.isp, log.country].filter(Boolean).join(' · ')}
                                  {log.isVpn && log.vpnReason ? ` (${log.vpnReason})` : ''}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                  log.action === 'login_success'
                                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                                    : log.action === 'login_failed'
                                    ? 'bg-rose-50 border border-rose-200 text-rose-600'
                                    : log.action === 'login_step1'
                                    ? 'bg-cyan-50 text-cyan-700'
                                    : 'bg-blue-500/20 text-cyan-700'
                                }`}
                              >
                                {log.action.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-800">
                              {log.enteredAt}
                            </td>
                            <td className="px-4 py-3 font-mono font-black text-cyan-700">
                              <div className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-cyan-700" />
                                <span>{formatElapsedDuration(log.enteredAtMs, nowMs)}</span>
                              </div>
                              <div className="text-[10px] text-emerald-600 font-mono mt-0.5">
                                Stayed: {formatStaySeconds(log.staySeconds, log.lastSeenAtMs, log.enteredAtMs)}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-700">
                              {log.phoneAttempt || 'Visitor'}
                            </td>
                            <td className="px-4 py-3 text-[11px] text-slate-500 max-w-xs truncate">
                              {log.userAgent || 'Browser'}
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
                {(() => {
                  const q = ipSearch.trim().toLowerCase();
                  const filteredCount = adminAccessLogs.filter(
                    (l) =>
                      !q ||
                      (l.ip || '').toLowerCase().includes(q) ||
                      (l.action || '').toLowerCase().includes(q) ||
                      (l.userAgent || '').toLowerCase().includes(q) ||
                      (l.phoneAttempt || '').toLowerCase().includes(q) ||
                      (l.isp || '').toLowerCase().includes(q) ||
                      (l.country || '').toLowerCase().includes(q)
                  ).length;
                  if (filteredCount <= ADMIN_PAGE_SIZE) return null;
                  const totalPages = Math.max(1, Math.ceil(filteredCount / ADMIN_PAGE_SIZE));
                  const safePage = Math.min(accessLogsPage, totalPages);
                  return (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50/70 text-xs">
                      <span className="text-slate-500 font-mono">
                        Page {safePage} of {totalPages} ({filteredCount} logs)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setAccessLogsPage((p) => Math.max(1, p - 1))}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold disabled:opacity-40"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => setAccessLogsPage((p) => Math.min(totalPages, p + 1))}
                          className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white font-bold disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* =================== MENTOR GOVERNANCE & A-TO-Z AUDIT =================== */}
          {navTab === 'mentors' && (
            <div className="space-y-4">
              {/* Assign Mentor by User ID (No IP Lock) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = assignMentorQuery.trim().toLowerCase();
                  if (!q) {
                    showToast('Enter Member UID, Phone number, or Nickname');
                    return;
                  }
                  const normQ = normalizePhone(assignMentorQuery);
                  const matched = realUsers.find(
                    (u) =>
                      String(u.uid || '').trim().toLowerCase() === q ||
                      String(u.id || '').trim().toLowerCase() === q ||
                      (normQ && normalizePhone(u.phone || '') === normQ) ||
                      String(u.nickname || '').trim().toLowerCase() === q
                  );
                  if (!matched) {
                    showToast('No matching member found for that UID / Phone / Nickname');
                    return;
                  }
                  if (matched.isBanned) {
                    showToast('Cannot grant Mentor access to a banned account');
                    return;
                  }
                  if (matched.isMentor) {
                    showToast(`${matched.nickname || matched.uid} already has Mentor access`);
                    return;
                  }
                  adminToggleUserMentor(matched.id, true);
                  setAssignMentorQuery('');
                }}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black text-cyan-700 uppercase tracking-wider">
                      User-ID Restricted Mentor Access (No IP Lock)
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Only assigned user IDs (plus Super Admin) can see and enter{' '}
                      <span className="font-mono font-bold text-[#0891B2]">/#/mentor-ewi777-panel</span> from Account.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('mentor');
                        window.location.hash = '#/mentor-ewi777-panel';
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0891B2] text-white text-[11px] font-black"
                    >
                      Open Mentor Portal
                    </button>
                    <button
                      type="button"
                      onClick={() => setNavTab('users')}
                      className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-black"
                    >
                      Manage in All Users
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 text-xs">
                  <input
                    type="text"
                    value={assignMentorQuery}
                    onChange={(e) => setAssignMentorQuery(e.target.value)}
                    placeholder="Enter Member UID (e.g. 100425), Phone, or Nickname..."
                    className="flex-1 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white font-black text-xs whitespace-nowrap"
                  >
                    + GRANT MENTOR ACCESS
                  </button>
                </div>
              </form>

              {/* Assigned Mentor Users Table */}
              <div className="bg-white border border-teal-200 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-teal-100 bg-teal-50/50 flex items-center justify-between gap-2">
                  <span className="font-black text-xs text-teal-900 uppercase">
                    Assigned Mentor Accounts ({realUsers.filter((u) => u.isMentor).length})
                  </span>
                  <span className="text-[10px] font-bold text-teal-700">
                    Access tied directly to Member Account ID
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">MEMBER &amp; UID</th>
                        <th className="px-4 py-3">PHONE / EMAIL</th>
                        <th className="px-4 py-3">WALLET BALANCE</th>
                        <th className="px-4 py-3">ACCESS STATUS</th>
                        <th className="px-4 py-3 text-right">CONTROLS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {realUsers.filter((u) => u.isMentor).length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            No members assigned as Mentor yet. Grant access by UID/Phone above or inside All Users.
                          </td>
                        </tr>
                      ) : (
                        realUsers
                          .filter((u) => u.isMentor)
                          .map((mu) => (
                            <tr key={mu.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3">
                                <div className="font-black text-slate-900">{mu.nickname || 'Member'}</div>
                                <div className="font-mono text-[10px] text-[#0891B2] font-bold">
                                  UID: {mu.uid || mu.id}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-mono text-xs font-bold text-slate-800">{mu.phone || '—'}</div>
                                {mu.verifiedEmail && (
                                  <div className="text-[10px] text-emerald-700 font-medium">{mu.verifiedEmail}</div>
                                )}
                              </td>
                              <td className="px-4 py-3 font-mono font-bold text-slate-900 tabular-nums">
                                ৳{Number(mu.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                    mu.isBanned
                                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                      : 'bg-teal-50 text-teal-800 border border-teal-200'
                                  }`}
                                >
                                  {mu.isBanned ? 'BANNED' : 'MENTOR ACTIVE'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setControlUser(mu)}
                                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black"
                                  >
                                    Inspect
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => adminToggleUserMentor(mu.id, false)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 text-[10px] font-black"
                                  >
                                    Revoke Mentor
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* A-to-Z Mentor Activity Audit Trail */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 font-black text-xs text-slate-700 uppercase">
                  A-to-Z Mentor Activity &amp; Gift Code Audit ({(adminSettings.mentorLogs || []).length})
                </div>
                <div className="overflow-x-auto max-h-[380px]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2.5">MENTOR</th>
                        <th className="px-4 py-2.5">ACTION</th>
                        <th className="px-4 py-2.5">DETAILS</th>
                        <th className="px-4 py-2.5">TIME</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(adminSettings.mentorLogs || []).length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-slate-500">
                            No Mentor audit logs recorded yet.
                          </td>
                        </tr>
                      ) : (
                        (adminSettings.mentorLogs || []).map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-bold text-slate-900">
                              {log.mentorName}
                              <div className="text-[10px] font-mono text-slate-500">@{log.mentorUsername}</div>
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                  log.action.includes('failed') || log.action.includes('blocked')
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-cyan-50 text-[#0891B2]'
                                }`}
                              >
                                {log.action.replace(/_/g, ' ')}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-slate-700">{log.detail}</td>
                            <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{log.time}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- ISOLATED DEMO ACCOUNTS GENERATOR ---------------- */}
          {navTab === 'demo' && (
            <div className="space-y-4">
              <div className="bg-white border border-cyan-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-cyan-700" />
                      <span>Isolated Demo Account Generator</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Demo accounts have full app &amp; game access, auto-credit deposits on Pay, auto-complete withdrawals instantly, and stay 100% hidden from real KPIs, leaderboards, and IP audits.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={fetchAdminDemoUsers}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh</span>
                    </button>
                    <button
                      type="button"
                      disabled={demoBusy}
                      onClick={() => handleCreateDemoAccount(undefined, true)}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white text-xs font-black flex items-center gap-1.5 shadow-sm hover:brightness-105 active:scale-95 disabled:opacity-60"
                    >
                      <Dices className="w-4 h-4" />
                      <span>INSTANT RANDOM CREATE</span>
                    </button>
                  </div>
                </div>

                <form
                  onSubmit={(e) => handleCreateDemoAccount(e, false)}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end pt-1"
                >
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                      Phone Number (Blank = Auto)
                    </label>
                    <input
                      type="text"
                      value={demoPhoneInput}
                      onChange={(e) => setDemoPhoneInput(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                      Password (Blank = Auto)
                    </label>
                    <input
                      type="text"
                      value={demoPassInput}
                      onChange={(e) => setDemoPassInput(e.target.value)}
                      placeholder="Auto 8-char password"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                      Initial Balance (৳)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={demoInitBalInput}
                      onChange={(e) => setDemoInitBalInput(e.target.value)}
                      placeholder="5000"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1">
                      Nickname (Optional)
                    </label>
                    <input
                      type="text"
                      value={demoNicknameInput}
                      onChange={(e) => setDemoNicknameInput(e.target.value)}
                      placeholder="Demo Tester"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleGenerateRandomDemoInputs}
                      className="px-3 py-2.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-800 text-xs font-black flex items-center justify-center gap-1"
                      title="Fill random phone and password"
                    >
                      <Dices className="w-4 h-4" />
                      <span>Random</span>
                    </button>
                    <button
                      type="submit"
                      disabled={demoBusy}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black disabled:opacity-60"
                    >
                      {demoBusy ? 'Creating...' : '+ Create'}
                    </button>
                  </div>
                </form>

                {demoFeedback && (
                  <div
                    className={`rounded-xl px-4 py-2.5 text-xs font-bold border flex items-center justify-between gap-2 ${
                      demoFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}
                  >
                    <span>{demoFeedback.text}</span>
                    <button
                      type="button"
                      onClick={() => setDemoFeedback(null)}
                      className="text-[11px] opacity-70 hover:opacity-100"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {latestCreatedDemo && (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-[10px] font-black text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Latest Demo Credentials Ready ({latestCreatedDemo.nickname} • UID {latestCreatedDemo.uid})</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono font-bold text-slate-900">
                        <span>Phone: {latestCreatedDemo.phone}</span>
                        <span>Password: {latestCreatedDemo.password}</span>
                        <span className="text-emerald-700">Balance: ৳{latestCreatedDemo.balance.toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyTextSafe(latestCreatedDemo.phone, 'Demo phone copied!')}
                        className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-[11px] font-black flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Phone</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyTextSafe(latestCreatedDemo.password, 'Demo password copied!')}
                        className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-[11px] font-black flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Pass</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyTextSafe(
                            `DESHI WIN Demo Account\nPhone: ${latestCreatedDemo.phone}\nPassword: ${latestCreatedDemo.password}\nUID: ${latestCreatedDemo.uid}`,
                            'Full Demo credentials copied!'
                          )
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy All</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Demo Accounts Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-800 uppercase">
                    Active Demo Accounts ({demoUsers.length})
                  </span>
                  <span className="text-[10px] font-bold text-cyan-700">
                    Excluded from Real Users, Real Top 10 &amp; Financial Profit
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">ACCOUNT / UID</th>
                        <th className="px-4 py-3">LOGIN CREDENTIALS</th>
                        <th className="px-4 py-3">BALANCE / FLOW</th>
                        <th className="px-4 py-3">QUICK SET BALANCE</th>
                        <th className="px-4 py-3 text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {demoUsers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-slate-500">
                            No demo accounts created yet. Click &quot;INSTANT RANDOM CREATE&quot; or enter a custom phone &amp; password above.
                          </td>
                        </tr>
                      ) : (
                        demoUsers.map((du) => {
                          const customBalVal = demoCustomBalMap[du.id] ?? '';
                          return (
                            <tr key={du.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3">
                                <div className="font-black text-slate-900 flex items-center gap-1.5">
                                  <span>{du.nickname || 'Demo Tester'}</span>
                                  <span className="px-1.5 py-0.5 rounded bg-cyan-50 border border-cyan-200 text-[9px] font-black text-cyan-700">
                                    DEMO
                                  </span>
                                </div>
                                <div className="font-mono text-[10px] text-slate-500">UID: {du.uid}</div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2 font-mono text-xs font-bold text-slate-900">
                                  <span>{du.phone}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopyTextSafe(
                                        `Phone: ${du.phone}\nPassword: ${du.loginPassword || ''}`,
                                        'Demo credentials copied!'
                                      )
                                    }
                                    className="px-2 py-0.5 rounded bg-slate-100 hover:bg-cyan-100 text-cyan-700 text-[10px] font-black inline-flex items-center gap-1"
                                  >
                                    <Copy className="w-3 h-3" />
                                    <span>Copy</span>
                                  </button>
                                </div>
                                <div className="font-mono text-[11px] text-slate-500">
                                  Pass: {du.loginPassword || '—'}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums">
                                <div className="text-sm font-black text-emerald-700">
                                  ৳{Number(du.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  Dep: ৳{Number(du.totalDeposited || 0).toLocaleString()} • Wd: ৳{Number(du.totalWithdrawn || 0).toLocaleString()}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={0}
                                    value={customBalVal}
                                    onChange={(e) =>
                                      setDemoCustomBalMap((m) => ({ ...m, [du.id]: e.target.value }))
                                    }
                                    placeholder="Set ৳"
                                    className="w-24 px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs font-bold text-slate-900"
                                  />
                                  <button
                                    type="button"
                                    disabled={demoBusy || !customBalVal.trim()}
                                    onClick={() => {
                                      handleDemoUserAction(du.id, 'set_balance', Math.max(0, Number(customBalVal) || 0));
                                      setDemoCustomBalMap((m) => ({ ...m, [du.id]: '' }));
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[10px] font-black disabled:opacity-50"
                                  >
                                    Set
                                  </button>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={demoBusy}
                                    onClick={() =>
                                      handleDemoUserAction(
                                        du.id,
                                        'set_balance',
                                        +(Number(du.balance || 0) + 5000).toFixed(2)
                                      )
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-black"
                                  >
                                    +৳5k
                                  </button>
                                  <button
                                    type="button"
                                    disabled={demoBusy}
                                    onClick={() => handleDemoUserAction(du.id, 'set_balance', 0)}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black"
                                  >
                                    ৳0
                                  </button>
                                  <button
                                    type="button"
                                    disabled={demoBusy}
                                    onClick={() => handleDemoUserAction(du.id, 'delete')}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[10px] font-black inline-flex items-center gap-1"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Delete</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- SUPPORT TICKETS & LIVE CHAT ---------------- */}
          {navTab === 'support' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSupportSubTab('tickets')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all ${
                      supportSubTab === 'tickets'
                        ? 'bg-cyan-50 border-cyan-500 text-cyan-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <TicketCheck className="w-3.5 h-3.5" />
                    <span>Support Tickets ({supportTickets.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSupportSubTab('chat')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all ${
                      supportSubTab === 'chat'
                        ? 'bg-cyan-50 border-cyan-500 text-cyan-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>DESHI WIN Live Chat ({supportThreads.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSupportSubTab('password')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all ${
                      supportSubTab === 'password'
                        ? 'bg-cyan-50 border-cyan-500 text-cyan-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Password Requests ({pwRequests.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSupportSubTab('usdt_bind')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all ${
                      supportSubTab === 'usdt_bind'
                        ? 'bg-cyan-50 border-cyan-500 text-cyan-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>USDT Verification ({usdtBindRequests.length})</span>
                    {pendingUsdtBindCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black">
                        {pendingUsdtBindCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSupportSubTab('ewallet_modify')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all ${
                      supportSubTab === 'ewallet_modify'
                        ? 'bg-cyan-50 border-cyan-500 text-cyan-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>E-Wallet Modify ({ewalletModifyRequests.length})</span>
                    {pendingEwalletModifyCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black">
                        {pendingEwalletModifyCount}
                      </span>
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => syncServerDataNow()}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-black flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sync Support</span>
                </button>
              </div>

              {supportSubTab === 'ewallet_modify' && (
                <div className="space-y-3">
                  {ewalletModifyRequests.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
                      No Modify E-Wallet Information requests submitted yet.
                    </div>
                  ) : (
                    ewalletModifyRequests.map((req) => (
                      <div key={req.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-md bg-cyan-50 border border-cyan-200 text-cyan-800 font-black font-mono">
                              UID: {req.uid || req.userId}
                            </span>
                            <span className="font-bold text-slate-800">
                              {req.userNickname || req.userPhone || req.userId}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px]">
                              {req.modificationCategory}
                            </span>
                            <span className="text-[11px] text-slate-500">{req.time}</span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              req.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-700'
                                : req.status === 'rejected'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-0.5">
                            <div className="text-[10px] font-black text-slate-500 uppercase">OLD E-Wallet</div>
                            <div className="font-bold text-slate-800">{req.oldWalletType} • {req.oldBeneficiaryName}</div>
                            <div className="font-mono font-black text-slate-900">{req.oldWalletNo}</div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-cyan-50/70 border border-cyan-200 space-y-0.5">
                            <div className="text-[10px] font-black text-cyan-700 uppercase">NEW E-Wallet</div>
                            <div className="font-bold text-slate-900">{req.newWalletType} • {req.newBeneficiaryName}</div>
                            <div className="font-mono font-black text-cyan-900">{req.newWalletNo}</div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {[
                            { label: 'IDENTITY CARD', src: req.identityCardImage },
                            { label: 'OLD WALLET 1', src: req.oldWalletImg1 },
                            { label: 'OLD WALLET 2', src: req.oldWalletImg2 },
                            { label: 'NEW WALLET', src: req.newWalletImg }
                          ].map((imgItem) => (
                            <button
                              key={imgItem.label}
                              type="button"
                              onClick={() => imgItem.src && setZoomImageUrl(imgItem.src)}
                              className="group text-left bg-slate-50 border border-slate-200 rounded-xl p-1.5 hover:border-cyan-400 transition-all"
                            >
                              <div className="text-[9px] font-black text-slate-500 mb-1 truncate">
                                {imgItem.label}
                              </div>
                              <div className="h-24 rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center">
                                {imgItem.src ? (
                                  <img
                                    src={imgItem.src}
                                    alt={imgItem.label}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                  />
                                ) : (
                                  <span className="text-[10px] text-slate-400">Optional</span>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>

                        {req.status === 'rejected' && req.rejectionReason && (
                          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                            Rejection Reason: {req.rejectionReason}
                          </div>
                        )}

                        {req.status === 'pending' && (
                          <div className="flex flex-wrap gap-2 justify-end pt-1">
                            <button
                              type="button"
                              disabled={reviewingEwalletId === req.id}
                              onClick={async () => {
                                if (reviewingEwalletId === req.id) return;
                                setReviewingEwalletId(req.id);
                                try {
                                  const res = await reviewEwalletModifyRequest(req.id, 'approve');
                                  if (!res.success) showToast(res.message);
                                } finally {
                                  setReviewingEwalletId(null);
                                }
                              }}
                              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs disabled:opacity-60"
                            >
                              {reviewingEwalletId === req.id ? 'UPDATING WALLET...' : 'APPROVE & UPDATE WALLET'}
                            </button>
                            <button
                              type="button"
                              disabled={reviewingEwalletId === req.id}
                              onClick={() => {
                                setEwalletRejectReason('Submitted E-Wallet details or photos do not match — please resubmit');
                                setEwalletRejectModal(req);
                              }}
                              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs disabled:opacity-60"
                            >
                              REJECT WITH REASON
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {supportSubTab === 'usdt_bind' && (
                <div className="space-y-3">
                  {usdtBindRequests.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
                      No ADD USDT ADDRESS verification requests submitted yet.
                    </div>
                  ) : (
                    usdtBindRequests.map((req) => (
                      <div key={req.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-md bg-cyan-50 border border-cyan-200 text-cyan-800 font-black font-mono">
                              Game ID: {req.gameId || req.uid}
                            </span>
                            <span className="font-bold text-slate-800">
                              {req.userNickname || req.userPhone || req.userId}
                            </span>
                            <span className="text-[11px] text-slate-500">{req.time}</span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              req.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-700'
                                : req.status === 'rejected'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900 break-all">
                          USDT ({req.network || 'TRC20'}): {req.usdtAddress}
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                          {[
                            { label: 'USDT SCREENSHOT', src: req.usdtScreenshot },
                            { label: 'ID CARD FRONT', src: req.idFrontImage },
                            { label: 'ID CARD BACK', src: req.idBackImage }
                          ].map((imgItem) => (
                            <button
                              key={imgItem.label}
                              type="button"
                              onClick={() => imgItem.src && setZoomImageUrl(imgItem.src)}
                              className="group text-left bg-slate-50 border border-slate-200 rounded-xl p-1.5 hover:border-cyan-400 transition-all"
                            >
                              <div className="text-[9px] font-black text-slate-500 mb-1 truncate">
                                {imgItem.label}
                              </div>
                              <div className="h-24 rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center">
                                {imgItem.src ? (
                                  <img
                                    src={imgItem.src}
                                    alt={imgItem.label}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                  />
                                ) : (
                                  <span className="text-[10px] text-slate-400">No Image</span>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>

                        {req.status === 'rejected' && req.rejectionReason && (
                          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                            Rejection Reason: {req.rejectionReason}
                          </div>
                        )}

                        {req.status === 'pending' && (
                          <div className="flex flex-wrap gap-2 justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => reviewUsdtBindRequest(req.id, 'approve')}
                              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs"
                            >
                              APPROVE &amp; BIND USDT
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setUsdtRejectReason('Document image unclear or USDT address mismatch — please resubmit');
                                setUsdtRejectModal(req);
                              }}
                              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs"
                            >
                              REJECT WITH REASON
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {supportSubTab === 'tickets' && (() => {
                const filteredTickets =
                  supportCategoryFilter === 'all'
                    ? supportTickets
                    : supportTickets.filter(
                        (t) => inferAdminSupportCategory({ topic: t.topic, text: t.message }) === supportCategoryFilter
                      );
                return (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5 bg-white border border-slate-200 rounded-2xl p-2.5">
                    {(['all', 'salary', 'deposit_problem', 'withdraw_problem', 'usdt_kyc', 'account_password', 'general'] as const).map(
                      (catKey) => {
                        const count =
                          catKey === 'all'
                            ? supportTickets.length
                            : supportTickets.filter(
                                (t) => inferAdminSupportCategory({ topic: t.topic, text: t.message }) === catKey
                              ).length;
                        const label = catKey === 'all' ? 'All Tickets' : ADMIN_SUPPORT_CAT_META[catKey].label;
                        return (
                          <button
                            key={catKey}
                            type="button"
                            onClick={() => setSupportCategoryFilter(catKey)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black border transition-all ${
                              supportCategoryFilter === catKey
                                ? 'bg-[#0891B2] text-white border-[#0891B2]'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {label} ({count})
                          </button>
                        );
                      }
                    )}
                  </div>
                  {filteredTickets.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
                      No Support Tickets in this category yet.
                    </div>
                  ) : (
                    filteredTickets.map((t) => {
                      const replyVal = ticketReplyDrafts[t.id] ?? t.adminReply ?? '';
                      const cat = inferAdminSupportCategory({ topic: t.topic, text: t.message });
                      const badge = ADMIN_SUPPORT_CAT_META[cat];
                      return (
                        <div key={t.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-full border text-[9px] font-black uppercase ${badge.cls}`}>
                                {badge.label}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-md bg-cyan-50 border border-cyan-200 text-cyan-800 font-black font-mono">
                                UID: {t.uid || t.userId}
                              </span>
                              <span className="font-black text-slate-900 uppercase">
                                {t.topic.replace(/_/g, ' ')}
                              </span>
                              <span className="text-slate-500 font-mono">
                                {t.userPhone} ({t.userNickname})
                              </span>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                t.status === 'resolved'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : t.status === 'processing'
                                  ? 'bg-sky-100 text-sky-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {t.status.replace('_', ' ')}
                            </span>
                          </div>

                          {(t.trxId || t.orderId || t.amount) && (
                            <div className="flex flex-wrap gap-3 text-[11px] font-mono text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                              {(t.trxId || t.orderId) && (
                                <span>
                                  <strong>TRX / Order:</strong> {t.trxId || t.orderId}
                                </span>
                              )}
                              {t.amount && (
                                <span>
                                  <strong>Amount:</strong> ৳{t.amount}
                                </span>
                              )}
                              <span>
                                <strong>Submitted:</strong> {t.time}
                              </span>
                            </div>
                          )}

                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold whitespace-pre-line">
                            {t.message}
                          </div>

                          {t.receiptImage && (
                            <button
                              type="button"
                              onClick={() => setZoomImageUrl(t.receiptImage!)}
                              className="inline-flex items-center gap-2 p-2 rounded-xl bg-cyan-50 border border-cyan-200 hover:border-cyan-400"
                            >
                              <img
                                src={t.receiptImage}
                                alt="Deposit receipt"
                                className="w-16 h-16 rounded-lg object-cover border border-slate-200"
                              />
                              <span className="text-[11px] font-black text-cyan-800">
                                Tap to view Deposit Proof Receipt
                              </span>
                            </button>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={replyVal}
                              onChange={(e) =>
                                setTicketReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                              }
                              placeholder="Write Admin reply shown to user..."
                              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => updateSupportTicketStatus(t.id, 'processing', replyVal.trim() || undefined, 'Admin')}
                              className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-[11px]"
                            >
                              PROCESSING
                            </button>
                            <button
                              type="button"
                              onClick={() => updateSupportTicketStatus(t.id, 'resolved', replyVal.trim() || 'Resolved by Admin Desk', 'Admin')}
                              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px]"
                            >
                              RESOLVE
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                );
              })()}

              {supportSubTab === 'chat' && (() => {
                const filteredThreads = supportThreads.filter((th) => {
                  if (supportChannelFilter === 'agent_line' && !th.hasAgentLine) return false;
                  if (supportChannelFilter === 'mentor_chat' && !th.hasMentorChat) return false;
                  if (supportChannelFilter === 'support' && !th.hasSupport) return false;
                  if (supportCategoryFilter !== 'all' && th.category !== supportCategoryFilter) return false;
                  return true;
                });
                const activeThread =
                  filteredThreads.find((th) => th.userId === activeChatUserId) || filteredThreads[0] || null;
                const activeThreadMessages = activeThread
                  ? activeThread.messages.filter((m) => {
                      if (supportChannelFilter === 'agent_line') return m.channel === 'agent_line';
                      if (supportChannelFilter === 'mentor_chat') return m.channel === 'mentor_chat';
                      if (supportChannelFilter === 'support') return m.channel !== 'agent_line' && m.channel !== 'mentor_chat';
                      return true;
                    })
                  : [];
                const replyChannel: 'support' | 'agent_line' | 'mentor_chat' =
                  supportChannelFilter === 'agent_line'
                    ? 'agent_line'
                    : supportChannelFilter === 'mentor_chat'
                    ? 'mentor_chat'
                    : supportChannelFilter === 'support'
                    ? 'support'
                    : activeThread?.latestChannel || 'support';

                return (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {/* Thread List */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-3 space-y-2.5 max-h-[540px] overflow-y-auto">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="text-[11px] font-black text-slate-500 uppercase">
                        Chat Threads ({filteredThreads.length})
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100">
                      {[
                        { id: 'all' as const, label: `All (${supportThreads.length})` },
                        {
                          id: 'support' as const,
                          label: `Live (${supportThreads.filter((x) => x.hasSupport).length})`
                        },
                        {
                          id: 'mentor_chat' as const,
                          label: `Mentor (${supportThreads.filter((x) => x.hasMentorChat).length})`
                        },
                        {
                          id: 'agent_line' as const,
                          label: `Agent (${supportThreads.filter((x) => x.hasAgentLine).length})`
                        }
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setSupportChannelFilter(tab.id)}
                          className={`py-1 rounded-lg text-[10px] font-black transition-all ${
                            supportChannelFilter === tab.id
                              ? 'bg-white text-cyan-800 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1 px-0.5">
                      {(['all', 'salary', 'deposit_problem', 'withdraw_problem', 'usdt_kyc', 'account_password', 'general'] as const).map(
                        (catKey) => {
                          const count =
                            catKey === 'all'
                              ? supportThreads.length
                              : supportThreads.filter((x) => x.category === catKey).length;
                          const label = catKey === 'all' ? 'All' : ADMIN_SUPPORT_CAT_META[catKey].label;
                          return (
                            <button
                              key={catKey}
                              type="button"
                              onClick={() => setSupportCategoryFilter(catKey)}
                              className={`px-2 py-0.5 rounded-full text-[9px] font-black border transition-all ${
                                supportCategoryFilter === catKey
                                  ? 'bg-[#0891B2] text-white border-[#0891B2]'
                                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {label} ({count})
                            </button>
                          );
                        }
                      )}
                    </div>
                    {filteredThreads.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-400">No chat threads yet</div>
                    ) : (
                      filteredThreads.map((th) => {
                        const selected = activeThread?.userId === th.userId;
                        const lastMsg = th.messages[th.messages.length - 1];
                        const catBadge = ADMIN_SUPPORT_CAT_META[th.category];
                        return (
                          <button
                            key={th.userId}
                            type="button"
                            onClick={() => setActiveChatUserId(th.userId)}
                            className={`w-full text-left p-3 rounded-xl border transition-all space-y-1 ${
                              selected
                                ? 'bg-cyan-50 border-cyan-500'
                                : 'bg-slate-50 border-slate-200 hover:border-cyan-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-black text-xs text-slate-900 truncate">
                                {th.userNickname || th.userPhone || 'User'}
                              </span>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <span className={`px-1.5 py-0.2 rounded-full border text-[8px] font-black uppercase ${catBadge.cls}`}>
                                  {catBadge.label}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-800 text-[10px] font-mono font-black">
                                  UID: {th.userUid}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-1.5 text-[10px]">
                              <span className="font-mono text-slate-500 truncate">{th.userPhone}</span>
                              {th.hasMentorChat && (
                                <span className="px-1.5 py-0.2 rounded bg-emerald-600 text-white font-black text-[9px] flex items-center gap-0.5 flex-shrink-0">
                                  <span>Mentor Chat</span>
                                </span>
                              )}
                              {th.hasAgentLine && (
                                <span className="px-1.5 py-0.2 rounded bg-teal-600 text-white font-black text-[9px] flex items-center gap-0.5 flex-shrink-0">
                                  <PhoneCall className="w-2.5 h-2.5" />
                                  <span>Agent Line</span>
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-700 truncate">
                              {lastMsg?.imageUrl ? '[Photo]' : lastMsg?.text || ''}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Active Chat Thread */}
                  <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col min-h-[460px] max-h-[540px]">
                    {!activeThread ? (
                      <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                        Select a user chat thread to reply
                      </div>
                    ) : (
                      <>
                        <div className="pb-3 border-b border-slate-100 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-black text-slate-900 flex items-center gap-2">
                              <span>
                                {activeThread.userNickname} • {activeThread.userPhone}
                              </span>
                              <span className="text-[10px] font-bold text-teal-700">
                                ({replyChannel === 'agent_line'
                                  ? 'Agent Line Desk'
                                  : replyChannel === 'mentor_chat'
                                  ? 'Mentor Chat Desk'
                                  : 'Live Support Desk'})
                              </span>
                            </div>
                            <div className="text-[10px] font-mono font-bold text-cyan-700">
                              DESHI WIN UID: {activeThread.userUid}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black">
                            {activeThreadMessages.length} msgs
                          </span>
                        </div>

                        <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1">
                          {activeThreadMessages.map((m) => (
                            <div
                              key={m.id}
                              className={`flex flex-col ${m.sender === 'admin' ? 'items-end' : 'items-start'}`}
                            >
                              <span className="text-[10px] font-bold text-slate-500 mb-0.5 px-1">
                                {m.sender === 'admin'
                                  ? m.repliedByRole === 'mentor'
                                    ? `Mentor (${m.repliedByName || 'Support'})`
                                    : 'DESHI WIN Agent'
                                  : `UID ${m.userUid || activeThread.userUid}`}
                                {m.channel === 'agent_line'
                                  ? ' · Agent Line'
                                  : m.channel === 'mentor_chat'
                                  ? ' · Mentor Chat'
                                  : ' · Live Chat'}
                              </span>
                              <div
                                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs font-semibold space-y-1.5 ${
                                  m.sender === 'admin'
                                    ? 'bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white'
                                    : 'bg-slate-100 text-slate-800 border border-slate-200'
                                }`}
                              >
                                {m.imageUrl && (
                                  <img
                                    src={m.imageUrl}
                                    alt="Attachment"
                                    referrerPolicy="no-referrer"
                                    className="max-w-[200px] max-h-[200px] rounded-xl object-cover"
                                  />
                                )}
                                {m.text && <div className="whitespace-pre-line break-words">{m.text}</div>}
                              </div>
                            </div>
                          ))}
                        </div>

                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const msg = adminChatDraft.trim();
                            if (!msg) return;
                            setAdminChatDraft('');
                            await sendSupportMessage({
                              userId: activeThread.userId,
                              userUid: activeThread.userUid,
                              userNickname: activeThread.userNickname,
                              userPhone: activeThread.userPhone,
                              sender: 'admin',
                              repliedByRole: replyChannel === 'mentor_chat' ? 'mentor' : 'admin',
                              repliedByName:
                                replyChannel === 'agent_line'
                                  ? 'Agent Line Desk'
                                  : replyChannel === 'mentor_chat'
                                  ? 'Mentor Desk'
                                  : 'DESHI WIN Support',
                              channel: replyChannel,
                              text: msg
                            });
                          }}
                          className="flex items-center gap-2 pt-3 border-t border-slate-100"
                        >
                          <label
                            className={`w-9 h-9 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-700 flex items-center justify-center cursor-pointer flex-shrink-0 ${
                              isSendingAdminChatImg ? 'opacity-50 pointer-events-none' : ''
                            }`}
                          >
                            <ImageIcon className="w-4 h-4" />
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                setIsSendingAdminChatImg(true);
                                try {
                                  const url = await compressImageFileToDataUrl(f, 640, 0.7);
                                  if (url) {
                                    await sendSupportMessage({
                                      userId: activeThread.userId,
                                      userUid: activeThread.userUid,
                                      userNickname: activeThread.userNickname,
                                      userPhone: activeThread.userPhone,
                                      sender: 'admin',
                                      repliedByRole: replyChannel === 'mentor_chat' ? 'mentor' : 'admin',
                                      repliedByName:
                                        replyChannel === 'agent_line'
                                          ? 'Agent Line Desk'
                                          : replyChannel === 'mentor_chat'
                                          ? 'Mentor Desk'
                                          : 'DESHI WIN Support',
                                      channel: replyChannel,
                                      text: '',
                                      imageUrl: url
                                    });
                                  }
                                } finally {
                                  setIsSendingAdminChatImg(false);
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>
                          <input
                            type="text"
                            value={adminChatDraft}
                            onChange={(e) => setAdminChatDraft(e.target.value)}
                            placeholder={`Reply (${
                              replyChannel === 'agent_line'
                                ? 'Agent Line'
                                : replyChannel === 'mentor_chat'
                                ? 'Mentor Chat'
                                : 'Live Chat'
                            }) to UID ${activeThread.userUid}...`}
                            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900"
                          />
                          <button
                            type="submit"
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white font-black text-xs flex items-center gap-1"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send</span>
                          </button>
                        </form>
                      </>
                    )}
                  </div>
                </div>
                );
              })()}

              {supportSubTab === 'password' && (
                <div className="space-y-2.5">
                  {pwRequests.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
                      No Password Recovery requests pending.
                    </div>
                  ) : (
                    pwRequests.map((req: any, idx: number) => (
                      <div key={req.id || idx} className="bg-white border border-slate-200 rounded-2xl p-4 text-xs flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-black text-slate-900">{req.phone}</div>
                          <div className="text-slate-600">{req.note}</div>
                          <div className="text-[10px] text-slate-400">{req.time || ''}</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-black uppercase text-[10px]">
                          {req.status || 'Pending'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* =================== MODALS =================== */}

      {/* 1. USER CONTROL MODAL */}
      {controlUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-cyan-700 tracking-wider">USER CONTROL &amp; FULL ACTIVITY DETAILS</h3>
              <button
                type="button"
                onClick={() => setControlUser(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Profile Header & 5 Detail Tabs */}
            {(() => {
              const liveUser = allUsers.find((x) => x.id === controlUser.id) || controlUser;
              const role = getDisplayRole(liveUser);
              const userTxns = transactions.filter((t) => t.userId === liveUser.id);
              const userRefs = referrals.filter((r) => r.referrerCode === liveUser.inviteCode);
              const userDeps = depositRequests.filter(
                (d) =>
                  d.userId === liveUser.id ||
                  (liveUser.phone && normalizePhone(d.userPhone || '') === normalizePhone(liveUser.phone))
              );
              const userWds = withdrawRequests.filter(
                (w) =>
                  w.userId === liveUser.id ||
                  (liveUser.phone && normalizePhone(w.userPhone || '') === normalizePhone(liveUser.phone))
              );
              const boundCount = (() => {
                const seen = new Set<string>();
                (liveUser.boundWallets || []).forEach((w) => {
                  const k = normalizePhone(w.number || '') || String(w.number || '').replace(/\D/g, '');
                  if (k) seen.add(k);
                });
                if (liveUser.boundBkash) seen.add(normalizePhone(liveUser.boundBkash) || liveUser.boundBkash);
                if (liveUser.boundNagad) seen.add(normalizePhone(liveUser.boundNagad) || liveUser.boundNagad);
                return seen.size;
              })();

              const dailyCounts = liveUser.dailyLoginCounts || {};
              const dailyLoginEntries = Object.entries(dailyCounts).sort(([a], [b]) => (b > a ? 1 : -1));
              const totalLoginsRecorded = dailyLoginEntries.reduce((s, [, c]) => s + (Number(c) || 0), 0);
              const todayKeyLocal = financialStats.todayKey;
              const todayLogins = Number(dailyCounts[todayKeyLocal] || 0);
              const loginHistList = Array.isArray(liveUser.loginHistory) ? liveUser.loginHistory : [];
              const allKnownIps = Array.from(
                new Set(
                  [
                    liveUser.lastIp,
                    liveUser.registeredIp,
                    ...(Array.isArray(liveUser.ipHistory) ? liveUser.ipHistory : [])
                  ].filter((ip): ip is string => Boolean(ip && ip !== 'Unknown'))
                )
              );

              // Collect all Bonuses for this user
              const bonusTxns = userTxns.filter((t) => {
                const tp = String(t.type || '').toLowerCase();
                const title = String(t.title || '').toLowerCase();
                return (
                  tp.includes('bonus') ||
                  tp.includes('gift') ||
                  tp.includes('attendance') ||
                  tp.includes('salary') ||
                  tp.includes('rebate') ||
                  tp.includes('commission') ||
                  tp.includes('referral') ||
                  tp === 'admin_credit' ||
                  title.includes('bonus') ||
                  title.includes('gift') ||
                  title.includes('vip') ||
                  title.includes('5%') ||
                  title.includes('attendance') ||
                  title.includes('rebate') ||
                  title.includes('salary')
                );
              });
              const claimedGiftList = adminSettings.activeGiftCodes.flatMap((c) =>
                (c.claimRecords || [])
                  .filter(
                    (rec) =>
                      rec.contact === liveUser.phone ||
                      rec.contact === liveUser.email ||
                      rec.contact === liveUser.uid ||
                      rec.nickname === liveUser.nickname
                  )
                  .map((rec) => ({ code: c.code, amount: rec.amount, time: rec.time }))
              );
              const totalBonusCredited = bonusTxns.reduce((s, t) => s + Math.max(0, Number(t.amount) || 0), 0);

              // Collect Game & Trade History across bets & transactions
              type GameTradeRow = {
                id: string;
                game: string;
                side: string;
                stake: number;
                payout: number;
                status: string;
                time: string;
                ts: number;
              };
              const tradeRows: GameTradeRow[] = [];
              const resolveGameFromType = (tType: string, tTitle: string): string => {
                const s = `${tType} ${tTitle}`.toLowerCase();
                if (s.includes('ewi') && s.includes('wingo')) return 'EWI WinGo';
                if (s.includes('wingo')) return 'WinGo';
                if (s.includes('k3')) return 'K3 Lottery';
                if (s.includes('5d')) return '5D Lottery';
                if (s.includes('gold')) return 'Gold Market';
                if (s.includes('binary')) return 'Binary Trade';
                if (s.includes('aviator')) return 'Aviator';
                if (s.includes('lucky')) return 'Lucky Jet';
                if (s.includes('plane')) return 'Plane Crash';
                if (s.includes('mines')) return 'Mines';
                if (s.includes('coin')) return 'Coin Flip';
                if (s.includes('ludo')) return 'Ludo';
                if (s.includes('sport')) return 'Sports';
                if (s.includes('casino')) return 'Casino';
                if (s.includes('slot')) return 'Slots';
                return tType.replace(/_/g, ' ').toUpperCase();
              };

              globalWingoBets
                .filter((b) => b.userId === liveUser.id)
                .forEach((b) => {
                  tradeRows.push({
                    id: `wg_${b.id}`,
                    game: `WinGo (${b.mode || '1m'})`,
                    side: `${b.type}: ${String(b.value)} (#${b.periodNumber})`,
                    stake: Number(b.totalAmount) || 0,
                    payout: b.status === 'won' ? Number(b.winAmount) || 0 : 0,
                    status: b.status || 'pending',
                    time: b.time || '',
                    ts: Number(String(b.id).match(/\d{13}/)?.[0] || 0)
                  });
                });

              globalLotteryBets
                .filter((b) => b.userId === liveUser.id)
                .forEach((b) => {
                  tradeRows.push({
                    id: `lot_${b.id}`,
                    game: `${b.game.toUpperCase()} (${b.mode})`,
                    side: `${b.selection} (#${b.periodNumber})`,
                    stake: Number(b.totalAmount) || 0,
                    payout: 0,
                    status: b.status || 'pending',
                    time: b.time || '',
                    ts: Number(String(b.id).match(/\d{13}/)?.[0] || 0)
                  });
                });

              sportsBets
                .filter((b) => b.userId === liveUser.id)
                .forEach((b) => {
                  tradeRows.push({
                    id: `sp_${b.id}`,
                    game: 'Sports Betting',
                    side: `${b.matchTitle} (${b.teamName} @ ${b.odds})`,
                    stake: Number(b.amount) || 0,
                    payout: b.status === 'won' ? Number(b.winAmount ?? b.potentialWin) || 0 : 0,
                    status: b.status,
                    time: b.time || '',
                    ts: Number(b.createdAtMs || 0)
                  });
                });

              // Also add local bet records if inspecting current browser user
              if (user.id === liveUser.id) {
                bets.forEach((b) => {
                  if (!tradeRows.some((r) => r.id === `wg_${b.id}`)) {
                    tradeRows.push({
                      id: `lb_${b.id}`,
                      game: `WinGo (${b.mode || '1m'})`,
                      side: `${b.type}: ${String(b.value)} (#${b.periodNumber})`,
                      stake: Number(b.totalAmount) || 0,
                      payout: b.status === 'won' ? Number(b.winAmount) || 0 : 0,
                      status: b.status || 'pending',
                      time: b.time || '',
                      ts: 0
                    });
                  }
                });
                aviatorBets.forEach((b) => {
                  tradeRows.push({
                    id: `av_${b.id}`,
                    game: 'Crash Game',
                    side: `Round ${b.roundId}${b.cashoutMultiplier ? ` @ ${b.cashoutMultiplier}x` : ''}`,
                    stake: Number(b.amount) || 0,
                    payout: b.status === 'cashed_out' ? Number(b.winAmount) || 0 : 0,
                    status: b.status,
                    time: b.time || '',
                    ts: 0
                  });
                });
                binaryBets.forEach((b) => {
                  tradeRows.push({
                    id: `bin_${b.id}`,
                    game: String(b.asset || '').toUpperCase().includes('GOLD') ? 'Gold Market' : 'Binary Trade',
                    side: `${b.asset} ${b.direction} (${b.durationSeconds}s)`,
                    stake: Number(b.amount) || 0,
                    payout: b.status === 'won' ? Number(b.winAmount) || 0 : 0,
                    status: b.status,
                    time: '',
                    ts: Number(b.startTime || 0)
                  });
                });
                k3Bets.forEach((b) => {
                  tradeRows.push({
                    id: `k3_${b.id}`,
                    game: `K3 (${b.mode})`,
                    side: `${b.betType}: ${b.selection}`,
                    stake: Number(b.totalAmount) || 0,
                    payout: b.status === 'won' ? Number(b.winAmount) || 0 : 0,
                    status: b.status,
                    time: b.time || '',
                    ts: 0
                  });
                });
                d5Bets.forEach((b) => {
                  tradeRows.push({
                    id: `d5_${b.id}`,
                    game: `5D (${b.mode})`,
                    side: `${b.position} ${b.selection}`,
                    stake: Number(b.totalAmount) || 0,
                    payout: b.status === 'won' ? Number(b.winAmount) || 0 : 0,
                    status: b.status,
                    time: b.time || '',
                    ts: 0
                  });
                });
                ewiWingoBets.forEach((b) => {
                  tradeRows.push({
                    id: `ew_${b.id}`,
                    game: `EWI WinGo (${b.mode})`,
                    side: `${b.type}: ${b.value}`,
                    stake: Number(b.totalAmount) || 0,
                    payout: b.status === 'won' ? Number(b.winAmount) || 0 : 0,
                    status: b.status,
                    time: b.time || '',
                    ts: 0
                  });
                });
              }

              // Include all gameplay & trading transactions (works across devices via Firebase)
              const gameTxnRows: GameTradeRow[] = [];
              userTxns.forEach((t) => {
                const tp = String(t.type || '').toLowerCase();
                if (
                  tp === 'deposit' ||
                  tp === 'withdraw' ||
                  tp.includes('bonus') ||
                  tp.includes('gift') ||
                  tp.includes('attendance') ||
                  tp.includes('salary') ||
                  tp.includes('rebate') ||
                  tp.includes('commission') ||
                  tp.includes('safe') ||
                  tp.includes('hold') ||
                  tp.includes('admin_')
                ) {
                  return;
                }
                const amt = Number(t.amount) || 0;
                const isWin = tp.endsWith('_win') || amt > 0;
                gameTxnRows.push({
                  id: `tx_${t.id}`,
                  game: resolveGameFromType(tp, t.title || ''),
                  side: t.detail || t.title || tp,
                  stake: isWin ? 0 : Math.abs(amt),
                  payout: isWin ? Math.abs(amt) : 0,
                  status: isWin ? 'win' : 'bet',
                  time: t.time || '',
                  ts: Number(String(t.id).match(/\d{13}/)?.[0] || 0)
                });
              });

              const allTradeItems = (gameTxnRows.length > 0 ? gameTxnRows : tradeRows).sort(
                (a, b) => (b.ts || 0) - (a.ts || 0)
              );
              const perGameStats = new Map<string, { game: string; count: number; wagered: number; won: number }>();
              (gameTxnRows.length > 0 ? gameTxnRows : tradeRows).forEach((r) => {
                const baseGame = r.game.split('(')[0].trim();
                const entry = perGameStats.get(baseGame) || { game: baseGame, count: 0, wagered: 0, won: 0 };
                entry.count += 1;
                entry.wagered += r.stake;
                entry.won += r.payout;
                perGameStats.set(baseGame, entry);
              });
              const gameBreakdownList = Array.from(perGameStats.values()).sort((a, b) => b.wagered - a.wagered);

              return (
                <>
                  <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white font-black flex items-center justify-center overflow-hidden">
                        {liveUser.avatar ? (
                          <img src={liveUser.avatar} alt="" className="w-full h-full object-cover" />
                        ) : (
                          (liveUser.nickname || 'U')[0].toUpperCase()
                        )}
                      </div>
                      <div>
                        <div className="font-black text-sm text-slate-900">{liveUser.nickname}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {liveUser.phone || liveUser.email}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          UID: {liveUser.uid} · Today Logins: {todayLogins} · Total Logins: {totalLoginsRecorded}
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-600 text-[10px] font-black">
                      {role}
                    </span>
                  </div>

                  {/* 4 Stat Boxes */}
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[9px] font-bold text-slate-500">BAL (HOLD)</div>
                      <div className="text-xs font-mono font-black text-cyan-700 mt-0.5">
                        ৳{Number(liveUser.balance || 0).toFixed(0)}
                        {Number(liveUser.lockedBalance || 0) > 0 && (
                          <span className="text-amber-600"> (৳{Number(liveUser.lockedBalance || 0).toFixed(0)})</span>
                        )}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[9px] font-bold text-slate-500">DEP ({userDeps.length})</div>
                      <div className="text-xs font-mono font-black text-emerald-600 mt-0.5">
                        ৳{Number(liveUser.totalDeposited || 0).toFixed(0)}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[9px] font-bold text-slate-500">WD ({userWds.length})</div>
                      <div className="text-xs font-mono font-black text-rose-600 mt-0.5">
                        ৳{Number(liveUser.totalWithdrawn || 0).toFixed(0)}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[9px] font-bold text-slate-500">REFS</div>
                      <div className="text-xs font-mono font-black text-purple-700 mt-0.5">
                        {userRefs.length}
                      </div>
                    </div>
                  </div>

                  {/* Sub-Navigation Tabs inside User Control Modal */}
                  <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
                    {[
                      { id: 'controls' as const, label: 'Controls' },
                      { id: 'logins' as const, label: `Logins (${totalLoginsRecorded})` },
                      { id: 'wallets' as const, label: `Dep/WD (${userDeps.length + userWds.length})` },
                      { id: 'bonuses' as const, label: `Bonuses (${bonusTxns.length})` },
                      { id: 'trades' as const, label: `Trades (${allTradeItems.length})` }
                    ].map((tb) => (
                      <button
                        key={tb.id}
                        type="button"
                        onClick={() => setControlModalTab(tb.id)}
                        className={`py-1.5 px-1 rounded-lg text-[10px] font-black transition-all truncate ${
                          controlModalTab === tb.id
                            ? 'bg-white text-cyan-800 shadow-2xs border border-cyan-200'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tb.label}
                      </button>
                    ))}
                  </div>

                  {controlModalTab === 'controls' && (
                    <div className="space-y-3">
                      {/* Assign Role & Mentor Access */}
                      <div>
                        <div className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">ASSIGN ROLE</div>
                        <div className="grid grid-cols-3 gap-2">
                          {(['USER', 'AGENT', 'LEADER'] as const).map((r) => (
                            <button
                              type="button"
                              key={r}
                              onClick={() => adminUpdateUserRole(liveUser.id, r)}
                              className={`py-2 rounded-xl text-xs font-black border transition-all ${
                                role === r
                                  ? 'bg-cyan-50 border-blue-400 text-cyan-700'
                                  : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-900'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => adminToggleUserMentor(liveUser.id, !liveUser.isMentor)}
                          className={`mt-2 w-full py-2 rounded-xl text-xs font-black border flex items-center justify-center gap-1.5 transition-all ${
                            liveUser.isMentor
                              ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                              : 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100'
                          }`}
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>
                            {liveUser.isMentor
                              ? 'Mentor Portal Access: ENABLED ✓ (Click to Revoke)'
                              : 'Grant Mentor Portal Access (Make Mentor)'}
                          </span>
                        </button>
                      </div>

                      {/* Meta Info & IP Security Telemetry */}
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 space-y-1 font-mono">
                        <div>
                          Ref Code: <span className="text-cyan-700 font-bold">{liveUser.inviteCode}</span> ·
                          Referred By: {liveUser.referredBy || '—'}
                        </div>
                        <div>
                          Joined: {(liveUser.createdAt || liveUser.lastLogin || '').slice(0, 10) || '—'} · Cards:{' '}
                          {boundCount} · Txns: {userTxns.length}
                        </div>
                        <div>
                          Turnover: ৳{Number(liveUser.turnoverCompleted || 0).toFixed(0)} / ৳
                          {Number(liveUser.turnoverRequired || 0).toFixed(0)}
                        </div>
                        <div className="pt-1 border-t border-slate-200 mt-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span>
                              Reg IP: <strong className="text-cyan-700">{liveUser.registeredIp || '—'}</strong> · Last IP:{' '}
                              <strong className="text-cyan-700">{liveUser.lastIp || '—'}</strong>
                            </span>
                            {liveUser.isVpn ? (
                              <span className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[9px] font-black">
                                VPN: {liveUser.vpnReason || 'FLAGGED'}
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 text-[9px] font-black">
                                CLEAN IP
                              </span>
                            )}
                          </div>
                          {(liveUser.ipIsp || liveUser.ipCountry || getUserIpClusterCount(liveUser) >= 2) && (
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[10px] text-slate-500">
                                  {[liveUser.ipIsp, liveUser.ipCountry].filter(Boolean).join(' · ') || 'Network'}
                                  {getUserIpClusterCount(liveUser) >= 2 && (
                                    <span className="ml-1.5 text-cyan-700 font-bold">
                                      ({getUserIpClusterCount(liveUser)} IDs sharing this IP)
                                    </span>
                                  )}
                                </span>
                                {(liveUser.isVpn || getUserIpClusterCount(liveUser) >= 2) && !liveUser.isBanned && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleUserBan(
                                        liveUser.id,
                                        liveUser.isVpn
                                          ? `VPN / Proxy detected: ${liveUser.vpnReason || 'Proxy traffic'}`
                                          : `Multi-account IP violation (${liveUser.lastIp || liveUser.registeredIp})`
                                      )
                                    }
                                    className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[9px] font-black whitespace-nowrap"
                                  >
                                    Quick Ban
                                  </button>
                                )}
                              </div>
                              {(() => {
                                const cluster = getUserIpClusterInfo(liveUser);
                                if (cluster.count < 2) return null;
                                return (
                                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                    <span className="text-[10px] font-bold text-amber-800">All UIDs on IP:</span>
                                    {cluster.peers.map((peer) => (
                                      <button
                                        key={peer.uid || peer.id}
                                        type="button"
                                        onClick={() => handleInspectSecurityUser(peer)}
                                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                          peer.uid === liveUser.uid
                                            ? 'bg-cyan-600 text-white border-cyan-600'
                                            : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                                        }`}
                                      >
                                        {peer.uid} ({peer.nickname})
                                      </button>
                                    ))}
                                  </div>
                                );
                              })()}
                            </div>
                          )}
                        </div>
                        <div className="space-y-2 pt-1.5 border-t border-slate-200 mt-1">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-[11px]">
                                Hold Balance:{' '}
                                <strong className={Number(liveUser.lockedBalance || 0) > 0 ? 'text-amber-700' : 'text-slate-700'}>
                                  ৳{Number(liveUser.lockedBalance || 0).toFixed(2)}
                                </strong>
                                <span className="ml-1.5 text-[10px] text-slate-500">
                                  (Playable: ৳{Math.max(0, Number(liveUser.balance || 0) - Number(liveUser.lockedBalance || 0)).toFixed(2)})
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Hold amount cannot play games or withdraw until released by Admin.
                              </div>
                            </div>
                            {Number(liveUser.lockedBalance || 0) > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const extraTurn = Math.max(0, Number(releaseTurnoverDraft) || 0);
                                  const res = releaseLockedBalance(liveUser.id, undefined, extraTurn);
                                  if (res.success) {
                                    setControlUser((prev) =>
                                      prev && prev.id === liveUser.id
                                        ? {
                                            ...prev,
                                            lockedBalance: 0,
                                            turnoverRequired: +(Number(liveUser.turnoverRequired || 0) + extraTurn).toFixed(2)
                                          }
                                        : prev
                                    );
                                    setReleaseDraft('');
                                    setReleaseTurnoverDraft('');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] whitespace-nowrap active:scale-95 flex items-center gap-1"
                              >
                                <Unlock className="w-3 h-3" />
                                <span>Release All</span>
                              </button>
                            )}
                          </div>

                          {Number(liveUser.lockedBalance || 0) > 0 && (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={releaseDraft}
                                  onChange={(e) => setReleaseDraft(e.target.value)}
                                  placeholder={`Release ৳ (max ৳${Number(liveUser.lockedBalance || 0).toFixed(2)})`}
                                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-[11px] font-mono text-slate-900"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={releaseTurnoverDraft}
                                  onChange={(e) => setReleaseTurnoverDraft(e.target.value)}
                                  placeholder="+ Turnover (৳)"
                                  className="w-28 px-2.5 py-1.5 rounded-lg bg-white border border-cyan-300 text-[11px] font-mono text-slate-900"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const parsedRel = releaseDraft.trim() ? Number(releaseDraft) : undefined;
                                    const extraTurn = Math.max(0, Number(releaseTurnoverDraft) || 0);
                                    const res = releaseLockedBalance(liveUser.id, parsedRel, extraTurn);
                                    if (res.success) {
                                      const curL = Math.max(0, Number(liveUser.lockedBalance || 0));
                                      const relAmt = parsedRel && parsedRel > 0 ? Math.min(curL, parsedRel) : curL;
                                      const nextL = Math.max(0, +(curL - relAmt).toFixed(2));
                                      setControlUser((prev) =>
                                        prev && prev.id === liveUser.id
                                          ? {
                                              ...prev,
                                              lockedBalance: nextL,
                                              turnoverRequired: +(Number(liveUser.turnoverRequired || 0) + extraTurn).toFixed(2)
                                            }
                                          : prev
                                      );
                                      setReleaseDraft('');
                                      setReleaseTurnoverDraft('');
                                    }
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] whitespace-nowrap active:scale-95 flex items-center gap-1"
                                >
                                  <Unlock className="w-3 h-3" />
                                  <span>Release</span>
                                </button>
                              </div>
                              <div className="flex items-center gap-1 text-[10px] font-black">
                                <span className="text-slate-500 mr-1">Turnover:</span>
                                {[0, 1, 2, 3].map((mult) => {
                                  const baseAmt = Number(releaseDraft) > 0 ? Number(releaseDraft) : Number(liveUser.lockedBalance || 0);
                                  return (
                                    <button
                                      key={mult}
                                      type="button"
                                      onClick={() => setReleaseTurnoverDraft(mult === 0 ? '0' : (baseAmt * mult).toFixed(0))}
                                      className="px-2 py-0.5 rounded bg-cyan-50 border border-cyan-200 text-cyan-800 hover:bg-cyan-100"
                                    >
                                      {mult}x
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {Math.max(0, Number(liveUser.balance || 0) - Number(liveUser.lockedBalance || 0)) > 0 && (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                value={holdDraft}
                                onChange={(e) => setHoldDraft(e.target.value)}
                                placeholder={`Hold amount (empty = all ৳${Math.max(0, Number(liveUser.balance || 0) - Number(liveUser.lockedBalance || 0)).toFixed(0)})`}
                                className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-[11px] font-mono text-slate-900"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const parsedHold = holdDraft.trim() ? Number(holdDraft) : undefined;
                                  const res = holdUserBalance(liveUser.id, parsedHold);
                                  if (res.success) {
                                    const curBal = Number(liveUser.balance || 0);
                                    const curL = Number(liveUser.lockedBalance || 0);
                                    const nextL = Math.min(curBal, parsedHold && parsedHold > 0 ? curL + parsedHold : curBal);
                                    setControlUser((prev) =>
                                      prev && prev.id === liveUser.id ? { ...prev, lockedBalance: nextL } : prev
                                    );
                                    setHoldDraft('');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-black text-[10px] whitespace-nowrap active:scale-95 flex items-center gap-1"
                              >
                                <Lock className="w-3 h-3" />
                                <span>Hold Balance</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Inline Turnover Override */}
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={turnoverDraft}
                          onChange={(e) => setTurnoverDraft(e.target.value)}
                          placeholder="Required turnover ৳"
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => setUserTurnover(liveUser.id, Math.max(0, Number(turnoverDraft) || 0))}
                          className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black"
                        >
                          SET TURNOVER
                        </button>
                      </div>

                      {/* 6 Action Buttons */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setBalanceModalUser(liveUser);
                            setBalAction('add');
                            setBalAmount('');
                            setBalReason('');
                            setBalLocked(false);
                            setBalTurnover('');
                          }}
                          className="py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black flex items-center justify-center gap-1.5"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          <span>BALANCE</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTxHistoryModalUser(liveUser)}
                          className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-black flex items-center justify-center gap-1.5"
                        >
                          <History className="w-3.5 h-3.5 text-cyan-700" />
                          <span>TXNS</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCardsModalUser(liveUser)}
                          className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-black flex items-center justify-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5 text-purple-700" />
                          <span>CARDS</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleUserBan(liveUser.id, 'Restricted by Super Controller')}
                          className={`py-2.5 rounded-xl font-black flex items-center justify-center gap-1.5 border ${
                            liveUser.isBanned
                              ? 'bg-emerald-950/60 border-emerald-600/50 text-emerald-700'
                              : 'bg-rose-50 border-rose-600/50 text-rose-700'
                          }`}
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>{liveUser.isBanned ? 'UNBAN' : 'BAN'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNoticeModalUser(liveUser);
                            setPersonalNoticeText('');
                          }}
                          className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-black flex items-center justify-center gap-1.5"
                        >
                          <Bell className="w-3.5 h-3.5 text-cyan-700" />
                          <span>NOTICE</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyTextSafely(liveUser.uid || liveUser.id, 'User UID copied!')}
                          className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-black flex items-center justify-center gap-1.5"
                        >
                          <Copy className="w-3.5 h-3.5 text-cyan-700" />
                          <span>COPY KEY</span>
                        </button>
                      </div>

                      {/* Delete Account */}
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUser(liveUser)}
                        className="w-full py-2.5 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-black flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>DELETE ACCOUNT</span>
                      </button>
                    </div>
                  )}

                  {controlModalTab === 'logins' && (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                        <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200">
                          <div className="text-[10px] font-bold text-cyan-800">Today Visits</div>
                          <div className="text-base font-black text-cyan-900">{todayLogins}</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[10px] font-bold text-slate-500">Total Visits</div>
                          <div className="text-base font-black text-slate-900">{totalLoginsRecorded}</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[10px] font-bold text-slate-500">Unique IPs</div>
                          <div className="text-base font-black text-slate-900">{allKnownIps.length}</div>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                        <div className="text-[10px] font-black uppercase text-slate-500">Recorded IPs &amp; Device</div>
                        <div className="font-mono text-[11px] text-slate-700">
                          Device: <strong>{liveUser.deviceName || 'Unknown'}</strong> · Country:{' '}
                          <strong>{liveUser.ipCountry || 'Unknown'}</strong> · ISP:{' '}
                          <strong>{liveUser.ipIsp || 'Unknown'}</strong>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {allKnownIps.length === 0 ? (
                            <span className="text-[11px] text-slate-400">No IP logged yet</span>
                          ) : (
                            allKnownIps.map((ip) => (
                              <span
                                key={ip}
                                className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono text-[11px] font-bold text-cyan-800"
                              >
                                {ip}
                              </span>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                        <div className="text-[10px] font-black uppercase text-slate-500">
                          Daily Entry Counts (Date → Times Logged/Visited)
                        </div>
                        {dailyLoginEntries.length === 0 ? (
                          <div className="text-[11px] text-slate-400">No daily visit counts recorded yet.</div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono text-[11px] tabular-nums">
                            {dailyLoginEntries.map(([dKey, cnt]) => (
                              <div
                                key={dKey}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between"
                              >
                                <span className="text-slate-700">{dKey}</span>
                                <span className="font-black text-cyan-700">{cnt}x</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                        <div className="text-[10px] font-black uppercase text-slate-500">
                          Recent Login &amp; Visit Log ({loginHistList.length})
                        </div>
                        <div className="max-h-52 overflow-y-auto space-y-1.5">
                          {loginHistList.length === 0 ? (
                            <div className="text-[11px] text-slate-400 py-3 text-center">No visit timestamps yet</div>
                          ) : (
                            loginHistList.map((entry, idx) => (
                              <div
                                key={`${entry.timestamp}_${idx}`}
                                className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <div className="font-mono font-bold text-slate-900">
                                    {entry.ip}{' '}
                                    {entry.isVpn && (
                                      <span className="ml-1 px-1.5 py-0.2 rounded bg-rose-600 text-white text-[9px] font-black">
                                        VPN
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-500 truncate">
                                    {entry.deviceName || 'Device'} · {[entry.isp, entry.country].filter(Boolean).join(', ') || 'Network'}
                                  </div>
                                </div>
                                <span className="font-mono text-[10px] text-slate-500 flex-shrink-0">{entry.time}</span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {controlModalTab === 'wallets' && (
                    <div className="space-y-3 text-xs">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="text-[10px] font-black uppercase text-slate-500">
                          Bound Withdrawal Wallets
                        </div>
                        {(liveUser.boundWallets?.length || 0) === 0 && !liveUser.boundBkash && !liveUser.boundNagad ? (
                          <div className="text-[11px] text-slate-400">No wallet bound yet.</div>
                        ) : (
                          <div className="space-y-1.5">
                            {(liveUser.boundWallets || []).map((w) => (
                              <div
                                key={w.id}
                                className="p-2 rounded-lg bg-white border border-slate-200 flex items-center justify-between font-mono text-[11px]"
                              >
                                <span className="font-black text-cyan-800">{w.type}</span>
                                <span className="font-bold text-slate-900">{w.number}</span>
                                <span className="text-slate-500">{w.accountName || '—'}</span>
                              </div>
                            ))}
                            {liveUser.boundBkash && !liveUser.boundWallets?.some((w) => w.number === liveUser.boundBkash) && (
                              <div className="p-2 rounded-lg bg-white border border-slate-200 flex justify-between font-mono text-[11px]">
                                <span className="font-black text-pink-700">bKash</span>
                                <span>{liveUser.boundBkash}</span>
                              </div>
                            )}
                            {liveUser.boundNagad && !liveUser.boundWallets?.some((w) => w.number === liveUser.boundNagad) && (
                              <div className="p-2 rounded-lg bg-white border border-slate-200 flex justify-between font-mono text-[11px]">
                                <span className="font-black text-orange-700">Nagad</span>
                                <span>{liveUser.boundNagad}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                        <div className="text-[10px] font-black uppercase text-slate-500">
                          Deposit History &amp; Channels ({userDeps.length})
                        </div>
                        <div className="max-h-44 overflow-y-auto space-y-1.5">
                          {userDeps.length === 0 ? (
                            <div className="text-[11px] text-slate-400 py-3 text-center">No deposits</div>
                          ) : (
                            userDeps.map((d) => (
                              <div
                                key={d.id}
                                className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <div className="font-black text-slate-900">
                                    {d.method} · ৳{Number(d.amount || 0).toFixed(2)}
                                    {d.usdAmount ? ` ($${d.usdAmount})` : ''}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-500 truncate">
                                    Sender: {d.senderNumber || '—'} · TrxID: {d.trxId || '—'}
                                  </div>
                                </div>
                                <div className="text-right flex-shrink-0">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                      d.status === 'approved'
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : d.status === 'rejected'
                                        ? 'bg-rose-100 text-rose-700'
                                        : 'bg-cyan-100 text-cyan-700'
                                    }`}
                                  >
                                    {d.status === 'approved' ? 'COMPLETE' : d.status}
                                  </span>
                                  <div className="text-[9px] text-slate-400 mt-0.5">{d.time}</div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                        <div className="text-[10px] font-black uppercase text-slate-500">
                          Withdraw Requests ({userWds.length})
                        </div>
                        <div className="max-h-44 overflow-y-auto space-y-1.5">
                          {userWds.length === 0 ? (
                            <div className="text-[11px] text-slate-400 py-3 text-center">No withdraws</div>
                          ) : (
                            userWds.map((w) => (
                              <div
                                key={w.id}
                                className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <div className="font-black text-slate-900">
                                    {w.method} · ৳{Number(w.amount || 0).toFixed(2)}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-500 truncate">
                                    To: {w.number} ({w.accountName || w.userName || '—'})
                                  </div>
                                </div>
                                <div className="text-right flex-shrink-0">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                      w.status === 'completed'
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : w.status === 'rejected'
                                        ? 'bg-rose-100 text-rose-700'
                                        : 'bg-cyan-100 text-cyan-700'
                                    }`}
                                  >
                                    {w.status}
                                  </span>
                                  <div className="text-[9px] text-slate-400 mt-0.5">{w.time}</div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {controlModalTab === 'bonuses' && (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                          <div className="text-[10px] font-bold text-emerald-800">Total Bonuses</div>
                          <div className="text-base font-black text-emerald-700">৳{totalBonusCredited.toFixed(2)}</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[10px] font-bold text-slate-500">Attendance Streak</div>
                          <div className="text-base font-black text-slate-900">
                            {liveUser.attendanceState?.streak || 0} days
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[10px] font-bold text-slate-500">Gift Codes Used</div>
                          <div className="text-base font-black text-cyan-700">{claimedGiftList.length}</div>
                        </div>
                      </div>

                      {liveUser.pendingDepositBonusCode && (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
                          Pending Deposit Bonus Code: {liveUser.pendingDepositBonusCode}
                        </div>
                      )}

                      {claimedGiftList.length > 0 && (
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                          <div className="text-[10px] font-black uppercase text-slate-500">Claimed Gift Codes</div>
                          {claimedGiftList.map((g, i) => (
                            <div
                              key={`${g.code}_${i}`}
                              className="flex items-center justify-between text-[11px] font-mono bg-white px-2.5 py-1.5 rounded-lg border border-slate-200"
                            >
                              <span className="font-bold text-cyan-800">{g.code}</span>
                              <span className="font-black text-emerald-600">+৳{g.amount.toFixed(2)}</span>
                              <span className="text-[10px] text-slate-400">{g.time}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                        <div className="text-[10px] font-black uppercase text-slate-500">
                          All Credited Bonuses / VIP / Rebates / Salary ({bonusTxns.length})
                        </div>
                        <div className="max-h-56 overflow-y-auto space-y-1.5">
                          {bonusTxns.length === 0 ? (
                            <div className="text-[11px] text-slate-400 py-4 text-center">No bonus credits yet</div>
                          ) : (
                            bonusTxns.map((tx) => (
                              <div
                                key={tx.id}
                                className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <div className="font-black text-slate-900 truncate">{tx.title}</div>
                                  <div className="text-[10px] text-slate-500 truncate">{tx.detail || tx.type}</div>
                                </div>
                                <div className="text-right tabular-nums flex-shrink-0">
                                  <div className="font-black text-emerald-600 font-mono">
                                    +৳{Math.abs(Number(tx.amount) || 0).toFixed(2)}
                                  </div>
                                  <div className="text-[9px] text-slate-400">{tx.time}</div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {controlModalTab === 'trades' && (
                    <div className="space-y-3 text-xs">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="text-[10px] font-black uppercase text-slate-500">
                          Games &amp; Markets Breakdown
                        </div>
                        {gameBreakdownList.length === 0 ? (
                          <div className="text-[11px] text-slate-400">No gameplay or trades recorded yet.</div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 tabular-nums">
                            {gameBreakdownList.map((g) => {
                              const net = g.won - g.wagered;
                              return (
                                <div
                                  key={g.game}
                                  className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between text-[11px]"
                                >
                                  <div>
                                    <div className="font-black text-slate-900">{g.game}</div>
                                    <div className="text-[10px] text-slate-500">{g.count} entries</div>
                                  </div>
                                  <div className="text-right font-mono">
                                    <div className="text-slate-700">Bet: ৳{g.wagered.toFixed(0)}</div>
                                    <div className={net >= 0 ? 'text-emerald-600 font-black' : 'text-rose-600 font-black'}>
                                      Win: ৳{g.won.toFixed(0)}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                        <div className="text-[10px] font-black uppercase text-slate-500">
                          Recent Game Bets &amp; Trades ({allTradeItems.length})
                        </div>
                        <div className="max-h-56 overflow-y-auto space-y-1.5">
                          {allTradeItems.length === 0 ? (
                            <div className="text-[11px] text-slate-400 py-4 text-center">No bets/trades yet</div>
                          ) : (
                            allTradeItems.slice(0, 60).map((r) => (
                              <div
                                key={r.id}
                                className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <div className="font-black text-slate-900 truncate">{r.game}</div>
                                  <div className="text-[10px] text-slate-500 truncate">{r.side}</div>
                                </div>
                                <div className="text-right font-mono tabular-nums flex-shrink-0">
                                  {r.payout > 0 ? (
                                    <div className="font-black text-emerald-600">+৳{r.payout.toFixed(2)}</div>
                                  ) : (
                                    <div className="font-bold text-rose-600">-৳{r.stake.toFixed(2)}</div>
                                  )}
                                  <div className="text-[9px] text-slate-400">{r.time}</div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* 2. MODIFY BALANCE MODAL (z-[60] so it renders cleanly ABOVE User Control modal) */}
      {balanceModalUser && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-cyan-700 tracking-wider">MODIFY BALANCE</h3>
                <div className="text-xs text-slate-700 mt-0.5">
                  {balanceModalUser.nickname} — Current{' '}
                  <span className="text-emerald-600 font-mono font-black">
                    ৳{Number(balanceModalUser.balance || 0).toFixed(2)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBalanceModalUser(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">ACTION</label>
                <select
                  value={balAction}
                  onChange={(e) => setBalAction(e.target.value as any)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-cyan-500 font-bold text-slate-900"
                >
                  <option value="add">+ ADD BALANCE</option>
                  <option value="deduct">- DEDUCT BALANCE</option>
                  <option value="set">= SET BALANCE</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">AMOUNT ৳</label>
                <input
                  type="number"
                  value={balAmount}
                  onChange={(e) => setBalAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                  CUSTOM TURNOVER REQUIREMENT (৳ OPTIONAL)
                </label>
                <input
                  type="number"
                  min={0}
                  value={balTurnover}
                  onChange={(e) => setBalTurnover(e.target.value)}
                  placeholder="0 (adds extra turnover target)"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                />
              </div>
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={balLocked}
                  onChange={(e) => setBalLocked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-cyan-600"
                />
                <div>
                  <div className="text-[11px] font-black text-amber-700">Hold Balance (Play &amp; Withdraw Blocked)</div>
                  <div className="text-[10px] text-slate-500">
                    User CANNOT play games or withdraw this amount until released by Admin.
                  </div>
                </div>
              </label>
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">REASON</label>
                <input
                  type="text"
                  value={balReason}
                  onChange={(e) => setBalReason(e.target.value)}
                  placeholder="Optional admin note..."
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const amt = Number(balAmount);
                  if (balAmount.trim() === '' || isNaN(amt) || amt < 0) {
                    showToast('Please enter a valid amount');
                    return;
                  }
                  const extraTurnover = Math.max(0, Number(balTurnover) || 0);
                  const res = adminModifyUserBalance(balanceModalUser.id, balAction, amt, balReason, {
                    locked: balLocked,
                    turnover: extraTurnover > 0 ? extraTurnover : undefined
                  });
                  if (!res.success) {
                    showToast(res.message);
                    return;
                  }
                  setBalanceModalUser(null);
                  setControlUser((prev) => {
                    if (!prev || prev.id !== balanceModalUser.id) return prev;
                    const cur = Number(prev.balance || 0);
                    const curLocked = Number(prev.lockedBalance || 0);
                    const next =
                      balAction === 'add'
                        ? cur + amt
                        : balAction === 'deduct'
                        ? Math.max(0, cur - amt)
                        : amt;
                    const nextLocked =
                      balAction === 'add'
                        ? balLocked
                          ? curLocked + amt
                          : curLocked
                        : balAction === 'deduct'
                        ? Math.min(curLocked, next)
                        : balLocked
                        ? next
                        : Math.min(curLocked, next);
                    const nextTurnover = Number(prev.turnoverRequired || 0) + extraTurnover;
                    return {
                      ...prev,
                      balance: next,
                      lockedBalance: nextLocked,
                      turnoverRequired: nextTurnover
                    };
                  });
                }}
                className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black text-xs"
              >
                APPLY TRANSACTION
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. USER TXNS SUB-MODAL */}
      {txHistoryModalUser && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-cyan-700">TRANSACTION HISTORY</h3>
                <div className="text-[11px] text-slate-500">
                  {txHistoryModalUser.nickname} — Total{' '}
                  {transactions.filter((t) => t.userId === txHistoryModalUser.id).length}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTxHistoryModalUser(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {transactions.filter((t) => t.userId === txHistoryModalUser.id).length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">No Transactions Recorded</div>
              ) : (
                transactions
                  .filter((t) => t.userId === txHistoryModalUser.id)
                  .slice(0, 30)
                  .map((t) => (
                    <div
                      key={t.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{t.title}</div>
                        <div className="text-[10px] text-slate-500">{t.detail}</div>
                        <div className="text-[9px] text-slate-500 font-mono">{t.time}</div>
                      </div>
                      <span
                        className={`font-mono font-black ${
                          t.amount >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {t.amount >= 0 ? '+' : ''}৳{t.amount.toFixed(2)}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. USER BOUND CARDS SUB-MODAL */}
      {cardsModalUser && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-cyan-700">BOUND WALLETS / CARDS</h3>
              <button
                type="button"
                onClick={() => setCardsModalUser(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {(() => {
                const merged: Array<{ id: string; type: string; number: string; accountName?: string }> = [];
                const seen = new Set<string>();
                const pushW = (id: string, type: string, number?: string, accountName?: string) => {
                  const clean = String(number || '').trim();
                  const k = normalizePhone(clean) || clean.replace(/\D/g, '');
                  if (!clean || !k || seen.has(k)) return;
                  seen.add(k);
                  merged.push({ id, type, number: clean, accountName });
                };
                (cardsModalUser.boundWallets || []).forEach((w) => pushW(w.id, w.type, w.number, w.accountName));
                pushW('bk_legacy', 'bKash', cardsModalUser.boundBkash);
                pushW('ng_legacy', 'Nagad', cardsModalUser.boundNagad);
                if (merged.length === 0) {
                  return (
                    <div className="text-slate-500 text-center py-4">
                      No E-Wallet bound yet
                    </div>
                  );
                }
                return merged.map((w) => (
                  <div key={w.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <span className={`font-black ${w.type === 'bKash' ? 'text-[#E2136E]' : w.type === 'Nagad' ? 'text-orange-600' : 'text-cyan-700'}`}>{w.type}</span>
                      {w.accountName && <div className="text-[10px] text-slate-500">{w.accountName}</div>}
                    </div>
                    <button
                      type="button"
                      onClick={() => copyTextSafely(w.number, `Copied ${w.type}: ${w.number}`)}
                      className="inline-flex items-center gap-1.5 font-mono text-slate-900 hover:text-cyan-700"
                    >
                      <span>{w.number}</span>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  </div>
                ));
              })()}
              {cardsModalUser.boundUsdt && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                  <span className="font-black text-emerald-700">USDT ({cardsModalUser.usdtNetwork || 'TRC20'})</span>
                  <span className="font-mono text-[11px] text-slate-900 truncate max-w-[180px]">{cardsModalUser.boundUsdt}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. PERSONAL NOTICE SUB-MODAL */}
      {noticeModalUser && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-cyan-700">PERSONAL NOTICE</h3>
              <button
                type="button"
                onClick={() => setNoticeModalUser(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-500">Send to: {noticeModalUser.nickname}</div>
            <textarea
              rows={3}
              value={personalNoticeText}
              onChange={(e) => setPersonalNoticeText(e.target.value)}
              placeholder="Write personal message..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={() => {
                if (!personalNoticeText.trim()) {
                  showToast('Write a message first');
                  return;
                }
                adminSendUserNotice(noticeModalUser.id, personalNoticeText);
                setNoticeModalUser(null);
              }}
              className="w-full py-2.5 rounded-xl bg-cyan-600 text-white font-black text-xs"
            >
              SEND PERSONAL NOTICE
            </button>
          </div>
        </div>
      )}

      {/* 6. DELETE USER CONFIRM MODAL */}
      {confirmDeleteUser && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80">
          <div className="bg-white border border-rose-700/60 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
            <h3 className="text-sm font-black text-rose-600">DELETE USER ACCOUNT?</h3>
            <p className="text-xs text-slate-700">
              Permanently remove <strong>{confirmDeleteUser.nickname}</strong> ({confirmDeleteUser.phone || confirmDeleteUser.email})?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteUser(null)}
                className="py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  adminDeleteUser(confirmDeleteUser.id);
                  setConfirmDeleteUser(null);
                  setControlUser(null);
                }}
                className="py-2.5 rounded-xl bg-rose-600 text-white font-black text-xs"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6B. RELEASE HOLD BALANCE MODAL (PARTIAL OR FULL) */}
      {releaseModalUser && (() => {
        const liveRelUser = allUsers.find((u) => u.id === releaseModalUser.id) || releaseModalUser;
        const curLocked = Math.max(0, Number(liveRelUser.lockedBalance || 0));
        const curBal = Math.max(0, Number(liveRelUser.balance || 0));
        const curPlayable = Math.max(0, +(curBal - curLocked).toFixed(2));
        return (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80">
            <div className="bg-white border border-emerald-200 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-emerald-700 flex items-center gap-1.5">
                  <Unlock className="w-4 h-4" />
                  <span>RELEASE HOLD BALANCE</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setReleaseModalUser(null)}
                  className="p-1.5 rounded-full bg-slate-100 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs text-slate-600">
                User: <strong className="text-slate-900">{liveRelUser.nickname}</strong> (UID {liveRelUser.uid})
              </div>

              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center text-[11px] tabular-nums">
                <div>
                  <div className="text-slate-500 text-[10px]">Total</div>
                  <div className="font-black text-slate-900">৳{curBal.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-amber-700 text-[10px]">On Hold</div>
                  <div className="font-black text-amber-700">৳{curLocked.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-emerald-700 text-[10px]">Playable</div>
                  <div className="font-black text-emerald-700">৳{curPlayable.toFixed(2)}</div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Release Custom Amount (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={releaseDraft}
                  onChange={(e) => setReleaseDraft(e.target.value)}
                  placeholder={`Enter amount up to ৳${curLocked.toFixed(2)}`}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <div className="grid grid-cols-4 gap-1.5 text-[10px] font-black">
                  {[0.25, 0.5, 0.75, 1].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setReleaseDraft((curLocked * pct).toFixed(2))}
                      className="py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                    >
                      {pct === 1 ? '100%' : `${pct * 100}%`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-cyan-800">
                  Add Turnover Requirement on Release (৳ Optional)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={releaseTurnoverDraft}
                  onChange={(e) => setReleaseTurnoverDraft(e.target.value)}
                  placeholder="0 (No extra turnover)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-cyan-200 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
                <div className="grid grid-cols-4 gap-1.5 text-[10px] font-black">
                  {[0, 1, 2, 3].map((mult) => {
                    const baseAmt = Number(releaseDraft) > 0 ? Number(releaseDraft) : curLocked;
                    return (
                      <button
                        key={mult}
                        type="button"
                        onClick={() => setReleaseTurnoverDraft(mult === 0 ? '0' : (baseAmt * mult).toFixed(0))}
                        className="py-1.5 rounded-lg bg-cyan-50 border border-cyan-200 text-cyan-800 hover:bg-cyan-100"
                      >
                        {mult}x Turnover
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const amt = Number(releaseDraft);
                    if (!amt || amt <= 0) {
                      showToast('Enter a valid amount to release');
                      return;
                    }
                    const extraTurn = Math.max(0, Number(releaseTurnoverDraft) || 0);
                    const res = releaseLockedBalance(liveRelUser.id, amt, extraTurn);
                    if (res.success) {
                      setReleaseModalUser(null);
                      setReleaseDraft('');
                      setReleaseTurnoverDraft('');
                    }
                  }}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs"
                >
                  Release Amount
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const extraTurn = Math.max(0, Number(releaseTurnoverDraft) || 0);
                    const res = releaseLockedBalance(liveRelUser.id, undefined, extraTurn);
                    if (res.success) {
                      setReleaseModalUser(null);
                      setReleaseDraft('');
                      setReleaseTurnoverDraft('');
                    }
                  }}
                  className="py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black text-xs"
                >
                  Release Full Hold
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 7. HTML SOURCE MODAL */}
      {htmlModalGame && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-cyan-700">HTML SOURCE</h3>
                <div className="text-[11px] text-slate-500">{htmlModalGame.title}</div>
              </div>
              <button
                type="button"
                onClick={() => setHtmlModalGame(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-emerald-700 max-h-64 overflow-auto whitespace-pre-wrap">
              {htmlModalGame.htmlCode || `<!-- No custom HTML code configured for ${htmlModalGame.title} -->`}
            </pre>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => copyTextSafely(htmlModalGame.htmlCode || '', 'Code Copied!')}
                className="py-2.5 rounded-xl bg-cyan-600 text-white font-black text-xs"
              >
                COPY CODE
              </button>
              <button
                type="button"
                onClick={() => setHtmlModalGame(null)}
                className="py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. ADD / EDIT GAME MODAL */}
      {editGameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <form
            onSubmit={handleSaveGame}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 space-y-3 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-cyan-700">
                {editGameModal.id ? 'EDIT GAME' : 'ADD NEW GAME'}
              </h3>
              <button
                type="button"
                onClick={() => setEditGameModal(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">TITLE *</label>
              <input
                type="text"
                required
                value={editGameModal.title || ''}
                onChange={(e) => setEditGameModal({ ...editGameModal, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>
            <div>
              <ImageInputField
                label="GAME ICON / POSTER IMAGE (UPLOAD, COPY-PASTE OR URL)"
                value={editGameModal.imageUrl || ''}
                onChange={(val) => setEditGameModal({ ...editGameModal, imageUrl: val })}
                placeholder="Paste image, upload file, or enter URL..."
                maxDim={512}
                quality={0.82}
                onToast={showToast}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">CATEGORY</label>
              <select
                value={editGameModal.category || 'Slots'}
                onChange={(e) => setEditGameModal({ ...editGameModal, category: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              >
                <option value="Lottery">Lottery</option>
                <option value="Crash">Crash</option>
                <option value="Trading">Trading</option>
                <option value="Slots">Slots</option>
                <option value="PVC">PVC</option>
                <option value="Casino">Casino</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">URL</label>
              <input
                type="text"
                value={editGameModal.url || ''}
                onChange={(e) => setEditGameModal({ ...editGameModal, url: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">HTML CODE</label>
              <textarea
                rows={3}
                value={editGameModal.htmlCode || ''}
                onChange={(e) => setEditGameModal({ ...editGameModal, htmlCode: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">BADGE</label>
                <input
                  type="text"
                  value={editGameModal.badge || ''}
                  onChange={(e) => setEditGameModal({ ...editGameModal, badge: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">PRICE / X</label>
                <input
                  type="text"
                  value={editGameModal.price || ''}
                  onChange={(e) => setEditGameModal({ ...editGameModal, price: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">SORT ORDER</label>
                <input
                  type="number"
                  value={editGameModal.sortOrder ?? 0}
                  onChange={(e) =>
                    setEditGameModal({ ...editGameModal, sortOrder: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>
            </div>
            <div className="flex items-center gap-5 pt-1">
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={editGameModal.active !== false}
                  onChange={(e) => setEditGameModal({ ...editGameModal, active: e.target.checked })}
                />
                <span>Active</span>
              </label>
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(editGameModal.featured)}
                  onChange={(e) => setEditGameModal({ ...editGameModal, featured: e.target.checked })}
                />
                <span>Featured</span>
              </label>
              <label className="flex items-center gap-2 text-amber-700 font-bold">
                <input
                  type="checkbox"
                  checked={Boolean(editGameModal.maintenance)}
                  onChange={(e) => setEditGameModal({ ...editGameModal, maintenance: e.target.checked })}
                />
                <span>Maintenance</span>
              </label>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-cyan-600 text-white font-black">
              SAVE GAME
            </button>
          </form>
        </div>
      )}

      {/* 9. BANNER MODAL (MAX 10 + PREVIEW + PRESET ROUTES) */}
      {bannerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <form
            onSubmit={handleSaveBanner}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 space-y-3 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-cyan-700">
                {bannerModal.id ? 'EDIT BANNER' : `ADD NEW BANNER (${(adminSettings.banners || []).length}/10)`}
              </h3>
              <button
                type="button"
                onClick={() => setBannerModal(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">BANNER TITLE</label>
              <input
                type="text"
                value={bannerModal.title}
                onChange={(e) => setBannerModal({ ...bannerModal, title: e.target.value })}
                placeholder="Official Banner"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 mb-3"
              />
              <ImageInputField
                label="BANNER IMAGE (UPLOAD, COPY-PASTE OR URL) *"
                value={bannerModal.url}
                onChange={(val) => setBannerModal((prev) => (prev ? { ...prev, url: val } : prev))}
                previewAspect="banner"
                placeholder="Paste image, upload file, or enter URL..."
                maxDim={1200}
                quality={0.82}
                onToast={showToast}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">
                TARGET PAGE OR ANY EXTERNAL LINK (URL, Telegram, or App Tab)
              </label>
              <input
                type="text"
                value={bannerModal.link}
                onChange={(e) => setBannerModal({ ...bannerModal, link: e.target.value })}
                placeholder="https://t.me/..., https://example.com, or #/wingo"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
              <div className="flex flex-wrap gap-1 mt-1.5">
                {[
                  { label: 'WinGo', href: '#/wingo' },
                  { label: 'K3', href: '#/k3' },
                  { label: '5D', href: '#/5d' },
                  { label: 'Aviator', href: '#/aviator' },
                  { label: 'Binary', href: '#/binary' },
                  { label: 'Deposit', href: '#/deposit' },
                  { label: 'Activity', href: '#/activity' },
                  { label: 'VIP', href: '#/vip' }
                ].map((preset) => (
                  <button
                    key={preset.href}
                    type="button"
                    onClick={() => setBannerModal({ ...bannerModal, link: preset.href })}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold border ${
                      bannerModal.link === preset.href
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-700'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">SORT ORDER</label>
              <input
                type="number"
                value={bannerModal.sortOrder}
                onChange={(e) => setBannerModal({ ...bannerModal, sortOrder: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>
            <label className="flex items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={bannerModal.active}
                onChange={(e) => setBannerModal({ ...bannerModal, active: e.target.checked })}
              />
              <span>Active on Home Carousel</span>
            </label>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black">
              SAVE BANNER
            </button>
          </form>
        </div>
      )}

      {/* 10. GIFT CODE CREATE / EDIT MODAL */}
      {giftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <form
            onSubmit={handleSaveGiftCode}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto p-5 space-y-3 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-cyan-700">
                {giftModal.isEdit ? 'EDIT GIFT CODE' : 'CREATE GIFT CODE'}
              </h3>
              <button
                type="button"
                onClick={() => setGiftModal(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Reward Type Selector */}
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">REWARD MODE</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setGiftModal({ ...giftModal, rewardType: 'fixed' })}
                  className={`py-2 rounded-xl font-black border text-[11px] ${
                    giftModal.rewardType === 'fixed'
                      ? 'bg-cyan-50 border-blue-400 text-cyan-700'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  Fixed Bonus (৳)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGiftModal({
                      ...giftModal,
                      rewardType: 'deposit_percent',
                      depositBonusPercent: giftModal.depositBonusPercent || '200',
                      reason: giftModal.reason || '200% Deposit Bonus Reward'
                    })
                  }
                  className={`py-2 rounded-xl font-black border text-[11px] ${
                    giftModal.rewardType === 'deposit_percent'
                      ? 'bg-cyan-100 border-cyan-500 text-cyan-700'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  Deposit Bonus (%)
                </button>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">GIFT CODE *</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={giftModal.code}
                  onChange={(e) => setGiftModal({ ...giftModal, code: e.target.value.toUpperCase() })}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-black text-slate-900 uppercase"
                />
                <button
                  type="button"
                  onClick={() => setGiftModal({ ...giftModal, code: generateGiftCodeName() })}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-cyan-700 font-black"
                >
                  GEN
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {giftModal.rewardType === 'deposit_percent' ? (
                <div>
                  <label className="text-[10px] font-bold text-cyan-700 block mb-1">DEPOSIT BONUS %</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={giftModal.depositBonusPercent}
                    onChange={(e) => setGiftModal({ ...giftModal, depositBonusPercent: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-cyan-400 font-mono font-black text-cyan-700"
                  />
                  <div className="flex gap-1 mt-1">
                    {['100', '150', '200', '300'].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setGiftModal({ ...giftModal, depositBonusPercent: pct })}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${
                          giftModal.depositBonusPercent === pct
                            ? 'bg-cyan-600 text-white border-cyan-600'
                            : 'bg-slate-50 text-slate-500 border-slate-200'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-1">AMOUNT ৳</label>
                  <input
                    type="number"
                    required
                    value={giftModal.amount}
                    onChange={(e) => setGiftModal({ ...giftModal, amount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                  />
                </div>
              )}
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">MAX USES</label>
                <input
                  type="number"
                  required
                  value={giftModal.maxClaims}
                  onChange={(e) => setGiftModal({ ...giftModal, maxClaims: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                  TURNOVER ৳ {giftModal.rewardType === 'deposit_percent' ? '(0 = Auto 1x)' : ''}
                </label>
                <input
                  type="number"
                  value={giftModal.turnoverAmount}
                  onChange={(e) => setGiftModal({ ...giftModal, turnoverAmount: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                  MIN REQUIRED BALANCE
                </label>
                <input
                  type="number"
                  value={giftModal.minRequiredBalance}
                  onChange={(e) => setGiftModal({ ...giftModal, minRequiredBalance: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">EXPIRY DATE</label>
              <input
                type="datetime-local"
                value={giftModal.expiryDate}
                onChange={(e) => setGiftModal({ ...giftModal, expiryDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
              />
            </div>

            {/* Select Target User Dropdown + Manual UID */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold text-cyan-700 uppercase">
                  SELECT TARGET USER (OPTIONAL)
                </label>
                {giftModal.targetUid && (
                  <button
                    type="button"
                    onClick={() => setGiftModal({ ...giftModal, targetUid: '' })}
                    className="text-[10px] font-bold text-cyan-700 hover:underline"
                  >
                    Reset to ALL
                  </button>
                )}
              </div>
              <input
                type="text"
                value={targetUserSearch}
                onChange={(e) => setTargetUserSearch(e.target.value)}
                placeholder="Search user by Nickname, UID or Phone..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-900"
              />
              <select
                value={giftModal.targetUid}
                onChange={(e) => setGiftModal({ ...giftModal, targetUid: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-900"
              >
                <option value="">ALL USERS (Anyone can redeem)</option>
                {allUsers
                  .filter((u) => {
                    const q = targetUserSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      (u.nickname || '').toLowerCase().includes(q) ||
                      (u.uid || '').toLowerCase().includes(q) ||
                      (u.phone || '').toLowerCase().includes(q)
                    );
                  })
                  .slice(0, 60)
                  .map((u) => (
                    <option key={u.id} value={u.uid}>
                      {u.nickname || 'User'} · UID {u.uid} · {u.phone || u.email}
                    </option>
                  ))}
              </select>
              <input
                type="text"
                value={giftModal.targetUid}
                onChange={(e) => setGiftModal({ ...giftModal, targetUid: e.target.value.toUpperCase() })}
                placeholder="Or enter UID(s): e.g. EWI700012 (Blank = ALL)"
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono text-[11px] text-cyan-700 uppercase"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-cyan-700 block mb-1">
                GIFT REASON (SHOWN TO USER WHEN CLAIMING) *
              </label>
              <input
                type="text"
                value={giftModal.reason}
                onChange={(e) => setGiftModal({ ...giftModal, reason: e.target.value, note: e.target.value })}
                placeholder="e.g. 200% Deposit Bonus Reward / VIP Compensation"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
              <div className="flex flex-wrap gap-1 mt-1.5">
                {['200% Deposit Bonus', 'VIP Loyalty Gift', 'Loss Recovery Bonus', 'Special Event Gift'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGiftModal({ ...giftModal, reason: preset, note: preset })}
                    className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[9px] text-slate-700 font-bold"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={giftModal.active}
                onChange={(e) => setGiftModal({ ...giftModal, active: e.target.checked })}
              />
              <span>Active</span>
            </label>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black">
              SAVE GIFT CODE
            </button>
          </form>
        </div>
      )}

      {/* 11. GIFT CODE CLAIM HISTORY MODAL */}
      {claimHistoryCode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-cyan-700">CLAIM HISTORY &amp; CLAIMANTS</h3>
                <div className="text-[11px] text-slate-700 font-mono">
                  {claimHistoryCode.code} — {Math.max(claimHistoryCode.claimedCount || 0, (claimHistoryCode.claimRecords || []).length)} / {claimHistoryCode.maxClaims} Claimed
                </div>
                {(claimHistoryCode.reason || claimHistoryCode.note) && (
                  <div className="text-[10px] text-cyan-700 font-semibold mt-0.5">
                    Reason: {claimHistoryCode.reason || claimHistoryCode.note}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setClaimHistoryCode(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {(claimHistoryCode.claimRecords || []).length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">No one has claimed this code yet</div>
              ) : (
                claimHistoryCode.claimRecords!.map((rec, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{rec.nickname}</span>
                        {rec.uid && (
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 text-[9px] font-mono text-cyan-700">
                            {rec.uid}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">{rec.contact}</div>
                      {rec.depositAmount ? (
                        <div className="text-[10px] text-cyan-700 font-mono">
                          On ৳{Number(rec.depositAmount).toFixed(0)} Deposit
                        </div>
                      ) : null}
                      <div className="text-[10px] text-slate-500">{rec.time}</div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="font-mono font-black text-emerald-600">+৳{rec.amount.toFixed(2)}</div>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-600 text-[9px] font-black">
                        CLAIMED
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 12. BULK GIFT CODE MODAL */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <form
            onSubmit={handleBulkGenerateCodes}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-cyan-700">BULK GENERATE CODES</h3>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBulkRewardType('fixed')}
                className={`py-2 rounded-xl font-black border text-[11px] ${
                  bulkRewardType === 'fixed'
                    ? 'bg-cyan-50 border-blue-400 text-cyan-700'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                Fixed ৳
              </button>
              <button
                type="button"
                onClick={() => setBulkRewardType('deposit_percent')}
                className={`py-2 rounded-xl font-black border text-[11px] ${
                  bulkRewardType === 'deposit_percent'
                    ? 'bg-cyan-100 border-cyan-500 text-cyan-700'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                Deposit % (200%)
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">QUANTITY (MAX 50)</label>
                <input
                  type="number"
                  value={bulkCount}
                  onChange={(e) => setBulkCount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                  {bulkRewardType === 'deposit_percent' ? 'BONUS %' : 'AMOUNT ৳'}
                </label>
                <input
                  type="number"
                  value={bulkRewardType === 'deposit_percent' ? bulkDepositPercent : bulkAmount}
                  onChange={(e) =>
                    bulkRewardType === 'deposit_percent'
                      ? setBulkDepositPercent(e.target.value)
                      : setBulkAmount(e.target.value)
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">USES PER CODE</label>
                <input
                  type="number"
                  value={bulkMaxClaims}
                  onChange={(e) => setBulkMaxClaims(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">TURNOVER ৳</label>
                <input
                  type="number"
                  value={bulkTurnover}
                  onChange={(e) => setBulkTurnover(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">GIFT REASON (SHOWN TO USER)</label>
              <input
                type="text"
                value={bulkReason}
                onChange={(e) => {
                  setBulkReason(e.target.value);
                  setBulkNote(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-cyan-600 text-white font-black">
              GENERATE CODES
            </button>
          </form>
        </div>
      )}

      {/* 13. WINGO LIVE SYNC DATA MODAL */}
      {showSyncDataModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-cyan-700">WINGO LIVE SYNC JSON</h3>
              <button
                onClick={() => setShowSyncDataModal(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-cyan-700 max-h-72 overflow-auto">
              {JSON.stringify(
                {
                  path: wingoSyncPath,
                  mode: selectedWingoMode,
                  period: activePeriod,
                  timeRemaining: activeRem,
                  forcedOutcome: forcedSetting,
                  queued: activeQueue,
                  latestHistory: activeMarket?.history?.slice(0, 5) || []
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>
      )}

      {/* 14. REJECT WITHDRAWAL WITH REASON MODAL */}
      {rejectWithdrawModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-rose-600">REJECT WITHDRAWAL</h3>
              <button
                type="button"
                onClick={() => setRejectWithdrawModal(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-700 space-y-1">
              <div>
                User: <strong className="text-slate-900">{rejectWithdrawModal.userName}</strong>
              </div>
              <div>
                Withdraw Amount: <strong className="font-mono text-rose-600">৳{rejectWithdrawModal.amount.toFixed(2)}</strong>
              </div>
              <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                Auto-refund is disabled. After rejecting, use the <strong>+</strong> or <strong>-</strong> button on the rejected row to add or deduct balance.
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1.5 uppercase">
                Rejection Reason (Shown to User)
              </label>
              <textarea
                rows={3}
                value={rejectWithdrawReason}
                onChange={(e) => setRejectWithdrawReason(e.target.value)}
                placeholder="আপনি কিছুক্ষণ পর আবার চেষ্টা করুন ধন্যবাদ"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-rose-400"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1.5 uppercase">
                Add Turnover Penalty (৳ Optional)
              </label>
              <input
                type="number"
                min={0}
                value={rejectTurnoverPenalty}
                onChange={(e) => setRejectTurnoverPenalty(e.target.value)}
                placeholder="0 (no extra turnover)"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRejectWithdrawModal(null)}
                className="py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const reason = rejectWithdrawReason.trim() || 'আপনি কিছুক্ষণ পর আবার চেষ্টা করুন ধন্যবাদ';
                  const penalty = Math.max(0, Number(rejectTurnoverPenalty) || 0);
                  updateWithdrawStatus(rejectWithdrawModal.id, 'rejected', reason, penalty > 0 ? penalty : undefined, {
                    skipAutoRefund: true
                  });
                  setRejectWithdrawModal(null);
                }}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 15. REJECT DEPOSIT WITH REASON MODAL */}
      {rejectDepositModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-rose-600">REJECT DEPOSIT</h3>
              <button
                type="button"
                onClick={() => setRejectDepositModal(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-700 space-y-1">
              <div>
                User: <strong className="text-slate-900">{rejectDepositModal.userPhone}</strong>
              </div>
              <div>
                Amount:{' '}
                <strong className="font-mono text-rose-600">
                  {rejectDepositModal.usdAmount
                    ? `$${rejectDepositModal.usdAmount} USDT (৳${rejectDepositModal.amount.toFixed(2)})`
                    : `৳${rejectDepositModal.amount.toFixed(2)}`}
                </strong>
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-1.5 uppercase">
                Rejection Reason (Shown to User)
              </label>
              <textarea
                rows={3}
                value={rejectDepositReason}
                onChange={(e) => setRejectDepositReason(e.target.value)}
                placeholder="Write clear reason why deposit was rejected..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-rose-400"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRejectDepositModal(null)}
                className="py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const reason = rejectDepositReason.trim() || 'Rejected by Administrator';
                  rejectDeposit(rejectDepositModal.id, reason);
                  setRejectDepositModal(null);
                }}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 16. REJECT USDT BIND REQUEST MODAL */}
      {usdtRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-rose-600">REJECT USDT BIND REQUEST</h3>
              <button
                type="button"
                onClick={() => setUsdtRejectModal(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-700 space-y-1">
              <div>Game ID: <strong className="font-mono">{usdtRejectModal.gameId}</strong></div>
              <div className="font-mono text-[11px] break-all text-slate-600">{usdtRejectModal.usdtAddress}</div>
            </div>
            <textarea
              rows={3}
              value={usdtRejectReason}
              onChange={(e) => setUsdtRejectReason(e.target.value)}
              placeholder="Write rejection reason shown to user..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUsdtRejectModal(null)}
                className="py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await reviewUsdtBindRequest(
                    usdtRejectModal.id,
                    'reject',
                    usdtRejectReason.trim() || 'Rejected by Administrator'
                  );
                  setUsdtRejectModal(null);
                }}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 16B. REJECT E-WALLET MODIFY REQUEST MODAL */}
      {ewalletRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-rose-600">REJECT E-WALLET MODIFY REQUEST</h3>
              <button
                type="button"
                onClick={() => setEwalletRejectModal(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-700 space-y-1">
              <div>UID: <strong className="font-mono">{ewalletRejectModal.uid || ewalletRejectModal.userId}</strong></div>
              <div className="font-mono text-[11px] text-slate-600">
                {ewalletRejectModal.oldWalletType} ({ewalletRejectModal.oldWalletNo}) → {ewalletRejectModal.newWalletType} ({ewalletRejectModal.newWalletNo})
              </div>
            </div>
            <textarea
              rows={3}
              value={ewalletRejectReason}
              onChange={(e) => setEwalletRejectReason(e.target.value)}
              placeholder="Write rejection reason shown to user..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEwalletRejectModal(null)}
                className="py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await reviewEwalletModifyRequest(
                    ewalletRejectModal.id,
                    'reject',
                    ewalletRejectReason.trim() || 'Rejected by Administrator'
                  );
                  setEwalletRejectModal(null);
                }}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 16B. SAME-IP SHARED ACCOUNTS MODAL */}
      {sameIpModalGroup && (
        <div
          onClick={() => setSameIpModalGroup(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
          >
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <div>
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-amber-600" />
                  <span>All Accounts on IP: <span className="font-mono text-cyan-800">{sameIpModalGroup.ip}</span></span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {sameIpModalGroup.users.length} account(s) linked to this IP address
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSameIpModalGroup(null)}
                className="p-1.5 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {sameIpModalGroup.users.map((cu: any) => {
                const full = realUsers.find((u) => u.id === cu.id || (cu.uid && u.uid === cu.uid));
                const depAudit = full ? userDepositAuditMap.get(full.id) : undefined;
                const roleLabel = full ? getDisplayRole(full) : 'USER';
                const isBanned = full ? Boolean(full.isBanned) : Boolean(cu.isBanned);
                return (
                  <div
                    key={cu.id || cu.uid}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 font-black text-slate-900">
                        <span className="font-mono text-cyan-800">UID: {full?.uid || cu.uid || cu.id}</span>
                        <span>· {full?.nickname || cu.nickname || 'Member'}</span>
                        <span className="px-1.5 py-0.2 rounded bg-white border border-slate-200 text-[9px] font-black text-slate-600">
                          {roleLabel}
                        </span>
                        {isBanned && (
                          <span className="px-1.5 py-0.2 rounded bg-rose-600 text-white text-[9px] font-black">
                            BANNED
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-600">
                        Number: {full?.phone || cu.phone || '—'} · Bal: ৳{Number(full?.balance ?? cu.balance ?? 0).toFixed(2)}
                      </div>
                      {depAudit && (
                        <div className="text-[10px] font-mono text-emerald-700">
                          Today Dep: ৳{depAudit.todayDepositAmount.toLocaleString()} · Last Dep: ৳{depAudit.lastDepositAmount.toLocaleString()} ({depAudit.lastDepositTime})
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSameIpModalGroup(null);
                          handleInspectSecurityUser(full || cu);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[11px] font-black"
                      >
                        Inspect ID
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              {sameIpModalGroup.users.length >= 2 ? (
                <button
                  type="button"
                  onClick={() => {
                    const ip = sameIpModalGroup.ip;
                    const list = sameIpModalGroup.users;
                    setSameIpModalGroup(null);
                    handleBanAllOnIp(ip, list);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Ban All {sameIpModalGroup.users.length} IDs on IP</span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-500 font-semibold">Single account on this IP</span>
              )}
              <button
                type="button"
                onClick={() => setSameIpModalGroup(null)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 17. ZOOMABLE LIGHTBOX FOR SUBMITTED USDT / ID IMAGES */}
      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setZoomImageUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomImageUrl}
            alt="Zoomed Verification Document"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-2xl border border-white/20 object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
