import React, { useEffect, useMemo, useState } from 'react';
import { normalizePhone, useApp } from '../context/AppContext';
import {
  ArrowLeft,
  Send,
  ChevronRight,
  Copy,
  Wallet,
  Lock,
  Smartphone,
  ShieldCheck,
  Gift,
  Users,
  ExternalLink,
  X,
  MessageCircle,
  BookOpen,
  ShieldAlert,
  TicketCheck,
  LogIn,
  Upload
} from 'lucide-react';
import { CustomerServiceLogo } from '../components/BrandLogos';
import { DepositPastelIcon, WithdrawPastelIcon } from '../components/AccountIcons';
import { BeginnerGuideModal } from '../components/GuideAndPolicyModals';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import { SupportTicket } from '../types';

type SupportTopicId =
  | 'deposit_not_received'
  | 'withdrawal_problem'
  | 'salary_inquiry'
  | 'change_login_password'
  | 'ewallet_info'
  | 'add_usdt'
  | 'agent_consultation'
  | 'telegram_cs'
  | 'apply_50_bonus'
  | 'join_telegram_channel';

export const CustomerService: React.FC = () => {
  const {
    user,
    depositRequests,
    withdrawRequests,
    usdtBindRequests,
    adminSettings,
    setActiveTab,
    goBack,
    showToast,
    supportTickets,
    submitSupportTicket,
    submitUsdtBindRequest,
    sendSupportMessage
  } = useApp();

  const [selectedTopic, setSelectedTopic] = useState<SupportTopicId | null>(null);
  const [showGuideModal, setShowGuideModal] = useState(false);

  const [issueTrxId, setIssueTrxId] = useState('');
  const [issueAmount, setIssueAmount] = useState('');
  const [issueNote, setIssueNote] = useState('');

  // Strict 5-field ADD USDT ADDRESS state (NO video field)
  const [usdtGameId, setUsdtGameId] = useState(user.uid || '');
  const [usdtAddressDraft, setUsdtAddressDraft] = useState('');
  const [usdtScreenshot, setUsdtScreenshot] = useState('');
  const [idCardFront, setIdCardFront] = useState('');
  const [idCardBack, setIdCardBack] = useState('');
  const [isSubmittingUsdt, setIsSubmittingUsdt] = useState(false);

  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);

  useEffect(() => {
    const syncTopicFromUrl = () => {
      const hash = window.location.hash || '';
      const qIdx = hash.indexOf('?');
      const params = new URLSearchParams(qIdx >= 0 ? hash.slice(qIdx) : window.location.search);
      const t = params.get('topic');
      if (t === 'add_usdt') {
        setSelectedTopic('add_usdt');
      }
    };
    syncTopicFromUrl();
    window.addEventListener('hashchange', syncTopicFromUrl);
    return () => window.removeEventListener('hashchange', syncTopicFromUrl);
  }, []);

  useEffect(() => {
    if (user.uid && !usdtGameId) {
      setUsdtGameId(user.uid);
    }
  }, [user.uid, usdtGameId]);

  const openLiveChatPage = () => {
    setActiveTab('live-chat', '#/live-chat');
  };

  if (!user.isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-12">
        <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-cyan-100 px-4 py-3 flex items-center justify-between shadow-2xs">
          <button
            type="button"
            onClick={() => goBack('home')}
            className="p-2 -ml-1.5 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-700 hover:bg-cyan-50"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          </button>
          <div className="flex items-center gap-2">
            <CustomerServiceLogo size={26} />
            <h1 className="text-sm font-black tracking-tight text-slate-900">
              Deshi Win Customer Service
            </h1>
          </div>
          <div className="w-8" />
        </div>

        <div className="max-w-md mx-auto p-6 mt-10">
          <div className="bg-white rounded-3xl p-6 border border-cyan-100 shadow-sm text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-cyan-50 border border-cyan-100 flex items-center justify-center mx-auto">
              <Lock className="w-8 h-8 text-cyan-700" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-black text-slate-900">Login Required</h2>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Please log in to your Deshi Win account first to contact Customer Service, submit Deposit/Withdrawal tickets, or open Live Chat with your UID.
              </p>
            </div>
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('login', '#/login')}
                className="w-full py-3 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-xs shadow-md flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Log In to Continue</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('register', '#/register')}
                className="w-full py-2.5 rounded-full bg-slate-100 text-slate-700 font-bold text-xs hover:bg-slate-200"
              >
                Create New Account
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const normPhone = normalizePhone(user.phone || '');
  const myDeposits = depositRequests.filter(
    (d) =>
      d.userId === user.id ||
      (normPhone && d.senderNumber && normalizePhone(d.senderNumber) === normPhone)
  );
  const myWithdraws = withdrawRequests.filter(
    (w) =>
      w.userId === user.id ||
      (normPhone && w.userPhone && normalizePhone(w.userPhone) === normPhone)
  );
  const myTickets = useMemo(
    () =>
      supportTickets
        .filter((t) => t.userId === user.id || (user.uid && t.uid === user.uid))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)),
    [supportTickets, user.id, user.uid]
  );

  const myUsdtBinds = useMemo(
    () =>
      (usdtBindRequests || [])
        .filter((r) => r.userId === user.id || (user.uid && r.uid === user.uid))
        .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0)),
    [usdtBindRequests, user.id, user.uid]
  );

  const compressUsdtDoc = async (file: File): Promise<string> => {
    const steps: Array<[number, number]> = [
      [780, 0.72],
      [560, 0.62],
      [420, 0.5]
    ];
    for (const [dim, quality] of steps) {
      const dataUrl = await compressImageFileToDataUrl(file, dim, quality);
      if (dataUrl && dataUrl.length <= 260000) return dataUrl;
    }
    return '';
  };

  const remainingTurnover = Math.max(0, (user.turnoverRequired || 0) - (user.turnoverCompleted || 0));

  const telegramChannelLink =
    adminSettings.supportLink?.trim() || 'https://t.me/deshiwinofficial';
  const telegramAgentLink =
    adminSettings.supportLink?.trim() || 'https://t.me/deshiwinsupport';

  const supportItems: Array<{
    id: SupportTopicId;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'deposit_not_received',
      title: 'Deposit Not Received',
      subtitle: 'Check TRX ID status & escalate pending deposit with UID',
      icon: <DepositPastelIcon size={20} />
    },
    {
      id: 'withdrawal_problem',
      title: 'Withdrawal problem',
      subtitle: 'Check queue, turnover requirement & submit ticket to Admin',
      icon: <WithdrawPastelIcon size={20} />
    },
    {
      id: 'salary_inquiry',
      title: 'Daily Agent Salary Inquiry',
      subtitle: 'Instant IP/VPN downline audit & daily salary application',
      icon: <Users className="w-4 h-4 stroke-[2.5]" />
    },
    {
      id: 'change_login_password',
      title: 'Change Login Password',
      subtitle: 'Reset password or recover forgotten credentials',
      icon: <Lock className="w-4 h-4 stroke-[2.5]" />
    },
    {
      id: 'ewallet_info',
      title: 'E-Wallet Information',
      subtitle: 'bKash & Nagad 1-account wallet binding guide',
      icon: <Smartphone className="w-4 h-4 stroke-[2.5]" />
    },
    {
      id: 'add_usdt',
      title: 'ADD USDT ADDRESS',
      subtitle: 'Verify Game ID, USDT Address & KYC ID card documents',
      icon: <Wallet className="w-4 h-4 stroke-[2.5]" />
    },
    {
      id: 'agent_consultation',
      title: 'Deshi Win Agent Consultation',
      subtitle: 'Daily agent salary tiers & team commission guide',
      icon: <Users className="w-4 h-4 stroke-[2.5]" />
    },
    {
      id: 'telegram_cs',
      title: 'Telegram Customer Service',
      subtitle: 'Connect directly with live Deshi Win support desk',
      icon: <Send className="w-4 h-4 stroke-[2.3]" />
    },
    {
      id: 'apply_50_bonus',
      title: 'Apply 50% Bonus',
      subtitle: 'Gift code promotions (৳50 welcome bonus paused)',
      icon: <Gift className="w-4 h-4 stroke-[2.3]" />
    },
    {
      id: 'join_telegram_channel',
      title: 'Join Telegram Channel',
      subtitle: 'Official daily signals, gift codes & updates',
      icon: <Send className="w-4 h-4 stroke-[2.3]" />
    }
  ];

  const handleSubmitUrgentTicket = async (
    topic: SupportTicket['topic'],
    label: string,
    overrideMsg?: string
  ) => {
    if (isSubmittingTicket) return;
    setIsSubmittingTicket(true);
    try {
      const cleanTrx = issueTrxId.trim();
      const cleanAmt = issueAmount.trim();
      const cleanNote = (overrideMsg || issueNote).trim();
      const message = cleanNote || `${label}${cleanTrx ? ` (TRX: ${cleanTrx})` : ''}`;

      const res = await submitSupportTicket({
        topic,
        trxId: cleanTrx || undefined,
        orderId: cleanTrx || undefined,
        amount: cleanAmt || undefined,
        message
      });

      if (res.success) {
        setIssueTrxId('');
        setIssueAmount('');
        setIssueNote('');
        setSelectedTopic(null);
        showToast(`${label} submitted with UID ${user.uid}!`);
      } else {
        showToast(res.message || 'Could not submit ticket');
      }
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const copyText = (val: string, msg: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    showToast(msg);
  };

  const activeTopicMeta = supportItems.find((s) => s.id === selectedTopic);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-12">
      {/* Top Navbar */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-cyan-100 px-4 py-3 flex items-center justify-between shadow-2xs">
        <button
          type="button"
          onClick={() => goBack('account')}
          className="relative z-20 p-2 -ml-1.5 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-700 hover:bg-cyan-50 active:scale-95 transition-all cursor-pointer"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>

        <div className="flex items-center gap-2">
          <CustomerServiceLogo size={28} />
          <h1 className="text-base font-black tracking-tight text-slate-900">
            Deshi Win Customer Service
          </h1>
        </div>

        <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full whitespace-nowrap">
          UID {user.uid}
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="px-4 pt-3">
        <div className="bg-white rounded-2xl p-1 border border-slate-200 shadow-2xs grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('customer-service', '#/customer-service')}
            className="py-2.5 rounded-xl text-xs font-black transition-all bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white shadow-xs"
          >
            Self-Service Center
          </button>
          <button
            type="button"
            onClick={openLiveChatPage}
            className="py-2.5 rounded-xl text-xs font-black transition-all text-slate-600 hover:bg-cyan-50/50"
          >
            DESHI WIN Live Chat
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="bg-white rounded-3xl shadow-xs border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          {supportItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedTopic(item.id)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-cyan-50/40 active:bg-cyan-50 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500 to-teal-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {item.subtitle}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0 ml-2" />
            </button>
          ))}

          {/* LIVE CHAT SUPPORT — Directly Below Join Telegram Channel */}
          <button
            type="button"
            onClick={openLiveChatPage}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left bg-gradient-to-r from-cyan-50/80 via-white to-teal-50/70 hover:bg-cyan-50 transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#2563EB] to-[#0891B2] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                <MessageCircle className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900 truncate flex items-center gap-1.5">
                  <span>LIVE CHAT SUPPORT</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-black uppercase">
                    24/7
                  </span>
                </div>
                <div className="text-[11px] text-cyan-800 font-semibold truncate">
                  Open dedicated DESHI WIN Live Chat (/live-chat)
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-cyan-700 flex-shrink-0 ml-2" />
          </button>

          {/* Beginner's Guide quick access */}
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-cyan-50/40 active:bg-cyan-50 transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                <BookOpen className="w-4 h-4 stroke-[2.3]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 truncate">
                  Beginner&apos;s Guide &amp; Rules
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Registration, betting, recharge, withdraw &amp; rules
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0 ml-2" />
          </button>

          {/* Privacy & Risk direct route (/privacy-&-risk) */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('privacy-&-risk', '#/privacy-&-risk');
            }}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-cyan-50/40 active:bg-cyan-50 transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0891B2] to-[#0D9488] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                <ShieldAlert className="w-4 h-4 stroke-[2.3]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 truncate">
                  Privacy &amp; Risk Disclosure
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Official privacy terms &amp; financial risk policy (/privacy-&amp;-risk)
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0 ml-2" />
          </button>
        </div>

        {/* 24/7 Support Banner Card */}
        <button
          type="button"
          onClick={openLiveChatPage}
          className="w-full rounded-3xl overflow-hidden border border-cyan-200 shadow-xs bg-white block active:scale-99 transition-transform text-left"
        >
          <img
            src="/assets/aistudio/image_6065a046.png"
            alt="24/7 Live Chat Support"
            referrerPolicy="no-referrer"
            className="w-full h-32 object-cover object-top block"
          />
        </button>

        {/* Quick Account Diagnostics Card */}
        <div className="bg-white rounded-3xl p-4 border border-cyan-100 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-cyan-600" />
              <span>Quick Account Status</span>
            </span>
            <span className="text-[11px] font-mono font-bold text-slate-500">
              UID {user.uid}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 text-center tabular-nums">
            <div className="bg-slate-50 rounded-2xl p-2 border border-slate-200">
              <div className="text-[10px] text-slate-500 font-semibold">Pending Dep</div>
              <div className="text-sm font-black text-slate-900">
                {myDeposits.filter((d) => d.status === 'pending' || d.status === 'processing').length}
              </div>
            </div>
            <div className="bg-slate-50 rounded-2xl p-2 border border-slate-200">
              <div className="text-[10px] text-slate-500 font-semibold">Pending WD</div>
              <div className="text-sm font-black text-slate-900">
                {myWithdraws.filter((w) => w.status === 'pending' || w.status === 'processing').length}
              </div>
            </div>
            <div className="bg-slate-50 rounded-2xl p-2 border border-slate-200">
              <div className="text-[10px] text-slate-500 font-semibold">Turnover Left</div>
              <div className="text-sm font-black text-cyan-700">
                ৳{remainingTurnover.toFixed(0)}
              </div>
            </div>
          </div>
        </div>

        {/* My Submitted Support Tickets */}
        {myTickets.length > 0 && (
          <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <TicketCheck className="w-4 h-4 text-cyan-700" />
                <span>My Submitted Tickets ({myTickets.length})</span>
              </span>
              <span className="text-[10px] font-mono text-slate-500">UID {user.uid}</span>
            </div>
            <div className="space-y-2">
              {myTickets.slice(0, 6).map((t) => (
                <div
                  key={t.id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-slate-900 uppercase text-[11px]">
                      {t.topic.replace(/_/g, ' ')}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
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
                  {(t.trxId || t.amount) && (
                    <div className="text-[10px] font-mono text-slate-600">
                      {t.trxId ? `TRX/Order: ${t.trxId}` : ''}
                      {t.trxId && t.amount ? ' • ' : ''}
                      {t.amount ? `Amount: ৳${t.amount}` : ''}
                    </div>
                  )}
                  <div className="text-slate-700 font-medium break-words">{t.message}</div>
                  {t.adminReply && (
                    <div className="p-2 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-900 font-semibold text-[11px]">
                      Admin Reply: {t.adminReply}
                    </div>
                  )}
                  <div className="text-[10px] text-slate-400">{t.time}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Problem Resolution Drawer */}
      {selectedTopic && activeTopicMeta && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-cyan-100 max-h-[88vh] flex flex-col overflow-hidden text-slate-900">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500 to-teal-600 text-white flex items-center justify-center">
                  {activeTopicMeta.icon}
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900">{activeTopicMeta.title}</h3>
                  <p className="text-[11px] text-slate-500">UID {user.uid} • Support Submission</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedTopic(null)}
                className="p-1.5 rounded-full hover:bg-slate-200/70 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {selectedTopic === 'deposit_not_received' && (
                <>
                  <div className="p-3.5 rounded-2xl bg-cyan-50 border border-cyan-200 space-y-1.5 text-slate-700 leading-relaxed">
                    <div className="font-black text-cyan-900">How to resolve Deposit Not Received:</div>
                    <p>1. Verify your bKash/Nagad/Binance receipt has the exact <strong>TRX / Order ID</strong>.</p>
                    <p>2. Standard deposit verification takes <strong>5 to 30 minutes</strong> during peak hours.</p>
                    <p>3. Submit your details below to send this directly with your <strong>UID ({user.uid})</strong> to Admin Finance Desk.</p>
                  </div>

                  {myDeposits.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-extrabold text-slate-700">Your Recent Deposits:</div>
                      {myDeposits.slice(0, 3).map((d) => (
                        <div key={d.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                          <div>
                            <div className="font-bold text-slate-800">{d.method} · ৳{d.amount}</div>
                            <div className="text-[10px] font-mono text-slate-500">TRX: {d.trxId}</div>
                          </div>
                          <span className={`font-black uppercase text-[10px] ${
                            d.status === 'approved' ? 'text-emerald-600' : d.status === 'rejected' ? 'text-rose-600' : 'text-cyan-700'
                          }`}>
                            {d.status === 'approved' ? 'completed' : d.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2.5 pt-1">
                    <input
                      type="text"
                      value={issueTrxId}
                      onChange={(e) => setIssueTrxId(e.target.value)}
                      placeholder="Enter TRX ID / Order ID"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold uppercase text-slate-800"
                    />
                    <input
                      type="number"
                      value={issueAmount}
                      onChange={(e) => setIssueAmount(e.target.value)}
                      placeholder="Deposit Amount (৳)"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800"
                    />
                    <textarea
                      rows={2}
                      value={issueNote}
                      onChange={(e) => setIssueNote(e.target.value)}
                      placeholder="Write any additional details about your deposit..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-800"
                    />
                    <button
                      type="button"
                      disabled={isSubmittingTicket}
                      onClick={() => handleSubmitUrgentTicket('deposit_not_received', 'Deposit Not Received')}
                      className="w-full py-3 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-xs shadow-md disabled:opacity-60"
                    >
                      {isSubmittingTicket ? 'Submitting...' : 'Submit Deposit Ticket to Admin'}
                    </button>
                  </div>
                </>
              )}

              {selectedTopic === 'withdrawal_problem' && (
                <>
                  <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 space-y-1.5 text-slate-700 leading-relaxed">
                    <div className="font-black text-sky-900">Why Withdrawal might be delayed or blocked:</div>
                    <p>1. <strong>Turnover Requirement:</strong> Your remaining turnover must be ৳0. Current remaining: <strong className="text-cyan-700">৳{remainingTurnover.toFixed(2)}</strong>.</p>
                    <p>2. <strong>Wallet Mismatch:</strong> Ensure your bound bKash/Nagad number is active for Cash-In / Personal.</p>
                    <p>3. <strong>Processing Window:</strong> Payouts settle in 5–15 minutes once verified.</p>
                  </div>

                  {myWithdraws.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-extrabold text-slate-700">Your Recent Withdrawals:</div>
                      {myWithdraws.slice(0, 3).map((w) => (
                        <div key={w.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                          <div>
                            <div className="font-bold text-slate-800">{w.method} · ৳{w.amount}</div>
                            <div className="text-[10px] font-mono text-slate-500">{w.number}</div>
                          </div>
                          <span className="font-black uppercase text-[10px] text-cyan-700">{w.status}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <input
                    type="text"
                    value={issueTrxId}
                    onChange={(e) => setIssueTrxId(e.target.value)}
                    placeholder="Withdrawal Order ID (Optional)"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold uppercase text-slate-800"
                  />
                  <input
                    type="number"
                    value={issueAmount}
                    onChange={(e) => setIssueAmount(e.target.value)}
                    placeholder="Withdrawal Amount (৳ Optional)"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800"
                  />
                  <textarea
                    rows={2}
                    value={issueNote}
                    onChange={(e) => setIssueNote(e.target.value)}
                    placeholder="Describe withdrawal issue or order number..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-800"
                  />
                  <button
                    type="button"
                    disabled={isSubmittingTicket}
                    onClick={() => handleSubmitUrgentTicket('withdrawal_problem', 'Withdrawal Problem')}
                    className="w-full py-3 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-xs shadow-md disabled:opacity-60"
                  >
                    {isSubmittingTicket ? 'Submitting...' : 'Submit Withdrawal Problem to Admin'}
                  </button>
                </>
              )}

              {selectedTopic === 'salary_inquiry' && (
                <>
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5 text-slate-700 leading-relaxed">
                    <div className="font-black text-emerald-900">Daily Agent Salary Eligibility (৳300+):</div>
                    <p>1. Minimum <strong>5 active deposit members</strong> across Levels 1–3 with ৳3,000+ total team deposit.</p>
                    <p>2. Each downline level requires at least <strong>25% deposit balance</strong>.</p>
                    <p>3. <strong>1 Account per IP, No VPN:</strong> Multiple IDs on one IP or VPN accounts disqualify daily salary.</p>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      setSelectedTopic(null);
                      await sendSupportMessage({
                        userId: user.id,
                        userUid: user.uid,
                        userNickname: user.nickname || user.phone || 'Member',
                        userPhone: user.phone || user.email || 'Member',
                        sender: 'user',
                        category: 'salary',
                        text: `আসসালামু আলাইকুম, আমি আজকের Daily Agent Salary আবেদন করতে চাই। আমার UID: ${user.uid}`
                      });
                      openLiveChatPage();
                    }}
                    className="w-full py-3 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black text-xs shadow-md active:scale-98"
                  >
                    Instant Salary Check via Live Chat →
                  </button>

                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <div className="text-[11px] font-black text-slate-600 uppercase">Or Submit Formal Salary Ticket:</div>
                    <textarea
                      rows={2}
                      value={issueNote}
                      onChange={(e) => setIssueNote(e.target.value)}
                      placeholder="Write your team details or salary request..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-800"
                    />
                    <button
                      type="button"
                      disabled={isSubmittingTicket}
                      onClick={() => handleSubmitUrgentTicket('salary_inquiry', 'Daily Agent Salary Inquiry')}
                      className="w-full py-2.5 rounded-full bg-slate-900 text-cyan-300 font-black text-xs disabled:opacity-60"
                    >
                      {isSubmittingTicket ? 'Submitting...' : 'Submit Salary Ticket to Admin'}
                    </button>
                  </div>
                </>
              )}

              {selectedTopic === 'change_login_password' && (
                <>
                  <div className="p-3.5 rounded-2xl bg-cyan-50 border border-cyan-200 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-black text-slate-900">Know your current password?</div>
                      <div className="text-[11px] text-slate-500">Update it instantly inside security settings</div>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedTopic(null);
                        setActiveTab('change-login-password', '#/change-login-password');
                      }}
                      className="px-3.5 py-2 rounded-full bg-cyan-600 text-white font-black text-[11px] whitespace-nowrap"
                    >
                      Change Now
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="font-black text-slate-900 flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-cyan-600" />
                      <span>Password Reset / Recovery</span>
                    </div>
                    <p className="text-xs font-semibold text-slate-600 leading-relaxed">
                      Need help resetting your password? Open Live Chat to message our support desk with your UID ({user.uid}).
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        setSelectedTopic(null);
                        await sendSupportMessage({
                          userId: user.id,
                          userUid: user.uid,
                          userNickname: user.nickname || user.phone || 'Member',
                          userPhone: user.phone || user.email || 'Member',
                          sender: 'user',
                          text: 'Hello, I need help resetting or recovering my account password.'
                        });
                        openLiveChatPage();
                      }}
                      className="w-full py-3 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-xs shadow-md active:scale-98"
                    >
                      Open Live Chat Support →
                    </button>
                  </div>
                </>
              )}

              {selectedTopic === 'ewallet_info' && (
                <>
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5 text-slate-700 leading-relaxed">
                    <div className="font-black text-emerald-900">E-Wallet Security &amp; Binding Rules:</div>
                    <p>• Each bKash or Nagad wallet number can only be bound to <strong>one Deshi Win account</strong> globally.</p>
                    <p>• Bound bKash: <strong className="font-mono">{user.boundBkash || 'Not bound yet'}</strong></p>
                    <p>• Bound Nagad: <strong className="font-mono">{user.boundNagad || 'Not bound yet'}</strong></p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedTopic(null);
                      setActiveTab('withdraw', '#/withdraw');
                    }}
                    className="w-full py-3 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-xs shadow-md"
                  >
                    Open Withdraw Wallet Manager →
                  </button>
                </>
              )}

              {selectedTopic === 'add_usdt' && (
                <div className="space-y-3.5">
                  <div className="p-3 rounded-2xl bg-cyan-50 border border-cyan-200 text-slate-700 leading-relaxed space-y-1">
                    <div className="font-black text-cyan-900">ADD USDT ADDRESS Verification</div>
                    <p>
                      Complete all 5 fields below. Admin will review your documents before binding your USDT withdrawal address.
                    </p>
                  </div>

                  {myUsdtBinds.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-extrabold text-slate-700">Your USDT Verification Status:</div>
                      {myUsdtBinds.slice(0, 3).map((req) => (
                        <div
                          key={req.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-slate-900 truncate">
                              {req.usdtAddress}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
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
                          {req.status === 'rejected' && req.rejectionReason && (
                            <div className="text-[11px] font-semibold text-rose-600">
                              Reason: {req.rejectionReason}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (isSubmittingUsdt) return;
                      if (!usdtGameId.trim() || !usdtAddressDraft.trim()) {
                        showToast('Please enter DESHI WIN Game Id and USDT ADDRESS');
                        return;
                      }
                      if (!usdtScreenshot || !idCardFront || !idCardBack) {
                        showToast('Please upload all 3 required verification screenshots');
                        return;
                      }
                      setIsSubmittingUsdt(true);
                      try {
                        const res = await submitUsdtBindRequest({
                          gameUid: usdtGameId.trim(),
                          usdtAddress: usdtAddressDraft.trim(),
                          network: 'TRC20',
                          addressScreenshot: usdtScreenshot,
                          idFrontImage: idCardFront,
                          idBackImage: idCardBack
                        });
                        if (res.success) {
                          setUsdtAddressDraft('');
                          setUsdtScreenshot('');
                          setIdCardFront('');
                          setIdCardBack('');
                        }
                      } finally {
                        setIsSubmittingUsdt(false);
                      }
                    }}
                    className="space-y-3"
                  >
                    <div>
                      <label className="block font-black text-slate-800 mb-1">DESHI WIN Game Id</label>
                      <input
                        type="text"
                        value={usdtGameId}
                        onChange={(e) => setUsdtGameId(e.target.value)}
                        placeholder="Enter your DESHI WIN Game Id / UID"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        required
                      />
                    </div>

                    <div>
                      <label className="block font-black text-slate-800 mb-1">USDT ADDRESS</label>
                      <input
                        type="text"
                        value={usdtAddressDraft}
                        onChange={(e) => setUsdtAddressDraft(e.target.value.trim())}
                        placeholder="Paste your personal USDT (TRC20) address"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        required
                      />
                    </div>

                    {[
                      {
                        label: 'USDT ADDRESS SCREENSHORT',
                        value: usdtScreenshot,
                        setter: setUsdtScreenshot
                      },
                      {
                        label: 'IDENTITY CARD (FRONT SIDE)',
                        value: idCardFront,
                        setter: setIdCardFront
                      },
                      {
                        label: 'IDENTITY CARD (BACK SIDE)',
                        value: idCardBack,
                        setter: setIdCardBack
                      }
                    ].map((doc) => (
                      <div key={doc.label}>
                        <label className="block font-black text-slate-800 mb-1">{doc.label}</label>
                        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-dashed border-cyan-300 cursor-pointer hover:bg-cyan-50/40">
                          <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                            <Upload className="w-4 h-4 text-cyan-700" />
                            <span>{doc.value ? 'Image attached ✓ (Tap to change)' : `Upload ${doc.label}`}</span>
                          </span>
                          {doc.value && (
                            <img
                              src={doc.value}
                              alt={doc.label}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 flex-shrink-0"
                            />
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              const compressed = await compressUsdtDoc(file);
                              if (!compressed) {
                                showToast('Image too large, please pick a smaller photo');
                                return;
                              }
                              doc.setter(compressed);
                            }}
                          />
                        </label>
                      </div>
                    ))}

                    <button
                      type="submit"
                      disabled={isSubmittingUsdt}
                      className="w-full py-3 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-xs shadow-md disabled:opacity-60"
                    >
                      {isSubmittingUsdt ? 'Submitting Verification...' : 'Submit ADD USDT ADDRESS'}
                    </button>
                  </form>
                </div>
              )}

              {selectedTopic === 'agent_consultation' && (
                <>
                  <div className="p-3.5 rounded-2xl bg-cyan-50 border border-cyan-200 space-y-1.5 text-slate-700 leading-relaxed">
                    <div className="font-black text-cyan-900">Deshi Win Official 3 Level Salary Consultation:</div>
                    <p>• Earn <strong>3 Level Salary</strong> from <strong>৳300</strong> (5 recharge members / ৳3,000+ team deposit) up to <strong>৳100,000</strong> (1,000 members).</p>
                    <p>• Minimum <strong>25% deposit</strong> under your team &amp; own deposit is strictly required.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        setSelectedTopic(null);
                        setActiveTab('salary', '#/salary');
                      }}
                      className="py-3 rounded-full bg-slate-900 text-cyan-300 font-black text-xs"
                    >
                      Open Agent Salary →
                    </button>
                    <button
                      onClick={async () => {
                        setSelectedTopic(null);
                        await sendSupportMessage({
                          userId: user.id,
                          userUid: user.uid,
                          userNickname: user.nickname || user.phone || 'Member',
                          userPhone: user.phone || user.email || 'Member',
                          sender: 'user',
                          text: 'I need Deshi Win Agent Consultation with a Teacher'
                        });
                        openLiveChatPage();
                      }}
                      className="py-3 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-xs"
                    >
                      Ask Teacher Live
                    </button>
                  </div>
                </>
              )}

              {selectedTopic === 'telegram_cs' && (
                <>
                  <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 space-y-1.5 text-slate-700 leading-relaxed">
                    <div className="font-black text-sky-900">Official Telegram Customer Service:</div>
                    <p>• Your UID: <strong className="font-mono">{user.uid}</strong></p>
                    {adminSettings.supportPhone && (
                      <p>• Support Line: <strong className="font-mono">{adminSettings.supportPhone}</strong></p>
                    )}
                    <p>• Deposit/Withdrawal screenshot &amp; TRX ID</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        setSelectedTopic(null);
                        openLiveChatPage();
                      }}
                      className="py-3 rounded-full bg-slate-100 text-slate-800 font-black text-xs flex items-center justify-center gap-1"
                    >
                      <span>Open Live Chat</span>
                    </button>
                    <a
                      href={telegramAgentLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-3 rounded-full bg-[#229ED9] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md"
                    >
                      <span>Open Telegram</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </>
              )}

              {selectedTopic === 'apply_50_bonus' && (
                <>
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5 text-slate-700 leading-relaxed">
                    <div className="font-black text-amber-900">৳50 Deposit Bonus Temporarily Paused</div>
                    <p>
                      The ৳50 Deposit Welcome Bonus event is currently paused. You can still redeem active Gift Codes or claim your Extra First Deposit tier box!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTopic(null);
                      setActiveTab('gifts', '#/gifts');
                    }}
                    className="w-full py-3 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-xs shadow-md"
                  >
                    Open Gift Codes →
                  </button>
                </>
              )}

              {selectedTopic === 'join_telegram_channel' && (
                <>
                  <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 space-y-1.5 text-slate-700 leading-relaxed">
                    <div className="font-black text-sky-900">Deshi Win Official Telegram Channel:</div>
                    <p>• Receive daily WinGo signal alerts &amp; Aviator streak highlights</p>
                    <p>• Get instant drops of limited-claim Gift Codes every day</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => copyText(telegramChannelLink, 'Channel link copied!')}
                      className="py-3 rounded-full bg-slate-100 text-slate-800 font-black text-xs flex items-center justify-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Link</span>
                    </button>
                    <a
                      href={telegramChannelLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-3 rounded-full bg-[#229ED9] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md"
                    >
                      <span>Join Channel</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <BeginnerGuideModal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
        onOpenRiskDisclosure={() => {
          setShowGuideModal(false);
          setActiveTab('privacy-&-risk', '#/privacy-&-risk');
        }}
      />
    </div>
  );
};
