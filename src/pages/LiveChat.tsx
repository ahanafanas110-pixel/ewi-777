import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  ArrowLeft,
  Send,
  Image as ImageIcon,
  X,
  Headphones,
  Home,
  ChevronRight,
  Users,
  MessageCircle,
  CheckCircle2,
  ShieldCheck,
  Clock
} from 'lucide-react';
import { CustomerServiceLogo } from '../components/BrandLogos';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import { SupportCategory, SupportMessage } from '../types';
import { apiUrl } from '../utils/phoneAndApi';
import { findUserByUidInFirebase } from '../lib/firebase';

const QUICK_STARTERS: Array<{ label: string; text: string; category: SupportCategory }> = [
  {
    label: 'Daily Salary Check (৳300+)',
    text: 'Hello mam, আমি আজকের Daily Agent Salary আবেদন করতে চাই। অনুগ্রহ করে আমার UID চেক করে দিন।',
    category: 'salary'
  },
  { label: 'Deposit not received yet', text: 'Deposit not received yet', category: 'deposit_problem' },
  { label: 'Withdrawal pending inquiry', text: 'Withdrawal pending inquiry', category: 'withdraw_problem' },
  { label: 'Forgot / Reset Password', text: 'I forgot my login password and need help recovering my account.', category: 'account_password' },
  { label: '50% Deposit Bonus inquiry', text: '50% Deposit Bonus inquiry', category: 'general' }
];

function inferClientSupportCategory(text: string): SupportCategory {
  const s = text.toLowerCase();
  if (/(salary|বেতন|স্যালারি|commission|refer|agent|টিম)/i.test(s)) return 'salary';
  if (/(deposit|trx|txid|bkash|nagad|রিচার্জ|ডিপোজিট)/i.test(s)) return 'deposit_problem';
  if (/(withdraw|payout|উইথড্র|টাকা আসে)/i.test(s)) return 'withdraw_problem';
  if (/(usdt|binance|trc20|kyc|nid)/i.test(s)) return 'usdt_kyc';
  if (/(password|login|otp|পাসওয়ার্ড|forgot|recover)/i.test(s)) return 'account_password';
  return 'general';
}

function getOrCreateGuestChatId(): string {
  try {
    const existing = localStorage.getItem('ewi777_guest_chat_id');
    if (existing && existing.startsWith('guest_rec_')) return existing;
    const fresh = `guest_rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    localStorage.setItem('ewi777_guest_chat_id', fresh);
    return fresh;
  } catch {
    return `guest_rec_${Date.now().toString(36)}`;
  }
}

function readLiveChatRouteParams(): { isHub: boolean; channel: 'support' | 'mentor_chat' } {
  const hash = window.location.hash || '';
  const qIdx = hash.indexOf('?');
  const params = new URLSearchParams(qIdx >= 0 ? hash.slice(qIdx) : window.location.search);
  const view = (params.get('view') || '').toLowerCase();
  const ch = (params.get('channel') || '').toLowerCase();
  return {
    isHub: view === 'hub',
    channel: ch === 'mentor' || ch === 'mentor_chat' ? 'mentor_chat' : 'support'
  };
}

function extractCandidateUid(text: string): string {
  const trimmed = String(text || '').trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z0-9_-]{4,24}$/.test(trimmed) && !/^(deposit|withdraw|forgot|reset|bonus|salary|hello|hi)$/i.test(trimmed)) {
    return trimmed;
  }
  const explicitMatch = trimmed.match(/(?:uid|id)\s*[:=#-]?\s*([a-zA-Z0-9_-]{4,24})/i);
  if (explicitMatch?.[1]) return explicitMatch[1].trim();
  const numMatch = trimmed.match(/\b(\d{5,12})\b/);
  if (numMatch?.[1]) return numMatch[1].trim();
  return '';
}

export const LiveChat: React.FC = () => {
  const {
    user,
    allUsers,
    supportMessages,
    sendSupportMessage,
    syncServerDataNow,
    goBack,
    setActiveTab,
    showToast
  } = useApp();

  const initialRoute = readLiveChatRouteParams();
  const [isHubView, setIsHubView] = useState<boolean>(initialRoute.isHub);
  const [chatChannel, setChatChannel] = useState<'support' | 'mentor_chat'>(initialRoute.channel);
  const [guestId] = useState<string>(() => getOrCreateGuestChatId());
  const [guestMessages, setGuestMessages] = useState<SupportMessage[]>([]);

  const [inputMessage, setInputMessage] = useState('');
  const [isSendingPhoto, setIsSendingPhoto] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  const activeChatUserId = user.isLoggedIn && user.id ? user.id : guestId;
  const activeChatUid = user.isLoggedIn && user.uid ? user.uid : guestId;
  const storageVerifiedKey = `ewi777_support_verified_uid_${activeChatUserId}`;

  const [verifiedSupportUid, setVerifiedSupportUid] = useState<string | null>(() => {
    try {
      return localStorage.getItem(`ewi777_support_verified_uid_${activeChatUserId}`) || null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      setVerifiedSupportUid(localStorage.getItem(storageVerifiedKey) || null);
    } catch {
      setVerifiedSupportUid(null);
    }
  }, [storageVerifiedKey]);

  useEffect(() => {
    const syncParams = () => {
      const next = readLiveChatRouteParams();
      setIsHubView(next.isHub);
      setChatChannel(next.channel);
    };
    window.addEventListener('hashchange', syncParams);
    window.addEventListener('popstate', syncParams);
    return () => {
      window.removeEventListener('hashchange', syncParams);
      window.removeEventListener('popstate', syncParams);
    };
  }, []);

  useEffect(() => {
    if (user.isLoggedIn && user.id) {
      syncServerDataNow().catch(() => {});
      return;
    }
    const fetchGuestMessages = async () => {
      try {
        const res = await fetch(
          apiUrl(`/api/support/messages?userId=${encodeURIComponent(activeChatUserId)}`),
          { cache: 'no-store' }
        );
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success && Array.isArray(data.messages)) {
          setGuestMessages(data.messages);
        }
      } catch {}
    };
    fetchGuestMessages();
    const fastCheck = window.setTimeout(fetchGuestMessages, 1200);
    const iv = window.setInterval(fetchGuestMessages, 3500);
    return () => {
      clearTimeout(fastCheck);
      clearInterval(iv);
    };
  }, [user.isLoggedIn, user.id, activeChatUserId, syncServerDataNow]);

  const myMessages = useMemo(() => {
    const combinedMap = new Map<string, SupportMessage>();
    [...supportMessages, ...guestMessages].forEach((m) => {
      if (m?.id) combinedMap.set(m.id, m);
    });
    return Array.from(combinedMap.values())
      .filter((m) => {
        if (m.userId !== activeChatUserId) return false;
        if (chatChannel === 'mentor_chat') {
          return m.channel === 'mentor_chat';
        }
        return m.channel !== 'agent_line' && m.channel !== 'mentor_chat';
      })
      .sort((a, b) => Number(a.timestamp || 0) - Number(b.timestamp || 0));
  }, [supportMessages, guestMessages, activeChatUserId, chatChannel]);

  // Recover verified UID status seamlessly from persisted thread messages
  useEffect(() => {
    if (chatChannel !== 'support') return;
    if (myMessages.length === 0) {
      if (verifiedSupportUid) {
        setVerifiedSupportUid(null);
        try {
          localStorage.removeItem(storageVerifiedKey);
        } catch {}
      }
      return;
    }
    const verifiedMsg = [...myMessages].reverse().find(
      (m) =>
        m.sender === 'admin' &&
        (m.text?.includes('UID যাচাই সম্পন্ন') || m.text?.includes('UID matched') || m.text?.includes('UID ম্যাচ হয়েছে'))
    );
    if (verifiedMsg) {
      const m = verifiedMsg.text.match(/UID[:\s]+([a-zA-Z0-9_-]{4,24})/i);
      const foundUid = m?.[1] || verifiedSupportUid || activeChatUid;
      if (foundUid && foundUid !== verifiedSupportUid) {
        setVerifiedSupportUid(foundUid);
        try {
          localStorage.setItem(storageVerifiedKey, foundUid);
        } catch {}
      }
    }
  }, [chatChannel, myMessages, verifiedSupportUid, storageVerifiedKey, activeChatUid]);

  useEffect(() => {
    if (!isHubView) {
      bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [myMessages.length, isHubView]);

  const openChatChannel = (channel: 'support' | 'mentor_chat') => {
    setChatChannel(channel);
    setIsHubView(false);
    window.location.hash = channel === 'mentor_chat' ? '#/live-chat?channel=mentor' : '#/live-chat';
  };

  const verifyUidCandidate = async (candidate: string): Promise<{ matched: boolean; uid: string }> => {
    const clean = String(candidate || '').trim();
    if (!clean) return { matched: false, uid: '' };

    if (user.isLoggedIn && user.uid && clean.toLowerCase() === String(user.uid).trim().toLowerCase()) {
      return { matched: true, uid: String(user.uid).trim() };
    }

    const inLocalUsers = (allUsers || []).find(
      (u) => String(u.uid || '').trim().toLowerCase() === clean.toLowerCase()
    );
    if (inLocalUsers?.uid) {
      return { matched: true, uid: String(inLocalUsers.uid).trim() };
    }

    try {
      const res = await fetch(apiUrl('/api/support/verify-uid'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: clean })
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (data?.matched) {
          return { matched: true, uid: String(data.uid || clean).trim() };
        }
      }
    } catch {}

    try {
      const fbFound = await findUserByUidInFirebase(clean);
      if (fbFound?.uid) {
        return { matched: true, uid: String(fbFound.uid).trim() };
      }
    } catch {}

    return { matched: false, uid: '' };
  };

  const handleSend = async (
    overrideText?: string,
    imageUrl?: string,
    explicitCategory?: SupportCategory
  ) => {
    const text = (overrideText ?? inputMessage).trim();
    if (!text && !imageUrl) return;
    if (!overrideText) setInputMessage('');
    setIsSending(true);

    try {
      const isSupportChannel = chatChannel === 'support';
      const resolvedUidForMsg = verifiedSupportUid || activeChatUid;
      const cleanForUidCheck = text.trim();
      const isPhoneNumberInput = /^(?:\+?88)?01[3-9]\d{8}$/.test(cleanForUidCheck.replace(/[\s-]/g, ''));
      const isBareUidCandidate =
        isSupportChannel &&
        !verifiedSupportUid &&
        !imageUrl &&
        !isPhoneNumberInput &&
        /^\s*(?:uid\s*[:#-]?\s*)?\d{4,10}\s*$/i.test(cleanForUidCheck);

      await sendSupportMessage({
        userId: activeChatUserId,
        userUid: resolvedUidForMsg,
        userNickname: user.isLoggedIn ? user.nickname || user.phone || 'Member' : 'Guest Recovery',
        userPhone: user.isLoggedIn ? user.phone || user.email || '' : 'Guest',
        sender: 'user',
        channel: chatChannel,
        text,
        imageUrl,
        category: explicitCategory || inferClientSupportCategory(text),
        // Auto-reply warmly to ALL questions (both Live Chat & Mentor Chat), staying silent only on bare-UID checks or photo uploads
        suppressAutoReply: Boolean(imageUrl) || isBareUidCandidate
      });

      if (isBareUidCandidate) {
        const candidate = extractCandidateUid(text);
        const check = candidate ? await verifyUidCandidate(candidate) : { matched: false, uid: '' };

        if (check.matched) {
          setVerifiedSupportUid(check.uid);
          try {
            localStorage.setItem(storageVerifiedKey, check.uid);
          } catch {}
          await sendSupportMessage({
            userId: activeChatUserId,
            userUid: check.uid,
            userNickname: user.isLoggedIn ? user.nickname || user.phone || 'Member' : 'Guest Recovery',
            userPhone: user.isLoggedIn ? user.phone || user.email || '' : 'Guest',
            sender: 'admin',
            channel: 'support',
            repliedByRole: 'admin',
            repliedByName: 'DESHI WIN Support',
            suppressAutoReply: true,
            text: `✅ UID ম্যাচ হয়েছে (UID: ${check.uid})!\nএখন আপনার সমস্যার কথা বলুন এবং পাশাপাশি একটি স্ক্রিনশট (Screenshot) দিন।\n\nস্ক্রিনশট ও বিস্তারিত পাঠানোর পর Admin / Mentor Panel থেকে সরাসরি উত্তর দেওয়া হবে।`
          });
        } else {
          await sendSupportMessage({
            userId: activeChatUserId,
            userUid: activeChatUid,
            userNickname: user.isLoggedIn ? user.nickname || user.phone || 'Member' : 'Guest Recovery',
            userPhone: user.isLoggedIn ? user.phone || user.email || '' : 'Guest',
            sender: 'admin',
            channel: 'support',
            repliedByRole: 'admin',
            repliedByName: 'DESHI WIN Support',
            suppressAutoReply: true,
            text: '❌ দুঃখিত, UID ম্যাচ হয়নি।\nঅনুগ্রহ করে আপনার সঠিক রেজিস্টার্ড UID নম্বরটি লিখে পাঠান (যেমন: 100001), অথবা আপনার প্রশ্ন লিখে পাঠান।'
          });
        }
      }
    } finally {
      setIsSending(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsSendingPhoto(true);
    try {
      const steps: Array<[number, number]> = [
        [720, 0.72],
        [520, 0.62],
        [400, 0.5]
      ];
      let dataUrl = '';
      for (const [maxDim, quality] of steps) {
        dataUrl = await compressImageFileToDataUrl(file, maxDim, quality);
        if (dataUrl.length <= 280000) break;
      }
      if (!dataUrl || dataUrl.length > 340000) {
        showToast('Image too large even after compression');
        return;
      }
      await handleSend('', dataUrl);
      showToast('Screenshot sent! Admin/Mentor will reply shortly.');
    } catch {
      showToast('Failed to send photo');
    } finally {
      setIsSendingPhoto(false);
      e.target.value = '';
    }
  };

  // ================= CUSTOMER SERVICE HUB VIEW =================
  if (isHubView) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-[#ECFEFF] via-[#F8FAFC] to-[#F1F5F9] text-slate-900 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-cyan-100/90 px-4 py-3 flex items-center justify-between shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <button
            type="button"
            onClick={() => goBack(user.isLoggedIn ? 'customer-service' : 'login')}
            className="min-w-[44px] min-h-[44px] -ml-2 rounded-2xl flex items-center justify-center text-slate-700 hover:bg-cyan-50 active:scale-95 transition-all"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
          </button>

          <div className="text-center">
            <h1 className="text-[15px] font-black tracking-tight text-slate-900">
              Support Center
            </h1>
            <p className="text-[10px] font-semibold text-slate-500">
              DESHI WIN 24/7 Care
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab(user.isLoggedIn ? 'home' : 'login', user.isLoggedIn ? '#/' : '#/login')}
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-2xl flex items-center justify-center text-cyan-700 hover:bg-cyan-50 active:scale-95 transition-all"
            aria-label="Home"
          >
            <Home className="w-5 h-5 stroke-[2.3]" />
          </button>
        </header>

        <div className="max-w-xl w-full mx-auto p-4 sm:p-6 space-y-5">
          {/* Editorial Support Banner */}
          <div className="rounded-3xl overflow-hidden border border-cyan-200/80 shadow-[0_10px_28px_rgba(8,145,178,0.10)] bg-white">
            <div className="relative h-44 sm:h-52 w-full bg-cyan-50 overflow-hidden">
              <img
                src="/assets/media/image_6065a046.png"
                alt="DESHI WIN 24/7 Customer Support"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top block"
              />
              <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-900/55 via-slate-900/15 to-transparent flex items-end px-4 pb-3">
                <span className="text-xs font-black text-white tracking-wide">
                  Fast Resolution • Direct Support &amp; Mentor Desk
                </span>
              </div>
            </div>
            <div className="px-4 py-3.5 bg-white flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-black text-slate-900">Choose Support Channel</div>
                <div className="text-[11px] text-slate-500 font-medium">
                  Connect directly with Official Support or Mentor Team
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[10px] font-black text-emerald-700 flex-shrink-0">
                <Clock className="w-3 h-3" />
                <span>24/7</span>
              </span>
            </div>
          </div>

          {/* Interactive Channel Cards */}
          <div className="grid grid-cols-1 gap-3">
            <button
              type="button"
              onClick={() => openChatChannel('support')}
              className="chat-bubble-in group w-full p-4 rounded-3xl bg-white border border-cyan-200/80 shadow-[0_6px_20px_rgba(8,145,178,0.06)] hover:border-cyan-400 hover:shadow-[0_8px_24px_rgba(8,145,178,0.12)] active:scale-[0.99] transition-all flex items-center justify-between gap-3.5 text-left min-h-[76px]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0891B2] to-[#0284C7] text-white flex items-center justify-center flex-shrink-0 shadow-[0_6px_14px_rgba(8,145,178,0.28)]">
                  <MessageCircle className="w-5.5 h-5.5 stroke-[2.3]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-slate-900">LiveChat</span>
                    <span className="px-2 py-0.5 rounded-md bg-cyan-50 border border-cyan-200 text-[10px] font-black text-cyan-700">
                      Official
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Account recovery, deposit checks, withdrawal help &amp; screenshots
                  </div>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center group-hover:bg-cyan-600 group-hover:text-white transition-colors flex-shrink-0">
                <ChevronRight className="w-5 h-5" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => openChatChannel('mentor_chat')}
              style={{ animationDelay: '70ms' }}
              className="chat-bubble-in group w-full p-4 rounded-3xl bg-white border border-teal-200/80 shadow-[0_6px_20px_rgba(13,148,136,0.06)] hover:border-teal-400 hover:shadow-[0_8px_24px_rgba(13,148,136,0.12)] active:scale-[0.99] transition-all flex items-center justify-between gap-3.5 text-left min-h-[76px]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0D9488] to-[#059669] text-white flex items-center justify-center flex-shrink-0 shadow-[0_6px_14px_rgba(13,148,136,0.28)]">
                  <Users className="w-5.5 h-5.5 stroke-[2.3]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-slate-900">Mentor Chat</span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-black text-emerald-700">
                      Direct
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Agent salary claims, referral team guidance &amp; VIP support
                  </div>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-teal-700 flex items-center justify-center group-hover:bg-teal-600 group-hover:text-white transition-colors flex-shrink-0">
                <ChevronRight className="w-5 h-5" />
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ================= FULL-SCREEN ACTIVE CHAT INTERFACE =================
  const isMentor = chatChannel === 'mentor_chat';
  // Mentor Chat hides Deposit not received yet / Withdrawal pending inquiry chips
  const visibleQuickStarters = isMentor
    ? QUICK_STARTERS.filter(
        (s) => s.category !== 'deposit_problem' && s.category !== 'withdraw_problem'
      )
    : QUICK_STARTERS;

  return (
    <div className="h-[100dvh] bg-[#F1F5F9] text-slate-900 flex flex-col">
      {/* Top Bar + Segmented Channel Switcher */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200/90 shadow-[0_2px_10px_rgba(15,23,42,0.04)] flex-shrink-0">
        <div className="max-w-xl w-full mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setIsHubView(true);
              window.location.hash = '#/live-chat?view=hub';
            }}
            className="min-w-[44px] min-h-[44px] -ml-1.5 rounded-2xl flex items-center justify-center text-slate-700 hover:bg-slate-100 active:scale-95 transition-all"
            aria-label="Back to Support Center"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <CustomerServiceLogo size={32} />
            <div className="min-w-0">
              <h1 className="text-sm font-black tracking-tight text-slate-900 truncate">
                {isMentor ? 'DESHI WIN Mentor Chat' : 'DESHI WIN LiveChat'}
              </h1>
              <div
                className={`text-[10px] font-bold truncate ${
                  isMentor ? 'text-teal-700' : 'text-cyan-700'
                }`}
              >
                {isMentor ? 'Direct Mentor Desk • Fast Reply' : '24/7 Official Support Desk'}
              </div>
            </div>
          </div>

          {/* Clean Segmented Switcher */}
          <div className="flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200 flex-shrink-0">
            <button
              type="button"
              onClick={() => openChatChannel('support')}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black transition-all ${
                !isMentor
                  ? 'bg-cyan-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              LiveChat
            </button>
            <button
              type="button"
              onClick={() => openChatChannel('mentor_chat')}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black transition-all ${
                isMentor
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mentor
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col max-w-xl w-full mx-auto overflow-hidden bg-white sm:my-3 sm:rounded-3xl sm:border sm:border-slate-200/90 sm:shadow-[0_12px_32px_rgba(15,23,42,0.06)]">
        {/* Support UID Verification Banner */}
        {!isMentor && (
          <div
            className={`px-4 py-2.5 text-[11px] font-bold border-b flex items-center justify-between gap-2 flex-shrink-0 ${
              verifiedSupportUid
                ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
                : 'bg-cyan-50/80 border-cyan-100 text-cyan-950'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {verifiedSupportUid ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-cyan-600 flex-shrink-0" />
              )}
              <span className="truncate">
                {verifiedSupportUid
                  ? `UID Verified (${verifiedSupportUid}) • সমস্যা লিখে স্ক্রিনশট দিন`
                  : 'Step 1: আপনার UID নম্বর দিয়ে যাচাই করুন'}
              </span>
            </div>
            {!verifiedSupportUid && user.isLoggedIn && user.uid && (
              <button
                type="button"
                disabled={isSending}
                onClick={() => handleSend(user.uid)}
                className="px-3 py-1.5 rounded-xl bg-cyan-600 text-white text-[10px] font-black flex-shrink-0 hover:bg-cyan-700 active:scale-95 transition-all"
              >
                Verify UID: {user.uid}
              </button>
            )}
          </div>
        )}

        {/* Active Mentor Banner */}
        {isMentor && (
          <div className="px-4 py-2 text-[11px] font-bold border-b border-teal-100 bg-teal-50/70 text-teal-900 flex items-center justify-between gap-2 flex-shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Users className="w-3.5 h-3.5 text-teal-600 flex-shrink-0" />
              <span className="truncate">Direct Mentor Assistance • Agent Salary &amp; Team Help</span>
            </div>
            <span className="text-[10px] font-black text-teal-700 uppercase tracking-wider flex-shrink-0">
              Mentor Line
            </span>
          </div>
        )}

        {/* Messages Feed */}
        <div
          className={`flex-1 overflow-y-auto px-3.5 sm:px-4 py-4 space-y-3.5 ${
            isMentor ? 'bg-gradient-to-b from-[#F0FDFA]/40 to-[#F8FAFC]' : 'bg-gradient-to-b from-[#ECFEFF]/35 to-[#F8FAFC]'
          }`}
        >
          {myMessages.length === 0 ? (
            <div className="my-6 mx-auto max-w-sm rounded-3xl bg-white border border-slate-200/80 shadow-xs p-6 text-center space-y-3.5">
              <div
                className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center shadow-sm ${
                  isMentor
                    ? 'bg-gradient-to-br from-teal-500 to-emerald-600 text-white'
                    : 'bg-gradient-to-br from-[#0891B2] to-[#0284C7] text-white'
                }`}
              >
                {isMentor ? (
                  <Users className="w-6.5 h-6.5" />
                ) : (
                  <Headphones className="w-6.5 h-6.5" />
                )}
              </div>
              <div className="space-y-1.5">
                <h2 className="text-sm font-black text-slate-900">
                  {isMentor ? 'Welcome to Mentor Chat' : 'DESHI WIN Official LiveChat'}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isMentor
                    ? 'Message your Mentor directly for Daily Agent Salary, referral tracking, or VIP support.'
                    : 'অনুগ্রহ করে প্রথমে আপনার রেজিস্টার্ড UID নম্বর দিন। UID ম্যাচ হলে সমস্যার কথা ও স্ক্রিনশট পাঠালে Admin / Mentor সরাসরি উত্তর দেবেন।'}
                </p>
              </div>
              {isMentor && (
                <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                  {visibleQuickStarters.map((starter) => (
                    <button
                      key={starter.label}
                      type="button"
                      onClick={() => handleSend(starter.text, undefined, starter.category)}
                      className="px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-[11px] font-bold text-teal-800 active:scale-95 transition-all"
                    >
                      {starter.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            myMessages.map((m) => {
              const isUserSender = m.sender === 'user';
              const isMentorReply = !isUserSender && (m.repliedByRole === 'mentor' || isMentor);
              return (
                <div
                  key={m.id}
                  className={`chat-bubble-in flex flex-col ${isUserSender ? 'items-end' : 'items-start'}`}
                >
                  {!isUserSender && (
                    <div className="flex items-center gap-1.5 mb-1 px-1">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider border ${
                          isMentorReply
                            ? 'bg-teal-50 border-teal-200 text-teal-800'
                            : 'bg-cyan-50 border-cyan-200 text-cyan-800'
                        }`}
                      >
                        {isMentorReply
                          ? `Mentor • ${m.repliedByName || 'Desk'}`
                          : 'DESHI WIN Support'}
                      </span>
                    </div>
                  )}

                  <div
                    className={`max-w-[84%] sm:max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed space-y-2 transition-transform duration-150 ${
                      isUserSender
                        ? isMentor
                          ? 'bg-gradient-to-br from-[#0D9488] to-[#059669] text-white rounded-tr-sm shadow-[0_4px_12px_rgba(13,148,136,0.22)]'
                          : 'bg-gradient-to-br from-[#0891B2] to-[#0284C7] text-white rounded-tr-sm shadow-[0_4px_12px_rgba(8,145,178,0.22)]'
                        : 'bg-white text-slate-800 border border-slate-200/90 rounded-tl-sm shadow-[0_2px_8px_rgba(15,23,42,0.04)]'
                    }`}
                  >
                    {m.imageUrl && (
                      <img
                        src={m.imageUrl}
                        alt="Support attachment"
                        referrerPolicy="no-referrer"
                        onClick={() => setZoomImageUrl(m.imageUrl!)}
                        className="max-w-[220px] max-h-[220px] rounded-xl object-cover cursor-pointer border border-black/10 hover:opacity-95 transition-opacity"
                      />
                    )}
                    {m.text && <div className="break-words whitespace-pre-line">{m.text}</div>}
                  </div>

                  <span className="text-[10px] font-medium text-slate-400 mt-1 px-1 tabular-nums">
                    {m.timestamp
                      ? new Date(m.timestamp).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false
                        })
                      : m.time}
                  </span>
                </div>
              );
            })
          )}
          {isSending && (
            <div className="chat-bubble-in flex flex-col items-start">
              <span
                className={`px-2 py-0.5 mb-1 rounded-md text-[9px] font-black uppercase tracking-wider border ${
                  isMentor
                    ? 'bg-teal-50 border-teal-200 text-teal-800'
                    : 'bg-cyan-50 border-cyan-200 text-cyan-800'
                }`}
              >
                {isMentor ? 'Mentor Desk typing...' : 'DESHI WIN Support typing...'}
              </span>
              <div className="bg-white border border-slate-200/90 rounded-2xl rounded-tl-sm px-4 py-3 shadow-[0_2px_8px_rgba(15,23,42,0.04)] flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full typing-dot ${
                    isMentor ? 'bg-teal-600' : 'bg-cyan-600'
                  }`}
                />
                <span
                  className={`w-2 h-2 rounded-full typing-dot typing-dot-2 ${
                    isMentor ? 'bg-teal-600' : 'bg-cyan-600'
                  }`}
                />
                <span
                  className={`w-2 h-2 rounded-full typing-dot typing-dot-3 ${
                    isMentor ? 'bg-teal-600' : 'bg-cyan-600'
                  }`}
                />
              </div>
            </div>
          )}
          <div ref={bottomAnchorRef} />
        </div>

        {/* Quick Starters Bar */}
        {(isMentor || verifiedSupportUid) && visibleQuickStarters.length > 0 && (
          <div className="px-3.5 py-2 border-t border-slate-100 bg-slate-50/70 flex items-center gap-2 overflow-x-auto no-scrollbar flex-shrink-0">
            {visibleQuickStarters.map((starter) => (
              <button
                key={starter.label}
                type="button"
                disabled={isSending}
                onClick={() => handleSend(starter.text, undefined, starter.category)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all active:scale-95 ${
                  starter.category === 'salary'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                    : 'bg-white border-cyan-200 text-cyan-800 hover:bg-cyan-50'
                }`}
              >
                {starter.label}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 flex-shrink-0"
        >
          <label
            title="Send screenshot or photo"
            className={`min-w-[44px] min-h-[44px] rounded-2xl border flex items-center justify-center cursor-pointer active:scale-95 flex-shrink-0 transition-colors ${
              isMentor
                ? 'bg-teal-50 border-teal-200 text-teal-700 hover:bg-teal-100'
                : 'bg-cyan-50 border-cyan-200 text-cyan-700 hover:bg-cyan-100'
            } ${isSendingPhoto ? 'opacity-50 pointer-events-none' : ''}`}
          >
            <ImageIcon className="w-4.5 h-4.5" />
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </label>

          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder={
              isMentor
                ? 'Write a message to Mentor...'
                : verifiedSupportUid
                ? 'সমস্যার কথা লিখুন এবং স্ক্রিনশট দিন...'
                : 'আপনার UID নম্বর লিখুন (যেমন: 100001)...'
            }
            className={`flex-1 min-h-[44px] bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 ${
              isMentor ? 'focus:ring-teal-500/40 focus:border-teal-500' : 'focus:ring-cyan-500/40 focus:border-cyan-500'
            }`}
          />

          <button
            type="submit"
            disabled={isSending || !inputMessage.trim()}
            aria-label="Send message"
            className={`min-w-[44px] min-h-[44px] rounded-2xl text-white flex items-center justify-center shadow-sm active:scale-95 flex-shrink-0 disabled:opacity-45 transition-all ${
              isMentor
                ? 'bg-gradient-to-br from-[#0D9488] to-[#059669]'
                : 'bg-gradient-to-br from-[#0891B2] to-[#0284C7]'
            }`}
          >
            <Send className="w-4.5 h-4.5" />
          </button>
        </form>
      </div>

      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setZoomImageUrl(null)}
            className="absolute top-4 right-4 min-w-[44px] min-h-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
            aria-label="Close image preview"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomImageUrl}
            alt="Zoomed"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
