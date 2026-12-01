import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  ArrowLeft,
  Send,
  Image as ImageIcon,
  X,
  ShieldCheck,
  Headphones
} from 'lucide-react';
import { CustomerServiceLogo } from '../components/BrandLogos';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import { SupportCategory } from '../types';

const QUICK_STARTERS: Array<{ label: string; text: string; category: SupportCategory }> = [
  {
    label: 'Daily Salary Check (৳300+)',
    text: 'আসসালামু আলাইকুম, আমি আজকের Daily Agent Salary আবেদন করতে চাই। অনুগ্রহ করে আমার UID চেক করে দিন।',
    category: 'salary'
  },
  { label: 'Deposit not received yet', text: 'Deposit not received yet', category: 'deposit_problem' },
  { label: 'Withdrawal pending inquiry', text: 'Withdrawal pending inquiry', category: 'withdraw_problem' },
  { label: 'USDT Binance Pay check', text: 'USDT Binance Pay check', category: 'usdt_kyc' },
  { label: '50% Deposit Bonus inquiry', text: '50% Deposit Bonus inquiry', category: 'general' }
];

function inferClientSupportCategory(text: string): SupportCategory {
  const s = text.toLowerCase();
  if (/(salary|বেতন|স্যালারি|commission|refer|agent|টিম)/i.test(s)) return 'salary';
  if (/(deposit|trx|txid|bkash|nagad|রিচার্জ|ডিপোজিট)/i.test(s)) return 'deposit_problem';
  if (/(withdraw|payout|উইথড্র|টাকা আসে)/i.test(s)) return 'withdraw_problem';
  if (/(usdt|binance|trc20|kyc|nid)/i.test(s)) return 'usdt_kyc';
  if (/(password|login|otp|পাসওয়ার্ড)/i.test(s)) return 'account_password';
  return 'general';
}

export const LiveChat: React.FC = () => {
  const {
    user,
    supportMessages,
    sendSupportMessage,
    syncServerDataNow,
    goBack,
    setActiveTab,
    showToast
  } = useApp();

  const [inputMessage, setInputMessage] = useState('');
  const [isSendingPhoto, setIsSendingPhoto] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user.isLoggedIn || !user.id) {
      setActiveTab('login');
      return;
    }
    syncServerDataNow().catch(() => {});
  }, [user.isLoggedIn, user.id, setActiveTab, syncServerDataNow]);

  const myMessages =
    user.isLoggedIn && user.id
      ? supportMessages.filter((m) => m.userId === user.id && m.channel !== 'agent_line')
      : [];

  useEffect(() => {
    bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [myMessages.length]);

  const handleSend = async (
    overrideText?: string,
    imageUrl?: string,
    explicitCategory?: SupportCategory
  ) => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please log in first!');
      setActiveTab('login');
      return;
    }
    const text = (overrideText ?? inputMessage).trim();
    if (!text && !imageUrl) return;
    if (!overrideText) setInputMessage('');
    setIsSending(true);
    try {
      await sendSupportMessage({
        userId: user.id,
        userUid: user.uid || user.id,
        userNickname: user.nickname || user.phone || 'Member',
        userPhone: user.phone || user.email || '',
        sender: 'user',
        text,
        imageUrl,
        category: explicitCategory || inferClientSupportCategory(text)
      });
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
      showToast('Screenshot sent to Live Support!');
    } catch {
      showToast('Failed to send photo');
    } finally {
      setIsSendingPhoto(false);
      e.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-cyan-100 px-4 py-3 flex items-center justify-between shadow-2xs">
        <button
          type="button"
          onClick={() => goBack('customer-service')}
          className="p-2 -ml-1.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-700 hover:bg-cyan-50 active:scale-95 transition-all"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <CustomerServiceLogo size={28} />
          <div className="min-w-0">
            <h1 className="text-sm font-black tracking-tight text-slate-900 truncate">
              DESHI WIN Live Chat Support
            </h1>
            <div className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>24/7 Instant Desk • UID {user.uid || user.id}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('customer-service')}
          className="text-[10px] font-black text-cyan-700 bg-cyan-50 border border-cyan-200 px-2.5 py-1.5 rounded-full hover:bg-cyan-100 whitespace-nowrap"
        >
          Tickets
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col p-3 sm:p-4 max-w-md w-full mx-auto space-y-3">
        {/* Official Support Banner */}
        <div className="rounded-2xl overflow-hidden border border-cyan-200 shadow-2xs bg-white">
          <img
            src="/assets/aistudio/image_6065a046.png"
            alt="DESHI WIN 24/7 Live Support"
            referrerPolicy="no-referrer"
            className="w-full h-28 object-cover object-top block"
          />
        </div>

        {/* Verified Session Badge */}
        <div className="px-3.5 py-2 rounded-2xl bg-gradient-to-r from-[#0B2235] to-[#0891B2] text-white flex items-center justify-between text-[11px] shadow-xs">
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldCheck className="w-4 h-4 text-cyan-200" />
            <span>Logged-in ID:</span>
            <span className="font-mono font-black text-cyan-200">{user.uid || user.id}</span>
          </div>
          <span className="text-[10px] text-cyan-100 font-semibold truncate max-w-[140px]">
            {user.phone || user.nickname}
          </span>
        </div>

        {/* Messages Box */}
        <div className="flex-1 bg-white rounded-3xl border border-slate-200 shadow-xs flex flex-col min-h-[380px] max-h-[58vh] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {myMessages.length === 0 ? (
              <div className="text-center py-8 px-3 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-cyan-50 border border-cyan-100 flex items-center justify-center mx-auto">
                  <Headphones className="w-6 h-6 text-cyan-600" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-black text-slate-800">
                    Welcome to DESHI WIN Live Chat
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Type your message or upload a payment screenshot below. Messages appear instantly on our Admin support desk.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                  {QUICK_STARTERS.map((starter) => (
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
              </div>
            ) : (
              myMessages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  {m.sender === 'admin' && (
                    <span className="text-[10px] font-black text-cyan-700 mb-0.5 px-1">
                      {m.repliedByRole === 'mentor'
                        ? `Mentor • ${m.repliedByName || 'Support'}`
                        : 'DESHI WIN Support'}
                    </span>
                  )}
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed shadow-2xs space-y-2 ${
                      m.sender === 'user'
                        ? 'bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white rounded-tr-xs'
                        : 'bg-slate-50 text-slate-800 border border-slate-200 rounded-tl-xs'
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

          {/* Always-Accessible Quick Actions */}
          <div className="px-3 py-2 border-t border-slate-100 bg-white flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {QUICK_STARTERS.map((starter) => (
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

          {/* Instant Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 border-t border-slate-100 bg-slate-50/70 flex items-center gap-2"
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
              placeholder="Write your message here..."
              className="flex-1 bg-white border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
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
