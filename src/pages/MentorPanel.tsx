import React, { useEffect, useMemo, useState } from 'react';
import { useApp, canUserAccessMentorPanel } from '../context/AppContext';
import { apiUrl } from '../utils/phoneAndApi';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import { Ewi777Logo } from '../components/BrandLogos';
import {
  ArrowLeft,
  ArrowUpCircle,
  BarChart3,
  Bell,
  Gift,
  Image as ImageIcon,
  Lock,
  LogOut,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Unlock,
  UserCheck,
  Users
} from 'lucide-react';

type MentorTab =
  | 'support'
  | 'withdraws'
  | 'giftcodes'
  | 'stats'
  | 'notices'
  | 'users';

interface MentorProfile {
  id: string;
  userId?: string;
  name: string;
  username: string;
  giftCodeBudget: number;
  giftCodeSpent: number;
}

interface MentorUserRow {
  id: string;
  uid: string;
  nickname: string;
  phone: string;
  balance?: number;
  lockedBalance?: number;
  totalDeposited?: number;
  totalWithdrawn?: number;
  registeredIp: string;
  lastIp: string;
  deviceName: string;
  isVpn: boolean;
  vpnReason?: string;
  ipCountry?: string;
  ipIsp?: string;
  sameIpCount: number;
  sameIpUids?: string[];
  hasHoldingBalance: boolean;
  turnoverRequired: number;
  turnoverCompleted: number;
  l1Depositors?: number;
  l2Depositors?: number;
  l3Depositors?: number;
  totalDepositors?: number;
  l1Deposit?: number;
  l2Deposit?: number;
  l3Deposit?: number;
  totalTeamDeposit?: number;
  allLevels25Ok?: boolean;
  teamDirty?: boolean;
  inviteCode?: string;
  referredBy?: string;
  createdAt?: string;
  lastLogin?: string;
  isBanned?: boolean;
}

interface MentorWithdrawRow {
  id: string;
  orderId: string;
  userId: string;
  userName: string;
  userPhone: string;
  amount?: number;
  usdAmount?: number;
  method: string;
  number: string;
  status: 'pending' | 'processing' | 'completed' | 'rejected';
  time: string;
  adminNote?: string;
  rejectionReason?: string;
}

import { SupportCategory } from '../types';

interface MentorSupportMsg {
  id: string;
  userId: string;
  userUid?: string;
  userNickname?: string;
  userPhone?: string;
  sender: 'user' | 'admin';
  channel?: 'support' | 'agent_line' | 'mentor_chat';
  repliedByRole?: 'admin' | 'mentor';
  repliedByName?: string;
  text: string;
  imageUrl?: string;
  category?: SupportCategory;
  time: string;
  timestamp: number;
}

const MENTOR_CAT_META: Record<SupportCategory, { label: string; cls: string }> = {
  salary: { label: 'Salary', cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  deposit_problem: { label: 'Deposit', cls: 'bg-violet-500/20 text-violet-400 border-violet-500/28' },
  withdraw_problem: { label: 'Withdraw', cls: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  usdt_kyc: { label: 'USDT/KYC', cls: 'bg-violet-500/20 text-violet-300 border-violet-500/28' },
  account_password: { label: 'Account', cls: 'bg-rose-500/20 text-rose-400 border-rose-500/30' },
  general: { label: 'General', cls: 'bg-[#16161F] text-zinc-300 border-white/[0.09]' }
};

function inferMentorSupportCat(m: { category?: SupportCategory; text?: string }): SupportCategory {
  if (m.category && MENTOR_CAT_META[m.category]) return m.category;
  const s = (m.text || '').toLowerCase();
  if (/(salary|বেতন|স্যালারি|commission|refer|agent|টিম)/i.test(s)) return 'salary';
  if (/(deposit|trx|txid|bkash|nagad|রিচার্জ|ডিপোজিট)/i.test(s)) return 'deposit_problem';
  if (/(withdraw|payout|উইথড্র|টাকা আসে)/i.test(s)) return 'withdraw_problem';
  if (/(usdt|binance|trc20|kyc|nid)/i.test(s)) return 'usdt_kyc';
  if (/(password|login|otp|পাসওয়ার্ড)/i.test(s)) return 'account_password';
  return 'general';
}

const SESSION_KEY = 'ewi777_mentor_session';

export const MentorPanel: React.FC = () => {
  const { user, isAdminLoggedIn, adminSettings, showToast, setActiveTab } = useApp();
  const hasMentorAccess = canUserAccessMentorPanel(user) || isAdminLoggedIn;
  const expectedMentorId =
    user.id && canUserAccessMentorPanel(user)
      ? `usr_mnt_${user.id}`
      : isAdminLoggedIn
      ? 'usr_mnt_ADMIN001'
      : '';

  const [mentorSession, setMentorSession] = useState<{
    mentorId: string;
    token: string;
    mentor: MentorProfile;
  } | null>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.mentorId ? parsed : null;
    } catch {
      return null;
    }
  });

  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard Data State
  const [activeTab, setTab] = useState<MentorTab>('support');
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [countsOnly, setCountsOnly] = useState({
    todayRegistrationsCount: 0,
    binaryDepositorsCount: 0,
    bkashNagadDepositorsCount: 0
  });
  const [users, setUsers] = useState<MentorUserRow[]>([]);
  const [withdraws, setWithdraws] = useState<MentorWithdrawRow[]>([]);
  const [supportMessages, setSupportMessages] = useState<MentorSupportMsg[]>([]);
  const [myGiftCodes, setMyGiftCodes] = useState<any[]>([]);

  // 1. Support Chat State
  const [selectedChatUserId, setSelectedChatUserId] = useState('');
  const [supportCategoryFilter, setSupportCategoryFilter] = useState<'all' | SupportCategory>('all');
  const [supportChannelFilter, setSupportChannelFilter] = useState<'all' | 'mentor_chat' | 'support'>('all');
  const [replyText, setReplyText] = useState('');
  const [isSendingPhoto, setIsSendingPhoto] = useState(false);

  // 2. Withdrawals Filter & Reject Note State
  const [wdFilter, setWdFilter] = useState<'pending' | 'processing' | 'all'>('pending');
  const [wdNoteDrafts, setWdNoteDrafts] = useState<Record<string, string>>({});

  // 3. Gift Code Generator State
  const [giftCodeInput, setGiftCodeInput] = useState('');
  const [giftAmtInput, setGiftAmtInput] = useState('50');
  const [giftMaxClaims, setGiftMaxClaims] = useState('1');
  const [giftTurnoverInput, setGiftTurnoverInput] = useState('50');
  const [giftTargetUid, setGiftTargetUid] = useState('');
  const [giftReason, setGiftReason] = useState('Mentor Support Reward');

  // 5. Notices State
  const [noticeTargetUid, setNoticeTargetUid] = useState('ALL');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');

  // 6. Users Search + Turnover Edit State
  const [userSearch, setUserSearch] = useState('');
  const [turnoverDrafts, setTurnoverDrafts] = useState<Record<string, string>>({});

  const handleMentorLogout = (reason?: string, navigateOut = false) => {
    setMentorSession(null);
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {}
    if (reason) setLoginError(reason);
    if (navigateOut) {
      setActiveTab(user?.isLoggedIn ? 'account' : 'login', user?.isLoggedIn ? '#/account' : '#/login');
    }
  };

  const fetchMentorData = async (silent = false) => {
    if (!mentorSession || !hasMentorAccess) return;
    if (!silent) setIsLoadingData(true);
    try {
      const res = await fetch(apiUrl('/api/mentor/data'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mentorId: mentorSession.mentorId,
          token: mentorSession.token
        })
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401 || res.status === 403) {
        handleMentorLogout(data?.message || 'Mentor session expired or access revoked.');
        return;
      }
      if (res.ok && data?.success) {
        if (data.mentor) {
          const nextSess = { ...mentorSession, mentor: data.mentor };
          setMentorSession(nextSess);
          try {
            sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextSess));
          } catch {}
        }
        if (data.countsOnly) setCountsOnly(data.countsOnly);
        if (Array.isArray(data.users)) setUsers(data.users);
        if (Array.isArray(data.withdraws)) setWithdraws(data.withdraws);
        if (Array.isArray(data.supportMessages)) setSupportMessages(data.supportMessages);
        if (Array.isArray(data.giftCodes)) setMyGiftCodes(data.giftCodes);
      }
    } catch {
      if (!silent) showToast('Failed to sync Mentor Portal');
    } finally {
      if (!silent) setIsLoadingData(false);
    }
  };

  useEffect(() => {
    if (!mentorSession) return;
    fetchMentorData(false);
    const iv = window.setInterval(() => fetchMentorData(true), 2500);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mentorSession?.mentorId, mentorSession?.token]);

  const callMentorAction = async (op: string, payload: Record<string, any>) => {
    if (!mentorSession || !hasMentorAccess) return null;
    try {
      const res = await fetch(apiUrl('/api/mentor/action'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mentorId: mentorSession.mentorId,
          token: mentorSession.token,
          op,
          ...payload
        })
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401 || res.status === 403) {
        showToast(data?.message || 'Mentor access revoked or session expired');
        if (res.status === 401) handleMentorLogout(data?.message);
        return null;
      }
      if (!res.ok || !data?.success) {
        showToast(data?.message || 'Action failed');
        return null;
      }
      return data;
    } catch {
      showToast('Server connection failed');
      return null;
    }
  };

  const handleAssignedUserEnter = async () => {
    const canAdminFallback = isAdminLoggedIn && !user.id;
    if (!hasMentorAccess || (!user.id && !canAdminFallback) || isLoggingIn) return;
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      let adminToken = '';
      let adminSid = '';
      let adminPhone = '';
      try {
        adminToken = sessionStorage.getItem('ewi777_admin_token') || localStorage.getItem('ewi777_admin_token') || '';
        adminSid = sessionStorage.getItem('ewi777_admin_session_id') || localStorage.getItem('ewi777_admin_session_id') || '';
        adminPhone = sessionStorage.getItem('ewi777_admin_phone') || localStorage.getItem('ewi777_admin_phone') || '';
      } catch {}
      const res = await fetch(apiUrl('/api/mentor/login'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(isAdminLoggedIn && adminToken ? { 'x-admin-session': adminToken, Authorization: `Bearer ${adminToken}` } : {}),
          ...(isAdminLoggedIn && adminSid ? { 'x-admin-session-id': adminSid } : {}),
          ...(isAdminLoggedIn && adminPhone ? { 'x-admin-phone': adminPhone } : {})
        },
        body: JSON.stringify({
          userId: user.id || (isAdminLoggedIn ? 'ADMIN001' : ''),
          userUid: user.uid || (isAdminLoggedIn ? 'ADMIN001' : ''),
          userPhone: user.phone || (isAdminLoggedIn ? '0199' : ''),
          adminPortalOpen: isAdminLoggedIn
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.token || !data.mentor) {
        setLoginError(data?.message || 'Mentor authorization could not be verified.');
        return;
      }
      const nextSess = {
        mentorId: data.mentor.id,
        token: data.token,
        mentor: data.mentor
      };
      setMentorSession(nextSess);
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextSess));
      } catch {}
    } catch {
      setLoginError('Unable to reach Mentor server.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  useEffect(() => {
    if (!hasMentorAccess) {
      if (mentorSession) {
        setMentorSession(null);
      }
      try {
        sessionStorage.removeItem(SESSION_KEY);
      } catch {}
      return;
    }
    if (mentorSession && expectedMentorId && mentorSession.mentorId !== expectedMentorId) {
      setMentorSession(null);
      try {
        sessionStorage.removeItem(SESSION_KEY);
      } catch {}
      return;
    }
    if (!mentorSession && !isLoggingIn) {
      handleAssignedUserEnter();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMentorAccess, expectedMentorId, mentorSession?.mentorId]);

  // Support Threads Derived
  const supportThreads = useMemo(() => {
    const map = new Map<
      string,
      {
        userId: string;
        userUid: string;
        userNickname: string;
        userPhone: string;
        lastMessage: string;
        lastTimestamp: number;
        hasUnanswered: boolean;
        category: SupportCategory;
        latestChannel: 'support' | 'agent_line' | 'mentor_chat';
        hasMentorChat: boolean;
      }
    >();
    supportMessages.forEach((m) => {
      if (!m.userId) return;
      const prev = map.get(m.userId);
      const isUserMsg = m.sender === 'user';
      const inferred = inferMentorSupportCat(m);
      const msgCh: 'support' | 'agent_line' | 'mentor_chat' =
        m.channel === 'mentor_chat'
          ? 'mentor_chat'
          : m.channel === 'agent_line'
          ? 'agent_line'
          : 'support';
      const cat: SupportCategory =
        isUserMsg && inferred !== 'general'
          ? inferred
          : prev?.category && prev.category !== 'general'
          ? prev.category
          : inferred;
      if (!prev || Number(m.timestamp || 0) >= prev.lastTimestamp) {
        map.set(m.userId, {
          userId: m.userId,
          userUid: m.userUid || prev?.userUid || '',
          userNickname: m.userNickname || prev?.userNickname || 'Member',
          userPhone: m.userPhone || prev?.userPhone || '',
          lastMessage: m.text || (m.imageUrl ? '[Image]' : ''),
          lastTimestamp: Number(m.timestamp || 0),
          hasUnanswered: isUserMsg,
          category: cat,
          latestChannel: msgCh,
          hasMentorChat: Boolean(prev?.hasMentorChat || msgCh === 'mentor_chat')
        });
      } else {
        if (isUserMsg && inferred !== 'general') prev.category = inferred;
        if (msgCh === 'mentor_chat') prev.hasMentorChat = true;
      }
    });
    return Array.from(map.values()).sort((a, b) => b.lastTimestamp - a.lastTimestamp);
  }, [supportMessages]);

  const filteredWithdraws = useMemo(
    () =>
      withdraws.filter((w) => {
        if (wdFilter === 'all') return true;
        return w.status === wdFilter;
      }),
    [withdraws, wdFilter]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.uid || '').toLowerCase().includes(q) ||
        (u.nickname || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.lastIp || '').toLowerCase().includes(q) ||
        (u.registeredIp || '').toLowerCase().includes(q) ||
        (u.deviceName || '').toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  // =================== STRICT PER-ID ACCESS GATE (NO IP / NO BACKDOOR) ===================
  if (!hasMentorAccess) {
    return (
      <div className="min-h-screen bg-[#050507] text-zinc-100 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md bg-[#0D0D12] rounded-3xl p-6 shadow-sm border border-white/[0.09] space-y-5 text-center">
          <div className="inline-flex mx-auto">
            <Ewi777Logo height={44} logoUrl={adminSettings.appLogoUrl} />
          </div>
          <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
            <Lock className="w-6.5 h-6.5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-black text-lg tracking-tight text-zinc-100">
              MENTOR ACCESS RESTRICTED
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Mentor Panel can only be opened directly inside an authorized Mentor account. Please sign in with an ID granted Mentor access by the Admin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (user?.isLoggedIn) {
                setActiveTab('account', '#/account');
              } else {
                setActiveTab('login', '#/login');
              }
            }}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#13131C] to-[#21173D] text-white font-black text-xs shadow-sm active:scale-95 transition-all"
          >
            {user?.isLoggedIn ? 'Return to Account' : 'Go to Login'}
          </button>
        </div>
      </div>
    );
  }

  if (!mentorSession || (expectedMentorId && mentorSession.mentorId !== expectedMentorId)) {
    return (
      <div className="min-h-screen bg-[#050507] text-zinc-100 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md bg-[#0D0D12] rounded-3xl p-6 shadow-sm border border-violet-500/20 space-y-5 text-center">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                isAdminLoggedIn && !user?.isLoggedIn
                  ? setActiveTab('admin', '#/admin-ewi777-panel-009')
                  : setActiveTab('account', '#/account')
              }
              className="p-2 rounded-xl bg-[#16161F] text-zinc-400 hover:text-slate-900"
              aria-label="Back to Account"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-500/12 border border-violet-500/28">
              <ShieldCheck className="w-3.5 h-3.5 text-violet-400" />
              <span className="text-[11px] font-bold text-violet-400">Authorized ID</span>
            </div>
          </div>

          <div className="inline-flex mx-auto">
            <Ewi777Logo height={44} logoUrl={adminSettings.appLogoUrl} />
          </div>
          <div className="space-y-1">
            <h1 className="font-black text-lg tracking-tight text-zinc-100">MENTOR PORTAL</h1>
            <p className="text-xs text-zinc-400">
              Signed in as {user.nickname || user.uid || user.phone}
            </p>
          </div>

          {loginError && (
            <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs font-bold text-rose-400">
              {loginError}
            </div>
          )}

          <button
            type="button"
            onClick={handleAssignedUserEnter}
            disabled={isLoggingIn}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white font-black text-sm shadow-sm disabled:opacity-60"
          >
            {isLoggingIn ? 'Opening Mentor Portal...' : `Open Mentor Panel (${user.nickname || user.uid})`}
          </button>
        </div>
      </div>
    );
  }

  const remainingBudget = Math.max(
    0,
    +(Number(mentorSession.mentor.giftCodeBudget || 0) - Number(mentorSession.mentor.giftCodeSpent || 0)).toFixed(2)
  );

  const navTabs: Array<{ id: MentorTab; label: string; icon: React.ReactNode }> = [
    { id: 'support', label: 'Support Chat', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'withdraws', label: 'Withdrawals Queue', icon: <ArrowUpCircle className="w-4 h-4" /> },
    { id: 'giftcodes', label: 'Gift Codes', icon: <Gift className="w-4 h-4" /> },
    { id: 'stats', label: 'Daily Counts', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'notices', label: 'Notices', icon: <Bell className="w-4 h-4" /> },
    { id: 'users', label: 'Users List', icon: <Users className="w-4 h-4" /> }
  ];

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-12">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0D0D12] border-b border-white/[0.09] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Ewi777Logo height={36} logoUrl={adminSettings.appLogoUrl} />
          <div>
            <div className="text-xs font-black text-zinc-100 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-violet-300" />
              <span>MENTOR: {mentorSession.mentor.name}</span>
            </div>
            <div className="text-[10px] font-mono text-zinc-400">
              UID: {user.uid || mentorSession.mentor.username} • Authorized Mentor Account
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchMentorData(false)}
            className="px-3 py-1.5 rounded-xl bg-[#16161F] hover:bg-white/[0.12] text-zinc-300 text-xs font-bold flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
          <button
            type="button"
            onClick={() => handleMentorLogout(undefined, true)}
            className="px-3 py-1.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-400 text-xs font-black flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4 space-y-4">
        {/* 7 Permitted Navigation Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {navTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-shrink-0 px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all ${
                activeTab === t.id
                  ? 'bg-gradient-to-r from-[#13131C] to-[#21173D] text-white border-transparent shadow-xs'
                  : 'bg-[#0D0D12] border-white/[0.09] text-zinc-400 hover:bg-white/[0.06]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* 1. SUPPORT CHAT */}
        {activeTab === 'support' && (() => {
          const filteredThreads = supportThreads.filter((th) => {
            if (supportCategoryFilter !== 'all' && th.category !== supportCategoryFilter) return false;
            if (supportChannelFilter === 'mentor_chat' && !th.hasMentorChat) return false;
            if (supportChannelFilter === 'support' && th.latestChannel === 'mentor_chat') return false;
            return true;
          });
          return (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4 bg-[#0D0D12] border border-white/[0.09] rounded-2xl p-3 space-y-2 max-h-[580px] overflow-y-auto">
              <div className="text-xs font-black text-violet-300 px-2 pb-2 border-b border-white/[0.09]">
                USER THREADS ({filteredThreads.length})
              </div>
              <div className="flex flex-wrap gap-1 px-1">
                {(
                  [
                    { id: 'all' as const, label: `All (${supportThreads.length})` },
                    {
                      id: 'mentor_chat' as const,
                      label: `Mentor Chat (${supportThreads.filter((x) => x.hasMentorChat).length})`
                    },
                    {
                      id: 'support' as const,
                      label: `Live Chat (${supportThreads.filter((x) => x.latestChannel !== 'mentor_chat').length})`
                    }
                  ]
                ).map((chBtn) => (
                  <button
                    key={chBtn.id}
                    type="button"
                    onClick={() => setSupportChannelFilter(chBtn.id)}
                    className={`px-2 py-0.5 rounded-full text-[9px] font-black border transition-all ${
                      supportChannelFilter === chBtn.id
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-[#111117] text-zinc-400 border-white/[0.09] hover:bg-white/[0.09]'
                    }`}
                  >
                    {chBtn.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1 px-1 pb-1">
                {(['all', 'salary', 'deposit_problem', 'withdraw_problem', 'usdt_kyc', 'account_password', 'general'] as const).map(
                  (catKey) => {
                    const count =
                      catKey === 'all'
                        ? supportThreads.length
                        : supportThreads.filter((x) => x.category === catKey).length;
                    const label = catKey === 'all' ? 'All' : MENTOR_CAT_META[catKey].label;
                    return (
                      <button
                        key={catKey}
                        type="button"
                        onClick={() => setSupportCategoryFilter(catKey)}
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black border transition-all ${
                          supportCategoryFilter === catKey
                            ? 'bg-[#13131C] text-white border-[#13131C]'
                            : 'bg-[#111117] text-zinc-400 border-white/[0.09] hover:bg-white/[0.09]'
                        }`}
                      >
                        {label} ({count})
                      </button>
                    );
                  }
                )}
              </div>
              {filteredThreads.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-400">No support chats in this category.</div>
              ) : (
                filteredThreads.map((th) => {
                  const badge = MENTOR_CAT_META[th.category];
                  return (
                    <button
                      key={th.userId}
                      type="button"
                      onClick={() => setSelectedChatUserId(th.userId)}
                      className={`w-full p-2.5 rounded-xl border text-left transition-all ${
                        selectedChatUserId === th.userId
                          ? 'bg-violet-500/12 border-cyan-300'
                          : 'bg-[#111117] border-white/[0.09]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-black text-zinc-100 truncate">{th.userNickname}</span>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {th.hasMentorChat && (
                            <span className="px-1.5 py-0.2 rounded-full border border-violet-500/28 bg-violet-500/12 text-violet-400 text-[8px] font-black uppercase">
                              Mentor Chat
                            </span>
                          )}
                          <span className={`px-1.5 py-0.2 rounded-full border text-[8px] font-black uppercase ${badge.cls}`}>
                            {badge.label}
                          </span>
                          {th.hasUnanswered && <span className="w-2 h-2 rounded-full bg-rose-500" />}
                        </div>
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400">UID: {th.userUid}</div>
                      <div className="text-[11px] text-zinc-300 truncate mt-0.5">{th.lastMessage}</div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="md:col-span-8 bg-[#0D0D12] border border-white/[0.09] rounded-2xl p-4 flex flex-col min-h-[500px] max-h-[580px]">
              {(() => {
                const thread = supportThreads.find((t) => t.userId === selectedChatUserId);
                if (!thread) {
                  return (
                    <div className="flex-1 flex items-center justify-center text-xs text-zinc-400">
                      Select a member thread from the left to reply.
                    </div>
                  );
                }
                const msgs = supportMessages.filter((m) => m.userId === thread.userId);
                const sendReply = async (e?: React.FormEvent, imageUrl?: string) => {
                  if (e) e.preventDefault();
                  const cleanText = imageUrl ? '' : replyText.trim();
                  if (!cleanText && !imageUrl) return;
                  if (!imageUrl) setReplyText('');
                  const res = await callMentorAction('support_reply', {
                    userId: thread.userId,
                    userUid: thread.userUid,
                    userNickname: thread.userNickname,
                    userPhone: thread.userPhone,
                    channel:
                      thread.latestChannel === 'support'
                        ? 'support'
                        : thread.latestChannel === 'agent_line'
                        ? 'agent_line'
                        : 'mentor_chat',
                    text: cleanText,
                    imageUrl
                  });
                  if (res?.message) {
                    setSupportMessages((prev) => [...prev, res.message]);
                  }
                };

                const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setIsSendingPhoto(true);
                  try {
                    const dataUrl = await compressImageFileToDataUrl(file, 600, 0.65);
                    if (dataUrl) await sendReply(undefined, dataUrl);
                  } finally {
                    setIsSendingPhoto(false);
                    e.target.value = '';
                  }
                };

                return (
                  <>
                    <div className="pb-2.5 border-b border-white/[0.09] flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-sm text-zinc-100">{thread.userNickname}</span>
                          <span className={`px-2 py-0.5 rounded-full border text-[9px] font-black uppercase ${MENTOR_CAT_META[thread.category].cls}`}>
                            {MENTOR_CAT_META[thread.category].label}
                          </span>
                          {thread.latestChannel === 'mentor_chat' && (
                            <span className="px-2 py-0.5 rounded-full border border-violet-500/28 bg-violet-500/12 text-violet-400 text-[9px] font-black uppercase">
                              Mentor Chat
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-400">
                          UID: {thread.userUid} • {thread.userPhone}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-violet-500/12 border border-violet-500/28 text-violet-300 text-[10px] font-black">
                        Mentor Reply Mode
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto py-3 space-y-2">
                      {msgs.map((m) => (
                        <div
                          key={m.id}
                          className={`flex flex-col ${m.sender === 'admin' ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-xs space-y-1.5 ${
                              m.sender === 'admin'
                                ? 'bg-gradient-to-r from-[#13131C] to-[#21173D] text-white'
                                : 'bg-[#111117] border border-white/[0.09] text-zinc-100'
                            }`}
                          >
                            {m.imageUrl && (
                              <img
                                src={m.imageUrl}
                                alt="Attachment"
                                className="max-w-[200px] rounded-xl object-cover"
                              />
                            )}
                            {m.text && <div>{m.text}</div>}
                          </div>
                          <span className="text-[10px] text-zinc-400 mt-0.5 px-1">
                            {m.sender === 'admin'
                              ? m.repliedByRole === 'mentor'
                                ? `Mentor • ${m.repliedByName || 'Support'}`
                                : 'Admin'
                              : thread.userNickname}{' '}
                            • {m.time}
                          </span>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={(e) => sendReply(e)} className="pt-2.5 border-t border-white/[0.09] flex gap-2">
                      <label className="w-10 h-10 rounded-xl bg-[#111117] border border-white/[0.09] text-violet-300 flex items-center justify-center cursor-pointer flex-shrink-0">
                        <ImageIcon className="w-4 h-4" />
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isSendingPhoto}
                          onChange={handlePhoto}
                          className="hidden"
                        />
                      </label>
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Type reply as Mentor..."
                        className="flex-1 px-3 py-2 rounded-xl bg-[#111117] border border-white/[0.09] text-xs text-zinc-100"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#13131C] to-[#21173D] text-white font-black text-xs flex items-center gap-1"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send</span>
                      </button>
                    </form>
                  </>
                );
              })()}
            </div>
          </div>
          );
        })()}

        {/* 2. WITHDRAWALS QUEUE */}
        {activeTab === 'withdraws' && (
          <div className="space-y-3">
            <div className="bg-[#0D0D12] border border-white/[0.09] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {(['pending', 'processing', 'all'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setWdFilter(f)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border uppercase ${
                      wdFilter === f
                        ? 'bg-violet-500/12 border-cyan-400 text-violet-300'
                        : 'bg-[#111117] border-white/[0.09] text-zinc-400'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <span className="text-xs font-mono text-zinc-400">
                {filteredWithdraws.length} requests (Auto-syncs every 2.5s)
              </span>
            </div>

            <div className="bg-[#0D0D12] border border-white/[0.09] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#111117] text-[10px] font-black text-zinc-400 uppercase border-b border-white/[0.09]">
                    <tr>
                      <th className="px-4 py-3">ORDER ID</th>
                      <th className="px-4 py-3">MEMBER</th>
                      <th className="px-4 py-3">AMOUNT</th>
                      <th className="px-4 py-3">METHOD &amp; NUMBER</th>
                      <th className="px-4 py-3">STATUS</th>
                      <th className="px-4 py-3">NOTE</th>
                      <th className="px-4 py-3 text-right">ACTION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08]">
                    {filteredWithdraws.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-zinc-400">
                          No matching withdrawal requests.
                        </td>
                      </tr>
                    ) : (
                      filteredWithdraws.map((w) => (
                        <tr key={w.id} className="hover:bg-white/[0.06]">
                          <td className="px-4 py-3 font-mono font-bold text-violet-300">{w.orderId}</td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-zinc-100">{w.userName}</div>
                            <div className="text-[10px] font-mono text-zinc-400">{w.userPhone}</div>
                          </td>
                          <td className="px-4 py-3 font-mono font-black text-rose-400 tabular-nums">
                            <div>৳{Number(w.amount || 0).toFixed(2)}</div>
                            {Number(w.usdAmount || 0) > 0 && (
                              <div className="text-[10px] text-zinc-400">
                                ${Number(w.usdAmount || 0).toFixed(2)}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-zinc-100">{w.method}</div>
                            <div className="text-[10px] font-mono text-zinc-400">{w.number}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                w.status === 'completed'
                                  ? 'bg-emerald-500/12 text-emerald-400'
                                  : w.status === 'rejected'
                                  ? 'bg-rose-500/12 text-rose-400'
                                  : 'bg-violet-500/12 text-violet-300'
                              }`}
                            >
                              {w.status}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {w.status === 'pending' || w.status === 'processing' ? (
                              <input
                                type="text"
                                value={wdNoteDrafts[w.id] || ''}
                                onChange={(e) => setWdNoteDrafts((p) => ({ ...p, [w.id]: e.target.value }))}
                                placeholder="Reason / note..."
                                className="px-2.5 py-1.5 rounded-lg bg-[#111117] border border-white/[0.09] text-[11px] w-36"
                              />
                            ) : (
                              <span className="text-[11px] text-zinc-400">{w.rejectionReason || w.adminNote || '—'}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {w.status === 'pending' || w.status === 'processing' ? (
                              <div className="inline-flex gap-1.5">
                                {w.status === 'pending' && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const ok = await callMentorAction('withdraw_update', {
                                        withdrawId: w.id,
                                        status: 'processing',
                                        note: wdNoteDrafts[w.id] || 'Processing by Mentor'
                                      });
                                      if (ok) {
                                        showToast('Marked Processing');
                                        fetchMentorData(true);
                                      }
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-violet-500/12 border border-violet-500/28 text-violet-300 text-[10px] font-black"
                                  >
                                    PROCESSING
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = await callMentorAction('withdraw_update', {
                                      withdrawId: w.id,
                                      status: 'rejected',
                                      note: wdNoteDrafts[w.id] || 'আপনি কিছুক্ষণ পর আবার চেষ্টা করুন ধন্যবাদ'
                                    });
                                    if (ok) {
                                      showToast('Marked Rejected');
                                      fetchMentorData(true);
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black"
                                >
                                  REJECT
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 3. GIFT CODE GENERATOR (BUDGET CAPPED) */}
        {activeTab === 'giftcodes' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callMentorAction('create_gift_code', {
                  code: giftCodeInput.trim().toUpperCase(),
                  amount: Number(giftAmtInput) || 0,
                  maxClaims: Number(giftMaxClaims) || 1,
                  turnoverAmount: Number(giftTurnoverInput) || 0,
                  targetUid: giftTargetUid.trim().toUpperCase(),
                  reason: giftReason.trim()
                });
                if (res?.success) {
                  showToast(`Gift Code ${res.giftCode?.code} Created!`);
                  setGiftCodeInput('');
                  fetchMentorData(true);
                }
              }}
              className="bg-[#0D0D12] border border-white/[0.09] rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black text-violet-300 uppercase">
                  Generate Gift Code (Budget Capped)
                </h3>
                <span className="px-2.5 py-1 rounded-lg bg-violet-500/12 border border-violet-500/28 text-violet-300 text-[11px] font-mono font-black">
                  Remaining: ৳{remainingBudget.toFixed(0)} / ৳{Number(mentorSession.mentor.giftCodeBudget || 0).toFixed(0)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">CODE</label>
                  <input
                    type="text"
                    required
                    value={giftCodeInput}
                    onChange={(e) => setGiftCodeInput(e.target.value.toUpperCase())}
                    placeholder="MNT777GIFT"
                    className="w-full px-3 py-2 rounded-xl bg-[#111117] border border-white/[0.09] font-mono font-black uppercase"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">TARGET UID (Optional)</label>
                  <input
                    type="text"
                    value={giftTargetUid}
                    onChange={(e) => setGiftTargetUid(e.target.value.toUpperCase())}
                    placeholder="Blank = All"
                    className="w-full px-3 py-2 rounded-xl bg-[#111117] border border-white/[0.09] font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">REWARD PER CLAIM ৳</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={giftAmtInput}
                    onChange={(e) => setGiftAmtInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#111117] border border-white/[0.09] font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">MAX CLAIMS</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={giftMaxClaims}
                    onChange={(e) => setGiftMaxClaims(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#111117] border border-white/[0.09] font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">TURNOVER ৳</label>
                  <input
                    type="number"
                    min={0}
                    value={giftTurnoverInput}
                    onChange={(e) => setGiftTurnoverInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#111117] border border-white/[0.09] font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">REASON</label>
                  <input
                    type="text"
                    value={giftReason}
                    onChange={(e) => setGiftReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#111117] border border-white/[0.09]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#13131C] to-[#21173D] text-white font-black text-xs"
              >
                CREATE GIFT CODE
              </button>
            </form>

            <div className="bg-[#0D0D12] border border-white/[0.09] rounded-2xl p-4 space-y-2.5">
              <h3 className="text-xs font-black text-zinc-300 uppercase">
                My Generated Gift Codes ({myGiftCodes.length})
              </h3>
              {myGiftCodes.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-400">No gift codes created yet.</div>
              ) : (
                <div className="space-y-2 max-h-[320px] overflow-y-auto">
                  {myGiftCodes.map((g) => (
                    <div
                      key={g.code}
                      className="p-2.5 rounded-xl bg-[#111117] border border-white/[0.09] flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-mono font-black text-violet-300">{g.code}</div>
                        <div className="text-[10px] text-zinc-400">
                          ৳{g.amount} • {g.claimedCount}/{g.maxClaims} claimed{' '}
                          {g.targetUid ? `• UID ${g.targetUid}` : ''}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/12 text-emerald-400 text-[10px] font-black">
                        {g.active !== false ? 'ACTIVE' : 'ENDED'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. DAILY STATS (COUNTS ONLY — ZERO MONETARY TOTALS) */}
        {activeTab === 'stats' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#0D0D12] border border-white/[0.09] rounded-2xl p-5">
              <div className="text-[11px] font-black text-zinc-400 uppercase">
                Today&apos;s Registrations
              </div>
              <div className="text-3xl font-mono font-black text-violet-300 mt-2 tabular-nums">
                {countsOnly.todayRegistrationsCount}
              </div>
              <div className="text-[11px] text-zinc-400 mt-1">New member accounts joined today</div>
            </div>
            <div className="bg-[#0D0D12] border border-white/[0.09] rounded-2xl p-5">
              <div className="text-[11px] font-black text-zinc-400 uppercase">
                Binary / USDT Depositors
              </div>
              <div className="text-3xl font-mono font-black text-emerald-400 mt-2 tabular-nums">
                {countsOnly.binaryDepositorsCount}
              </div>
              <div className="text-[11px] text-zinc-400 mt-1">Unique accounts via USDT / Binary</div>
            </div>
            <div className="bg-[#0D0D12] border border-white/[0.09] rounded-2xl p-5">
              <div className="text-[11px] font-black text-zinc-400 uppercase">
                bKash &amp; Nagad Depositors
              </div>
              <div className="text-3xl font-mono font-black text-rose-400 mt-2 tabular-nums">
                {countsOnly.bkashNagadDepositorsCount}
              </div>
              <div className="text-[11px] text-zinc-400 mt-1">Unique accounts via bKash / Nagad</div>
            </div>
          </div>
        )}

        {/* 5. NOTICES (BROADCAST OR UID TARGETED) */}
        {activeTab === 'notices' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await callMentorAction('send_notice', {
                targetUid: noticeTargetUid.trim() || 'ALL',
                title: noticeTitle.trim(),
                message: noticeMessage.trim()
              });
              if (res?.success) {
                showToast('Notification dispatched!');
                setNoticeTitle('');
                setNoticeMessage('');
              }
            }}
            className="max-w-xl bg-[#0D0D12] border border-white/[0.09] rounded-2xl p-5 space-y-3.5"
          >
            <h3 className="text-xs font-black text-violet-300 uppercase">Send Broadcast / User Notice</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[11px] font-bold text-zinc-400 block mb-1">
                  Target UID (Type &quot;ALL&quot; for everyone, or a member UID)
                </label>
                <input
                  type="text"
                  required
                  value={noticeTargetUid}
                  onChange={(e) => setNoticeTargetUid(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#111117] border border-white/[0.09] font-mono font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-400 block mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="Official Support Update"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#111117] border border-white/[0.09] font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-400 block mb-1">Message</label>
                <textarea
                  rows={4}
                  required
                  value={noticeMessage}
                  onChange={(e) => setNoticeMessage(e.target.value)}
                  placeholder="Write announcement message..."
                  className="w-full px-3 py-2.5 rounded-xl bg-[#111117] border border-white/[0.09]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#13131C] to-[#21173D] text-white font-black text-xs"
              >
                SEND NOTIFICATION
              </button>
            </div>
          </form>
        )}

        {/* 6. REGISTERED USERS LIST — FULL OVERVIEW & LIVE SYNC */}
        {activeTab === 'users' && (
          <div className="space-y-3">
            <div className="bg-[#0D0D12] border border-white/[0.09] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search UID, phone, IP, or device..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#111117] border border-white/[0.09] text-xs"
                />
              </div>
              <span className="text-xs font-mono text-zinc-400">
                {filteredUsers.length} members • Live Auto-Sync (2.5s)
              </span>
            </div>

            <div className="bg-[#0D0D12] border border-white/[0.09] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#111117] text-[10px] font-black text-zinc-400 uppercase border-b border-white/[0.09]">
                    <tr>
                      <th className="px-4 py-3">MEMBER</th>
                      <th className="px-4 py-3">BALANCES &amp; DEP / WD</th>
                      <th className="px-4 py-3">L1 / L2 / L3 TEAM</th>
                      <th className="px-4 py-3">DEVICE &amp; IP SECURITY</th>
                      <th className="px-4 py-3">TURNOVER (DONE / REQ)</th>
                      <th className="px-4 py-3 text-right">CONTROLS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08]">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-white/[0.06] align-top">
                        <td className="px-4 py-3">
                          <div className="font-bold text-zinc-100 flex flex-wrap items-center gap-1.5">
                            <span>{u.nickname}</span>
                            {u.isBanned && (
                              <span className="px-1.5 py-0.2 rounded bg-rose-600 text-white text-[9px] font-black">
                                BANNED
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-zinc-400">
                            UID: {u.uid} • {u.phone}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            Joined: {(u.createdAt || u.lastLogin || '').slice(0, 10) || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums min-w-[140px]">
                          <div className="font-black text-violet-300">
                            Bal: ৳{Number(u.balance || 0).toFixed(2)}
                          </div>
                          {Number(u.lockedBalance || 0) > 0 && (
                            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/12 border border-amber-500/35 text-amber-400 text-[9px] font-black mt-0.5">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Hold: ৳{Number(u.lockedBalance || 0).toFixed(2)}</span>
                            </div>
                          )}
                          <div className="text-[10px] text-emerald-400 font-bold mt-0.5">
                            Dep: ৳{Number(u.totalDeposited || 0).toFixed(2)}
                          </div>
                          <div className="text-[10px] text-rose-400 font-bold">
                            WD: ৳{Number(u.totalWithdrawn || 0).toFixed(2)}
                          </div>
                        </td>
                        <td className="px-4 py-3 min-w-[195px]">
                          <div className="font-mono text-[10px] font-bold text-zinc-100 space-y-0.5 tabular-nums">
                            <div>
                              L1: <span className="text-violet-300">{u.l1Depositors || 0}</span> · ৳{Math.round(u.l1Deposit || 0).toLocaleString()}
                            </div>
                            <div>
                              L2: <span className="text-violet-300">{u.l2Depositors || 0}</span> · ৳{Math.round(u.l2Deposit || 0).toLocaleString()}
                            </div>
                            <div>
                              L3: <span className="text-violet-300">{u.l3Depositors || 0}</span> · ৳{Math.round(u.l3Deposit || 0).toLocaleString()}
                            </div>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-black border tabular-nums ${
                                u.allLevels25Ok && (u.totalDepositors || 0) >= 5
                                  ? 'bg-emerald-500/12 text-emerald-400 border-emerald-500/30'
                                  : 'bg-[#16161F] text-zinc-300 border-white/[0.09]'
                              }`}
                            >
                              {u.totalDepositors || 0}/5 · ৳{Math.round(u.totalTeamDeposit || 0).toLocaleString()} {u.allLevels25Ok ? '· 25%+ OK' : '· Need 25%+'}
                            </span>
                            {u.teamDirty ? (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/12 border border-rose-500/30 text-rose-400 text-[9px] font-black">
                                Team Same IP/VPN
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/30 text-emerald-400 text-[9px] font-black">
                                Team Clean
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 min-w-[175px]">
                          <div className="text-[11px] font-bold text-zinc-100">{u.deviceName}</div>
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            <span className="text-[10px] font-mono font-bold text-violet-300">{u.lastIp}</span>
                            {u.sameIpCount >= 2 && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/12 border border-amber-500/35 text-amber-400 text-[9px] font-black">
                                SAME IP ({u.sameIpCount})
                              </span>
                            )}
                            {u.isVpn ? (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/12 border border-rose-500/30 text-rose-400 text-[9px] font-black">
                                USE VPN
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/30 text-emerald-400 text-[9px] font-black">
                                CLEAN IP
                              </span>
                            )}
                          </div>
                          {u.registeredIp && u.registeredIp !== u.lastIp && (
                            <div className="text-[10px] font-mono text-zinc-400 mt-0.5">
                              Reg: {u.registeredIp}
                            </div>
                          )}
                          {Array.isArray(u.sameIpUids) && u.sameIpUids.length >= 2 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {u.sameIpUids.map((peerUid) => (
                                <span
                                  key={peerUid}
                                  className={`px-1.5 py-0.2 rounded font-mono text-[9px] font-bold border ${
                                    peerUid === u.uid
                                      ? 'bg-[#13131C] text-white border-[#13131C]'
                                      : 'bg-amber-500/12 text-amber-400 border-amber-500/30'
                                  }`}
                                >
                                  {peerUid}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-zinc-300 tabular-nums">
                          {Number(u.turnoverCompleted || 0).toFixed(0)} /{' '}
                          {Number(u.turnoverRequired || 0).toFixed(0)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                            {u.hasHoldingBalance ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await callMentorAction('release_holding', { userId: u.id });
                                  if (res?.success) {
                                    showToast(`Released holding lock for ${u.uid}`);
                                    fetchMentorData(true);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black inline-flex items-center gap-1"
                              >
                                <Unlock className="w-3 h-3" />
                                <span>Release Hold</span>
                              </button>
                            ) : Number(u.balance || 0) > 0 ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await callMentorAction('hold_balance', { userId: u.id });
                                  if (res?.success) {
                                    showToast(`Held balance for ${u.uid}`);
                                    fetchMentorData(true);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-amber-500 text-white text-[10px] font-black inline-flex items-center gap-1"
                              >
                                <Lock className="w-3 h-3" />
                                <span>Hold Bal</span>
                              </button>
                            ) : null}
                            <input
                              type="number"
                              value={turnoverDrafts[u.id] ?? String(u.turnoverRequired || 0)}
                              onChange={(e) =>
                                setTurnoverDrafts((p) => ({ ...p, [u.id]: e.target.value }))
                              }
                              className="w-20 px-2 py-1 rounded-lg bg-[#111117] border border-white/[0.09] text-[11px] font-mono"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                const val = Math.max(0, Number(turnoverDrafts[u.id] ?? u.turnoverRequired) || 0);
                                const res = await callMentorAction('adjust_turnover', {
                                  userId: u.id,
                                  turnoverRequired: val
                                });
                                if (res?.success) {
                                  showToast(`Updated turnover target for ${u.uid}`);
                                  fetchMentorData(true);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#13131C] text-white text-[10px] font-black"
                            >
                              Set Req
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await callMentorAction('toggle_ban', {
                                  userId: u.id,
                                  reason: u.isBanned ? '' : 'Mentor security review'
                                });
                                if (res?.success) {
                                  showToast(`${res.isBanned ? 'Banned' : 'Unbanned'} ${u.uid}`);
                                  fetchMentorData(true);
                                }
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${
                                u.isBanned
                                  ? 'bg-emerald-500/12 border border-emerald-500/30 text-emerald-400'
                                  : 'bg-rose-500/12 border border-rose-500/30 text-rose-400'
                              }`}
                            >
                              {u.isBanned ? 'Unban' : 'Ban'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
