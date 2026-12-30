import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { getDepositBonusForBdt, getDepositBonusTurnover, BONUS_TURNOVER_MULTIPLIER } from '../utils/depositBonus';
import {
  User,
  ReferralMember,
  Transaction,
  DepositRequest,
  WinGoBet,
  WinGoResult,
  WinGoMode,
  WinGoMarketState,
  Candle,
  BinaryOptionBet,
  AttendanceDay,
  AdminSettings,
  Language,
  WinGoPopupResult,
  AviatorBet,
  AppNotification,
  WithdrawRequest,
  GameItem,
  BroadcastNotice,
  BinaryMarketQuote,
  SupportMessage,
  K3Mode,
  D5Mode,
  K3Result,
  K3Bet,
  D5Result,
  D5Bet,
  AdminAccessLog,
  MarketPoolEntry,
  CrashPoolState,
  CoinFlipBet,
  EwiWingoMode,
  EwiWingoBet,
  GlobalLotteryBet,
  ActiveAdminSession,
  LudoRoomMode,
  LudoBetRecord,
  SportsMatch,
  SportsBet,
  SupportTicket,
  SupportCategory,
  UsdtBindRequest,
  EwalletModifyRequest,
  TradeCurrency
} from '../types';
import {
  buildLotteryOrderNumber,
  formatFullOrderTimestamp
} from '../components/LotteryTradeDetailCard';
import { getClientDeviceName } from '../utils/deviceInfo';
import confetti from 'canvas-confetti';
import {
  checkBoundWalletInFirebase,
  saveBoundWalletInFirebase,
  deleteBoundWalletInFirebase,
  subscribeAppSettingsInFirebase,
  saveAppSettingsToFirebase,
  getAppSettingsFromFirebase,
  subscribeUsersInFirebase,
  saveUserToFirebase,
  updateUserInFirebase,
  deleteUserFromFirebase,
  fetchAllUsersFromFirebase,
  findUserByInviteCodeInFirebase,
  subscribeDepositsInFirebase,
  saveDepositToFirebase,
  updateDepositInFirebase,
  subscribeWithdrawsInFirebase,
  saveWithdrawToFirebase,
  updateWithdrawInFirebase,
  subscribeSupportMessagesInFirebase,
  saveSupportMessageToFirebase,
  subscribeSupportTicketsInFirebase,
  saveSupportTicketToFirebase,
  updateSupportTicketInFirebase,
  savePasswordRequestToFirebase,
  subscribeWingoBetsInFirebase,
  saveWingoBetToFirebase,
  subscribeTransactionsInFirebase,
  saveTransactionToFirebase,
  subscribeNotificationsInFirebase,
  saveNotificationToFirebase,
  subscribeAdminAccessLogsInFirebase,
  saveAdminAccessLogToFirebase,
  subscribeMarketPoolsInFirebase,
  saveMarketPoolInFirebase,
  subscribeReferralsInFirebase,
  saveReferralToFirebase,
  subscribeCrashStateInFirebase,
  saveCrashStateToFirebase,
  subscribeSportsBetsInFirebase,
  saveSportsBetToFirebase,
  subscribeUsdtBindRequestsInFirebase,
  saveUsdtBindRequestToFirebase,
  subscribeEwalletModifyRequestsInFirebase,
  saveEwalletModifyRequestToFirebase,
  compactWingoHistoryItems,
  getKnownWingoHeadPeriodInFirebase,
  getWingoHistoryFromFirebase,
  saveWingoHistoryToFirebase,
  subscribeWingoHistoryInFirebase
} from '../lib/firebase';
import { BINARY_MARKETS, BINARY_MARKET_MAP } from '../constants/markets';
import { VIP_TIERS } from '../constants/vipTiers';
import {
  computeDailyIssueInfo,
  fetchLotteryHistory,
  nextIssueFromLatest
} from '../utils/lotteryApi';
import {
  evaluateCrash30Cap,
  evaluatePoolControl,
  getDateKeyWithOffset,
  getEwiWingoNumberMeta,
  getEwiWingoPeriodInfo,
  getSyncedBinarySnapshot,
  getSyncedWinGoNumber,
  subtractPeriodString
} from '../utils/syncedMarkets';
import {
  BD_PHONE_RULE_MSG,
  apiUrl,
  isValidBdFullPhone
} from '../utils/phoneAndApi';
import {
  ENERGY_RANK_BONUS_PCT,
  computeLocalEnergyPanel,
  computeUserRoundEnergy
} from '../utils/energyBoost';

export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
export const PASSWORD_RULE_MSG = 'The password must be at least 8 digits and must contain letters + numbers';

export const ATTENDANCE_TIERS = [
  { day: 1, requiredDeposit: 200, amount: 4 },
  { day: 2, requiredDeposit: 1000, amount: 20 },
  { day: 3, requiredDeposit: 3000, amount: 65 },
  { day: 4, requiredDeposit: 8000, amount: 180 },
  { day: 5, requiredDeposit: 20000, amount: 450 },
  { day: 6, requiredDeposit: 80000, amount: 2200 },
  { day: 7, requiredDeposit: 200000, amount: 6000 },
];

export const getLocalDateStr = (d: Date = new Date(), offsetMinutes?: number): string => {
  if (typeof offsetMinutes === 'number') {
    return getDateKeyWithOffset(d.getTime(), offsetMinutes);
  }
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

interface AppContextType {
  user: User;
  allUsers: User[];
  referrals: ReferralMember[];
  transactions: Transaction[];
  depositRequests: DepositRequest[];
  withdrawRequests: WithdrawRequest[];
  bets: WinGoBet[];
  globalWingoBets: WinGoBet[];
  globalLotteryBets: GlobalLotteryBet[];
  aviatorBets: AviatorBet[];
  syncServerDataNow: () => Promise<void>;
  applyServerUserUpdate: (patch: Partial<User>, tx?: Transaction) => void;
  historyResults: WinGoResult[];
  activeWingoMode: WinGoMode;
  setActiveWingoMode: (mode: WinGoMode) => void;
  wingoMarkets: Record<WinGoMode, WinGoMarketState>;
  wingoResultPopup: WinGoPopupResult | null;
  clearWingoResultPopup: () => void;
  currentPeriod: string;
  timeRemaining: number;
  binaryBets: BinaryOptionBet[];
  candles: Candle[];
  binaryMarkets: Record<string, BinaryMarketQuote>;
  binaryCandleSecRemaining: number;
  serverClockOffsetMs: number;
  attendance: AttendanceDay[];
  adminSettings: AdminSettings;
  language: Language;
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  toastMessage: string | null;
  activeTab: string;
  isNavigating: boolean;
  isAdminLoggedIn: boolean;
  invitationParam: string;
  binaryPrice: number;
  showInstallModal: boolean;
  setShowInstallModal: (open: boolean) => void;
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  isNotificationOpen: boolean;
  setIsNotificationOpen: (open: boolean) => void;
  markNotificationsRead: () => void;
  clearNotifications: () => void;
  syncWingoFromApi: (mode?: WinGoMode) => Promise<void>;
  wingoApiStatus: Record<WinGoMode, 'live' | 'syncing' | 'fallback'>;
  wingoLastSyncTime: string | null;
  supportMessages: SupportMessage[];
  supportTickets: SupportTicket[];
  sendSupportMessage: (payload: {
    userId: string;
    userUid?: string;
    userNickname?: string;
    userPhone?: string;
    sender: 'user' | 'admin';
    repliedByRole?: 'admin' | 'mentor';
    repliedByName?: string;
    channel?: 'support' | 'agent_line' | 'mentor_chat';
    category?: SupportCategory;
    text: string;
    imageUrl?: string;
    suppressAutoReply?: boolean;
  }) => Promise<void>;
  submitSupportTicket: (payload: {
    topic: SupportTicket['topic'];
    trxId?: string;
    orderId?: string;
    amount?: string;
    message: string;
    receiptImage?: string;
  }) => Promise<{ success: boolean; message: string; ticket?: SupportTicket }>;
  updateSupportTicketStatus: (
    id: string,
    status: SupportTicket['status'],
    adminReply?: string,
    repliedBy?: string
  ) => Promise<void>;
  historyFilterTab: 'all' | 'deposit' | 'withdraw' | 'rebate' | 'gift' | 'lottery_win';
  setHistoryFilterTab: (tab: 'all' | 'deposit' | 'withdraw' | 'rebate' | 'gift' | 'lottery_win') => void;
  firstDepositModalOpen: boolean;
  setFirstDepositModalOpen: (open: boolean) => void;
  claimExtraFirstDepositBonus: (tierDeposit: number, bonusAmount: number) => { success: boolean; message: string };
  k3Bets: K3Bet[];
  placeK3Bet: (
    mode: K3Mode,
    periodNumber: string,
    betType: string,
    selection: string,
    amount: number,
    multiplier: number,
    payoutRate: number
  ) => { success: boolean; message: string };
  settleK3Round: (mode: K3Mode, periodNumber: string, dice: [number, number, number]) => void;
  d5Bets: D5Bet[];
  placeD5Bet: (
    mode: D5Mode,
    periodNumber: string,
    position: 'A' | 'B' | 'C' | 'D' | 'E' | 'SUM',
    betType: 'size' | 'parity' | 'digit',
    selection: string,
    amount: number,
    multiplier: number,
    payoutRate: number
  ) => { success: boolean; message: string };
  settleD5Round: (mode: D5Mode, periodNumber: string, digits: [number, number, number, number, number]) => void;
  ewiWingoBets: EwiWingoBet[];
  placeEwiWingoBet: (
    mode: EwiWingoMode,
    periodNumber: string,
    type: 'color' | 'number' | 'size',
    value: string | number,
    amount: number,
    multiplier: number
  ) => { success: boolean; message: string };
  settleEwiWingoRound: (mode: EwiWingoMode, periodNumber: string, resolvedNumber: number) => void;
  popLotteryQueue: (game: 'ewi_wingo' | 'k3' | 'd5', mode: string) => void;
  setActiveTab: (tab: string, customHash?: string) => void;
  goBack: (fallbackTab?: string) => void;
  setLanguage: (lang: Language) => void;
  showToast: (msg: string) => void;
  login: (phoneOrEmail: string, pass: string, remember: boolean) => Promise<{ success: boolean; message: string }>;
  register: (phoneOrEmail: string, pass: string, inviteCode?: string) => Promise<{ success: boolean; message: string }>;
  logout: () => void;
  adminLogin: (phone: string, pass: string, forceTakeover?: boolean) => Promise<{ success: boolean; message: string; requires2FA?: boolean; sessionConflict?: ActiveAdminSession }>;
  verifyAdmin2FA: (phone: string, pass: string, code: string) => Promise<{ success: boolean; message: string }>;
  adminLogout: () => void;
  visitorIpInfo: { ip: string; deviceName: string; isBannedIp: boolean; isAdminIpAllowed: boolean };
  banIpGlobally: (ip: string) => Promise<void>;
  unbanIpGlobally: (ip: string) => Promise<void>;
  kickAdminSession: () => Promise<void>;
  ludoBets: LudoBetRecord[];
  placeLudoBet: (stake: number, mode: 'online_2p' | 'online_4p' | LudoRoomMode) => { success: boolean; message: string };
  settleLudoMatch: (
    winAmount: number,
    mode: 'online_2p' | 'online_4p' | LudoRoomMode,
    detail: string,
    stake: number,
    isRefund?: boolean
  ) => void;
  claimBettingRebate: (category?: string) => { success: boolean; amount: number; message: string };
  sportsMatches: SportsMatch[];
  sportsBets: SportsBet[];
  placeSportsBet: (matchId: string, selectedTeam: 'teamA' | 'teamB', amount: number) => Promise<{ success: boolean; message: string }>;
  upsertSportsMatch: (match: Partial<SportsMatch> & { sport: 'cricket' | 'football'; teamA: string; teamB: string }) => Promise<void>;
  settleSportsMatch: (matchId: string, winner: 'teamA' | 'teamB') => Promise<void>;
  adminAccessLogs: AdminAccessLog[];
  logAdminAccessEntry: (
    action: AdminAccessLog['action'],
    phoneAttempt?: string,
    sessionId?: string
  ) => Promise<void>;
  heartbeatAdminAccess: (sessionId: string) => Promise<void>;
  updateAdminSettings: (settings: Partial<AdminSettings>) => void;
  updateNickname: (name: string) => void;
  changeLoginPassword: (currentPassword: string, newPassword: string) => { success: boolean; message: string };
  updateUserAvatar: (avatarDataUrl: string) => void;
  bindWallet: (
    type: 'bKash' | 'Nagad' | 'Rocket' | 'Upay',
    number: string,
    loginPassword?: string,
    accountName?: string
  ) => Promise<{ success: boolean; message: string }>;
  bindUsdtAddress: (address: string, network?: string) => Promise<{ success: boolean; message: string }>;
  usdtBindRequests: UsdtBindRequest[];
  submitUsdtBindRequest: (payload: {
    gameUid: string;
    usdtAddress: string;
    addressScreenshot: string;
    idFrontImage: string;
    idBackImage: string;
    network?: string;
  }) => Promise<{ success: boolean; message: string; request?: UsdtBindRequest }>;
  reviewUsdtBindRequest: (
    requestId: string,
    action: 'approve' | 'reject',
    rejectionReason?: string
  ) => Promise<{ success: boolean; message: string }>;
  verifyUserGmail: (gmail: string) => Promise<{ success: boolean; message: string; user?: User }>;
  switchTradeCurrency: (targetCurrency: TradeCurrency) => Promise<{ success: boolean; message: string }>;
  ewalletModifyRequests: EwalletModifyRequest[];
  submitEwalletModifyRequest: (payload: {
    modificationCategory: string;
    oldWalletType: string;
    oldBeneficiaryName: string;
    oldWalletNo: string;
    newWalletType: string;
    newBeneficiaryName: string;
    newWalletNo: string;
    identityCardImage: string;
    oldWalletImg1: string;
    oldWalletImg2?: string;
    newWalletImg: string;
  }) => Promise<{ success: boolean; message: string; request?: EwalletModifyRequest }>;
  reviewEwalletModifyRequest: (
    requestId: string,
    action: 'approve' | 'reject',
    rejectionReason?: string
  ) => Promise<{ success: boolean; message: string }>;
  resetAllMembers: () => Promise<{ success: boolean; message: string }>;
  submitDepositRequest: (
    amount: number,
    method: 'bKash' | 'Nagad' | 'USDT',
    channel: string,
    senderNumber: string,
    trxId: string,
    extra?: { usdAmount?: number; gatewayId?: string; gatewayName?: string }
  ) => { success: boolean; message: string };
  initiateEwiPayDeposit: (
    amount: number,
    method: 'bKash' | 'Nagad' | 'USDT',
    channel: string,
    senderNumber?: string,
    usdAmountOverride?: number
  ) => Promise<{ success: boolean; message: string; checkoutUrl?: string; depositId?: string }>;
  initiateChannelDeposit: (params: {
    gatewayId?: string;
    amount: number;
    method: 'bKash' | 'Nagad' | 'USDT';
    channel: string;
    senderNumber?: string;
    usdAmountOverride?: number;
    trxId?: string;
    binancePayId?: string;
  }) => Promise<{
    success: boolean;
    message: string;
    checkoutUrl?: string;
    depositId?: string;
    orderId?: string;
    autoCompleted?: boolean;
  }>;
  verifyChannelDeposit: (orderId: string) => Promise<{ status: string; autoCompleted?: boolean }>;
  syncEwiPayTransactions: () => Promise<any[]>;
  approveDeposit: (requestId: string) => void;
  markDepositProcessing: (requestId: string) => void;
  rejectDeposit: (requestId: string, note?: string) => void;
  claimDepositBonus: () => { success: boolean; message: string };
  withdraw: (
    amount: number,
    method: 'bKash' | 'Nagad' | 'Rocket' | 'Upay' | 'USDT',
    loginPass?: string,
    opts?: { accountNumber?: string; accountName?: string; usdAmount?: number; network?: string; channel?: string }
  ) => { success: boolean; message: string };
  transferSafe: (amount: number, direction: 'in' | 'out') => { success: boolean; message: string };
  claimGiftCode: (code: string) => Promise<{ success: boolean; message: string; pendingDeposit?: boolean }>;
  claimAttendanceReward: (day: number) => { success: boolean; message: string };
  claimVipReward: (level: number, type: 'levelUp' | 'monthly', amount: number) => { success: boolean; message: string };
  placeBet: (mode: WinGoMode, type: 'color' | 'number' | 'size', value: string | number, amount: number, multiplier: number) => { success: boolean; message: string };
  placeEnergyBoostBatch: (
    mode: WinGoMode,
    numbers: number[],
    unit: number,
    quantity: number
  ) => { success: boolean; message: string; placedCount: number };
  placeBinaryTrade: (asset: string, direction: 'UP' | 'DOWN', amount: number, durationSeconds: number, entryPriceOverride?: number) => { success: boolean; message: string };
  placeAviatorBet: (roundId: string, amount: number, autoCashout?: number) => { success: boolean; message: string; betId?: string };
  cashOutAviatorBet: (betId: string, multiplier: number) => { success: boolean; winAmount: number };
  loseAviatorBet: (betId: string) => void;
  crashPoolStates: Record<'aviator' | 'luckyjet' | 'plane', CrashPoolState | null>;
  placeCrashBet: (game: 'aviator' | 'luckyjet' | 'plane', roundId: string, amount: number, autoCashout?: number, slot?: 1 | 2 | 3) => Promise<{ success: boolean; message: string; betId?: string; crashed?: boolean; crashPoint?: number }>;
  cancelCrashBet: (game: 'aviator' | 'luckyjet' | 'plane', betId: string) => Promise<{ success: boolean; message: string }>;
  cashOutCrashBet: (game: 'aviator' | 'luckyjet' | 'plane', betId: string, multiplier: number) => Promise<{ success: boolean; winAmount: number; crashed?: boolean; crashPoint?: number }>;
  claimWinGoStreakBonus: () => { success: boolean; message: string };
  claimWinGoSixStepRefund: () => { success: boolean; message: string };
  placeMinesBet: (amount: number, minesCount: number) => { success: boolean; message: string };
  cashOutMinesWin: (betAmount: number, winAmount: number, multiplier: number, minesCount: number) => { success: boolean; winAmount: number };
  incrementMinesRoundSeq: () => void;
  coinFlipBets: CoinFlipBet[];
  placeCoinFlipBet: (periodNumber: string, side: 'GOLD' | 'SILVER', amount: number) => { success: boolean; message: string; betId?: string };
  settleCoinFlipRound: (periodNumber: string, resultSide: 'GOLD' | 'SILVER') => void;
  marketPools: Record<string, MarketPoolEntry>;
  recordMarketPoolBet: (game: 'ewi_wingo' | 'k3' | 'd5' | 'mines' | 'binary' | 'coinflip', mode: string, period: string, selection: string, amount: number) => void;
  claimAgentSalary: (tierMembers: number, salaryAmount: number) => { success: boolean; message: string };
  claimActivityAward: (missionKey: string, targetBet: number, rewardAmount: number, isDaily: boolean) => { success: boolean; message: string };
  getInviteLink: () => string;
  copyInviteLink: () => void;
  copyInviteCode: () => void;
  setUserTurnover: (userId: string, requiredTurnover: number) => void;
  toggleUserBan: (userId: string, reason?: string) => void;
  toggleUserLock: (userId: string, forceLock?: boolean, reason?: string) => void;
  refreshUserLockStatus: () => Promise<boolean>;
  reportPlaySession: (gameName: string, force?: boolean) => Promise<boolean>;
  adminModifyUserBalance: (userId: string, action: 'add' | 'deduct' | 'set', amount: number, reason?: string, opts?: { locked?: boolean; turnover?: number }) => { success: boolean; message: string };
  holdUserBalance: (userId: string, amount?: number, reason?: string) => { success: boolean; message: string };
  releaseLockedBalance: (userId: string, amount?: number, addTurnover?: number) => { success: boolean; message: string };
  adminUpdateUserRole: (userId: string, role: 'USER' | 'AGENT' | 'LEADER' | 'VIP' | 'ADMIN') => void;
  adminToggleUserMentor: (userId: string, enable: boolean) => void;
  adminDeleteUser: (userId: string) => void;
  adminSendUserNotice: (userId: string, message: string) => void;
  updateWithdrawStatus: (
    id: string,
    status: 'processing' | 'completed' | 'rejected',
    note?: string,
    turnoverPenalty?: number,
    meta?: {
      payoutTrxId?: string;
      userMessage?: string;
      rejectionReason?: string;
      ewiPayWithdrawId?: string;
      skipAutoRefund?: boolean;
    }
  ) => void;
  urgeWithdrawOrder: (id: string) => Promise<{ success: boolean; message: string }>;
  adjustRejectedWithdrawBalance: (
    id: string,
    action: 'add' | 'deduct'
  ) => Promise<{ success: boolean; message?: string; appliedDelta?: number }>;
  sendBroadcastNotice: (title: string, message: string, target: 'all' | 'vip' | 'active') => void;
  deleteBroadcastNotice: (id: string) => void;
  requestPasswordRecovery: (phone: string, note?: string) => Promise<{ success: boolean; message: string }>;
  banNotice: string | null;
  clearBanNotice: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const INITIAL_GUEST_USER: User = {
  id: '',
  uid: '',
  phone: '',
  email: '',
  nickname: '',
  avatar: '',
  balance: 0.00,
  safeBalance: 0.00,
  lockedBalance: 0.00,
  vipLevel: 0,
  exp: 0,
  totalDeposited: 0,
  inviteCode: '',
  lastLogin: '',
  isLoggedIn: false,
  turnoverRequired: 0,
  turnoverCompleted: 0,
  hasClaimedDepositBonus: false,
  illegalBetCount: 0,
  claimedVipBonuses: {},
  vipMonthlyLastClaim: {}
};

export const INITIAL_USER = INITIAL_GUEST_USER;

export const DEFAULT_GAMES: GameItem[] = [
  {
    id: 'game_wingo_30s',
    slug: 'wingo-30s',
    title: 'Win Go 30s',
    imageUrl: '',
    category: 'Lottery',
    badge: 'HOT',
    price: '9X',
    sortOrder: 1,
    active: true,
    featured: true,
    targetTab: 'wingo',
    htmlCode: '<!-- Deshi Win Official WinGo 30s Engine -->\n<div class="ewi-game" data-mode="30s">WinGo 30s Live</div>'
  },
  {
    id: 'game_wingo_1m',
    slug: 'wingo-1m',
    title: 'Win Go 1 Min',
    imageUrl: '',
    category: 'Lottery',
    badge: 'LIVE',
    price: '9X',
    sortOrder: 2,
    active: true,
    featured: false,
    targetTab: 'wingo',
    htmlCode: '<!-- Deshi Win Official WinGo 1m Engine -->\n<div class="ewi-game" data-mode="1m">WinGo 1m Live</div>'
  },
  {
    id: 'game_wingo_3m',
    slug: 'wingo-3m',
    title: 'Win Go 3 Min',
    imageUrl: '',
    category: 'Lottery',
    badge: '9X',
    price: '9X',
    sortOrder: 3,
    active: true,
    featured: false,
    targetTab: 'wingo',
    htmlCode: '<!-- Deshi Win Official WinGo 3m Engine -->\n<div class="ewi-game" data-mode="3m">WinGo 3m Live</div>'
  },
  {
    id: 'game_wingo_5m',
    slug: 'wingo-5m',
    title: 'Win Go 5 Min',
    imageUrl: '',
    category: 'Lottery',
    badge: '9X',
    price: '9X',
    sortOrder: 4,
    active: true,
    featured: false,
    targetTab: 'wingo',
    htmlCode: '<!-- Deshi Win Official WinGo 5m Engine -->\n<div class="ewi-game" data-mode="5m">WinGo 5m Live</div>'
  },
  {
    id: 'game_aviator',
    slug: 'aviator-plane',
    title: 'Aviator Plane',
    imageUrl: '',
    category: 'Slots',
    badge: '10000X',
    price: '10000X',
    sortOrder: 5,
    active: true,
    featured: true,
    targetTab: 'aviator',
    htmlCode: '<!-- Deshi Win Aviator Crash Engine -->\n<div class="ewi-game" data-game="aviator">Aviator Plane Crash</div>'
  },
  {
    id: 'game_plane',
    slug: 'plane',
    title: 'PLANE',
    imageUrl: '',
    category: 'Casino',
    badge: '20000X',
    price: '20000X',
    sortOrder: 6.1,
    active: true,
    featured: true,
    targetTab: 'plane',
    htmlCode: '<!-- Deshi Win PLANE Biplane Crash Engine -->\n<div class="ewi-game" data-game="plane">PLANE Aviation Crash</div>'
  },
  {
    id: 'game_ludo',
    slug: 'ewi-ludo',
    title: 'Deshi Ludo',
    imageUrl: '',
    category: 'Casino',
    badge: '1.9X',
    price: '1.9X',
    sortOrder: 6.3,
    active: true,
    featured: true,
    targetTab: 'ludo',
    htmlCode: '<!-- Deshi Win Multiplayer & Match Ludo -->\n<div class="ewi-game" data-game="ludo">Deshi Ludo Live</div>'
  },
  {
    id: 'game_sports',
    slug: 'live-sports',
    title: 'Live Cricket & Football',
    imageUrl: '',
    category: 'Casino',
    badge: 'LIVE',
    price: '1.90X',
    sortOrder: 6.4,
    active: true,
    featured: true,
    targetTab: 'sports',
    htmlCode: '<!-- Deshi Win Live Cricket & Football Team Betting -->\n<div class="ewi-game" data-game="sports">Live Sports</div>'
  },
  {
    id: 'game_binary',
    slug: 'binary-market',
    title: 'Binary Market',
    imageUrl: '',
    category: 'Trading',
    badge: '90%',
    price: '90%',
    sortOrder: 6,
    active: true,
    featured: true,
    targetTab: 'binary',
    htmlCode: '<!-- Deshi Win Binary Market Engine -->\n<div class="ewi-game" data-game="binary">Binary Trading Live</div>'
  },
  {
    id: 'game_mines',
    slug: 'mines-777',
    title: 'Mines 777',
    imageUrl: '/assets/aistudio/image_9134a507.png',
    category: 'Slots',
    badge: '',
    price: '24X+',
    sortOrder: 7,
    active: true,
    featured: true,
    targetTab: 'mines',
    htmlCode: '<!-- Deshi Win Mines Treasure Engine -->\n<div class="ewi-game" data-game="mines">Mines 777 Live</div>'
  },
  {
    id: 'game_k3',
    slug: 'k3-lottery',
    title: 'Deshi K3',
    imageUrl: '',
    category: 'Lottery',
    badge: '207X',
    price: '207X',
    sortOrder: 8,
    active: true,
    featured: true,
    targetTab: 'k3',
    htmlCode: '<!-- Deshi Win K3 Dice Lottery Engine -->\n<div class="ewi-game" data-game="k3">Deshi K3 Dice Live</div>'
  },
  {
    id: 'game_5d',
    slug: '5d-lottery',
    title: 'Deshi 5D',
    imageUrl: '',
    category: 'Lottery',
    badge: '9X',
    price: '9X',
    sortOrder: 9,
    active: true,
    featured: true,
    targetTab: '5d',
    htmlCode: '<!-- Deshi Win 5D Number Lottery Engine -->\n<div class="ewi-game" data-game="5d">Deshi 5D Lottery Live</div>'
  },
  {
    id: 'game_luckyjet',
    slug: 'lucky-jet',
    title: 'Lucky Jet',
    imageUrl: '',
    category: 'Slots',
    badge: '10000X',
    price: '10000X',
    sortOrder: 10,
    active: true,
    featured: true,
    targetTab: 'luckyjet',
    htmlCode: '<!-- Deshi Win Lucky Jet Crash Engine -->\n<div class="ewi-game" data-game="luckyjet">Lucky Jet Live</div>'
  },
  {
    id: 'game_coinflip',
    slug: 'coin-flip',
    title: 'Coin Flip',
    imageUrl: '/assets/aistudio/image_117e1039.png',
    category: 'Slots',
    badge: 'LIVE',
    price: 'GOLD/SILVER',
    sortOrder: 11,
    active: true,
    featured: true,
    targetTab: 'coinflip',
    htmlCode: '<!-- Deshi Win Coin Flip Engine -->\n<div class="ewi-game" data-game="coinflip">Coin Flip Gold/Silver</div>'
  },
  {
    id: 'game_gold_market',
    slug: 'gold-market',
    title: 'Gold Market',
    imageUrl: '/assets/media/image_2c2d654f.png',
    category: 'Trading',
    badge: 'XAU/USD',
    price: '90%',
    sortOrder: 12,
    active: true,
    featured: true,
    targetTab: 'gold-market',
    htmlCode: '<!-- Deshi Win Gold Spot XAU/USD Trading -->\n<div class="ewi-game" data-game="gold-market" data-asset="XAU/USD">Gold Market Live</div>'
  },
  {
    id: 'game_ewi_wingo',
    slug: 'ewi-wingo',
    title: 'Deshi WinGo',
    imageUrl: '',
    category: 'Lottery',
    badge: '15S+',
    price: 'LIVE',
    sortOrder: 4.5,
    active: true,
    featured: true,
    targetTab: 'ewi-wingo',
    htmlCode: '<!-- Deshi WinGo 15s-3m Engine -->\n<div class="ewi-game" data-game="ewi-wingo">Deshi WinGo Live</div>'
  },
  {
    id: 'game_caishen_fishing',
    slug: 'cai-shen-fishing',
    title: 'CAI SHEN FISHING',
    imageUrl: '',
    category: 'Slots',
    badge: 'MAINT',
    price: '1000X',
    sortOrder: 13,
    active: true,
    featured: true,
    maintenance: true,
    targetTab: 'caishen-fishing',
    htmlCode: '<!-- Deshi Win Cai Shen Fishing Showcase -->\n<div class="ewi-game" data-game="caishen-fishing">CAI SHEN FISHING</div>'
  },
  {
    id: 'game_super_ace',
    slug: 'super-ace',
    title: 'SUPER ACE',
    imageUrl: '',
    category: 'Slots',
    badge: 'MAINT',
    price: '1500X',
    sortOrder: 14,
    active: true,
    featured: true,
    maintenance: true,
    targetTab: 'super-ace',
    htmlCode: '<!-- Deshi Win Super Ace Showcase -->\n<div class="ewi-game" data-game="super-ace">SUPER ACE</div>'
  },
  {
    id: 'game_pubg_1min',
    slug: 'pubg-1min',
    title: 'PUBG 1MIN',
    imageUrl: '',
    category: 'Slots',
    badge: 'MAINT',
    price: '1.95X',
    sortOrder: 15,
    active: true,
    featured: true,
    maintenance: true,
    targetTab: 'pubg-1min',
    htmlCode: '<!-- Deshi Win PUBG 1MIN Showcase -->\n<div class="ewi-game" data-game="pubg-1min">PUBG 1MIN</div>'
  },
  {
    id: 'game_chicken_road_2',
    slug: 'chicken-road-2',
    title: 'CHICKEN ROAD 2',
    imageUrl: '',
    category: 'Slots',
    badge: 'MAINT',
    price: '500X',
    sortOrder: 16,
    active: true,
    featured: true,
    maintenance: true,
    targetTab: 'chicken-road-2',
    htmlCode: '<!-- Deshi Win Chicken Road 2 Showcase -->\n<div class="ewi-game" data-game="chicken-road-2">CHICKEN ROAD 2</div>'
  }
];

export const isAdminPhoneOwner = (u?: Partial<User> | null): boolean => {
  if (!u || !u.isLoggedIn) return false;
  return normalizePhone(u.phone || '') === '0199' || u.role === 'ADMIN';
};

export const canUserAccessMentorPanel = (u?: Partial<User> | null): boolean => {
  if (!u || !u.isLoggedIn) return false;
  return Boolean(u.isMentor) || isAdminPhoneOwner(u);
};

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}, timeoutMs = 10000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: init.signal || controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const REQUEST_EXPIRY_MS = 60 * 60 * 1000;

// Pure deterministic SHA-256 hex digest (works cleanly in HTTPS, HTTP LAN, and SSR)
export function sha256HexSync(ascii: string): string {
  const utf8 = unescape(encodeURIComponent(ascii));
  const words: number[] = [];
  for (let i = 0; i < utf8.length; i++) {
    words[i >> 2] |= (utf8.charCodeAt(i) & 0xff) << (24 - (i % 4) * 8);
  }
  const bitLen = utf8.length * 8;
  words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
  words[(((bitLen + 64) >> 9) << 4) + 15] = bitLen;

  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  const w = new Array<number>(64);

  for (let i = 0; i < words.length; i += 16) {
    for (let t = 0; t < 16; t++) w[t] = words[i + t] | 0;
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
      const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + w[t]) | 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + temp1) | 0;
      d = c; c = b; b = a; a = (temp1 + temp2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

function sanitizeGatewayNumber(val: unknown): string {
  const str = String(val || '').trim();
  if (!str) return '';
  const digits = str.replace(/[\s\-().]/g, '');
  const norm =
    digits.startsWith('+8800') ? '0' + digits.slice(5)
    : digits.startsWith('+880') ? '0' + digits.slice(4)
    : digits.startsWith('8800') ? '0' + digits.slice(4)
    : digits.startsWith('880') ? '0' + digits.slice(3)
    : /^1[3-9]\d{8}$/.test(digits) ? '0' + digits
    : digits;
  return norm === '01874467510' || norm === '0199' ? '' : str;
}

function sanitizeAppLogoUrl(val: unknown): string {
  const s = String(val || '').trim();
  if (!s) return '';
  const lower = s.toLowerCase();
  if (
    s.includes('image_0435eabf') ||
    (s.includes('pink') && s.includes('ewi')) ||
    lower.includes('hney') ||
    lower.includes('honey')
  ) {
    return '';
  }
  return s;
}

function sanitizeBannerListClient(list: any): AdminSettings['banners'] {
  if (!Array.isArray(list)) return DEFAULT_BANNERS;
  return list
    .map((b: any) => {
      const url = String(b?.url || '');
      const cleanTitle = String(b?.title || '')
        .replace(/Hney Win|EWI 777|EWI777/gi, 'Deshi Win')
        .replace(/\bHney\b/gi, 'Deshi');
      if (url.includes('image_06ccef65') || url.includes('welcome-200-banner')) {
        return { ...b, title: cleanTitle, url: '/assets/brand/deshi-banner-2.jpg' };
      }
      if (url.includes('image_8c5384f7') || url.includes('image_3c433c14') || url.includes('image_046bb074')) {
        return { ...b, title: cleanTitle, url: '/assets/brand/deshi-banner-1.jpg' };
      }
      if (url.includes('image_d2e764e7')) {
        return { ...b, title: cleanTitle, url: '/assets/brand/deshi-banner-3.jpg' };
      }
      return { ...b, title: cleanTitle };
    })
    .slice(0, 10);
}

function maskPhoneForAudit(phone: string): string {
  const clean = String(phone || '').trim();
  if (!clean) return '';
  const norm = normalizePhone(clean);
  if (norm === '0199' || norm === '01874467510') return 'ADM-PRIMARY';
  if (clean.length <= 5) return '***';
  return `${clean.slice(0, 3)}****${clean.slice(-2)}`;
}

export const DEFAULT_BANNERS = [
  {
    id: 'ban_ewi777_official',
    title: 'Deshi Win Official Crown Event',
    url: '/assets/brand/deshi-banner-1.jpg',
    link: '#/wingo',
    sortOrder: 1,
    active: true
  },
  {
    id: 'ban_welcome_200_bonus',
    title: 'Deshi Win Welcome Bonus up to 200%',
    url: '/assets/brand/deshi-banner-2.jpg',
    link: '#/deposit',
    sortOrder: 2,
    active: true
  },
  {
    id: 'ban_ewi777_usdt_2pct',
    title: 'Deshi Win USDT 5% Instant Bonus ($2 - $100,000)',
    url: '/assets/brand/deshi-banner-3.jpg',
    link: '#/deposit',
    sortOrder: 3,
    active: true
  }
];

const INITIAL_ADMIN_SETTINGS: AdminSettings = {
  bkashNumber: '',
  nagadNumber: '',
  rocketNumber: '',
  usdtAddress: '',
  binancePayId: '',
  firstDepositBonusAmount: 50,
  minWithdraw: 300,
  referCommissionPercent: 10,
  depositInstructions: 'Minimum deposit ৳200 (bKash/Nagad) or USDT / Binance Pay ($2–$100,000 +5% Instant Bonus).',
  membersResetEpoch: 0,
  nextWingoOutcome: 'AUTO',
  nextWingoOutcomes: {
    '30s': 'AUTO',
    '1m': 'AUTO',
    '3m': 'AUTO',
    '5m': 'AUTO'
  },
  queuedWingoOutcomes: {},
  nextEwiWingoOutcomes: { '15s': 'AUTO', '30s': 'AUTO', '1m': 'AUTO', '3m': 'AUTO' },
  queuedEwiWingoOutcomes: {},
  nextK3Outcomes: { '1m': 'AUTO', '3m': 'AUTO', '5m': 'AUTO', '10m': 'AUTO' },
  queuedK3Outcomes: {},
  nextD5Outcomes: { '1m': 'AUTO', '3m': 'AUTO', '5m': 'AUTO', '10m': 'AUTO' },
  queuedD5Outcomes: {},
  wingoSyncPath: 'wingo',
  wingoPattern: '1,2,3,4,5',
  showTopEarners: false,
  appName: 'Deshi Win',
  appLogoUrl: '',
  welcomeImageUrl: '/assets/media/image_6ac45c67.png',
  sectionToggles: {
    wingoHub: true,
    binary: true,
    slots: true,
    goldMarket: true,
    casino: true,
    ludo: true,
    featuredShowcase: true,
    liveBoard: true
  },
  supportLink: '',
  supportPhone: '',
  siteEnabled: true,
  depositEnabled: true,
  withdrawEnabled: true,
  giftCodeEnabled: true,
  registrationEnabled: true,
  maintenanceMode: false,
  timezoneOffsetMinutes: 360,
  gameControlModes: {
    ewiWingo: 'HIGH_BET_LOSS',
    k3: 'HIGH_BET_LOSS',
    d5: 'HIGH_BET_LOSS',
    mines: 'AUTO',
    binary: 'HIGH_BET_LOSS',
    coinflip: 'HIGH_BET_LOSS'
  },
  minesPattern: 'RANDOM',
  binaryNextCandleBias: 'AUTO',
  marqueeText: 'Notice: Welcome to Deshi Win online entertainment. Fast 24/7 deposits & payouts via bKash, Nagad and Binance Pay (+5% USDT Bonus).',
  popupTitle: 'Daily Recharge USDT 5% Bonus',
  popupMessage: 'Recharge via USDT (Binance Pay) today and get an instant +5% Bonus automatically on every deposit!',
  popupImageUrl: '/assets/brand/deshi-announcement-usdt-5.jpg',
  enableSystemPopup: true,
  usdtRateBdt: 120,
  pkrRateBdt: 0.43,
  banners: DEFAULT_BANNERS,
  bannersCustomized: false,
  activeGiftCodes: [],
  games: DEFAULT_GAMES,
  broadcasts: [],
  mentors: [],
  mentorLogs: [],
  bannedIps: [],
  mentorBlockedIps: [],
  paymentGateways: [],
  sportsMatches: [
    {
      id: 'sp_cr_ban_ind',
      sport: 'cricket',
      league: 'T20 International Series',
      teamA: 'Bangladesh Tigers',
      teamB: 'India Royals',
      teamAOdds: 2.15,
      teamBOdds: 1.72,
      scoreA: '148/4 (15.2)',
      scoreB: 'Yet to bat',
      statusText: '1st Innings Live',
      status: 'live',
      startTime: 'Live Now',
      updatedAt: 1700000000000
    },
    {
      id: 'sp_cr_aus_eng',
      sport: 'cricket',
      league: 'ODI Champions Clash',
      teamA: 'Australia',
      teamB: 'England',
      teamAOdds: 1.85,
      teamBOdds: 1.98,
      scoreA: '264/6 (44.0)',
      scoreB: 'Target Pending',
      statusText: 'Live Powerplay',
      status: 'live',
      startTime: 'Live Now',
      updatedAt: 1700000000000
    },
    {
      id: 'sp_cr_bpl_com_syl',
      sport: 'cricket',
      league: 'Premier T20 Cup',
      teamA: 'Comilla Victorians',
      teamB: 'Sylhet Strikers',
      teamAOdds: 1.78,
      teamBOdds: 2.08,
      scoreA: '0/0',
      scoreB: '0/0',
      statusText: 'Starts Today 19:30',
      status: 'upcoming',
      startTime: '19:30 BST',
      updatedAt: 1700000000000
    },
    {
      id: 'sp_fb_rma_fcb',
      sport: 'football',
      league: 'La Liga El Clasico',
      teamA: 'Real Madrid',
      teamB: 'FC Barcelona',
      teamAOdds: 1.92,
      teamBOdds: 1.95,
      scoreA: '2',
      scoreB: '1',
      statusText: "68' 2nd Half Live",
      status: 'live',
      startTime: 'Live Now',
      updatedAt: 1700000000000
    },
    {
      id: 'sp_fb_mci_ars',
      sport: 'football',
      league: 'English Premier League',
      teamA: 'Manchester City',
      teamB: 'Arsenal',
      teamAOdds: 1.84,
      teamBOdds: 2.05,
      scoreA: '1',
      scoreB: '1',
      statusText: "52' Live",
      status: 'live',
      startTime: 'Live Now',
      updatedAt: 1700000000000
    },
    {
      id: 'sp_fb_arg_bra',
      sport: 'football',
      league: 'International Friendly',
      teamA: 'Argentina',
      teamB: 'Brazil',
      teamAOdds: 1.88,
      teamBOdds: 1.96,
      scoreA: '0',
      scoreB: '0',
      statusText: 'Kickoff 21:00',
      status: 'upcoming',
      startTime: '21:00 BST',
      updatedAt: 1700000000000
    }
  ],
  activeAdminSession: null
};

const INITIAL_REFERRALS: ReferralMember[] = [];

const INITIAL_TRANSACTIONS: Transaction[] = [];

// Helper to calculate VIP level based on cumulative deposits (VIP 1 starts at ৳2,000 -> VIP 9 at ৳15,000,000)
export const calculateVipFromDeposit = (totalDeposited: number): number => {
  for (let i = VIP_TIERS.length - 1; i >= 0; i--) {
    if (totalDeposited >= VIP_TIERS[i].requiredDeposit) return VIP_TIERS[i].level;
  }
  return 0;
};

// Generate shared deterministic candlesticks for all 17 Binary Trading markets prior to first server poll
const buildSeedBinaryMarkets = (): Record<string, BinaryMarketQuote> => {
  return getSyncedBinarySnapshot(BINARY_MARKETS, Date.now()).markets;
};

export const PUBLIC_UNAUTH_TABS = new Set([
  'home',
  'activity',
  'promotion',
  'wallet',
  'account',
  'login',
  'register',
  'registration',
  'forgot-password',
  'privacy-&-risk',
  'live-chat',
  'pay-checkout',
  'admin',
  'mentor'
]);

const MONTHLY_VIP_MS = 30 * 24 * 60 * 60 * 1000;

// Auto-unlock VIP tier from cumulative deposits & auto-credit eligible Level-Up + Monthly Salary bonuses
export function applyAutoVipRewards(targetUser: User): {
  updatedUser: User;
  newTxs: Transaction[];
  newNotifs: AppNotification[];
  totalCredited: number;
} {
  if (!targetUser || !targetUser.id) {
    return { updatedUser: targetUser, newTxs: [], newNotifs: [], totalCredited: 0 };
  }

  const totalDep = Number(targetUser.totalDeposited) || 0;
  const computedLevel = calculateVipFromDeposit(totalDep);
  const claimed = { ...(targetUser.claimedVipBonuses || {}) };
  const monthlyLast = { ...(targetUser.vipMonthlyLastClaim || {}) };
  const now = Date.now();
  const timeStr = new Date(now).toLocaleString();

  let runningBal = Number(targetUser.balance) || 0;
  let totalCredited = 0;
  const newTxs: Transaction[] = [];
  const newNotifs: AppNotification[] = [];

  for (const tier of VIP_TIERS) {
    if (tier.level > computedLevel) break;

    const lvlKey = `levelUp_${tier.level}`;
    if (!claimed[lvlKey] && tier.levelUpBonus > 0) {
      claimed[lvlKey] = true;
      runningBal = +(runningBal + tier.levelUpBonus).toFixed(2);
      totalCredited = +(totalCredited + tier.levelUpBonus).toFixed(2);
      newTxs.unshift({
        id: `tx_${now}_viplvl_${tier.level}`,
        userId: targetUser.id,
        type: 'vip_bonus',
        title: `VIP ${tier.level} Level-Up Bonus (Auto Unlocked)`,
        detail: `Deposit ৳${tier.requiredDeposit.toLocaleString()} reached • +৳${tier.levelUpBonus.toLocaleString()} credited`,
        amount: tier.levelUpBonus,
        balanceAfter: runningBal,
        time: timeStr,
        status: 'success'
      });
      newNotifs.unshift({
        id: `notif_${now}_viplvl_${tier.level}`,
        userId: targetUser.id,
        title: `VIP ${tier.level} Unlocked!`,
        message: `৳${tier.levelUpBonus.toLocaleString()} Level-Up Bonus has been automatically added to your wallet.`,
        type: 'bonus',
        read: false,
        time: timeStr
      });
    }

    if (tier.monthlyBonus > 0) {
      const lastClaimMs = Number(monthlyLast[String(tier.level)] || 0);
      if (now - lastClaimMs >= MONTHLY_VIP_MS) {
        monthlyLast[String(tier.level)] = now;
        claimed[`monthly_${tier.level}`] = true;
        runningBal = +(runningBal + tier.monthlyBonus).toFixed(2);
        totalCredited = +(totalCredited + tier.monthlyBonus).toFixed(2);
        newTxs.unshift({
          id: `tx_${now}_vipmo_${tier.level}`,
          userId: targetUser.id,
          type: 'vip_bonus',
          title: `VIP ${tier.level} Monthly VIP Salary (Auto Credited)`,
          detail: `Monthly VIP${tier.level} salary ৳${tier.monthlyBonus.toLocaleString()} credited to wallet`,
          amount: tier.monthlyBonus,
          balanceAfter: runningBal,
          time: timeStr,
          status: 'success'
        });
        newNotifs.unshift({
          id: `notif_${now}_vipmo_${tier.level}`,
          userId: targetUser.id,
          title: `VIP ${tier.level} Monthly Salary Credited`,
          message: `৳${tier.monthlyBonus.toLocaleString()} Monthly VIP Salary has been automatically added to your wallet.`,
          type: 'bonus',
          read: false,
          time: timeStr
        });
      }
    }
  }

  const changed =
    totalCredited > 0 ||
    computedLevel !== (targetUser.vipLevel || 0) ||
    Object.keys(claimed).length !== Object.keys(targetUser.claimedVipBonuses || {}).length;

  if (!changed) {
    return { updatedUser: targetUser, newTxs: [], newNotifs: [], totalCredited: 0 };
  }

  return {
    updatedUser: {
      ...targetUser,
      vipLevel: computedLevel,
      balance: runningBal,
      claimedVipBonuses: claimed,
      vipMonthlyLastClaim: monthlyLast
    },
    newTxs,
    newNotifs,
    totalCredited
  };
}

export interface UsdtCheckoutRouteParams {
  usdAmount: number;
  uid: string;
  binanceId: string;
}

export const parseUsdtCheckoutRoute = (): UsdtCheckoutRouteParams | null => {
  if (typeof window === 'undefined') return null;
  try {
    const rawHash = (window.location.hash || '').replace(/^#+/, '').replace(/^\/+/, '').split('?')[0].replace(/\/+$/, '');
    const rawPath = (window.location.pathname || '').replace(/^\/+/, '').replace(/\/+$/, '');
    const rawTarget = window.location.hash?.startsWith('#') ? rawHash : rawPath;
    const decoded = (() => {
      try {
        return decodeURIComponent(rawTarget);
      } catch {
        return rawTarget;
      }
    })();
    const match = decoded.match(/^pay-usdt-([^/]+?)\$?\/uid-([^/]+)\/binance\/(.+)$/i);
    if (!match) return null;
    const parsedUsd = Number(String(match[1] || '').replace(/[^0-9.]/g, ''));
    return {
      usdAmount: Number.isFinite(parsedUsd) && parsedUsd > 0 ? parsedUsd : 10,
      uid: String(match[2] || '').trim(),
      binanceId: String(match[3] || '').trim()
    };
  } catch {
    return null;
  }
};

export const parsePayCheckoutRoute = (): { orderId: string } | null => {
  if (typeof window === 'undefined') return null;
  try {
    const rawHash = (window.location.hash || '').replace(/^#+/, '').replace(/^\/+/, '').split('?')[0].replace(/\/+$/, '');
    const rawPath = (window.location.pathname || '').replace(/^\/+/, '').replace(/\/+$/, '');
    const rawTarget = window.location.hash?.startsWith('#') ? rawHash : rawPath;
    const match = rawTarget.match(/^pay\/([A-Za-z0-9_-]{6,64})$/i);
    if (!match) return null;
    return { orderId: String(match[1]).trim() };
  } catch {
    return null;
  }
};

export interface ClientIpIntelPayload {
  publicIp?: string;
  isp?: string;
  country?: string;
  countryCode?: string;
  timezone?: string;
  utcOffsetMinutes?: number;
  isVpnHint?: boolean;
  vpnReasonHint?: string;
}

let cachedClientIpIntel: { ts: number; data: ClientIpIntelPayload } | null = null;
let inflightClientIpIntel: Promise<ClientIpIntelPayload> | null = null;

async function fetchJsonWithTimeout(url: string, ms = 3000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function detectClientIpIntel(forceRefresh = false): Promise<ClientIpIntelPayload> {
  if (!forceRefresh && cachedClientIpIntel && Date.now() - cachedClientIpIntel.ts < 30000) {
    return cachedClientIpIntel.data;
  }
  if (!forceRefresh && inflightClientIpIntel) {
    return inflightClientIpIntel;
  }

  inflightClientIpIntel = (async (): Promise<ClientIpIntelPayload> => {
    const vpnKwRegex =
      /\b(vpn|proxy|tor|mullvad|nordvpn|expressvpn|surfshark|proton|cyberghost|windscribe|private internet|pia|tunnelbear|hotspot shield|cloudflare|warp|digitalocean|amazon|aws|google cloud|azure|linode|vultr|hetzner|ovh|contabo|choopa|oracle|akamai|fastly|datacamp|m247|zenlayer|cogent|packethub|cdn77|hostinger|hostgator|scaleway|upcloud|kamatera|gcore|psychz|quadranet|leaseweb)\b/i;

    try {
      const d1 = await fetchJsonWithTimeout('https://ipwho.is/', 3200);
      if (d1 && d1.success !== false && d1.ip) {
        const ispStr = [d1.connection?.isp, d1.connection?.org, d1.connection?.domain].filter(Boolean).join(' / ');
        const isVpnHint =
          Boolean(d1.security?.vpn || d1.security?.proxy || d1.security?.tor || d1.security?.hosting) ||
          vpnKwRegex.test(ispStr);
        const reasons: string[] = [];
        if (d1.security?.vpn) reasons.push('VPN');
        if (d1.security?.proxy) reasons.push('Proxy');
        if (d1.security?.tor) reasons.push('Tor');
        if (d1.security?.hosting) reasons.push('Hosting/Datacenter');
        if (vpnKwRegex.test(ispStr)) reasons.push(`ISP (${ispStr.slice(0, 40)})`);
        const payload: ClientIpIntelPayload = {
          publicIp: String(d1.ip).trim(),
          isp: ispStr,
          country: String(d1.country || d1.country_code || '').trim(),
          countryCode: String(d1.country_code || '').trim(),
          timezone: String(d1.timezone?.id || '').trim(),
          utcOffsetMinutes: typeof d1.timezone?.offset === 'number' ? Math.round(d1.timezone.offset / 60) : undefined,
          isVpnHint,
          vpnReasonHint: reasons.join(', ')
        };
        cachedClientIpIntel = { ts: Date.now(), data: payload };
        return payload;
      }

      const d2 = await fetchJsonWithTimeout('https://ipapi.co/json/', 3200);
      if (d2 && d2.ip) {
        const ispStr = [d2.org, d2.asn].filter(Boolean).join(' / ');
        const isVpnHint = vpnKwRegex.test(ispStr);
        const payload: ClientIpIntelPayload = {
          publicIp: String(d2.ip).trim(),
          isp: ispStr,
          country: String(d2.country_name || d2.country_code || '').trim(),
          countryCode: String(d2.country_code || '').trim(),
          timezone: String(d2.timezone || '').trim(),
          isVpnHint,
          vpnReasonHint: isVpnHint ? `ISP (${ispStr.slice(0, 40)})` : ''
        };
        cachedClientIpIntel = { ts: Date.now(), data: payload };
        return payload;
      }

      const d3v4 = await fetchJsonWithTimeout('https://api.ipify.org?format=json', 2500);
      if (d3v4 && d3v4.ip) {
        const payload: ClientIpIntelPayload = { publicIp: String(d3v4.ip).trim() };
        cachedClientIpIntel = { ts: Date.now(), data: payload };
        return payload;
      }

      const d3 = await fetchJsonWithTimeout('https://api64.ipify.org?format=json', 2500);
      if (d3 && d3.ip) {
        const payload: ClientIpIntelPayload = { publicIp: String(d3.ip).trim() };
        cachedClientIpIntel = { ts: Date.now(), data: payload };
        return payload;
      }
    } catch {}
    return {};
  })();

  try {
    return await inflightClientIpIntel;
  } finally {
    inflightClientIpIntel = null;
  }
}

// Robust route parsing supporting /#/wallet, #/wallet, /wallet, and enforcing strict auth gate
export const resolveCurrentRoute = (isLoggedIn = true): string => {
  let resolved = 'home';
  try {
    const hash = window.location.hash || '';
    const pathname = window.location.pathname || '';

    const cleanHash = hash.replace(/^#+/, '').replace(/^\/+/, '').split('?')[0].replace(/\/+$/, '').toLowerCase();
    const cleanPath = pathname.replace(/^\/+/, '').replace(/\/+$/, '').toLowerCase();
    const hasHash = hash.startsWith('#');
    const target = hasHash ? cleanHash : cleanPath;

    if (
      cleanPath === 'mentor-ewi777-panel' ||
      cleanHash === 'mentor-ewi777-panel' ||
      target === 'mentor-ewi777-panel' ||
      cleanPath === 'mentor-ewi-panel-009' ||
      cleanHash === 'mentor-ewi-panel-009' ||
      target === 'mentor-ewi-panel-009'
    ) {
      return 'mentor';
    }
    if (cleanPath === 'admin-ewi777-panel-009' || cleanHash === 'admin-ewi777-panel-009' || target === 'admin-ewi777-panel-009') {
      return 'admin';
    }
    if (target === 'admin' || cleanPath === 'admin') {
      return isLoggedIn ? 'home' : 'login';
    }

    if (parseUsdtCheckoutRoute()) {
      resolved = 'usdt-checkout';
    } else if (parsePayCheckoutRoute()) {
      resolved = 'pay-checkout';
    } else if (!target || target === 'home') resolved = 'home';
    else if (target === 'wallet') resolved = 'wallet';
    else if (target === 'withdraw') resolved = 'withdraw';
    else if (target === 'deposit') resolved = 'deposit';
    else if (target === 'safe') resolved = 'safe';
    else if (target === 'vip') resolved = 'vip';
    else if (target === 'wingo') resolved = 'wingo';
    else if (target === 'plane') resolved = 'plane';
    else if (target === 'aviator' || target === 'aviator-plane') resolved = 'aviator';
    else if (target === 'luckyjet' || target === 'lucky-jet') resolved = 'luckyjet';
    else if (target === 'coinflip' || target === 'coin-flip') resolved = 'coinflip';
    else if (target === 'gold-market') resolved = 'gold-market';
    else if (target === 'binary' || target === 'binary-market') resolved = 'binary';
    else if (target === 'activity') resolved = 'activity';
    else if (target === 'promotion' || target === 'invite') resolved = 'promotion';
    else if (target === 'partners-reward' || target === 'partner-rewards') resolved = 'partners-reward';
    else if (target === 'invitation-records' || target === 'invitation-record') resolved = 'invitation-records';
    else if (target === 'subordinate-data') resolved = 'subordinate-data';
    else if (target === 'commission-detail' || target === 'commission-detai') resolved = 'commission-detail';
    else if (target === 'agent-line-customer-service' || target === 'agent-line-service') resolved = 'agent-line-customer-service';
    else if (target === 'rebate-ratio') resolved = 'rebate-ratio';
    else if (target === 'account') resolved = 'account';
    else if (target === 'login') resolved = 'login';
    else if (target === 'register' || target === 'registration') resolved = 'register';
    else if (target === 'forgot-password' || target === 'forgotpassword') resolved = 'forgot-password';
    else if (target === 'transaction-history' || target === 'deposit-history' || target === 'withdraw-history') resolved = 'transaction-history';
    else if (target === 'privacy-&-risk' || target === 'privacy-risk' || target === 'privacy-and-risk') resolved = 'privacy-&-risk';
    else if (target === 'live-chat') resolved = 'live-chat';
    else if (target === 'customer-service') resolved = 'customer-service';
    else if (target === 'salary') resolved = 'salary';
    else if (target === 'gifts') resolved = 'gifts';
    else if (target === 'cheking' || target === 'checking' || target === 'attendence' || target === 'attendance') resolved = 'attendence';
    else if (target === 'change-nickname') resolved = 'change-nickname';
    else if (target === 'change-login-password') resolved = 'change-login-password';
    else if (target === 'language') resolved = 'language';
    else if (target === 'mines') resolved = 'mines';
    else if (target === 'k3') resolved = 'k3';
    else if (target === '5d') resolved = '5d';
    else if (target === 'game-statistics') resolved = 'game-statistics';
    else if (target === 'game-history') resolved = 'game-history';
    else if (target === 'ewi-wingo' || target === 'ewiwingo') resolved = 'ewi-wingo';
    else if (target === 'all-chart' || target === 'allchart' || target === 'all-charts') resolved = 'all-chart';
    else if (target === 'activity-award') resolved = 'activity-award';
    else if (target === 'betting-rebate') resolved = 'betting-rebate';
    else if (target === 'super-jackpot') resolved = 'super-jackpot';
    else if (target === 'first-gift') resolved = 'first-gift';
    else if (target === 'casino') resolved = 'casino';
    else if (target === 'slots') resolved = 'slots';
    else if (target === 'ludo' || target === 'ewi-ludo') resolved = 'ludo';
    else if (target === 'sports' || target === 'live-sports') resolved = 'sports';

    try {
      const sp = new URLSearchParams(window.location.search);
      const qRoom = sp.get('room');
      const hIdx = hash.indexOf('?');
      const hRoom = hIdx >= 0 ? new URLSearchParams(hash.slice(hIdx + 1)).get('room') : null;
      const roomCode = (qRoom || hRoom || '').trim().toUpperCase();
      if (roomCode) {
        sessionStorage.setItem('ewi777_pending_ludo_room', roomCode);
      }
    } catch {}
  } catch {}

  if (!isLoggedIn && !PUBLIC_UNAUTH_TABS.has(resolved)) {
    return 'login';
  }
  return resolved;
};

// Utility to normalize Bangladeshi phone numbers (01XXXXXXXXX for valid BD mobile prefixes)
export const normalizePhone = (phone: string): string => {
  if (!phone) return '';
  let cleaned = phone.replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('+8800')) cleaned = '0' + cleaned.slice(5);
  else if (cleaned.startsWith('+880')) cleaned = '0' + cleaned.slice(4);
  else if (cleaned.startsWith('8800')) cleaned = '0' + cleaned.slice(4);
  else if (cleaned.startsWith('880')) cleaned = '0' + cleaned.slice(3);
  else if (/^1[3-9]\d{8}$/.test(cleaned)) cleaned = '0' + cleaned;
  return cleaned;
};

// Calculate WinGo payout for a candidate number given current pending bets
export const calculateWinGoPayoutForNumber = (candidate: number, periodBets: WinGoBet[]): number => {
  let payout = 0;
  const size: 'big' | 'small' = candidate >= 5 ? 'big' : 'small';

  for (const bet of periodBets) {
    if (bet.type === 'number') {
      if (Number(bet.value) === candidate) {
        payout += bet.totalAmount * 9;
      }
    } else if (bet.type === 'size') {
      if (bet.value === size) {
        payout += bet.totalAmount * 1.89;
      }
    } else if (bet.type === 'color') {
      if (bet.value === 'green') {
        if ([1, 3, 7, 9].includes(candidate)) payout += bet.totalAmount * 1.89;
        else if (candidate === 5) payout += bet.totalAmount * 1.5;
      } else if (bet.value === 'red') {
        if ([2, 4, 6, 8].includes(candidate)) payout += bet.totalAmount * 1.89;
        else if (candidate === 0) payout += bet.totalAmount * 1.5;
      } else if (bet.value === 'violet') {
        if ([0, 5].includes(candidate)) payout += bet.totalAmount * 4.5;
      }
    }
  }
  return payout;
};

// Select the outcome that has the LEAST money wagered/payout; if 0 bets, random 0-9
export const getLeastBetWinningNumber = (periodBets: WinGoBet[]): number => {
  if (!periodBets || periodBets.length === 0) {
    return Math.floor(Math.random() * 10);
  }

  let minPayout = Infinity;
  let bestCandidates: number[] = [];

  for (let candidate = 0; candidate <= 9; candidate++) {
    const payout = calculateWinGoPayoutForNumber(candidate, periodBets);
    if (payout < minPayout) {
      minPayout = payout;
      bestCandidates = [candidate];
    } else if (payout === minPayout) {
      bestCandidates.push(candidate);
    }
  }

  return bestCandidates[Math.floor(Math.random() * bestCandidates.length)];
};

// Deterministic period number & countdown generator aligned with daily UTC schedule
export function getWingoPeriodForTime(mode: WinGoMode, timestampMs: number = Date.now()) {
  const info = computeDailyIssueInfo('wingo', mode, timestampMs);
  const d = new Date(timestampMs);
  const ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
  const epochSec = Math.floor(timestampMs / 1000);
  const duration = info.dur;
  const modeCode = mode === '30s' ? '30' : mode === '1m' ? '01' : mode === '3m' ? '03' : '05';
  const periodIndex = Math.floor(epochSec / duration);
  return { period: info.period, periodIndex, rem: info.rem, duration, ymd, modeCode };
}

export const WINGO_API_SEGMENTS: Record<WinGoMode, string> = {
  '30s': 'WinGo_30S',
  '1m': 'WinGo_1M',
  '3m': 'WinGo_3M',
  '5m': 'WinGo_5M'
};

export const WINGO_MODES: WinGoMode[] = ['30s', '1m', '3m', '5m'];

function deriveWingoMeta(num: number): { color: WinGoResult['color']; size: 'big' | 'small' } {
  const safeNum = Math.min(9, Math.max(0, Math.round(num)));
  let color: WinGoResult['color'];
  if (safeNum === 0) color = 'red-violet';
  else if (safeNum === 5) color = 'green-violet';
  else if ([1, 3, 7, 9].includes(safeNum)) color = 'green';
  else color = 'red';
  return { color, size: safeNum >= 5 ? 'big' : 'small' };
}

function mergeWingoResults500(
  existing: WinGoResult[],
  incoming: WinGoResult[],
  mode: WinGoMode
): WinGoResult[] {
  const map = new Map<string, WinGoResult>();
  const addAll = (items: WinGoResult[]) => {
    for (const item of items || []) {
      const period = String(item?.periodNumber || '').trim();
      const numVal = Number(item?.number ?? NaN);
      if (!period || Number.isNaN(numVal)) continue;
      const safeNum = Math.min(9, Math.max(0, Math.round(numVal)));
      const { color, size } = deriveWingoMeta(safeNum);
      const nextEntry: WinGoResult = {
        periodNumber: period,
        number: safeNum,
        color,
        size,
        time: String(item.time || new Date().toTimeString().slice(0, 8)),
        mode,
        ...(item.premium !== undefined ? { premium: String(item.premium) } : {}),
        ...(item.source ? { source: item.source } : {})
      };
      const prev = map.get(period);
      if (!prev) {
        map.set(period, nextEntry);
      } else if (nextEntry.source === 'api' && prev.source !== 'api') {
        map.set(period, nextEntry);
      }
    }
  };
  addAll(incoming);
  addAll(existing);
  return Array.from(map.values())
    .sort((a, b) => {
      const pa = String(a.periodNumber || '');
      const pb = String(b.periodNumber || '');
      if (pa.length !== pb.length) return pb.length - pa.length;
      return pb.localeCompare(pa);
    })
    .slice(0, 500);
}

let inMemDeviceSid = '';
export function getClientDeviceSessionId(): string {
  try {
    const existing = localStorage.getItem('deshi_device_sid');
    if (existing && existing.length >= 10) return existing;
    const created = `dsid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('deshi_device_sid', created);
    inMemDeviceSid = created;
    return created;
  } catch {
    if (!inMemDeviceSid) {
      inMemDeviceSid = `dsid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
    return inMemDeviceSid;
  }
}

function safeLocalStorageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function isMentorRouteActive(): boolean {
  try {
    const loc = `${window.location.pathname} ${window.location.hash}`.toLowerCase();
    return loc.includes('mentor-ewi777-panel') || loc.includes('mentor-ewi-panel-009');
  } catch {
    return false;
  }
}

function isPrivilegedSessionHost(isAdminAuth?: boolean, currentUser?: Partial<User> | null): boolean {
  if (isAdminAuth) return true;
  try {
    const loc = `${window.location.pathname} ${window.location.hash}`.toLowerCase();
    if (loc.includes('mentor-ewi777-panel') || loc.includes('mentor-ewi-panel-009')) {
      return canUserAccessMentorPanel(currentUser);
    }
    if (loc.includes('admin-ewi777-panel-009')) return Boolean(isAdminAuth) || isAdminPhoneOwner(currentUser);
    return false;
  } catch {
    return false;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Always safely merge loaded user with defaults; starts logged out by default for fresh sessions
  const [user, setUser] = useState<User>(() => {
    try {
      const saved = localStorage.getItem('win777_current_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.isLoggedIn && parsed.phone) {
          return {
            ...INITIAL_GUEST_USER,
            ...parsed,
            balance: Number(parsed.balance) || 0,
            safeBalance: Number(parsed.safeBalance) || 0,
            lockedBalance: Number(parsed.lockedBalance) || 0,
            totalDeposited: Number(parsed.totalDeposited) || 0,
            turnoverRequired: Number(parsed.turnoverRequired) || 0,
            turnoverCompleted: Number(parsed.turnoverCompleted) || 0,
          };
        }
      }
    } catch {}
    return INITIAL_GUEST_USER;
  });

  // Only real registered users are maintained
  const [allUsers, setAllUsers] = useState<User[]>(() => {
    try {
      const saved = localStorage.getItem('win777_all_users');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((u: User) => u && (u.phone || u.email));
        }
      }
    } catch {}
    return [];
  });

  // Persistent registry of all bKash and Nagad numbers ever added on the platform (1 number = 1 use only)
  const [globalBoundNumbers, setGlobalBoundNumbers] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_all_bound_numbers');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  useEffect(() => {
    safeLocalStorageSet('ewi777_all_bound_numbers', JSON.stringify(globalBoundNumbers.slice(-2000)));
  }, [globalBoundNumbers]);

  const [referrals, setReferrals] = useState<ReferralMember[]>(() => {
    try {
      const saved = localStorage.getItem('win777_referrals');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const fakeUids = new Set(['1849102', '1904128', '2019483']);
          return parsed.filter((r: ReferralMember) => r && !fakeUids.has(String(r.uid)));
        }
      }
    } catch {}
    return INITIAL_REFERRALS;
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      const saved = localStorage.getItem('win777_transactions');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_TRANSACTIONS;
  });

  const [depositRequests, setDepositRequests] = useState<DepositRequest[]>(() => {
    try {
      const saved = localStorage.getItem('win777_deposit_requests');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [withdrawRequests, setWithdrawRequests] = useState<WithdrawRequest[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_withdraw_requests');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [adminSettings, setAdminSettings] = useState<AdminSettings>(() => {
    try {
      const saved = localStorage.getItem('win777_admin_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        const legacyCodes = new Set(['EWI777', 'WIN777', 'VIP777', 'WELCOME']);
        const cleanedCodes = Array.isArray(parsed.activeGiftCodes)
          ? parsed.activeGiftCodes.filter((c: any) => c && (c.createdAt || !legacyCodes.has(String(c.code || '').toUpperCase())))
          : [];
        const loadedGamesRaw =
          Array.isArray(parsed.games) && parsed.games.length > 0 ? parsed.games : DEFAULT_GAMES;
        const withNewGames = [...loadedGamesRaw];
        for (const dg of DEFAULT_GAMES) {
          if (!withNewGames.some((g: GameItem) => g.id === dg.id)) {
            withNewGames.push(dg);
          }
        }
        const loadedGames = withNewGames
          .filter(
            (g: GameItem) =>
              g.id !== 'game_ewi_roulette' &&
              g.slug !== 'ewi-roulette' &&
              g.id !== 'game_carrom' &&
              g.targetTab !== 'carrom'
          )
          .map((g: GameItem) => {
          if (g.id === 'game_aviator') return { ...g, category: 'Slots' as const, badge: '10000X', price: '10000X' };
          if (g.id === 'game_luckyjet') return { ...g, category: 'Slots' as const, badge: '10000X', price: '10000X' };
          if (g.id === 'game_mines') return { ...g, imageUrl: '/assets/aistudio/image_9134a507.png', category: 'Slots' as const };
          if (g.id === 'game_coinflip') return { ...g, category: 'Slots' as const, badge: 'LIVE', price: 'GOLD/SILVER' };
          if (g.id === 'game_plane') return { ...g, title: 'PLANE', category: 'Casino' as const, targetTab: 'plane', badge: '20000X', price: '20000X' };
          if (g.id === 'game_ludo') return { ...g, title: 'Deshi Ludo', category: 'Casino' as const, targetTab: 'ludo' };
          if (g.id === 'game_k3') return { ...g, title: 'Deshi K3' };
          if (g.id === 'game_5d') return { ...g, title: 'Deshi 5D' };
          if (g.id === 'game_ewi_wingo') return { ...g, title: 'Deshi WinGo' };
          if (g.id === 'game_gold_market') {
            return {
              ...g,
              imageUrl: String(g.imageUrl || '/assets/media/image_2c2d654f.png').split(`/assets/${['ai', 'studio'].join('')}/`).join('/assets/media/'),
              targetTab: 'gold-market'
            };
          }
          if (
            g.id === 'game_caishen_fishing' ||
            g.id === 'game_super_ace' ||
            g.id === 'game_pubg_1min' ||
            g.id === 'game_chicken_road_2'
          ) {
            return {
              ...g,
              maintenance: g.maintenance !== undefined ? Boolean(g.maintenance) : true
            };
          }
          return g;
        });
        const hasLegacyRetiredBanner =
          Array.isArray(parsed.banners) &&
          parsed.banners.some((b: any) => String(b?.url || '').includes('image_3c433c14') || String(b?.url || '').includes('image_046bb074'));
        const hasCustomBanners = Boolean(parsed.bannersCustomized) && !hasLegacyRetiredBanner;
        const loadedBanners = hasCustomBanners
          ? sanitizeBannerListClient(parsed.banners)
          : DEFAULT_BANNERS;
        const {
          adminPhone: _legacyP,
          adminPassword: _legacyPw,
          adminPhoneHash: _aph,
          adminPasswordHash: _apwh,
          ...cleanParsed
        } = parsed;
        const normalizedAppName =
          !cleanParsed.appName || /^(ewi\s*777|ewi777|hney\s*win|hneywin|honey\s*win|honey)$/i.test(String(cleanParsed.appName).trim())
            ? 'Deshi Win'
            : String(cleanParsed.appName);
        return {
          ...INITIAL_ADMIN_SETTINGS,
          ...cleanParsed,
          appName: normalizedAppName,
          marqueeText:
            typeof cleanParsed.marqueeText === 'string' && cleanParsed.marqueeText
              ? cleanParsed.marqueeText.replace(/Hney Win|EWI 777|EWI777/gi, 'Deshi Win').replace(/\bHney\b/gi, 'Deshi')
              : INITIAL_ADMIN_SETTINGS.marqueeText,
          appLogoUrl: sanitizeAppLogoUrl(cleanParsed.appLogoUrl),
          gameControlModes: {
            ...INITIAL_ADMIN_SETTINGS.gameControlModes!,
            ...(cleanParsed.gameControlModes || {})
          },
          bkashNumber: sanitizeGatewayNumber(cleanParsed.bkashNumber),
          nagadNumber: sanitizeGatewayNumber(cleanParsed.nagadNumber),
          supportPhone: sanitizeGatewayNumber(cleanParsed.supportPhone),
          binancePayId: String(cleanParsed.binancePayId || '').trim(),
          firstDepositBonusAmount:
            typeof cleanParsed.firstDepositBonusAmount === 'number' && cleanParsed.firstDepositBonusAmount >= 0
              ? cleanParsed.firstDepositBonusAmount
              : 50,
          popupTitle:
            typeof cleanParsed.popupTitle === 'string' && cleanParsed.popupTitle.trim()
              ? cleanParsed.popupTitle
              : 'Daily Recharge USDT 5% Bonus',
          popupMessage:
            typeof cleanParsed.popupMessage === 'string' && cleanParsed.popupMessage.trim()
              ? cleanParsed.popupMessage
              : 'Recharge via USDT (Binance Pay) today and get an instant +5% Bonus automatically on every deposit!',
          popupImageUrl:
            typeof cleanParsed.popupImageUrl === 'string' && cleanParsed.popupImageUrl.trim()
              ? cleanParsed.popupImageUrl
              : '/assets/brand/deshi-announcement-usdt-5.jpg',
          enableSystemPopup:
            typeof cleanParsed.enableSystemPopup === 'boolean' ? cleanParsed.enableSystemPopup : true,
          activeGiftCodes: cleanedCodes,
          games: loadedGames,
          banners: loadedBanners,
          bannersCustomized: hasCustomBanners
        };
      }
    } catch {}
    return INITIAL_ADMIN_SETTINGS;
  });

  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    try {
      const savedTok =
        sessionStorage.getItem('ewi777_admin_token') ||
        localStorage.getItem('ewi777_admin_token') ||
        '';
      if (!savedTok) {
        return false;
      }
      return localStorage.getItem('win777_admin_auth') === 'true';
    } catch {
      return false;
    }
  });

  const [adminAccessLogs, setAdminAccessLogs] = useState<AdminAccessLog[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_admin_access_logs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [language, setLanguage] = useState<Language>(() => {
    return (localStorage.getItem('win777_language') as Language) || 'en';
  });

  const [activeTab, setActiveTabRaw] = useState<string>(() => resolveCurrentRoute(user.isLoggedIn));
  const [isNavigating, setIsNavigating] = useState<boolean>(false);
  const tabHistoryRef = useRef<string[]>([]);
  const activeTabRef = useRef<string>(activeTab);
  activeTabRef.current = activeTab;
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(false);
  const [invitationParam, setInvitationParam] = useState<string>('');
  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_notifications');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false);
  const [wingoResultPopup, setWingoResultPopup] = useState<WinGoPopupResult | null>(null);
  const clearWingoResultPopup = () => setWingoResultPopup(null);
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_support_messages');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_support_tickets');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [usdtBindRequests, setUsdtBindRequests] = useState<UsdtBindRequest[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_usdt_bind_requests');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [ewalletModifyRequests, setEwalletModifyRequests] = useState<EwalletModifyRequest[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_ewallet_modify_requests');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [historyFilterTab, setHistoryFilterTab] = useState<
    'all' | 'deposit' | 'withdraw' | 'rebate' | 'gift' | 'lottery_win'
  >('all');
  const [banNotice, setBanNotice] = useState<string | null>(() => {
    try {
      return localStorage.getItem('ewi777_ban_notice') || null;
    } catch {
      return null;
    }
  });
  const clearBanNotice = () => {
    setBanNotice(null);
    try {
      localStorage.removeItem('ewi777_ban_notice');
    } catch {}
  };
  const [firstDepositModalOpen, setFirstDepositModalOpen] = useState<boolean>(false);
  const [k3Bets, setK3Bets] = useState<K3Bet[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_k3_bets');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const k3BetsRef = useRef<K3Bet[]>(k3Bets);
  k3BetsRef.current = k3Bets;
  const [d5Bets, setD5Bets] = useState<D5Bet[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_d5_bets');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const d5BetsRef = useRef<D5Bet[]>(d5Bets);
  d5BetsRef.current = d5Bets;
  const [coinFlipBets, setCoinFlipBets] = useState<CoinFlipBet[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_coinflip_bets');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const [ewiWingoBets, setEwiWingoBets] = useState<EwiWingoBet[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_ewi_wingo_bets');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const ewiWingoBetsRef = useRef<EwiWingoBet[]>(ewiWingoBets);
  ewiWingoBetsRef.current = ewiWingoBets;
  const [ludoBets, setLudoBets] = useState<LudoBetRecord[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_ludo_bets');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const [sportsBets, setSportsBets] = useState<SportsBet[]>(() => {
    try {
      const saved = localStorage.getItem('ewi777_sports_bets');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const settledSportsBetIdsRef = useRef<Set<string>>(new Set());
  const [visitorIpInfo, setVisitorIpInfo] = useState<{
    ip: string;
    deviceName: string;
    isBannedIp: boolean;
    isAdminIpAllowed: boolean;
  }>(() => ({
    ip: '',
    deviceName: getClientDeviceName(),
    isBannedIp: false,
    isAdminIpAllowed: false
  }));
  const resolvedClientIpv4Ref = useRef<string>('');
  const getAdminIpv4Header = (): Record<string, string> => {
    const candidate = resolvedClientIpv4Ref.current || (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(visitorIpInfo.ip) ? visitorIpInfo.ip : '');
    return candidate ? { 'x-client-ipv4': candidate } : {};
  };
  const getAdminAuthHeaders = (): Record<string, string> => {
    let token = '';
    let sid = '';
    let savedAdminPhone = '';
    try {
      token =
        sessionStorage.getItem('ewi777_admin_token') ||
        localStorage.getItem('ewi777_admin_token') ||
        '';
      sid =
        sessionStorage.getItem('ewi777_admin_session_id') ||
        localStorage.getItem('ewi777_admin_session_id') ||
        '';
      savedAdminPhone =
        sessionStorage.getItem('ewi777_admin_phone') ||
        localStorage.getItem('ewi777_admin_phone') ||
        '';
    } catch {}
    const memberPhone = normalizePhone(userRef.current?.phone || '');
    const resolvedAdminPhone =
      savedAdminPhone || (memberPhone === '0199' || userRef.current?.role === 'ADMIN' ? memberPhone : '');
    return {
      ...getAdminIpv4Header(),
      ...(token ? { 'x-admin-session': token, Authorization: `Bearer ${token}` } : {}),
      ...(sid ? { 'x-admin-session-id': sid } : {}),
      ...(resolvedAdminPhone ? { 'x-admin-phone': resolvedAdminPhone } : {})
    };
  };
  const loginInFlightRef = useRef<Promise<{ success: boolean; message: string }> | null>(null);
  const registerInFlightRef = useRef<Promise<{ success: boolean; message: string }> | null>(null);
  const settledK3PeriodsRef = useRef<Set<string>>(new Set());
  const settledD5PeriodsRef = useRef<Set<string>>(new Set());
  const settledEwiWingoPeriodsRef = useRef<Set<string>>(new Set());
  const [marketPools, setMarketPools] = useState<Record<string, MarketPoolEntry>>({});
  const marketPoolsRef = useRef<Record<string, MarketPoolEntry>>({});
  marketPoolsRef.current = marketPools;
  const [crashPoolStates, setCrashPoolStates] = useState<Record<'aviator' | 'luckyjet' | 'plane', CrashPoolState | null>>({
    aviator: null,
    luckyjet: null,
    plane: null
  });
  const crashPoolStatesRef = useRef(crashPoolStates);
  crashPoolStatesRef.current = crashPoolStates;
  const rollingCrashFallbackRef = useRef<{ wagered: number; paidOut: number }>({ wagered: 0, paidOut: 0 });
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);
  const serverClockOffsetMsRef = useRef<number>(0);
  serverClockOffsetMsRef.current = serverClockOffsetMs;
  const theme: 'dark' | 'light' = 'light';
  const setTheme = (_next: 'dark' | 'light') => {};
  const toggleTheme = () => {};

  // 4 Independent WinGo Markets state (30s, 1m, 3m, 5m)
  const [activeWingoMode, setActiveWingoMode] = useState<WinGoMode>('30s');
  const [wingoApiStatus, setWingoApiStatus] = useState<Record<WinGoMode, 'live' | 'syncing' | 'fallback'>>({
    '30s': 'syncing',
    '1m': 'syncing',
    '3m': 'syncing',
    '5m': 'syncing'
  });
  const [wingoLastSyncTime, setWingoLastSyncTime] = useState<string | null>(null);

  const [wingoMarkets, setWingoMarkets] = useState<Record<WinGoMode, WinGoMarketState>>(() => {
    const initial: Record<WinGoMode, WinGoMarketState> = {} as any;
    WINGO_MODES.forEach((mode) => {
      const { period, periodIndex, rem, duration, ymd, modeCode } = getWingoPeriodForTime(mode);
      const history: WinGoResult[] = [];
      for (let i = 1; i <= 10; i++) {
        const histPeriod = `${ymd}${modeCode}${String((periodIndex - i) % 100000).padStart(5, '0')}`;
        const num = getSyncedWinGoNumber(mode, histPeriod);
        const { color, size } = deriveWingoMeta(num);
        history.push({
          periodNumber: histPeriod,
          number: num,
          color,
          size,
          time: new Date(Date.now() - i * duration * 1000).toTimeString().slice(0, 8),
          mode
        });
      }
      initial[mode] = {
        period,
        timeRemaining: rem,
        durationSeconds: duration,
        history
      };
    });
    return initial;
  });
  const wingoMarketsRef = useRef(wingoMarkets);
  wingoMarketsRef.current = wingoMarkets;

  const [bets, setBets] = useState<WinGoBet[]>(() => {
    try {
      const saved = localStorage.getItem('win777_bets');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const [globalWingoBets, setGlobalWingoBets] = useState<WinGoBet[]>([]);
  const globalWingoBetsRef = useRef<WinGoBet[]>([]);
  globalWingoBetsRef.current = globalWingoBets;
  const [globalLotteryBets, setGlobalLotteryBets] = useState<GlobalLotteryBet[]>([]);

  // Shared Multi-Asset Binary Markets state (all 17 markets synced globally across phones)
  const [binaryMarkets, setBinaryMarkets] = useState<Record<string, BinaryMarketQuote>>(() =>
    buildSeedBinaryMarkets()
  );
  const [binaryCandleSecRemaining, setBinaryCandleSecRemaining] = useState<number>(() =>
    Math.max(1, 8 - (Math.floor(Date.now() / 1000) % 8))
  );
  const candles = binaryMarkets['BTC/USDT']?.candles || [];
  const binaryPrice = binaryMarkets['BTC/USDT']?.price ?? 89450.25;

  const [binaryBets, setBinaryBets] = useState<BinaryOptionBet[]>(() => {
    try {
      const saved = localStorage.getItem('win777_binary_bets');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [aviatorBets, setAviatorBets] = useState<AviatorBet[]>(() => {
    try {
      const saved = localStorage.getItem('win777_aviator_bets');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  // Compute Daily Attendance Bonus days (Day 1 ৳4 up to Day 7 ৳6,000, requires accumulated deposit, 1 claim/day)
  const attendance: AttendanceDay[] = React.useMemo(() => {
    const tzOffset =
      typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;
    const today = getDateKeyWithOffset(Date.now(), tzOffset);
    const yesterday = getDateKeyWithOffset(Date.now() - 86400000, tzOffset);
    const attState = user.attendanceState || { claimedDays: [], streak: 0 };
    const rawClaimedDays = Array.isArray(attState.claimedDays) ? attState.claimedDays : [];
    const lastClaimDate = attState.lastClaimDate;
    const claimedToday = lastClaimDate === today;
    const missedDay = Boolean(lastClaimDate && lastClaimDate !== today && lastClaimDate !== yesterday);
    const cycleCompletedEarlier = rawClaimedDays.length >= 7 && !claimedToday;
    const effectiveClaimed = missedDay || cycleCompletedEarlier ? [] : rawClaimedDays;

    const approvedDepositsSum = depositRequests
      .filter((d) => d.status === 'approved' && (d.userId === user.id || (user.phone && d.userPhone === user.phone)))
      .reduce((s, d) => s + Number(d.amount || 0), 0);
    const accumulatedDeposit = Math.max(Number(user.totalDeposited || 0), approvedDepositsSum);

    const nextUnclaimed = ATTENDANCE_TIERS.find((t) => !effectiveClaimed.includes(t.day))?.day ?? null;

    return ATTENDANCE_TIERS.map((tier) => {
      const isClaimed = effectiveClaimed.includes(tier.day);
      if (isClaimed) {
        return {
          day: tier.day,
          requiredDeposit: tier.requiredDeposit,
          amount: tier.amount,
          claimed: true,
          status: 'claimed' as const,
          lockReason: 'Claimed'
        };
      }

      if (!user.isLoggedIn) {
        return {
          day: tier.day,
          requiredDeposit: tier.requiredDeposit,
          amount: tier.amount,
          claimed: false,
          status: 'locked' as const,
          lockReason: 'Login required'
        };
      }

      if (claimedToday) {
        return {
          day: tier.day,
          requiredDeposit: tier.requiredDeposit,
          amount: tier.amount,
          claimed: false,
          status: 'locked' as const,
          lockReason: 'Come back tomorrow (12:00 AM)'
        };
      }

      if (tier.day !== nextUnclaimed) {
        return {
          day: tier.day,
          requiredDeposit: tier.requiredDeposit,
          amount: tier.amount,
          claimed: false,
          status: 'locked' as const,
          lockReason: `Claim Day ${nextUnclaimed} first`
        };
      }

      if (accumulatedDeposit < tier.requiredDeposit) {
        return {
          day: tier.day,
          requiredDeposit: tier.requiredDeposit,
          amount: tier.amount,
          claimed: false,
          status: 'locked' as const,
          lockReason: `Requires ৳${tier.requiredDeposit.toLocaleString()} accumulated deposit`
        };
      }

      return {
        day: tier.day,
        requiredDeposit: tier.requiredDeposit,
        amount: tier.amount,
        claimed: false,
        status: 'available' as const
      };
    });
  }, [user.isLoggedIn, user.id, user.phone, user.totalDeposited, user.attendanceState, depositRequests, adminSettings.timezoneOffsetMinutes]);

  // Persist states safely without localStorage QuotaExceededError crashes
  useEffect(() => {
    safeLocalStorageSet('win777_current_user', JSON.stringify(user));
    if (user.isLoggedIn && user.id) {
      setAllUsers((prev) => {
        const exists = prev.some((u) => u.id === user.id);
        if (!exists) return prev;
        return prev.map((u) => (u.id === user.id ? { ...u, ...user } : u));
      });
    }
  }, [user]);

  useEffect(() => {
    if (!isPrivilegedSessionHost(isAdminLoggedIn, user)) return;
    safeLocalStorageSet('win777_all_users', JSON.stringify(allUsers.slice(0, 600)));
  }, [allUsers, isAdminLoggedIn, user]);

  useEffect(() => {
    safeLocalStorageSet('win777_admin_settings', JSON.stringify(adminSettings));
  }, [adminSettings]);

  useEffect(() => {
    safeLocalStorageSet('win777_admin_auth', isAdminLoggedIn ? 'true' : 'false');
  }, [isAdminLoggedIn]);

  useEffect(() => {
    safeLocalStorageSet('win777_deposit_requests', JSON.stringify(depositRequests.slice(0, 100)));
  }, [depositRequests]);

  useEffect(() => {
    safeLocalStorageSet('ewi777_withdraw_requests', JSON.stringify(withdrawRequests.slice(0, 100)));
  }, [withdrawRequests]);

  useEffect(() => {
    safeLocalStorageSet('win777_referrals', JSON.stringify(referrals.slice(0, 200)));
  }, [referrals]);

  const didInitWinFeedSyncRef = useRef(false);
  const reportedWinTxIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    safeLocalStorageSet('win777_transactions', JSON.stringify(transactions.slice(0, 150)));
    if (!didInitWinFeedSyncRef.current) {
      didInitWinFeedSyncRef.current = true;
      for (const tx of transactions) {
        if (tx?.id) reportedWinTxIdsRef.current.add(tx.id);
      }
      return;
    }
    if (!user.isLoggedIn) return;
    for (const tx of transactions.slice(0, 8)) {
      if (!tx?.id || reportedWinTxIdsRef.current.has(tx.id)) continue;
      reportedWinTxIdsRef.current.add(tx.id);
      const tType = String(tx.type || '');
      const winAmt = Number(tx.amount || 0);
      if (!tType.endsWith('_win') || winAmt <= 0) continue;
      const gameKey =
        tType === 'binary_win'
          ? String(tx.title || '').toLowerCase().includes('gold')
            ? 'gold'
            : 'binary'
          : tType.replace(/_win$/, '');
      fetch(apiUrl('/api/leaderboard/record-win'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: `tx_${tx.id}`,
          userId: user.id,
          uid: user.uid,
          phone: user.phone,
          avatar: user.avatar,
          game: gameKey,
          amount: winAmt,
          ts: Date.now()
        })
      }).catch(() => {});
    }
  }, [transactions, user.isLoggedIn, user.id, user.uid, user.phone, user.avatar]);

  useEffect(() => {
    safeLocalStorageSet('win777_bets', JSON.stringify(bets.slice(0, 150)));
  }, [bets]);

  useEffect(() => {
    safeLocalStorageSet('win777_aviator_bets', JSON.stringify(aviatorBets.slice(0, 100)));
  }, [aviatorBets]);

  useEffect(() => {
    safeLocalStorageSet('win777_binary_bets', JSON.stringify(binaryBets.slice(0, 100)));
  }, [binaryBets]);

  useEffect(() => {
    safeLocalStorageSet('win777_language', language);
  }, [language]);

  useEffect(() => {
    safeLocalStorageSet('ewi777_theme', 'light');
    try {
      document.documentElement.classList.remove('dark');
    } catch {}
  }, []);

  useEffect(() => {
    if (!user.isLoggedIn || !user.id) return;
    let active = true;

    const pingIpTelemetry = async (forceRefreshIntel = false) => {
      if (!active || !userRef.current.isLoggedIn || !userRef.current.id) return;
      let tz = '';
      let clientUtcOffset: number | undefined;
      try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        clientUtcOffset = -new Date().getTimezoneOffset();
      } catch {}

      const intel = await detectClientIpIntel(forceRefreshIntel).catch(() => ({} as ClientIpIntelPayload));
      if (!active || !userRef.current.isLoggedIn || !userRef.current.id) return;

      const sessionVisitKey = `deshi_visit_pinged_${userRef.current.id}`;
      let isSessionVisit = false;
      try {
        if (!sessionStorage.getItem(sessionVisitKey)) {
          isSessionVisit = true;
          sessionStorage.setItem(sessionVisitKey, String(Date.now()));
        }
      } catch {}

      const fallbackPubIp =
        resolvedClientIpv4Ref.current ||
        (visitorIpInfo.ip && visitorIpInfo.ip !== 'Unknown' ? visitorIpInfo.ip : '');
      const effectivePubIp = intel.publicIp || fallbackPubIp || undefined;

      try {
        const res = await fetch(apiUrl('/api/users/ip-ping'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAdminIpv4Header()
          },
          body: JSON.stringify({
            userId: userRef.current.id,
            uid: userRef.current.uid,
            phone: userRef.current.phone,
            clientTimezone: tz,
            clientUtcOffset,
            clientPublicIp: effectivePubIp,
            clientIpIntel: intel,
            deviceName: getClientDeviceName(),
            deviceSessionId: getClientDeviceSessionId(),
            sessionVisit: isSessionVisit
          })
        });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json().catch(() => null);
          const srvUser = data?.user as User | undefined;
          if (srvUser && srvUser.id && active) {
            const cur = userRef.current;
            const changed =
              Boolean(srvUser.isLocked) !== Boolean(cur.isLocked) ||
              (srvUser.lockReason || '') !== (cur.lockReason || '') ||
              srvUser.lastIp !== cur.lastIp ||
              srvUser.registeredIp !== cur.registeredIp ||
              Boolean(srvUser.isVpn) !== Boolean(cur.isVpn) ||
              (srvUser.vpnReason || '') !== (cur.vpnReason || '') ||
              (srvUser.ipCountry || '') !== (cur.ipCountry || '') ||
              (srvUser.ipIsp || '') !== (cur.ipIsp || '') ||
              (srvUser.ipHistory?.length || 0) !== (cur.ipHistory?.length || 0) ||
              (srvUser.loginHistory?.length || 0) !== (cur.loginHistory?.length || 0) ||
              Number(srvUser.lastLoginAtMs || 0) !== Number(cur.lastLoginAtMs || 0);

            if (changed) {
              const patched: User = {
                ...cur,
                isLocked: Boolean(srvUser.isLocked ?? data?.locked ?? cur.isLocked),
                lockReason: srvUser.lockReason ?? data?.lockReason ?? cur.lockReason,
                lockedAt: srvUser.lockedAt ?? cur.lockedAt,
                lockedAtMs: srvUser.lockedAtMs ?? cur.lockedAtMs,
                registeredIp: srvUser.registeredIp || cur.registeredIp,
                lastIp: srvUser.lastIp || cur.lastIp,
                ipHistory: srvUser.ipHistory || cur.ipHistory,
                isVpn: srvUser.isVpn,
                vpnReason: srvUser.vpnReason,
                ipCountry: srvUser.ipCountry || cur.ipCountry,
                ipIsp: srvUser.ipIsp || cur.ipIsp,
                dailyLoginCounts: srvUser.dailyLoginCounts || cur.dailyLoginCounts,
                lastLoginAtMs: srvUser.lastLoginAtMs || cur.lastLoginAtMs,
                loginHistory: srvUser.loginHistory || cur.loginHistory,
                deviceName: srvUser.deviceName || cur.deviceName
              };
              setUser(patched);
              setAllUsers((prev) => prev.map((u) => (u.id === patched.id ? { ...u, ...patched } : u)));
              saveUserToFirebase(patched).catch(() => {});
            }
          }
        }
      } catch {}
    };

    pingIpTelemetry(false);
    let lastFocusPingAt = Date.now();
    const iv = setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastFocusPingAt = Date.now();
        pingIpTelemetry(false);
      }
    }, 180000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastFocusPingAt > 60000) {
        lastFocusPingAt = Date.now();
        pingIpTelemetry(false);
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      active = false;
      clearInterval(iv);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [user.isLoggedIn, user.id]);

  useEffect(() => {
    safeLocalStorageSet('ewi777_notifications', JSON.stringify(notifications.slice(0, 50)));
  }, [notifications]);

  useEffect(() => {
    safeLocalStorageSet('ewi777_support_messages', JSON.stringify(supportMessages.slice(-200)));
  }, [supportMessages]);

  useEffect(() => {
    safeLocalStorageSet('ewi777_k3_bets', JSON.stringify(k3Bets.slice(0, 150)));
  }, [k3Bets]);

  useEffect(() => {
    safeLocalStorageSet('ewi777_d5_bets', JSON.stringify(d5Bets.slice(0, 150)));
  }, [d5Bets]);

  useEffect(() => {
    safeLocalStorageSet('ewi777_coinflip_bets', JSON.stringify(coinFlipBets.slice(0, 150)));
  }, [coinFlipBets]);

  useEffect(() => {
    safeLocalStorageSet('ewi777_ewi_wingo_bets', JSON.stringify(ewiWingoBets.slice(0, 150)));
  }, [ewiWingoBets]);

  useEffect(() => {
    if (!isPrivilegedSessionHost(isAdminLoggedIn, user)) return;
    safeLocalStorageSet('ewi777_admin_access_logs', JSON.stringify(adminAccessLogs.slice(0, 200)));
  }, [adminAccessLogs, isAdminLoggedIn, user]);

  // Auto-reject pending/processing deposits and withdrawals older than 1 hour (refunding expired withdrawals)
  useEffect(() => {
    const resolveTs = (rec: { createdAtMs?: number; id?: string; time?: string }) => {
      if (typeof rec.createdAtMs === 'number' && rec.createdAtMs > 0) return rec.createdAtMs;
      const m = String(rec.id || '').match(/_(\d{13})(?:_|$)/);
      if (m) return Number(m[1]) || Date.now();
      const parsed = rec.time ? Date.parse(rec.time) : NaN;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : Date.now();
    };
    const sweepTimer = setInterval(() => {
      const now = Date.now();
      for (const dep of depositRequestsRef.current) {
        if ((dep.status === 'pending' || dep.status === 'processing') && now - resolveTs(dep) >= REQUEST_EXPIRY_MS) {
          rejectDepositRef.current(dep.id, 'Expired after 1 hour');
        }
      }
      for (const wd of withdrawRequestsRef.current) {
        if ((wd.status === 'pending' || wd.status === 'processing') && now - resolveTs(wd) >= REQUEST_EXPIRY_MS) {
          updateWithdrawStatusRef.current(wd.id, 'rejected', 'Expired after 1 hour (Refunded)', 0, {
            rejectionReason: 'Expired after 1 hour',
            userMessage: 'সময়সীমা ১ ঘণ্টা অতিক্রম করায় উত্তোলন বাতিল ও ব্যালেন্স ফেরত দেওয়া হয়েছে।'
          });
        }
      }
    }, 30000);
    return () => clearInterval(sweepTimer);
  }, []);

  const addNotification = (payload: Omit<AppNotification, 'id' | 'userId' | 'read' | 'time'>) => {
    const uid = userRef.current.id;
    if (!uid) return;
    const entry: AppNotification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: uid,
      title: payload.title,
      message: payload.message,
      reason: payload.reason,
      type: payload.type,
      read: false,
      time: new Date().toLocaleString()
    };
    setNotifications((prev) => [entry, ...prev].slice(0, 50));
    saveNotificationToFirebase(entry).catch(() => {});
  };

  const markNotificationsRead = () => {
    const uid = userRef.current.id;
    if (!uid) return;
    setNotifications((prev) =>
      prev.map((n) => (n.userId === uid || n.userId === 'ALL' ? { ...n, read: true } : n))
    );
  };

  const clearNotifications = () => {
    const uid = userRef.current.id;
    if (!uid) return;
    setNotifications((prev) => prev.filter((n) => n.userId && n.userId !== uid && n.userId !== 'ALL'));
  };

  // Central Server Synchronizer (Real-time 1.5s sync across all phones & Admin Panel)
  const syncServerDataFnRef = useRef<(() => Promise<void>) | null>(null);
  const lastSettingsPushAtRef = useRef<number>(0);
  const lastUsersMutationAtRef = useRef<number>(0);
  const lastDepositsMutationAtRef = useRef<number>(0);
  const lastWithdrawsMutationAtRef = useRef<number>(0);
  const deletedUserIdsRef = useRef<Set<string>>(new Set());

  const syncServerDataNow = async () => {
    if (syncServerDataFnRef.current) {
      await syncServerDataFnRef.current();
    }
  };

  const syncUserEverywhere = (nextUser: User, explicitUpdatedAt?: number): User => {
    const ts = explicitUpdatedAt || Math.max(Date.now(), Number(nextUser.updatedAt || 0));
    const stamped: User = { ...nextUser, updatedAt: ts };
    lastUsersMutationAtRef.current = Date.now();
    if (stamped.id) {
      if (userRef.current?.id === stamped.id) {
        userRef.current = stamped;
      }
      saveUserToFirebase(stamped).catch(() => {});
      fetch(apiUrl('/api/users/sync'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: stamped })
      }).catch(() => {});
    }
    return stamped;
  };

  const applyServerUserUpdate = (patch: Partial<User>, tx?: Transaction) => {
    const cur = userRef.current;
    if (!cur || !cur.id) return;
    const nowTs = Date.now();
    const updated: User = {
      ...cur,
      ...patch,
      updatedAt: Math.max(nowTs, Number(cur.updatedAt || 0), Number(patch.updatedAt || 0))
    };
    userRef.current = updated;
    lastUsersMutationAtRef.current = nowTs;
    setUser(updated);
    setAllUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
    saveUserToFirebase(updated).catch(() => {});
    if (tx && tx.id) {
      setTransactions((prev) => [tx, ...prev.filter((t) => t.id !== tx.id)]);
      saveTransactionToFirebase(tx).catch(() => {});
    }
  };

  const matchesTargetUser = (candidate: User, targetId: string, targetPhone?: string): boolean => {
    if (candidate.id === targetId || (candidate.uid && candidate.uid === targetId)) return true;
    const normT = normalizePhone(targetPhone || '');
    if (normT && candidate.phone && normalizePhone(candidate.phone) === normT) return true;
    return false;
  };

  const isAdminLoggedInRef = useRef<boolean>(isAdminLoggedIn);
  isAdminLoggedInRef.current = isAdminLoggedIn;

  const mergeRemoteMatchedUser = (matched: User | null | undefined) => {
    if (!matched || !userRef.current.isLoggedIn || !userRef.current.id) return;
    const curLocalTs = Number(userRef.current.updatedAt || 0);
    const matchedTs = Number(matched.updatedAt || 0);
    const hasPrivilegeChange =
      Boolean(matched.isMentor) !== Boolean(userRef.current.isMentor) ||
      Boolean(matched.isDemo) !== Boolean(userRef.current.isDemo) ||
      Boolean(matched.isLocked) !== Boolean(userRef.current.isLocked);
    const isMatchedStale = Boolean(
      !matched.isBanned && !matched.isLocked && !hasPrivilegeChange && curLocalTs > 0 && matchedTs > 0 && matchedTs < curLocalTs
    );
    if (isMatchedStale) return;

    const needsAvatarPush = Boolean(userRef.current.avatar && !matched.avatar);
    if (needsAvatarPush) {
      fetch(apiUrl('/api/users/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: userRef.current.id, patch: { avatar: userRef.current.avatar } })
      }).catch(() => {});
      updateUserInFirebase(userRef.current.id, { avatar: userRef.current.avatar }, userRef.current).catch(() => {});
    }

    const resolvedAvatar = matched.avatar || userRef.current.avatar || '';
    const resolvedClaimedFd = matched.claimedFirstDepositTiers || userRef.current.claimedFirstDepositTiers;
    const nextLockedBal = Math.max(0, Number(matched.lockedBalance) || 0);
    const curLockedBal = Math.max(0, Number(userRef.current.lockedBalance) || 0);

    const resolvedBoundWallets = Array.isArray(matched.boundWallets)
      ? matched.boundWallets
      : userRef.current.boundWallets;
    const resolvedGmailVerified = Boolean(matched.gmailVerified ?? userRef.current.gmailVerified);
    const resolvedVerifiedEmail = matched.verifiedEmail || userRef.current.verifiedEmail || '';

    const needsFieldSync =
      matched.balance !== userRef.current.balance ||
      nextLockedBal !== curLockedBal ||
      matched.totalDeposited !== userRef.current.totalDeposited ||
      matched.isBanned !== userRef.current.isBanned ||
      matched.banReason !== userRef.current.banReason ||
      Boolean(matched.isLocked) !== Boolean(userRef.current.isLocked) ||
      (matched.lockReason || '') !== (userRef.current.lockReason || '') ||
      matched.turnoverRequired !== userRef.current.turnoverRequired ||
      matched.role !== userRef.current.role ||
      Boolean(matched.isMentor) !== Boolean(userRef.current.isMentor) ||
      resolvedGmailVerified !== Boolean(userRef.current.gmailVerified) ||
      resolvedVerifiedEmail !== (userRef.current.verifiedEmail || '') ||
      (matched.boundBkash || '') !== (userRef.current.boundBkash || '') ||
      (matched.boundNagad || '') !== (userRef.current.boundNagad || '') ||
      (matched.boundUsdt || '') !== (userRef.current.boundUsdt || '') ||
      JSON.stringify(resolvedBoundWallets || []) !== JSON.stringify(userRef.current.boundWallets || []) ||
      (matched.lastIp || '') !== (userRef.current.lastIp || '') ||
      (matched.registeredIp || '') !== (userRef.current.registeredIp || '') ||
      Boolean(matched.isVpn) !== Boolean(userRef.current.isVpn) ||
      (matched.vpnReason || '') !== (userRef.current.vpnReason || '') ||
      (matched.ipCountry || '') !== (userRef.current.ipCountry || '') ||
      (matched.ipIsp || '') !== (userRef.current.ipIsp || '') ||
      (matched.ipHistory?.length || 0) !== (userRef.current.ipHistory?.length || 0) ||
      (matched.loginHistory?.length || 0) !== (userRef.current.loginHistory?.length || 0) ||
      Number(matched.lastLoginAtMs || 0) !== Number(userRef.current.lastLoginAtMs || 0) ||
      (matched.pendingDepositBonusCode || '') !== (userRef.current.pendingDepositBonusCode || '') ||
      (matched.lastGiftReason || '') !== (userRef.current.lastGiftReason || '') ||
      (matched.loginPassword && matched.loginPassword !== userRef.current.loginPassword) ||
      resolvedAvatar !== (userRef.current.avatar || '') ||
      JSON.stringify(resolvedClaimedFd || {}) !==
        JSON.stringify(userRef.current.claimedFirstDepositTiers || {}) ||
      JSON.stringify(matched.claimedPromotionChests || []) !==
        JSON.stringify(userRef.current.claimedPromotionChests || []) ||
      Number(matched.wheelState?.updatedAt || 0) !== Number(userRef.current.wheelState?.updatedAt || 0);

    const baseUser: User = needsFieldSync
      ? {
          ...userRef.current,
          balance: Number(matched.balance) || 0,
          lockedBalance: nextLockedBal,
          totalDeposited: Number(matched.totalDeposited) || 0,
          totalWithdrawn: Number(matched.totalWithdrawn) || userRef.current.totalWithdrawn || 0,
          vipLevel: matched.vipLevel ?? userRef.current.vipLevel,
          role: matched.role ?? userRef.current.role,
          isMentor: Boolean(matched.isMentor),
          turnoverRequired: Number(matched.turnoverRequired) || 0,
          isBanned: matched.isBanned,
          banReason: matched.banReason,
          isLocked: Boolean(matched.isLocked),
          lockReason: matched.lockReason || '',
          lockedAt: matched.lockedAt || '',
          lockedAtMs: matched.lockedAtMs || 0,
          gmailVerified: resolvedGmailVerified,
          verifiedEmail: resolvedVerifiedEmail || undefined,
          gmailVerifiedAt: matched.gmailVerifiedAt || userRef.current.gmailVerifiedAt,
          boundWallets: resolvedBoundWallets,
          boundBkash: matched.boundBkash ?? userRef.current.boundBkash,
          boundNagad: matched.boundNagad ?? userRef.current.boundNagad,
          boundUsdt: matched.boundUsdt ?? userRef.current.boundUsdt,
          usdtNetwork: matched.usdtNetwork ?? userRef.current.usdtNetwork,
          registeredIp: matched.registeredIp || userRef.current.registeredIp,
          lastIp: matched.lastIp || userRef.current.lastIp,
          ipHistory: matched.ipHistory || userRef.current.ipHistory,
          isVpn: matched.isVpn ?? userRef.current.isVpn,
          vpnReason: matched.vpnReason ?? userRef.current.vpnReason,
          ipCountry: matched.ipCountry || userRef.current.ipCountry,
          ipIsp: matched.ipIsp || userRef.current.ipIsp,
          dailyLoginCounts: matched.dailyLoginCounts || userRef.current.dailyLoginCounts,
          lastLoginAtMs: matched.lastLoginAtMs || userRef.current.lastLoginAtMs,
          loginHistory: matched.loginHistory || userRef.current.loginHistory,
          pendingDepositBonusCode: matched.pendingDepositBonusCode,
          creditedDepositBonusCodes: matched.creditedDepositBonusCodes,
          lastGiftReason: matched.lastGiftReason,
          lastGiftCode: matched.lastGiftCode ?? userRef.current.lastGiftCode,
          lastGiftAmount: matched.lastGiftAmount ?? userRef.current.lastGiftAmount,
          lastGiftClaimTime: matched.lastGiftClaimTime ?? userRef.current.lastGiftClaimTime,
          loginPassword: matched.loginPassword || userRef.current.loginPassword,
          avatar: resolvedAvatar,
          claimedFirstDepositTiers: resolvedClaimedFd,
          claimedPromotionChests: matched.claimedPromotionChests || userRef.current.claimedPromotionChests,
          wheelState: matched.wheelState || userRef.current.wheelState,
          firstDepositAtMs: matched.firstDepositAtMs || userRef.current.firstDepositAtMs,
          lastDepositAtMs: matched.lastDepositAtMs || userRef.current.lastDepositAtMs,
          updatedAt: Math.max(curLocalTs, matchedTs)
        }
      : userRef.current;

    const autoVip = applyAutoVipRewards(baseUser);
    if (needsFieldSync || autoVip.totalCredited > 0 || autoVip.updatedUser.vipLevel !== baseUser.vipLevel) {
      setUser(autoVip.updatedUser);
      if (autoVip.newTxs.length > 0) {
        setTransactions((txs) => [...autoVip.newTxs, ...txs]);
        autoVip.newTxs.forEach((tx) => saveTransactionToFirebase(tx).catch(() => {}));
      }
      if (autoVip.newNotifs.length > 0) {
        setNotifications((ns) => [...autoVip.newNotifs, ...ns].slice(0, 50));
        autoVip.newNotifs.forEach((nf) => saveNotificationToFirebase(nf).catch(() => {}));
      }
      if (autoVip.totalCredited > 0) {
        syncUserEverywhere(autoVip.updatedUser);
      }
    }
  };

  useEffect(() => {
    let active = true;
    let inFlight = false;
    let lastTickMs = 0;
    let initialReferralsSynced = false;
    let initialFinanceSynced = false;
    let focusTimer: ReturnType<typeof setTimeout> | null = null;

    const syncServerData = async (forceRun = false) => {
      if (!active || inFlight) return;
      if (!forceRun && document.visibilityState === 'hidden') return;

      const isPrivileged = isPrivilegedSessionHost(isAdminLoggedInRef.current, userRef.current);
      const curUser = userRef.current;
      const isLoggedInUser = Boolean(curUser.isLoggedIn && curUser.id);
      const tab = activeTabRef.current;
      const onFastSupportView =
        tab === 'live-chat' ||
        tab === 'customer-service' ||
        tab === 'agent-line-customer-service';
      const onGamePoolView =
        tab === 'wingo' ||
        tab === 'ewi-wingo' ||
        tab === 'k3' ||
        tab === '5d' ||
        tab === 'mines' ||
        tab === 'coinflip' ||
        tab === 'binary' ||
        tab === 'gold-market';
      const onReferralView =
        tab === 'promotion' ||
        tab === 'subordinate-data' ||
        tab === 'invitation-records' ||
        tab === 'partners-reward' ||
        tab === 'commission-detail' ||
        tab === 'salary';
      const onFinanceView =
        tab === 'wallet' ||
        tab === 'withdraw' ||
        tab === 'account' ||
        tab === 'usdt-checkout' ||
        tab === 'pay-checkout';

      const minGap = isPrivileged
        ? 4500
        : onFastSupportView
        ? 4000
        : isLoggedInUser
        ? 14000
        : 25000;
      const now = Date.now();
      if (!forceRun && now - lastTickMs < minGap) return;

      inFlight = true;
      lastTickMs = now;
      const pollStartedAt = now;

      try {
        const userQs = isLoggedInUser
          ? `userId=${encodeURIComponent(curUser.id)}${curUser.uid ? `&uid=${encodeURIComponent(curUser.uid)}` : ''}${curUser.phone ? `&phone=${encodeURIComponent(curUser.phone)}` : ''}`
          : '';
        const shouldFetchSupport =
          isPrivileged ||
          isMentorRouteActive() ||
          (isLoggedInUser && (onFastSupportView || tab === 'account'));
        const shouldFetchPools = isPrivileged || (isLoggedInUser && onGamePoolView);
        const shouldFetchReferrals =
          isPrivileged ||
          (isLoggedInUser && Boolean(curUser.inviteCode) && (onReferralView || !initialReferralsSynced));
        const shouldFetchFinanceRequests =
          isPrivileged ||
          (isLoggedInUser && (onFinanceView || !initialFinanceSynced));
        const privHeaders = isPrivileged ? getAdminAuthHeaders() : undefined;

        const [setRes, depRes, wdRes, usrRes, poolRes, refRes, wBetRes, lBetRes, csRes, ticketRes, logRes, usdtBindRes, ewalletModRes, notifRes] = await Promise.all([
          fetchWithTimeout(apiUrl('/api/settings'), {}, 9000).catch(() => null),
          isPrivileged || isLoggedInUser
            ? fetchWithTimeout(apiUrl(isPrivileged ? '/api/deposits' : `/api/deposits?${userQs}`), { cache: 'no-store', headers: privHeaders }, 9000).catch(() => null)
            : Promise.resolve(null),
          isPrivileged || isLoggedInUser
            ? fetchWithTimeout(apiUrl(isPrivileged ? '/api/withdraws' : `/api/withdraws?${userQs}`), { cache: 'no-store', headers: privHeaders }, 9000).catch(() => null)
            : Promise.resolve(null),
          isPrivileged || isLoggedInUser
            ? fetchWithTimeout(apiUrl(isPrivileged ? '/api/users' : `/api/users?${userQs}`), { cache: 'no-store', headers: privHeaders }, 9000).catch(() => null)
            : Promise.resolve(null),
          shouldFetchPools
            ? fetchWithTimeout(apiUrl('/api/market-pools'), { cache: 'no-store' }, 8000).catch(() => null)
            : Promise.resolve(null),
          shouldFetchReferrals
            ? fetchWithTimeout(
                apiUrl(isPrivileged ? '/api/referrals' : `/api/referrals?inviteCode=${encodeURIComponent(curUser.inviteCode || '')}`),
                { cache: 'no-store', headers: privHeaders },
                9000
              ).catch(() => null)
            : Promise.resolve(null),
          isPrivileged
            ? fetchWithTimeout(apiUrl('/api/wingo/bets'), { cache: 'no-store', headers: privHeaders }, 9000).catch(() => null)
            : Promise.resolve(null),
          isPrivileged
            ? fetchWithTimeout(apiUrl('/api/lottery/bets'), { cache: 'no-store', headers: privHeaders }, 9000).catch(() => null)
            : Promise.resolve(null),
          shouldFetchSupport
            ? fetchWithTimeout(
                apiUrl(
                  isPrivileged || isMentorRouteActive()
                    ? '/api/support/messages'
                    : `/api/support/messages?userId=${encodeURIComponent(curUser.id)}`
                ),
                { cache: 'no-store', headers: privHeaders },
                9000
              ).catch(() => null)
            : Promise.resolve(null),
          shouldFetchSupport
            ? fetchWithTimeout(
                apiUrl(
                  isPrivileged || isMentorRouteActive()
                    ? '/api/support-tickets'
                    : `/api/support-tickets?${userQs}`
                ),
                { cache: 'no-store', headers: privHeaders },
                9000
              ).catch(() => null)
            : Promise.resolve(null),
          isPrivileged
            ? fetchWithTimeout(apiUrl('/api/admin/access-logs'), { cache: 'no-store', headers: getAdminAuthHeaders() }, 9000).catch(() => null)
            : Promise.resolve(null),
          shouldFetchFinanceRequests
            ? fetchWithTimeout(
                apiUrl(isPrivileged ? '/api/usdt-bind/list' : `/api/usdt-bind/list?${userQs}`),
                { cache: 'no-store', headers: privHeaders },
                9000
              ).catch(() => null)
            : Promise.resolve(null),
          shouldFetchFinanceRequests
            ? fetchWithTimeout(
                apiUrl(isPrivileged ? '/api/ewallet-modify/list' : `/api/ewallet-modify/list?${userQs}`),
                { cache: 'no-store', headers: privHeaders },
                9000
              ).catch(() => null)
            : Promise.resolve(null),
          isLoggedInUser
            ? fetchWithTimeout(apiUrl(`/api/notifications?userId=${encodeURIComponent(curUser.id)}`), { cache: 'no-store' }, 9000).catch(() => null)
            : Promise.resolve(null)
        ]);
        if (refRes?.ok) initialReferralsSynced = true;
        if (usdtBindRes?.ok || ewalletModRes?.ok) initialFinanceSynced = true;

        const refCt = refRes?.headers.get('content-type') || '';
        if (refRes && refRes.ok && refCt.includes('application/json')) {
          const refData = await refRes.json().catch(() => null);
          if (refData && Array.isArray(refData.referrals)) {
            setReferrals((prev) => {
              const map = new Map(prev.map((r) => [r.id, r]));
              let changed = false;
              for (const sr of refData.referrals) {
                if (sr?.id && (!map.has(sr.id) || JSON.stringify(map.get(sr.id)) !== JSON.stringify(sr))) {
                  map.set(sr.id, sr);
                  changed = true;
                }
              }
              return changed ? Array.from(map.values()) : prev;
            });
          }
        }

        const poolCt = poolRes?.headers.get('content-type') || '';
        if (poolRes && poolRes.ok && poolCt.includes('application/json')) {
          const poolData = await poolRes.json().catch(() => null);
          if (poolData && poolData.pools && typeof poolData.pools === 'object') {
            setMarketPools((prev) => ({ ...prev, ...poolData.pools }));
          }
        }

        const csCt = csRes?.headers.get('content-type') || '';
        if (csRes && csRes.ok && csCt.includes('application/json')) {
          const csData = await csRes.json().catch(() => null);
          if (csData && Array.isArray(csData.messages)) {
            setSupportMessages((prev) => {
              const map = new Map(prev.map((m) => [m.id, m]));
              let changed = false;
              for (const m of csData.messages) {
                if (m?.id && !map.has(m.id)) {
                  map.set(m.id, m);
                  changed = true;
                }
              }
              if (!changed && prev.length === map.size) return prev;
              const next = Array.from(map.values()).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
              try {
                localStorage.setItem('ewi777_support_messages', JSON.stringify(next));
              } catch {}
              return next;
            });
          }
        }

        const tktCt = ticketRes?.headers.get('content-type') || '';
        if (ticketRes && ticketRes.ok && tktCt.includes('application/json')) {
          const tktData = await ticketRes.json().catch(() => null);
          if (tktData && Array.isArray(tktData.tickets)) {
            setSupportTickets((prev) => {
              const map = new Map<string, SupportTicket>(prev.map((t) => [t.id, t]));
              let changed = false;
              for (const t of tktData.tickets) {
                if (!t?.id) continue;
                const cur = map.get(t.id);
                if (!cur || JSON.stringify(cur) !== JSON.stringify(t)) {
                  map.set(t.id, t);
                  changed = true;
                }
              }
              if (!changed && prev.length === map.size) return prev;
              const next = Array.from(map.values()).sort(
                (a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0)
              );
              try {
                localStorage.setItem('ewi777_support_tickets', JSON.stringify(next));
              } catch {}
              return next;
            });
          }
        }

        const notifCt = notifRes?.headers.get('content-type') || '';
        if (notifRes && notifRes.ok && notifCt.includes('application/json')) {
          const nData = await notifRes.json().catch(() => null);
          if (nData && Array.isArray(nData.notifications)) {
            setNotifications((prev) => {
              const prevMap = new Map<string, AppNotification>(prev.map((n) => [n.id, n]));
              let changed = false;
              for (const sn of nData.notifications) {
                if (!sn?.id) continue;
                const existing = prevMap.get(sn.id);
                if (!existing) {
                  prevMap.set(sn.id, sn);
                  changed = true;
                }
              }
              if (!changed && prev.length === prevMap.size) return prev;
              return Array.from(prevMap.values()).slice(0, 80);
            });
          }
        }

        const depCt = depRes?.headers.get('content-type') || '';
        if (depRes && depRes.ok && depCt.includes('application/json') && lastDepositsMutationAtRef.current < pollStartedAt && Date.now() - lastDepositsMutationAtRef.current > 2500) {
          const data = await depRes.json().catch(() => null);
          if (data && Array.isArray(data.deposits)) {
            setDepositRequests((prev) => {
              const base = isPrivileged ? prev : prev.filter((d) => d.userId === curUser.id);
              const deduped = dedupeDepositsList([...base, ...data.deposits]);
              if (deduped.length === prev.length && JSON.stringify(deduped) === JSON.stringify(prev)) return prev;
              return deduped;
            });
          }
        }

        const wdCt = wdRes?.headers.get('content-type') || '';
        if (wdRes && wdRes.ok && wdCt.includes('application/json') && lastWithdrawsMutationAtRef.current < pollStartedAt && Date.now() - lastWithdrawsMutationAtRef.current > 2500) {
          const wData = await wdRes.json().catch(() => null);
          if (wData && Array.isArray(wData.withdraws)) {
            const wdRank = (s?: string) => (s === 'completed' || s === 'rejected' ? 3 : s === 'processing' ? 2 : 1);
            setWithdrawRequests((prev) => {
              const scopedPrev = isPrivileged ? prev : prev.filter((w) => w.userId === curUser.id);
              const prevMap = new Map(scopedPrev.map((w) => [w.id, w]));
              let hasChange = scopedPrev.length !== prev.length;
              for (const sw of wData.withdraws) {
                const cur = prevMap.get(sw.id);
                if (!cur) {
                  prevMap.set(sw.id, sw);
                  hasChange = true;
                } else {
                  const winner = wdRank(sw.status) >= wdRank(cur.status) ? sw : cur;
                  const merged: WithdrawRequest = {
                    ...cur,
                    ...sw,
                    ...winner,
                    rejectedAtMs: winner.rejectedAtMs || sw.rejectedAtMs || cur.rejectedAtMs,
                    urgedAtMs: Math.max(Number(sw.urgedAtMs || 0), Number(cur.urgedAtMs || 0)) || undefined,
                    urgeCount: Math.max(Number(sw.urgeCount || 0), Number(cur.urgeCount || 0)) || undefined,
                    ewiPayWithdrawId: winner.ewiPayWithdrawId || sw.ewiPayWithdrawId || cur.ewiPayWithdrawId,
                    payoutTrxId: winner.payoutTrxId || sw.payoutTrxId || cur.payoutTrxId,
                    userMessage: winner.userMessage || sw.userMessage || cur.userMessage,
                    rejectionReason: winner.rejectionReason || sw.rejectionReason || cur.rejectionReason,
                    adminNote: winner.adminNote || sw.adminNote || cur.adminNote
                  };
                  if (
                    cur.status !== merged.status ||
                    cur.rejectedAtMs !== merged.rejectedAtMs ||
                    cur.urgedAtMs !== merged.urgedAtMs ||
                    cur.urgeCount !== merged.urgeCount ||
                    cur.ewiPayWithdrawId !== merged.ewiPayWithdrawId ||
                    cur.payoutTrxId !== merged.payoutTrxId ||
                    cur.userMessage !== merged.userMessage ||
                    cur.rejectionReason !== merged.rejectionReason ||
                    cur.adminNote !== merged.adminNote
                  ) {
                    prevMap.set(sw.id, merged);
                    hasChange = true;
                  }
                }
              }
              if (!hasChange && prev.length === prevMap.size) return prev;
              return Array.from(prevMap.values()).sort((a, b) => (b.id > a.id ? 1 : -1));
            });
          }
        }

        const wbCt = wBetRes?.headers.get('content-type') || '';
        if (wBetRes && wBetRes.ok && wbCt.includes('application/json')) {
          const wbData = await wBetRes.json().catch(() => null);
          if (wbData && Array.isArray(wbData.bets)) {
            setGlobalWingoBets(wbData.bets);
          }
        }

        const lbCt = lBetRes?.headers.get('content-type') || '';
        if (lBetRes && lBetRes.ok && lbCt.includes('application/json')) {
          const lbData = await lBetRes.json().catch(() => null);
          if (lbData && Array.isArray(lbData.bets)) {
            setGlobalLotteryBets(lbData.bets);
          }
        }

        const setCt = setRes?.headers.get('content-type') || '';
        if (setRes && setRes.ok && setCt.includes('application/json') && lastSettingsPushAtRef.current < pollStartedAt && Date.now() - lastSettingsPushAtRef.current > 2500) {
          const sData = await setRes.json().catch(() => null);
          if (sData && sData.settings) {
            setAdminSettings((prev) => {
              const rawGames =
                Array.isArray(sData.settings.games) && sData.settings.games.length > 0
                  ? sData.settings.games
                  : prev.games || DEFAULT_GAMES;
              const mergedGamesList = [...rawGames];
              for (const dg of DEFAULT_GAMES) {
                if (!mergedGamesList.some((g: GameItem) => g.id === dg.id)) {
                  mergedGamesList.push(dg);
                }
              }
              const normalizedGames = mergedGamesList
                .filter(
                  (g: GameItem) =>
                    g.id !== 'game_ewi_roulette' &&
                    g.slug !== 'ewi-roulette' &&
                    g.id !== 'game_carrom' &&
                    g.targetTab !== 'carrom'
                )
                .map((g: GameItem) => {
                if (g.id === 'game_aviator') return { ...g, badge: '10000X', price: '10000X' };
                if (g.id === 'game_mines') return { ...g, imageUrl: '/assets/aistudio/image_9134a507.png', category: 'Slots' as const };
                if (g.id === 'game_ludo') return { ...g, title: 'Deshi Ludo', category: 'Casino' as const, targetTab: 'ludo' };
                if (g.id === 'game_k3') return { ...g, title: 'Deshi K3' };
                if (g.id === 'game_5d') return { ...g, title: 'Deshi 5D' };
                if (g.id === 'game_ewi_wingo') return { ...g, title: 'Deshi WinGo' };
                if (g.id === 'game_gold_market') {
                  return {
                    ...g,
                    imageUrl: String(g.imageUrl || '/assets/media/image_2c2d654f.png').split(`/assets/${['ai', 'studio'].join('')}/`).join('/assets/media/'),
                    targetTab: 'gold-market'
                  };
                }
                if (
                  g.id === 'game_caishen_fishing' ||
                  g.id === 'game_super_ace' ||
                  g.id === 'game_pubg_1min' ||
                  g.id === 'game_chicken_road_2'
                ) {
                  return {
                    ...g,
                    maintenance: g.maintenance !== undefined ? Boolean(g.maintenance) : true
                  };
                }
                return g;
              });
              const serverHasLegacyBanner =
                Array.isArray(sData.settings.banners) &&
                sData.settings.banners.some((b: any) => String(b?.url || '').includes('image_3c433c14') || String(b?.url || '').includes('image_046bb074'));
              const serverHasBanners =
                Boolean(sData.settings.bannersCustomized) && !serverHasLegacyBanner;
              const resolvedBanners = serverHasBanners
                ? sanitizeBannerListClient(sData.settings.banners)
                : DEFAULT_BANNERS;
              const {
                adminPhone: _sp,
                adminPassword: _spw,
                adminPhoneHash: _sph,
                adminPasswordHash: _spwh,
                ...cleanRemote
              } = sData.settings;
              const resolvedAppName =
                !cleanRemote.appName || /^(ewi\s*777|ewi777|hney\s*win|hneywin|honey\s*win|honey)$/i.test(String(cleanRemote.appName).trim())
                  ? 'Deshi Win'
                  : String(cleanRemote.appName);
              const merged: AdminSettings = {
                ...INITIAL_ADMIN_SETTINGS,
                ...cleanRemote,
                appName: resolvedAppName,
                marqueeText:
                  typeof cleanRemote.marqueeText === 'string' && cleanRemote.marqueeText
                    ? cleanRemote.marqueeText.replace(/Hney Win|EWI 777|EWI777/gi, 'Deshi Win').replace(/\bHney\b/gi, 'Deshi')
                    : INITIAL_ADMIN_SETTINGS.marqueeText,
                gameControlModes: {
                  ...INITIAL_ADMIN_SETTINGS.gameControlModes!,
                  ...(cleanRemote.gameControlModes || {})
                },
                sectionToggles: {
                  ...INITIAL_ADMIN_SETTINGS.sectionToggles!,
                  ...(cleanRemote.sectionToggles || {})
                },
                welcomeImageUrl:
                  typeof cleanRemote.welcomeImageUrl === 'string' && cleanRemote.welcomeImageUrl.trim()
                    ? cleanRemote.welcomeImageUrl
                    : INITIAL_ADMIN_SETTINGS.welcomeImageUrl,
                bkashNumber: sanitizeGatewayNumber(cleanRemote.bkashNumber),
                nagadNumber: sanitizeGatewayNumber(cleanRemote.nagadNumber),
                supportPhone: sanitizeGatewayNumber(cleanRemote.supportPhone),
                binancePayId: String(cleanRemote.binancePayId || '').trim(),
                firstDepositBonusAmount:
                  typeof cleanRemote.firstDepositBonusAmount === 'number' && cleanRemote.firstDepositBonusAmount >= 0
                    ? cleanRemote.firstDepositBonusAmount
                    : 50,
                popupTitle:
                  typeof cleanRemote.popupTitle === 'string' && cleanRemote.popupTitle.trim()
                    ? cleanRemote.popupTitle
                    : 'Daily Recharge USDT 5% Bonus',
                popupMessage:
                  typeof cleanRemote.popupMessage === 'string' && cleanRemote.popupMessage.trim()
                    ? cleanRemote.popupMessage
                    : 'Recharge via USDT (Binance Pay) today and get an instant +5% Bonus automatically on every deposit!',
                popupImageUrl:
                  typeof cleanRemote.popupImageUrl === 'string' && cleanRemote.popupImageUrl.trim()
                    ? cleanRemote.popupImageUrl
                    : '/assets/brand/deshi-announcement-usdt-5.jpg',
                enableSystemPopup:
                  typeof cleanRemote.enableSystemPopup === 'boolean' ? cleanRemote.enableSystemPopup : true,
                games: normalizedGames,
                banners: resolvedBanners,
                bannersCustomized: serverHasBanners
              };
              if (JSON.stringify(merged) === JSON.stringify(prev)) return prev;
              adminSettingsRef.current = merged;
              return merged;
            });
          }
        }

        const usdtBindCt = usdtBindRes?.headers.get('content-type') || '';
        if (usdtBindRes && usdtBindRes.ok && usdtBindCt.includes('application/json')) {
          const ubData = await usdtBindRes.json().catch(() => null);
          if (ubData && Array.isArray(ubData.requests)) {
            setUsdtBindRequests((prev) => {
              const map = new Map<string, UsdtBindRequest>(prev.map((r) => [r.id, r]));
              let changed = false;
              for (const req of ubData.requests) {
                if (!req?.id) continue;
                const cur = map.get(req.id);
                if (!cur || JSON.stringify(cur) !== JSON.stringify(req)) {
                  map.set(req.id, req);
                  changed = true;
                }
              }
              if (!changed && prev.length === map.size) return prev;
              const next = Array.from(map.values()).sort(
                (a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0)
              );
              try {
                localStorage.setItem('ewi777_usdt_bind_requests', JSON.stringify(next));
              } catch {}
              return next;
            });
          }
        }

        const ewalletModCt = ewalletModRes?.headers.get('content-type') || '';
        if (ewalletModRes && ewalletModRes.ok && ewalletModCt.includes('application/json')) {
          const ewData = await ewalletModRes.json().catch(() => null);
          if (ewData && Array.isArray(ewData.requests)) {
            setEwalletModifyRequests((prev) => {
              const map = new Map<string, EwalletModifyRequest>(prev.map((r) => [r.id, r]));
              let changed = false;
              for (const req of ewData.requests) {
                if (!req?.id) continue;
                const cur = map.get(req.id);
                if (!cur || JSON.stringify(cur) !== JSON.stringify(req)) {
                  map.set(req.id, req);
                  changed = true;
                }
              }
              if (!changed && prev.length === map.size) return prev;
              const next = Array.from(map.values()).sort(
                (a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0)
              );
              try {
                localStorage.setItem('ewi777_ewallet_modify_requests', JSON.stringify(next));
              } catch {}
              return next;
            });
          }
        }

        const logCt = logRes?.headers.get('content-type') || '';
        if (logRes && logRes.ok && logCt.includes('application/json')) {
          const logData = await logRes.json().catch(() => null);
          if (logData && Array.isArray(logData.logs) && logData.logs.length > 0) {
            setAdminAccessLogs((prev) => {
              const map = new Map<string, AdminAccessLog>(prev.map((l) => [l.id, l]));
              let changed = false;
              for (const sl of logData.logs) {
                if (sl?.id && !map.has(sl.id)) {
                  map.set(sl.id, sl);
                  changed = true;
                }
              }
              if (!changed && prev.length === map.size) return prev;
              return Array.from(map.values())
                .sort((a, b) => (Number(b.enteredAtMs) || 0) - (Number(a.enteredAtMs) || 0))
                .slice(0, 200);
            });
          }
        }

        const usrCt = usrRes?.headers.get('content-type') || '';
        if (usrRes && usrRes.ok && usrCt.includes('application/json') && lastUsersMutationAtRef.current < pollStartedAt && Date.now() - lastUsersMutationAtRef.current > 2500) {
          const uData = await usrRes.json().catch(() => null);
          if (uData && Array.isArray(uData.users)) {
            if (isPrivileged) {
              setAllUsers((prev) => {
                const map = new Map(prev.map((u) => [u.id, u]));
                let changed = false;
                for (const su of uData.users) {
                  if (deletedUserIdsRef.current.has(su.id)) continue;
                  const cur = map.get(su.id);
                  const curTs = Number(cur?.updatedAt || 0);
                  const suTs = Number(su?.updatedAt || 0);
                  const hasPrivilegeDiff =
                    Boolean(su?.isMentor) !== Boolean(cur?.isMentor) ||
                    Boolean(su?.isDemo) !== Boolean(cur?.isDemo);
                  if (cur && !hasPrivilegeDiff && curTs > 0 && suTs > 0 && suTs < curTs) continue;
                  if (!cur || JSON.stringify(cur) !== JSON.stringify(su)) {
                    map.set(su.id, su);
                    changed = true;
                  }
                }
                return changed ? Array.from(map.values()) : prev;
              });
            }

            if (userRef.current.isLoggedIn && userRef.current.id) {
              const normCurPhone = normalizePhone(userRef.current.phone || '');
              const matched = uData.users.find(
                (su: User) =>
                  su.id === userRef.current.id ||
                  (userRef.current.uid && su.uid === userRef.current.uid) ||
                  (normCurPhone && su.phone && normalizePhone(su.phone) === normCurPhone)
              );
              mergeRemoteMatchedUser(matched);
            }
          }
        }
      } catch {} finally {
        inFlight = false;
      }
    };

    syncServerDataFnRef.current = () => syncServerData(true);
    syncServerData(true);
    const interval = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      syncServerData(false);
    }, 8000);
    const onFocusOrVisible = () => {
      if (document.visibilityState !== 'hidden') {
        if (focusTimer) clearTimeout(focusTimer);
        focusTimer = setTimeout(() => {
          if (active && document.visibilityState !== 'hidden') {
            syncServerData(false);
          }
        }, Math.floor(Math.random() * 1800));
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      active = false;
      if (focusTimer) clearTimeout(focusTimer);
      clearInterval(interval);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, []);

  // Auto-reconcile EWI-Pay pending deposits, member-status, & processing withdrawals without flooding background traffic
  useEffect(() => {
    let active = true;
    let inFlight = false;
    const pollGateways = async () => {
      if (!active || inFlight || document.visibilityState === 'hidden') return;

      const isPrivileged = isPrivilegedSessionHost(isAdminLoggedInRef.current, userRef.current);
      const curUser = userRef.current;
      const siteUserId = String(curUser?.uid || curUser?.id || '').trim();
      const hasPendingDep = depositRequestsRef.current.some(
        (d) => (d.status === 'pending' || d.status === 'processing') && (isPrivileged || d.userId === curUser?.id)
      );
      const hasPendingWd = withdrawRequestsRef.current.some(
        (w) => (w.status === 'processing' || w.status === 'pending') && (isPrivileged || w.userId === curUser?.id)
      );
      const onFinancePage =
        activeTabRef.current === 'deposit' ||
        activeTabRef.current === 'wallet' ||
        activeTabRef.current === 'transaction-history';

      if (!isPrivileged && !(curUser?.isLoggedIn && (hasPendingDep || hasPendingWd || onFinancePage))) {
        return;
      }

      inFlight = true;
      try {
        // Helper to refresh authoritative user record from server (when server webhook completed deposit/withdraw)
        const syncServerUserSnapshot = async () => {
          if (!curUser?.isLoggedIn || !curUser?.id) return;
          try {
            const uRes = await fetch(apiUrl(`/api/users?userId=${encodeURIComponent(curUser.id)}`), { cache: 'no-store' });
            const uJson = uRes.ok ? await uRes.json().catch(() => null) : null;
            const srvUser = Array.isArray(uJson?.users) ? uJson.users[0] : null;
            if (srvUser && srvUser.id && active) {
              setUser((prev) =>
                prev.id === srvUser.id && Number(srvUser.updatedAt || 0) >= Number(prev.updatedAt || 0)
                  ? { ...prev, ...srvUser, isLoggedIn: prev.isLoggedIn }
                  : prev
              );
              setAllUsers((prev) =>
                prev.map((u) =>
                  u.id === srvUser.id && Number(srvUser.updatedAt || 0) >= Number(u.updatedAt || 0)
                    ? { ...u, ...srvUser }
                    : u
                )
              );
            }
          } catch {}
        };

        if (isPrivileged || hasPendingDep || onFinancePage) {
          try {
            await syncEwiPayTransactions();
          } catch {}
        }

        // Poll server /api/deposits & /api/channels/verify for webhook/channel deposit updates (without double-crediting)
        if (curUser?.isLoggedIn && curUser?.id && (hasPendingDep || onFinancePage || isPrivileged)) {
          try {
            const dRes = await fetch(
              apiUrl(isPrivileged ? '/api/deposits' : `/api/deposits?userId=${encodeURIComponent(curUser.id)}`),
              { cache: 'no-store' }
            );
            const dJson = dRes.ok ? await dRes.json().catch(() => null) : null;
            const srvDeposits: DepositRequest[] = Array.isArray(dJson?.deposits) ? dJson.deposits : [];
            let serverCreditedAny = false;
            for (const sDep of srvDeposits) {
              const clientDep = depositRequestsRef.current.find((d) => d.id === sDep.id || (sDep.orderId && d.orderId === sDep.orderId));
              if (clientDep && (clientDep.status === 'pending' || clientDep.status === 'processing')) {
                if (sDep.status === 'approved') {
                  serverCreditedAny = true;
                  setDepositRequests((prev) =>
                    prev.map((d) => (d.id === clientDep.id ? { ...d, ...sDep, status: 'approved' } : d))
                  );
                  setTransactions((prev) =>
                    prev.map((t) =>
                      t.trxId === clientDep.trxId || (clientDep.orderId && t.detail?.includes(clientDep.orderId))
                        ? { ...t, status: 'success' as const }
                        : t
                    )
                  );
                } else if (sDep.status === 'rejected') {
                  setDepositRequests((prev) =>
                    prev.map((d) =>
                      d.id === clientDep.id
                        ? { ...d, ...sDep, status: 'rejected', rejectionReason: sDep.rejectionReason || sDep.adminNote }
                        : d
                    )
                  );
                  setTransactions((prev) =>
                    prev.map((t) =>
                      t.trxId === clientDep.trxId ? { ...t, status: 'rejected' as const, detail: sDep.rejectionReason || sDep.adminNote || t.detail } : t
                    )
                  );
                } else if (sDep.status === 'processing') {
                  setDepositRequests((prev) =>
                    prev.map((d) => (d.id === clientDep.id ? { ...d, status: 'processing' } : d))
                  );
                }
              }
            }
            if (serverCreditedAny) {
              await syncServerUserSnapshot();
            }

            // Also poll per-order verify endpoint for pending channel deposits of current user
            const userPending = depositRequestsRef.current.filter(
              (d) =>
                (d.status === 'pending' || d.status === 'processing') &&
                (d.userId === curUser.id || isPrivileged) &&
                (d.id.startsWith('DEP_') || Boolean(d.gatewayId))
            );
            for (const pDep of userPending.slice(0, 6)) {
              if (!active) break;
              await verifyChannelDeposit(pDep.orderId || pDep.id).catch(() => {});
            }
          } catch {}
        }

        // Poll server /api/withdraws & /api/channels/verify-withdraw for channel withdraw webhook updates
        if (curUser?.isLoggedIn && curUser?.id && (hasPendingWd || onFinancePage || isPrivileged)) {
          try {
            const wRes = await fetch(
              apiUrl(isPrivileged ? '/api/withdraws' : `/api/withdraws?userId=${encodeURIComponent(curUser.id)}`),
              { cache: 'no-store' }
            );
            const wJson = wRes.ok ? await wRes.json().catch(() => null) : null;
            const srvWithdraws: WithdrawRequest[] = Array.isArray(wJson?.withdraws) ? wJson.withdraws : [];
            let serverUpdatedUser = false;
            for (const sWd of srvWithdraws) {
              const clientWd = withdrawRequestsRef.current.find(
                (w) => w.id === sWd.id || (sWd.orderId && w.orderId === sWd.orderId)
              );
              if (clientWd && clientWd.status !== sWd.status && (sWd.status === 'completed' || sWd.status === 'rejected' || sWd.status === 'processing')) {
                serverUpdatedUser = sWd.status === 'completed' || sWd.status === 'rejected';
                setWithdrawRequests((prev) =>
                  prev.map((w) => (w.id === clientWd.id ? { ...w, ...sWd } : w))
                );
                if (sWd.status === 'completed') {
                  setTransactions((prev) =>
                    prev.map((t) =>
                      t.trxId === clientWd.id || (t.type === 'withdraw' && t.detail?.includes(clientWd.id))
                        ? { ...t, status: 'success' as const, detail: `Completed to ${clientWd.method}${sWd.payoutTrxId ? ` • TrxID: ${sWd.payoutTrxId}` : ''}` }
                        : t
                    )
                  );
                } else if (sWd.status === 'rejected') {
                  setTransactions((prev) =>
                    prev.map((t) =>
                      t.trxId === clientWd.id || (t.type === 'withdraw' && t.detail?.includes(clientWd.id))
                        ? { ...t, status: 'rejected' as const, detail: sWd.rejectionReason || sWd.adminNote || t.detail }
                        : t
                    )
                  );
                }
              }
            }
            if (serverUpdatedUser) {
              await syncServerUserSnapshot();
            }

            const activeChannelWds = withdrawRequestsRef.current.filter(
              (w) => (w.status === 'processing' || w.status === 'pending') && (isPrivileged || w.userId === curUser.id)
            );
            for (const w of activeChannelWds.slice(0, 6)) {
              if (!active) break;
              try {
                const vwRes = await fetch(
                  apiUrl(`/api/channels/verify-withdraw/${encodeURIComponent(w.id)}`),
                  { cache: 'no-store' }
                );
                const vwJson = vwRes.ok ? await vwRes.json().catch(() => null) : null;
                if (vwJson?.withdraw && (vwJson.status === 'completed' || vwJson.status === 'rejected')) {
                  setWithdrawRequests((prev) =>
                    prev.map((x) => (x.id === w.id ? { ...x, ...vwJson.withdraw } : x))
                  );
                  await syncServerUserSnapshot();
                }
              } catch {}
            }
          } catch {}
        }

        // Also sync member-level deposits & withdrawals (including gateway-initiated withdrawals)
        if (curUser?.isLoggedIn && siteUserId) {
          try {
            const mRes = await fetch(
              apiUrl(`/api/ewi-pay/member-status/${encodeURIComponent(siteUserId)}`),
              { cache: 'no-store' }
            );
            const mCt = mRes.headers.get('content-type') || '';
            const mData = mRes.ok && mCt.includes('application/json') ? await mRes.json().catch(() => null) : null;
            if (mData && active) {
              const mDeps = Array.isArray(mData.deposits) ? mData.deposits : [];
              for (const md of mDeps) {
                const mdOrder = String(md?.orderId || md?.order_id || md?.depositId || md?.id || '').trim();
                const mdSession = String(md?.sessionId || md?.session_id || '').trim();
                const matchedDep = depositRequestsRef.current.find(
                  (d) =>
                    (mdOrder && (d.id === mdOrder || d.orderId === mdOrder || d.trxId === mdOrder.toUpperCase())) ||
                    (mdSession && d.sessionId === mdSession)
                );
                const mdSt = String(md?.status || '').trim().toLowerCase();
                const mdDisplay = String(md?.displayStatus || '').trim().toLowerCase();
                if (matchedDep && (matchedDep.status === 'pending' || matchedDep.status === 'processing')) {
                  if (
                    mdSt === 'completed' ||
                    mdSt === 'approved' ||
                    mdSt === 'paid' ||
                    mdSt === 'success' ||
                    md?.completed === true ||
                    mdDisplay === 'completed'
                  ) {
                    approveDepositRef.current?.(matchedDep.id);
                  } else if (mdSt === 'rejected' || mdSt === 'failed' || md?.rejected === true) {
                    const rej = String(md?.rejectionReason || md?.reason || md?.message || '').trim();
                    rejectDepositRef.current?.(matchedDep.id, rej || undefined);
                  }
                }
              }

              const mWds = Array.isArray(mData.withdrawals) ? mData.withdrawals : [];
              for (const mw of mWds) {
                const mwOrder = String(mw?.orderId || mw?.order_id || '').trim();
                const mwId = String(mw?.withdrawalId || mw?.withdrawal_id || mw?.id || '').trim();
                const mwStatus = String(mw?.status || '').trim().toLowerCase();
                const mwDisplay = String(mw?.displayStatus || '').trim().toLowerCase();
                const payoutTrxId = String(mw?.payoutTrxId || mw?.payout_trx_id || mw?.trxId || '').trim();
                const rejReason = String(mw?.rejectionReason || mw?.reason || mw?.message || '').trim();
                const usrMsg = String(mw?.userMessage || mw?.user_message || '').trim();

                const matchedWd = withdrawRequestsRef.current.find(
                  (w) =>
                    (mwOrder && (w.id === mwOrder || w.orderId === mwOrder)) ||
                    (mwId && (w.ewiPayWithdrawId === mwId || w.id === mwId))
                );

                if (matchedWd) {
                  if (
                    (mwStatus === 'completed' ||
                      mwStatus === 'paid' ||
                      mwStatus === 'approved' ||
                      mwStatus === 'success' ||
                      mw?.completed === true ||
                      mwDisplay.includes('completed')) &&
                    matchedWd.status !== 'completed'
                  ) {
                    updateWithdrawStatusRef.current?.(matchedWd.id, 'completed', undefined, undefined, {
                      payoutTrxId: payoutTrxId || undefined,
                      ewiPayWithdrawId: mwId || matchedWd.ewiPayWithdrawId
                    });
                  } else if (
                    (mwStatus === 'rejected' ||
                      mwStatus === 'failed' ||
                      mwStatus === 'cancelled' ||
                      mwStatus === 'reversed' ||
                      mw?.rejected === true ||
                      mw?.refundRequired === true) &&
                    matchedWd.status !== 'rejected' &&
                    matchedWd.status !== 'completed'
                  ) {
                    updateWithdrawStatusRef.current?.(matchedWd.id, 'rejected', rejReason || undefined, undefined, {
                      userMessage: usrMsg || 'কিছুক্ষণ পর আবার চেষ্টা করুন',
                      rejectionReason: rejReason || undefined,
                      ewiPayWithdrawId: mwId || matchedWd.ewiPayWithdrawId
                    });
                  }
                } else if (mwId && mwStatus === 'completed') {
                  // Gateway-initiated withdrawal completed externally: mirror into history once
                  const syntheticId = (mwOrder || mwId).replace(/[^a-zA-Z0-9_-]/g, '_');
                  const gwWd: WithdrawRequest = {
                    id: syntheticId,
                    ...(mwOrder ? { orderId: mwOrder } : {}),
                    ewiPayWithdrawId: mwId,
                    userId: curUser.id,
                    userName: curUser.nickname || curUser.phone || 'User',
                    userPhone: curUser.phone || curUser.email || '',
                    amount: Math.max(1, Number(mw?.amount) || 0),
                    method: String(mw?.provider || mw?.method || '').toLowerCase().includes('nagad') ? 'Nagad' : 'bKash',
                    number: String(mw?.recipientNumber || mw?.number || curUser.boundBkash || curUser.boundNagad || ''),
                    status: 'completed',
                    time: String(mw?.completedAt || mw?.createdAt || new Date().toLocaleString()),
                    ...(payoutTrxId ? { payoutTrxId } : {})
                  };
                  if (gwWd.amount > 0) {
                    setWithdrawRequests((prev) => (prev.some((x) => x.id === syntheticId) ? prev : [gwWd, ...prev]));
                    saveWithdrawToFirebase(gwWd).catch(() => {});
                  }
                }
              }
            }
          } catch {}
        }

        try {
          const processingWds = withdrawRequestsRef.current.filter(
            (w) =>
              (w.status === 'processing' || w.status === 'pending') &&
              Boolean(w.ewiPayWithdrawId) &&
              (isPrivileged || w.userId === curUser?.id)
          );
          for (const w of processingWds) {
            if (!active || !w.ewiPayWithdrawId) break;
            const mLower = String(w.method || '').toLowerCase();
            const mQuery = mLower.includes('nagad') ? 'nagad' : mLower.includes('bkash') ? 'bkash' : '';
            try {
              const qs = mQuery ? `?method=${encodeURIComponent(mQuery)}` : '';
              const stRes = await fetch(
                apiUrl(`/api/ewi-pay/withdraw-status/${encodeURIComponent(w.ewiPayWithdrawId)}${qs}`),
                { cache: 'no-store' }
              );
              const stCt = stRes.headers.get('content-type') || '';
              const stData = stRes.ok && stCt.includes('application/json') ? await stRes.json().catch(() => null) : null;
              const gwObj = stData?.gateway && typeof stData.gateway === 'object' ? stData.gateway : stData;
              const raw = String(
                gwObj?.status ||
                  gwObj?.withdrawal?.status ||
                  gwObj?.data?.status ||
                  stData?.status ||
                  stData?.withdrawal?.status ||
                  stData?.data?.status ||
                  ''
              )
                .trim()
                .toLowerCase();
              const displayRaw = String(gwObj?.displayStatus || stData?.displayStatus || '').trim().toLowerCase();
              const payoutTrxId = String(
                gwObj?.payoutTrxId ||
                  gwObj?.payout_trx_id ||
                  gwObj?.trxId ||
                  gwObj?.withdrawal?.payoutTrxId ||
                  gwObj?.data?.payoutTrxId ||
                  stData?.payoutTrxId ||
                  ''
              ).trim();
              if (
                raw === 'completed' ||
                raw === 'paid' ||
                raw === 'approved' ||
                raw === 'success' ||
                raw === 'settled' ||
                gwObj?.completed === true ||
                stData?.completed === true ||
                displayRaw.includes('completed')
              ) {
                updateWithdrawStatusRef.current?.(w.id, 'completed', undefined, undefined, {
                  payoutTrxId: payoutTrxId || undefined
                });
              } else if (
                raw === 'rejected' ||
                raw === 'failed' ||
                raw === 'cancelled' ||
                raw === 'reversed' ||
                gwObj?.rejected === true ||
                gwObj?.refundRequired === true ||
                stData?.rejected === true ||
                stData?.refundRequired === true
              ) {
                const reason = String(
                  gwObj?.rejectionReason ||
                    gwObj?.reason ||
                    gwObj?.message ||
                    gwObj?.withdrawal?.reason ||
                    stData?.reason ||
                    stData?.message ||
                    ''
                ).trim();
                const usrMsg = String(gwObj?.userMessage || stData?.userMessage || 'কিছুক্ষণ পর আবার চেষ্টা করুন').trim();
                updateWithdrawStatusRef.current?.(w.id, 'rejected', reason || undefined, undefined, {
                  userMessage: usrMsg,
                  rejectionReason: reason || undefined
                });
              }
            } catch {}
          }
        } catch {}
      } finally {
        inFlight = false;
      }
    };
    const t = setTimeout(pollGateways, 1800);
    const iv = setInterval(pollGateways, 7000);
    return () => {
      active = false;
      clearTimeout(t);
      clearInterval(iv);
    };
  }, []);

  // Scoped Real-Time Firebase Firestore Synchronization (scales cleanly to 10,000+ concurrent players)
  useEffect(() => {
    const isPrivileged = isPrivilegedSessionHost(isAdminLoggedIn, user);
    const isMentor = isMentorRouteActive();

    const unsubs: Array<() => void> = [];

    if (isPrivileged || isMentor) {
      // Seed initial appConfig/settings in Firestore once if completely empty (Admin/Mentor only)
      getAppSettingsFromFirebase()
        .then((existing) => {
          if (!existing) {
            saveAppSettingsToFirebase(adminSettingsRef.current).catch(() => {});
          }
        })
        .catch(() => {});

      const unsubSettings = subscribeAppSettingsInFirebase((remoteSettings) => {
        if (Date.now() - lastSettingsPushAtRef.current < 900) return;
        setAdminSettings((prev) => {
          const rawGames =
            Array.isArray(remoteSettings.games) && remoteSettings.games.length > 0
              ? remoteSettings.games
              : prev.games || DEFAULT_GAMES;
          const mergedGamesList = [...rawGames];
          for (const dg of DEFAULT_GAMES) {
            if (!mergedGamesList.some((g: GameItem) => g.id === dg.id)) {
              mergedGamesList.push(dg);
            }
          }
          const normalizedGames = mergedGamesList
            .filter(
              (g: GameItem) =>
                g.id !== 'game_ewi_roulette' &&
                g.slug !== 'ewi-roulette' &&
                g.id !== 'game_carrom' &&
                g.targetTab !== 'carrom'
            )
            .map((g: GameItem) => {
              if (g.id === 'game_aviator') return { ...g, category: 'Slots' as const, badge: '10000X', price: '10000X' };
              if (g.id === 'game_luckyjet') return { ...g, category: 'Slots' as const, badge: '10000X', price: '10000X' };
              if (g.id === 'game_mines') return { ...g, imageUrl: '/assets/aistudio/image_9134a507.png', category: 'Slots' as const };
              if (g.id === 'game_coinflip') return { ...g, category: 'Slots' as const, badge: 'LIVE', price: 'GOLD/SILVER' };
              if (g.id === 'game_plane') return { ...g, title: 'PLANE', category: 'Casino' as const, targetTab: 'plane', badge: '20000X', price: '20000X' };
              if (g.id === 'game_ludo') return { ...g, title: 'Deshi Ludo', category: 'Casino' as const, targetTab: 'ludo' };
              if (g.id === 'game_k3') return { ...g, title: 'Deshi K3' };
              if (g.id === 'game_5d') return { ...g, title: 'Deshi 5D' };
              if (g.id === 'game_ewi_wingo') return { ...g, title: 'Deshi WinGo' };
              if (g.id === 'game_gold_market') {
                return {
                  ...g,
                  imageUrl: String(g.imageUrl || '/assets/media/image_2c2d654f.png').split(`/assets/${['ai', 'studio'].join('')}/`).join('/assets/media/'),
                  targetTab: 'gold-market'
                };
              }
              if (
                g.id === 'game_caishen_fishing' ||
                g.id === 'game_super_ace' ||
                g.id === 'game_pubg_1min' ||
                g.id === 'game_chicken_road_2'
              ) {
                return {
                  ...g,
                  maintenance: g.maintenance !== undefined ? Boolean(g.maintenance) : true
                };
              }
              return g;
            });
          const remoteHasLegacyBanner =
            Array.isArray(remoteSettings.banners) &&
            remoteSettings.banners.some((b: any) => String(b?.url || '').includes('image_3c433c14') || String(b?.url || '').includes('image_046bb074'));
          const remoteHasBanners =
            Boolean(remoteSettings.bannersCustomized) && !remoteHasLegacyBanner;
          const resolvedBanners = remoteHasBanners
            ? sanitizeBannerListClient(remoteSettings.banners)
            : DEFAULT_BANNERS;
          const {
            adminPhone: _rp,
            adminPassword: _rpw,
            adminPhoneHash: _rph,
            adminPasswordHash: _rpwh,
            ...cleanRemote
          } = remoteSettings;
          const resolvedAppName =
            !cleanRemote.appName || /^(ewi\s*777|ewi777|hney\s*win|hneywin|honey\s*win|honey)$/i.test(String(cleanRemote.appName).trim())
              ? 'Deshi Win'
              : String(cleanRemote.appName);
          const merged: AdminSettings = {
            ...INITIAL_ADMIN_SETTINGS,
            ...cleanRemote,
            appName: resolvedAppName,
            marqueeText:
              typeof cleanRemote.marqueeText === 'string' && cleanRemote.marqueeText
                ? cleanRemote.marqueeText.replace(/Hney Win|EWI 777|EWI777/gi, 'Deshi Win').replace(/\bHney\b/gi, 'Deshi')
                : INITIAL_ADMIN_SETTINGS.marqueeText,
            appLogoUrl: sanitizeAppLogoUrl(cleanRemote.appLogoUrl),
            gameControlModes: {
              ...INITIAL_ADMIN_SETTINGS.gameControlModes!,
              ...(cleanRemote.gameControlModes || {})
            },
            bkashNumber: sanitizeGatewayNumber(cleanRemote.bkashNumber),
            nagadNumber: sanitizeGatewayNumber(cleanRemote.nagadNumber),
            supportPhone: sanitizeGatewayNumber(cleanRemote.supportPhone),
            binancePayId: String(cleanRemote.binancePayId || '').trim(),
            firstDepositBonusAmount:
              typeof cleanRemote.firstDepositBonusAmount === 'number' && cleanRemote.firstDepositBonusAmount >= 0
                ? cleanRemote.firstDepositBonusAmount
                : 50,
            popupTitle:
              typeof cleanRemote.popupTitle === 'string' && cleanRemote.popupTitle.trim()
                ? cleanRemote.popupTitle
                : 'Daily Recharge USDT 5% Bonus',
            popupMessage:
              typeof cleanRemote.popupMessage === 'string' && cleanRemote.popupMessage.trim()
                ? cleanRemote.popupMessage
                : 'Recharge via USDT (Binance Pay) today and get an instant +5% Bonus automatically on every deposit!',
            popupImageUrl:
              typeof cleanRemote.popupImageUrl === 'string' && cleanRemote.popupImageUrl.trim()
                ? cleanRemote.popupImageUrl
                : '/assets/brand/deshi-announcement-usdt-5.jpg',
            enableSystemPopup:
              typeof cleanRemote.enableSystemPopup === 'boolean' ? cleanRemote.enableSystemPopup : true,
            games: normalizedGames,
            banners: resolvedBanners,
            bannersCustomized: remoteHasBanners
          };
          if (JSON.stringify(merged) === JSON.stringify(prev)) return prev;
          adminSettingsRef.current = merged;
          return merged;
        });
      });

      unsubs.push(unsubSettings);
    }

    const mergeDeposits = (fbDeps: DepositRequest[]) => {
      if (Date.now() - lastDepositsMutationAtRef.current < 2200) return;
      setDepositRequests((prev) => {
        const base = isPrivileged ? prev : prev.filter((d) => d.userId === user.id);
        const deduped = dedupeDepositsList([...base, ...fbDeps]);
        if (deduped.length === prev.length && JSON.stringify(deduped) === JSON.stringify(prev)) return prev;
        return deduped;
      });
    };

    const mergeWithdraws = (fbWds: WithdrawRequest[]) => {
      if (Date.now() - lastWithdrawsMutationAtRef.current < 2200) return;
      const wdRank = (s?: string) => (s === 'completed' || s === 'rejected' ? 3 : s === 'processing' ? 2 : 1);
      setWithdrawRequests((prev) => {
        const scopedPrev = isPrivileged ? prev : prev.filter((w) => w.userId === user.id);
        const prevMap = new Map(scopedPrev.map((w) => [w.id, w]));
        let hasChange = scopedPrev.length !== prev.length;
        for (const fw of fbWds) {
          const cur = prevMap.get(fw.id);
          if (!cur) {
            prevMap.set(fw.id, fw);
            hasChange = true;
          } else {
            const winner = wdRank(fw.status) >= wdRank(cur.status) ? fw : cur;
            const merged: WithdrawRequest = {
              ...cur,
              ...fw,
              ...winner,
              ewiPayWithdrawId: winner.ewiPayWithdrawId || fw.ewiPayWithdrawId || cur.ewiPayWithdrawId,
              payoutTrxId: winner.payoutTrxId || fw.payoutTrxId || cur.payoutTrxId,
              userMessage: winner.userMessage || fw.userMessage || cur.userMessage,
              rejectionReason: winner.rejectionReason || fw.rejectionReason || cur.rejectionReason,
              adminNote: winner.adminNote || fw.adminNote || cur.adminNote
            };
            if (
              cur.status !== merged.status ||
              cur.ewiPayWithdrawId !== merged.ewiPayWithdrawId ||
              cur.payoutTrxId !== merged.payoutTrxId ||
              cur.userMessage !== merged.userMessage ||
              cur.rejectionReason !== merged.rejectionReason ||
              cur.adminNote !== merged.adminNote
            ) {
              prevMap.set(fw.id, merged);
              hasChange = true;
            }
          }
        }
        if (!hasChange && prev.length === prevMap.size) return prev;
        return Array.from(prevMap.values()).sort((a, b) => (b.id > a.id ? 1 : -1));
      });
    };

    const mergeSupport = (fbMsgs: SupportMessage[]) => {
      setSupportMessages((prev) => {
        const map = new Map(prev.map((m) => [m.id, m]));
        let changed = false;
        for (const m of fbMsgs) {
          if (m?.id && !map.has(m.id)) {
            map.set(m.id, m);
            changed = true;
          }
        }
        if (!changed && prev.length === map.size) return prev;
        const next = Array.from(map.values()).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
        try {
          localStorage.setItem('ewi777_support_messages', JSON.stringify(next));
        } catch {}
        return next;
      });
    };

    const mergeSupportTickets = (fbTickets: SupportTicket[]) => {
      setSupportTickets((prev) => {
        const map = new Map<string, SupportTicket>(prev.map((t) => [t.id, t]));
        let changed = false;
        for (const ft of fbTickets) {
          if (!ft?.id) continue;
          const cur = map.get(ft.id);
          if (!cur || JSON.stringify(cur) !== JSON.stringify(ft)) {
            map.set(ft.id, ft);
            changed = true;
          }
        }
        if (!changed && prev.length === map.size) return prev;
        const next = Array.from(map.values()).sort(
          (a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0)
        );
        try {
          localStorage.setItem('ewi777_support_tickets', JSON.stringify(next));
        } catch {}
        return next;
      });
    };

    const mergeWingoBets = (fbBets: WinGoBet[]) => {
      setGlobalWingoBets((prev) => {
        const map = new Map(prev.map((b) => [b.id, b]));
        let changed = false;
        for (const fb of fbBets) {
          if (!map.has(fb.id) || map.get(fb.id)?.status !== fb.status) {
            map.set(fb.id, fb);
            changed = true;
          }
        }
        if (!changed && prev.length === map.size) return prev;
        return Array.from(map.values())
          .sort((a, b) => (b.id > a.id ? 1 : -1))
          .slice(0, 250);
      });
    };

    const mergeTransactions = (fbTxs: Transaction[]) => {
      setTransactions((prev) => {
        const map = new Map(prev.map((t) => [t.id, t]));
        let changed = false;
        for (const ft of fbTxs) {
          if (!map.has(ft.id) || map.get(ft.id)?.status !== ft.status) {
            map.set(ft.id, ft);
            changed = true;
          }
        }
        if (!changed && prev.length === map.size) return prev;
        return Array.from(map.values()).sort((a, b) => (b.id > a.id ? 1 : -1)).slice(0, 350);
      });
    };

    const mergeNotifications = (fbNotifs: AppNotification[]) => {
      setNotifications((prev) => {
        const map = new Map(prev.map((n) => [n.id, n]));
        let changed = false;
        for (const fn of fbNotifs) {
          if (!map.has(fn.id)) {
            map.set(fn.id, fn);
            changed = true;
          }
        }
        if (!changed && prev.length === map.size) return prev;
        return Array.from(map.values()).sort((a, b) => (b.id > a.id ? 1 : -1)).slice(0, 120);
      });
    };

    const mergeReferrals = (fbRefs: ReferralMember[]) => {
      setReferrals((prev) => {
        const map = new Map(prev.map((r) => [r.id, r]));
        let changed = false;
        for (const fr of fbRefs) {
          if (fr?.id && (!map.has(fr.id) || JSON.stringify(map.get(fr.id)) !== JSON.stringify(fr))) {
            map.set(fr.id, fr);
            changed = true;
          }
        }
        return changed ? Array.from(map.values()) : prev;
      });
    };

    const mergeSportsBets = (fbBets: SportsBet[]) => {
      setSportsBets((prev) => {
        const map = new Map(prev.map((b) => [b.id, b]));
        let changed = false;
        for (const fb of fbBets) {
          const cur = map.get(fb.id);
          if (!cur || (cur.status === 'pending' && fb.status !== 'pending')) {
            map.set(fb.id, fb);
            changed = true;
          }
        }
        if (!changed && prev.length === map.size) return prev;
        const merged = Array.from(map.values())
          .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0))
          .slice(0, 150);
        safeLocalStorageSet('ewi777_sports_bets', JSON.stringify(merged));
        return merged;
      });
    };

    if (isPrivileged) {
      unsubs.push(
        subscribeUsersInFirebase((fbUsers) => {
          if (Date.now() - lastUsersMutationAtRef.current < 900) return;
          if (!Array.isArray(fbUsers)) return;

          setAllUsers((prev) => {
            const map = new Map(prev.map((u) => [u.id, u]));
            let changed = false;
            for (const fu of fbUsers) {
              if (!fu?.id || deletedUserIdsRef.current.has(fu.id)) continue;
              const cur = map.get(fu.id);
              const curTs = Number(cur?.updatedAt || 0);
              const fuTs = Number(fu?.updatedAt || 0);
              if (cur && curTs > 0 && fuTs > 0 && fuTs < curTs) continue;
              if (!cur || JSON.stringify(cur) !== JSON.stringify(fu)) {
                map.set(fu.id, fu);
                changed = true;
              }
            }
            return changed ? Array.from(map.values()) : prev;
          });

          if (userRef.current.isLoggedIn && userRef.current.id) {
            const normCurPhone = normalizePhone(userRef.current.phone || '');
            const matched = fbUsers.find(
              (fu) =>
                fu.id === userRef.current.id ||
                (userRef.current.uid && fu.uid === userRef.current.uid) ||
                (normCurPhone && fu.phone && normalizePhone(fu.phone) === normCurPhone)
            );
            mergeRemoteMatchedUser(matched);
          }
        })
      );
      unsubs.push(subscribeDepositsInFirebase(mergeDeposits));
      unsubs.push(subscribeWithdrawsInFirebase(mergeWithdraws));
      unsubs.push(subscribeSupportMessagesInFirebase(mergeSupport));
      unsubs.push(subscribeSupportTicketsInFirebase(mergeSupportTickets));
      unsubs.push(subscribeWingoBetsInFirebase(mergeWingoBets));
      unsubs.push(subscribeTransactionsInFirebase(mergeTransactions));
      unsubs.push(subscribeNotificationsInFirebase(mergeNotifications));
      unsubs.push(
        subscribeAdminAccessLogsInFirebase((fbLogs) => {
          setAdminAccessLogs((prev) => {
            const map = new Map<string, AdminAccessLog>(prev.map((l) => [l.id, l]));
            let changed = false;
            for (const fl of fbLogs) {
              if (fl?.id && !map.has(fl.id)) {
                map.set(fl.id, fl);
                changed = true;
              }
            }
            if (!changed && prev.length === map.size) return prev;
            return Array.from(map.values())
              .sort((a, b) => (Number(b.enteredAtMs) || 0) - (Number(a.enteredAtMs) || 0))
              .slice(0, 200);
          });
        })
      );
      unsubs.push(subscribeReferralsInFirebase(mergeReferrals));
      unsubs.push(subscribeSportsBetsInFirebase(mergeSportsBets));
      unsubs.push(
        subscribeUsdtBindRequestsInFirebase((fbReqs) => {
          setUsdtBindRequests((prev) => {
            const map = new Map<string, UsdtBindRequest>(prev.map((r) => [r.id, r]));
            let changed = false;
            for (const fr of fbReqs) {
              if (!fr?.id) continue;
              const cur = map.get(fr.id);
              if (!cur || JSON.stringify(cur) !== JSON.stringify(fr)) {
                map.set(fr.id, fr);
                changed = true;
              }
            }
            if (!changed && prev.length === map.size) return prev;
            return Array.from(map.values()).sort(
              (a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0)
            );
          });
        })
      );
      unsubs.push(
        subscribeEwalletModifyRequestsInFirebase((fbReqs) => {
          setEwalletModifyRequests((prev) => {
            const map = new Map<string, EwalletModifyRequest>(prev.map((r) => [r.id, r]));
            let changed = false;
            for (const fr of fbReqs) {
              if (!fr?.id) continue;
              const cur = map.get(fr.id);
              if (!cur || JSON.stringify(cur) !== JSON.stringify(fr)) {
                map.set(fr.id, fr);
                changed = true;
              }
            }
            if (!changed && prev.length === map.size) return prev;
            return Array.from(map.values()).sort(
              (a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0)
            );
          });
        })
      );
    }

    if (isPrivileged) {
      unsubs.push(
        subscribeMarketPoolsInFirebase((fbPools) => {
          setMarketPools((prev) => ({ ...prev, ...fbPools }));
        })
      );
      unsubs.push(
        subscribeCrashStateInFirebase('aviator', (st) => {
          setCrashPoolStates((prev) => ({ ...prev, aviator: st }));
        })
      );
      unsubs.push(
        subscribeCrashStateInFirebase('luckyjet', (st) => {
          setCrashPoolStates((prev) => ({ ...prev, luckyjet: st }));
        })
      );
    }

    return () => {
      unsubs.forEach((fn) => {
        try {
          fn();
        } catch {}
      });
    };
  }, [isAdminLoggedIn, user.isLoggedIn, user.id, user.inviteCode]);

  // Global Admin Full-Member Reset Epoch Watcher: wipes cached member session when epoch increments
  useEffect(() => {
    const remoteEpoch = Number(adminSettings.membersResetEpoch || 0);
    if (remoteEpoch <= 0) return;
    let localEpoch = 0;
    try {
      localEpoch = Number(localStorage.getItem('ewi777_members_reset_epoch') || '0');
    } catch {}
    if (remoteEpoch > localEpoch) {
      try {
        localStorage.setItem('ewi777_members_reset_epoch', String(remoteEpoch));
      } catch {}
      if (!isPrivilegedSessionHost(isAdminLoggedInRef.current, userRef.current)) {
        const hadSession = Boolean(userRef.current?.isLoggedIn);
        [
          'ewi777_user',
          'ewi777_all_users',
          'ewi777_deposits',
          'ewi777_withdraws',
          'ewi777_transactions',
          'ewi777_referrals',
          'ewi777_notifications',
          'ewi777_support_messages',
          'ewi777_support_tickets',
          'ewi777_usdt_bind_requests',
          'ewi777_ewallet_modify_requests',
          'ewi777_fd_hide_date'
        ].forEach((k) => {
          try {
            localStorage.removeItem(k);
          } catch {}
        });
        setAllUsers([]);
        setDepositRequests([]);
        setWithdrawRequests([]);
        setTransactions([]);
        setReferrals([]);
        setNotifications([]);
        setSupportMessages([]);
        setSupportTickets([]);
        setUsdtBindRequests([]);
        setEwalletModifyRequests([]);
        setUser(INITIAL_GUEST_USER);
        if (hadSession) {
          setFirstDepositModalOpen(false);
          setActiveTab('login');
          window.location.hash = '#/login';
          showToast('Platform members reset by Administrator. Please register again.');
        }
      }
    }
  }, [adminSettings.membersResetEpoch]);

  // Track latest official API issue & next period per WinGo mode
  const apiNextPeriodRef = useRef<Partial<Record<WinGoMode, string>>>({});
  const apiLatestResultsRef = useRef<Partial<Record<WinGoMode, Map<string, number>>>>({});
  const settledPeriodsRef = useRef<Set<string>>(new Set());
  const wingoApiStatusRef = useRef(wingoApiStatus);
  useEffect(() => {
    wingoApiStatusRef.current = wingoApiStatus;
  }, [wingoApiStatus]);

  const wingoSyncedHeadRef = useRef<Partial<Record<WinGoMode, string>>>({});
  const wingoFbPushTimerRef = useRef<Partial<Record<WinGoMode, ReturnType<typeof setTimeout>>>>({});
  const lastAdminHbFbAtRef = useRef<number>(0);
  const lastPlayCheckAtRef = useRef<number>(0);

  const reportPlaySession = async (gameName: string, force: boolean = false): Promise<boolean> => {
    const curU = userRef.current;
    if (!curU.isLoggedIn || !curU.id) return false;
    if (curU.isLocked) return true;
    const now = Date.now();
    if (!force && now - lastPlayCheckAtRef.current < 15_000) return false;
    lastPlayCheckAtRef.current = now;
    try {
      const res = await fetch(apiUrl('/api/security/session-check'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: curU.id,
          uid: curU.uid,
          phone: curU.phone,
          deviceSessionId: getClientDeviceSessionId(),
          deviceName: getClientDeviceName(),
          isPlaying: true,
          activeGame: gameName
        })
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (res.status === 423 || data?.locked) {
        const lockReason = data?.lockReason || 'Security Lock: Simultaneous login/play detected on 2 mobile devices.';
        const lockedUser = syncUserEverywhere({
          ...userRef.current,
          ...(data?.user || {}),
          isLocked: true,
          lockReason,
          lockedAt: data?.user?.lockedAt || new Date().toISOString(),
          lockedAtMs: data?.user?.lockedAtMs || Date.now(),
          updatedAt: Date.now()
        });
        userRef.current = lockedUser;
        setUser(lockedUser);
        showToast(lockReason);
        return true;
      }
    } catch {}
    return false;
  };

  const refreshUserLockStatus = async (): Promise<boolean> => {
    const curU = userRef.current;
    if (!curU.isLoggedIn || !curU.id) return false;
    try {
      const res = await fetch(
        apiUrl(`/api/users?userId=${encodeURIComponent(curU.id)}&ts=${Date.now()}`),
        { cache: 'no-store' }
      );
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json().catch(() => null);
        const srv = Array.isArray(data?.users) ? data.users[0] : null;
        if (srv) {
          const nextU = syncUserEverywhere({
            ...curU,
            isLocked: Boolean(srv.isLocked),
            lockReason: srv.lockReason || '',
            lockedAt: srv.lockedAt || '',
            lockedAtMs: srv.lockedAtMs || 0,
            isBanned: Boolean(srv.isBanned),
            banReason: srv.banReason || '',
            updatedAt: Math.max(Number(curU.updatedAt || 0), Number(srv.updatedAt || Date.now()))
          });
          userRef.current = nextU;
          setUser(nextU);
          return Boolean(nextU.isLocked);
        }
      }
    } catch {}
    return Boolean(userRef.current.isLocked);
  };

  const fetchWingoModeFromApi = async (mode: WinGoMode): Promise<WinGoResult[] | null> => {
    const fetched = await fetchLotteryHistory('wingo', mode);
    if (!fetched || !Array.isArray(fetched.list) || fetched.list.length === 0) return null;

    const batchSource: 'api' | 'local' = fetched.source === 'api' || fetched.source === 'cache' ? 'api' : 'local';
    const mapped: WinGoResult[] = fetched.list
      .map((item: any) => {
        const issue = String(item?.issueNumber ?? item?.issue ?? item?.periodNumber ?? '').trim();
        const num = Number(item?.number ?? item?.num ?? NaN);
        if (!issue || Number.isNaN(num)) return null;
        const safeNum = Math.min(9, Math.max(0, Math.round(num)));
        const { color, size } = deriveWingoMeta(safeNum);
        const itemSrc: 'api' | 'local' =
          item?.source === 'api' ? 'api' : item?.source === 'synced' || item?.source === 'local' ? 'local' : batchSource;
        return {
          periodNumber: issue,
          number: safeNum,
          color,
          size,
          time: String(item?.time || item?.drawTime || item?.createTime || new Date().toTimeString().slice(0, 8)),
          mode,
          premium: item?.premium !== undefined ? String(item.premium) : undefined,
          source: itemSrc
        } as WinGoResult;
      })
      .filter((x): x is WinGoResult => x !== null)
      .slice(0, 500);

    return mapped.length > 0 ? mapped : null;
  };

  const persistWingoHistoryEverywhere = (
    mode: WinGoMode,
    mergedHistory: WinGoResult[],
    allowFirebaseWrite = false
  ) => {
    const top500 = mergedHistory.slice(0, 500);
    if (!top500.length) return;
    const head = top500[0];
    const sig = `${head.periodNumber}:${top500.length}:${head.source || ''}`;
    if (wingoSyncedHeadRef.current[mode] === sig) return;
    wingoSyncedHeadRef.current[mode] = sig;

    // Only push official API draws to the shared server history endpoint
    const pushList = top500.slice(0, 80).filter((r) => r.source === 'api');
    if (pushList.length > 0) {
      fetch(apiUrl('/api/wingo/history/push'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          list: pushList.map((r) => ({
            issueNumber: r.periodNumber,
            number: r.number,
            time: r.time,
            source: 'api',
            ...(r.premium !== undefined ? { premium: r.premium } : {})
          }))
        })
      }).catch(() => {});
    }

    const canWriteFb =
      allowFirebaseWrite &&
      (userRef.current.isLoggedIn || isAdminLoggedInRef.current) &&
      (head.source === 'api' || isAdminLoggedInRef.current) &&
      getKnownWingoHeadPeriodInFirebase(mode) !== head.periodNumber;

    if (!canWriteFb) return;

    const existingTimer = wingoFbPushTimerRef.current[mode];
    if (existingTimer) clearTimeout(existingTimer);
    // Random stagger prevents all concurrent tabs from writing the same round simultaneously
    const staggerMs = isAdminLoggedInRef.current ? 400 : 1800 + Math.floor(Math.random() * 2800);
    wingoFbPushTimerRef.current[mode] = setTimeout(() => {
      delete wingoFbPushTimerRef.current[mode];
      const latestHistory = wingoMarketsRef.current[mode]?.history || top500;
      const latestHead = latestHistory[0];
      if (!latestHead) return;
      if (getKnownWingoHeadPeriodInFirebase(mode) === latestHead.periodNumber) return;
      saveWingoHistoryToFirebase(mode, latestHistory).catch(() => {});
    }, staggerMs);
  };

  const applyResolvedWingoOutcome = (mode: WinGoMode, resolvingPeriod: string, resolvedNumber: number, resolvedTime?: string) => {
    const settleKey = `${mode}:${resolvingPeriod}`;
    const pendingForPeriod = betsRef.current.filter(
      (b) => b.periodNumber === resolvingPeriod && b.mode === mode && b.status === 'pending'
    );
    if (settledPeriodsRef.current.has(settleKey) && pendingForPeriod.length === 0) return;
    settledPeriodsRef.current.add(settleKey);
    if (settledPeriodsRef.current.size > 200) {
      const first = settledPeriodsRef.current.values().next().value;
      if (first) settledPeriodsRef.current.delete(first);
    }

    const safeNum = Math.min(9, Math.max(0, Math.round(resolvedNumber)));
    const { color, size } = deriveWingoMeta(safeNum);
    const timeStr = resolvedTime || new Date().toTimeString().slice(0, 8);

    const userRoundBets = pendingForPeriod.filter(
      (b) => !userRef.current.id || b.userId === userRef.current.id
    );

    const evalBetOutcome = (b: WinGoBet): { won: boolean; winAmount: number } => {
      let won = false;
      let odds = 1.89;
      if (b.type === 'number') {
        won = Number(b.value) === safeNum;
        odds = 9;
      } else if (b.type === 'size') {
        won = b.value === size;
        odds = 1.89;
      } else if (b.type === 'color') {
        if (b.value === 'green') {
          if ([1, 3, 7, 9].includes(safeNum)) {
            won = true;
            odds = 1.89;
          } else if (safeNum === 5) {
            won = true;
            odds = 1.5;
          }
        } else if (b.value === 'red') {
          if ([2, 4, 6, 8].includes(safeNum)) {
            won = true;
            odds = 1.89;
          } else if (safeNum === 0) {
            won = true;
            odds = 1.5;
          }
        } else if (b.value === 'violet') {
          if ([0, 5].includes(safeNum)) {
            won = true;
            odds = 4.5;
          }
        }
      }
      return { won, winAmount: won ? +(b.totalAmount * odds).toFixed(2) : 0 };
    };

    let userWinTotal = 0;
    let userWagerTotal = 0;
    for (const ub of userRoundBets) {
      userWagerTotal += ub.totalAmount;
      const { winAmount } = evalBetOutcome(ub);
      userWinTotal += winAmount;
    }
    userWinTotal = +userWinTotal.toFixed(2);

    const settledBetWrites: WinGoBet[] = [];
    const nextBetsList = betsRef.current.map((b) => {
      if (b.periodNumber === resolvingPeriod && b.mode === mode && b.status === 'pending') {
        const { won, winAmount } = evalBetOutcome(b);
        const nextBet: WinGoBet = {
          ...b,
          status: won ? ('won' as const) : ('lost' as const),
          winAmount,
          resultNumber: safeNum,
          resultColor: color,
          resultSize: size
        };
        settledBetWrites.push(nextBet);
        return nextBet;
      }
      return b;
    });
    betsRef.current = nextBetsList;
    setBets(nextBetsList);
    if (settledBetWrites.length > 0) {
      settledBetWrites.forEach((sb) => saveWingoBetToFirebase(sb).catch(() => {}));
    }

    if (userRoundBets.length > 0 && userRef.current.id) {
      // Check Energy Boost Top-3 Winning Bonus
      let energyBonus = 0;
      let energyRankHit = 0;
      let energyBonusPct = 0;
      const winningNumBets = userRoundBets.filter(
        (ub) => ub.type === 'number' && Number(ub.value) === safeNum
      );
      if (winningNumBets.length > 0) {
        const roundEnergy = computeUserRoundEnergy(userRoundBets, mode, resolvingPeriod);
        if (roundEnergy > 0) {
          const panelAtLock = computeLocalEnergyPanel({
            mode,
            periodNumber: resolvingPeriod,
            timeRemaining: 0,
            userBets: userRoundBets
          });
          const rankEntry = panelAtLock.digits.find((d) => d.digit === safeNum);
          if (rankEntry && rankEntry.rank >= 1 && rankEntry.rank <= 3) {
            energyRankHit = rankEntry.rank;
            energyBonusPct = ENERGY_RANK_BONUS_PCT[rankEntry.rank] || 0;
            const winNumStake = winningNumBets.reduce(
              (sum, b) => sum + Math.max(0, Number(b.totalAmount) || 0),
              0
            );
            // Fee deducted (2% platform fee)
            energyBonus = +(winNumStake * (energyBonusPct / 100) * 0.98).toFixed(2);
          }
        }
      }

      const combinedWinCredit = +(userWinTotal + energyBonus).toFixed(2);
      const tzOffset =
        typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number'
          ? adminSettingsRef.current.timezoneOffsetMinutes
          : 360;
      const todayKey = getLocalDateStr(new Date(), tzOffset);
      const prevStreak = userRef.current.lastWinGoStreakDate === todayKey ? Number(userRef.current.winGoStreakCount || 0) : 0;
      const nextStreak = userWinTotal > 0 ? prevStreak + 1 : 0;

      const nextBal =
        combinedWinCredit > 0
          ? +(Number(userRef.current.balance || 0) + combinedWinCredit).toFixed(2)
          : Number(userRef.current.balance || 0);
      const nextTurnoverComp =
        (userRef.current.turnoverCompleted || 0) + (combinedWinCredit > 0 ? combinedWinCredit : 0);

      const atomicUser = syncUserEverywhere({
        ...userRef.current,
        balance: nextBal,
        turnoverCompleted: nextTurnoverComp,
        winGoStreakCount: nextStreak,
        lastWinGoStreakDate: todayKey
      });
      userRef.current = atomicUser;
      setUser(atomicUser);

      if (userWinTotal > 0) {
        const winTx: Transaction = {
          id: `tx_${Date.now()}_${mode}`,
          userId: atomicUser.id,
          type: 'lottery_win',
          title: `WinGo ${mode} Prize Won!`,
          detail: `Period ${resolvingPeriod.slice(-5)} Result: ${safeNum} (${color.toUpperCase()})`,
          amount: userWinTotal,
          balanceAfter: +(nextBal - energyBonus).toFixed(2),
          time: new Date().toLocaleString(),
          status: 'success'
        };
        setTransactions((txs) => [winTx, ...txs]);
        saveTransactionToFirebase(winTx).catch(() => {});
        confetti({ particleCount: 75, spread: 65 });
      }

      if (energyBonus > 0 && energyRankHit > 0) {
        const eNow = Date.now();
        const energyTx: Transaction = {
          id: `tx_${eNow}_energy_${mode}`,
          userId: atomicUser.id,
          type: 'lottery_win',
          title: `Energy Boost #${energyRankHit} Bonus (+${energyBonusPct}%)`,
          detail: `WinGo ${mode} #${resolvingPeriod.slice(-5)} • Winning #${safeNum} (fee deducted)`,
          amount: energyBonus,
          balanceAfter: nextBal,
          time: new Date(eNow).toLocaleString(),
          status: 'success'
        };
        setTransactions((txs) => [energyTx, ...txs]);
        saveTransactionToFirebase(energyTx).catch(() => {});
        const eNotif: AppNotification = {
          id: `notif_energy_${resolvingPeriod}_${mode}`,
          userId: atomicUser.id,
          title: `Energy Boost #${energyRankHit} Bonus!`,
          message: `You won +৳${energyBonus.toFixed(2)} (+${energyBonusPct}%) Energy Boost bonus on number ${safeNum}!`,
          type: 'bonus',
          read: false,
          createdAtMs: eNow,
          time: new Date(eNow).toLocaleString()
        };
        setNotifications((prev) => [eNotif, ...prev.filter((n) => n.id !== eNotif.id)].slice(0, 50));
        saveNotificationToFirebase(eNotif).catch(() => {});
      }

      setWingoResultPopup({
        periodNumber: resolvingPeriod,
        mode,
        status: combinedWinCredit > 0 ? 'won' : 'lost',
        amount: combinedWinCredit > 0 ? combinedWinCredit : userWagerTotal,
        resultNumber: safeNum,
        resultColor: color,
        resultSize: size
      });
    }

    const newResult: WinGoResult = {
      periodNumber: resolvingPeriod,
      number: safeNum,
      color,
      size,
      time: timeStr,
      mode,
      source: apiLatestResultsRef.current[mode]?.has(resolvingPeriod) ? 'api' : 'local'
    };

    const currentHistory = wingoMarketsRef.current[mode]?.history || [];
    const dedupedOutside = mergeWingoResults500(currentHistory, [newResult], mode);

    setWingoMarkets((prev) => {
      const cur = prev[mode];
      if (!cur) return prev;
      const dedupedHistory = mergeWingoResults500(cur.history, [newResult], mode);
      return {
        ...prev,
        [mode]: {
          ...cur,
          history: dedupedHistory
        }
      };
    });

    persistWingoHistoryEverywhere(
      mode,
      dedupedOutside,
      newResult.source === 'api' || userRoundBets.length > 0 || isAdminLoggedInRef.current
    );
  };

  const syncWingoFromApi = async (targetMode?: WinGoMode) => {
    const targetModes = targetMode ? [targetMode] : WINGO_MODES;
    await Promise.all(
      targetModes.map(async (mode) => {
        setWingoApiStatus((prev) => ({ ...prev, [mode]: prev[mode] === 'live' ? 'live' : 'syncing' }));
        const liveList = await fetchWingoModeFromApi(mode);
        if (!liveList || liveList.length === 0) {
          setWingoApiStatus((prev) => ({ ...prev, [mode]: prev[mode] === 'live' ? 'live' : 'fallback' }));
          return;
        }

        const hasOfficialApi = liveList.some((x) => x.source === 'api');
        if (!hasOfficialApi) {
          setWingoApiStatus((prev) => ({ ...prev, [mode]: prev[mode] === 'live' ? 'live' : 'fallback' }));
          return;
        }

        const apiOnlyList = liveList.filter((x) => x.source === 'api');
        const lookupMap = new Map<string, number>();
        apiOnlyList.forEach((item) => lookupMap.set(item.periodNumber, item.number));
        apiLatestResultsRef.current[mode] = lookupMap;

        const latestIssue = apiOnlyList[0].periodNumber;
        const nextPeriod = nextIssueFromLatest(latestIssue);
        if (nextPeriod) {
          apiNextPeriodRef.current[mode] = nextPeriod;
        }

        // Reconcile any pending bets whose official API result just arrived
        const pendingForApiIssues = betsRef.current.filter(
          (b) => b.mode === mode && b.status === 'pending' && lookupMap.has(b.periodNumber)
        );
        if (pendingForApiIssues.length > 0) {
          const settledPeriods = new Set<string>();
          pendingForApiIssues.forEach((b) => {
            if (!settledPeriods.has(b.periodNumber)) {
              settledPeriods.add(b.periodNumber);
              const apiNum = lookupMap.get(b.periodNumber);
              const apiRow = apiOnlyList.find((x) => x.periodNumber === b.periodNumber);
              if (apiNum !== undefined) {
                applyResolvedWingoOutcome(mode, b.periodNumber, apiNum, apiRow?.time);
              }
            }
          });
        }

        setWingoApiStatus((prev) => ({ ...prev, [mode]: 'live' }));
        setWingoLastSyncTime(new Date().toLocaleTimeString());

        const existingHist = wingoMarketsRef.current[mode]?.history || [];
        const mergedOutside = mergeWingoResults500(existingHist, apiOnlyList, mode);

        setWingoMarkets((prev) => {
          const cur = prev[mode];
          if (!cur) return prev;
          const nextApiPeriod = apiNextPeriodRef.current[mode] || cur.period;
          const merged500 = mergeWingoResults500(cur.history, apiOnlyList, mode);
          return {
            ...prev,
            [mode]: {
              ...cur,
              period: nextApiPeriod,
              history: merged500
            }
          };
        });

        persistWingoHistoryEverywhere(mode, mergedOutside, true);
      })
    );
  };

  useEffect(() => {
    const onQuotaExceeded = () => {
      showToast('Cloud sync quota paused temporarily — local & server mode active.');
    };
    window.addEventListener('ewi-firestore-quota-exceeded', onQuotaExceeded);

    // Hydrate all 4 WinGo modes up to 500 records from Firebase on boot
    WINGO_MODES.forEach((mode) => {
      getWingoHistoryFromFirebase(mode)
        .then((fbItems) => {
          if (!fbItems || fbItems.length === 0) return;
          setWingoMarkets((prev) => {
            const cur = prev[mode];
            if (!cur) return prev;
            const merged = mergeWingoResults500(cur.history, fbItems, mode);
            return { ...prev, [mode]: { ...cur, history: merged } };
          });
        })
        .catch(() => {});
    });
    syncWingoFromApi();
    const apiPoll = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      syncWingoFromApi();
    }, 10000);
    return () => {
      window.removeEventListener('ewi-firestore-quota-exceeded', onQuotaExceeded);
      clearInterval(apiPoll);
      Object.values(wingoFbPushTimerRef.current).forEach((t) => {
        if (t) clearTimeout(t);
      });
    };
  }, []);

  useEffect(() => {
    const unsub = subscribeWingoHistoryInFirebase(activeWingoMode, (fbItems) => {
      if (!fbItems || fbItems.length === 0) return;
      setWingoMarkets((prev) => {
        const cur = prev[activeWingoMode];
        if (!cur) return prev;
        const merged = mergeWingoResults500(cur.history, fbItems, activeWingoMode);
        return { ...prev, [activeWingoMode]: { ...cur, history: merged } };
      });
    });
    return () => unsub();
  }, [activeWingoMode]);

  // Comprehensive URL Routing & Strict Auth Gate (No guest entry to Home, WinGo, Aviator, or Binary)
  useEffect(() => {
    const handleUrlRoute = () => {
      const searchParams = new URLSearchParams(window.location.search);
      const hash = window.location.hash || '';
      const readInviteParam = (params: URLSearchParams) =>
        params.get('invitationCode') ||
        params.get('inviteCode') ||
        params.get('invite') ||
        params.get('ref') ||
        params.get('r') ||
        params.get('code') ||
        params.get('r_code');

      let code = readInviteParam(searchParams);

      if (!code && hash.includes('?')) {
        const hashQuery = hash.split('?')[1];
        const hashParams = new URLSearchParams(hashQuery);
        code = readInviteParam(hashParams);
      }

      if (code) {
        setInvitationParam(code.trim());
        sessionStorage.setItem('win777_invite_code', code.trim());
      }

      const pathnameLower = (window.location.pathname || '').toLowerCase();
      const target = resolveCurrentRoute(userRef.current.isLoggedIn);
      setActiveTabRaw(target);
      if (
        !userRef.current.isLoggedIn &&
        target === 'login' &&
        hash !== '#/login' &&
        !hash.toLowerCase().includes('admin-ewi777-panel-009') &&
        !pathnameLower.includes('admin-ewi777-panel-009') &&
        !hash.toLowerCase().includes('mentor-ewi777-panel') &&
        !pathnameLower.includes('mentor-ewi777-panel') &&
        !hash.toLowerCase().includes('mentor-ewi-panel-009') &&
        !pathnameLower.includes('mentor-ewi-panel-009')
      ) {
        window.location.hash = '#/login';
      }
    };

    handleUrlRoute();
    window.addEventListener('hashchange', handleUrlRoute);
    window.addEventListener('popstate', handleUrlRoute);
    return () => {
      window.removeEventListener('hashchange', handleUrlRoute);
      window.removeEventListener('popstate', handleUrlRoute);
    };
  }, []);

  // Auto-logout immediately whenever active user becomes banned
  useEffect(() => {
    if (user.isLoggedIn && user.isBanned) {
      const reasonSuffix = user.banReason ? ` (${user.banReason})` : '';
      const msg = `আপনার আইডিটি ব্যান (Ban) করা হয়েছে${reasonSuffix}। সাপোর্টে যোগাযোগ করুন।`;
      try {
        localStorage.setItem('ewi777_ban_notice', msg);
      } catch {}
      setBanNotice(msg);
      setFirstDepositModalOpen(false);
      setUser({ ...INITIAL_GUEST_USER, isLoggedIn: false });
      showToast('This account has been banned.');
      setActiveTabRaw('login');
      if (window.location.hash !== '#/login') {
        window.location.hash = '#/login';
      }
    }
  }, [user.isLoggedIn, user.isBanned, user.banReason]);

  // Reactive Strict Auth Guard & Per-ID Mentor Guard
  useEffect(() => {
    if (!user.isLoggedIn && !PUBLIC_UNAUTH_TABS.has(activeTab)) {
      setActiveTabRaw('login');
      if (window.location.hash !== '#/login') {
        window.location.hash = '#/login';
      }
      return;
    }
    if (!canUserAccessMentorPanel(user) && !isAdminLoggedIn) {
      try {
        sessionStorage.removeItem('ewi777_mentor_session');
      } catch {}
    }
  }, [user.isLoggedIn, user.id, user.isMentor, user.role, user.phone, activeTab, isAdminLoggedIn]);

  // Instant, race-free Tab Switcher with strict login & mentor guards, clean pathname normalization & back stack
  const navigateToTab = (tab: string, pushHistory = true, customHash?: string) => {
    let targetTab =
      !userRef.current.isLoggedIn && !PUBLIC_UNAUTH_TABS.has(tab) ? 'login' : tab;
    if (targetTab !== tab) {
      showToast('Please login or register first to access Deshi Win!');
    }
    if (targetTab === 'mentor' && !canUserAccessMentorPanel(userRef.current) && !isAdminLoggedInRef.current) {
      try {
        sessionStorage.removeItem('ewi777_mentor_session');
      } catch {}
      showToast('Mentor Panel is restricted to authorized Mentor accounts only.');
      targetTab = userRef.current.isLoggedIn ? 'account' : 'login';
    }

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
      'sports',
      'gold-market',
      'binary',
      'binary-market'
    ]);
    const currentU = userRef.current;
    if (
      currentU.isLoggedIn &&
      DEPOSIT_GATED_GAME_TABS.has(targetTab) &&
      !isAdminPhoneOwner(currentU) &&
      currentU.role !== 'ADMIN' &&
      !currentU.isMentor &&
      !isAdminLoggedInRef.current
    ) {
      const normPhone = normalizePhone(currentU.phone || '');
      const hasApprovedDep = depositRequestsRef.current.some(
        (d) =>
          d.status === 'approved' &&
          (d.userId === currentU.id ||
            (currentU.uid && d.userId === currentU.uid) ||
            (normPhone && d.userPhone && normalizePhone(d.userPhone) === normPhone) ||
            (normPhone && d.senderNumber && normalizePhone(d.senderNumber) === normPhone))
      );
      const hasDeposited = Number(currentU.totalDeposited || 0) > 0 || hasApprovedDep;
      if (!hasDeposited) {
        window.dispatchEvent(new CustomEvent('deshi-require-deposit'));
        return;
      }
    }

    const prevTab = activeTabRef.current;
    if (pushHistory && prevTab && prevTab !== targetTab) {
      const stack = tabHistoryRef.current;
      if (stack[stack.length - 1] !== prevTab) {
        stack.push(prevTab);
        if (stack.length > 30) stack.shift();
      }
    }

    const existingUsdtHash =
      targetTab === 'usdt-checkout' &&
      !customHash &&
      window.location.hash &&
      window.location.hash.toLowerCase().startsWith('#/pay-usdt-')
        ? window.location.hash
        : undefined;

    const existingPayHash =
      targetTab === 'pay-checkout' &&
      !customHash &&
      window.location.hash &&
      window.location.hash.toLowerCase().startsWith('#/pay/')
        ? window.location.hash
        : undefined;

    const targetHash =
      customHash && targetTab === tab
        ? customHash.startsWith('#')
          ? customHash
          : `#${customHash.startsWith('/') ? customHash : `/${customHash}`}`
        : existingUsdtHash
        ? existingUsdtHash
        : existingPayHash
        ? existingPayHash
        : targetTab === 'home'
        ? '#/'
        : targetTab === 'admin'
        ? '#/admin-ewi777-panel-009'
        : targetTab === 'mentor'
        ? '#/mentor-ewi777-panel'
        : `#/${targetTab}`;

    try {
      const pLower = (window.location.pathname || '/').toLowerCase();
      if (
        pLower !== '/' &&
        !pLower.includes('admin-ewi777-panel-009') &&
        !pLower.includes('mentor-ewi777-panel') &&
        !pLower.includes('mentor-ewi-panel-009')
      ) {
        window.history.replaceState(null, '', `/${targetHash}`);
      } else if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    } catch {
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }

    setIsNavigating(false);
    setActiveTabRaw(targetTab);
    if (targetTab !== prevTab && targetTab !== 'admin') {
      try {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      } catch {
        window.scrollTo(0, 0);
      }
    }
  };

  const setActiveTab = (tab: string, customHash?: string) => {
    navigateToTab(tab, true, customHash);
  };

  const goBack = (fallbackTab = 'home') => {
    const current = activeTabRef.current;
    while (tabHistoryRef.current.length > 0) {
      const candidate = tabHistoryRef.current.pop();
      if (
        candidate &&
        candidate !== current &&
        (userRef.current.isLoggedIn || PUBLIC_UNAUTH_TABS.has(candidate))
      ) {
        navigateToTab(candidate, false);
        return;
      }
    }
    const safeFallback =
      !userRef.current.isLoggedIn && !PUBLIC_UNAUTH_TABS.has(fallbackTab)
        ? 'login'
        : fallbackTab;
    navigateToTab(safeFallback, false);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  // 1. Shared Multi-Asset Binary Trading Synchronizer (Server API + deterministic Vercel fallback)
  useEffect(() => {
    let active = true;
    const stepLocalBinaryTick = () => {
      if (!active) return;
      const bias = (adminSettingsRef.current.binaryNextCandleBias as 'AUTO' | 'BULL' | 'BEAR') || 'AUTO';
      const tzOffset =
        typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number'
          ? adminSettingsRef.current.timezoneOffsetMinutes
          : 360;
      const snap = getSyncedBinarySnapshot(BINARY_MARKETS, Date.now() + serverClockOffsetMsRef.current, bias, tzOffset);
      setBinaryCandleSecRemaining(snap.candleSecRemaining);
      setBinaryMarkets(snap.markets);
    };

    const syncBinaryFromServer = async () => {
      try {
        const res = await fetch(apiUrl('/api/binary/state'), { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) {
          stepLocalBinaryTick();
          return;
        }
        const data = await res.json().catch(() => null);
        if (!active || !data?.success || !data.markets) {
          stepLocalBinaryTick();
          return;
        }

        if (typeof data.serverNow === 'number' && data.serverNow > 1700000000000) {
          const offset = Number(data.serverNow) - Date.now();
          serverClockOffsetMsRef.current = offset;
          setServerClockOffsetMs(offset);
        }

        const nextMap: Record<string, BinaryMarketQuote> = {};
        for (const spec of BINARY_MARKETS) {
          const sm = data.markets[spec.symbol];
          if (sm && Array.isArray(sm.candles)) {
            nextMap[spec.symbol] = {
              symbol: spec.symbol,
              price: Number(sm.price),
              candles: sm.candles,
              changePct: Number(sm.changePct || 0)
            };
          }
        }
        if (Object.keys(nextMap).length > 0) {
          setBinaryMarkets((prev) => ({ ...prev, ...nextMap }));
        }
        if (typeof data.candleSecRemaining === 'number') {
          setBinaryCandleSecRemaining(data.candleSecRemaining);
        }
      } catch {
        stepLocalBinaryTick();
      }
    };

    syncBinaryFromServer();
    const poll = setInterval(syncBinaryFromServer, 1000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, []);

  // Track already resolved periods to guarantee each period resolves exactly once
  const lastResolvedPeriodRef = useRef<Record<WinGoMode, string>>({
    '30s': '',
    '1m': '',
    '3m': '',
    '5m': ''
  });
  const betsRef = useRef(bets);
  betsRef.current = bets;
  const adminSettingsRef = useRef(adminSettings);
  adminSettingsRef.current = adminSettings;
  const userRef = useRef(user);
  userRef.current = user;
  const allUsersRef = useRef(allUsers);
  allUsersRef.current = allUsers;
  const depositRequestsRef = useRef(depositRequests);
  depositRequestsRef.current = depositRequests;
  const withdrawRequestsRef = useRef(withdrawRequests);
  withdrawRequestsRef.current = withdrawRequests;
  const approveDepositRef = useRef<(id: string) => void>(() => {});
  const rejectDepositRef = useRef<(id: string, note?: string) => void>(() => {});
  const updateWithdrawStatusRef = useRef<
    (
      id: string,
      status: 'processing' | 'completed' | 'rejected',
      note?: string,
      turnoverPenalty?: number,
      meta?: {
        payoutTrxId?: string;
        userMessage?: string;
        rejectionReason?: string;
        ewiPayWithdrawId?: string;
        skipAutoRefund?: boolean;
      }
    ) => void
  >(() => {});
  const binaryMarketsRef = useRef(binaryMarkets);
  binaryMarketsRef.current = binaryMarkets;

  const dedupeDepositsList = (list: DepositRequest[]): DepositRequest[] => {
    const out: DepositRequest[] = [];
    for (const item of list) {
      if (!item || !item.id) continue;
      const idx = out.findIndex(
        (d) =>
          d.id === item.id ||
          (d.orderId && item.orderId && d.orderId === item.orderId) ||
          (d.sessionId && item.sessionId && d.sessionId === item.sessionId) ||
          (d.trxId && item.trxId && d.trxId === item.trxId)
      );
      if (idx === -1) {
        out.push(item);
      } else {
        const cur = out[idx];
        const statusRank = (s?: string) =>
          s === 'approved' ? 3 : s === 'rejected' ? 3 : s === 'processing' ? 2 : 1;
        const winner = statusRank(item.status) > statusRank(cur.status) ? item : cur;
        out[idx] = {
          ...cur,
          ...item,
          ...winner,
          orderId: winner.orderId || item.orderId || cur.orderId,
          sessionId: winner.sessionId || item.sessionId || cur.sessionId,
          userId: winner.userId || cur.userId || item.userId,
          rejectionReason: winner.rejectionReason || item.rejectionReason || cur.rejectionReason
        };
      }
    }
    return out.sort((a, b) => (b.id > a.id ? 1 : -1));
  };

  // 1B. Check and settle active binary bets per asset using shared market price & least-bet rule
  useEffect(() => {
    const binInterval = setInterval(() => {
      const now = Date.now();
      setBinaryBets((prevBets) => {
        const hasExpired = prevBets.some((b) => b.status === 'active' && now >= b.endTime);
        if (!hasExpired) return prevBets;

        let balanceDelta = 0;
        const activeBets = prevBets.filter((b) => b.status === 'active');

        const controlMode = adminSettingsRef.current.gameControlModes?.binary || 'HIGH_BET_LOSS';

        const updated = prevBets.map((bet) => {
          if (bet.status === 'active' && now >= bet.endTime) {
            const spec = BINARY_MARKET_MAP[bet.asset];
            const decimals = spec?.decimals ?? 2;
            const step = spec?.volatility ?? 2.5;
            const liveAssetPrice = binaryMarketsRef.current[bet.asset]?.price ?? bet.entryPrice;

            const assetPool = activeBets.filter((b) => b.asset === bet.asset);
            const cleanAssetId = `binary_${bet.asset.replace(/[^a-zA-Z0-9_-]/g, '_')}_live`;
            const remotePool = marketPoolsRef.current[cleanAssetId];
            const remoteFresh =
              remotePool && Date.now() - Number(remotePool.updatedAt || 0) <= Math.max(45_000, bet.durationSeconds * 1000 + 15_000);
            const localUp = assetPool.filter((b) => b.direction === 'UP').reduce((s, b) => s + b.amount, 0);
            const localDown = assetPool.filter((b) => b.direction === 'DOWN').reduce((s, b) => s + b.amount, 0);
            const totalUp = remoteFresh ? Math.max(localUp, Number(remotePool?.selections?.UP || 0)) : localUp;
            const totalDown = remoteFresh ? Math.max(localDown, Number(remotePool?.selections?.DOWN || 0)) : localDown;

            let strikePrice = liveAssetPrice;
            let isWin = false;

            const ctrl = evaluatePoolControl(controlMode, [
              { key: 'UP', total: totalUp },
              { key: 'DOWN', total: totalDown }
            ]);

            if (ctrl.winningKey && totalUp !== totalDown) {
              const winDir = ctrl.winningKey as 'UP' | 'DOWN';
              isWin = bet.direction === winDir;
              if (winDir === 'UP') {
                strikePrice = +(Math.max(liveAssetPrice + step * 0.4, bet.entryPrice + step * (1.25 + Math.random() * 0.8))).toFixed(decimals);
              } else {
                strikePrice = +(Math.min(liveAssetPrice - step * 0.4, bet.entryPrice - step * (1.25 + Math.random() * 0.8))).toFixed(decimals);
              }
            } else {
              isWin =
                (bet.direction === 'UP' && strikePrice > bet.entryPrice) ||
                (bet.direction === 'DOWN' && strikePrice < bet.entryPrice);
            }

            if (isWin) {
              const winAmount = +(bet.amount * (1 + bet.payoutRate)).toFixed(2);
              balanceDelta += winAmount;
              return { ...bet, status: 'won' as const, strikePrice, winAmount };
            } else {
              return { ...bet, status: 'lost' as const, strikePrice, winAmount: 0 };
            }
          }
          return bet;
        });

        if (balanceDelta > 0) {
          const nextBal = +(userRef.current.balance + balanceDelta).toFixed(2);
          const nextTurnoverComp = (userRef.current.turnoverCompleted || 0) + balanceDelta;
          setUser((u) => {
            const updated = syncUserEverywhere({
              ...u,
              balance: +(u.balance + balanceDelta).toFixed(2),
              turnoverCompleted: (u.turnoverCompleted || 0) + balanceDelta
            });
            return updated;
          });
          const winTx: Transaction = {
            id: `tx_${Date.now()}`,
            userId: userRef.current.id,
            type: 'binary_win',
            title: 'Binary Option Win',
            detail: `Market Payout Credited (+৳${balanceDelta.toFixed(2)})`,
            amount: balanceDelta,
            balanceAfter: nextBal,
            time: new Date().toLocaleString(),
            status: 'success'
          };
          setTransactions((txs) => [winTx, ...txs]);
          saveTransactionToFirebase(winTx).catch(() => {});
          confetti({ particleCount: 70, spread: 60 });
        }

        return updated;
      });
    }, 500);

    return () => clearInterval(binInterval);
  }, []);

  // 2. WinGo: 4 Independent Live Markets (30s, 1m, 3m, 5m) Timer & 100% API Resolver
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      const modes: WinGoMode[] = ['30s', '1m', '3m', '5m'];
      const modesToRefresh: WinGoMode[] = [];

      setWingoMarkets((prevMarkets) => {
        const updatedMarkets = { ...prevMarkets };

        modes.forEach((mode) => {
          const current = updatedMarkets[mode];
          if (!current) return;
          const { period: utcPeriod, rem } = getWingoPeriodForTime(mode, now);

          // Active period uses live API next period whenever available
          const activeTargetPeriod = apiNextPeriodRef.current[mode] || utcPeriod;

          // Detect round completion (countdown rolled over to full duration or reached <= 1)
          const rolledOver = rem === current.durationSeconds || current.timeRemaining <= 1;
          const periodChanged =
            (apiNextPeriodRef.current[mode] &&
              apiNextPeriodRef.current[mode] !== current.period &&
              apiLatestResultsRef.current[mode]?.has(current.period)) ||
            (rolledOver && lastResolvedPeriodRef.current[mode] !== current.period);

          if (periodChanged && lastResolvedPeriodRef.current[mode] !== current.period) {
            const resolvingPeriod = current.period;
            lastResolvedPeriodRef.current[mode] = resolvingPeriod;
            modesToRefresh.push(mode);

            const queuedList = adminSettingsRef.current.queuedWingoOutcomes?.[mode];
            const hasQueuedNum = Array.isArray(queuedList) && queuedList.length > 0;
            const outcome =
              adminSettingsRef.current.nextWingoOutcomes?.[mode] ??
              adminSettingsRef.current.nextWingoOutcome ??
              'AUTO';

            const apiOfficialNum = apiLatestResultsRef.current[mode]?.get(resolvingPeriod);

            const hasForcedOutcome =
              typeof outcome === 'number' ||
              outcome === 'GREEN' ||
              outcome === 'RED' ||
              outcome === 'VIOLET' ||
              hasQueuedNum;

            const nextPeriodAfterResolve =
              apiNextPeriodRef.current[mode] && apiNextPeriodRef.current[mode] !== resolvingPeriod
                ? apiNextPeriodRef.current[mode]!
                : nextIssueFromLatest(resolvingPeriod) || utcPeriod;

            const periodHash = resolvingPeriod.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

            if (hasForcedOutcome || apiOfficialNum !== undefined) {
              let resolvedNum = apiOfficialNum ?? periodHash % 10;
              if (typeof outcome === 'number') {
                resolvedNum = Math.min(9, Math.max(0, outcome));
              } else if (outcome === 'GREEN') {
                resolvedNum = [1, 3, 7, 9][periodHash % 4];
              } else if (outcome === 'RED') {
                resolvedNum = [2, 4, 6, 8][periodHash % 4];
              } else if (outcome === 'VIOLET') {
                resolvedNum = periodHash % 2 === 0 ? 0 : 5;
              } else if (hasQueuedNum) {
                resolvedNum = Math.min(9, Math.max(0, Number(queuedList![0])));
                const remainingQueue = queuedList!.slice(1);
                setTimeout(() => {
                  setAdminSettings((prev) => {
                    const next = {
                      ...prev,
                      queuedWingoOutcomes: {
                        ...(prev.queuedWingoOutcomes || {}),
                        [mode]: remainingQueue
                      }
                    };
                    adminSettingsRef.current = next;
                    if (isPrivilegedSessionHost(isAdminLoggedInRef.current, userRef.current)) {
                      fetch(apiUrl('/api/settings'), {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          ...(isAdminLoggedInRef.current ? getAdminAuthHeaders() : {})
                        },
                        body: JSON.stringify({ settings: next })
                      }).catch(() => {});
                      saveAppSettingsToFirebase(next).catch(() => {});
                    }
                    return next;
                  });
                }, 0);
              } else if (apiOfficialNum !== undefined) {
                resolvedNum = apiOfficialNum;
              }

              const { color, size } = deriveWingoMeta(resolvedNum);
              const timeStr = new Date(now).toTimeString().slice(0, 8);
              const newResult: WinGoResult = {
                periodNumber: resolvingPeriod,
                number: resolvedNum,
                color,
                size,
                time: timeStr,
                mode,
                source: apiOfficialNum !== undefined ? 'api' : 'local'
              };

              setTimeout(() => {
                applyResolvedWingoOutcome(mode, resolvingPeriod, resolvedNum, timeStr);
              }, 0);

              const dedupedHistory = mergeWingoResults500(current.history, [newResult], mode);

              updatedMarkets[mode] = {
                ...current,
                period: nextPeriodAfterResolve,
                timeRemaining: rem,
                history: dedupedHistory
              };
            } else {
              // Instant real-time resolution: quick 380ms API check then immediate synced settlement
              const fastFallbackNum = getSyncedWinGoNumber(mode, resolvingPeriod);
              const { color: fbColor, size: fbSize } = deriveWingoMeta(fastFallbackNum);
              const fastTimeStr = new Date(now).toTimeString().slice(0, 8);

              updatedMarkets[mode] = {
                ...current,
                period: nextPeriodAfterResolve,
                timeRemaining: rem
              };

              setTimeout(async () => {
                let finalNum: number | undefined = apiLatestResultsRef.current[mode]?.get(resolvingPeriod);
                let finalTime: string | undefined = fastTimeStr;
                if (finalNum === undefined) {
                  for (let attempt = 0; attempt < 2 && finalNum === undefined; attempt++) {
                    if (attempt > 0) {
                      await new Promise<void>((r) => setTimeout(r, 450));
                    }
                    try {
                      const freshList = await Promise.race([
                        fetchWingoModeFromApi(mode),
                        new Promise<null>((resolve) => setTimeout(() => resolve(null), 650))
                      ]);
                      if (freshList && freshList.length > 0) {
                        const apiRows = freshList.filter((item) => item.source === 'api');
                        if (apiRows.length > 0) {
                          const lookupMap = new Map<string, number>();
                          apiRows.forEach((item) => lookupMap.set(item.periodNumber, item.number));
                          apiLatestResultsRef.current[mode] = lookupMap;
                          const nextP = nextIssueFromLatest(apiRows[0].periodNumber);
                          if (nextP) apiNextPeriodRef.current[mode] = nextP;
                          const matched = apiRows.find((x) => x.periodNumber === resolvingPeriod);
                          if (matched) {
                            finalNum = matched.number;
                            finalTime = matched.time;
                          }
                        }
                      }
                    } catch {}
                  }
                }
                const chosenNum = finalNum !== undefined ? finalNum : fastFallbackNum;
                const meta = finalNum !== undefined ? deriveWingoMeta(chosenNum) : { color: fbColor, size: fbSize };
                applyResolvedWingoOutcome(mode, resolvingPeriod, chosenNum, finalTime);
                setWingoMarkets((prevM) => {
                  const cm = prevM[mode];
                  if (!cm) return prevM;
                  const row: WinGoResult = {
                    periodNumber: resolvingPeriod,
                    number: chosenNum,
                    color: meta.color,
                    size: meta.size,
                    time: finalTime || fastTimeStr,
                    mode
                  };
                  const merged = mergeWingoResults500(cm.history, [row], mode);
                  return {
                    ...prevM,
                    [mode]: {
                      ...cm,
                      period: apiNextPeriodRef.current[mode] || cm.period,
                      history: merged
                    }
                  };
                });
              }, 0);
            }
          } else {
            updatedMarkets[mode] = {
              ...current,
              period: apiNextPeriodRef.current[mode] || activeTargetPeriod,
              timeRemaining: rem
            };
          }
        });

        return updatedMarkets;
      });

      if (modesToRefresh.length > 0) {
        setTimeout(() => {
          modesToRefresh.forEach((m) => syncWingoFromApi(m));
        }, 1200);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Auth: Login (Strictly only registered IDs can log in across server + local; no auto-create)
  const performLogin = async (phoneOrEmail: string, pass: string, _remember: boolean) => {
    if (!phoneOrEmail || !pass) {
      return { success: false, message: 'Please enter phone/email and password' };
    }

    const trimmed = phoneOrEmail.trim();
    const normInput = trimmed.includes('@') ? trimmed.toLowerCase() : normalizePhone(trimmed);

    let existing: User | undefined = allUsers.find((u) => {
      const uPhoneNorm = normalizePhone(u.phone || '');
      const uEmailNorm = (u.email || '').toLowerCase();
      return (normInput && (uPhoneNorm === normInput || uEmailNorm === normInput)) || u.uid === trimmed;
    });

    try {
      let tz = '';
      let clientUtcOffset: number | undefined;
      try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        clientUtcOffset = -new Date().getTimezoneOffset();
      } catch {}
      const ipIntel = await detectClientIpIntel().catch(() => ({} as ClientIpIntelPayload));
      const fallbackPubIp =
        resolvedClientIpv4Ref.current ||
        (visitorIpInfo.ip && visitorIpInfo.ip !== 'Unknown' ? visitorIpInfo.ip : '');
      const res = await fetchWithTimeout(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminIpv4Header() },
        body: JSON.stringify({
          identifier: trimmed,
          password: pass,
          clientTimezone: tz,
          clientUtcOffset,
          clientPublicIp: ipIntel.publicIp || fallbackPubIp || undefined,
          clientIpIntel: ipIntel,
          deviceName: getClientDeviceName(),
          deviceSessionId: getClientDeviceSessionId()
        })
      }, 10000);
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (!data) throw new Error('Invalid JSON');
        if (!res.ok || !data.success) {
          if (res.status === 423 || data.locked) {
            const lockReason = data.lockReason || 'Account locked due to concurrent mobile access.';
            if (data.user) {
              const lockedUser = syncUserEverywhere({
                ...INITIAL_USER,
                ...data.user,
                isLocked: true,
                lockReason,
                isLoggedIn: true
              });
              setUser(lockedUser);
              showToast(lockReason);
              return { success: true, message: 'Account security locked' };
            }
            return { success: false, message: lockReason };
          }
          if (res.status === 403 || data.banned || String(data.message || '').toLowerCase().includes('banned')) {
            const reasonSuffix = data.banReason ? ` (${data.banReason})` : '';
            const banMsg = `আপনার আইডিটি ব্যান (Ban) হয়ে গেছে${reasonSuffix}। দয়া করে Customer Care-এ যোগাযোগ করুন।`;
            try {
              localStorage.setItem('ewi777_ban_notice', banMsg);
            } catch {}
            setBanNotice(banMsg);
            return {
              success: false,
              message: banMsg
            };
          }
          return {
            success: false,
            message: data.message || 'Account not found or invalid password. Please register first.'
          };
        }
        if (data.user) {
          existing = data.user;
        }
      }
    } catch {
      // Static deploy / offline fallback uses local allUsers
    }

    if (!existing) {
      try {
        const fbUsers = await fetchAllUsersFromFirebase();
        existing = fbUsers.find((u) => {
          const uPhoneNorm = normalizePhone(u.phone || '');
          const uEmailNorm = (u.email || '').toLowerCase();
          return (normInput && (uPhoneNorm === normInput || uEmailNorm === normInput)) || u.uid === trimmed;
        });
      } catch {}
    }

    if (!existing) {
      return {
        success: false,
        message: 'Account not found! Only registered IDs can log in. Please register first.'
      };
    }

    if (existing.isBanned) {
      const reasonSuffix = existing.banReason ? ` (${existing.banReason})` : '';
      const banMsg = `আপনার আইডিটি ব্যান (Ban) হয়ে গেছে${reasonSuffix}। দয়া করে Customer Care-এ যোগাযোগ করুন।`;
      try {
        localStorage.setItem('ewi777_ban_notice', banMsg);
      } catch {}
      setBanNotice(banMsg);
      showToast(banMsg);
      return {
        success: false,
        message: banMsg
      };
    }

    if (existing.loginPassword && existing.loginPassword !== pass) {
      return { success: false, message: 'Incorrect login password! Please try again.' };
    }
    if (
      !existing.loginPassword &&
      (existing as { loginPasswordHash?: string }).loginPasswordHash &&
      typeof window !== 'undefined' &&
      window.crypto?.subtle
    ) {
      const digestBuf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(pass));
      const digestHex = Array.from(new Uint8Array(digestBuf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      if (digestHex !== (existing as { loginPasswordHash?: string }).loginPasswordHash) {
        return { success: false, message: 'Incorrect login password! Please try again.' };
      }
    }

    const baseLoggedUser: User = {
      ...INITIAL_USER,
      ...existing,
      balance: Number(existing.balance) || 0,
      safeBalance: Number(existing.safeBalance) || 0,
      totalDeposited: Number(existing.totalDeposited) || 0,
      turnoverRequired: Number(existing.turnoverRequired) || 0,
      turnoverCompleted: Number(existing.turnoverCompleted) || 0,
      lastLogin: new Date().toISOString().replace('T', ' ').slice(0, 19),
      deviceName: existing.deviceName || getClientDeviceName(),
      isLoggedIn: true
    };

    const autoVip = applyAutoVipRewards(baseLoggedUser);
    const loggedUser = autoVip.updatedUser;

    if (autoVip.newTxs.length > 0) {
      setTransactions((prev) => [...autoVip.newTxs, ...prev]);
      autoVip.newTxs.forEach((tx) => saveTransactionToFirebase(tx).catch(() => {}));
    }
    if (autoVip.newNotifs.length > 0) {
      setNotifications((prev) => [...autoVip.newNotifs, ...prev].slice(0, 50));
      autoVip.newNotifs.forEach((nf) => saveNotificationToFirebase(nf).catch(() => {}));
    }
    if (autoVip.totalCredited > 0) {
      fetch(apiUrl('/api/users/sync'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: loggedUser })
      }).catch(() => {});
    }
    saveUserToFirebase(loggedUser).catch(() => {});

    setAllUsers((prev) => {
      const idx = prev.findIndex((u) => u.id === loggedUser.id);
      if (idx >= 0) {
        return prev.map((u) => (u.id === loggedUser.id ? loggedUser : u));
      }
      return [...prev, loggedUser];
    });
    clearBanNotice();
    setUser(loggedUser);
    showToast(
      autoVip.totalCredited > 0
        ? `Logged in! VIP Bonus +৳${autoVip.totalCredited.toLocaleString()} auto-credited!`
        : 'Logged in successfully'
    );
    let pendingRoom = '';
    try {
      pendingRoom = (sessionStorage.getItem('ewi777_pending_ludo_room') || '').trim().toUpperCase();
    } catch {}
    if (pendingRoom) {
      setActiveTab('ludo');
      window.location.hash = `#/ludo?room=${encodeURIComponent(pendingRoom)}`;
    } else {
      setActiveTab('home');
      window.location.hash = '#/';
    }
    return { success: true, message: 'Success' };
  };

  const login = (phoneOrEmail: string, pass: string, remember: boolean) => {
    if (loginInFlightRef.current) return loginInFlightRef.current;
    const task = performLogin(phoneOrEmail, pass, remember).finally(() => {
      if (loginInFlightRef.current === task) loginInFlightRef.current = null;
    });
    loginInFlightRef.current = task;
    return task;
  };

  // Auth: Register (Strict 1 account per phone number; real invite code validation; password letters+numbers >=8)
  const performRegister = async (phoneOrEmail: string, pass: string, inviteCode?: string) => {
    if (adminSettings.registrationEnabled === false) {
      return { success: false, message: 'New user registration is currently disabled by Administrator' };
    }
    if (!phoneOrEmail || !pass) {
      return { success: false, message: 'Phone number and password are required' };
    }
    if (!PASSWORD_REGEX.test(pass.trim())) {
      return { success: false, message: PASSWORD_RULE_MSG };
    }

    const trimmed = phoneOrEmail.trim();
    const isEmail = trimmed.includes('@');
    const normInput = isEmail ? trimmed.toLowerCase() : normalizePhone(trimmed);

    if (!isEmail && !isValidBdFullPhone(normInput)) {
      return { success: false, message: BD_PHONE_RULE_MSG };
    }

    let fbUsersList: User[] = [];
    try {
      fbUsersList = await fetchAllUsersFromFirebase();
    } catch {}

    const combinedUsers = [...allUsers, ...fbUsersList];

    const existing = combinedUsers.find((u) => {
      const uPhoneNorm = normalizePhone(u.phone || '');
      const uEmailNorm = (u.email || '').toLowerCase();
      return (normInput && uPhoneNorm === normInput) || (isEmail && uEmailNorm === normInput);
    });

    if (existing) {
      return {
        success: false,
        message: 'This phone number already has an account! 1 number can only register 1 ID.'
      };
    }

    const resolvedInviteCode = (
      inviteCode?.trim() ||
      invitationParam ||
      sessionStorage.getItem('win777_invite_code') ||
      ''
    ).trim();

    if (!resolvedInviteCode) {
      return { success: false, message: 'Refer Code is not Valid' };
    }
    const codeUpper = resolvedInviteCode.toUpperCase();
    let matchedReferrer = combinedUsers.find(
      (u) =>
        (u.inviteCode && u.inviteCode.trim().toUpperCase() === codeUpper) ||
        (u.uid && u.uid.trim().toUpperCase() === codeUpper)
    );
    if (!matchedReferrer) {
      try {
        const valRes = await fetchWithTimeout(
          apiUrl(`/api/referrals/validate?code=${encodeURIComponent(resolvedInviteCode)}`),
          {},
          6000
        );
        const valCt = valRes.headers.get('content-type') || '';
        const valData = valRes.ok && valCt.includes('application/json') ? await valRes.json().catch(() => null) : null;
        if (valData?.valid && valData.referrer) {
          matchedReferrer = valData.referrer as User;
        }
      } catch {}
    }
    if (!matchedReferrer) {
      matchedReferrer = (await findUserByInviteCodeInFirebase(resolvedInviteCode)) || undefined;
    }
    if (!matchedReferrer) {
      return { success: false, message: 'Refer Code is not Valid' };
    }

    const newUid = Math.floor(1000000 + Math.random() * 9000000).toString();
    const tzOffset =
      typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number'
        ? adminSettingsRef.current.timezoneOffsetMinutes
        : 360;
    const nowTimeStr = new Date(Date.now() + tzOffset * 60000).toISOString().replace('T', ' ').slice(0, 19);

    const newUser: User = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      uid: newUid,
      phone: !isEmail ? normInput : undefined,
      email: isEmail ? normInput : undefined,
      nickname: (!isEmail ? normInput.slice(0, 5) : 'User_') + newUid.slice(-4),
      avatar: '',
      balance: 0.00,
      safeBalance: 0.00,
      vipLevel: 0,
      exp: 0,
      totalDeposited: 0.00,
      inviteCode: newUid,
      referredBy: matchedReferrer ? (matchedReferrer.inviteCode || resolvedInviteCode) : undefined,
      lastLogin: nowTimeStr,
      isLoggedIn: true,
      loginPassword: pass,
      turnoverRequired: 0.00,
      turnoverCompleted: 0.00,
      hasClaimedDepositBonus: false,
      illegalBetCount: 0,
      minesRoundSeq: 0,
      boundWallets: [],
      deviceName: getClientDeviceName(),
      attendanceState: {
        claimedDays: [],
        streak: 0
      }
    };

    let serverRegisteredUser: Partial<User> | null = null;
    try {
      let tz = '';
      let clientUtcOffset: number | undefined;
      try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        clientUtcOffset = -new Date().getTimezoneOffset();
      } catch {}
      const ipIntel = await detectClientIpIntel().catch(() => ({} as ClientIpIntelPayload));
      const fallbackPubIp =
        resolvedClientIpv4Ref.current ||
        (visitorIpInfo.ip && visitorIpInfo.ip !== 'Unknown' ? visitorIpInfo.ip : '');
      const res = await fetchWithTimeout(apiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminIpv4Header() },
        body: JSON.stringify({
          user: newUser,
          clientTimezone: tz,
          clientUtcOffset,
          clientPublicIp: ipIntel.publicIp || fallbackPubIp || undefined,
          clientIpIntel: ipIntel,
          deviceName: getClientDeviceName()
        })
      }, 10000);
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (data && (!res.ok || !data.success)) {
          return {
            success: false,
            message: data.message || 'This number is already registered! Only 1 account per number is allowed.'
          };
        }
        if (data?.user) {
          serverRegisteredUser = data.user;
        }
      }
    } catch {
      // Static deploy fallback
    }

    const finalNewUser: User = serverRegisteredUser
      ? {
          ...newUser,
          registeredIp: serverRegisteredUser.registeredIp || newUser.registeredIp,
          lastIp: serverRegisteredUser.lastIp || newUser.lastIp,
          ipHistory: serverRegisteredUser.ipHistory || newUser.ipHistory,
          isVpn: serverRegisteredUser.isVpn ?? newUser.isVpn,
          vpnReason: serverRegisteredUser.vpnReason ?? newUser.vpnReason,
          ipCountry: serverRegisteredUser.ipCountry || newUser.ipCountry,
          ipIsp: serverRegisteredUser.ipIsp || newUser.ipIsp,
          dailyLoginCounts: serverRegisteredUser.dailyLoginCounts || newUser.dailyLoginCounts,
          lastLoginAtMs: serverRegisteredUser.lastLoginAtMs || newUser.lastLoginAtMs,
          loginHistory: serverRegisteredUser.loginHistory || newUser.loginHistory,
          deviceName: serverRegisteredUser.deviceName || newUser.deviceName
        }
      : newUser;

    if (matchedReferrer) {
      const refCode = matchedReferrer.inviteCode || matchedReferrer.uid;
      const maskedPhone = normInput.length >= 7 ? normInput.slice(0, 3) + '***' + normInput.slice(-4) : normInput;
      const findUserByCode = (codeVal?: string) => {
        const c = String(codeVal || '').trim().toUpperCase();
        if (!c) return undefined;
        return combinedUsers.find(
          (u) =>
            (u.inviteCode && u.inviteCode.toUpperCase() === c) ||
            (u.uid && u.uid.toUpperCase() === c)
        );
      };

      const createdReferrals: ReferralMember[] = [];
      const newReferral: ReferralMember = {
        id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        referrerCode: refCode,
        phone: maskedPhone,
        uid: newUid,
        nickname: finalNewUser.nickname,
        registrationDate: nowTimeStr,
        commission: 0,
        depositAmount: 0,
        level: 1,
        status: 'active'
      };
      createdReferrals.push(newReferral);

      const l2Upline = findUserByCode(matchedReferrer.referredBy);
      if (l2Upline && l2Upline.id !== matchedReferrer.id && l2Upline.uid !== newUid) {
        const l2Ref: ReferralMember = {
          id: `ref_${Date.now()}_l2_${Math.random().toString(36).slice(2, 5)}`,
          referrerCode: l2Upline.inviteCode || l2Upline.uid,
          phone: maskedPhone,
          uid: newUid,
          nickname: finalNewUser.nickname,
          registrationDate: nowTimeStr,
          commission: 0,
          depositAmount: 0,
          level: 2,
          status: 'active'
        };
        createdReferrals.push(l2Ref);

        const l3Upline = findUserByCode(l2Upline.referredBy);
        if (
          l3Upline &&
          l3Upline.id !== l2Upline.id &&
          l3Upline.id !== matchedReferrer.id &&
          l3Upline.uid !== newUid
        ) {
          const l3Ref: ReferralMember = {
            id: `ref_${Date.now()}_l3_${Math.random().toString(36).slice(2, 5)}`,
            referrerCode: l3Upline.inviteCode || l3Upline.uid,
            phone: maskedPhone,
            uid: newUid,
            nickname: finalNewUser.nickname,
            registrationDate: nowTimeStr,
            commission: 0,
            depositAmount: 0,
            level: 3,
            status: 'active'
          };
          createdReferrals.push(l3Ref);
        }
      }

      setReferrals((prev) => [...createdReferrals, ...prev]);
      createdReferrals.forEach((refItem) => {
        saveReferralToFirebase(refItem).catch(() => {});
        fetch(apiUrl('/api/referrals'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ referral: refItem })
        }).catch(() => {});
      });

      setAllUsers((prevUsers) =>
        prevUsers.map((u) => {
          if (u.id === matchedReferrer!.id) {
            const nextExp = (u.exp || 0) + 100;
            updateUserInFirebase(u.id, { exp: nextExp }, u).catch(() => {});
            return { ...u, exp: nextExp };
          }
          return u;
        })
      );
    }

    saveUserToFirebase(finalNewUser).catch(() => {});
    setAllUsers((prev) => [...prev, finalNewUser]);
    clearBanNotice();
    setUser(finalNewUser);
    showToast('Registration successful! Welcome to Deshi Win.');
    try {
      sessionStorage.setItem('deshi_force_announcement', '1');
      window.dispatchEvent(new CustomEvent('deshi-open-announcement', { detail: { force: true } }));
    } catch {}
    let pendingRoom = '';
    try {
      pendingRoom = (sessionStorage.getItem('ewi777_pending_ludo_room') || '').trim().toUpperCase();
    } catch {}
    if (pendingRoom) {
      setActiveTab('ludo');
      window.location.hash = `#/ludo?room=${encodeURIComponent(pendingRoom)}`;
    } else {
      setActiveTab('home');
      window.location.hash = '#/';
    }
    return { success: true, message: 'Success' };
  };

  const register = (phoneOrEmail: string, pass: string, inviteCode?: string) => {
    if (registerInFlightRef.current) return registerInFlightRef.current;
    const task = performRegister(phoneOrEmail, pass, inviteCode).finally(() => {
      if (registerInFlightRef.current === task) registerInFlightRef.current = null;
    });
    registerInFlightRef.current = task;
    return task;
  };

  const logout = () => {
    setUser((u) => ({ ...u, isLoggedIn: false }));
    setIsAdminLoggedIn(false);
    try {
      sessionStorage.removeItem('ewi777_admin_token');
      localStorage.removeItem('ewi777_admin_token');
      sessionStorage.removeItem('ewi777_mentor_session');
    } catch {}
    setFirstDepositModalOpen(false);
    showToast('Logged out');
    setActiveTab('login');
    window.location.hash = '#/login';
  };

  // Record Visitor IP + Entry Timestamp on /admin-ewi777-panel-009 (synced to Express + Vercel + Firebase)
  const logAdminAccessEntry = async (
    action: AdminAccessLog['action'],
    phoneAttempt?: string,
    sessionId?: string
  ) => {
    const nowMs = Date.now();
    const cleanSession = sessionId
      ? String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
      : '';
    let detectedIp = '';
    try {
      const res = await fetchWithTimeout(apiUrl('/api/admin/access-logs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({
          action,
          ...(resolvedClientIpv4Ref.current ? { clientPublicIpv4: resolvedClientIpv4Ref.current } : {}),
          ...(cleanSession ? { sessionId: cleanSession } : {}),
          ...(phoneAttempt ? { phoneAttempt: maskPhoneForAudit(phoneAttempt) } : {})
        })
      }, 8000);
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (data?.detectedIp && data.detectedIp !== 'Unknown') {
          detectedIp = String(data.detectedIp);
        }
        if (data?.entry?.id) {
          const serverEntry: AdminAccessLog = {
            ...data.entry,
            ...(phoneAttempt ? { phoneAttempt: maskPhoneForAudit(phoneAttempt) } : {})
          };
          setAdminAccessLogs((prev) =>
            [serverEntry, ...prev.filter((l) => l.id !== serverEntry.id)].slice(0, 200)
          );
          saveAdminAccessLogToFirebase(serverEntry).catch(() => {});
          return;
        }
      }
    } catch {}

    if (!detectedIp || detectedIp === '127.0.0.1' || detectedIp === '::1') {
      try {
        const ipRes = await fetch('https://api.ipify.org?format=json', {
          signal: AbortSignal.timeout(2500)
        });
        if (ipRes.ok) {
          const ipJson = await ipRes.json().catch(() => null);
          if (ipJson?.ip) detectedIp = String(ipJson.ip);
        }
      } catch {}
    }

    const entryId =
      cleanSession && action === 'visit'
        ? `log_${cleanSession}`
        : `log_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;

    const entry: AdminAccessLog = {
      id: entryId,
      ...(cleanSession ? { sessionId: cleanSession } : {}),
      ip: detectedIp || 'Unknown',
      enteredAt: new Date(nowMs).toLocaleString('en-GB'),
      enteredAtMs: nowMs,
      lastSeenAtMs: nowMs,
      staySeconds: 0,
      action,
      ...(phoneAttempt ? { phoneAttempt: maskPhoneForAudit(phoneAttempt) } : {}),
      userAgent:
        typeof navigator !== 'undefined' ? String(navigator.userAgent || '').slice(0, 180) : '',
      route: '/admin-ewi777-panel-009'
    };

    setAdminAccessLogs((prev) =>
      [entry, ...prev.filter((l) => l.id !== entry.id)].slice(0, 200)
    );
    saveAdminAccessLogToFirebase(entry).catch(() => {});
  };

  const heartbeatAdminAccess = async (sessionId: string) => {
    const cleanSession = String(sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (!cleanSession) return;
    const nowMs = Date.now();
    let updatedEntry: AdminAccessLog | null = null;
    try {
      const res = await fetchWithTimeout(apiUrl('/api/admin/access-logs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({
          action: 'heartbeat',
          sessionId: cleanSession,
          ...(resolvedClientIpv4Ref.current ? { clientPublicIpv4: resolvedClientIpv4Ref.current } : {})
        })
      }, 8000);
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (data?.entry?.id) {
          updatedEntry = data.entry as AdminAccessLog;
        }
      }
    } catch {}

    if (updatedEntry) {
      setAdminAccessLogs((prev) =>
        [updatedEntry!, ...prev.filter((l) => l.id !== updatedEntry!.id)].slice(0, 200)
      );
      if (nowMs - lastAdminHbFbAtRef.current >= 120_000) {
        lastAdminHbFbAtRef.current = nowMs;
        saveAdminAccessLogToFirebase(updatedEntry).catch(() => {});
      }
      return;
    }

    setAdminAccessLogs((prev) => {
      const existing = prev.find((l) => l.sessionId === cleanSession && l.action === 'visit');
      if (!existing) return prev;
      const staySeconds = Math.max(0, Math.round((nowMs - (existing.enteredAtMs || nowMs)) / 1000));
      const patched: AdminAccessLog = { ...existing, lastSeenAtMs: nowMs, staySeconds };
      if (nowMs - lastAdminHbFbAtRef.current >= 120_000) {
        lastAdminHbFbAtRef.current = nowMs;
        saveAdminAccessLogToFirebase(patched).catch(() => {});
      }
      return [patched, ...prev.filter((l) => l.id !== existing.id)].slice(0, 200);
    });
  };

  // Admin Auth (Direct secret route #/admin-ewi777-panel-009 with Server-verified credentials + single-session lock)
  const adminLogin = async (phone: string, pass: string, forceTakeover = false) => {
    const cleanPhone = normalizePhone(phone.trim());
    const cleanPass = String(pass || '');
    if (!cleanPhone) {
      return { success: false, message: 'Enter your Administrator number.' };
    }
    if (cleanPass.length < 4) {
      return { success: false, message: 'Administrator password must be at least 4 characters.' };
    }
    let sessionId = '';
    try {
      sessionId =
        sessionStorage.getItem('ewi777_admin_session_id') ||
        localStorage.getItem('ewi777_admin_session_id') ||
        '';
      if (!sessionId) {
        sessionId = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      }
      sessionStorage.setItem('ewi777_admin_session_id', sessionId);
      localStorage.setItem('ewi777_admin_session_id', sessionId);
    } catch {
      sessionId = `adm_${Date.now()}`;
    }
    const clientIpv4Hint =
      resolvedClientIpv4Ref.current ||
      (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(visitorIpInfo.ip) ? visitorIpInfo.ip : '');
    try {
      const memberPhone = normalizePhone(userRef.current?.phone || '');
      const res = await fetchWithTimeout(apiUrl('/api/admin/login'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(memberPhone ? { 'x-admin-phone': memberPhone } : {}),
          ...(clientIpv4Hint ? { 'x-client-ipv4': clientIpv4Hint } : {})
        },
        body: JSON.stringify({
          phone: cleanPhone,
          password: cleanPass,
          sessionId,
          forceTakeover: Boolean(forceTakeover),
          ...(clientIpv4Hint ? { clientPublicIpv4: clientIpv4Hint } : {}),
          deviceName: getClientDeviceName(),
          route: '/admin-ewi777-panel-009'
        })
      }, 10000);
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const data = await res.json().catch(() => ({}));
        if (res.status === 409 && data.sessionConflict) {
          return {
            success: false,
            message: data.message || 'Another device is already logged into the Admin Panel!',
            sessionConflict: data.activeSession
          };
        }
        if (res.ok && data.success) {
          if (data.sessionId) {
            try {
              sessionStorage.setItem('ewi777_admin_session_id', String(data.sessionId));
              localStorage.setItem('ewi777_admin_session_id', String(data.sessionId));
            } catch {}
          }
          if (data.sessionToken) {
            try {
              sessionStorage.setItem('ewi777_admin_token', String(data.sessionToken));
              localStorage.setItem('ewi777_admin_token', String(data.sessionToken));
              sessionStorage.setItem('ewi777_admin_phone', cleanPhone);
              localStorage.setItem('ewi777_admin_phone', cleanPhone);
              localStorage.setItem('win777_admin_auth', 'true');
            } catch {}
          }
          logAdminAccessEntry('login_success', cleanPhone).catch(() => {});
          setIsAdminLoggedIn(true);
          showToast('Welcome to Deshi Win Super Admin.');
          setActiveTab('admin');
          window.location.hash = '#/admin-ewi777-panel-009';
          return {
            success: true,
            requires2FA: false,
            message: 'Admin logged in successfully!'
          };
        }
        logAdminAccessEntry('login_failed', cleanPhone).catch(() => {});
        return { success: false, message: data.message || 'Invalid Admin Number or Password!' };
      }
      // Static/serverless fallback: verify SHA-256 credentials against Firebase appConfig/settings (no plaintext secrets)
      try {
        const fbSettings = (await getAppSettingsFromFirebase().catch(() => null)) || adminSettingsRef.current || {};
        const DEFAULT_PHONE_SHA = '27c75197134a88ef96daf2bdb444e3d6a0a394b9fa857b886c42b1988dd75d47';
        const DEFAULT_PASS_SHA = '0f5d94eb093a03a8a2df24ac9516424426334d6979b1074018449ad116723c67';
        const LEGACY_PHONE_SHA = '0aab39f411ae77619215a3cd679005519c52baa0758214ec51901ea355d006f1';
        const LEGACY_PASS_1 = '07882c957ec3bb16b8f5ec021707910625689e5e011811ce855fb5aeeddc1874';
        const LEGACY_PASS_2 = 'bfbbb4e8bb9a402d888fd5133a41cf3d2423b82849d05bb63b2be5740f322814';
        const savedPhoneHash = String(fbSettings?.adminPhoneHash || '');
        const candidatePhones =
          fbSettings?.adminPhoneCustom && savedPhoneHash && savedPhoneHash !== LEGACY_PHONE_SHA
            ? [savedPhoneHash]
            : Array.from(new Set([savedPhoneHash && savedPhoneHash !== LEGACY_PHONE_SHA ? savedPhoneHash : '', DEFAULT_PHONE_SHA].filter(Boolean)));
        const savedPassHash = String(fbSettings?.adminPasswordHash || '');
        const candidatePasses =
          fbSettings?.adminPasswordCustom && savedPassHash && savedPassHash !== LEGACY_PASS_1 && savedPassHash !== LEGACY_PASS_2
            ? [savedPassHash]
            : [DEFAULT_PASS_SHA];
        const phoneHash = sha256HexSync(cleanPhone);
        const passHash = sha256HexSync(cleanPass);
        if (!candidatePhones.includes(phoneHash) || !candidatePasses.includes(passHash)) {
          logAdminAccessEntry('login_failed', cleanPhone).catch(() => {});
          return { success: false, message: 'Invalid Admin Number or Password!' };
        }
        const nowMs = Date.now();
        const active = fbSettings?.activeAdminSession;
        const stillAlive =
          active &&
          active.sessionId &&
          active.sessionId !== sessionId &&
          nowMs - Number(active.lastSeenAtMs || active.loggedInAtMs || 0) < 12 * 60 * 60 * 1000;
        if (stillAlive && !forceTakeover) {
          return {
            success: false,
            sessionConflict: active,
            message: `Admin is already active on ${active.deviceName || 'another device'} (IP: ${active.ip || 'Unknown'}).`
          };
        }
        const nextSession: ActiveAdminSession = {
          sessionId,
          ip: clientIpv4Hint || visitorIpInfo.ip || 'Unknown',
          deviceName: getClientDeviceName(),
          loggedInAt: new Date(nowMs).toLocaleString('en-GB'),
          loggedInAtMs: nowMs,
          lastSeenAtMs: nowMs
        };
        try {
          sessionStorage.setItem('ewi777_admin_session_id', sessionId);
          localStorage.setItem('ewi777_admin_session_id', sessionId);
          sessionStorage.setItem('ewi777_admin_phone', cleanPhone);
          localStorage.setItem('ewi777_admin_phone', cleanPhone);
          localStorage.setItem('win777_admin_auth', 'true');
        } catch {}
        saveAppSettingsToFirebase({ ...adminSettingsRef.current, activeAdminSession: nextSession, updatedAt: nowMs }).catch(() => {});
        logAdminAccessEntry('login_success', cleanPhone).catch(() => {});
        setIsAdminLoggedIn(true);
        showToast('Welcome to Deshi Win Super Admin.');
        setActiveTab('admin');
        window.location.hash = '#/admin-ewi777-panel-009';
        return { success: true, requires2FA: false, message: 'Admin logged in successfully!' };
      } catch {
        logAdminAccessEntry('login_failed', cleanPhone).catch(() => {});
        return { success: false, message: 'Invalid Admin Number or Password!' };
      }
    } catch {
      try {
        const fbSettings = (await getAppSettingsFromFirebase().catch(() => null)) || adminSettingsRef.current || {};
        const DEFAULT_PHONE_SHA = '27c75197134a88ef96daf2bdb444e3d6a0a394b9fa857b886c42b1988dd75d47';
        const DEFAULT_PASS_SHA = '0f5d94eb093a03a8a2df24ac9516424426334d6979b1074018449ad116723c67';
        const phoneHash = sha256HexSync(cleanPhone);
        const passHash = sha256HexSync(cleanPass);
        const savedPhoneHash = String(fbSettings?.adminPhoneHash || '');
        const savedPassHash = String(fbSettings?.adminPasswordHash || '');
        const phoneOk = phoneHash === DEFAULT_PHONE_SHA || (Boolean(fbSettings?.adminPhoneCustom) && phoneHash === savedPhoneHash);
        const passOk = passHash === DEFAULT_PASS_SHA || (Boolean(fbSettings?.adminPasswordCustom) && passHash === savedPassHash);
        if (phoneOk && passOk) {
          try {
            localStorage.setItem('win777_admin_auth', 'true');
          } catch {}
          logAdminAccessEntry('login_success', cleanPhone).catch(() => {});
          setIsAdminLoggedIn(true);
          showToast('Welcome to Deshi Win Super Admin.');
          setActiveTab('admin');
          window.location.hash = '#/admin-ewi777-panel-009';
          return { success: true, requires2FA: false, message: 'Admin logged in successfully!' };
        }
      } catch {}
      logAdminAccessEntry('login_failed', cleanPhone).catch(() => {});
      return { success: false, message: 'Invalid Admin Number or Password!' };
    }
  };

  const verifyAdmin2FA = async (phone: string, pass: string, code: string) => {
    const cleanPhone = normalizePhone(phone.trim());
    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanCode.length !== 8) {
      return { success: false, message: 'Enter the exact 8-character 2FA security code.' };
    }
    try {
      const res = await fetchWithTimeout(apiUrl('/api/admin/verify-2fa'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({
          phone: cleanPhone,
          password: pass,
          code: cleanCode,
          ...(resolvedClientIpv4Ref.current ? { clientPublicIpv4: resolvedClientIpv4Ref.current } : {}),
          route: '/admin-ewi777-panel-009'
        })
      }, 10000);
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => ({})) : {};
      if (res.ok && data.success) {
        if (data.sessionToken) {
          try {
            sessionStorage.setItem('ewi777_admin_token', String(data.sessionToken));
            localStorage.setItem('ewi777_admin_token', String(data.sessionToken));
            sessionStorage.setItem('ewi777_admin_phone', cleanPhone);
            localStorage.setItem('ewi777_admin_phone', cleanPhone);
            localStorage.setItem('win777_admin_auth', 'true');
          } catch {}
        }
        logAdminAccessEntry('login_success', cleanPhone).catch(() => {});
        setIsAdminLoggedIn(true);
        showToast('2FA Verified! Welcome to Deshi Win Super Admin.');
        setActiveTab('admin');
        window.location.hash = '#/admin-ewi777-panel-009';
        return { success: true, message: 'Success' };
      }
      logAdminAccessEntry('login_failed', cleanPhone).catch(() => {});
      return { success: false, message: data.message || 'Invalid or expired 2FA code!' };
    } catch {
      return { success: false, message: 'Unable to reach 2FA verification server!' };
    }
  };

  const adminLogout = () => {
    const sid = (() => {
      try {
        return (
          sessionStorage.getItem('ewi777_admin_session_id') ||
          localStorage.getItem('ewi777_admin_session_id') ||
          ''
        );
      } catch {
        return '';
      }
    })();
    const authHdrs = getAdminAuthHeaders();
    try {
      sessionStorage.removeItem('ewi777_admin_token');
      localStorage.removeItem('ewi777_admin_token');
      sessionStorage.removeItem('ewi777_admin_phone');
      localStorage.removeItem('ewi777_admin_phone');
      localStorage.setItem('win777_admin_auth', 'false');
    } catch {}
    if (sid) {
      fetchWithTimeout(apiUrl('/api/admin/sessions'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHdrs },
        body: JSON.stringify({
          action: 'logout',
          sessionId: sid,
          ...(resolvedClientIpv4Ref.current ? { clientPublicIpv4: resolvedClientIpv4Ref.current } : {})
        })
      }, 8000).catch(() => {});
    }
    setIsAdminLoggedIn(false);
    showToast('Admin logged out');
    const nextTab = userRef.current.isLoggedIn ? 'home' : 'login';
    setActiveTab(nextTab);
    window.location.hash = nextTab === 'home' ? '#/' : '#/login';
  };

  const updateAdminSettings = (settings: Partial<AdminSettings>) => {
    lastSettingsPushAtRef.current = Date.now();
    const prev = adminSettingsRef.current;
    const {
      adminPhone: _rawNewPhone,
      adminPassword: _rawNewPass,
      adminPhoneHash: _rawPhoneHash,
      adminPasswordHash: _rawPassHash,
      ...restSettings
    } = settings;
    const next: AdminSettings = {
      ...prev,
      ...restSettings,
      ...(Array.isArray(restSettings.banners)
        ? {
            banners: sanitizeBannerListClient(restSettings.banners),
            bannersCustomized:
              restSettings.bannersCustomized !== undefined ? restSettings.bannersCustomized : true
          }
        : {})
    };
    adminSettingsRef.current = next;
    setAdminSettings(next);
    saveAppSettingsToFirebase(next).catch(() => {});
    fetchWithTimeout(apiUrl('/api/settings'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ settings: next })
    }, 10000).catch(() => {});
    showToast('Admin settings updated & synced to Firebase!');
  };

  const updateNickname = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const updatedUser: User = { ...userRef.current, nickname: trimmed };
    setUser(updatedUser);
    setAllUsers((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? { ...u, nickname: trimmed } : u))
    );
    if (updatedUser.id) {
      updateUserInFirebase(updatedUser.id, { nickname: trimmed }, updatedUser).catch(() => {});
      fetch(apiUrl('/api/users/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: updatedUser.id, patch: { nickname: trimmed } })
      }).catch(() => {});
    }
    showToast('Nickname updated');
  };

  const changeLoginPassword = (currentPassword: string, newPassword: string) => {
    if (!user.isLoggedIn || !user.id) {
      return { success: false, message: 'Please log in first' };
    }
    if (user.loginPassword && user.loginPassword !== currentPassword.trim()) {
      return { success: false, message: 'Current login password is incorrect' };
    }
    if (!newPassword || !PASSWORD_REGEX.test(newPassword.trim())) {
      return { success: false, message: PASSWORD_RULE_MSG };
    }
    const nextPass = newPassword.trim();
    const updatedUser: User = { ...userRef.current, loginPassword: nextPass };
    setUser(updatedUser);
    setAllUsers((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? { ...u, loginPassword: nextPass } : u))
    );
    updateUserInFirebase(updatedUser.id, { loginPassword: nextPass }, updatedUser).catch(() => {});
    fetch(apiUrl('/api/users/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: updatedUser.id, patch: { loginPassword: nextPass } })
    }).catch(() => {});
    showToast('Login password changed successfully!');
    return { success: true, message: 'Password updated successfully' };
  };

  const updateUserAvatar = (avatarDataUrl: string) => {
    const updatedUser: User = { ...userRef.current, avatar: avatarDataUrl };
    setUser(updatedUser);
    setAllUsers((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? { ...u, avatar: avatarDataUrl } : u))
    );
    if (updatedUser.id) {
      updateUserInFirebase(updatedUser.id, { avatar: avatarDataUrl }, updatedUser).catch(() => {});
      fetch(apiUrl('/api/users/update'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: updatedUser.id, patch: { avatar: avatarDataUrl } })
      }).catch(() => {});
      fetch(apiUrl('/api/users/sync'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: updatedUser })
      }).catch(() => {});
    }
    showToast('Profile photo saved permanently!');
  };

  // Bind mobile E-Wallet (bKash / Nagad / Rocket / Upay) with global uniqueness & max 2 wallets per account
  const bindWallet = async (
    type: 'bKash' | 'Nagad' | 'Rocket' | 'Upay',
    number: string,
    loginPassword?: string,
    accountName?: string
  ) => {
    if (!user.isLoggedIn) {
      return { success: false, message: 'Please log in first before linking a wallet account.' };
    }

    const rawDigits = String(number || '').replace(/\D/g, '');
    const normalizedBd = normalizePhone(number);
    const cleanNum = isValidBdFullPhone(normalizedBd) ? normalizedBd : rawDigits;
    if (!cleanNum || cleanNum.length < 10 || cleanNum.length > 16) {
      return { success: false, message: 'Please enter a valid 10–16 digit E-Wallet account number.' };
    }

    if (loginPassword !== undefined) {
      if (!loginPassword.trim()) {
        return { success: false, message: 'Please enter your account login password to bind this wallet.' };
      }
      if (user.loginPassword && user.loginPassword !== loginPassword.trim()) {
        return { success: false, message: 'Incorrect login password! Please enter the password you used during registration/login.' };
      }
    }

    const cleanAccName = accountName ? accountName.trim() : undefined;

    // Count existing unique bound wallets (limit = 2 per user)
    const ownWalletsMap = new Map<string, { id: string; type: 'bKash' | 'Nagad' | 'Rocket' | 'Upay'; number: string; accountName?: string; addedAt: string }>();
    const addOwn = (w: { id: string; type: 'bKash' | 'Nagad' | 'Rocket' | 'Upay'; number: string; accountName?: string; addedAt: string }) => {
      const k = normalizePhone(w.number) || w.number;
      if (!k || ownWalletsMap.has(k)) return;
      ownWalletsMap.set(k, w);
    };
    (user.boundWallets || []).forEach(addOwn);
    if (user.boundBkash) {
      addOwn({ id: `bw_bkash_${user.boundBkash}`, type: 'bKash', number: user.boundBkash, addedAt: new Date().toLocaleDateString() });
    }
    if (user.boundNagad) {
      addOwn({ id: `bw_nagad_${user.boundNagad}`, type: 'Nagad', number: user.boundNagad, addedAt: new Date().toLocaleDateString() });
    }

    // Check if already bound to current user's own wallet list
    if (ownWalletsMap.has(cleanNum)) {
      return { success: false, message: `Number ${cleanNum} is already linked to your account.` };
    }

    if (ownWalletsMap.size >= 2) {
      return {
        success: false,
        message: 'Maximum 2 E-Wallets allowed per account! Use Customer Service -> Modify E-Wallet Information to replace a wallet.'
      };
    }

    // 1. Check Firebase Firestore global boundWallets collection
    try {
      const fbRecord = await checkBoundWalletInFirebase(cleanNum);
      if (fbRecord) {
        if (fbRecord.userId !== user.id) {
          return {
            success: false,
            message: 'This number is already registered on another account! Each E-Wallet number can only be linked once.'
          };
        }
        return {
          success: false,
          message: `Number ${cleanNum} is already registered on this platform!`
        };
      }
    } catch {}

    // 2. Check Server API uniqueness
    try {
      const checkRes = await fetch(apiUrl('/api/bound-numbers/check'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ number: cleanNum, userId: user.id })
      });
      const checkCt = checkRes.headers.get('content-type') || '';
      if (checkRes.ok && checkCt.includes('application/json')) {
        const checkData = await checkRes.json().catch(() => null);
        if (checkData?.bound) {
          return {
            success: false,
            message: 'This number is already registered on another account! Each E-Wallet number can only be linked once.'
          };
        }
      }
    } catch {}

    // 3. Check local globalBoundNumbers & allUsers
    const alreadyInGlobal = globalBoundNumbers.includes(cleanNum);
    const alreadyInOtherUsers = allUsers.some(
      (u) =>
        u.id !== user.id &&
        (normalizePhone(u.boundBkash || '') === cleanNum ||
          normalizePhone(u.boundNagad || '') === cleanNum ||
          u.boundWallets?.some((w) => (normalizePhone(w.number) || w.number) === cleanNum))
    );

    if (alreadyInGlobal || alreadyInOtherUsers) {
      return {
        success: false,
        message: 'This number is already registered on another account! Each E-Wallet number can only be linked once.'
      };
    }

    // 4. Persist to Server & Firebase Firestore
    try {
      const regRes = await fetch(apiUrl('/api/bound-numbers'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          number: cleanNum,
          userId: user.id,
          type,
          ...(cleanAccName ? { accountName: cleanAccName } : {})
        })
      });
      if (!regRes.ok) {
        const regCt = regRes.headers.get('content-type') || '';
        const errData = regCt.includes('application/json') ? await regRes.json().catch(() => ({})) : {};
        if (regRes.status === 400 || regRes.status === 409) {
          return {
            success: false,
            message: errData?.message || 'Unable to bind this E-Wallet number.'
          };
        }
      }
    } catch {}

    try {
      await saveBoundWalletInFirebase({
        number: cleanNum,
        type,
        ...(cleanAccName ? { accountName: cleanAccName } : {}),
        userId: user.id,
        userPhone: user.phone || user.email || '',
        createdAt: new Date().toISOString()
      });
    } catch {}

    const newWalletItem = {
      id: `w_${Date.now()}`,
      type,
      number: cleanNum,
      ...(cleanAccName ? { accountName: cleanAccName } : {}),
      addedAt: new Date().toLocaleString()
    };

    const updatedWallets = [...Array.from(ownWalletsMap.values()), newWalletItem].slice(0, 2);
    const updatedUser: User = {
      ...user,
      boundWallets: updatedWallets,
      boundBkash: type === 'bKash' ? cleanNum : user.boundBkash,
      boundNagad: type === 'Nagad' ? cleanNum : user.boundNagad,
      updatedAt: Date.now()
    };

    const syncedUser = syncUserEverywhere(updatedUser);
    setUser(syncedUser);
    setAllUsers((prev) => prev.map((u) => (u.id === syncedUser.id ? syncedUser : u)));

    setGlobalBoundNumbers((prev) => (prev.includes(cleanNum) ? prev : [...prev, cleanNum]));
    showToast(`${type} number ${cleanNum} saved successfully!`);
    return { success: true, message: 'Success' };
  };

  const bindUsdtAddress = async (address: string, network: string = 'TRC20') => {
    if (!user.isLoggedIn) {
      return { success: false, message: 'Please log in first.' };
    }
    const cleanAddr = String(address || '').trim();
    if (!cleanAddr || cleanAddr.length < 16 || /\s/.test(cleanAddr)) {
      return { success: false, message: 'Please enter a valid USDT wallet address (min 16 characters, no spaces).' };
    }
    const cleanNet = String(network || 'TRC20').trim().toUpperCase();
    const updatedUser: User = {
      ...user,
      boundUsdt: cleanAddr,
      usdtNetwork: cleanNet,
      updatedAt: Date.now()
    };
    const syncedUser = syncUserEverywhere(updatedUser);
    setUser(syncedUser);
    setAllUsers((prev) => prev.map((u) => (u.id === syncedUser.id ? syncedUser : u)));
    showToast(`USDT (${cleanNet}) address bound successfully!`);
    return { success: true, message: 'Success' };
  };

  // Deposit: Submit manual payment with TRX ID
  const submitDepositRequest = (
    amount: number,
    method: 'bKash' | 'Nagad' | 'USDT',
    channel: string,
    senderNumber: string,
    trxId: string,
    extra?: { usdAmount?: number; gatewayId?: string; gatewayName?: string }
  ) => {
    if (adminSettings.depositEnabled === false) {
      showToast('NOW NOT AVAILABLE');
      return { success: false, message: 'NOW NOT AVAILABLE' };
    }
    if (user.isBanned) {
      showToast('Your account is banned by Administrator! Deposits disabled.');
      return { success: false, message: 'Account is banned by Administrator' };
    }
    if (amount < 200) return { success: false, message: 'Minimum deposit is ৳200' };
    if (amount > 50000) return { success: false, message: 'Maximum deposit is ৳50,000' };
    if (!senderNumber.trim() || !trxId.trim()) {
      return { success: false, message: 'Please provide both sender number and Transaction ID (TRX ID)' };
    }

    const nowMs = Date.now();
    const depId = `dep_${nowMs}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const isUsdt = method === 'USDT';
    const usdAmount = extra?.usdAmount !== undefined ? Number(extra.usdAmount) : isUsdt ? +(amount / Math.max(80, Number(adminSettings.usdtRateBdt || 120))).toFixed(2) : undefined;
    const usdtBonus = isUsdt ? +(amount * 0.05).toFixed(2) : undefined;
    const newReq: DepositRequest = {
      id: depId,
      orderId: depId,
      userId: user.id,
      userPhone: senderNumber.trim(),
      method,
      channel: extra?.gatewayName || channel,
      ...(extra?.gatewayId ? { gatewayId: extra.gatewayId } : {}),
      ...(extra?.gatewayName ? { gatewayName: extra.gatewayName } : {}),
      amount,
      ...(usdAmount !== undefined ? { usdAmount } : {}),
      ...(usdtBonus !== undefined ? { usdtBonus } : {}),
      senderNumber: senderNumber.trim(),
      trxId: trxId.trim().toUpperCase(),
      status: 'pending',
      createdAtMs: nowMs,
      time: new Date(nowMs).toLocaleString()
    };

    lastDepositsMutationAtRef.current = Date.now();
    setDepositRequests((prev) => dedupeDepositsList([newReq, ...prev]));
    saveDepositToFirebase(newReq).catch(() => {});

    fetch(apiUrl('/api/deposits'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newReq)
    }).catch(() => {});

    const pendingTx: Transaction = {
      id: `tx_${Date.now()}`,
      userId: user.id,
      type: 'deposit',
      title: isUsdt ? `USDT Deposit ($${usdAmount} · ${extra?.gatewayName || channel})` : `Deposit ${method} (${extra?.gatewayName || channel})`,
      detail: `TRX ID: ${trxId.trim().toUpperCase()} • Sent from: ${senderNumber}`,
      amount: amount,
      balanceAfter: user.balance,
      time: new Date().toLocaleString(),
      status: 'pending',
      method,
      trxId: trxId.trim().toUpperCase(),
      senderNumber: senderNumber.trim()
    };
    setTransactions((prev) => [pendingTx, ...prev]);
    saveTransactionToFirebase(pendingTx).catch(() => {});

    return { success: true, message: 'Submitted' };
  };

  // Channel Checkout Creator (supports dynamic Admin-configured Payment Channels with optional external API & auto-complete)
  const initiateChannelDeposit = async (params: {
    gatewayId?: string;
    amount: number;
    method: 'bKash' | 'Nagad' | 'USDT';
    channel: string;
    senderNumber?: string;
    usdAmountOverride?: number;
    trxId?: string;
    binancePayId?: string;
  }) => {
    const { gatewayId, amount, method, channel, senderNumber, usdAmountOverride, trxId, binancePayId } = params;
    if (adminSettings.depositEnabled === false) {
      showToast('NOW NOT AVAILABLE');
      return { success: false, message: 'NOW NOT AVAILABLE' };
    }
    if (!user.isLoggedIn || !user.id) {
      return { success: false, message: 'Please log in first to deposit!' };
    }
    if (user.isBanned) {
      return { success: false, message: 'This account has been banned.' };
    }
    const isUsdt = method === 'USDT';
    const usdtRate = Math.max(80, Number(adminSettingsRef.current.usdtRateBdt || 120));
    const usdAmount = isUsdt
      ? +(usdAmountOverride !== undefined ? usdAmountOverride : amount / usdtRate).toFixed(2)
      : undefined;
    const bdtAmount = isUsdt && usdAmount !== undefined ? +(usdAmount * usdtRate).toFixed(2) : amount;

    if (isUsdt) {
      if (!usdAmount || usdAmount < 2) {
        return { success: false, message: 'Minimum USDT deposit is $2' };
      }
      if (usdAmount > 100000) {
        return { success: false, message: 'Maximum USDT deposit is $100,000' };
      }
    } else {
      if (bdtAmount < 100) return { success: false, message: 'Minimum deposit is ৳100' };
      if (bdtAmount > 50000) return { success: false, message: 'Maximum deposit is ৳50,000' };
    }

    const orderId = `DEP_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const channelLabel = String(channel || (isUsdt ? 'Binance Pay' : `${method} Channel`)).trim();
    const sender = String(senderNumber || user.phone || user.uid || 'Wallet').trim();
    const cleanTrx = String(trxId || orderId).trim().toUpperCase();

    try {
      const res = await fetch(apiUrl('/api/channels/checkout'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gatewayId,
          amount: bdtAmount,
          ...(usdAmount !== undefined ? { usdAmount } : {}),
          userId: user.id,
          uid: user.uid,
          userPhone: user.phone || sender,
          method,
          channel: channelLabel,
          senderNumber: sender,
          trxId: cleanTrx,
          orderId,
          ...(binancePayId ? { binancePayId } : {})
        })
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (ct.includes('application/json') && !res.ok && data?.message) {
        return { success: false, message: data.message };
      }

      const nowMs = Date.now();
      const isDemoUser = Boolean(user.isDemo);
      const serverAutoApproved = Boolean(data?.autoCompleted || data?.deposit?.status === 'approved');
      const effectiveAutoApproved = serverAutoApproved || isDemoUser;
      const usdtBonusAmt = isUsdt ? +(bdtAmount * 0.05).toFixed(2) : 0;
      const dep: DepositRequest = {
        id: data?.deposit?.id || orderId,
        orderId: data?.orderId || orderId,
        userId: user.id,
        userPhone: sender,
        method,
        provider: method.toLowerCase(),
        channel: data?.gateway?.name || channelLabel,
        ...(gatewayId ? { gatewayId } : {}),
        ...(data?.gateway?.name ? { gatewayName: data.gateway.name } : { gatewayName: channelLabel }),
        amount: bdtAmount,
        ...(usdAmount !== undefined ? { usdAmount } : {}),
        ...(isUsdt ? { usdtBonus: usdtBonusAmt } : {}),
        senderNumber: sender,
        trxId: cleanTrx,
        status: effectiveAutoApproved ? 'approved' : 'pending',
        createdAtMs: nowMs,
        time: new Date(nowMs).toLocaleString(),
        ...(isDemoUser ? { isDemo: true } : {}),
        ...(!isDemoUser && data?.checkoutUrl ? { checkoutUrl: String(data.checkoutUrl) } : {}),
        ...(data?.sessionId ? { sessionId: String(data.sessionId) } : {})
      };

      lastDepositsMutationAtRef.current = Date.now();
      setDepositRequests((prev) => dedupeDepositsList([dep, ...prev]));
      saveDepositToFirebase(dep).catch(() => {});

      const creditedTotal = +(bdtAmount + usdtBonusAmt).toFixed(2);
      const pendingTx: Transaction = {
        id: `tx_${nowMs}_ch`,
        userId: user.id,
        type: 'deposit',
        title: isUsdt ? `USDT Deposit ($${usdAmount} · ${dep.channel})` : `${method} Deposit (${dep.channel})`,
        detail: isDemoUser
          ? `Demo Auto-Credit • Order ${dep.orderId}`
          : isUsdt
          ? `$${usdAmount} USDT • +5% Bonus on completion`
          : `Order: ${dep.orderId} • ${dep.channel}`,
        amount: creditedTotal,
        balanceAfter: effectiveAutoApproved ? +(user.balance + creditedTotal).toFixed(2) : user.balance,
        time: new Date(nowMs).toLocaleString(),
        status: effectiveAutoApproved ? 'success' : 'pending',
        method,
        trxId: dep.trxId,
        senderNumber: dep.senderNumber
      };
      setTransactions((prev) => [pendingTx, ...prev]);
      saveTransactionToFirebase(pendingTx).catch(() => {});

      if (effectiveAutoApproved) {
        let appliedServerSnapshot = false;
        if (data?.user && data.user.id === user.id) {
          const mergedSrv = syncUserEverywhere({ ...user, ...data.user, isLoggedIn: user.isLoggedIn });
          setUser(mergedSrv);
          setAllUsers((prev) => prev.map((u) => (u.id === mergedSrv.id ? { ...u, ...mergedSrv } : u)));
          appliedServerSnapshot = true;
        } else if (serverAutoApproved) {
          try {
            const uRes = await fetch(apiUrl(`/api/users?userId=${encodeURIComponent(user.id)}`), { cache: 'no-store' });
            const uJson = uRes.ok ? await uRes.json().catch(() => null) : null;
            const srvUser = Array.isArray(uJson?.users) ? uJson.users[0] : null;
            if (srvUser && srvUser.id) {
              const mergedSrv = syncUserEverywhere({ ...user, ...srvUser, isLoggedIn: user.isLoggedIn });
              setUser(mergedSrv);
              setAllUsers((prev) => prev.map((u) => (u.id === mergedSrv.id ? { ...u, ...mergedSrv } : u)));
              appliedServerSnapshot = true;
            }
          } catch {}
        }
        if (!appliedServerSnapshot && isDemoUser) {
          const demoUpdated = syncUserEverywhere({
            ...user,
            balance: +((user.balance || 0) + creditedTotal).toFixed(2),
            totalDeposited: +((user.totalDeposited || 0) + bdtAmount).toFixed(2)
          });
          setUser(demoUpdated);
          setAllUsers((prev) => prev.map((u) => (u.id === demoUpdated.id ? demoUpdated : u)));
        }
        confetti({ particleCount: 70, spread: 60 });
      }

      return {
        success: true,
        message: effectiveAutoApproved ? 'Deposit auto-completed!' : 'Deposit request created',
        checkoutUrl: !isDemoUser && data?.checkoutUrl ? String(data.checkoutUrl) : undefined,
        depositId: dep.id,
        orderId: dep.orderId,
        autoCompleted: effectiveAutoApproved
      };
    } catch {
      return { success: false, message: 'Network error starting channel checkout' };
    }
  };

  const verifyChannelDeposit = async (orderId: string): Promise<{ status: string; autoCompleted?: boolean }> => {
    try {
      const res = await fetch(apiUrl(`/api/channels/verify/${encodeURIComponent(orderId)}`), { cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      const data = res.ok && ct.includes('application/json') ? await res.json().catch(() => null) : null;
      const st = String(data?.status || 'pending').toLowerCase();
      if (data?.autoCompleted || st === 'approved' || st === 'completed') {
        const dep = depositRequestsRef.current.find((d) => d.id === orderId || d.orderId === orderId);
        if (dep && (dep.status === 'pending' || dep.status === 'processing')) {
          setDepositRequests((prev) =>
            prev.map((d) => (d.id === dep.id ? { ...d, ...(data?.deposit || {}), status: 'approved' } : d))
          );
          setTransactions((prev) =>
            prev.map((t) =>
              t.trxId === dep.trxId || (dep.orderId && t.detail?.includes(dep.orderId))
                ? { ...t, status: 'success' as const }
                : t
            )
          );
          // Server already ran completeDepositOnServer — sync authoritative server user snapshot cleanly
          if (userRef.current?.id) {
            fetch(apiUrl(`/api/users?userId=${encodeURIComponent(userRef.current.id)}`), { cache: 'no-store' })
              .then((r) => (r.ok ? r.json().catch(() => null) : null))
              .then((uJson) => {
                const srvUser = Array.isArray(uJson?.users) ? uJson.users[0] : null;
                if (srvUser && srvUser.id) {
                  setUser((prev) => (prev.id === srvUser.id ? { ...prev, ...srvUser, isLoggedIn: prev.isLoggedIn } : prev));
                  setAllUsers((prev) => prev.map((u) => (u.id === srvUser.id ? { ...u, ...srvUser } : u)));
                }
              })
              .catch(() => {});
          }
          confetti({ particleCount: 70, spread: 60 });
        }
        return { status: 'approved', autoCompleted: true };
      }
      if (st === 'processing') {
        const dep = depositRequestsRef.current.find((d) => d.id === orderId || d.orderId === orderId);
        if (dep && dep.status === 'pending') {
          markDepositProcessing(dep.id);
        }
      }
      if (st === 'rejected') {
        const dep = depositRequestsRef.current.find((d) => d.id === orderId || d.orderId === orderId);
        if (dep && (dep.status === 'pending' || dep.status === 'processing')) {
          rejectDepositRef.current?.(dep.id, data?.deposit?.rejectionReason || undefined);
        }
      }
      return { status: st, autoCompleted: Boolean(data?.autoCompleted) };
    } catch {
      return { status: 'pending', autoCompleted: false };
    }
  };

  const initiateEwiPayDeposit = async (
    amount: number,
    method: 'bKash' | 'Nagad' | 'USDT',
    channel: string,
    senderNumber?: string,
    usdAmountOverride?: number
  ) => {
    return initiateChannelDeposit({
      amount,
      method,
      channel,
      senderNumber,
      usdAmountOverride
    });
  };

  const syncEwiPayTransactions = async () => {
    try {
      const res = await fetch(apiUrl('/api/ewi-pay/transactions'), { cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      const data = res.ok && ct.includes('application/json') ? await res.json().catch(() => null) : null;
      const list = Array.isArray(data?.transactions) ? data.transactions : [];
      const newlyApprovedIds: string[] = [];
      const newlyRejectedItems: { id: string; note?: string }[] = [];

      if (list.length > 0) {
        setDepositRequests((prev) => {
          const nextList = [...prev];
          let changed = false;
          for (const item of list) {
            const id = String(item?.orderId || item?.order_id || item?.id || item?.depositId || item?.deposit_id || '').trim();
            const itemSession = item?.sessionId || item?.session_id ? String(item?.sessionId || item?.session_id) : '';
            const itemOrderId = String(item?.orderId || item?.order_id || '').trim();
            const itemTrx = String(item?.trx_id || item?.trxId || itemOrderId || id).toUpperCase();
            if (!id) continue;
            const rawStatus = String(item?.status || 'pending').toLowerCase();
            const displayStatus = String(item?.displayStatus || '').toLowerCase();
            const mappedStatus: DepositRequest['status'] =
              rawStatus === 'approved' ||
              rawStatus === 'completed' ||
              rawStatus === 'success' ||
              rawStatus === 'paid' ||
              item?.completed === true ||
              displayStatus === 'completed'
                ? 'approved'
                : rawStatus === 'rejected' ||
                  rawStatus === 'failed' ||
                  rawStatus === 'cancelled' ||
                  rawStatus === 'expired' ||
                  item?.rejected === true
                ? 'rejected'
                : 'pending';
            const existingIdx = nextList.findIndex(
              (d) =>
                d.id === id ||
                (itemOrderId && (d.id === itemOrderId || d.orderId === itemOrderId)) ||
                (itemSession && d.sessionId === itemSession) ||
                (itemTrx && d.trxId === itemTrx)
            );
            if (existingIdx >= 0) {
              const existing = nextList[existingIdx];
              if (existing.status === 'pending' || existing.status === 'processing') {
                if (mappedStatus === 'approved') {
                  newlyApprovedIds.push(existing.id);
                } else if (mappedStatus === 'rejected') {
                  newlyRejectedItems.push({
                    id: existing.id,
                    note: String(item?.rejectionReason || item?.reason || item?.note || '').trim() || undefined
                  });
                }
              }
              continue;
            }
            const mappedUserId = String(item?.siteUserId || item?.user_id || item?.userId || '').trim();
            const mappedPhone = String(item?.sender_number || item?.siteUserId || item?.user_id || '').trim();
            const isPriv = isPrivilegedSessionHost(isAdminLoggedInRef.current, userRef.current);
            const curUid = userRef.current?.id;
            const curUidNum = userRef.current?.uid;
            const curPhoneNorm = normalizePhone(userRef.current?.phone || '');
            const belongsToCurUser = Boolean(
              curUid &&
                (mappedUserId === curUid ||
                  (curUidNum && mappedUserId === curUidNum) ||
                  (curPhoneNorm && normalizePhone(mappedPhone) === curPhoneNorm))
            );
            if (!isPriv && !belongsToCurUser) continue;

            const mapped: DepositRequest = {
              id,
              ...(itemOrderId ? { orderId: itemOrderId } : {}),
              userId: mappedUserId,
              userPhone: mappedPhone,
              method: (item?.method as any) || 'bKash',
              channel: String(item?.channel || item?.gatewayName || `${item?.method || 'Payment'} Channel`),
              amount: Number(item?.amount) || 0,
              senderNumber: mappedPhone,
              trxId: itemTrx,
              status: mappedStatus,
              createdAtMs: Date.now(),
              time: String(item?.created_at || new Date().toLocaleString()),
              ...(itemSession ? { sessionId: itemSession } : {})
            };
            nextList.unshift(mapped);
            changed = true;
          }
          return changed ? dedupeDepositsList(nextList) : prev;
        });
      }

      // Check active checkout session & unified/method-specific deposit status for pending gateway deposits
      const pendingSessions = depositRequestsRef.current.filter(
        (d) =>
          (d.status === 'pending' || d.status === 'processing') &&
          (Boolean(d.sessionId) || d.id.startsWith('DEP_') || d.id.startsWith('ewipay_') || d.channel?.includes('EWI-Pay') || d.channel?.includes('EWI PAY'))
      );
      for (const dep of pendingSessions) {
        const methodParam = String(dep.method || '').toLowerCase().includes('nagad')
          ? 'nagad'
          : String(dep.method || '').toLowerCase().includes('bkash')
          ? 'bkash'
          : '';
        try {
          let resolvedStatus = '';
          let resolvedReason = '';
          let resolvedCompletedFlag = false;
          let resolvedRejectedFlag = false;
          if (dep.sessionId) {
            const stRes = await fetch(
              apiUrl(`/api/ewi-pay/checkout-status/${encodeURIComponent(dep.sessionId)}`),
              { cache: 'no-store' }
            );
            const stCt = stRes.headers.get('content-type') || '';
            const stData = stRes.ok && stCt.includes('application/json') ? await stRes.json().catch(() => null) : null;
            const gwObj = stData?.gateway && typeof stData.gateway === 'object' ? stData.gateway : stData;
            resolvedStatus = String(
              gwObj?.status ||
                gwObj?.session?.status ||
                gwObj?.deposit?.status ||
                gwObj?.data?.status ||
                stData?.status ||
                ''
            )
              .trim()
              .toLowerCase();
            if (
              gwObj?.completed === true ||
              stData?.completed === true ||
              String(gwObj?.displayStatus || stData?.displayStatus || '').toLowerCase() === 'completed'
            ) {
              resolvedCompletedFlag = true;
            }
            if (gwObj?.rejected === true || stData?.rejected === true) {
              resolvedRejectedFlag = true;
            }
            resolvedReason = String(
              gwObj?.rejectionReason || gwObj?.reason || gwObj?.message || stData?.reason || stData?.message || ''
            ).trim();
          }
          const orderLookupId = dep.orderId || dep.id;
          if (!resolvedCompletedFlag && !resolvedRejectedFlag && (!resolvedStatus || resolvedStatus === 'pending' || resolvedStatus === 'processing')) {
            const qs = methodParam ? `?method=${methodParam}` : '';
            const dRes = await fetch(
              apiUrl(`/api/ewi-pay/deposit-status/${encodeURIComponent(orderLookupId)}${qs}`),
              { cache: 'no-store' }
            );
            const dCt = dRes.headers.get('content-type') || '';
            const dData = dRes.ok && dCt.includes('application/json') ? await dRes.json().catch(() => null) : null;
            const dGw = dData?.gateway && typeof dData.gateway === 'object' ? dData.gateway : dData;
            const depSt = String(
              dGw?.status ||
                dGw?.deposit?.status ||
                dGw?.data?.status ||
                dData?.status ||
                ''
            )
              .trim()
              .toLowerCase();
            if (depSt) resolvedStatus = depSt;
            if (
              dGw?.completed === true ||
              dData?.completed === true ||
              String(dGw?.displayStatus || dData?.displayStatus || '').toLowerCase() === 'completed'
            ) {
              resolvedCompletedFlag = true;
            }
            if (dGw?.rejected === true || dData?.rejected === true) {
              resolvedRejectedFlag = true;
            }
            resolvedReason =
              resolvedReason ||
              String(dGw?.rejectionReason || dGw?.reason || dGw?.message || dData?.reason || dData?.message || '').trim();
          }
          if (
            resolvedCompletedFlag ||
            resolvedStatus === 'completed' ||
            resolvedStatus === 'approved' ||
            resolvedStatus === 'success' ||
            resolvedStatus === 'paid' ||
            resolvedStatus === 'verified'
          ) {
            if (!newlyApprovedIds.includes(dep.id)) newlyApprovedIds.push(dep.id);
          } else if (
            resolvedRejectedFlag ||
            resolvedStatus === 'rejected' ||
            resolvedStatus === 'failed' ||
            resolvedStatus === 'cancelled' ||
            resolvedStatus === 'expired' ||
            resolvedStatus === 'declined'
          ) {
            if (!newlyRejectedItems.some((x) => x.id === dep.id)) {
              newlyRejectedItems.push({ id: dep.id, note: resolvedReason || undefined });
            }
          }
        } catch {}
      }

      if (newlyApprovedIds.length > 0 || newlyRejectedItems.length > 0) {
        setTimeout(() => {
          newlyApprovedIds.forEach((id) => approveDepositRef.current(id));
          newlyRejectedItems.forEach((r) => rejectDepositRef.current(r.id, r.note));
        }, 40);
      }
      return list;
    } catch {
      return [];
    }
  };

  // Auto-Complete / Approve Deposit (Credits exact principal + armed Gift Code + earned VIP tier; NO 50tk auto-collect)
  const approveDeposit = (requestId: string) => {
    const req = depositRequestsRef.current.find((r) => r.id === requestId);
    if (!req || (req.status !== 'pending' && req.status !== 'processing')) return;

    lastDepositsMutationAtRef.current = Date.now();
    lastUsersMutationAtRef.current = Date.now();

    const depositAmt = req.amount;
    const isUsdtDeposit = String(req.method || '').toUpperCase() === 'USDT';
    const autoDepositBonus = getDepositBonusForBdt(depositAmt);
    const autoBonusTurnover = getDepositBonusTurnover(autoDepositBonus);
    const depositTurnover = depositAmt * 1;
    const totalTurnoverAdded = +(depositTurnover + autoBonusTurnover).toFixed(2);
    const totalCredit = +(depositAmt + autoDepositBonus).toFixed(2);

    const approvedReq: DepositRequest = {
      ...req,
      status: 'approved',
      bonusAmount: autoDepositBonus,
      bonusTurnover: autoBonusTurnover
    };
    setDepositRequests((prev) =>
      prev.map((r) => (r.id === requestId ? approvedReq : r))
    );
    updateDepositInFirebase(
      requestId,
      { status: 'approved', bonusAmount: autoDepositBonus, bonusTurnover: autoBonusTurnover },
      approvedReq
    ).catch(() => {});

    const tzOffset =
      typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number'
        ? adminSettingsRef.current.timezoneOffsetMinutes
        : 360;
    const todayStr = getLocalDateStr(new Date(), tzOffset);
    const vipTxs: Transaction[] = [];
    const vipNotifs: AppNotification[] = [];
    let vipCreditedTotal = 0;

    const normReqPhone = normalizePhone(req.userPhone || req.senderNumber || '');
    const isReqUser = (u: User) =>
      u.id === req.userId ||
      u.uid === req.userId ||
      (normReqPhone !== '' && normalizePhone(u.phone || '') === normReqPhone);

    // Check if target user has an active Pending Deposit Bonus Gift Code (e.g. 200% Deposit Bonus)
    const usersSnapshot = allUsersRef.current;
    const preMatchedUser = usersSnapshot.find(isReqUser) || (isReqUser(userRef.current) ? userRef.current : undefined);
    const pendingGiftCodeStr = String(preMatchedUser?.pendingDepositBonusCode || '').trim().toUpperCase();
    let pendingGiftItem = pendingGiftCodeStr
      ? (adminSettingsRef.current.activeGiftCodes || []).find(
          (c) => c.code.toUpperCase() === pendingGiftCodeStr && c.active !== false && c.rewardType === 'deposit_percent'
        )
      : undefined;
    if (pendingGiftItem && pendingGiftItem.expiresAt && pendingGiftItem.expiresAt > 0 && Date.now() > pendingGiftItem.expiresAt) {
      pendingGiftItem = undefined;
    }
    if (pendingGiftItem && (pendingGiftItem.claimedCount || 0) >= (pendingGiftItem.maxClaims || 1)) {
      pendingGiftItem = undefined;
    }
    const giftBonusPct = pendingGiftItem ? Number(pendingGiftItem.depositBonusPercent || pendingGiftItem.amount || 200) : 0;
    const giftBonusCredit = pendingGiftItem ? +((depositAmt * giftBonusPct) / 100).toFixed(2) : 0;
    const giftBonusTurnover = pendingGiftItem
      ? Number(pendingGiftItem.turnoverAmount && pendingGiftItem.turnoverAmount > 0 ? pendingGiftItem.turnoverAmount : giftBonusCredit)
      : 0;
    const giftBonusReason = pendingGiftItem
      ? String(pendingGiftItem.reason || pendingGiftItem.note || `${giftBonusPct}% Deposit Bonus`).trim()
      : '';

    let creditedTargetUser: User | undefined;

    const applyDepositBonusFields = (u: User): User => {
      const nextCreditedCodes = pendingGiftItem
        ? [...(u.creditedDepositBonusCodes || []), `${pendingGiftItem.code}:${requestId}`]
        : u.creditedDepositBonusCodes;
      return {
        ...u,
        balance: +(u.balance + totalCredit + giftBonusCredit).toFixed(2),
        exp: u.exp + depositAmt,
        totalDeposited: (u.totalDeposited || 0) + depositAmt,
        firstDepositAmount:
          typeof u.firstDepositAmount === 'number' && u.firstDepositAmount > 0
            ? u.firstDepositAmount
            : depositAmt,
        turnoverRequired: (u.turnoverRequired || 0) + totalTurnoverAdded + giftBonusTurnover,
        ...(pendingGiftItem
          ? {
              pendingDepositBonusCode: '',
              creditedDepositBonusCodes: nextCreditedCodes,
              lastGiftClaimTime: new Date().toLocaleString(),
              lastGiftCode: pendingGiftItem.code,
              lastGiftAmount: giftBonusCredit,
              lastGiftReason: giftBonusReason
            }
          : {}),
        attendanceState: {
          claimedDays: u.attendanceState?.claimedDays || [],
          lastClaimDate: u.attendanceState?.lastClaimDate,
          streak: u.attendanceState?.streak || 0,
          lastDepositDate: todayStr
        }
      };
    };

    setAllUsers((prevUsers) =>
      prevUsers.map((u) => {
        if (isReqUser(u)) {
          const baseUser = applyDepositBonusFields(u);
          const autoVip = applyAutoVipRewards(baseUser);
          vipTxs.push(...autoVip.newTxs);
          vipNotifs.push(...autoVip.newNotifs);
          vipCreditedTotal = autoVip.totalCredited;
          creditedTargetUser = autoVip.updatedUser;
          syncUserEverywhere(autoVip.updatedUser);
          return autoVip.updatedUser;
        }
        return u;
      })
    );

    // Record Gift Code claimant entry if pending deposit bonus gift code just triggered
    if (pendingGiftItem && giftBonusCredit > 0) {
      const targetRefUser = creditedTargetUser || preMatchedUser;
      const claimerKey = normalizePhone(targetRefUser?.phone || req.userPhone || '') || req.userId;
      const claimRec = {
        userId: targetRefUser?.id || req.userId,
        uid: targetRefUser?.uid,
        nickname: targetRefUser?.nickname || 'Member',
        contact: targetRefUser?.phone || targetRefUser?.email || req.userPhone || '',
        amount: giftBonusCredit,
        depositAmount: depositAmt,
        reason: giftBonusReason,
        time: new Date().toLocaleString()
      };
      const nextGiftCodes = (adminSettingsRef.current.activeGiftCodes || []).map((gc) => {
        if (gc.code !== pendingGiftItem!.code) return gc;
        const prevBy = Array.isArray(gc.claimedBy) ? gc.claimedBy : [];
        return {
          ...gc,
          claimedCount: (gc.claimedCount || 0) + 1,
          claimedBy: claimerKey && !prevBy.includes(claimerKey) ? [...prevBy, claimerKey] : prevBy,
          claimRecords: [claimRec, ...(gc.claimRecords || [])]
        };
      });
      updateAdminSettings({ activeGiftCodes: nextGiftCodes });
    }

    // Credit referral deposit commission, Auto Recharge Bonus (1st/2nd/3rd), & Daily Refer Milestone Bonus
    const matchedDepUser = creditedTargetUser || usersSnapshot.find(isReqUser);
    if (matchedDepUser?.referredBy) {
      const refPct = Number(adminSettingsRef.current.referCommissionPercent ?? 10) / 100;
      const refCommissionAmt = +(depositAmt * refPct).toFixed(2);
      setReferrals((prev) =>
        prev.map((r) => {
          if (r.uid === matchedDepUser.uid || r.referrerCode === matchedDepUser.referredBy) {
            const updatedRef: ReferralMember = {
              ...r,
              depositAmount: +(Number(r.depositAmount || 0) + depositAmt).toFixed(2),
              commission: +(Number(r.commission || 0) + refCommissionAmt).toFixed(2)
            };
            saveReferralToFirebase(updatedRef).catch(() => {});
            fetch(apiUrl('/api/referrals'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ referral: updatedRef })
            }).catch(() => {});
            return updatedRef;
          }
          return r;
        })
      );

      const refOwner = usersSnapshot.find(
        (u) => u.inviteCode === matchedDepUser.referredBy || u.uid === matchedDepUser.referredBy
      );
      if (refOwner) {
        // Count prior approved deposits of this downline user (excluding current requestId)
        const priorApprovedCount = depositRequestsRef.current.filter(
          (d) =>
            d.id !== requestId &&
            d.status === 'approved' &&
            (d.userId === matchedDepUser.id ||
              d.userId === matchedDepUser.uid ||
              (normReqPhone !== '' && normalizePhone(d.userPhone || d.senderNumber || '') === normReqPhone))
        ).length;
        const depositOrdinal = priorApprovedCount + 1;

        let rechargeBonus = 0;
        if (depositOrdinal === 1 && depositAmt >= 200) {
          const t1: Array<[number, number]> = [
            [120000, 4088], [60000, 4088], [12000, 1088], [5000, 428],
            [3000, 228], [1000, 128], [500, 68], [200, 38]
          ];
          const hit = t1.find(([minA]) => depositAmt >= minA);
          if (hit) rechargeBonus = hit[1];
        } else if (depositOrdinal === 2 && depositAmt >= 500) {
          const t2: Array<[number, number]> = [
            [120000, 12000], [60000, 6000], [12000, 888], [5000, 488],
            [1000, 188], [500, 98]
          ];
          const hit = t2.find(([minA]) => depositAmt >= minA);
          if (hit) rechargeBonus = hit[1];
        } else if (depositOrdinal === 3 && depositAmt >= 1000) {
          const t3: Array<[number, number]> = [
            [120000, 12000], [60000, 6000], [12000, 1200], [5000, 500], [1000, 100]
          ];
          const hit = t3.find(([minA]) => depositAmt >= minA);
          if (hit) rechargeBonus = hit[1];
        }

        // Daily Refer Bonus (Qualified same-day downline deposits >= ৳500)
        let dailyReferDelta = 0;
        let nextDailyAwarded = refOwner.dailyReferQualifiersDate === todayStr ? Number(refOwner.dailyReferBonusTierAwarded || 0) : 0;
        if (depositAmt >= 500) {
          const downlineCodes = new Set(
            usersSnapshot
              .filter((u) => u.referredBy === refOwner.inviteCode || u.referredBy === refOwner.uid)
              .map((u) => u.id)
          );
          const todayQualifiedUsers = new Set<string>();
          depositRequestsRef.current.forEach((d) => {
            if (d.status === 'approved' && d.amount >= 500 && downlineCodes.has(d.userId)) {
              const dDate = getLocalDateStr(new Date(Date.parse(d.time) || Date.now()), tzOffset);
              if (dDate === todayStr) todayQualifiedUsers.add(d.userId);
            }
          });
          if (downlineCodes.has(matchedDepUser.id)) todayQualifiedUsers.add(matchedDepUser.id);
          const countToday = todayQualifiedUsers.size;
          const dailyTiers: Array<[number, number]> = [
            [300, 45551], [150, 20551], [100, 10551], [80, 7551],
            [50, 4551], [30, 2551], [20, 1551], [10, 751], [5, 351], [3, 151]
          ];
          const dHit = dailyTiers.find(([reqCnt]) => countToday >= reqCnt);
          if (dHit && dHit[1] > nextDailyAwarded) {
            dailyReferDelta = +(dHit[1] - nextDailyAwarded).toFixed(2);
            nextDailyAwarded = dHit[1];
          }
        }

        const totalOwnerCredit = +(refCommissionAmt + rechargeBonus + dailyReferDelta).toFixed(2);
        const ownerBonusTurnover = +(rechargeBonus + dailyReferDelta).toFixed(2);
        if (totalOwnerCredit > 0) {
          const ownerNextBal = +(Number(refOwner.balance || 0) + totalOwnerCredit).toFixed(2);
          const ownerNextTurnover = +((refOwner.turnoverRequired || 0) + ownerBonusTurnover).toFixed(2);
          const updatedOwner = syncUserEverywhere({
            ...refOwner,
            balance: ownerNextBal,
            turnoverRequired: ownerNextTurnover,
            dailyReferQualifiersDate: todayStr,
            dailyReferBonusTierAwarded: nextDailyAwarded
          });
          setAllUsers((prev) => prev.map((u) => (u.id === refOwner.id ? updatedOwner : u)));
          if (rechargeBonus > 0) {
            const rbTx: Transaction = {
              id: `tx_${Date.now()}_recb`,
              userId: refOwner.id,
              type: 'recharge_bonus',
              title: `Recharge Bonus (${depositOrdinal}${depositOrdinal === 1 ? 'st' : depositOrdinal === 2 ? 'nd' : 'rd'} Downline Deposit)`,
              detail: `Downline deposited ৳${depositAmt} • +৳${rechargeBonus} (1x Turnover)`,
              amount: rechargeBonus,
              balanceAfter: ownerNextBal,
              time: new Date().toLocaleString(),
              status: 'success'
            };
            vipTxs.push(rbTx);
            vipNotifs.push({
              id: `notif_${Date.now()}_recb`,
              userId: refOwner.id,
              title: 'Referral Recharge Bonus Credited!',
              message: `Auto-credited +৳${rechargeBonus} bonus (1x turnover) for your referral's deposit #${depositOrdinal}.`,
              type: 'bonus',
              read: false,
              time: new Date().toLocaleString()
            });
          }
          if (dailyReferDelta > 0) {
            const drTx: Transaction = {
              id: `tx_${Date.now()}_dref`,
              userId: refOwner.id,
              type: 'daily_refer_bonus',
              title: 'Daily Refer Bonus Auto-Credited',
              detail: `Same-day referral milestone unlocked • +৳${dailyReferDelta}`,
              amount: dailyReferDelta,
              balanceAfter: ownerNextBal,
              time: new Date().toLocaleString(),
              status: 'success'
            };
            vipTxs.push(drTx);
            vipNotifs.push({
              id: `notif_${Date.now()}_dref`,
              userId: refOwner.id,
              title: 'Daily Refer Milestone Bonus!',
              message: `Auto-credited +৳${dailyReferDelta} for today's active referral depositors!`,
              type: 'bonus',
              read: false,
              time: new Date().toLocaleString()
            });
          }
        }
      }
    }

    if (isReqUser(userRef.current)) {
      setUser((u) => {
        const baseUser = applyDepositBonusFields(u);
        const autoVip = applyAutoVipRewards(baseUser);
        if (vipTxs.length === 0) vipTxs.push(...autoVip.newTxs);
        if (vipNotifs.length === 0) vipNotifs.push(...autoVip.newNotifs);
        if (vipCreditedTotal === 0) vipCreditedTotal = autoVip.totalCredited;
        return syncUserEverywhere(autoVip.updatedUser);
      });
    }

    const timeNow = new Date().toLocaleString();
    const extraGiftTxs: Transaction[] = [];
    if (autoDepositBonus > 0) {
      const autoBonusTx: Transaction = {
        id: `tx_${Date.now()}_depbonus`,
        userId: req.userId,
        type: 'deposit_bonus',
        title: isUsdtDeposit ? 'TRC20 Deposit Auto Bonus (+10x Turnover)' : 'Deposit Auto Bonus (+10x Turnover)',
        detail: `Auto-collected +৳${autoDepositBonus.toFixed(2)} bonus on ৳${depositAmt.toFixed(0)} deposit • Turnover +৳${autoBonusTurnover.toFixed(2)} (${BONUS_TURNOVER_MULTIPLIER}x)`,
        amount: autoDepositBonus,
        balanceAfter: +((preMatchedUser?.balance ?? userRef.current.balance) + totalCredit).toFixed(2),
        time: timeNow,
        status: 'success'
      };
      extraGiftTxs.push(autoBonusTx);
      saveTransactionToFirebase(autoBonusTx).catch(() => {});
      vipNotifs.push({
        id: `notif_${Date.now()}_depbonus`,
        userId: req.userId,
        title: `Deposit Bonus +৳${autoDepositBonus.toFixed(2)} Collected!`,
        message: `Auto-credited +৳${autoDepositBonus.toFixed(2)} bonus with 10x turnover (+৳${autoBonusTurnover.toFixed(2)}).`,
        time: timeNow,
        read: false,
        type: 'bonus'
      });
    }
    if (pendingGiftItem && giftBonusCredit > 0) {
      const gTx: Transaction = {
        id: `tx_${Date.now()}_depgift`,
        userId: req.userId,
        type: 'gift',
        title: `${giftBonusPct}% Deposit Gift Bonus (${pendingGiftItem.code})`,
        detail: `${giftBonusReason} • ৳${depositAmt} Deposit × ${giftBonusPct}% (+৳${giftBonusTurnover} Turnover)`,
        amount: giftBonusCredit,
        balanceAfter: +((preMatchedUser?.balance ?? userRef.current.balance) + totalCredit + giftBonusCredit).toFixed(2),
        time: timeNow,
        status: 'success'
      };
      extraGiftTxs.push(gTx);
      saveTransactionToFirebase(gTx).catch(() => {});
      const gNotif: AppNotification = {
        id: `notif_${Date.now()}_depgift`,
        userId: req.userId,
        title: `${giftBonusPct}% Deposit Gift Credited!`,
        message: `Code ${pendingGiftItem.code} credited +৳${giftBonusCredit.toFixed(2)} for your ৳${depositAmt} deposit. Reason: ${giftBonusReason}`,
        time: timeNow,
        read: false,
        type: 'bonus'
      };
      vipNotifs.push(gNotif);
    }

    vipTxs.forEach((vt) => saveTransactionToFirebase(vt).catch(() => {}));

    setTransactions((prev) => [
      ...extraGiftTxs,
      ...vipTxs,
      ...prev.map((t) =>
        t.trxId === req.trxId
          ? {
              ...t,
              status: 'success' as const,
              balanceAfter: +((preMatchedUser?.balance ?? userRef.current.balance) + totalCredit).toFixed(2)
            }
          : t
      )
    ]);

    if (vipNotifs.length > 0) {
      setNotifications((prev) => [...vipNotifs, ...prev].slice(0, 50));
      vipNotifs.forEach((nf) => saveNotificationToFirebase(nf).catch(() => {}));
    }

    fetch(apiUrl('/api/deposits/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: requestId, status: 'approved' })
    }).catch(() => {});

    confetti({ particleCount: 70, spread: 60 });
    showToast(
      autoDepositBonus > 0
        ? `Deposit ৳${depositAmt} + ৳${autoDepositBonus.toFixed(2)} bonus auto-credited (10x bonus turnover)!`
        : giftBonusCredit > 0
        ? `Deposit ৳${depositAmt} complete! +৳${giftBonusCredit.toFixed(0)} (${giftBonusPct}% Gift Bonus) credited!`
        : vipCreditedTotal > 0
        ? `Deposit ৳${depositAmt} complete! +৳${vipCreditedTotal} VIP Bonus auto-credited!`
        : `Deposit ৳${depositAmt} completed & added to wallet!`
    );
  };
  approveDepositRef.current = approveDeposit;

  const markDepositProcessing = (requestId: string) => {
    const req = depositRequestsRef.current.find((r) => r.id === requestId);
    if (!req || req.status === 'approved' || req.status === 'rejected') return;

    lastDepositsMutationAtRef.current = Date.now();
    const updated: DepositRequest = { ...req, status: 'processing' };
    setDepositRequests((prev) => prev.map((r) => (r.id === requestId ? updated : r)));
    updateDepositInFirebase(requestId, { status: 'processing' }, updated).catch(() => {});

    fetch(apiUrl('/api/deposits/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: requestId, status: 'processing' })
    }).catch(() => {});
    showToast(`Deposit ${req.trxId || req.id} marked as Processing`);
  };

  // Reject Deposit (with reason)
  const rejectDeposit = (requestId: string, note?: string) => {
    const req = depositRequestsRef.current.find((r) => r.id === requestId);
    if (!req || req.status === 'rejected' || req.status === 'approved') return;

    const cleanNote = String(note || '').trim() || 'Rejected by Administrator';
    lastDepositsMutationAtRef.current = Date.now();
    const rejectedReq: DepositRequest = {
      ...req,
      status: 'rejected',
      adminNote: cleanNote,
      rejectionReason: cleanNote
    };
    setDepositRequests((prev) =>
      prev.map((r) => (r.id === requestId ? rejectedReq : r))
    );
    updateDepositInFirebase(
      requestId,
      { status: 'rejected', adminNote: cleanNote, rejectionReason: cleanNote },
      rejectedReq
    ).catch(() => {});

    fetch(apiUrl('/api/deposits/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: requestId, status: 'rejected', rejectionReason: cleanNote })
    }).catch(() => {});

    setTransactions((prev) =>
      prev.map((t) => (t.trxId === req.trxId ? { ...t, status: 'rejected' as const, detail: cleanNote } : t))
    );

    showToast(`Deposit ৳${req.amount} rejected`);
  };
  rejectDepositRef.current = rejectDeposit;

  // Password Recovery via Customer Care Live Chat (never expose passwords directly)
  const requestPasswordRecovery = async (phone: string, note?: string) => {
    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone) {
      return { success: false, message: 'Please enter your registered phone number' };
    }

    try {
      await fetch(apiUrl('/api/password-requests'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone, note: note || 'User requested password recovery via Customer Care' })
      });
    } catch {}

    return {
      success: true,
      message: 'To reset or recover your password, please message Customer Care in Live Chat.'
    };
  };

  // Claim One-Time ৳50 Deposit Bonus (Temporarily Paused by Administrator)
  const claimDepositBonus = () => {
    const msg = '৳50 Deposit Bonus is temporarily paused.';
    showToast(msg);
    return { success: false, message: msg };
  };

  // Claim VIP Level-Up or Monthly Privilege Reward (strictly per-user & synced)
  const claimVipReward = (level: number, type: 'levelUp' | 'monthly', amount: number) => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please login first!');
      return { success: false, message: 'Login required' };
    }
    if (amount <= 0) {
      return { success: false, message: 'Not available for this VIP tier' };
    }
    if (user.vipLevel < level) {
      showToast(`Deposit more to unlock VIP${level} before claiming this reward!`);
      return { success: false, message: `Reach VIP${level} to unlock` };
    }

    const key = `${type}_${level}`;
    const alreadyClaimed = Boolean(user.claimedVipBonuses?.[key]);
    if (type === 'levelUp' && alreadyClaimed) {
      showToast(`VIP${level} Level-Up bonus already credited!`);
      return { success: false, message: 'Already claimed' };
    }
    if (type === 'monthly') {
      const lastTs = Number(user.vipMonthlyLastClaim?.[String(level)] || 0);
      if (lastTs > 0 && Date.now() - lastTs < MONTHLY_VIP_MS) {
        showToast(`VIP${level} Monthly salary already credited for this 30-day cycle!`);
        return { success: false, message: 'Already claimed this month' };
      }
    }

    const newBal = +(user.balance + amount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      claimedVipBonuses: {
        ...(user.claimedVipBonuses || {}),
        [key]: true
      },
      vipMonthlyLastClaim:
        type === 'monthly'
          ? { ...(user.vipMonthlyLastClaim || {}), [String(level)]: Date.now() }
          : user.vipMonthlyLastClaim
    });

    setUser(updatedUser);
    setAllUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));

    const vipClaimTx: Transaction = {
      id: `tx_${Date.now()}_vip`,
      userId: user.id,
      type: 'vip_bonus',
      title: `VIP${level} ${type === 'levelUp' ? 'Level-Up' : 'Monthly'} Bonus`,
      detail: `Auto Credited to Wallet: ৳${amount.toLocaleString()}`,
      amount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [vipClaimTx, ...prev]);
    saveTransactionToFirebase(vipClaimTx).catch(() => {});

    confetti({ particleCount: 75, spread: 70 });
    return { success: true, message: 'Claimed' };
  };

  // Withdraw Funds (E-Wallet bKash/Nagad & USDT; enforces Hold balance block & turnover)
  const withdraw = (
    amount: number,
    method: 'bKash' | 'Nagad' | 'Rocket' | 'Upay' | 'USDT',
    loginPass?: string,
    opts?: { accountNumber?: string; accountName?: string; usdAmount?: number; network?: string; channel?: string }
  ) => {
    if (adminSettings.withdrawEnabled === false) {
      showToast('Withdraw system is currently disabled by Administrator!');
      return { success: false, message: 'Withdraw system is currently disabled' };
    }
    if (user.isBanned) {
      showToast('Your account is banned by Administrator! Withdrawals disabled.');
      return { success: false, message: 'Account is banned by Administrator' };
    }
    if (user.isLocked) {
      showToast('Account security locked! Please unlock via Admin support.');
      return { success: false, message: user.lockReason || 'Account is security locked' };
    }
    const isDemoUser = Boolean(user.isDemo);
    if (!isDemoUser && !user.gmailVerified) {
      showToast('Please verify your Gmail ID first before withdrawing.');
      return { success: false, message: 'Please verify your Gmail ID first before withdrawing.' };
    }
    const isUsdt = method === 'USDT';
    const usdtRate = Math.max(80, Number(adminSettings.usdtRateBdt || 120));
    const minWd = isUsdt ? +(10 * usdtRate).toFixed(2) : Math.max(300, Number(adminSettings.minWithdraw) || 300);
    const maxWd = isUsdt ? +(50000 * usdtRate).toFixed(2) : 50000;
    if (amount < minWd) {
      return {
        success: false,
        message: isUsdt
          ? `Minimum USDT withdrawal is 10 USDT (৳${minWd.toLocaleString()})`
          : `Minimum withdrawal is ৳${minWd}`
      };
    }
    if (amount > maxWd) {
      return {
        success: false,
        message: isUsdt ? `Maximum USDT withdrawal is 50,000 USDT` : 'Maximum withdrawal is ৳50,000'
      };
    }
    if (user.balance < amount) return { success: false, message: 'Insufficient wallet balance' };
    const lockedAmt = Math.max(0, Number(user.lockedBalance || 0));
    const withdrawableAmt = Math.max(0, +(user.balance - lockedAmt).toFixed(2));
    if (lockedAmt > 0 && amount > withdrawableAmt) {
      return {
        success: false,
        message: `Withdrawable balance is ৳${withdrawableAmt.toFixed(2)} (৳${lockedAmt.toFixed(2)} balance is on Hold — cannot play or withdraw until Admin releases it)`
      };
    }

    const fallbackBound =
      method === 'USDT'
        ? user.boundUsdt
        : opts?.accountNumber ||
          user.boundWallets?.find((w) => w.type === method)?.number ||
          (method === 'bKash' ? user.boundBkash : method === 'Nagad' ? user.boundNagad : undefined);
    const targetBound = String(
      opts?.accountNumber ||
        fallbackBound ||
        (isDemoUser ? (isUsdt ? 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t' : user.phone || '01700000000') : '')
    ).trim();
    if (!targetBound) {
      return {
        success: false,
        message:
          method === 'USDT'
            ? 'Please add your USDT address first before withdrawing.'
            : `Please add your ${method} E-Wallet account first before withdrawing.`
      };
    }

    // Verify login password when supplied
    if (loginPass !== undefined && user.loginPassword && user.loginPassword !== loginPass.trim()) {
      return { success: false, message: 'Incorrect login password! Please enter your real password.' };
    }

    // Check Turnover requirement (skipped for Demo accounts)
    const remainingTurnover = Math.max(0, (user.turnoverRequired || 0) - (user.turnoverCompleted || 0));
    if (!isDemoUser && remainingTurnover > 0) {
      return {
        success: false,
        message: `Insufficient turnover! Need to bet ৳${remainingTurnover.toFixed(2)} more to withdraw.`
      };
    }

    const newBal = +(user.balance - amount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      ...(isDemoUser ? { totalWithdrawn: +((user.totalWithdrawn || 0) + amount).toFixed(2) } : {})
    });
    setUser(updatedUser);
    setAllUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));

    const nowMs = Date.now();
    const wdOrderId = `WD${nowMs}${Math.floor(1000 + Math.random() * 9000)}`;
    const computedUsd = isUsdt ? Number((opts?.usdAmount ?? amount / usdtRate).toFixed(2)) : undefined;
    const cleanAccName = opts?.accountName?.trim() || undefined;
    const newWd: WithdrawRequest = {
      id: wdOrderId,
      orderId: wdOrderId,
      userId: user.id,
      userName: cleanAccName || user.nickname || user.phone || 'User',
      userPhone: user.phone || user.email || '',
      amount,
      ...(computedUsd !== undefined ? { usdAmount: computedUsd } : {}),
      method,
      channel: String(opts?.channel || method).trim(),
      number: targetBound,
      ...(cleanAccName ? { accountName: cleanAccName } : {}),
      ...(isUsdt ? { network: opts?.network || user.usdtNetwork || 'TRC20' } : {}),
      status: isDemoUser ? 'completed' : 'pending',
      ...(isDemoUser ? { isDemo: true, adminNote: 'Demo Instant Auto-Complete' } : {}),
      createdAtMs: nowMs,
      time: new Date(nowMs).toLocaleString()
    };
    lastWithdrawsMutationAtRef.current = nowMs;
    setWithdrawRequests((prev) => [newWd, ...prev.filter((w) => w.id !== wdOrderId && w.orderId !== wdOrderId)]);
    saveWithdrawToFirebase(newWd).catch(() => {});

    fetch(apiUrl('/api/withdraws'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newWd, uid: user.uid })
    }).catch(() => {});

    const newTx: Transaction = {
      id: `tx_${Date.now()}`,
      userId: user.id,
      type: 'withdraw',
      title: isUsdt
        ? `Withdraw ${computedUsd} USDT (${targetBound.slice(0, 6)}...${targetBound.slice(-4)})`
        : `Withdraw to ${method} (${targetBound})`,
      detail: isDemoUser ? `Order ${wdOrderId} • Completed Instantly` : `Order ${wdOrderId} • Pending Approval`,
      amount: -amount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: isDemoUser ? 'success' : 'pending',
      method,
      trxId: wdOrderId
    };

    setTransactions((prev) => [newTx, ...prev]);
    saveTransactionToFirebase(newTx).catch(() => {});

    if (!isDemoUser) {
      const applyNotif: AppNotification = {
        id: `notif_wd_req_${wdOrderId}`,
        userId: user.id,
        title: 'Apply for withdrawal',
        message: 'Your withdrawal request has been sent',
        type: 'system',
        read: false,
        createdAtMs: nowMs,
        time: new Date(nowMs).toLocaleString()
      };
      setNotifications((prev) => [applyNotif, ...prev.filter((n) => n.id !== applyNotif.id)].slice(0, 50));
      saveNotificationToFirebase(applyNotif).catch(() => {});
    }
    return { success: true, message: isDemoUser ? 'Completed Instantly' : 'Success' };
  };

  // Safe Vault (Minimum ৳200 deposit into Safe)
  const transferSafe = (amount: number, direction: 'in' | 'out') => {
    if (amount <= 0) return { success: false, message: 'Invalid amount' };

    if (direction === 'in') {
      if (amount < 200) return { success: false, message: 'Minimum Safe Vault deposit is ৳200' };
      const withdrawableAmt = Math.max(0, +(user.balance - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
      if (user.balance < amount || amount > withdrawableAmt) {
        return { success: false, message: 'Balance on Hold cannot be transferred to Safe Vault until released by Admin' };
      }
      const updatedUser = syncUserEverywhere({
        ...user,
        balance: +(user.balance - amount).toFixed(2),
        safeBalance: +((user.safeBalance || 0) + amount).toFixed(2)
      });
      setUser(updatedUser);
      setAllUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
      showToast(`Transferred ৳${amount} into Safe Vault`);
      return { success: true, message: 'Transferred' };
    } else {
      if ((user.safeBalance || 0) < amount) return { success: false, message: 'Insufficient Safe balance' };
      const updatedUser = syncUserEverywhere({
        ...user,
        balance: +(user.balance + amount).toFixed(2),
        safeBalance: +((user.safeBalance || 0) - amount).toFixed(2)
      });
      setUser(updatedUser);
      setAllUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
      showToast(`Transferred ৳${amount} out of Safe Vault`);
      return { success: true, message: 'Transferred' };
    }
  };

  // Claim Gift Code (Global Admin-controlled, supports Fixed & 200% Deposit Bonus, Reason display, targetUid, maxClaims, expiry, 1-per-user)
  const claimGiftCode = async (code: string) => {
    if (adminSettings.giftCodeEnabled === false) {
      return { success: false, message: 'Gift Code claims are currently disabled by Administrator!' };
    }
    if (!user.isLoggedIn) {
      return { success: false, message: 'Please log in first to redeem gift codes!' };
    }
    if (user.isBanned) {
      return { success: false, message: 'Your account is banned by Administrator!' };
    }

    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      return { success: false, message: 'Please enter a valid gift code' };
    }

    let bonus = 0;
    let turnoverReq = 0;
    let reasonText = '';
    let rewardTypeResolved: 'fixed' | 'deposit_percent' = 'fixed';
    let depositPctResolved = 0;
    let pendingDeposit = false;
    let qualifyingDepId: string | undefined;

    let handledByServer = false;
    try {
      const res = await fetch(apiUrl('/api/gift-codes/redeem'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: trimmed,
          userId: user.id,
          userUid: user.uid,
          phone: user.phone || user.email || user.id,
          nickname: user.nickname
        })
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (!data) throw new Error('Invalid JSON');
        if (!res.ok || !data.success) {
          return { success: false, message: data.message || 'Invalid or expired gift code' };
        }
        handledByServer = true;
        pendingDeposit = Boolean(data.pendingDeposit);
        bonus = Number(data.amount) || 0;
        turnoverReq = Number(data.turnoverAmount ?? data.amount) || 0;
        reasonText = String(data.reason || '');
        rewardTypeResolved = data.rewardType === 'deposit_percent' ? 'deposit_percent' : 'fixed';
        depositPctResolved = Number(data.depositBonusPercent || 0);
        if (data.settings) {
          setAdminSettings((prev) => ({ ...prev, ...data.settings }));
          saveAppSettingsToFirebase({ ...adminSettingsRef.current, ...data.settings }).catch(() => {});
        }
      }
    } catch {
      // Static deployment fallback
    }

    if (!handledByServer) {
      const activeIdx = adminSettings.activeGiftCodes.findIndex(
        (c) => c.code.toUpperCase() === trimmed
      );
      if (activeIdx < 0) {
        return { success: false, message: 'Invalid or non-existent gift code' };
      }

      const active = adminSettings.activeGiftCodes[activeIdx];
      const now = Date.now();
      if (active.active === false) {
        return { success: false, message: 'This gift code is currently inactive!' };
      }
      if (active.expiresAt && active.expiresAt > 0 && now > active.expiresAt) {
        return { success: false, message: 'This gift code has expired!' };
      }
      if ((active.claimedCount || 0) >= (active.maxClaims || 1)) {
        return { success: false, message: 'Gift code claim limit has been reached!' };
      }
      const targetUidRaw = String(active.targetUid || '').trim().toUpperCase();
      if (targetUidRaw && targetUidRaw !== 'ALL') {
        const allowedUids = targetUidRaw.split(/[\s,;]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
        const myUid = String(user.uid || '').trim().toUpperCase();
        if (!myUid || !allowedUids.includes(myUid)) {
          return {
            success: false,
            message: 'This gift code is reserved for a specific UID and is not valid for your account.'
          };
        }
      }
      if (active.minRequiredBalance && user.balance < active.minRequiredBalance) {
        return { success: false, message: `Minimum ৳${active.minRequiredBalance} balance required to claim this code!` };
      }
      const claimerKey = normalizePhone(user.phone || '') || user.id;
      const claimedBy = Array.isArray(active.claimedBy) ? active.claimedBy : [];
      if (claimerKey && claimedBy.includes(claimerKey)) {
        return { success: false, message: 'You have already claimed this gift code!' };
      }

      rewardTypeResolved = active.rewardType === 'deposit_percent' ? 'deposit_percent' : 'fixed';
      depositPctResolved = Number(active.depositBonusPercent || active.amount || 200);
      reasonText = String(active.reason || active.note || (rewardTypeResolved === 'deposit_percent' ? `${depositPctResolved}% Deposit Bonus` : 'Admin Gift Bonus')).trim();

      if (rewardTypeResolved === 'deposit_percent') {
        const normMyPhone = normalizePhone(user.phone || '');
        const recentCutoff = Number(active.createdAt || 0) - 24 * 60 * 60 * 1000;
        const creditedList = Array.isArray(user.creditedDepositBonusCodes) ? user.creditedDepositBonusCodes : [];
        const approvedDeps = depositRequests.filter((d) => {
          if (d.status !== 'approved') return false;
          const depPhone = normalizePhone(d.userPhone || d.senderNumber || '');
          const belongs =
            d.userId === user.id ||
            (user.uid && d.userId === user.uid) ||
            (normMyPhone !== '' && depPhone === normMyPhone);
          if (!belongs) return false;
          if (creditedList.includes(`${trimmed}:${d.id}`)) return false;
          const parsedTs = Date.parse(d.time || '');
          if (Number.isFinite(parsedTs) && recentCutoff > 0 && parsedTs < recentCutoff) return false;
          return d.amount > 0;
        });

        const qualifyingDep = approvedDeps[0];
        if (!qualifyingDep) {
          pendingDeposit = true;
          const activatedUser = syncUserEverywhere({
            ...user,
            pendingDepositBonusCode: trimmed
          });
          setUser(activatedUser);
          const msg = `${depositPctResolved}% Deposit Bonus (${trimmed}) activated! Make a deposit & bonus will auto-credit on approval.`;
          showToast(msg);
          return { success: true, pendingDeposit: true, message: msg };
        }

        qualifyingDepId = qualifyingDep.id;
        bonus = +((qualifyingDep.amount * depositPctResolved) / 100).toFixed(2);
        turnoverReq =
          active.turnoverAmount && Number(active.turnoverAmount) > 0
            ? Number(active.turnoverAmount)
            : bonus;

        const claimRecord = {
          userId: user.id,
          uid: user.uid,
          nickname: user.nickname || 'User',
          contact: user.phone || user.email || '',
          amount: bonus,
          depositAmount: qualifyingDep.amount,
          reason: reasonText,
          time: new Date().toLocaleString()
        };

        const updatedCodes = adminSettings.activeGiftCodes.map((c, idx) =>
          idx === activeIdx
            ? {
                ...c,
                claimedCount: (c.claimedCount || 0) + 1,
                claimedBy: claimerKey ? [...claimedBy, claimerKey] : claimedBy,
                claimRecords: [claimRecord, ...(c.claimRecords || [])]
              }
            : c
        );
        const nextSettings = { ...adminSettingsRef.current, activeGiftCodes: updatedCodes };
        setAdminSettings(nextSettings);
        saveAppSettingsToFirebase(nextSettings).catch(() => {});
      } else {
        bonus = Number(active.amount) || 0;
        turnoverReq =
          active.turnoverAmount !== undefined && active.turnoverAmount !== null
            ? Number(active.turnoverAmount)
            : bonus;

        const claimRecord = {
          userId: user.id,
          uid: user.uid,
          nickname: user.nickname || 'User',
          contact: user.phone || user.email || '',
          amount: bonus,
          reason: reasonText,
          time: new Date().toLocaleString()
        };

        const updatedCodes = adminSettings.activeGiftCodes.map((c, idx) =>
          idx === activeIdx
            ? {
                ...c,
                claimedCount: (c.claimedCount || 0) + 1,
                claimedBy: claimerKey ? [...claimedBy, claimerKey] : claimedBy,
                claimRecords: [claimRecord, ...(c.claimRecords || [])]
              }
            : c
        );
        const nextSettings = { ...adminSettingsRef.current, activeGiftCodes: updatedCodes };
        setAdminSettings(nextSettings);
        saveAppSettingsToFirebase(nextSettings).catch(() => {});
      }
    }

    if (pendingDeposit) {
      const activatedUser = syncUserEverywhere({
        ...user,
        pendingDepositBonusCode: trimmed
      });
      setUser(activatedUser);
      const msg = `${depositPctResolved || 200}% Deposit Bonus (${trimmed}) activated! Make a deposit & bonus will auto-credit on approval.`;
      showToast(msg);
      return { success: true, pendingDeposit: true, message: msg };
    }

    const newBal = +(user.balance + bonus).toFixed(2);
    const newTurnover = +((user.turnoverRequired || 0) + turnoverReq).toFixed(2);
    const claimTimeStr = new Date().toLocaleString();
    const nextCredited = qualifyingDepId
      ? [...(user.creditedDepositBonusCodes || []), `${trimmed}:${qualifyingDepId}`]
      : user.creditedDepositBonusCodes;
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      turnoverRequired: newTurnover,
      lastGiftClaimTime: claimTimeStr,
      lastGiftCode: trimmed,
      lastGiftAmount: bonus,
      lastGiftReason: reasonText || user.lastGiftReason,
      pendingDepositBonusCode: user.pendingDepositBonusCode === trimmed ? '' : user.pendingDepositBonusCode,
      ...(nextCredited ? { creditedDepositBonusCodes: nextCredited } : {})
    });
    setUser(updatedUser);

    const giftTx: Transaction = {
      id: `tx_${Date.now()}`,
      userId: user.id,
      type: 'gift',
      title: rewardTypeResolved === 'deposit_percent' ? `${depositPctResolved}% Deposit Gift Bonus` : 'Gift Code Claimed',
      detail: `${reasonText ? `${reasonText} • ` : ''}Code: ${trimmed} • +৳${turnoverReq.toFixed(0)} Turnover`,
      amount: bonus,
      balanceAfter: newBal,
      time: claimTimeStr,
      status: 'success'
    };
    setTransactions((prev) => [giftTx, ...prev]);
    saveTransactionToFirebase(giftTx).catch(() => {});

    confetti({ particleCount: 80, spread: 70, origin: { y: 0.5 } });
    return { success: true, message: 'Success' };
  };

  // Daily Attendance Bonus (Day 1 ৳4 -> Day 7 ৳6,000, requires accumulated deposit, 1 claim/day, 1x turnover)
  const claimAttendanceReward = (day: number) => {
    const target = attendance.find((a) => a.day === day);
    if (!target) return { success: false, message: 'Day not found' };
    if (target.status === 'claimed' || target.claimed) {
      return { success: false, message: `Day ${day} bonus has already been claimed!` };
    }
    if (target.status === 'locked') {
      const reason = target.lockReason || 'Come back tomorrow';
      showToast(reason);
      return { success: false, message: reason };
    }

    const tzOffset =
      typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number'
        ? adminSettingsRef.current.timezoneOffsetMinutes
        : 360;
    const nowMs = Date.now();
    const today = getDateKeyWithOffset(nowMs, tzOffset);
    const yesterday = getDateKeyWithOffset(nowMs - 86400000, tzOffset);
    const prevState = user.attendanceState || { claimedDays: [], streak: 0 };
    const prevDays = Array.isArray(prevState.claimedDays) ? prevState.claimedDays : [];
    const prevHistory = Array.isArray(prevState.history) ? prevState.history : [];
    const missedDay = Boolean(
      prevState.lastClaimDate && prevState.lastClaimDate !== today && prevState.lastClaimDate !== yesterday
    );
    const cycleRestart = missedDay || (prevDays.length >= 7 && prevState.lastClaimDate !== today);

    const shifted = new Date(nowMs + tzOffset * 60000);
    const pad2 = (n: number) => String(n).padStart(2, '0');
    const formattedTime = `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())} ${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}:${pad2(shifted.getUTCSeconds())}`;

    const newBal = +(user.balance + target.amount).toFixed(2);
    const newTurnoverReq = +((user.turnoverRequired || 0) + target.amount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      turnoverRequired: newTurnoverReq,
      attendanceState: {
        ...prevState,
        claimedDays: cycleRestart ? [day] : [...prevDays, day],
        lastClaimDate: today,
        streak: cycleRestart ? 1 : (prevState.streak || 0) + 1,
        history: [
          { day, amount: target.amount, time: formattedTime, timestamp: nowMs },
          ...prevHistory
        ].slice(0, 100)
      }
    });

    setUser(updatedUser);
    setAllUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));

    const attTx: Transaction = {
      id: `tx_${nowMs}_att`,
      userId: user.id,
      type: 'attendance_bonus',
      title: `Continuous attendance ${day} Day`,
      detail: `৳${target.amount.toFixed(2)} Attendance Bonus Credited (1x turnover)`,
      amount: target.amount,
      balanceAfter: newBal,
      time: formattedTime,
      status: 'success'
    };
    setTransactions((prev) => [attTx, ...prev]);
    saveTransactionToFirebase(attTx).catch(() => {});

    confetti({ particleCount: 60, spread: 65 });
    return { success: true, message: 'Claimed' };
  };

  // WinGo Betting with Arbitrage / ILLEGAL BET Detection
  // "ek sathe Big/Small,Red/Green,3-5 ta number trade korle ILLEGAL BET 3x turnover diba all balane er upor sundor kore"
  const placeBet = (
    mode: WinGoMode,
    type: 'color' | 'number' | 'size',
    value: string | number,
    amount: number,
    multiplier: number
  ) => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please login first to place WinGo bets');
      return { success: false, message: 'Login required' };
    }
    if (user.isBanned) {
      showToast('Your account is banned by Administrator! Betting is disabled.');
      return { success: false, message: 'Account is banned by Administrator' };
    }
    if (user.isLocked) {
      showToast('Account is security locked! Please contact Support.');
      return { success: false, message: user.lockReason || 'Account is security locked' };
    }
    void reportPlaySession(`wingo_${mode}`);
    const liveWingoMarket = wingoMarkets[mode];
    if (liveWingoMarket && liveWingoMarket.timeRemaining <= 5) {
      showToast('Betting closed for final 5 seconds!');
      return { success: false, message: 'Betting closed for final 5 seconds!' };
    }
    const totalCost = amount * multiplier;
    if (totalCost <= 0) return { success: false, message: 'Invalid bet amount' };
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (playableBal < totalCost) {
      showToast(Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered until released!' : 'Insufficient balance');
      return { success: false, message: Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered' : 'Insufficient balance' };
    }

    const currentPeriodNum = liveWingoMarket.period;

    // Check user's current pending bets in this active period for opposing options (Hedging abuse)
    const existingPeriodBets = bets.filter(
      (b) => b.periodNumber === currentPeriodNum && b.mode === mode && b.status === 'pending'
    );

    let isIllegalBet = false;
    let illegalReason = '';

    // 1. Check Big / Small opposing bets
    if (type === 'size') {
      const opposingSize = value === 'big' ? 'small' : 'big';
      if (existingPeriodBets.some((b) => b.type === 'size' && b.value === opposingSize)) {
        isIllegalBet = true;
        illegalReason = 'Hedging on both Big & Small simultaneously';
      }
    }

    // 2. Check Red / Green opposing bets
    if (type === 'color') {
      if (value === 'red' && existingPeriodBets.some((b) => b.type === 'color' && b.value === 'green')) {
        isIllegalBet = true;
        illegalReason = 'Hedging on both Red & Green simultaneously';
      } else if (value === 'green' && existingPeriodBets.some((b) => b.type === 'color' && b.value === 'red')) {
        isIllegalBet = true;
        illegalReason = 'Hedging on both Red & Green simultaneously';
      }
    }

    // 3. Check 5+ number trades in same round (3-4 numbers allowed without 3x penalty)
    if (type === 'number') {
      const existingNumbers = new Set(
        existingPeriodBets.filter((b) => b.type === 'number').map((b) => b.value)
      );
      existingNumbers.add(value);
      if (existingNumbers.size >= 5) {
        isIllegalBet = true;
        illegalReason = `Placing bets on 5 or more numbers (${existingNumbers.size} numbers)`;
      }
    }

    let penaltyTurnover = 0;
    if (isIllegalBet) {
      // 3X Turnover penalty on user's entire balance!
      penaltyTurnover = +(Math.max(500, user.balance * 3)).toFixed(2);
    }

    const newBal = +(user.balance - totalCost).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      exp: user.exp + totalCost,
      turnoverCompleted: (user.turnoverCompleted || 0) + totalCost,
      turnoverRequired: (user.turnoverRequired || 0) + penaltyTurnover,
      illegalBetCount: isIllegalBet ? (user.illegalBetCount || 0) + 1 : user.illegalBetCount
    });
    setUser(updatedUser);

    const nowMs = Date.now();
    const tzOffset = typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number' ? adminSettingsRef.current.timezoneOffsetMinutes : 360;
    const betId = `bet_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
    const newBet: WinGoBet = {
      id: betId,
      orderNumber: buildLotteryOrderNumber('WG', betId, nowMs),
      userId: user.id,
      nickname: user.nickname || 'Player',
      userPhone: user.phone || user.email || '',
      periodNumber: currentPeriodNum,
      mode,
      type,
      value,
      amount,
      multiplier,
      totalAmount: totalCost,
      status: 'pending',
      time: new Date().toLocaleTimeString('en-US', { hour12: false }),
      orderTime: formatFullOrderTimestamp(nowMs, tzOffset)
    };

    betsRef.current = [newBet, ...betsRef.current];
    setBets((prev) => [newBet, ...prev]);
    setGlobalWingoBets((prev) => [newBet, ...prev].slice(0, 250));
    saveWingoBetToFirebase(newBet).catch(() => {});

    // Push live bet immediately to central server so Admin Panel monitors all phones in real time
    fetch(apiUrl('/api/wingo/bet'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newBet, timeRemaining: liveWingoMarket?.timeRemaining })
    }).catch(() => {});

    // Record transactions
    const txs: Transaction[] = [
      {
        id: `tx_${Date.now()}`,
        userId: user.id,
        type: 'lottery_bet',
        title: `WinGo ${mode} Bet (${type}: ${value})`,
        detail: `Period ${currentPeriodNum}`,
        amount: -totalCost,
        balanceAfter: newBal,
        time: new Date().toLocaleString(),
        status: 'success'
      }
    ];

    if (isIllegalBet) {
      txs.unshift({
        id: `tx_${Date.now()}_penalty`,
        userId: user.id,
        type: 'turnover_penalty',
        title: '3X Turnover Applied',
        detail: `${illegalReason} — ৳${penaltyTurnover.toFixed(2)} turnover added.`,
        amount: 0,
        balanceAfter: newBal,
        time: new Date().toLocaleString(),
        status: 'success'
      });
      addNotification({
        title: '3X Turnover Applied',
        message: `+৳${penaltyTurnover.toFixed(2)} turnover requirement added to your account.`,
        reason: `${illegalReason} (WinGo ${mode} • Period ${currentPeriodNum.slice(-5)})`,
        type: 'turnover'
      });
    }

    setTransactions((prev) => [...txs, ...prev]);
    txs.forEach((tx) => saveTransactionToFirebase(tx).catch(() => {}));
    return { success: true, message: 'Success' };
  };

  const placeEnergyBoostBatch = (
    mode: WinGoMode,
    numbers: number[],
    unit: number,
    quantity: number
  ): { success: boolean; message: string; placedCount: number } => {
    const curUser = userRef.current;
    if (!curUser.isLoggedIn || !curUser.id) {
      showToast('Please login first to place WinGo bets');
      return { success: false, message: 'Login required', placedCount: 0 };
    }
    if (curUser.isBanned) {
      showToast('Your account is banned by Administrator! Betting is disabled.');
      return { success: false, message: 'Account is banned', placedCount: 0 };
    }
    if (curUser.isLocked) {
      showToast('Account is security locked! Please contact Support.');
      return { success: false, message: curUser.lockReason || 'Account is locked', placedCount: 0 };
    }
    const cleanNums = Array.from(
      new Set(numbers.map((n) => Math.round(Number(n))).filter((n) => Number.isInteger(n) && n >= 0 && n <= 9))
    );
    if (cleanNums.length === 0) {
      return { success: false, message: 'Select at least 1 number', placedCount: 0 };
    }
    const liveWingoMarket = wingoMarkets[mode];
    if (liveWingoMarket && liveWingoMarket.timeRemaining <= 5) {
      showToast('Ranking & betting closed for final 5 seconds!');
      return { success: false, message: 'Locked for final 5 seconds', placedCount: 0 };
    }
    const perNumberCost = +(Math.max(1, unit) * Math.max(1, quantity)).toFixed(2);
    const totalCost = +(perNumberCost * cleanNums.length).toFixed(2);
    const playableBal = Math.max(
      0,
      +(Number(curUser.balance || 0) - Math.max(0, Number(curUser.lockedBalance || 0))).toFixed(2)
    );
    if (playableBal < totalCost) {
      const msg =
        Number(curUser.lockedBalance || 0) > 0
          ? 'Holding balance cannot be wagered until released!'
          : 'Insufficient balance';
      showToast(msg);
      return { success: false, message: msg, placedCount: 0 };
    }

    void reportPlaySession(`wingo_${mode}`);
    const currentPeriodNum = liveWingoMarket.period;
    const nowMs = Date.now();
    const tzOffset =
      typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number'
        ? adminSettingsRef.current.timezoneOffsetMinutes
        : 360;

    const newBal = +(curUser.balance - totalCost).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...curUser,
      balance: newBal,
      exp: curUser.exp + totalCost,
      turnoverCompleted: (curUser.turnoverCompleted || 0) + totalCost
    });
    userRef.current = updatedUser;
    setUser(updatedUser);

    const createdBets: WinGoBet[] = cleanNums.map((num, idx) => {
      const betId = `bet_${nowMs + idx}_${Math.random().toString(36).slice(2, 6)}`;
      return {
        id: betId,
        orderNumber: buildLotteryOrderNumber('WG', betId, nowMs + idx),
        userId: curUser.id,
        nickname: curUser.nickname || 'Player',
        userPhone: curUser.phone || curUser.email || '',
        periodNumber: currentPeriodNum,
        mode,
        type: 'number',
        value: num,
        amount: Math.max(1, unit),
        multiplier: Math.max(1, quantity),
        totalAmount: perNumberCost,
        status: 'pending',
        time: new Date().toLocaleTimeString('en-US', { hour12: false }),
        orderTime: formatFullOrderTimestamp(nowMs, tzOffset)
      };
    });

    betsRef.current = [...createdBets, ...betsRef.current];
    setBets((prev) => [...createdBets, ...prev]);
    setGlobalWingoBets((prev) => [...createdBets, ...prev].slice(0, 250));
    createdBets.forEach((b) => {
      saveWingoBetToFirebase(b).catch(() => {});
      fetch(apiUrl('/api/wingo/bet'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...b, timeRemaining: liveWingoMarket?.timeRemaining })
      }).catch(() => {});
    });

    const tx: Transaction = {
      id: `tx_${nowMs}_eb`,
      userId: curUser.id,
      type: 'lottery_bet',
      title: `Energy Boost WinGo ${mode} (${cleanNums.join(', ')})`,
      detail: `Period ${currentPeriodNum} • ${cleanNums.length} numbers × ৳${perNumberCost.toFixed(2)}`,
      amount: -totalCost,
      balanceAfter: newBal,
      time: new Date(nowMs).toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});

    return {
      success: true,
      message: 'Energy Boost bets placed!',
      placedCount: cleanNums.length
    };
  };

  const recordMarketPoolBet = (
    game: 'ewi_wingo' | 'k3' | 'd5' | 'mines' | 'binary' | 'coinflip',
    mode: string,
    period: string,
    selection: string,
    amount: number
  ) => {
    const numAmt = Number(amount) || 0;
    if (numAmt <= 0) return;
    const rawId = `${game}_${mode}_${period}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
    const prevPool = marketPoolsRef.current[rawId] || {
      poolId: rawId,
      game,
      mode,
      period,
      selections: {},
      selectionCounts: {},
      totalAmount: 0,
      updatedAt: Date.now()
    };
    const selKey = String(selection || 'BET').slice(0, 48);
    const nextPool: MarketPoolEntry = {
      ...prevPool,
      selections: {
        ...(prevPool.selections || {}),
        [selKey]: +(Number(prevPool.selections?.[selKey] || 0) + numAmt).toFixed(2)
      },
      selectionCounts: {
        ...(prevPool.selectionCounts || {}),
        [selKey]: (Number(prevPool.selectionCounts?.[selKey] || 0) + 1)
      },
      totalAmount: +(Number(prevPool.totalAmount || 0) + numAmt).toFixed(2),
      updatedAt: Date.now()
    };
    setMarketPools((prev) => ({ ...prev, [rawId]: nextPool }));
    saveMarketPoolInFirebase(nextPool).catch(() => {});
    fetch(apiUrl('/api/market-pools/bet'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ poolId: rawId, game, mode, period, selection: selKey, amount: numAmt })
    }).catch(() => {});
  };

  // Binary Option Trade across all synchronized global markets (min ৳10, chart tip entry precision)
  const placeBinaryTrade = (
    asset: string,
    direction: 'UP' | 'DOWN',
    amount: number,
    durationSeconds: number,
    entryPriceOverride?: number
  ) => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please login first to trade Binary Market');
      return { success: false, message: 'Login required' };
    }
    if (user.isBanned) {
      showToast('Your account is banned by Administrator! Trading is disabled.');
      return { success: false, message: 'Account is banned by Administrator' };
    }
    if (user.isLocked) {
      showToast('Account is security locked! Trading is disabled.');
      return { success: false, message: user.lockReason || 'Account is security locked' };
    }
    void reportPlaySession(`binary_${asset}`);
    if (amount < 10) {
      showToast('Minimum Binary trade is ৳10');
      return { success: false, message: 'Minimum Binary trade is ৳10' };
    }
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (playableBal < amount) {
      showToast(Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered until released!' : 'Insufficient balance');
      return { success: false, message: Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered' : 'Insufficient balance' };
    }

    const spec = BINARY_MARKET_MAP[asset];
    const decimals = spec?.decimals ?? 2;
    const payoutRate = spec?.payoutRate ?? 0.90;
    const entryPrice = +(Number(entryPriceOverride ?? binaryMarkets[asset]?.price ?? binaryPrice)).toFixed(decimals);

    const newBal = +(user.balance - amount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      exp: user.exp + amount,
      turnoverCompleted: (user.turnoverCompleted || 0) + amount
    });
    setUser(updatedUser);

    const now = Date.now();
    const endTime = now + durationSeconds * 1000;
    const newBet: BinaryOptionBet = {
      id: `bin_${now}_${Math.random().toString(36).slice(2, 5)}`,
      userId: user.id,
      asset,
      direction,
      entryPrice,
      amount,
      payoutRate,
      durationSeconds,
      startTime: now,
      endTime,
      status: 'active'
    };

    setBinaryBets((prev) => [newBet, ...prev]);

    fetch(apiUrl('/api/binary/bet'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        betId: newBet.id,
        userId: user.id,
        uid: user.uid,
        phone: user.phone,
        asset,
        direction,
        amount,
        endTime
      })
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.pool) {
          const cleanAssetId = `binary_${asset.replace(/[^a-zA-Z0-9_-]/g, '_')}_live`;
          setMarketPools((prev) => ({
            ...prev,
            [cleanAssetId]: {
              poolId: cleanAssetId,
              game: 'binary',
              mode: asset,
              period: 'live',
              selections: {
                UP: Number(data.pool.up || 0),
                DOWN: Number(data.pool.down || 0)
              },
              totalAmount: Number(data.pool.up || 0) + Number(data.pool.down || 0),
              betCount: 1,
              updatedAt: Date.now()
            }
          }));
        }
      })
      .catch(() => {});

    const tx: Transaction = {
      id: `tx_${now}`,
      userId: user.id,
      type: 'binary_bet',
      title: `Binary Trade (${direction} ${asset})`,
      detail: `Entry: ${entryPrice.toFixed(decimals)} • Timeframe: ${durationSeconds}s`,
      amount: -amount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});

    return { success: true, message: 'Success' };
  };

  // Shared Silent 30% Pool & Rolling Cap Crash Game Engine (Aviator + Lucky Jet + PLANE)
  const placeCrashBet = async (
    game: 'aviator' | 'luckyjet' | 'plane',
    roundId: string,
    amount: number,
    autoCashout?: number,
    slot?: 1 | 2 | 3
  ) => {
    const label = game === 'luckyjet' ? 'Lucky Jet' : game === 'plane' ? 'PLANE' : 'Aviator';
    if (!user.isLoggedIn || !user.id) {
      showToast(`Please login first to bet on ${label}`);
      return { success: false, message: 'Please log in first' };
    }
    if (user.isBanned) {
      showToast('Your account is banned by Administrator!');
      return { success: false, message: 'Account is banned by Administrator' };
    }
    if (user.isLocked) {
      showToast('Account is security locked!');
      return { success: false, message: user.lockReason || 'Account is security locked' };
    }
    void reportPlaySession(game);
    if (amount < 10) {
      showToast(`Minimum ${label} bet is ৳10`);
      return { success: false, message: `Minimum ${label} bet is ৳10` };
    }
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (playableBal < amount) {
      showToast(Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered until released!' : 'Insufficient wallet balance');
      return { success: false, message: Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered' : 'Insufficient balance' };
    }

    const prefix = game === 'luckyjet' ? 'lj' : game === 'plane' ? 'pl' : 'av';
    const betId = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newBal = +(user.balance - amount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      exp: user.exp + amount,
      turnoverCompleted: (user.turnoverCompleted || 0) + amount
    });
    setUser(updatedUser);

    const newBet: AviatorBet = {
      id: betId,
      roundId,
      userId: user.id,
      game,
      amount,
      status: 'active',
      autoCashout: autoCashout && autoCashout >= 1.1 ? autoCashout : undefined,
      time: new Date().toLocaleTimeString('en-US', { hour12: false }),
      ...(slot ? { slot } : {})
    };
    setAviatorBets((prev) => [newBet, ...prev]);

    const txType: Transaction['type'] =
      game === 'luckyjet' ? 'luckyjet_bet' : game === 'plane' ? 'plane_bet' : 'aviator_bet';
    const tx: Transaction = {
      id: `tx_${Date.now()}_${game}`,
      userId: user.id,
      type: txType,
      title: `${label} Bet`,
      detail: `Round #${roundId.slice(-5)}${autoCashout ? ` • Auto @ ${autoCashout.toFixed(2)}x` : ''}`,
      amount: -amount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});

    rollingCrashFallbackRef.current.wagered = +(rollingCrashFallbackRef.current.wagered + amount).toFixed(2);

    try {
      const res = await fetch(apiUrl('/api/crash/bet'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          game,
          roundId,
          userId: user.id,
          nickname: user.nickname || 'Player',
          amount,
          betId
        })
      });
      const ct = res.headers.get('content-type') || '';
      const data = res.ok && ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!data) throw new Error('Static deploy fallback');
      if (data?.pool) {
        setCrashPoolStates((prev) => ({ ...prev, [game]: data.pool }));
        if (game === 'aviator' || game === 'luckyjet') {
          saveCrashStateToFirebase(data.pool).catch(() => {});
        }
      }
    } catch {
      const curPool = crashPoolStatesRef.current[game];
      const basePool: CrashPoolState =
        curPool && curPool.roundId === roundId
          ? curPool
          : {
              game,
              roundId,
              totalPool: 0,
              totalPaidOut: 0,
              maxPayoutCap: 0,
              forcedCrashMultiplier: 0,
              forcedCrashedAtMs: 0,
              bets: [],
              updatedAt: Date.now()
            };
      const hit500Rule = amount >= 500;
      const nextPool: CrashPoolState = {
        ...basePool,
        totalPool: +(basePool.totalPool + amount).toFixed(2),
        maxPayoutCap: +((basePool.totalPool + amount) * 0.3).toFixed(2),
        ...(hit500Rule
          ? {
              forcedCrashMultiplier: 1.0,
              forcedCrashedAtMs: Date.now()
            }
          : {}),
        bets: [
          ...(basePool.bets || []),
          {
            id: betId,
            game,
            roundId,
            userId: user.id,
            nickname: user.nickname || 'Player',
            amount,
            status: 'active',
            placedAt: Date.now()
          }
        ],
        updatedAt: Date.now()
      };
      setCrashPoolStates((prev) => ({ ...prev, [game]: nextPool }));
      if (game === 'aviator' || game === 'luckyjet') {
        saveCrashStateToFirebase(nextPool).catch(() => {});
      }
    }

    return { success: true, message: 'Bet placed', betId };
  };

  const cancelCrashBet = async (game: 'aviator' | 'luckyjet' | 'plane', betId: string) => {
    const target = aviatorBets.find((b) => b.id === betId && b.status === 'active');
    if (!target) return { success: false, message: 'No active slot bet to cancel' };

    try {
      await fetch(apiUrl('/api/crash/cancel'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ game, roundId: target.roundId, betId })
      });
    } catch {}

    rollingCrashFallbackRef.current.wagered = Math.max(
      0,
      +(rollingCrashFallbackRef.current.wagered - target.amount).toFixed(2)
    );
    setAviatorBets((prev) => prev.filter((b) => b.id !== betId));
    const refundedBal = +(Number(userRef.current.balance || 0) + target.amount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...userRef.current,
      balance: refundedBal,
      turnoverCompleted: Math.max(0, (userRef.current.turnoverCompleted || 0) - target.amount)
    });
    setUser(updatedUser);

    const curPool = crashPoolStatesRef.current[game];
    if (curPool && curPool.roundId === target.roundId) {
      const nextPool: CrashPoolState = {
        ...curPool,
        totalPool: Math.max(0, +(curPool.totalPool - target.amount).toFixed(2)),
        maxPayoutCap: Math.max(0, +((curPool.totalPool - target.amount) * 0.3).toFixed(2)),
        bets: (curPool.bets || []).filter((b) => b.id !== betId),
        updatedAt: Date.now()
      };
      setCrashPoolStates((prev) => ({ ...prev, [game]: nextPool }));
      if (game === 'aviator' || game === 'luckyjet') {
        saveCrashStateToFirebase(nextPool).catch(() => {});
      }
    }
    return { success: true, message: 'Bet cancelled' };
  };

  const cashOutCrashBet = async (game: 'aviator' | 'luckyjet' | 'plane', betId: string, multiplier: number) => {
    const label = game === 'luckyjet' ? 'Lucky Jet' : game === 'plane' ? 'PLANE' : 'Aviator';
    const target = aviatorBets.find((b) => b.id === betId && b.status === 'active');
    if (!target) return { success: false, winAmount: 0 };

    // Server authoritative silent 30% payout check first
    try {
      const res = await fetch(apiUrl('/api/crash/cashout'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          game,
          roundId: target.roundId,
          userId: userRef.current.id,
          betId,
          amount: target.amount,
          multiplier
        })
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!data) throw new Error('Static deploy fallback');
      if (data?.crashed) {
        setAviatorBets((prev) =>
          prev.map((b) => (b.id === betId && b.status === 'active' ? { ...b, status: 'lost', winAmount: 0 } : b))
        );
        return { success: false, winAmount: 0, crashed: true, crashPoint: Number(data.crashPoint || multiplier) };
      }
      if (data?.pool) {
        setCrashPoolStates((prev) => ({ ...prev, [game]: data.pool }));
        if (game === 'aviator' || game === 'luckyjet') {
          saveCrashStateToFirebase(data.pool).catch(() => {});
        }
      }
    } catch {
      // Static deploy fallback: enforce identical silent 30% rolling cap from crashPoolStates
      const curPool = crashPoolStatesRef.current[game];
      const activeBets = (curPool?.bets || []).filter((b) => b.status === 'active');
      const uniqueUsers = new Set(activeBets.map((b) => b.userId)).size;
      const evalRes = evaluateCrash30Cap({
        totalPool: curPool?.totalPool || target.amount,
        totalPaidOut: curPool?.totalPaidOut || 0,
        activeBetAmount: target.amount,
        currentMultiplier: multiplier,
        activePlayerCount: Math.max(1, uniqueUsers),
        rollingWagered: rollingCrashFallbackRef.current.wagered,
        rollingPaidOut: rollingCrashFallbackRef.current.paidOut
      });
      if (evalRes.shouldForceCrash) {
        const crashAt = Math.max(1.0, +(multiplier - 0.01).toFixed(2));
        if (curPool && curPool.roundId === target.roundId) {
          const forcedPool: CrashPoolState = {
            ...curPool,
            forcedCrashMultiplier: crashAt,
            forcedCrashedAtMs: Date.now(),
            bets: (curPool.bets || []).map((b) => (b.status === 'active' ? { ...b, status: 'lost' } : b)),
            updatedAt: Date.now()
          };
          setCrashPoolStates((prev) => ({ ...prev, [game]: forcedPool }));
          if (game === 'aviator' || game === 'luckyjet') {
            saveCrashStateToFirebase(forcedPool).catch(() => {});
          }
        }
        setAviatorBets((prev) =>
          prev.map((b) => (b.id === betId && b.status === 'active' ? { ...b, status: 'lost', winAmount: 0 } : b))
        );
        return { success: false, winAmount: 0, crashed: true, crashPoint: crashAt };
      }
    }

    const winAmount = +(target.amount * multiplier).toFixed(2);
    rollingCrashFallbackRef.current.paidOut = +(rollingCrashFallbackRef.current.paidOut + winAmount).toFixed(2);
    const poolNow = crashPoolStatesRef.current[game];
    if (poolNow && poolNow.roundId === target.roundId) {
      const syncedPool: CrashPoolState = {
        ...poolNow,
        totalPaidOut: +(Number(poolNow.totalPaidOut || 0) + winAmount).toFixed(2),
        bets: (poolNow.bets || []).map((b) =>
          b.id === betId ? { ...b, status: 'cashed_out', cashoutMultiplier: +multiplier.toFixed(2), payoutAmount: winAmount } : b
        ),
        updatedAt: Date.now()
      };
      setCrashPoolStates((prev) => ({ ...prev, [game]: syncedPool }));
      if (game === 'aviator' || game === 'luckyjet') {
        saveCrashStateToFirebase(syncedPool).catch(() => {});
      }
    }
    setAviatorBets((prev) =>
      prev.map((b) =>
        b.id === betId
          ? { ...b, status: 'cashed_out', cashoutMultiplier: +multiplier.toFixed(2), winAmount }
          : b
      )
    );

    const newBal = +(userRef.current.balance + winAmount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...userRef.current,
      balance: newBal,
      turnoverCompleted: (userRef.current.turnoverCompleted || 0) + winAmount
    });
    setUser(updatedUser);

    const winTxType: Transaction['type'] =
      game === 'luckyjet' ? 'luckyjet_win' : game === 'plane' ? 'plane_win' : 'aviator_win';
    const tx: Transaction = {
      id: `tx_${Date.now()}_${game}w`,
      userId: userRef.current.id,
      type: winTxType,
      title: `${label} Cashed Out @ ${multiplier.toFixed(2)}x`,
      detail: `Round #${target.roundId.slice(-5)} • Profit +৳${(winAmount - target.amount).toFixed(2)}`,
      amount: winAmount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});

    confetti({ particleCount: 70, spread: 60 });
    return { success: true, winAmount };
  };

  // Aviator Plane Game Actions (delegates through shared 30% pool engine)
  const placeAviatorBet = (roundId: string, amount: number, autoCashout?: number) => {
    if (!user.isLoggedIn) {
      showToast('Please login first to bet on Aviator Plane');
      return { success: false, message: 'Please log in first' };
    }
    if (user.isBanned) {
      showToast('Your account is banned by Administrator!');
      return { success: false, message: 'Account is banned by Administrator' };
    }
    if (user.isLocked) {
      showToast('Account is security locked!');
      return { success: false, message: user.lockReason || 'Account is security locked' };
    }
    void reportPlaySession('aviator');
    if (amount < 10) {
      return { success: false, message: 'Minimum Aviator bet is ৳10' };
    }
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (playableBal < amount) {
      showToast(Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered until released!' : 'Insufficient wallet balance');
      return { success: false, message: Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered' : 'Insufficient balance' };
    }

    const betId = `av_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newBal = +(user.balance - amount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      exp: user.exp + amount,
      turnoverCompleted: (user.turnoverCompleted || 0) + amount
    });
    setUser(updatedUser);

    const newBet: AviatorBet = {
      id: betId,
      roundId,
      userId: user.id,
      amount,
      status: 'active',
      autoCashout: autoCashout && autoCashout >= 1.1 ? autoCashout : undefined,
      time: new Date().toLocaleTimeString('en-US', { hour12: false })
    };
    setAviatorBets((prev) => [newBet, ...prev]);

    fetch(apiUrl('/api/crash/bet'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        game: 'aviator',
        roundId,
        userId: user.id,
        nickname: user.nickname || 'Player',
        amount,
        betId
      })
    }).catch(() => {});

    const tx: Transaction = {
      id: `tx_${Date.now()}_avb`,
      userId: user.id,
      type: 'aviator_bet',
      title: 'Aviator Plane Bet',
      detail: `Round #${roundId.slice(-5)}${autoCashout ? ` • Auto @ ${autoCashout.toFixed(2)}x` : ''}`,
      amount: -amount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});

    return { success: true, message: 'Bet placed', betId };
  };

  const cashOutAviatorBet = (betId: string, multiplier: number) => {
    const target = aviatorBets.find((b) => b.id === betId && b.status === 'active');
    if (!target) return { success: false, winAmount: 0 };

    const winAmount = +(target.amount * multiplier).toFixed(2);
    setAviatorBets((prev) =>
      prev.map((b) =>
        b.id === betId
          ? { ...b, status: 'cashed_out', cashoutMultiplier: +multiplier.toFixed(2), winAmount }
          : b
      )
    );

    const newBal = +(userRef.current.balance + winAmount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...userRef.current,
      balance: newBal,
      turnoverCompleted: (userRef.current.turnoverCompleted || 0) + winAmount
    });
    setUser(updatedUser);

    const tx: Transaction = {
      id: `tx_${Date.now()}_avw`,
      userId: userRef.current.id,
      type: 'aviator_win',
      title: `Aviator Cashed Out @ ${multiplier.toFixed(2)}x`,
      detail: `Round #${target.roundId.slice(-5)} • Profit +৳${(winAmount - target.amount).toFixed(2)}`,
      amount: winAmount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});

    confetti({ particleCount: 70, spread: 60 });
    return { success: true, winAmount };
  };

  const loseAviatorBet = (betId: string) => {
    setAviatorBets((prev) =>
      prev.map((b) => (b.id === betId && b.status === 'active' ? { ...b, status: 'lost', winAmount: 0 } : b))
    );
  };

  // Mines 777 Game Actions
  const incrementMinesRoundSeq = () => {
    if (!userRef.current.id) return;
    const nextSeq = (userRef.current.minesRoundSeq || 0) + 1;
    setUser((u) => syncUserEverywhere({ ...u, minesRoundSeq: nextSeq }));
  };

  const placeMinesBet = (amount: number, minesCount: number) => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please login first to play Mines 777');
      return { success: false, message: 'Please log in first' };
    }
    if (user.isBanned) {
      showToast('Your account is banned by Administrator!');
      return { success: false, message: 'Account banned' };
    }
    if (user.isLocked) {
      showToast('Account is security locked!');
      return { success: false, message: user.lockReason || 'Account locked' };
    }
    void reportPlaySession('mines');
    if (amount < 10) {
      showToast('Minimum bet is ৳10');
      return { success: false, message: 'Minimum bet is ৳10' };
    }
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (playableBal < amount) {
      showToast(Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered until released!' : 'Insufficient wallet balance');
      return { success: false, message: Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered' : 'Insufficient balance' };
    }
    const newBal = +(user.balance - amount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      exp: user.exp + amount,
      turnoverCompleted: (user.turnoverCompleted || 0) + amount,
      minesRoundSeq: (user.minesRoundSeq || 0) + 1
    });
    setUser(updatedUser);
    recordMarketPoolBet('mines', String(minesCount), 'live', 'BET', amount);
    const tx: Transaction = {
      id: `tx_${Date.now()}_mnb`,
      userId: user.id,
      type: 'mines_bet',
      title: `Mines 777 Bet (${minesCount} Mines)`,
      detail: `25 Tiles • Bet ৳${amount.toFixed(2)}`,
      amount: -amount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});
    return { success: true, message: 'Round started' };
  };

  const cashOutMinesWin = (betAmount: number, winAmount: number, multiplier: number, minesCount: number) => {
    const newBal = +(userRef.current.balance + winAmount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...userRef.current,
      balance: newBal,
      turnoverCompleted: (userRef.current.turnoverCompleted || 0) + winAmount
    });
    setUser(updatedUser);
    const tx: Transaction = {
      id: `tx_${Date.now()}_mnw`,
      userId: userRef.current.id,
      type: 'mines_win',
      title: `Mines 777 Win @ ${multiplier.toFixed(2)}x`,
      detail: `${minesCount} Mines • Profit +৳${(winAmount - betAmount).toFixed(2)}`,
      amount: winAmount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});
    confetti({ particleCount: 65, spread: 60 });
    return { success: true, winAmount };
  };

  // Coin Flip Game Actions (Min ৳10, GOLD vs SILVER EWI777, synced pool + 4-mode control)
  const placeCoinFlipBet = (periodNumber: string, side: 'GOLD' | 'SILVER', amount: number) => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please login first to play Coin Flip');
      return { success: false, message: 'Please log in first' };
    }
    if (user.isBanned) {
      showToast('Your account is banned by Administrator!');
      return { success: false, message: 'Account banned' };
    }
    if (user.isLocked) {
      showToast('Account is security locked!');
      return { success: false, message: user.lockReason || 'Account locked' };
    }
    void reportPlaySession('coinflip');
    if (amount < 10) {
      showToast('Minimum Coin Flip bet is ৳10');
      return { success: false, message: 'Minimum Coin Flip bet is ৳10' };
    }
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (playableBal < amount) {
      showToast(Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered until released!' : 'Insufficient wallet balance');
      return { success: false, message: Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered' : 'Insufficient balance' };
    }
    const newBal = +(user.balance - amount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      exp: user.exp + amount,
      turnoverCompleted: (user.turnoverCompleted || 0) + amount
    });
    setUser(updatedUser);
    recordMarketPoolBet('coinflip', 'default', periodNumber, side, amount);

    const betId = `cf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const newBet: CoinFlipBet = {
      id: betId,
      userId: user.id,
      periodNumber,
      side,
      amount,
      status: 'pending',
      time: new Date().toTimeString().slice(0, 8)
    };
    setCoinFlipBets((prev) => [newBet, ...prev]);

    const tx: Transaction = {
      id: `tx_${Date.now()}_cfb`,
      userId: user.id,
      type: 'coinflip_bet',
      title: `Coin Flip Bet (${side})`,
      detail: `Round ${periodNumber.slice(-5)} • ৳${amount.toFixed(2)}`,
      amount: -amount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});
    return { success: true, message: 'Bet placed', betId };
  };

  const settleCoinFlipRound = (periodNumber: string, resultSide: 'GOLD' | 'SILVER') => {
    let totalWin = 0;
    let totalWager = 0;
    let roundBetCount = 0;
    setCoinFlipBets((prev) =>
      prev.map((b) => {
        if (b.periodNumber !== periodNumber || b.status !== 'pending') return b;
        roundBetCount += 1;
        totalWager += b.amount;
        const won = b.side === resultSide;
        const winAmt = won ? +(b.amount * 1.89).toFixed(2) : 0;
        totalWin += winAmt;
        return { ...b, resultSide, status: won ? 'won' : 'lost', winAmount: winAmt };
      })
    );
    if (totalWin > 0) {
      const nextBal = +(userRef.current.balance + totalWin).toFixed(2);
      const updatedUser = syncUserEverywhere({
        ...userRef.current,
        balance: nextBal,
        turnoverCompleted: (userRef.current.turnoverCompleted || 0) + totalWin
      });
      setUser(updatedUser);
      const tx: Transaction = {
        id: `tx_${Date.now()}_cfw`,
        userId: userRef.current.id,
        type: 'coinflip_win',
        title: `Coin Flip Won (${resultSide})`,
        detail: `Round ${periodNumber.slice(-5)} • +৳${totalWin.toFixed(2)}`,
        amount: totalWin,
        balanceAfter: nextBal,
        time: new Date().toLocaleString(),
        status: 'success'
      };
      setTransactions((prev) => [tx, ...prev]);
      saveTransactionToFirebase(tx).catch(() => {});
      confetti({ particleCount: 70, spread: 60 });
    }
    if (roundBetCount > 0) {
      setWingoResultPopup({
        periodNumber,
        mode: '30s',
        status: totalWin > 0 ? 'won' : 'lost',
        amount: totalWin > 0 ? totalWin : totalWager,
        resultNumber: resultSide === 'GOLD' ? 7 : 2,
        resultColor: resultSide === 'GOLD' ? 'green' : 'red',
        resultSize: resultSide === 'GOLD' ? 'big' : 'small',
        gameLabel: 'Coin Flip Deshi Win',
        badges: [
          {
            label: `${resultSide} Deshi Win`,
            tone: resultSide === 'GOLD' ? 'amber' : 'slate'
          }
        ]
      });
    }
  };

  // Agent Daily Salary & 3 Level Salary (Apply-Only after meeting conditions; no auto-collect)
  const claimAgentSalary = (tierMembers: number, salaryAmount: number) => {
    if (!user.isLoggedIn || !user.id) {
      return { success: false, message: 'Please log in first' };
    }
    const tzOffset =
      typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number'
        ? adminSettingsRef.current.timezoneOffsetMinutes
        : 360;
    const today = getLocalDateStr(new Date(), tzOffset);
    if (user.lastSalaryClaimDate === today) {
      return { success: false, message: 'You have already applied for today’s agent salary.' };
    }
    const updatedUser = syncUserEverywhere({
      ...user,
      lastSalaryClaimDate: today
    });
    setUser(updatedUser);
    setAllUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    showToast(`Agent Salary application (৳${salaryAmount.toLocaleString()}) submitted for verification!`);
    return { success: true, message: `Application submitted for ${tierMembers} members tier` };
  };

  // Activity Award Claim (Daily Missions: 1000->12, 10000->65, 50000->300, 100000->600 & Weekly Tasks)
  const claimActivityAward = (
    missionKey: string,
    targetBet: number,
    rewardAmount: number,
    isDaily: boolean
  ) => {
    if (!user.isLoggedIn || !user.id) {
      return { success: false, message: 'Please log in first' };
    }
    const today = getLocalDateStr();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const claimPeriodKey = isDaily
      ? today
      : `week_${Math.floor(todayStart.getTime() / (7 * 86400000))}`;

    const existingClaims = user.claimedActivityRewards || {};
    if (existingClaims[missionKey] === claimPeriodKey) {
      return { success: false, message: 'Reward already claimed for this period' };
    }

    const newBal = +(user.balance + rewardAmount).toFixed(2);
    const updatedClaims = {
      ...existingClaims,
      [missionKey]: claimPeriodKey
    };
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      claimedActivityRewards: updatedClaims
    });
    setUser(updatedUser);
    setAllUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));

    const actTx: Transaction = {
      id: `tx_${Date.now()}_act`,
      userId: user.id,
      type: 'activity_award',
      title: isDaily
        ? `Daily Betting Mission (৳${targetBet.toLocaleString()})`
        : `Weekly Betting Task (৳${targetBet.toLocaleString()})`,
      detail: `Activity Award • ৳${rewardAmount.toFixed(2)} credited`,
      amount: rewardAmount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [actTx, ...prev]);
    saveTransactionToFirebase(actTx).catch(() => {});
    confetti({ particleCount: 70, spread: 60 });
    return { success: true, message: 'Award credited' };
  };

  // Real-Time Support Chat Messenger (2-way User <-> Admin/Mentor synced to BOTH Express & Firebase)
  const sendSupportMessage = async (payload: {
    userId: string;
    userUid?: string;
    userNickname?: string;
    userPhone?: string;
    sender: 'user' | 'admin';
    repliedByRole?: 'admin' | 'mentor';
    repliedByName?: string;
    channel?: 'support' | 'agent_line' | 'mentor_chat';
    category?: SupportCategory;
    text: string;
    imageUrl?: string;
    suppressAutoReply?: boolean;
  }) => {
    if (!payload.userId || (!payload.text.trim() && !payload.imageUrl)) return;
    const resolvedChannel: 'support' | 'agent_line' | 'mentor_chat' =
      payload.channel === 'agent_line'
        ? 'agent_line'
        : payload.channel === 'mentor_chat'
        ? 'mentor_chat'
        : 'support';
    let savedMsg: SupportMessage | null = null;
    let savedByServerFirestore = false;
    try {
      const res = await fetchWithTimeout(apiUrl('/api/support/messages'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, channel: resolvedChannel })
      }, 10000);
      const ct = res.headers.get('content-type') || '';
      const data = res.ok && ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (data?.success && data.message) {
        savedMsg = data.message;
        savedByServerFirestore = Boolean(data.savedToFirestore);
      }
    } catch {}

    if (!savedMsg) {
      savedMsg = {
        id: `cs_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        userId: payload.userId,
        userUid: payload.userUid,
        userNickname: payload.userNickname,
        userPhone: payload.userPhone,
        sender: payload.sender,
        channel: resolvedChannel,
        ...(payload.category ? { category: payload.category } : {}),
        ...(payload.repliedByRole ? { repliedByRole: payload.repliedByRole } : {}),
        ...(payload.repliedByName ? { repliedByName: payload.repliedByName } : {}),
        text: payload.text.trim(),
        imageUrl: payload.imageUrl,
        time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
        timestamp: Date.now()
      };
    }

    setSupportMessages((prev) => {
      if (prev.some((m) => m.id === savedMsg!.id)) return prev;
      const next = [...prev, savedMsg!];
      try {
        localStorage.setItem('ewi777_support_messages', JSON.stringify(next));
      } catch {}
      return next;
    });
    if (!savedByServerFirestore) {
      saveSupportMessageToFirebase(savedMsg).catch(() => {});
    }

    // Trigger AI auto-reply only when not suppressed (never auto-reply after UID verification / screenshot or forgot-password auto-ticket)
    if (payload.sender === 'user' && payload.text.trim() && !payload.suppressAutoReply && !payload.imageUrl) {
      let aiReply: SupportMessage | null = null;
      let aiSavedByServerFirestore = false;
      try {
        const autoRes = await fetchWithTimeout(apiUrl('/api/support/auto-reply'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: payload.userId,
            userUid: payload.userUid,
            userNickname: payload.userNickname,
            userPhone: payload.userPhone,
            channel: resolvedChannel,
            category: payload.category || savedMsg.category,
            text: payload.text.trim()
          })
        }, 10000);
        const autoCt = autoRes.headers.get('content-type') || '';
        const autoData = autoRes.ok && autoCt.includes('application/json') ? await autoRes.json().catch(() => null) : null;
        if (autoData?.success && autoData.reply) {
          aiReply = autoData.reply as SupportMessage;
          aiSavedByServerFirestore = Boolean(autoData.savedToFirestore);
        }
      } catch {}

      if (!aiReply) {
        const cleanTxt = payload.text.trim();
        const cat: string = String(payload.category || savedMsg.category || 'general_problem');
        const priorBotTexts = new Set(
          supportMessages
            .filter(
              (m) =>
                m.userId === payload.userId &&
                (m.channel || 'support') === resolvedChannel &&
                m.sender !== 'user' &&
                m.text
            )
            .slice(-8)
            .map((m) => String(m.text).trim())
        );
        const pickFreshReply = (variants: string[]): string => {
          const unused = variants.filter((v) => !priorBotTexts.has(v.trim()));
          if (unused.length > 0) return unused[Math.floor(Math.random() * unused.length)];
          const tail = cleanTxt.slice(0, 40);
          const base = variants[priorBotTexts.size % variants.length];
          return `${base}\n(নোট: "${tail}" — আমাদের টিম বিষয়টি রিভিউ করছে)`;
        };
        const isSalaryMsg =
          cat === 'salary' ||
          cat === 'salary_inquiry' ||
          /salary|বেতন|স্যালারি|refer|uid|l1|l2|l3/i.test(cleanTxt);
        let replyText = '';
        if (isSalaryMsg) {
          const curU = userRef.current;
          const myIp = String(curU?.lastIp || curU?.registeredIp || '').trim();
          const sameIpUsers =
            myIp && myIp !== 'Unknown'
              ? allUsers.filter((u) => !u.isDemo && u.id !== curU?.id && (u.lastIp === myIp || u.registeredIp === myIp))
              : [];
          const userRefs = referrals.filter((r) => r.referrerCode === curU?.inviteCode);
          const l1Dep = userRefs.filter((r) => r.level === 1).reduce((s, r) => s + Number(r.depositAmount || 0), 0);
          const l2Dep = userRefs.filter((r) => r.level === 2).reduce((s, r) => s + Number(r.depositAmount || 0), 0);
          const l3Dep = userRefs.filter((r) => r.level === 3).reduce((s, r) => s + Number(r.depositAmount || 0), 0);
          const totDep = l1Dep + l2Dep + l3Dep;
          const depCount = userRefs.filter((r) => Number(r.depositAmount || 0) > 0).length;
          const has25 = totDep > 0 && l1Dep >= totDep * 0.25 && l2Dep >= totDep * 0.25 && l3Dep >= totDep * 0.25;
          if (curU?.isVpn || sameIpUsers.length > 0) {
            replyText = pickFreshReply([
              'প্রিয়, আপনার অ্যাকাউন্টে একই IP-তে একাধিক আইডি অথবা VPN ব্যবহার শনাক্ত হয়েছে, তাই আজকের স্যালারি অনুমোদন করা যায়নি। একক ডিভাইস ও সঠিক রেফার ব্যবহার করে আগামীকাল আবার আবেদন করুন।',
              'অ্যাকাউন্ট চেক করে দেখা গেছে একই নেটওয়ার্ক IP বা VPN-এর কারণে স্যালারি অটো-ভেরিফিকেশন আটকে আছে। আসল নেটওয়ার্ক থেকে সক্রিয় রেফার তৈরি করলে পরবর্তী স্যালারি চালু হবে।'
            ]);
          } else if (depCount >= 5 && totDep >= 3000 && has25) {
            replyText = pickFreshReply([
              'প্রিয়, আপনার স্যালারি আবেদনটি প্রসেসিং-এ আছে। সব শর্ত যাচাই সম্পন্ন হয়েছে — কিছুক্ষণের মধ্যেই আপনার ওয়ালেটে স্যালারি যুক্ত করে দেওয়া হবে।',
              'অভিনন্দন! আপনার রেফার টিমের ডিপোজিট শর্ত পূরণ হয়েছে — মেন্টর ডিস্ক থেকে দ্রুত স্যালারি ডিস্ট্রিবিউশন সম্পন্ন করা হচ্ছে।'
            ]);
          } else {
            replyText = pickFreshReply([
              'স্যালারি পাওয়ার জন্য মোট ৫ জন সক্রিয় রেফার সদস্যের মাধ্যমে কমপক্ষে ৳৩,০০০ ডিপোজিট থাকতে হবে এবং Level 1, 2 ও 3-তে কমপক্ষে ২৫% করে ডিপোজিট থাকতে হবে। অ্যাডমিন টিম আপনার অ্যাকাউন্টটি চেক করছে।',
              'আপনার বর্তমান ডাউনলাইন ডিপোজিট হিসাব করা হচ্ছে। L1/L2/L3 প্রতিটি স্তরে ন্যূনতম ২৫% ডিপোজিট ও ৫ জন অ্যাক্টিভ ডিপোজিটর পূর্ণ হলেই ডেইলি স্যালারি ক্লেইম করতে পারবেন।'
            ]);
          }
        } else if (/^(hi|hello|hey|assalamu|salam|হাই|হ্যালো|সালাম)\b/i.test(cleanTxt)) {
          replyText = pickFreshReply([
            'হ্যালো! Deshi Win সাপোর্টে স্বাগতম। বলুন, আজ আপনাকে কীভাবে সাহায্য করতে পারি?',
            'আসসালামু আলাইকুম! আমি আপনার সহায়তায় আছি — ডিপোজিট, উইথড্র বা অ্যাকাউন্ট সংক্রান্ত যেকোনো প্রশ্ন লিখুন।',
            'স্বাগতম! দ্রুত সমাধানের জন্য আপনার প্রশ্নটি অথবা UID ও বিস্তারিত শেয়ার করুন।'
          ]);
        } else if (/thank|thanks|dhonnobad|ধন্যবাদ|থ্যাংকস/i.test(cleanTxt)) {
          replyText = pickFreshReply([
            'আপনাকেও অসংখ্য ধন্যবাদ! আর কোনো সহায়তা লাগলে নিশ্চিন্তে মেসেজ করুন।',
            'স্বাগতম! আপনার অভিজ্ঞতা আরও সুন্দর করতে আমরা সবসময় প্রস্তুত।'
          ]);
        } else if (cat === 'deposit_problem' || /deposit|ডিপোজিট|trx/i.test(cleanTxt)) {
          replyText = pickFreshReply([
            'হ্যালো! আপনার ডিপোজিট সংক্রান্ত বার্তাটি আমাদের ফাইন্যান্স টিমের কাছে পাঠানো হয়েছে। অনুগ্রহ করে TrxID এবং পেমেন্ট স্ক্রিনশট শেয়ার করুন — নোটিফিকেশনে শীঘ্রই আপডেট পাবেন।',
            'ডিপোজিট যাচাই দ্রুত শেষ করতে আপনার সেন্ডার নম্বর, পরিমাণ এবং সঠিক TrxID এখানে পাঠিয়ে দিন। ফাইন্যান্স ডেস্ক চেক করেই ব্যালেন্স যুক্ত করে দেবে।'
          ]);
        } else if (cat === 'withdraw_problem' || /withdraw|উইথড্র|টাকা/i.test(cleanTxt)) {
          replyText = pickFreshReply([
            'হ্যালো! আপনার উইথড্র রিকোয়েস্টটি রিভিউ করা হচ্ছে। অনুগ্রহ করে আপনার UID ও অর্ডার আইডি শেয়ার করুন, যাচাই শেষে নোটিফিকেশনে জানিয়ে দেওয়া হবে।',
            'উইথড্র অর্ডারটি আমাদের পেমেন্ট টিম চেক করছে — অনুগ্রহ করে আপনার অর্ডার আইডি বা ওয়ালেট নম্বর লিখে পাঠান, প্রসেস শেষ হলেই ব্যালেন্স পৌঁছে যাবে।'
          ]);
        } else if (cat === 'gift_code' || /gift|code|গিফট/i.test(cleanTxt)) {
          replyText = pickFreshReply([
            'হ্যালো! গিফট কোড রিকোয়েস্টের জন্য ধন্যবাদ। আপনার অ্যাকাউন্ট UID উল্লেখ করুন, আমাদের সাপোর্ট/মেন্টর টিম শীঘ্রই চেক করে রিপ্লাই দেবে।',
            'অ্যাক্টিভ গিফট কোড বা ভিআইপি রিওয়ার্ড চেক করতে আপনার UID লিখুন — মেন্টর টিম প্রাপ্যতা যাচাই করে পাঠাবে।'
          ]);
        } else if (
          cat === 'account_password' ||
          /forgot|password|recover|reset|পাসওয়ার্ড|পাসওয়ার্ড|লগইন/i.test(cleanTxt)
        ) {
          replyText = pickFreshReply([
            'হ্যালো! আপনার Forgot Password Request আমাদের মেন্টর ও সাপোর্ট টিমের কাছে পৌঁছেছে। অ্যাকাউন্টটি দ্রুত ভেরিফাই করতে অনুগ্রহ করে আপনার রেজিস্টার্ড মোবাইল নম্বর / ইমেইল এবং UID দিন।',
            'অ্যাকাউন্ট রিকভারি ভেরিফিকেশনের জন্য অনুগ্রহ করে আপনার রেজিস্টার্ড ফোন নম্বর ও সর্বশেষ ডিপোজিটের তথ্য দিন — সাপোর্ট টিম টেম্পোরারি পাসওয়ার্ড দিয়ে সহায়তা করবে।'
          ]);
        } else {
          replyText = pickFreshReply([
            'আপনার বার্তাটি আমাদের সাপোর্ট টিমের কাছে পৌঁছেছে। অনুগ্রহ করে আপনার UID এবং সমস্যার মূল অংশটুকু লিখুন — আমরা দ্রুত সমাধান দিচ্ছি।',
            'ধন্যবাদ! আপনার প্রশ্নটি রিভিউ করা হচ্ছে — আরও নির্দিষ্ট তথ্য বা স্ক্রিনশট থাকলে পাঠাতে পারেন, আমাদের টিম সরাসরি রিপ্লাই দেবে।',
            'আমাদের সাপোর্ট/মেন্টর ডেস্ক মেসেজটি পেয়েছে। অ্যাকাউন্ট UID ও বিষয়টি বিস্তারিত দিলে দ্রুত পদক্ষেপ নেওয়া হবে।'
          ]);
        }
        aiReply = {
          id: `cs_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          userId: payload.userId,
          userUid: payload.userUid,
          userNickname: payload.userNickname,
          userPhone: payload.userPhone,
          sender: 'admin',
          repliedByRole: resolvedChannel === 'mentor_chat' ? 'mentor' : 'admin',
          repliedByName: resolvedChannel === 'mentor_chat' ? 'Mentor AI Assistant' : 'Deshi Win AI Assistant',
          channel: resolvedChannel,
          category: payload.category || savedMsg.category,
          text: replyText,
          time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
          timestamp: Date.now()
        };
      }

      if (aiReply) {
        setSupportMessages((prev) => {
          if (prev.some((m) => m.id === aiReply!.id)) return prev;
          const next = [...prev, aiReply!];
          try {
            localStorage.setItem('ewi777_support_messages', JSON.stringify(next));
          } catch {}
          return next;
        });
        if (!aiSavedByServerFirestore) {
          saveSupportMessageToFirebase(aiReply).catch(() => {});
        }
      }
    }
  };

  // Structured Support Ticket Submission (strictly requires login, includes UID)
  const submitSupportTicket = async (payload: {
    topic: SupportTicket['topic'];
    trxId?: string;
    orderId?: string;
    amount?: string;
    message: string;
    receiptImage?: string;
  }) => {
    const curUser = userRef.current;
    if (!curUser.isLoggedIn || !curUser.id) {
      showToast('Please log in first to submit a support request!');
      return { success: false, message: 'Please log in first' };
    }
    const cleanMsg = String(payload.message || '').trim();
    if (!cleanMsg) {
      return { success: false, message: 'Please enter issue details' };
    }
    const nowMs = Date.now();
    const ticketId = `TKT_${nowMs}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const draftTicket: SupportTicket = {
      id: ticketId,
      userId: curUser.id,
      uid: curUser.uid || curUser.id,
      userPhone: curUser.phone || curUser.email || '',
      userNickname: curUser.nickname || '',
      topic: payload.topic,
      ...(payload.trxId?.trim() ? { trxId: payload.trxId.trim() } : {}),
      ...(payload.orderId?.trim() ? { orderId: payload.orderId.trim() } : {}),
      ...(payload.amount?.trim() ? { amount: payload.amount.trim() } : {}),
      ...(payload.receiptImage ? { receiptImage: payload.receiptImage.slice(0, 340000) } : {}),
      message: cleanMsg,
      status: 'pending',
      createdAtMs: nowMs,
      time: new Date(nowMs).toLocaleString()
    };

    try {
      const res = await fetch(apiUrl('/api/support-tickets'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draftTicket)
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      const savedTicket: SupportTicket = data?.ticket || draftTicket;

      setSupportTickets((prev) => {
        const next = [savedTicket, ...prev.filter((t) => t.id !== savedTicket.id)];
        try {
          localStorage.setItem('ewi777_support_tickets', JSON.stringify(next));
        } catch {}
        return next;
      });
      saveSupportTicketToFirebase(savedTicket).catch(() => {});
      showToast('Support ticket submitted to Admin!');
      return { success: true, message: 'Ticket submitted', ticket: savedTicket };
    } catch {
      setSupportTickets((prev) => [draftTicket, ...prev]);
      saveSupportTicketToFirebase(draftTicket).catch(() => {});
      showToast('Support ticket submitted!');
      return { success: true, message: 'Ticket submitted', ticket: draftTicket };
    }
  };

  const updateSupportTicketStatus = async (
    id: string,
    status: SupportTicket['status'],
    adminReply?: string,
    repliedBy?: string
  ) => {
    const cleanReply = typeof adminReply === 'string' ? adminReply.trim() : undefined;
    const nowMs = Date.now();
    setSupportTickets((prev) => {
      const next = prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status,
              ...(cleanReply ? { adminReply: cleanReply, repliedBy: repliedBy || 'Admin' } : {}),
              updatedAtMs: nowMs
            }
          : t
      );
      try {
        localStorage.setItem('ewi777_support_tickets', JSON.stringify(next));
      } catch {}
      return next;
    });
    updateSupportTicketInFirebase(id, {
      status,
      ...(cleanReply ? { adminReply: cleanReply, repliedBy: repliedBy || 'Admin' } : {}),
      updatedAtMs: nowMs
    }).catch(() => {});
    await fetch(apiUrl('/api/support-tickets/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        status,
        ...(cleanReply ? { adminReply: cleanReply, repliedBy: repliedBy || 'Admin' } : {})
      })
    }).catch(() => {});
    showToast(`Ticket updated to ${status.toUpperCase()}`);
  };

  // Extra First Deposit Bonus Tier Collector (Strict 1-time exact highest matching tier only)
  const claimExtraFirstDepositBonus = (tierDeposit: number, bonusAmount: number) => {
    if (!user.isLoggedIn || !user.id) {
      return { success: false, message: 'Please log in first to collect bonus!' };
    }
    const userApprovedDeposits = depositRequests
      .filter((d) => d.userId === user.id && d.status === 'approved')
      .sort((a, b) => Number(a.createdAtMs || 0) - Number(b.createdAtMs || 0));
    const effectiveFirstDep =
      typeof user.firstDepositAmount === 'number' && user.firstDepositAmount > 0
        ? user.firstDepositAmount
        : userApprovedDeposits.length > 0
        ? Number(userApprovedDeposits[0].amount || 0)
        : Number(user.totalDeposited || 0);
    if (effectiveFirstDep <= 0) {
      return { success: false, message: 'Complete your first deposit first to unlock!' };
    }
    const existingClaims = { ...(user.claimedFirstDepositTiers || {}) };
    if (Object.values(existingClaims).some(Boolean)) {
      return { success: false, message: 'You have already collected your Extra First Deposit Bonus!' };
    }
    const TIER_DEPOSITS = [100, 300, 500, 1000, 3000, 5000, 10000, 50000];
    const eligibleTier = [...TIER_DEPOSITS].reverse().find((d) => effectiveFirstDep >= d) || 0;
    if (!eligibleTier) {
      return { success: false, message: 'Minimum ৳100 first deposit required to unlock a reward box!' };
    }
    if (tierDeposit !== eligibleTier) {
      return {
        success: false,
        message: `Your ৳${effectiveFirstDep.toLocaleString()} first deposit unlocks only the ৳${eligibleTier.toLocaleString()} tier box!`
      };
    }
    const key = String(tierDeposit);
    existingClaims[key] = true;
    const newBal = +(user.balance + bonusAmount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      claimedFirstDepositTiers: existingClaims
    });
    setUser(updatedUser);
    setAllUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    const fdTx: Transaction = {
      id: `tx_${Date.now()}_fd`,
      userId: user.id,
      type: 'first_deposit_bonus',
      title: `Extra First Deposit Bonus (৳${tierDeposit.toLocaleString()})`,
      detail: `First deposit tier ৳${tierDeposit.toLocaleString()} reward • +৳${bonusAmount.toFixed(2)}`,
      amount: bonusAmount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [fdTx, ...prev]);
    saveTransactionToFirebase(fdTx).catch(() => {});
    confetti({ particleCount: 75, spread: 60 });
    return { success: true, message: 'Bonus collected' };
  };

  const popLotteryQueue = (game: 'ewi_wingo' | 'k3' | 'd5', mode: string) => {
    const cur = adminSettingsRef.current;
    let nextSettings: AdminSettings | null = null;
    if (game === 'ewi_wingo') {
      const q = cur.queuedEwiWingoOutcomes?.[mode as EwiWingoMode] || [];
      if (q.length === 0) return;
      nextSettings = {
        ...cur,
        queuedEwiWingoOutcomes: {
          ...(cur.queuedEwiWingoOutcomes || {}),
          [mode]: q.slice(1)
        }
      };
    } else if (game === 'k3') {
      const q = cur.queuedK3Outcomes?.[mode as K3Mode] || [];
      if (q.length === 0) return;
      nextSettings = {
        ...cur,
        queuedK3Outcomes: {
          ...(cur.queuedK3Outcomes || {}),
          [mode]: q.slice(1)
        }
      };
    } else if (game === 'd5') {
      const q = cur.queuedD5Outcomes?.[mode as D5Mode] || [];
      if (q.length === 0) return;
      nextSettings = {
        ...cur,
        queuedD5Outcomes: {
          ...(cur.queuedD5Outcomes || {}),
          [mode]: q.slice(1)
        }
      };
    }
    if (!nextSettings) return;
    lastSettingsPushAtRef.current = Date.now();
    adminSettingsRef.current = nextSettings;
    setAdminSettings(nextSettings);
    saveAppSettingsToFirebase(nextSettings).catch(() => {});
    fetch(apiUrl('/api/settings'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(isAdminLoggedInRef.current ? getAdminAuthHeaders() : {})
      },
      body: JSON.stringify({ settings: nextSettings })
    }).catch(() => {});
  };

  // Deshi K3 Dice Lottery Engine
  const placeK3Bet = (
    mode: K3Mode,
    periodNumber: string,
    betType: string,
    selection: string,
    amount: number,
    multiplier: number,
    payoutRate: number
  ) => {
    const curUser = userRef.current;
    if (!curUser.isLoggedIn) {
      return { success: false, message: 'Please log in first to place Deshi K3 bets!' };
    }
    if (curUser.isBanned) {
      return { success: false, message: 'Account is banned by Administrator' };
    }
    if (curUser.isLocked) {
      return { success: false, message: curUser.lockReason || 'Account is security locked' };
    }
    void reportPlaySession(`k3_${mode}`);
    const totalAmount = +(amount * multiplier).toFixed(2);
    if (totalAmount <= 0 || isNaN(totalAmount)) {
      return { success: false, message: 'Invalid bet amount' };
    }
    const playableBal = Math.max(0, +(Number(curUser.balance || 0) - Math.max(0, Number(curUser.lockedBalance || 0))).toFixed(2));
    if (playableBal < totalAmount) {
      return { success: false, message: Number(curUser.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered until released!' : 'Insufficient balance! Please deposit first.' };
    }
    const newBal = +(curUser.balance - totalAmount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...curUser,
      balance: newBal,
      turnoverCompleted: +(curUser.turnoverCompleted + totalAmount).toFixed(2),
      exp: curUser.exp + Math.round(totalAmount)
    });
    setUser(updatedUser);

    recordMarketPoolBet('k3', mode, periodNumber, `${betType}:${selection}`, totalAmount);

    const nowMs = Date.now();
    const tzOffset = typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number' ? adminSettingsRef.current.timezoneOffsetMinutes : 360;
    const betId = `k3_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
    const betEntry: K3Bet = {
      id: betId,
      orderNumber: buildLotteryOrderNumber('K3', betId, nowMs),
      userId: curUser.id,
      nickname: curUser.nickname || 'Player',
      userPhone: curUser.phone || curUser.email || '',
      periodNumber,
      mode,
      betType,
      selection,
      amount,
      multiplier,
      totalAmount,
      payoutRate,
      status: 'pending',
      time: new Date().toTimeString().slice(0, 8),
      orderTime: formatFullOrderTimestamp(nowMs, tzOffset)
    };
    k3BetsRef.current = [betEntry, ...k3BetsRef.current];
    setK3Bets((prev) => [betEntry, ...prev]);

    fetch(apiUrl('/api/lottery/bet'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...betEntry, game: 'k3' })
    }).catch(() => {});

    const k3BetTx: Transaction = {
      id: `tx_${nowMs}_${Math.random().toString(36).slice(2, 5)}_k3b`,
      userId: curUser.id,
      type: 'k3_bet',
      title: `Deshi K3 ${mode} Bet (${selection})`,
      detail: `Period ${periodNumber} • ${betType}`,
      amount: -totalAmount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [k3BetTx, ...prev]);
    saveTransactionToFirebase(k3BetTx).catch(() => {});
    return { success: true, message: 'Bet placed' };
  };

  const settleK3Round = (mode: K3Mode, periodNumber: string, dice: [number, number, number]) => {
    const settleKey = `${mode}:${periodNumber}`;
    if (settledK3PeriodsRef.current.has(settleKey)) return;

    const pendingForRound = k3BetsRef.current.filter(
      (b) => b.periodNumber === periodNumber && b.mode === mode && b.status === 'pending' && (!userRef.current.id || b.userId === userRef.current.id)
    );
    if (pendingForRound.length === 0) return;

    settledK3PeriodsRef.current.add(settleKey);
    if (settledK3PeriodsRef.current.size > 200) {
      const first = settledK3PeriodsRef.current.values().next().value;
      if (first) settledK3PeriodsRef.current.delete(first);
    }

    const sum = dice[0] + dice[1] + dice[2];
    const isBig = sum >= 11;
    const isEven = sum % 2 === 0;
    const sorted = [...dice].sort((a, b) => a - b);
    const allSame = sorted[0] === sorted[1] && sorted[1] === sorted[2];
    const hasPair = sorted[0] === sorted[1] || sorted[1] === sorted[2];
    const allDiff = sorted[0] !== sorted[1] && sorted[1] !== sorted[2];
    const isConsec3 = allDiff && sorted[0] + 1 === sorted[1] && sorted[1] + 1 === sorted[2];

    const evalK3Bet = (b: K3Bet) => {
      let won = false;
      if (b.betType === 'total_num') {
        won = Number(b.selection) === sum;
      } else if (b.betType === 'total_prop') {
        if (b.selection === 'Big') won = isBig;
        else if (b.selection === 'Small') won = !isBig;
        else if (b.selection === 'Odd') won = !isEven;
        else if (b.selection === 'Even') won = isEven;
      } else if (b.betType === '2same_match') {
        const d = Number(b.selection[0]);
        won = dice.filter((x) => x === d).length >= 2;
      } else if (b.betType === '2same_pair') {
        const [pairStr, singleStr] = b.selection.split('#');
        const pDigit = Number(pairStr?.[0] || 0);
        const sDigit = Number(singleStr || 0);
        won = dice.filter((x) => x === pDigit).length === 2 && dice.includes(sDigit);
      } else if (b.betType === '3same_exact') {
        const d = Number(b.selection[0]);
        won = allSame && dice[0] === d;
      } else if (b.betType === '3same_any') {
        won = allSame;
      } else if (b.betType === 'diff_3') {
        const chosen = b.selection.split(',').map(Number);
        won = allDiff && chosen.every((n) => dice.includes(n));
      } else if (b.betType === 'diff_consec') {
        won = isConsec3;
      } else if (b.betType === 'diff_2') {
        const chosen = b.selection.split(',').map(Number);
        won = hasPair ? false : chosen.every((n) => dice.includes(n));
        if (!won && chosen.length === 2) {
          won = chosen.every((n) => dice.includes(n));
        }
      }
      const winAmt = won ? +(b.totalAmount * (b.payoutRate ?? 1.98) * 0.98).toFixed(2) : 0;
      return { won, winAmt };
    };

    let totalWinCredit = 0;
    let totalWagered = 0;
    for (const pb of pendingForRound) {
      totalWagered += pb.totalAmount;
      totalWinCredit += evalK3Bet(pb).winAmt;
    }

    k3BetsRef.current = k3BetsRef.current.map((b) => {
      if (b.periodNumber !== periodNumber || b.mode !== mode || b.status !== 'pending') return b;
      const { won, winAmt } = evalK3Bet(b);
      return {
        ...b,
        status: won ? ('won' as const) : ('lost' as const),
        winAmount: winAmt,
        resultDice: dice,
        resultSum: sum
      };
    });
    setK3Bets(k3BetsRef.current);

    if (totalWinCredit > 0) {
      const nextBal = +(userRef.current.balance + totalWinCredit).toFixed(2);
      const updatedUser = syncUserEverywhere({ ...userRef.current, balance: nextBal });
      setUser(updatedUser);
      const k3WinTx: Transaction = {
        id: `tx_${Date.now()}_k3w`,
        userId: userRef.current.id,
        type: 'k3_win',
        title: `Deshi K3 ${mode} Win`,
        detail: `Period ${periodNumber} • Dice ${dice.join('-')} (Sum ${sum})`,
        amount: totalWinCredit,
        balanceAfter: nextBal,
        time: new Date().toLocaleString(),
        status: 'success'
      };
      setTransactions((prev) => [k3WinTx, ...prev]);
      saveTransactionToFirebase(k3WinTx).catch(() => {});
      confetti({ particleCount: 70, spread: 60 });
    }

    setWingoResultPopup({
      periodNumber,
      mode: mode === '10m' ? '5m' : (mode as any),
      status: totalWinCredit > 0 ? 'won' : 'lost',
      amount: totalWinCredit > 0 ? totalWinCredit : totalWagered,
      resultNumber: sum,
      resultColor: isBig ? 'red' : 'green',
      resultSize: isBig ? 'big' : 'small',
      gameLabel: `Deshi K3 ${mode}`,
      badges: [
        { label: `Dice ${dice.join('-')}`, tone: 'amber' },
        { label: isBig ? 'Big' : 'Small', tone: isBig ? 'orange' : 'blue' },
        { label: isEven ? 'Even' : 'Odd', tone: isEven ? 'red' : 'violet' },
        { label: String(sum), tone: 'amber' }
      ]
    });
  };

  // Deshi 5D Lottery Engine
  const placeD5Bet = (
    mode: D5Mode,
    periodNumber: string,
    position: 'A' | 'B' | 'C' | 'D' | 'E' | 'SUM',
    betType: 'size' | 'parity' | 'digit',
    selection: string,
    amount: number,
    multiplier: number,
    payoutRate: number
  ) => {
    if (!user.isLoggedIn) {
      return { success: false, message: 'Please log in first to place Deshi 5D bets!' };
    }
    if (user.isBanned) {
      return { success: false, message: 'Account is banned by Administrator' };
    }
    if (user.isLocked) {
      return { success: false, message: user.lockReason || 'Account is security locked' };
    }
    void reportPlaySession(`d5_${mode}`);
    const totalAmount = +(amount * multiplier).toFixed(2);
    if (totalAmount <= 0 || isNaN(totalAmount)) {
      return { success: false, message: 'Invalid bet amount' };
    }
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (playableBal < totalAmount) {
      return { success: false, message: Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered until released!' : 'Insufficient balance! Please deposit first.' };
    }
    const newBal = +(user.balance - totalAmount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      turnoverCompleted: +(user.turnoverCompleted + totalAmount).toFixed(2),
      exp: user.exp + Math.round(totalAmount)
    });
    setUser(updatedUser);

    recordMarketPoolBet('d5', mode, periodNumber, `${position}:${betType}:${selection}`, totalAmount);

    const nowMs = Date.now();
    const tzOffset = typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number' ? adminSettingsRef.current.timezoneOffsetMinutes : 360;
    const betId = `d5_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
    const betEntry: D5Bet = {
      id: betId,
      orderNumber: buildLotteryOrderNumber('D5', betId, nowMs),
      userId: user.id,
      nickname: user.nickname || 'Player',
      userPhone: user.phone || user.email || '',
      periodNumber,
      mode,
      position,
      betType,
      selection,
      amount,
      multiplier,
      totalAmount,
      payoutRate,
      status: 'pending',
      time: new Date().toTimeString().slice(0, 8),
      orderTime: formatFullOrderTimestamp(nowMs, tzOffset)
    };
    d5BetsRef.current = [betEntry, ...d5BetsRef.current];
    setD5Bets((prev) => [betEntry, ...prev]);

    fetch(apiUrl('/api/lottery/bet'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...betEntry, game: 'd5' })
    }).catch(() => {});

    const d5BetTx: Transaction = {
      id: `tx_${Date.now()}_d5b`,
      userId: user.id,
      type: 'd5_bet',
      title: `Deshi 5D ${mode} Bet (${position}: ${selection})`,
      detail: `Period ${periodNumber}`,
      amount: -totalAmount,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [d5BetTx, ...prev]);
    saveTransactionToFirebase(d5BetTx).catch(() => {});
    return { success: true, message: 'Bet placed' };
  };

  const settleD5Round = (mode: D5Mode, periodNumber: string, digits: [number, number, number, number, number]) => {
    const settleKey = `${mode}:${periodNumber}`;
    if (settledD5PeriodsRef.current.has(settleKey)) return;

    const pendingForRound = d5BetsRef.current.filter(
      (b) => b.periodNumber === periodNumber && b.mode === mode && b.status === 'pending' && (!userRef.current.id || b.userId === userRef.current.id)
    );
    if (pendingForRound.length === 0) return;

    settledD5PeriodsRef.current.add(settleKey);
    if (settledD5PeriodsRef.current.size > 200) {
      const first = settledD5PeriodsRef.current.values().next().value;
      if (first) settledD5PeriodsRef.current.delete(first);
    }

    const sum = digits.reduce((a, b) => a + b, 0);
    const posIndex: Record<'A' | 'B' | 'C' | 'D' | 'E', number> = { A: 0, B: 1, C: 2, D: 3, E: 4 };

    const evalD5Bet = (b: D5Bet) => {
      const targetVal = b.position === 'SUM' ? sum : digits[posIndex[b.position]];
      let won = false;
      if (b.betType === 'digit') {
        won = Number(b.selection) === targetVal;
      } else if (b.betType === 'size') {
        const isBig = b.position === 'SUM' ? sum >= 23 : targetVal >= 5;
        won = b.selection === 'Big' ? isBig : !isBig;
      } else if (b.betType === 'parity') {
        const isEven = targetVal % 2 === 0;
        won = b.selection === 'Even' ? isEven : !isEven;
      }
      const winAmt = won ? +(b.totalAmount * (b.payoutRate ?? 2) * 0.98).toFixed(2) : 0;
      return { won, winAmt };
    };

    let totalWinCredit = 0;
    let totalWagered = 0;
    for (const pb of pendingForRound) {
      totalWagered += pb.totalAmount;
      totalWinCredit += evalD5Bet(pb).winAmt;
    }

    d5BetsRef.current = d5BetsRef.current.map((b) => {
      if (b.periodNumber !== periodNumber || b.mode !== mode || b.status !== 'pending') return b;
      const { won, winAmt } = evalD5Bet(b);
      return {
        ...b,
        status: won ? ('won' as const) : ('lost' as const),
        winAmount: winAmt,
        resultDigits: digits,
        resultSum: sum
      };
    });
    setD5Bets(d5BetsRef.current);

    if (totalWinCredit > 0) {
      const nextBal = +(userRef.current.balance + totalWinCredit).toFixed(2);
      const updatedUser = syncUserEverywhere({ ...userRef.current, balance: nextBal });
      setUser(updatedUser);
      const d5WinTx: Transaction = {
        id: `tx_${Date.now()}_d5w`,
        userId: userRef.current.id,
        type: 'd5_win',
        title: `Deshi 5D ${mode} Win`,
        detail: `Period ${periodNumber} • ${digits.join('-')} (Sum ${sum})`,
        amount: totalWinCredit,
        balanceAfter: nextBal,
        time: new Date().toLocaleString(),
        status: 'success'
      };
      setTransactions((prev) => [d5WinTx, ...prev]);
      saveTransactionToFirebase(d5WinTx).catch(() => {});
      confetti({ particleCount: 70, spread: 60 });
    }

    const isSumBig = sum >= 23;
    setWingoResultPopup({
      periodNumber,
      mode: mode === '10m' ? '5m' : (mode as any),
      status: totalWinCredit > 0 ? 'won' : 'lost',
      amount: totalWinCredit > 0 ? totalWinCredit : totalWagered,
      resultNumber: sum,
      resultColor: isSumBig ? 'red' : 'green',
      resultSize: isSumBig ? 'big' : 'small',
      gameLabel: `Deshi 5D ${mode}`,
      badges: [
        { label: digits.join('-'), tone: 'amber' },
        { label: isSumBig ? 'Big' : 'Small', tone: isSumBig ? 'orange' : 'blue' },
        { label: `Sum ${sum}`, tone: 'violet' }
      ]
    });
  };

  // Deshi WinGo (Synced fast 15s / 30s / 1m / 3m Market)
  const placeEwiWingoBet = (
    mode: EwiWingoMode,
    periodNumber: string,
    type: 'color' | 'number' | 'size',
    value: string | number,
    amount: number,
    multiplier: number
  ) => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please login first to place Deshi WinGo bets!');
      return { success: false, message: 'Login required' };
    }
    if (user.isBanned) {
      showToast('This account has been banned. Please contact Customer Care.');
      return { success: false, message: 'Account banned' };
    }
    if (user.isLocked) {
      showToast('Account is security locked!');
      return { success: false, message: user.lockReason || 'Account security locked' };
    }
    void reportPlaySession(`ewi_wingo_${mode}`);
    const tzOffset =
      typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number'
        ? adminSettingsRef.current.timezoneOffsetMinutes
        : 360;
    const liveInfo = getEwiWingoPeriodInfo(mode, Date.now(), tzOffset);
    if (liveInfo.timeRemaining <= 5) {
      showToast('Betting closed for final 5 seconds!');
      return { success: false, message: 'Betting closed for final 5 seconds!' };
    }
    const totalAmount = +(amount * multiplier).toFixed(2);
    if (totalAmount < 10 || isNaN(totalAmount)) {
      return { success: false, message: 'Minimum bet is ৳10' };
    }
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (playableBal < totalAmount) {
      showToast(Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered until released!' : 'Insufficient balance!');
      return { success: false, message: Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered' : 'Insufficient balance' };
    }

    const existingRoundEwiBets = ewiWingoBetsRef.current.filter(
      (b) => b.periodNumber === periodNumber && b.mode === mode && b.userId === user.id
    );
    let isIllegalBet = false;
    let illegalReason = '';
    if (type === 'size') {
      if (value === 'big' && existingRoundEwiBets.some((b) => b.type === 'size' && b.value === 'small')) {
        isIllegalBet = true;
        illegalReason = 'Hedging on both Big & Small simultaneously';
      } else if (value === 'small' && existingRoundEwiBets.some((b) => b.type === 'size' && b.value === 'big')) {
        isIllegalBet = true;
        illegalReason = 'Hedging on both Big & Small simultaneously';
      }
    }
    if (type === 'color') {
      if (value === 'red' && existingRoundEwiBets.some((b) => b.type === 'color' && b.value === 'green')) {
        isIllegalBet = true;
        illegalReason = 'Hedging on both Red & Green simultaneously';
      } else if (value === 'green' && existingRoundEwiBets.some((b) => b.type === 'color' && b.value === 'red')) {
        isIllegalBet = true;
        illegalReason = 'Hedging on both Red & Green simultaneously';
      }
    }
    if (type === 'number') {
      const existingNumbers = new Set(
        existingRoundEwiBets.filter((b) => b.type === 'number').map((b) => b.value)
      );
      existingNumbers.add(value);
      if (existingNumbers.size >= 5) {
        isIllegalBet = true;
        illegalReason = `Placing bets on 5 or more numbers (${existingNumbers.size} numbers)`;
      }
    }
    const penaltyTurnover = isIllegalBet ? +(Math.max(500, user.balance * 3)).toFixed(2) : 0;

    const newBal = +(user.balance - totalAmount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      exp: user.exp + totalAmount,
      turnoverCompleted: (user.turnoverCompleted || 0) + totalAmount,
      turnoverRequired: (user.turnoverRequired || 0) + penaltyTurnover,
      illegalBetCount: isIllegalBet ? (user.illegalBetCount || 0) + 1 : user.illegalBetCount
    });
    setUser(updatedUser);

    recordMarketPoolBet('ewi_wingo', mode, periodNumber, `${type}:${String(value)}`, totalAmount);

    const nowMs = Date.now();
    const betId = `ewg_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
    const newBet: EwiWingoBet = {
      id: betId,
      orderNumber: buildLotteryOrderNumber('DW', betId, nowMs),
      userId: user.id,
      nickname: user.nickname || 'Player',
      userPhone: user.phone || user.email || '',
      periodNumber,
      mode,
      type,
      value,
      amount,
      multiplier,
      totalAmount,
      status: 'pending',
      time: new Date().toTimeString().slice(0, 8),
      orderTime: formatFullOrderTimestamp(nowMs, tzOffset)
    };
    ewiWingoBetsRef.current = [newBet, ...ewiWingoBetsRef.current];
    setEwiWingoBets((prev) => [newBet, ...prev]);

    fetch(apiUrl('/api/lottery/bet'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newBet,
        game: 'ewi_wingo',
        betType: type,
        selection: String(value)
      })
    }).catch(() => {});

    const txs: Transaction[] = [
      {
        id: `tx_${Date.now()}_ewgb`,
        userId: user.id,
        type: 'ewi_wingo_bet',
        title: `Deshi WinGo ${mode} Bet (${type}: ${value})`,
        detail: `Period ${periodNumber}`,
        amount: -totalAmount,
        balanceAfter: newBal,
        time: new Date().toLocaleString(),
        status: 'success'
      }
    ];
    if (isIllegalBet) {
      txs.unshift({
        id: `tx_${Date.now()}_ewg_penalty`,
        userId: user.id,
        type: 'turnover_penalty',
        title: '3X Turnover Applied',
        detail: `${illegalReason} — ৳${penaltyTurnover.toFixed(2)} turnover added.`,
        amount: 0,
        balanceAfter: newBal,
        time: new Date().toLocaleString(),
        status: 'success'
      });
      addNotification({
        title: '3X Turnover Applied',
        message: `+৳${penaltyTurnover.toFixed(2)} turnover requirement added to your account.`,
        reason: `${illegalReason} (Deshi WinGo ${mode} • Period ${periodNumber.slice(-5)})`,
        type: 'turnover'
      });
    }
    setTransactions((prev) => [...txs, ...prev]);
    txs.forEach((t) => saveTransactionToFirebase(t).catch(() => {}));
    return { success: true, message: 'Bet placed' };
  };

  const settleEwiWingoRound = (mode: EwiWingoMode, periodNumber: string, resolvedNumber: number) => {
    const settleKey = `${mode}:${periodNumber}`;
    if (settledEwiWingoPeriodsRef.current.has(settleKey)) return;

    const safeNum = Math.min(9, Math.max(0, Math.round(resolvedNumber)));
    const { color, size } = getEwiWingoNumberMeta(safeNum);
    const pendingForRound = ewiWingoBetsRef.current.filter(
      (b) => b.periodNumber === periodNumber && b.mode === mode && b.status === 'pending' && (!userRef.current.id || b.userId === userRef.current.id)
    );
    if (pendingForRound.length === 0) return;

    settledEwiWingoPeriodsRef.current.add(settleKey);
    if (settledEwiWingoPeriodsRef.current.size > 200) {
      const first = settledEwiWingoPeriodsRef.current.values().next().value;
      if (first) settledEwiWingoPeriodsRef.current.delete(first);
    }

    let totalWin = 0;
    let totalWager = 0;

    const evalBet = (b: EwiWingoBet) => {
      let won = false;
      let odds = 1.89;
      if (b.type === 'number') {
        won = Number(b.value) === safeNum;
        odds = 9;
      } else if (b.type === 'size') {
        won = b.value === size;
        odds = 1.89;
      } else if (b.type === 'color') {
        if (b.value === 'green') {
          if ([1, 3, 7, 9].includes(safeNum)) { won = true; odds = 1.89; }
          else if (safeNum === 5) { won = true; odds = 1.5; }
        } else if (b.value === 'red') {
          if ([2, 4, 6, 8].includes(safeNum)) { won = true; odds = 1.89; }
          else if (safeNum === 0) { won = true; odds = 1.5; }
        } else if (b.value === 'violet') {
          if ([0, 5].includes(safeNum)) { won = true; odds = 4.5; }
        }
      }
      return { won, winAmount: won ? +(b.totalAmount * odds).toFixed(2) : 0 };
    };

    for (const ub of pendingForRound) {
      totalWager += ub.totalAmount;
      totalWin += evalBet(ub).winAmount;
    }

    ewiWingoBetsRef.current = ewiWingoBetsRef.current.map((b) => {
      if (b.periodNumber !== periodNumber || b.mode !== mode || b.status !== 'pending') return b;
      const { won, winAmount } = evalBet(b);
      return {
        ...b,
        status: won ? ('won' as const) : ('lost' as const),
        winAmount,
        resultNumber: safeNum,
        resultColor: color,
        resultSize: size
      };
    });
    setEwiWingoBets(ewiWingoBetsRef.current);

    if (totalWin > 0) {
      const nextBal = +(userRef.current.balance + totalWin).toFixed(2);
      const updatedUser = syncUserEverywhere({
        ...userRef.current,
        balance: nextBal,
        turnoverCompleted: (userRef.current.turnoverCompleted || 0) + totalWin
      });
      setUser(updatedUser);
      const winTx: Transaction = {
        id: `tx_${Date.now()}_ewgw`,
        userId: userRef.current.id,
        type: 'ewi_wingo_win',
        title: `Deshi WinGo ${mode} Prize Won!`,
        detail: `Period ${periodNumber.slice(-5)} • Result ${safeNum} (${color.toUpperCase()})`,
        amount: totalWin,
        balanceAfter: nextBal,
        time: new Date().toLocaleString(),
        status: 'success'
      };
      setTransactions((prev) => [winTx, ...prev]);
      saveTransactionToFirebase(winTx).catch(() => {});
      confetti({ particleCount: 75, spread: 65 });
    }

    setWingoResultPopup({
      periodNumber,
      mode: mode === '15s' ? '30s' : mode,
      status: totalWin > 0 ? 'won' : 'lost',
      amount: totalWin > 0 ? totalWin : totalWager,
      resultNumber: safeNum,
      resultColor: color,
      resultSize: size,
      gameLabel: `Deshi WinGo ${mode}`
    });
  };

  // WinGo Win Streak Claim (Same day, 12:00 AM reset, 1x/day, 3x turnover)
  const claimWinGoStreakBonus = () => {
    if (!user.isLoggedIn || !user.id) return { success: false, message: 'Login required' };
    const tzOffset = typeof adminSettingsRef.current.timezoneOffsetMinutes === 'number' ? adminSettingsRef.current.timezoneOffsetMinutes : 360;
    const todayStr = getLocalDateStr(new Date(), tzOffset);
    if (user.claimedWinGoStreakDate === todayStr) {
      return { success: false, message: 'Already claimed WinGo Win Streak bonus today (resets at 12:00 AM).' };
    }
    const streak = user.lastWinGoStreakDate === todayStr ? Number(user.winGoStreakCount || 0) : 0;
    if (streak < 3) {
      return { success: false, message: `Current streak today is ${streak}. Reach at least 3 consecutive WinGo wins!` };
    }
    // Evaluate minimum bet across the latest `streak` consecutive won bets
    const wonBets = bets
      .filter((b) => b.userId === user.id && b.status === 'won')
      .slice(0, streak);
    const minStake = wonBets.length >= streak ? Math.min(...wonBets.map((b) => Number(b.totalAmount || 0))) : 0;

    let bonus = 0;
    if (minStake >= 100) {
      if (streak >= 15) bonus = 10000;
      else if (streak >= 10) bonus = 5000;
      else if (streak >= 8 && minStake >= 130) bonus = 1000;
      else if (streak >= 5) bonus = 150;
      else if (streak >= 3) bonus = 30;
    } else if (minStake >= 10) {
      if (streak >= 15) bonus = 1000;
      else if (streak >= 10) bonus = 500;
      else if (streak >= 8) bonus = 100;
      else if (streak >= 5) bonus = 20;
    }

    if (bonus <= 0) {
      return {
        success: false,
        message: 'Streak tier not yet qualified (min ৳100 for 3 wins or ৳10-৳99 for 5+ wins).'
      };
    }

    const turnoverAdded = +(bonus * 3).toFixed(2);
    const nextBal = +(user.balance + bonus).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: nextBal,
      turnoverRequired: +((user.turnoverRequired || 0) + turnoverAdded).toFixed(2),
      claimedWinGoStreakDate: todayStr
    });
    setUser(updatedUser);
    const tx: Transaction = {
      id: `tx_${Date.now()}_wgs`,
      userId: user.id,
      type: 'wingo_streak_bonus',
      title: `WinGo ${streak}-Win Streak Bonus`,
      detail: `Min Bet ৳${minStake} • ৳${bonus} Bonus (3x Turnover ৳${turnoverAdded})`,
      amount: bonus,
      balanceAfter: nextBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});
    confetti({ particleCount: 70, spread: 60 });
    return { success: true, message: `Credited ৳${bonus}!` };
  };

  // Deshi WinGo 6-Step 3X Loss 100% Refund Claim
  const claimWinGoSixStepRefund = () => {
    if (!user.isLoggedIn || !user.id) return { success: false, message: 'Login required' };
    const claimedSet = new Set(user.claimedWingoRefunds || []);
    const myEwi = ewiWingoBets.filter((b) => b.userId === user.id && b.status !== 'pending');
    if (myEwi.length < 6) {
      return { success: false, message: 'Play at least 6 sequential Deshi WinGo rounds following a 3X plan first.' };
    }
    const latestSix = myEwi.slice(0, 6);
    if (!latestSix.every((b) => b.status === 'lost')) {
      return { success: false, message: 'Your latest 6 consecutive Deshi WinGo bets must all be losses for the 100% refund.' };
    }
    const key = latestSix.map((b) => b.id).join(',');
    if (claimedSet.has(key)) {
      return { success: false, message: '100% refund for this 6-step sequence has already been claimed!' };
    }
    const totalLoss = +latestSix.reduce((s, b) => s + Number(b.totalAmount || 0), 0).toFixed(2);
    const nextBal = +(user.balance + totalLoss).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: nextBal,
      claimedWingoRefunds: [...Array.from(claimedSet), key]
    });
    setUser(updatedUser);
    const tx: Transaction = {
      id: `tx_${Date.now()}_wgr`,
      userId: user.id,
      type: 'wingo_refund',
      title: 'Deshi WinGo 6-Step 100% Loss Refund',
      detail: `6 consecutive losses refunded 100% (+৳${totalLoss})`,
      amount: totalLoss,
      balanceAfter: nextBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});
    confetti({ particleCount: 70, spread: 60 });
    return { success: true, message: `Refunded ৳${totalLoss.toFixed(2)}!` };
  };

  const getInviteLink = () => {
    const origin = window.location.origin;
    return `${origin}/#/registration?invitationCode=${user.inviteCode}`;
  };

  const copyInviteLink = () => {
    navigator.clipboard?.writeText(getInviteLink()).catch(() => {});
    showToast('Invitation link copied successfully!');
  };

  const copyInviteCode = () => {
    navigator.clipboard?.writeText(user.inviteCode).catch(() => {});
    showToast('Invitation code copied!');
  };

  const setUserTurnover = (userId: string, requiredTurnover: number) => {
    const mutationTs = Date.now();
    lastUsersMutationAtRef.current = mutationTs + 2000;
    const target =
      allUsers.find((u) => matchesTargetUser(u, userId)) ||
      (matchesTargetUser(user, userId) ? user : undefined);
    const resolvedId = target?.id || userId;
    setAllUsers((prevUsers) =>
      prevUsers.map((u) =>
        matchesTargetUser(u, resolvedId, target?.phone)
          ? { ...u, turnoverRequired: requiredTurnover, updatedAt: mutationTs }
          : u
      )
    );
    if (matchesTargetUser(user, resolvedId, target?.phone)) {
      setUser((u) => ({ ...u, turnoverRequired: requiredTurnover, updatedAt: mutationTs }));
    }
    updateUserInFirebase(
      resolvedId,
      { turnoverRequired: requiredTurnover, updatedAt: mutationTs },
      target ? { ...target, turnoverRequired: requiredTurnover, updatedAt: mutationTs } : undefined
    ).catch(() => {});
    fetch(apiUrl('/api/users/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: resolvedId,
        userPhone: target?.phone,
        fallbackUser: target,
        patch: { turnoverRequired: requiredTurnover, updatedAt: mutationTs }
      })
    }).catch(() => {});
    showToast(`Turnover updated to ৳${requiredTurnover.toFixed(0)}`);
  };

  // Admin Ban / Unban Any Member (Persisted to BOTH Firebase Firestore + Express API)
  const toggleUserBan = (userId: string, reason?: string) => {
    const mutationTs = Date.now();
    lastUsersMutationAtRef.current = mutationTs + 2000;
    const target =
      allUsers.find((u) => matchesTargetUser(u, userId)) ||
      (matchesTargetUser(user, userId) ? user : undefined);
    const resolvedId = target?.id || userId;
    const nextBanned = target ? !target.isBanned : true;
    const nextReason = nextBanned ? (reason || 'Violation of Platform Fair Play Rules') : '';

    setAllUsers((prevUsers) =>
      prevUsers.map((u) =>
        matchesTargetUser(u, resolvedId, target?.phone)
          ? { ...u, isBanned: nextBanned, banReason: nextReason, updatedAt: mutationTs }
          : u
      )
    );

    if (matchesTargetUser(user, resolvedId, target?.phone)) {
      setUser((u) => ({ ...u, isBanned: nextBanned, banReason: nextReason, updatedAt: mutationTs }));
    }

    updateUserInFirebase(
      resolvedId,
      { isBanned: nextBanned, banReason: nextReason, updatedAt: mutationTs },
      target ? { ...target, isBanned: nextBanned, banReason: nextReason, updatedAt: mutationTs } : undefined
    ).catch(() => {});

    fetch(apiUrl('/api/users/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: resolvedId,
        userPhone: target?.phone,
        fallbackUser: target,
        patch: { isBanned: nextBanned, banReason: nextReason, updatedAt: mutationTs }
      })
    }).catch(() => {});

    showToast(nextBanned ? 'User banned successfully!' : 'User unbanned successfully!');
  };

  // Admin Lock / Unlock Any Member (Dual-Mobile Security Lock + Full Session Reset on Unlock)
  const toggleUserLock = (userId: string, forceLock?: boolean, reason?: string) => {
    const mutationTs = Date.now();
    lastUsersMutationAtRef.current = mutationTs + 2000;
    const target =
      allUsers.find((u) => matchesTargetUser(u, userId)) ||
      (matchesTargetUser(user, userId) ? user : undefined);
    const resolvedId = target?.id || userId;
    const nextLocked = forceLock !== undefined ? Boolean(forceLock) : target ? !Boolean(target.isLocked) : true;
    const nextReason = nextLocked
      ? (reason || 'Account locked by Administrator (Multi-Device Policy)')
      : '';

    const lockPatch: Partial<User> = nextLocked
      ? {
          isLocked: true,
          lockReason: nextReason,
          lockedAt: new Date(mutationTs).toISOString(),
          lockedAtMs: mutationTs,
          updatedAt: mutationTs
        }
      : {
          isLocked: false,
          lockReason: '',
          lockedAt: '',
          lockedAtMs: 0,
          activeSessionId: '',
          activeSessionSeenAtMs: 0,
          activeSessionPlayAtMs: 0,
          activeSessionGame: '',
          updatedAt: mutationTs
        };

    setAllUsers((prevUsers) =>
      prevUsers.map((u) =>
        matchesTargetUser(u, resolvedId, target?.phone) ? { ...u, ...lockPatch } : u
      )
    );

    if (matchesTargetUser(user, resolvedId, target?.phone)) {
      setUser((u) => ({ ...u, ...lockPatch }));
    }

    updateUserInFirebase(
      resolvedId,
      lockPatch,
      target ? { ...target, ...lockPatch } : undefined
    ).catch(() => {});

    fetch(apiUrl('/api/users/toggle-lock'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: resolvedId,
        userPhone: target?.phone,
        fallbackUser: target,
        isLocked: nextLocked,
        reason: nextReason
      })
    }).catch(() => {});

    showToast(nextLocked ? 'Member ID locked!' : 'Member ID unlocked & sessions reset!');
  };

  const adminModifyUserBalance = (
    userId: string,
    action: 'add' | 'deduct' | 'set',
    amount: number,
    reason?: string,
    opts?: { locked?: boolean; turnover?: number }
  ) => {
    const numAmt = Number(amount) || 0;
    if (numAmt < 0) return { success: false, message: 'Amount cannot be negative' };

    const target =
      allUsers.find((u) => matchesTargetUser(u, userId)) ||
      (matchesTargetUser(user, userId) ? user : null);
    if (!target) return { success: false, message: 'User not found' };

    const resolvedId = target.id || userId;
    const mutationTs = Date.now();
    lastUsersMutationAtRef.current = mutationTs + 2000;

    const curBal = Number(target.balance || 0);
    const curLocked = Number(target.lockedBalance || 0);
    let nextBal = curBal;
    let nextLocked = curLocked;
    if (action === 'add') {
      nextBal = +(curBal + numAmt).toFixed(2);
      if (opts?.locked) {
        nextLocked = +(curLocked + numAmt).toFixed(2);
      }
    } else if (action === 'deduct') {
      nextBal = +Math.max(0, curBal - numAmt).toFixed(2);
      nextLocked = Math.min(curLocked, nextBal);
    } else if (action === 'set') {
      nextBal = +Math.max(0, numAmt).toFixed(2);
      nextLocked = opts?.locked ? nextBal : Math.min(curLocked, nextBal);
    }

    const extraTurnover = Math.max(0, Number(opts?.turnover || 0));
    const nextTurnover = +((target.turnoverRequired || 0) + extraTurnover).toFixed(2);

    setAllUsers((prev) =>
      prev.map((u) =>
        matchesTargetUser(u, resolvedId, target.phone)
          ? { ...u, balance: nextBal, lockedBalance: nextLocked, turnoverRequired: nextTurnover, updatedAt: mutationTs }
          : u
      )
    );
    if (matchesTargetUser(user, resolvedId, target.phone)) {
      setUser((u) => ({ ...u, balance: nextBal, lockedBalance: nextLocked, turnoverRequired: nextTurnover, updatedAt: mutationTs }));
    }

    updateUserInFirebase(
      resolvedId,
      { balance: nextBal, lockedBalance: nextLocked, turnoverRequired: nextTurnover, updatedAt: mutationTs },
      { ...target, balance: nextBal, lockedBalance: nextLocked, turnoverRequired: nextTurnover, updatedAt: mutationTs }
    ).catch(() => {});

    fetch(apiUrl('/api/users/modify-balance'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: resolvedId,
        userPhone: target.phone,
        fallbackUser: { ...target, lockedBalance: nextLocked, turnoverRequired: nextTurnover, updatedAt: mutationTs },
        action,
        amount: numAmt,
        lockedBalance: nextLocked,
        locked: Boolean(opts?.locked),
        turnoverDelta: extraTurnover
      })
    }).catch(() => {});

    const delta = +(nextBal - curBal).toFixed(2);
    const admTx: Transaction = {
      id: `tx_${Date.now()}_adm`,
      userId: resolvedId,
      type: 'admin_adjust',
      title: `Admin ${action.toUpperCase()} Balance${opts?.locked ? ' (On Hold)' : ''}`,
      detail: `${reason?.trim() || 'Balance updated by Super Controller'}${extraTurnover > 0 ? ` • +৳${extraTurnover} Turnover` : ''}`,
      amount: delta,
      balanceAfter: nextBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [admTx, ...prev]);
    saveTransactionToFirebase(admTx).catch(() => {});

    showToast(`Updated ${target.nickname} balance to ৳${nextBal.toFixed(2)}${opts?.locked ? ' (On Hold)' : ''}`);
    return { success: true, message: 'Balance updated' };
  };

  const holdUserBalance = (userId: string, amount?: number, reason?: string) => {
    const target =
      allUsers.find((u) => matchesTargetUser(u, userId)) ||
      (matchesTargetUser(user, userId) ? user : null);
    if (!target) return { success: false, message: 'User not found' };

    const curBal = Math.max(0, Number(target.balance || 0));
    const curLocked = Math.max(0, Number(target.lockedBalance || 0));
    const availableToHold = Math.max(0, +(curBal - curLocked).toFixed(2));
    const requested = amount !== undefined && !isNaN(amount) && amount > 0 ? Number(amount) : curBal;
    const nextLocked = +Math.min(curBal, Math.max(curLocked, amount !== undefined && amount > 0 ? curLocked + requested : curBal)).toFixed(2);

    if (curBal <= 0 || availableToHold <= 0) {
      showToast('No unlocked balance available to hold');
      return { success: false, message: 'No unlocked balance available to hold' };
    }

    const resolvedId = target.id || userId;
    const mutationTs = Date.now();
    lastUsersMutationAtRef.current = mutationTs + 2000;

    setAllUsers((prev) =>
      prev.map((u) =>
        matchesTargetUser(u, resolvedId, target.phone)
          ? { ...u, lockedBalance: nextLocked, updatedAt: mutationTs }
          : u
      )
    );
    if (matchesTargetUser(user, resolvedId, target.phone)) {
      setUser((u) => ({ ...u, lockedBalance: nextLocked, updatedAt: mutationTs }));
    }

    updateUserInFirebase(
      resolvedId,
      { lockedBalance: nextLocked, updatedAt: mutationTs },
      { ...target, lockedBalance: nextLocked, updatedAt: mutationTs }
    ).catch(() => {});

    fetch(apiUrl('/api/users/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: resolvedId,
        userPhone: target.phone,
        fallbackUser: { ...target, lockedBalance: nextLocked, updatedAt: mutationTs },
        patch: { lockedBalance: nextLocked, updatedAt: mutationTs }
      })
    }).catch(() => {});

    const holdTx: Transaction = {
      id: `tx_${mutationTs}_hold`,
      userId: resolvedId,
      type: 'admin_hold',
      title: 'Balance Placed On Hold by Admin',
      detail: reason?.trim() || `৳${nextLocked.toFixed(2)} placed on Hold (Play & Withdraw blocked until Admin releases)`,
      amount: 0,
      balanceAfter: curBal,
      time: new Date().toLocaleString(),
      status: 'pending'
    };
    setTransactions((prev) => [holdTx, ...prev]);
    saveTransactionToFirebase(holdTx).catch(() => {});

    showToast(`৳${nextLocked.toFixed(2)} placed on Hold for ${target.nickname} (Play & Withdraw blocked)`);
    return { success: true, message: 'Balance placed on hold' };
  };

  const releaseLockedBalance = (userId: string, amount?: number, addTurnover?: number) => {
    const mutationTs = Date.now();
    const target =
      allUsers.find((u) => matchesTargetUser(u, userId)) ||
      (matchesTargetUser(user, userId) ? user : undefined);
    const resolvedId = target?.id || userId;
    const curLocked = Math.max(0, Number(target?.lockedBalance || 0));
    if (curLocked <= 0) {
      showToast('No Hold balance remaining to release.');
      return { success: false, message: 'No Hold balance remaining' };
    }
    let releasedAmt = curLocked;
    if (amount !== undefined) {
      const reqAmt = +(Number(amount) || 0).toFixed(2);
      if (reqAmt <= 0) {
        showToast('Enter a valid release amount greater than ৳0');
        return { success: false, message: 'Invalid release amount' };
      }
      releasedAmt = Math.min(curLocked, reqAmt);
    }
    const nextLocked = Math.max(0, +(curLocked - releasedAmt).toFixed(2));
    const extraTurnover = Math.max(0, +(Number(addTurnover || 0) || 0).toFixed(2));
    const nextTurnover = +(Math.max(0, Number(target?.turnoverRequired || 0)) + extraTurnover).toFixed(2);

    lastUsersMutationAtRef.current = mutationTs + 2000;
    setAllUsers((prev) =>
      prev.map((u) =>
        matchesTargetUser(u, resolvedId, target?.phone)
          ? { ...u, lockedBalance: nextLocked, turnoverRequired: nextTurnover, updatedAt: mutationTs }
          : u
      )
    );
    if (matchesTargetUser(user, resolvedId, target?.phone)) {
      setUser((u) => ({ ...u, lockedBalance: nextLocked, turnoverRequired: nextTurnover, updatedAt: mutationTs }));
    }
    updateUserInFirebase(
      resolvedId,
      { lockedBalance: nextLocked, turnoverRequired: nextTurnover, updatedAt: mutationTs },
      target ? { ...target, lockedBalance: nextLocked, turnoverRequired: nextTurnover, updatedAt: mutationTs } : undefined
    ).catch(() => {});
    fetch(apiUrl('/api/users/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: resolvedId,
        userPhone: target?.phone,
        fallbackUser: target ? { ...target, lockedBalance: nextLocked, turnoverRequired: nextTurnover, updatedAt: mutationTs } : undefined,
        patch: { lockedBalance: nextLocked, turnoverRequired: nextTurnover, updatedAt: mutationTs }
      })
    }).catch(() => {});

    const relTx: Transaction = {
      id: `tx_${mutationTs}_rel`,
      userId: resolvedId,
      type: 'admin_release',
      title: 'Admin Released Hold Balance',
      detail:
        nextLocked > 0
          ? `৳${releasedAmt.toFixed(2)} released (Remaining Hold: ৳${nextLocked.toFixed(2)})${extraTurnover > 0 ? ` • +৳${extraTurnover.toFixed(2)} Turnover added` : ''} — Released funds unlocked`
          : `৳${releasedAmt.toFixed(2)} released${extraTurnover > 0 ? ` • +৳${extraTurnover.toFixed(2)} Turnover added` : ''} — Game Play & Withdraw unlocked`,
      amount: 0,
      balanceAfter: Number(target?.balance || 0),
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [relTx, ...prev]);
    saveTransactionToFirebase(relTx).catch(() => {});
    showToast(
      nextLocked > 0
        ? `Released ৳${releasedAmt.toFixed(2)}${extraTurnover > 0 ? ` (+৳${extraTurnover} Turnover)` : ''}! Remaining Hold: ৳${nextLocked.toFixed(2)}`
        : `Full Hold ৳${releasedAmt.toFixed(2)} released${extraTurnover > 0 ? ` (+৳${extraTurnover} Turnover)` : ''}! User unlocked.`
    );
    return { success: true, message: 'Hold released' };
  };

  const adminUpdateUserRole = (userId: string, role: 'USER' | 'AGENT' | 'LEADER' | 'VIP' | 'ADMIN') => {
    const mutationTs = Date.now();
    lastUsersMutationAtRef.current = mutationTs + 2000;
    const target =
      allUsers.find((u) => matchesTargetUser(u, userId)) ||
      (matchesTargetUser(user, userId) ? user : undefined);
    const resolvedId = target?.id || userId;
    setAllUsers((prev) =>
      prev.map((u) =>
        matchesTargetUser(u, resolvedId, target?.phone) ? { ...u, role, updatedAt: mutationTs } : u
      )
    );
    if (matchesTargetUser(user, resolvedId, target?.phone)) {
      setUser((u) => ({ ...u, role, updatedAt: mutationTs }));
    }
    updateUserInFirebase(
      resolvedId,
      { role, updatedAt: mutationTs },
      target ? { ...target, role, updatedAt: mutationTs } : undefined
    ).catch(() => {});
    fetch(apiUrl('/api/users/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: resolvedId,
        userPhone: target?.phone,
        fallbackUser: target,
        patch: { role, updatedAt: mutationTs }
      })
    }).catch(() => {});
    showToast(`Role updated to ${role}`);
  };

  const adminToggleUserMentor = (userId: string, enable: boolean) => {
    const mutationTs = Date.now();
    lastUsersMutationAtRef.current = mutationTs + 2000;
    const target =
      allUsers.find((u) => matchesTargetUser(u, userId)) ||
      (matchesTargetUser(user, userId) ? user : undefined);
    const resolvedId = target?.id || userId;
    setAllUsers((prev) =>
      prev.map((u) =>
        matchesTargetUser(u, resolvedId, target?.phone)
          ? { ...u, isMentor: enable, updatedAt: mutationTs }
          : u
      )
    );
    if (matchesTargetUser(user, resolvedId, target?.phone)) {
      setUser((u) => ({ ...u, isMentor: enable, updatedAt: mutationTs }));
    }
    updateUserInFirebase(
      resolvedId,
      { isMentor: enable, updatedAt: mutationTs },
      target ? { ...target, isMentor: enable, updatedAt: mutationTs } : undefined
    ).catch(() => {});
    fetch(apiUrl('/api/users/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: resolvedId,
        userUid: target?.uid,
        userPhone: target?.phone,
        fallbackUser: target,
        patch: { isMentor: enable, updatedAt: mutationTs }
      })
    }).catch(() => {});
    showToast(
      enable
        ? `${target?.nickname || target?.uid || 'User'} granted Mentor Portal access!`
        : `${target?.nickname || target?.uid || 'User'} Mentor access revoked.`
    );
  };

  const adminDeleteUser = (userId: string) => {
    lastUsersMutationAtRef.current = Date.now() + 2000;
    deletedUserIdsRef.current.add(userId);
    setAllUsers((prev) => prev.filter((u) => u.id !== userId && u.uid !== userId));
    deleteUserFromFirebase(userId).catch(() => {});
    fetch(apiUrl('/api/users/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, deleteUser: true })
    }).catch(() => {});
    showToast('User account deleted');
  };

  const adminSendUserNotice = (userId: string, message: string) => {
    if (!message.trim()) return;
    const entry: AppNotification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId,
      title: 'Personal Admin Notice',
      message: message.trim(),
      type: 'system',
      read: false,
      time: new Date().toLocaleString()
    };
    setNotifications((prev) => [entry, ...prev].slice(0, 50));
    saveNotificationToFirebase(entry).catch(() => {});
    fetch(apiUrl('/api/notifications/user'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        title: entry.title,
        message: entry.message,
        type: 'system'
      })
    }).catch(() => {});
    showToast('Personal notice sent to user!');
  };

  const updateWithdrawStatus = (
    id: string,
    status: 'processing' | 'completed' | 'rejected',
    note?: string,
    turnoverPenalty?: number,
    meta?: {
      payoutTrxId?: string;
      userMessage?: string;
      rejectionReason?: string;
      ewiPayWithdrawId?: string;
      skipAutoRefund?: boolean;
    }
  ) => {
    const target = withdrawRequestsRef.current.find((w) => w.id === id);
    if (!target) return;
    const prevStatus = target.status;
    if (
      prevStatus === status &&
      (status !== 'rejected' || !note) &&
      !meta?.payoutTrxId &&
      !meta?.ewiPayWithdrawId
    ) {
      return;
    }

    const skipAutoRefund = Boolean(meta?.skipAutoRefund);
    const mutationTs = Date.now();
    lastWithdrawsMutationAtRef.current = mutationTs;
    lastUsersMutationAtRef.current = mutationTs + 2000;

    const resolvedRejectionReason =
      status === 'rejected'
        ? (meta?.rejectionReason?.trim() || note?.trim() || target.rejectionReason || target.adminNote || '')
        : target.rejectionReason;
    const resolvedUserMessage =
      status === 'rejected'
        ? (meta?.userMessage?.trim() || target.userMessage || 'কিছুক্ষণ পর আবার চেষ্টা করুন')
        : target.userMessage;
    const resolvedNote =
      status === 'rejected'
        ? (note?.trim() || resolvedRejectionReason || target.adminNote || resolvedUserMessage)
        : target.adminNote;
    const resolvedPayoutTrxId = meta?.payoutTrxId?.trim() || target.payoutTrxId;
    const resolvedEwiId = meta?.ewiPayWithdrawId?.trim() || target.ewiPayWithdrawId;

    const updatedWd: WithdrawRequest = {
      ...target,
      status,
      ...(status === 'rejected' && prevStatus !== 'rejected' ? { rejectedAtMs: mutationTs } : {}),
      ...(resolvedEwiId ? { ewiPayWithdrawId: resolvedEwiId } : {}),
      ...(resolvedPayoutTrxId ? { payoutTrxId: resolvedPayoutTrxId } : {}),
      ...(resolvedNote ? { adminNote: resolvedNote } : {}),
      ...(status === 'rejected' && resolvedUserMessage ? { userMessage: resolvedUserMessage } : {}),
      ...(status === 'rejected' && resolvedRejectionReason ? { rejectionReason: resolvedRejectionReason } : {}),
      ...(status === 'rejected' && skipAutoRefund
        ? { skipAutoRefund: true, manualBalanceDelta: Number(target.manualBalanceDelta ?? 0) }
        : {})
    };
    setWithdrawRequests((prev) => prev.map((w) => (w.id === id ? updatedWd : w)));
    updateWithdrawInFirebase(
      id,
      {
        status,
        ...(status === 'rejected' && prevStatus !== 'rejected' ? { rejectedAtMs: mutationTs } : {}),
        ...(resolvedEwiId ? { ewiPayWithdrawId: resolvedEwiId } : {}),
        ...(resolvedPayoutTrxId ? { payoutTrxId: resolvedPayoutTrxId } : {}),
        ...(resolvedNote ? { adminNote: resolvedNote } : {}),
        ...(status === 'rejected' && resolvedUserMessage ? { userMessage: resolvedUserMessage } : {}),
        ...(status === 'rejected' && resolvedRejectionReason ? { rejectionReason: resolvedRejectionReason } : {}),
        ...(status === 'rejected' && skipAutoRefund
          ? { skipAutoRefund: true, manualBalanceDelta: Number(target.manualBalanceDelta ?? 0) }
          : {})
      },
      updatedWd
    ).catch(() => {});

    // Dispatch live Channel Payout API (or configured EWI-Pay fallback) when Admin marks Processing
    if (status === 'processing' && !resolvedEwiId) {
      const targetUserObj = allUsersRef.current.find((u) => matchesTargetUser(u, target.userId, target.userPhone));
      const orderId = target.orderId || target.id;
      fetch(apiUrl('/api/channels/withdraw'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          withdrawId: id,
          orderId,
          gatewayId: target.gatewayId,
          channel: target.channel,
          method: target.method,
          amount: target.amount,
          accountNumber: target.number,
          accountName: target.accountName,
          userId: target.userId,
          uid: targetUserObj?.uid,
          userPhone: target.userPhone
        })
      })
        .then((r) =>
          (r.headers.get('content-type') || '').includes('application/json')
            ? r.json().catch(() => null)
            : null
        )
        .then((gwData) => {
          const gwId = String(
            gwData?.withdrawalId ||
              gwData?.gateway?.withdrawalId ||
              gwData?.gateway?.withdrawal_id ||
              gwData?.gateway?.payoutId ||
              gwData?.gateway?.id ||
              gwData?.gateway?.data?.withdrawalId ||
              ''
          ).trim();
          const immediateStatus = String(gwData?.status || '').toLowerCase();
          if (immediateStatus === 'completed') {
            updateWithdrawStatusRef.current?.(id, 'completed', undefined, undefined, {
              payoutTrxId: gwData?.payoutTrxId || undefined,
              ewiPayWithdrawId: gwId || undefined
            });
            return;
          }
          if (immediateStatus === 'rejected') {
            updateWithdrawStatusRef.current?.(id, 'rejected', gwData?.rejectionReason || undefined, undefined, {
              rejectionReason: gwData?.rejectionReason || undefined,
              ewiPayWithdrawId: gwId || undefined
            });
            return;
          }
          if (gwId) {
            setWithdrawRequests((prev) =>
              prev.map((w) => (w.id === id ? { ...w, ewiPayWithdrawId: gwId } : w))
            );
            updateWithdrawInFirebase(id, { ewiPayWithdrawId: gwId }, { ...updatedWd, ewiPayWithdrawId: gwId }).catch(() => {});
            fetch(apiUrl('/api/withdraws/update'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id, status: 'processing', ewiPayWithdrawId: gwId })
            }).catch(() => {});
            showToast(`Withdrawal #${id} dispatched to channel (${gwData?.dispatchedTo || 'API'})`);
          } else {
            const errMsg = String(
              gwData?.gateway?.message || gwData?.gateway?.error || gwData?.message || ''
            ).trim();
            showToast(errMsg ? `Processing (${errMsg})` : 'Moved to Processing');
          }
        })
        .catch(() => {
          showToast('Moved to Processing');
        });
    }

    if (status === 'completed' && prevStatus !== 'completed') {
      setAllUsers((prev) =>
        prev.map((u) => {
          if (matchesTargetUser(u, target.userId, target.userPhone)) {
            const nextTot = +(Number(u.totalWithdrawn || 0) + target.amount).toFixed(2);
            return syncUserEverywhere({ ...u, totalWithdrawn: nextTot }, mutationTs);
          }
          return u;
        })
      );
      if (matchesTargetUser(userRef.current, target.userId, target.userPhone)) {
        setUser((u) =>
          syncUserEverywhere(
            {
              ...u,
              totalWithdrawn: +(Number(u.totalWithdrawn || 0) + target.amount).toFixed(2)
            },
            mutationTs
          )
        );
      }
      setTransactions((prev) =>
        prev.map((t) =>
          t.trxId === target.id || (t.type === 'withdraw' && t.detail?.includes(target.id))
            ? {
                ...t,
                status: 'success' as const,
                detail: `Completed to ${target.method} (${target.number})${
                  resolvedPayoutTrxId ? ` • TrxID: ${resolvedPayoutTrxId}` : ''
                }`
              }
            : t
        )
      );
      const appNotif: AppNotification = {
        id: `notif_wd_app_${target.id}`,
        userId: target.userId,
        title: 'Notification of cash withdrawal',
        message:
          'Your withdrawal has been approved and the funds have been transferred. Please check this. The arrival of funds will be delayed on public holidays',
        type: 'system',
        read: false,
        createdAtMs: mutationTs,
        time: new Date(mutationTs).toLocaleString()
      };
      setNotifications((prev) => [appNotif, ...prev.filter((n) => n.id !== appNotif.id)].slice(0, 50));
      saveNotificationToFirebase(appNotif).catch(() => {});
    } else if (status === 'rejected' && prevStatus !== 'rejected' && prevStatus !== 'completed') {
      let balanceAfterAction = target.amount;
      const penaltyAmt = Math.max(0, Number(turnoverPenalty || 0));
      const autoCreditAmt = skipAutoRefund ? 0 : target.amount;
      setAllUsers((prev) =>
        prev.map((u) => {
          if (matchesTargetUser(u, target.userId, target.userPhone)) {
            const nextBal = +(Number(u.balance || 0) + autoCreditAmt).toFixed(2);
            const nextTr = +((u.turnoverRequired || 0) + penaltyAmt).toFixed(2);
            balanceAfterAction = nextBal;
            return syncUserEverywhere({ ...u, balance: nextBal, turnoverRequired: nextTr }, mutationTs);
          }
          return u;
        })
      );
      if (matchesTargetUser(userRef.current, target.userId, target.userPhone)) {
        const nextBal = +(Number(userRef.current.balance || 0) + autoCreditAmt).toFixed(2);
        const nextTr = +((userRef.current.turnoverRequired || 0) + penaltyAmt).toFixed(2);
        balanceAfterAction = nextBal;
        setUser((u) => syncUserEverywhere({ ...u, balance: nextBal, turnoverRequired: nextTr }, mutationTs));
      }
      const newTxs: Transaction[] = [];
      if (!skipAutoRefund) {
        const refundTx: Transaction = {
          id: `tx_${Date.now()}_wdr`,
          userId: target.userId,
          type: 'withdraw_refund',
          title: `Withdraw Rejected & Refunded (${target.method})`,
          detail: `${resolvedNote}${penaltyAmt > 0 ? ` • +৳${penaltyAmt} Turnover Added` : ''}`,
          amount: target.amount,
          balanceAfter: balanceAfterAction,
          time: new Date().toLocaleString(),
          status: 'success',
          method: target.method,
          trxId: target.id
        };
        newTxs.push(refundTx);
        saveTransactionToFirebase(refundTx).catch(() => {});
      }
      if (penaltyAmt > 0) {
        const pTx: Transaction = {
          id: `tx_${Date.now()}_wdtp`,
          userId: target.userId,
          type: 'turnover_penalty',
          title: 'Withdrawal Rejection Turnover',
          detail: `${resolvedNote} • +৳${penaltyAmt} Turnover added`,
          amount: 0,
          balanceAfter: balanceAfterAction,
          time: new Date().toLocaleString(),
          status: 'success'
        };
        newTxs.push(pTx);
        saveTransactionToFirebase(pTx).catch(() => {});
      }
      setTransactions((prev) => [
        ...newTxs,
        ...prev.map((t) =>
          t.trxId === target.id || (t.type === 'withdraw' && t.detail?.includes(target.id))
            ? { ...t, status: 'rejected' as const, detail: resolvedNote }
            : t
        )
      ]);
      const orderRef = target.orderId || target.id;
      const methodLabel = target.method === 'USDT' ? 'USDT' : 'E-Wallet';
      const rejNotif: AppNotification = {
        id: `notif_wd_ret_${target.id}`,
        userId: target.userId,
        title: 'Withdrawal returned',
        message: `Your ${methodLabel} withdrawal order ${orderRef} (amount ৳${target.amount.toFixed(2)}) has been returned.${
          skipAutoRefund ? '' : ' The funds are back in your wallet balance.'
        }${penaltyAmt > 0 ? ` (+৳${penaltyAmt} turnover applied.)` : ''}`,
        reason: resolvedUserMessage || resolvedNote,
        type: 'system',
        read: false,
        createdAtMs: mutationTs,
        time: new Date(mutationTs).toLocaleString()
      };
      setNotifications((prev) => [rejNotif, ...prev.filter((n) => n.id !== rejNotif.id)].slice(0, 50));
      saveNotificationToFirebase(rejNotif).catch(() => {});
    }

    fetch(apiUrl('/api/withdraws/update'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        status,
        ...(status === 'rejected' && skipAutoRefund ? { skipAutoRefund: true } : {}),
        ...(resolvedEwiId ? { ewiPayWithdrawId: resolvedEwiId } : {}),
        ...(resolvedPayoutTrxId ? { payoutTrxId: resolvedPayoutTrxId } : {}),
        ...(resolvedNote ? { adminNote: resolvedNote } : {}),
        ...(status === 'rejected' && resolvedUserMessage ? { userMessage: resolvedUserMessage } : {}),
        ...(status === 'rejected' && resolvedRejectionReason ? { rejectionReason: resolvedRejectionReason } : {})
      })
    }).catch(() => {});

    showToast(
      status === 'completed'
        ? 'Withdrawal marked as Completed'
        : status === 'rejected' && skipAutoRefund
        ? 'Withdrawal Rejected (Use +/- to adjust balance)'
        : `Withdrawal marked as ${status.toUpperCase()}`
    );
  };
  updateWithdrawStatusRef.current = updateWithdrawStatus;

  const urgeWithdrawOrder = async (
    id: string
  ): Promise<{ success: boolean; message: string }> => {
    const target = withdrawRequestsRef.current.find((w) => w.id === id || w.orderId === id);
    if (!target) {
      return { success: false, message: 'Withdrawal order not found' };
    }
    if (target.status !== 'pending' && target.status !== 'processing') {
      return { success: false, message: 'Order is already finalized' };
    }
    const nowMs = Date.now();
    const cooldownMs = 10 * 60 * 1000;
    const prevUrged = Number(target.urgedAtMs || 0);
    if (prevUrged > 0 && nowMs - prevUrged < cooldownMs) {
      const waitMin = Math.max(1, Math.ceil((cooldownMs - (nowMs - prevUrged)) / 60000));
      const msg = `Priority reminder already sent. Please wait ${waitMin} min.`;
      showToast(msg);
      return { success: false, message: msg };
    }

    const nextCount = Math.max(0, Number(target.urgeCount || 0)) + 1;
    const updatedWd: WithdrawRequest = {
      ...target,
      urgedAtMs: nowMs,
      urgeCount: nextCount
    };
    lastWithdrawsMutationAtRef.current = nowMs;
    setWithdrawRequests((prev) => prev.map((w) => (w.id === target.id ? updatedWd : w)));
    updateWithdrawInFirebase(
      target.id,
      { urgedAtMs: nowMs, urgeCount: nextCount },
      updatedWd
    ).catch(() => {});

    try {
      const resp = await fetch(apiUrl('/api/withdraws/urge'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: target.id })
      });
      const ct = resp.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await resp.json().catch(() => null) : null;
      if (data && data.cooldown) {
        showToast(data.message || 'Priority reminder already sent.');
        return { success: false, message: data.message || 'Priority reminder already sent.' };
      }
    } catch {}

    const okMsg = 'Priority review sent! Our finance team will expedite your order.';
    showToast(okMsg);
    return { success: true, message: okMsg };
  };

  const adjustRejectedWithdrawBalance = async (
    id: string,
    action: 'add' | 'deduct'
  ): Promise<{ success: boolean; message?: string; appliedDelta?: number }> => {
    const target = withdrawRequestsRef.current.find((w) => w.id === id);
    if (!target || target.status !== 'rejected') {
      showToast('Rejected withdrawal record not found');
      return { success: false, message: 'Rejected withdrawal record not found' };
    }
    const stepAmt = +Math.max(0, Number(target.amount || 0)).toFixed(2);
    if (stepAmt <= 0) {
      return { success: false, message: 'Invalid withdrawal amount' };
    }

    const mutationTs = Date.now();
    lastWithdrawsMutationAtRef.current = mutationTs;
    lastUsersMutationAtRef.current = mutationTs + 2000;

    const matchedUser =
      allUsersRef.current.find((u) => matchesTargetUser(u, target.userId, target.userPhone)) ||
      (matchesTargetUser(userRef.current, target.userId, target.userPhone) ? userRef.current : undefined);

    const curBal = +Math.max(0, Number(matchedUser?.balance || 0)).toFixed(2);
    if (action === 'deduct' && curBal <= 0) {
      showToast('User balance is already ৳0.00');
      return { success: false, message: 'User balance is already ৳0.00' };
    }

    const appliedDelta =
      action === 'add' ? stepAmt : -Math.min(curBal, stepAmt);
    const nextBal = +Math.max(0, curBal + appliedDelta).toFixed(2);
    const nextManualDelta = +(Number(target.manualBalanceDelta || 0) + appliedDelta).toFixed(2);

    setAllUsers((prev) =>
      prev.map((u) =>
        matchesTargetUser(u, target.userId, target.userPhone)
          ? syncUserEverywhere({ ...u, balance: nextBal }, mutationTs)
          : u
      )
    );
    if (matchesTargetUser(userRef.current, target.userId, target.userPhone)) {
      setUser((u) => syncUserEverywhere({ ...u, balance: nextBal }, mutationTs));
    }

    const updatedWd: WithdrawRequest = {
      ...target,
      skipAutoRefund: true,
      manualBalanceDelta: nextManualDelta
    };
    setWithdrawRequests((prev) => prev.map((w) => (w.id === id ? updatedWd : w)));
    updateWithdrawInFirebase(
      id,
      { skipAutoRefund: true, manualBalanceDelta: nextManualDelta },
      updatedWd
    ).catch(() => {});

    const adjTx: Transaction = {
      id: `tx_${mutationTs}_wda`,
      userId: target.userId,
      type: action === 'add' ? 'withdraw_refund' : 'admin_adjust',
      title:
        action === 'add'
          ? `Rejected Withdraw +৳${Math.abs(appliedDelta).toFixed(2)} Credited`
          : `Rejected Withdraw -৳${Math.abs(appliedDelta).toFixed(2)} Deducted`,
      detail: `Order ${target.orderId || target.id} • Manual ${action === 'add' ? '+' : '-'}৳${Math.abs(appliedDelta).toFixed(2)}`,
      amount: Math.abs(appliedDelta),
      balanceAfter: nextBal,
      time: new Date().toLocaleString(),
      status: 'success',
      method: target.method,
      trxId: target.id
    };
    setTransactions((prev) => [adjTx, ...prev]);
    saveTransactionToFirebase(adjTx).catch(() => {});

    try {
      await fetch(apiUrl('/api/withdraws/adjust-balance'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: target.id, action })
      });
    } catch {}

    showToast(
      action === 'add'
        ? `Added +৳${Math.abs(appliedDelta).toFixed(2)} to ${target.userName}`
        : `Deducted -৳${Math.abs(appliedDelta).toFixed(2)} from ${target.userName}`
    );
    return { success: true, appliedDelta };
  };

  const sendBroadcastNotice = (title: string, message: string, target: 'all' | 'vip' | 'active') => {
    if (!title.trim() || !message.trim()) return;
    const notice: BroadcastNotice = {
      id: `brd_${Date.now()}`,
      title: title.trim(),
      message: message.trim(),
      target,
      time: new Date().toLocaleString()
    };

    updateAdminSettings({
      broadcasts: [notice, ...(adminSettings.broadcasts || [])]
    });

    const entry: AppNotification = {
      id: `notif_${Date.now()}_brd`,
      userId: 'ALL',
      title: title.trim(),
      message: message.trim(),
      type: 'system',
      read: false,
      time: new Date().toLocaleString()
    };
    setNotifications((prev) => [entry, ...prev].slice(0, 50));
    showToast('Broadcast sent to users!');
  };

  const deleteBroadcastNotice = (id: string) => {
    updateAdminSettings({
      broadcasts: (adminSettings.broadcasts || []).filter((b) => b.id !== id)
    });
    showToast('Broadcast deleted');
  };

  // Global IP Ban & Security Status Polling
  useEffect(() => {
    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const isNonPublicOrV6 = (val: string) =>
      !val ||
      val === 'Unknown' ||
      val.includes(':') ||
      /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(
        val
      );
    const pollSecurity = async () => {
      try {
        const cachedV4 = resolvedClientIpv4Ref.current;
        const firstUrl = cachedV4
          ? `/api/security/status?ipv4=${encodeURIComponent(cachedV4)}`
          : '/api/security/status';
        let res = await fetch(apiUrl(firstUrl), {
          cache: 'no-store',
          headers: cachedV4 ? { 'x-client-ipv4': cachedV4 } : undefined
        }).catch(() => null);
        let ct = res?.headers.get('content-type') || '';
        if (res && res.ok && ct.includes('application/json')) {
          let data = await res.json().catch(() => null);
          if (!active || !data) return;
          let ip = String(data.ip || '').trim() || 'Unknown';
          if (isNonPublicOrV6(ip) && !cachedV4) {
            try {
              const v4Res = await fetch('https://api.ipify.org?format=json', {
                signal: AbortSignal.timeout(2500)
              });
              if (v4Res.ok) {
                const v4Json = await v4Res.json().catch(() => null);
                const publicV4 = String(v4Json?.ip || '').trim();
                if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(publicV4)) {
                  resolvedClientIpv4Ref.current = publicV4;
                  const recheck = await fetch(
                    apiUrl(`/api/security/status?ipv4=${encodeURIComponent(publicV4)}`),
                    {
                      cache: 'no-store',
                      headers: { 'x-client-ipv4': publicV4 }
                    }
                  ).catch(() => null);
                  if (recheck && recheck.ok && (recheck.headers.get('content-type') || '').includes('application/json')) {
                    const reData = await recheck.json().catch(() => null);
                    if (reData) {
                      data = reData;
                      ip = String(reData.ip || publicV4).trim() || publicV4;
                    }
                  }
                }
              }
            } catch {}
          }
          if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip) && !isNonPublicOrV6(ip)) {
            resolvedClientIpv4Ref.current = ip;
          }
          const bannedList = Array.isArray(adminSettingsRef.current.bannedIps)
            ? adminSettingsRef.current.bannedIps
            : [];
          const isBanned = Boolean(data.isBannedIp) || (ip !== 'Unknown' && bannedList.includes(ip));
          setVisitorIpInfo({
            ip,
            deviceName: String(data.deviceName || getClientDeviceName()),
            isBannedIp: isBanned,
            isAdminIpAllowed: false
          });
          return;
        }
      } catch {}
      if (active) {
        retryTimer = setTimeout(pollSecurity, 2500);
      }
    };
    pollSecurity();
    const iv = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      pollSecurity();
    }, 20000);
    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
      clearInterval(iv);
    };
  }, []);

  useEffect(() => {
    if (!visitorIpInfo.ip) return;
    const isBannedNow = Boolean(
      Array.isArray(adminSettings.bannedIps) && adminSettings.bannedIps.includes(visitorIpInfo.ip)
    );
    setVisitorIpInfo((prev) => (prev.isBannedIp === isBannedNow ? prev : { ...prev, isBannedIp: isBannedNow }));
  }, [adminSettings.bannedIps, visitorIpInfo.ip]);

  const banIpGlobally = async (ip: string) => {
    const clean = String(ip || '').trim();
    if (!clean) return;
    const cur = Array.isArray(adminSettingsRef.current.bannedIps) ? adminSettingsRef.current.bannedIps : [];
    const next = cur.includes(clean) ? cur : [...cur, clean];
    updateAdminSettings({ bannedIps: next });
    await fetchWithTimeout(apiUrl('/api/security/ban-ip'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ ip: clean, action: 'ban' })
    }, 8000).catch(() => {});
    showToast(`Banned IP ${clean} globally`);
  };

  const unbanIpGlobally = async (ip: string) => {
    const clean = String(ip || '').trim();
    if (!clean) return;
    const cur = Array.isArray(adminSettingsRef.current.bannedIps) ? adminSettingsRef.current.bannedIps : [];
    const next = cur.filter((x) => x !== clean);
    updateAdminSettings({ bannedIps: next });
    await fetchWithTimeout(apiUrl('/api/security/ban-ip'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ ip: clean, action: 'unban' })
    }, 8000).catch(() => {});
    showToast(`Unbanned IP ${clean}`);
  };

  const kickAdminSession = async () => {
    updateAdminSettings({ activeAdminSession: null });
    await fetchWithTimeout(apiUrl('/api/admin/sessions'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ action: 'kick' })
    }, 8000).catch(() => {});
    showToast('Active admin session cleared!');
  };

  const placeLudoBet = (stake: number, mode: 'online_2p' | 'online_4p' | LudoRoomMode) => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please log in first to play Deshi Ludo');
      return { success: false, message: 'Login required' };
    }
    if (user.isBanned) {
      showToast('Your account is banned by Administrator!');
      return { success: false, message: 'Account banned' };
    }
    if (user.isLocked) {
      showToast('Account is security locked!');
      return { success: false, message: user.lockReason || 'Account locked' };
    }
    void reportPlaySession(`ludo_${mode}`);
    const cleanStake = +Number(stake || 0).toFixed(2);
    if (cleanStake < 20 || cleanStake > 50000 || isNaN(cleanStake)) {
      return { success: false, message: 'Stake must be between ৳20 and ৳50,000' };
    }
    const playableBal = Math.max(0, +(Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0))).toFixed(2));
    if (playableBal < cleanStake) {
      showToast(Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered until released!' : 'Insufficient wallet balance!');
      return { success: false, message: Number(user.lockedBalance || 0) > 0 ? 'Holding balance cannot be wagered' : 'Insufficient balance' };
    }

    const newBal = +(user.balance - cleanStake).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      exp: user.exp + cleanStake,
      turnoverCompleted: (user.turnoverCompleted || 0) + cleanStake
    });
    setUser(updatedUser);

    const tx: Transaction = {
      id: `tx_${Date.now()}_ldb`,
      userId: user.id,
      type: 'ludo_bet',
      title: `Deshi Ludo Entry (${mode.replace('_', ' ').toUpperCase()})`,
      detail: `Match stake ৳${cleanStake.toFixed(0)}`,
      amount: -cleanStake,
      balanceAfter: newBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});
    return { success: true, message: 'Ludo match started' };
  };

  const settleLudoMatch = (
    winAmount: number,
    mode: 'online_2p' | 'online_4p' | LudoRoomMode,
    detail: string,
    stake: number,
    isRefund: boolean = false
  ) => {
    const cleanWin = +Math.max(0, Number(winAmount || 0)).toFixed(2);
    if (!isRefund) {
      const rec: LudoBetRecord = {
        id: `ld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: userRef.current.id || 'guest',
        mode,
        stake,
        winAmount: cleanWin,
        status: cleanWin > 0 ? 'won' : 'lost',
        time: new Date().toLocaleTimeString('en-US', { hour12: false })
      };
      setLudoBets((prev) => {
        const next = [rec, ...prev].slice(0, 40);
        safeLocalStorageSet('ewi777_ludo_bets', JSON.stringify(next));
        return next;
      });
    }

    if (cleanWin > 0 && userRef.current.id) {
      const nextBal = +(Number(userRef.current.balance || 0) + cleanWin).toFixed(2);
      const updatedUser = syncUserEverywhere({
        ...userRef.current,
        balance: nextBal,
        turnoverCompleted: isRefund
          ? userRef.current.turnoverCompleted || 0
          : (userRef.current.turnoverCompleted || 0) + cleanWin
      });
      setUser(updatedUser);

      const tx: Transaction = {
        id: `tx_${Date.now()}_ldw`,
        userId: userRef.current.id,
        type: 'ludo_win',
        title: isRefund ? `Deshi Ludo Room Refund (90%)` : `Deshi Ludo Prize Won!`,
        detail: `${detail} • +৳${cleanWin.toFixed(2)}`,
        amount: cleanWin,
        balanceAfter: nextBal,
        time: new Date().toLocaleString(),
        status: 'success'
      };
      setTransactions((prev) => [tx, ...prev]);
      saveTransactionToFirebase(tx).catch(() => {});
      if (!isRefund) {
        confetti({ particleCount: 75, spread: 65 });
      }
    }
  };

  // Admin session is verified independently via Admin Login (0199) on #/admin-ewi777-panel-009

  // One-Click Betting Rebate (0.2% across Lottery, Casino, Slots, Trading)
  const claimBettingRebate = (category: string = 'All') => {
    const curUser = userRef.current;
    if (!curUser.isLoggedIn || !curUser.id) {
      showToast('Please log in first to claim your rebate');
      return { success: false, amount: 0, message: 'Login required' };
    }
    const wagerTypes = new Set([
      'lottery_bet',
      'ewi_wingo_bet',
      'k3_bet',
      'd5_bet',
      'aviator_bet',
      'luckyjet_bet',
      'coinflip_bet',
      'ludo_bet',
      'mines_bet',
      'binary_bet',
      'sports_bet'
    ]);
    const totalEligibleVolume = +transactions
      .filter((t) => t.userId === curUser.id && wagerTypes.has(t.type))
      .reduce((s, t) => s + Math.abs(Number(t.amount) || 0), 0)
      .toFixed(2);
    const alreadyClaimedVolume = Math.min(totalEligibleVolume, Math.max(0, Number(curUser.claimedRebateVolume || 0)));
    const unclaimedVolume = Math.max(0, +(totalEligibleVolume - alreadyClaimedVolume).toFixed(2));
    const rebateAmount = +(unclaimedVolume * 0.002).toFixed(2);
    if (rebateAmount < 0.01) {
      showToast('No claimable rebate yet. Place bets to earn 0.2% rebate!');
      return { success: false, amount: 0, message: 'No claimable rebate available yet.' };
    }
    const nextBal = +(Number(curUser.balance || 0) + rebateAmount).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...curUser,
      balance: nextBal,
      claimedRebateVolume: totalEligibleVolume
    });
    setUser(updatedUser);
    const tx: Transaction = {
      id: `tx_${Date.now()}_rebate`,
      userId: curUser.id,
      type: 'rebate',
      title: `Betting Rebate (${category})`,
      detail: `0.2% instant rebate on ৳${unclaimedVolume.toFixed(0)} betting turnover`,
      amount: rebateAmount,
      balanceAfter: nextBal,
      time: new Date().toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});
    confetti({ particleCount: 45, spread: 55 });
    return { success: true, amount: rebateAmount, message: 'Rebate claimed successfully' };
  };

  // USDT Address Self-Service Submission & Admin Approval
  const submitUsdtBindRequest = async (payload: {
    gameUid: string;
    usdtAddress: string;
    addressScreenshot: string;
    idFrontImage: string;
    idBackImage: string;
    network?: string;
  }): Promise<{ success: boolean; message: string; request?: UsdtBindRequest }> => {
    if (!user.isLoggedIn || !user.id) {
      return { success: false, message: 'Please log in first to submit ADD USDT ADDRESS request.' };
    }
    const cleanAddr = String(payload.usdtAddress || '').trim();
    const cleanGameUid = String(payload.gameUid || user.uid || '').trim();
    if (!cleanGameUid) {
      return { success: false, message: 'DESHI WIN Game Id is required.' };
    }
    if (!cleanAddr || cleanAddr.length < 16 || /\s/.test(cleanAddr)) {
      return { success: false, message: 'Enter a valid USDT ADDRESS (min 16 characters, no spaces).' };
    }
    if (!payload.addressScreenshot || !payload.idFrontImage || !payload.idBackImage) {
      return { success: false, message: 'Upload USDT ADDRESS SCREENSHORT, IDENTITY CARD (FRONT SIDE), and IDENTITY CARD (BACK SIDE).' };
    }

    try {
      const res = await fetch(apiUrl('/api/usdt-bind/submit'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          uid: user.uid,
          userNickname: user.nickname,
          userPhone: user.phone,
          gameId: cleanGameUid,
          usdtAddress: cleanAddr,
          network: payload.network || 'TRC20',
          usdtScreenshot: payload.addressScreenshot,
          idFrontImage: payload.idFrontImage,
          idBackImage: payload.idBackImage
        })
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!res.ok || !data?.success) {
        return {
          success: false,
          message: data?.message || 'Unable to submit USDT address verification request.'
        };
      }
      const savedReq: UsdtBindRequest = data.request;
      setUsdtBindRequests((prev) => {
        const next = [savedReq, ...prev.filter((r) => r.id !== savedReq.id)];
        try {
          localStorage.setItem('ewi777_usdt_bind_requests', JSON.stringify(next));
        } catch {}
        return next;
      });
      saveUsdtBindRequestToFirebase(savedReq).catch(() => {});
      showToast('USDT Address request submitted! Admin will review & approve shortly.');
      return { success: true, message: 'Submitted for verification', request: savedReq };
    } catch {
      return { success: false, message: 'Network error submitting USDT verification request.' };
    }
  };

  const reviewUsdtBindRequest = async (
    requestId: string,
    action: 'approve' | 'reject',
    rejectionReason?: string
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(apiUrl('/api/usdt-bind/review'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId,
          action,
          rejectionReason: String(rejectionReason || '').trim() || undefined
        })
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!res.ok || !data?.success) {
        return { success: false, message: data?.message || 'Review update failed' };
      }
      const updatedReq: UsdtBindRequest = data.request;
      setUsdtBindRequests((prev) => {
        const next = prev.map((r) => (r.id === updatedReq.id ? updatedReq : r));
        try {
          localStorage.setItem('ewi777_usdt_bind_requests', JSON.stringify(next));
        } catch {}
        return next;
      });
      saveUsdtBindRequestToFirebase(updatedReq).catch(() => {});
      if (action === 'approve') {
        const targetUid = updatedReq.userId;
        setAllUsers((prev) =>
          prev.map((u) => {
            if (u.id === targetUid || (updatedReq.uid && u.uid === updatedReq.uid)) {
              const nu = {
                ...u,
                boundUsdt: updatedReq.usdtAddress,
                usdtNetwork: updatedReq.network || 'TRC20',
                updatedAt: Date.now()
              };
              syncUserEverywhere(nu);
              return nu;
            }
            return u;
          })
        );
        if (userRef.current.id === targetUid || (updatedReq.uid && userRef.current.uid === updatedReq.uid)) {
          const nu = syncUserEverywhere({
            ...userRef.current,
            boundUsdt: updatedReq.usdtAddress,
            usdtNetwork: updatedReq.network || 'TRC20',
            updatedAt: Date.now()
          });
          setUser(nu);
        }
        showToast('USDT Address verified & bound to member wallet!');
      } else {
        showToast('USDT Address request rejected.');
      }
      return { success: true, message: 'Updated' };
    } catch {
      return { success: false, message: 'Network error reviewing request' };
    }
  };

  // Gmail ID Verification (accounts always start unverified until user connects @gmail.com)
  const verifyUserGmail = async (
    gmail: string
  ): Promise<{ success: boolean; message: string; user?: User }> => {
    if (!userRef.current.isLoggedIn || !userRef.current.id) {
      return { success: false, message: 'Please log in first to verify your ID.' };
    }
    const cleanEmail = String(gmail || '').trim().toLowerCase();
    if (!/^[^\s@]+@gmail\.com$/.test(cleanEmail)) {
      return { success: false, message: 'Please connect a valid @gmail.com account.' };
    }
    const verifiedAtIso = new Date().toISOString();
    let serverVerifiedUser: Partial<User> | null = null;
    try {
      const res = await fetchWithTimeout(apiUrl('/api/users/verify-gmail'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userRef.current.id,
          uid: userRef.current.uid,
          userPhone: userRef.current.phone,
          gmail: cleanEmail,
          fallbackUser: userRef.current
        })
      }, 10000);
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (res.ok && data?.success) {
        serverVerifiedUser = data.user || {};
      } else if (res.status === 400 || res.status === 409) {
        return { success: false, message: data?.message || 'Unable to verify Gmail ID.' };
      }
    } catch {
      // Static / offline fallback below persists directly to Firebase
    }

    const nextUser = syncUserEverywhere({
      ...userRef.current,
      ...(serverVerifiedUser || {}),
      gmailVerified: true,
      verifiedEmail: cleanEmail,
      gmailVerifiedAt: serverVerifiedUser?.gmailVerifiedAt || verifiedAtIso,
      updatedAt: Date.now()
    });
    updateUserInFirebase(
      nextUser.id,
      {
        gmailVerified: true,
        verifiedEmail: cleanEmail,
        gmailVerifiedAt: nextUser.gmailVerifiedAt,
        updatedAt: nextUser.updatedAt
      },
      nextUser
    ).catch(() => {});
    setUser(nextUser);
    setAllUsers((prev) => prev.map((u) => (u.id === nextUser.id ? { ...u, ...nextUser } : u)));
    showToast('ID Verified via Gmail!');
    return { success: true, message: 'Gmail verified', user: nextUser };
  };

  // Multi-currency trading switcher (USD / BDT / PKR — deducts ৳5 fee per switch)
  const switchTradeCurrency = async (
    targetCurrency: TradeCurrency
  ): Promise<{ success: boolean; message: string }> => {
    const curU = userRef.current;
    if (!curU.isLoggedIn || !curU.id) {
      showToast('Please log in first to switch trading currency.');
      return { success: false, message: 'Please log in first.' };
    }
    const current = curU.tradeCurrency || 'BDT';
    if (current === targetCurrency) {
      return { success: true, message: `Already trading in ${targetCurrency}` };
    }
    const playable = Math.max(0, +(Number(curU.balance || 0) - Math.max(0, Number(curU.lockedBalance || 0))).toFixed(2));
    if (playable < 5) {
      showToast('Minimum ৳5 balance required to switch currency!');
      return { success: false, message: 'Minimum ৳5 playable balance required to switch currency.' };
    }
    let serverData: any = null;
    try {
      const res = await fetchWithTimeout(apiUrl('/api/currency/switch'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: curU.id,
          uid: curU.uid,
          userPhone: curU.phone,
          targetCurrency
        })
      }, 8000);
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (res.ok && data?.success) {
        serverData = data;
      } else if (res.status === 400 && data?.message) {
        showToast(data.message);
        return { success: false, message: data.message };
      }
    } catch {}

    const nowMs = Date.now();
    const nextBal = serverData?.balance !== undefined ? Number(serverData.balance) : +Math.max(0, Number(curU.balance || 0) - 5).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...curU,
      ...(serverData?.user || {}),
      balance: nextBal,
      tradeCurrency: targetCurrency,
      updatedAt: nowMs
    });
    setUser(updatedUser);
    setAllUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? { ...u, ...updatedUser } : u)));
    updateUserInFirebase(
      updatedUser.id,
      { balance: nextBal, tradeCurrency: targetCurrency, updatedAt: nowMs },
      updatedUser
    ).catch(() => {});

    const tx: Transaction = serverData?.transaction || {
      id: `tx_curr_${nowMs}`,
      userId: updatedUser.id,
      type: 'other',
      title: `Currency Switch Fee (${current} → ${targetCurrency})`,
      detail: `Trading currency changed to ${targetCurrency} (৳5 fee deducted)`,
      amount: -5,
      balanceAfter: nextBal,
      time: new Date(nowMs).toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => (prev.some((t) => t.id === tx.id) ? prev : [tx, ...prev]));
    saveTransactionToFirebase(tx).catch(() => {});
    showToast(`Switched to ${targetCurrency} (৳5 fee deducted)`);
    return { success: true, message: `Switched to ${targetCurrency}` };
  };

  // Modify E-Wallet Information Self-Service Submission & Admin Review
  const submitEwalletModifyRequest = async (payload: {
    modificationCategory: string;
    oldWalletType: string;
    oldBeneficiaryName: string;
    oldWalletNo: string;
    newWalletType: string;
    newBeneficiaryName: string;
    newWalletNo: string;
    identityCardImage: string;
    oldWalletImg1: string;
    oldWalletImg2?: string;
    newWalletImg: string;
  }): Promise<{ success: boolean; message: string; request?: EwalletModifyRequest }> => {
    if (!user.isLoggedIn || !user.id) {
      return { success: false, message: 'Please log in first to modify E-Wallet information.' };
    }
    if (
      !payload.modificationCategory.trim() ||
      !payload.oldWalletType.trim() ||
      !payload.oldBeneficiaryName.trim() ||
      !payload.oldWalletNo.trim() ||
      !payload.newWalletType.trim() ||
      !payload.newBeneficiaryName.trim() ||
      !payload.newWalletNo.trim()
    ) {
      return { success: false, message: 'Please fill in all required E-Wallet fields.' };
    }
    if (!payload.identityCardImage || !payload.oldWalletImg1 || !payload.newWalletImg) {
      return {
        success: false,
        message: 'Upload Identity Card, OLD E-Wallet 1, and NEW E-Wallet photos.'
      };
    }
    try {
      const res = await fetchWithTimeout(apiUrl('/api/ewallet-modify/submit'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          uid: user.uid,
          userPhone: user.phone,
          userNickname: user.nickname,
          ...payload
        })
      }, 15000);
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!res.ok || !data?.success) {
        return { success: false, message: data?.message || 'Failed to submit E-Wallet modification request.' };
      }
      const savedReq: EwalletModifyRequest = data.request;
      setEwalletModifyRequests((prev) => {
        const next = [savedReq, ...prev.filter((r) => r.id !== savedReq.id)];
        try {
          localStorage.setItem('ewi777_ewallet_modify_requests', JSON.stringify(next));
        } catch {}
        return next;
      });
      saveEwalletModifyRequestToFirebase(savedReq).catch(() => {});
      showToast('Modify E-Wallet request submitted! Admin will verify shortly.');
      return { success: true, message: 'Submitted', request: savedReq };
    } catch {
      return { success: false, message: 'Network error submitting E-Wallet modification.' };
    }
  };

  const reviewEwalletModifyRequest = async (
    requestId: string,
    action: 'approve' | 'reject',
    rejectionReason?: string
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetchWithTimeout(apiUrl('/api/ewallet-modify/review'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({
          id: requestId,
          action,
          rejectionReason: String(rejectionReason || '').trim() || undefined
        })
      }, 12000);
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!res.ok || !data?.success) {
        return { success: false, message: data?.message || 'Failed to update E-Wallet request.' };
      }
      const updatedReq: EwalletModifyRequest = data.request;
      setEwalletModifyRequests((prev) => {
        const next = prev.map((r) => (r.id === updatedReq.id ? updatedReq : r));
        try {
          localStorage.setItem('ewi777_ewallet_modify_requests', JSON.stringify(next));
        } catch {}
        return next;
      });
      saveEwalletModifyRequestToFirebase(updatedReq).catch(() => {});
      if (action === 'approve') {
        const mappedType = /nagad/i.test(updatedReq.newWalletType)
          ? 'Nagad'
          : /rocket/i.test(updatedReq.newWalletType)
          ? 'Rocket'
          : /upay/i.test(updatedReq.newWalletType)
          ? 'Upay'
          : 'bKash';
        const normOldNo = normalizePhone(updatedReq.oldWalletNo || '') || String(updatedReq.oldWalletNo || '').replace(/\D/g, '');
        const cleanNewNo = normalizePhone(updatedReq.newWalletNo || '') || String(updatedReq.newWalletNo || '').replace(/\D/g, '') || updatedReq.newWalletNo.trim();

        if (normOldNo && normOldNo !== cleanNewNo) {
          deleteBoundWalletInFirebase(normOldNo).catch(() => {});
        }
        saveBoundWalletInFirebase({
          number: cleanNewNo,
          type: mappedType as 'bKash' | 'Nagad' | 'Rocket' | 'Upay',
          accountName: updatedReq.newBeneficiaryName,
          userId: updatedReq.userId,
          userPhone: updatedReq.userPhone || '',
          createdAt: new Date().toISOString()
        }).catch(() => {});

        const updateTargetWallets = (target: User): User => {
          if (data?.updatedUser && data.updatedUser.id === target.id) {
            return {
              ...target,
              boundWallets: Array.isArray(data.updatedUser.boundWallets)
                ? data.updatedUser.boundWallets.slice(0, 2)
                : target.boundWallets,
              boundBkash: data.updatedUser.boundBkash ?? target.boundBkash,
              boundNagad: data.updatedUser.boundNagad ?? target.boundNagad,
              updatedAt: Date.now()
            };
          }
          const curWallets = Array.isArray(target.boundWallets) ? [...target.boundWallets] : [];
          const matchIdx = curWallets.findIndex((w) => {
            const wNorm = normalizePhone(w?.number || '') || String(w?.number || '').replace(/\D/g, '');
            return Boolean(w && normOldNo && wNorm === normOldNo);
          });
          const nextEntry = {
            id: matchIdx >= 0 ? curWallets[matchIdx].id : `bw_${Date.now()}`,
            type: mappedType as 'bKash' | 'Nagad' | 'Rocket' | 'Upay',
            number: cleanNewNo,
            accountName: updatedReq.newBeneficiaryName,
            addedAt: new Date().toLocaleDateString()
          };
          if (matchIdx >= 0) curWallets[matchIdx] = nextEntry;
          else if (curWallets.length < 2) curWallets.push(nextEntry);
          else curWallets[0] = nextEntry;

          const dedupedWallets = curWallets.filter((w, idx, arr) => {
            const k = normalizePhone(w.number) || w.number;
            return arr.findIndex((x) => (normalizePhone(x.number) || x.number) === k) === idx;
          }).slice(0, 2);

          const nextBkash =
            dedupedWallets.find((w) => w.type === 'bKash')?.number ||
            (normalizePhone(target.boundBkash || '') === normOldNo ? '' : target.boundBkash);
          const nextNagad =
            dedupedWallets.find((w) => w.type === 'Nagad')?.number ||
            (normalizePhone(target.boundNagad || '') === normOldNo ? '' : target.boundNagad);

          return {
            ...target,
            boundWallets: dedupedWallets,
            boundBkash: nextBkash,
            boundNagad: nextNagad,
            updatedAt: Date.now()
          };
        };
        setAllUsers((prev) =>
          prev.map((u) => {
            if (u.id === updatedReq.userId || (updatedReq.uid && u.uid === updatedReq.uid)) {
              const nu = updateTargetWallets(u);
              syncUserEverywhere(nu);
              return nu;
            }
            return u;
          })
        );
        if (
          userRef.current.id === updatedReq.userId ||
          (updatedReq.uid && userRef.current.uid === updatedReq.uid)
        ) {
          const nu = syncUserEverywhere(updateTargetWallets(userRef.current));
          setUser(nu);
        }
        syncServerDataNow().catch(() => {});
        showToast('E-Wallet modification approved & wallet updated!');
      } else {
        showToast('E-Wallet modification rejected.');
      }
      return { success: true, message: 'Updated' };
    } catch {
      return { success: false, message: 'Network error reviewing E-Wallet request.' };
    }
  };

  // Full Admin Reset of All Member Accounts & Member Collections
  const resetAllMembers = async (): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetchWithTimeout(apiUrl('/api/admin/reset-all-members'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ confirm: 'RESET' })
      }, 10000);
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!res.ok || !data?.success) {
        return { success: false, message: data?.message || 'Failed to reset all members' };
      }
      const newEpoch = Number(data.membersResetEpoch || Date.now());
      try {
        localStorage.setItem('ewi777_members_reset_epoch', String(newEpoch));
      } catch {}
      setAllUsers((prev) => prev.filter((u) => u.role === 'ADMIN'));
      setDepositRequests([]);
      setWithdrawRequests([]);
      setTransactions([]);
      setReferrals([]);
      setNotifications([]);
      setSupportMessages([]);
      setSupportTickets([]);
      setUsdtBindRequests([]);
      setEwalletModifyRequests([]);
      setGlobalWingoBets([]);
      setGlobalLotteryBets([]);
      setSportsBets([]);
      setAdminSettings((prev) => {
        const next = { ...prev, membersResetEpoch: newEpoch };
        adminSettingsRef.current = next;
        saveAppSettingsToFirebase(next).catch(() => {});
        return next;
      });
      showToast('All member accounts and member records have been wiped cleanly.');
      return { success: true, message: 'All members reset successfully' };
    } catch {
      return { success: false, message: 'Network error resetting members' };
    }
  };

  const sportsMatches: SportsMatch[] =
    Array.isArray(adminSettings.sportsMatches) && adminSettings.sportsMatches.length > 0
      ? adminSettings.sportsMatches
      : INITIAL_ADMIN_SETTINGS.sportsMatches || [];

  // Automatic Sports Team Bet Settlement whenever Admin marks a match winner
  useEffect(() => {
    const uidNow = userRef.current?.id;
    if (!uidNow || !sportsBets.length || !sportsMatches.length) return;
    const matchMap = new Map<string, SportsMatch>(sportsMatches.map((m) => [m.id, m]));
    let totalCredit = 0;
    const newlySettled: SportsBet[] = [];
    const wonSummaries: string[] = [];

    const nextList = sportsBets.map((bet) => {
      if (bet.userId !== uidNow || bet.status !== 'pending') return bet;
      if (settledSportsBetIdsRef.current.has(bet.id)) return bet;
      const m = matchMap.get(bet.matchId);
      if (!m || m.status !== 'finished' || (m.winner !== 'teamA' && m.winner !== 'teamB')) return bet;

      settledSportsBetIdsRef.current.add(bet.id);
      const isWinner = bet.selectedTeam === m.winner;
      const winAmount = isWinner ? +((Number(bet.amount) || 0) * (Number(bet.odds) || 1.9)).toFixed(2) : 0;
      const updatedBet: SportsBet = {
        ...bet,
        status: isWinner ? 'won' : 'lost',
        winAmount
      };
      newlySettled.push(updatedBet);
      if (isWinner && winAmount > 0) {
        totalCredit = +(totalCredit + winAmount).toFixed(2);
        wonSummaries.push(`${bet.teamName} (+৳${winAmount.toFixed(2)})`);
      }
      return updatedBet;
    });

    if (newlySettled.length === 0) return;

    setSportsBets(nextList);
    safeLocalStorageSet('ewi777_sports_bets', JSON.stringify(nextList));
    newlySettled.forEach((sb) => saveSportsBetToFirebase(sb).catch(() => {}));

    if (totalCredit > 0) {
      const nextBal = +(Number(userRef.current.balance || 0) + totalCredit).toFixed(2);
      const updatedUser = syncUserEverywhere({
        ...userRef.current,
        balance: nextBal,
        turnoverCompleted: (userRef.current.turnoverCompleted || 0) + totalCredit
      });
      setUser(updatedUser);

      const tx: Transaction = {
        id: `tx_${Date.now()}_spw`,
        userId: uidNow,
        type: 'sports_win',
        title: 'Live Sports Team Win!',
        detail: `${wonSummaries.join(', ')} • Auto Credited`,
        amount: totalCredit,
        balanceAfter: nextBal,
        time: new Date().toLocaleString(),
        status: 'success'
      };
      setTransactions((prev) => [tx, ...prev]);
      saveTransactionToFirebase(tx).catch(() => {});
      confetti({ particleCount: 85, spread: 70 });
    }
  }, [sportsMatches, sportsBets, user.id]);

  const placeSportsBet = async (
    matchId: string,
    selectedTeam: 'teamA' | 'teamB',
    amount: number
  ): Promise<{ success: boolean; message: string }> => {
    if (!user.isLoggedIn || !user.id) {
      return { success: false, message: 'Please log in first to place a sports bet.' };
    }
    if (user.isLocked) {
      return { success: false, message: user.lockReason || 'Account is security locked.' };
    }
    void reportPlaySession('sports');
    const cleanAmt = +Number(amount || 0).toFixed(2);
    if (cleanAmt < 10 || cleanAmt > 50000) {
      return { success: false, message: 'Bet amount must be between ৳10 and ৳50,000.' };
    }
    const lockedAmt = Math.max(0, Number(user.lockedBalance || 0));
    const playable = Math.max(0, +(Number(user.balance || 0) - lockedAmt).toFixed(2));
    if (playable < cleanAmt) {
      return {
        success: false,
        message: lockedAmt > 0
          ? 'Holding balance cannot be wagered until released by Admin!'
          : 'Insufficient playable balance.'
      };
    }
    const match = sportsMatches.find((m) => m.id === matchId);
    if (!match) {
      return { success: false, message: 'Match not found.' };
    }
    if (match.status === 'finished') {
      return { success: false, message: 'Betting is closed — match already finished.' };
    }
    const odds = selectedTeam === 'teamA' ? Number(match.teamAOdds) : Number(match.teamBOdds);
    const teamName = selectedTeam === 'teamA' ? match.teamA : match.teamB;
    const nowMs = Date.now();
    const newBal = +(Number(user.balance || 0) - cleanAmt).toFixed(2);
    const updatedUser = syncUserEverywhere({
      ...user,
      balance: newBal,
      exp: user.exp + cleanAmt,
      turnoverCompleted: (user.turnoverCompleted || 0) + cleanAmt
    });
    setUser(updatedUser);

    const bet: SportsBet = {
      id: `sb_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
      userId: user.id,
      matchId: match.id,
      sport: match.sport,
      matchTitle: `${match.teamA} vs ${match.teamB}`,
      selectedTeam,
      teamName,
      odds: +odds.toFixed(2),
      amount: cleanAmt,
      potentialWin: +(cleanAmt * odds).toFixed(2),
      status: 'pending',
      time: new Date(nowMs).toLocaleTimeString('en-US', { hour12: false }),
      createdAtMs: nowMs
    };

    setSportsBets((prev) => {
      const next = [bet, ...prev].slice(0, 150);
      safeLocalStorageSet('ewi777_sports_bets', JSON.stringify(next));
      return next;
    });

    const tx: Transaction = {
      id: `tx_${nowMs}_spb`,
      userId: user.id,
      type: 'sports_bet',
      title: `${match.sport === 'cricket' ? 'Cricket' : 'Football'}: ${teamName}`,
      detail: `${match.teamA} vs ${match.teamB} @ ${odds.toFixed(2)}x`,
      amount: -cleanAmt,
      balanceAfter: newBal,
      time: new Date(nowMs).toLocaleString(),
      status: 'success'
    };
    setTransactions((prev) => [tx, ...prev]);
    saveTransactionToFirebase(tx).catch(() => {});
    saveSportsBetToFirebase(bet).catch(() => {});

    fetch(apiUrl('/api/sports/bet'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bet)
    }).catch(() => {});

    return { success: true, message: `Bet placed on ${teamName} @ ${odds.toFixed(2)}x!` };
  };

  const upsertSportsMatch = async (
    matchInput: Partial<SportsMatch> & { sport: 'cricket' | 'football'; teamA: string; teamB: string }
  ): Promise<void> => {
    const nowMs = Date.now();
    const cleanMatch: SportsMatch = {
      id: String(matchInput.id || `sp_${nowMs}_${Math.random().toString(36).slice(2, 6)}`),
      sport: matchInput.sport === 'football' ? 'football' : 'cricket',
      league: String(matchInput.league || (matchInput.sport === 'football' ? 'Live Football' : 'Live Cricket')).trim(),
      teamA: String(matchInput.teamA).trim(),
      teamB: String(matchInput.teamB).trim(),
      teamAOdds: Math.max(1.05, Number(matchInput.teamAOdds) || 1.85),
      teamBOdds: Math.max(1.05, Number(matchInput.teamBOdds) || 1.95),
      scoreA: String(matchInput.scoreA || ''),
      scoreB: String(matchInput.scoreB || ''),
      statusText: String(matchInput.statusText || 'Live Match'),
      status: matchInput.status === 'finished' ? 'finished' : matchInput.status === 'upcoming' ? 'upcoming' : 'live',
      ...(matchInput.winner === 'teamA' || matchInput.winner === 'teamB' ? { winner: matchInput.winner } : {}),
      startTime: String(matchInput.startTime || 'Live Now'),
      updatedAt: nowMs
    };
    const existing = sportsMatches;
    const idx = existing.findIndex((m) => m.id === cleanMatch.id);
    const nextMatches = idx >= 0 ? existing.map((m, i) => (i === idx ? cleanMatch : m)) : [cleanMatch, ...existing];
    updateAdminSettings({ sportsMatches: nextMatches });
    fetch(apiUrl('/api/sports/upsert-match'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ match: cleanMatch })
    }).catch(() => {});
  };

  const settleSportsMatch = async (matchId: string, winner: 'teamA' | 'teamB'): Promise<void> => {
    const nowMs = Date.now();
    const nextMatches = sportsMatches.map((m) => {
      if (m.id !== matchId) return m;
      const winTeam = winner === 'teamA' ? m.teamA : m.teamB;
      return { ...m, status: 'finished' as const, winner, statusText: `${winTeam} Won`, updatedAt: nowMs };
    });
    updateAdminSettings({ sportsMatches: nextMatches });
    fetch(apiUrl('/api/sports/settle'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId, winner })
    }).catch(() => {});
  };

  const currentPeriod = wingoMarkets[activeWingoMode].period;
  const timeRemaining = wingoMarkets[activeWingoMode].timeRemaining;
  const historyResults = wingoMarkets[activeWingoMode].history;

  const userNotifications = user.id
    ? notifications.filter((n) => n.userId === user.id || n.userId === 'ALL')
    : [];
  const unreadNotificationsCount = userNotifications.filter((n) => !n.read).length;

  return (
    <AppContext.Provider
      value={{
        user,
        allUsers,
        referrals,
        transactions,
        depositRequests,
        withdrawRequests,
        bets,
        globalWingoBets,
        globalLotteryBets,
        aviatorBets,
        syncServerDataNow,
        applyServerUserUpdate,
        historyResults,
        activeWingoMode,
        setActiveWingoMode,
        wingoMarkets,
        wingoResultPopup,
        clearWingoResultPopup,
        currentPeriod,
        timeRemaining,
        binaryBets,
        candles,
        binaryMarkets,
        binaryCandleSecRemaining,
        serverClockOffsetMs,
        attendance,
        adminSettings,
        language,
        theme,
        setTheme,
        toggleTheme,
        toastMessage,
        activeTab,
        isNavigating,
        isAdminLoggedIn,
        invitationParam,
        binaryPrice,
        showInstallModal,
        setShowInstallModal,
        notifications: userNotifications,
        unreadNotificationsCount,
        isNotificationOpen,
        setIsNotificationOpen,
        markNotificationsRead,
        clearNotifications,
        syncWingoFromApi,
        wingoApiStatus,
        wingoLastSyncTime,
        supportMessages,
        supportTickets,
        sendSupportMessage,
        submitSupportTicket,
        updateSupportTicketStatus,
        historyFilterTab,
        setHistoryFilterTab,
        firstDepositModalOpen,
        setFirstDepositModalOpen,
        claimExtraFirstDepositBonus,
        k3Bets,
        placeK3Bet,
        settleK3Round,
        d5Bets,
        placeD5Bet,
        settleD5Round,
        ewiWingoBets,
        placeEwiWingoBet,
        settleEwiWingoRound,
        popLotteryQueue,
        setActiveTab,
        goBack,
        setLanguage,
        showToast,
        login,
        register,
        logout,
        adminLogin,
        verifyAdmin2FA,
        adminLogout,
        visitorIpInfo,
        banIpGlobally,
        unbanIpGlobally,
        kickAdminSession,
        ludoBets,
        placeLudoBet,
        settleLudoMatch,
        claimBettingRebate,
        sportsMatches,
        sportsBets,
        placeSportsBet,
        upsertSportsMatch,
        settleSportsMatch,
        adminAccessLogs,
        logAdminAccessEntry,
        heartbeatAdminAccess,
        updateAdminSettings,
        updateNickname,
        changeLoginPassword,
        updateUserAvatar,
        bindWallet,
        bindUsdtAddress,
        usdtBindRequests,
        submitUsdtBindRequest,
        reviewUsdtBindRequest,
        verifyUserGmail,
        switchTradeCurrency,
        ewalletModifyRequests,
        submitEwalletModifyRequest,
        reviewEwalletModifyRequest,
        resetAllMembers,
        submitDepositRequest,
        initiateEwiPayDeposit,
        initiateChannelDeposit,
        verifyChannelDeposit,
        syncEwiPayTransactions,
        approveDeposit,
        markDepositProcessing,
        rejectDeposit,
        claimDepositBonus,
        claimVipReward,
        withdraw,
        transferSafe,
        claimGiftCode,
        claimAttendanceReward,
        placeBet,
        placeEnergyBoostBatch,
        placeBinaryTrade,
        placeAviatorBet,
        cashOutAviatorBet,
        loseAviatorBet,
        crashPoolStates,
        placeCrashBet,
        cancelCrashBet,
        cashOutCrashBet,
        claimWinGoStreakBonus,
        claimWinGoSixStepRefund,
        placeMinesBet,
        cashOutMinesWin,
        incrementMinesRoundSeq,
        coinFlipBets,
        placeCoinFlipBet,
        settleCoinFlipRound,
        marketPools,
        recordMarketPoolBet,
        claimAgentSalary,
        claimActivityAward,
        getInviteLink,
        copyInviteLink,
        copyInviteCode,
        setUserTurnover,
        toggleUserBan,
        toggleUserLock,
        refreshUserLockStatus,
        reportPlaySession,
        adminModifyUserBalance,
        holdUserBalance,
        releaseLockedBalance,
        adminUpdateUserRole,
        adminToggleUserMentor,
        adminDeleteUser,
        adminSendUserNotice,
        updateWithdrawStatus,
        urgeWithdrawOrder,
        adjustRejectedWithdrawBalance,
        sendBroadcastNotice,
        deleteBroadcastNotice,
        requestPasswordRecovery,
        banNotice,
        clearBanNotice,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
