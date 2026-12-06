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
  CheckCircle2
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
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-cyan-100 px-4 py-3 flex items-center justify-between shadow-2xs">
          <button
            type="button"
            onClick={() => goBack(user.isLoggedIn ? 'customer-service' : 'login')}
            className="p-2 -ml-1.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-700 hover:bg-cyan-50 active:scale-95 transition-all"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          </button>

          <h1 className="text-base font-black tracking-tight text-slate-900">
            Customer Service
          </h1>

          <button
            type="button"
            onClick={() => setActiveTab(user.isLoggedIn ? 'home' : 'login', user.isLoggedIn ? '#/' : '#/login')}
            className="p-2 -mr-1.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-cyan-700 hover:bg-cyan-50 active:scale-95 transition-all"
            aria-label="Home"
          >
            <Home className="w-5 h-5 stroke-[2.3]" />
          </button>
        </header>

        <div className="max-w-md w-full mx-auto p-4 space-y-4">
          <div className="rounded-3xl overflow-hidden border border-cyan-200 shadow-sm bg-white">
            <img
              src="/assets/media/image_6065a046.png"
              alt="DESHI WIN 24/7 Customer Support"
              referrerPolicy="no-referrer"
              className="w-full h-44 object-cover object-top block"
            />
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs divide-y divide-slate-100 overflow-hidden">
            <button
              type="button"
              onClick={() => openChatChannel('support')}
              className="w-full px-4 py-4 flex items-center justify-between text-left hover:bg-cyan-50/50 active:bg-cyan-50 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0891B2] to-[#0D9488] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                  <MessageCircle className="w-5 h-5 stroke-[2.4]" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black text-slate-900">LiveChat</div>
                  <div className="text-[11px] text-slate-500 font-medium">
                    24/7 Official Support &amp; Account Recovery
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-cyan-700 flex-shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => openChatChannel('mentor_chat')}
              className="w-full px-4 py-4 flex items-center justify-between text-left hover:bg-cyan-50/50 active:bg-cyan-50 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                  <Users className="w-5 h-5 stroke-[2.4]" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black text-slate-900">Mentor Chat</div>
                  <div className="text-[11px] text-slate-500 font-medium">
                    Direct Mentor Guidance, Team Salary &amp; VIP Assistance
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-teal-700 flex-shrink-0" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ================= FULL-SCREEN ACTIVE CHAT INTERFACE =================
  const isMentor = chatChannel === 'mentor_chat';
  // Mentor Panel hides Deposit not received yet / Withdrawal pending inquiry chips
  const visibleQuickStarters = isMentor
    ? QUICK_STARTERS.filter(
        (s) => s.category !== 'deposit_problem' && s.category !== 'withdraw_problem'
      )
    : QUICK_STARTERS;

  return (
    <div className="h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-cyan-100 px-4 py-3 flex items-center justify-between shadow-2xs flex-shrink-0">
        <button
          type="button"
          onClick={() => {
            setIsHubView(true);
            window.location.hash = '#/live-chat?view=hub';
          }}
          className="p-2 -ml-1.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-700 hover:bg-cyan-50 active:scale-95 transition-all"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <CustomerServiceLogo size={28} />
          <div className="min-w-0">
            <h1 className="text-sm font-black tracking-tight text-slate-900 truncate">
              {isMentor ? 'DESHI WIN Mentor Chat' : 'DESHI WIN Live Chat'}
            </h1>
            <div className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>{isMentor ? 'Mentor Team Online' : '24/7 Support Desk Online'}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openChatChannel(isMentor ? 'support' : 'mentor_chat')}
          className="text-[10px] font-black text-cyan-700 bg-cyan-50 border border-cyan-200 px-2.5 py-1.5 rounded-full hover:bg-cyan-100 whitespace-nowrap"
        >
          {isMentor ? 'LiveChat' : 'Mentor'}
        </button>
      </header>

      <div className="flex-1 flex flex-col max-w-md w-full mx-auto overflow-hidden">
        {!isMentor && (
          <div
            className={`px-3.5 py-2 text-[11px] font-bold border-b flex items-center justify-between gap-2 flex-shrink-0 ${
              verifiedSupportUid
                ? 'bg-emerald-50/90 border-emerald-200 text-emerald-800'
                : 'bg-cyan-50/90 border-cyan-100 text-cyan-900'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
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
                className="px-2.5 py-1 rounded-full bg-cyan-600 text-white text-[10px] font-black flex-shrink-0 hover:bg-cyan-700 active:scale-95"
              >
                Send UID: {user.uid}
              </button>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {myMessages.length === 0 ? (
            <div className="text-center py-8 px-3 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-cyan-50 border border-cyan-100 flex items-center justify-center mx-auto">
                {isMentor ? (
                  <Users className="w-6 h-6 text-teal-600" />
                ) : (
                  <Headphones className="w-6 h-6 text-cyan-600" />
                )}
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-black text-slate-800">
                  {isMentor ? 'Welcome to Mentor Chat' : 'DESHI WIN Customer Service'}
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed max-w-xs mx-auto">
                  {isMentor
                    ? 'Ask your Mentor directly about agent salary, referrals, or VIP help.'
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
                      className="px-2.5 py-1.5 rounded-full bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-[10px] font-bold text-cyan-800 active:scale-95 transition-all"
                    >
                      {starter.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            myMessages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                {m.sender === 'admin' && (
                  <span className="text-[10px] font-black text-cyan-700 mb-0.5 px-1">
                    {m.repliedByRole === 'mentor' || isMentor
                      ? `Mentor • ${m.repliedByName || 'Support'}`
                      : 'DESHI WIN Support'}
                  </span>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed shadow-2xs space-y-2 ${
                    m.sender === 'user'
                      ? 'bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white rounded-tr-xs'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-tl-xs'
                  }`}
                >
                  {m.imageUrl && (
                    <img
                      src={m.imageUrl}
                      alt="Support attachment"
                      referrerPolicy="no-referrer"
                      onClick={() => setZoomImageUrl(m.imageUrl!)}
                      className="max-w-[200px] max-h-[200px] rounded-xl object-cover cursor-pointer border border-white/30"
                    />
                  )}
                  {m.text && <div className="break-words whitespace-pre-line">{m.text}</div>}
                </div>
                <span className="text-[10px] text-slate-400 mt-0.5 px-1">
                  {m.timestamp
                    ? new Date(m.timestamp).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false
                      })
                    : m.time}
                </span>
              </div>
            ))
          )}
          <div ref={bottomAnchorRef} />
        </div>

        {/* Quick Starters (Only show in Mentor Chat or after Support UID is verified) */}
        {(isMentor || verifiedSupportUid) && visibleQuickStarters.length > 0 && (
          <div className="px-3 py-2 border-t border-slate-100 bg-white flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-shrink-0">
            {visibleQuickStarters.map((starter) => (
              <button
                key={starter.label}
                type="button"
                disabled={isSending}
                onClick={() => handleSend(starter.text, undefined, starter.category)}
                className={`flex-shrink-0 px-2.5 py-1 rounded-full border text-[10px] font-black transition-all active:scale-95 ${
                  starter.category === 'salary'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                    : 'bg-cyan-50 border-cyan-200 text-cyan-800 hover:bg-cyan-100'
                }`}
              >
                {starter.label}
              </button>
            ))}
          </div>
        )}

        {/* Message Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 flex-shrink-0"
        >
          <label
            title="Send photo from gallery"
            className={`w-10 h-10 rounded-2xl bg-cyan-50 border border-cyan-200 text-cyan-700 flex items-center justify-center cursor-pointer hover:bg-cyan-100 active:scale-95 flex-shrink-0 ${
              isSendingPhoto ? 'opacity-50 pointer-events-none' : ''
            }`}
          >
            <ImageIcon className="w-4 h-4" />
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
            className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <button
            type="submit"
            disabled={isSending || !inputMessage.trim()}
            className="w-10 h-10 rounded-2xl bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white flex items-center justify-center shadow-xs active:scale-95 flex-shrink-0 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setZoomImageUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white"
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
