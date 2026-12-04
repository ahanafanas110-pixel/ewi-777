import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft, Smartphone, Mail, Lock, Eye, EyeOff, Check, ShieldCheck, Ban, ChevronDown } from 'lucide-react';
import { getLanguageBadge, getTranslation } from '../utils/i18n';
import { Ewi777Logo, LanguageFlagBadge } from '../components/BrandLogos';
import { EventRewardsModal } from '../components/AccountIcons';
import { SliderCaptchaModal } from '../components/SliderCaptchaModal';
import { isValidBdLocalTenDigits, normalizeBdDigitsInput } from '../utils/phoneAndApi';

interface LoginProps {
  onOpenLanguage?: () => void;
}

export const Login: React.FC<LoginProps> = ({ onOpenLanguage }) => {
  const {
    user,
    login,
    sendSupportMessage,
    requestPasswordRecovery,
    setActiveTab,
    goBack,
    language,
    showToast,
    adminSettings,
    banNotice,
    clearBanNotice
  } = useApp();
  const langBadge = getLanguageBadge(language);
  const [authMode, setAuthMode] = useState<'phone' | 'email'>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberPassword, setRememberPassword] = useState(true);
  const [countryCode, setCountryCode] = useState('+880');
  const [showCountryMenu, setShowCountryMenu] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [captchaOpen, setCaptchaOpen] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<string | null>(null);
  const [showEventRewards, setShowEventRewards] = useState<boolean>(!user.isLoggedIn);
  const [banAlert, setBanAlert] = useState<string | null>(null);

  const handleForgotPasswordToMentor = () => {
    let chatUserId = user.isLoggedIn && user.id ? user.id : '';
    if (!chatUserId) {
      try {
        const existing = localStorage.getItem('ewi777_guest_chat_id');
        chatUserId =
          existing && existing.startsWith('guest_rec_')
            ? existing
            : `guest_rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        localStorage.setItem('ewi777_guest_chat_id', chatUserId);
      } catch {
        chatUserId = `guest_rec_${Date.now().toString(36)}`;
      }
    }
    const targetInput =
      authMode === 'phone'
        ? phoneNumber.trim()
          ? `${countryCode}${phoneNumber.trim().replace(/^0+/, '')}`
          : ''
        : email.trim();
    const label = targetInput || 'Not entered yet';
    if (targetInput && authMode === 'phone') {
      requestPasswordRecovery(targetInput, 'Auto forgot-password request sent from Login page').catch(() => {});
    }
    sendSupportMessage({
      userId: chatUserId,
      userUid: user.isLoggedIn && user.uid ? user.uid : chatUserId,
      userNickname: user.isLoggedIn ? user.nickname || user.phone || 'Member' : targetInput || 'Forgot Password User',
      userPhone: targetInput || user.phone || 'Guest',
      sender: 'user',
      channel: 'mentor_chat',
      category: 'account_password',
      suppressAutoReply: true,
      text: `Forgot Password Request — Account: ${label}. Please help recover/reset my login password.`
    }).catch(() => {});
    showToast('Forgot password request sent to Mentor!');
    setActiveTab('live-chat', '#/live-chat?channel=mentor');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setBanAlert(null);
    clearBanNotice();
    if (authMode === 'phone') {
      if (countryCode === '+880' && !isValidBdLocalTenDigits(phoneNumber)) {
        showToast('Please enter a valid mobile number starting with 1');
        return;
      }
      const cleanDigits = phoneNumber.replace(/\D/g, '').replace(/^0+/, '');
      if (countryCode === '+92' && !/^3\d{9}$/.test(cleanDigits)) {
        showToast('Please enter a valid Pakistani mobile number starting with 3 (10 digits)');
        return;
      }
      if (countryCode !== '+880' && countryCode !== '+92' && (cleanDigits.length < 7 || cleanDigits.length > 14)) {
        showToast('Please enter a valid mobile number');
        return;
      }
    }
    const cleanedPhone = phoneNumber.trim();
    const target =
      authMode === 'phone'
        ? cleanedPhone.startsWith('+')
          ? cleanedPhone
          : `${countryCode}${cleanedPhone.replace(/^0+/, '')}`
        : email.trim();
    if (!target || !password) {
      showToast('Please enter phone/email and password');
      return;
    }
    setPendingTarget(target);
    setCaptchaOpen(true);
  };

  const handleCaptchaVerified = async () => {
    setCaptchaOpen(false);
    if (!pendingTarget || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await login(pendingTarget, password, rememberPassword);
      if (!res.success) {
        const lower = res.message.toLowerCase();
        if (lower.includes('banned') || res.message.includes('ব্যান')) {
          setBanAlert(
            res.message ||
              'আপনার আইডি ব্যান করা হয়েছে! বিস্তারিত জানতে কাস্টমার কেয়ারে যোগাযোগ করুন।'
          );
        }
        showToast(res.message);
      }
    } finally {
      setIsSubmitting(false);
      setPendingTarget(null);
    }
  };

  const activeBanText = banAlert || banNotice;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col pb-24">
      {/* Light Cyan-Teal Gradient Header */}
      <div className="bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white pt-3 pb-8 px-4 rounded-b-[2rem] shadow-md">
        <div className="relative flex items-center justify-between min-h-[62px] mb-4">
          {user.isLoggedIn ? (
            <button
              type="button"
              onClick={() => goBack('home')}
              aria-label="Back"
              className="relative z-20 p-2 -ml-1.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
            </button>
          ) : (
            <div className="relative z-10 w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-white" />
            </div>
          )}

          <div className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center pointer-events-none">
            <Ewi777Logo height={48} logoUrl={adminSettings.appLogoUrl} />
          </div>

          <button
            onClick={onOpenLanguage}
            className="relative z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-bold text-white hover:bg-white/30 active:scale-95 transition-all"
          >
            <LanguageFlagBadge code={language} size="sm" />
            <span>{langBadge.short}</span>
          </button>
        </div>

        <div className="px-1 mt-2">
          <h2 className="text-2xl font-black tracking-tight mb-2">
            {getTranslation(language, 'login')}
          </h2>
          <p className="text-xs text-cyan-50 leading-relaxed font-normal">
            {getTranslation(language, 'loginSubtitle')}
            <br />
            {getTranslation(language, 'loginSubtitle2')}
          </p>
        </div>
      </div>

      {/* Main Card Content */}
      <div className="px-4 -mt-3">
        <div className="bg-white rounded-3xl p-5 shadow-xs border border-cyan-100">
          {activeBanText && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1.5 shadow-2xs">
              <div className="flex items-start gap-2 text-xs font-black">
                <Ban className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>{activeBanText}</span>
              </div>
              <p className="text-[11px] font-semibold text-rose-600 pl-6">
                এই অ্যাকাউন্টটি অ্যাডমিনিস্ট্রেটর দ্বারা ব্যান করা হয়েছে। লগইন করা যাবে না।
              </p>
            </div>
          )}

          {/* Tabs: Phone Number vs Email */}
          <div className="grid grid-cols-2 border-b border-slate-100 mb-6">
            <button
              type="button"
              onClick={() => setAuthMode('phone')}
              className={`pb-3 flex flex-col items-center gap-1 text-sm font-bold relative transition-colors ${
                authMode === 'phone' ? 'text-cyan-700' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                  authMode === 'phone' ? 'bg-cyan-50 text-cyan-600' : 'text-slate-400'
                }`}
              >
                <Smartphone className="w-4 h-4 stroke-[2.5]" />
              </div>
              <span>{getTranslation(language, 'phoneNumber')}</span>
              {authMode === 'phone' && (
                <div className="absolute bottom-0 left-4 right-4 h-0.5 bg-cyan-600 rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setAuthMode('email')}
              className={`pb-3 flex flex-col items-center gap-1 text-sm font-bold relative transition-colors ${
                authMode === 'email' ? 'text-cyan-700' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                  authMode === 'email' ? 'bg-cyan-50 text-cyan-600' : 'text-slate-400'
                }`}
              >
                <Mail className="w-4 h-4 stroke-[2.5]" />
              </div>
              <span>{getTranslation(language, 'email')}</span>
              {authMode === 'email' && (
                <div className="absolute bottom-0 left-4 right-4 h-0.5 bg-cyan-600 rounded-full" />
              )}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {authMode === 'phone' ? (
              <div>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2">
                  <div className="w-5 h-5 rounded bg-cyan-50 text-cyan-600 flex items-center justify-center">
                    <Smartphone className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                  <span>{getTranslation(language, 'phoneNumber')}</span>
                </label>
                <div className="flex gap-2">
                  <div className="relative min-w-[104px]">
                    <button
                      type="button"
                      onClick={() => setShowCountryMenu((v) => !v)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2.5 text-xs font-bold text-slate-800 flex items-center justify-between gap-1.5 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    >
                      <span className="flex items-center gap-1.5">
                        <LanguageFlagBadge code={countryCode === '+880' ? 'bd' : 'pk'} />
                        <span className="font-mono font-black">{countryCode}</span>
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    {showCountryMenu && (
                      <div className="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg z-20 overflow-hidden">
                        {[
                          { code: '+880', flag: 'bd' as const },
                          { code: '+92', flag: 'pk' as const }
                        ].map((opt) => (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => {
                              setCountryCode(opt.code);
                              setPhoneNumber('');
                              setShowCountryMenu(false);
                            }}
                            className={`w-full px-2.5 py-2 text-xs font-black flex items-center gap-2 hover:bg-cyan-50 ${
                              countryCode === opt.code ? 'bg-cyan-50 text-cyan-800' : 'text-slate-700'
                            }`}
                          >
                            <LanguageFlagBadge code={opt.flag} />
                            <span className="font-mono">{opt.code}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phoneNumber}
                    onChange={(e) => {
                      let val = e.target.value.replace(/\D/g, '');
                      if (countryCode === '+880') {
                        val = normalizeBdDigitsInput(val);
                      } else {
                        if (val.startsWith('92') && val.length > 10) val = val.slice(2);
                        if (val.startsWith('0')) val = val.slice(1);
                        val = val.slice(0, 10);
                      }
                      setPhoneNumber(val);
                    }}
                    placeholder={countryCode === '+880' ? '1XXXXXXXXX' : '3XXXXXXXXX'}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-3 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    required
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2">
                  <div className="w-5 h-5 rounded bg-cyan-50 text-cyan-600 flex items-center justify-center">
                    <Mail className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                  <span>{getTranslation(language, 'email')}</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={getTranslation(language, 'pleaseEnterEmail')}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-3 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  required
                />
              </div>
            )}

            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2">
                <div className="w-5 h-5 rounded bg-cyan-50 text-cyan-600 flex items-center justify-center">
                  <Lock className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>{getTranslation(language, 'password')}</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={getTranslation(language, 'pleaseEnterPassword')}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-3 pr-10 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <div
                  onClick={() => setRememberPassword(!rememberPassword)}
                  className={`w-4 h-4 rounded-full flex items-center justify-center transition-colors ${
                    rememberPassword ? 'bg-cyan-600 text-white' : 'border border-slate-300'
                  }`}
                >
                  {rememberPassword && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
                <span className="text-slate-600 font-medium">
                  {getTranslation(language, 'rememberPassword')}
                </span>
              </label>

              <button
                type="button"
                onClick={handleForgotPasswordToMentor}
                className="text-cyan-700 font-semibold hover:underline"
              >
                {getTranslation(language, 'forgotPassword')}
              </button>
            </div>

            <div className="pt-4 space-y-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-bold text-sm shadow-md active:scale-98 transition-all hover:brightness-105 tracking-wide disabled:opacity-60"
              >
                {isSubmitting ? getTranslation(language, 'loggingIn') : getTranslation(language, 'login')}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('register');
                  window.location.hash = '#/registration';
                }}
                className="w-full py-3.5 rounded-full border border-cyan-300 text-cyan-700 font-bold text-sm hover:bg-cyan-50 active:scale-98 transition-all"
              >
                {getTranslation(language, 'register')}
              </button>
            </div>
          </form>
        </div>
      </div>

      <SliderCaptchaModal
        isOpen={captchaOpen}
        onSuccess={handleCaptchaVerified}
        onClose={() => {
          setCaptchaOpen(false);
          setPendingTarget(null);
        }}
      />

      <EventRewardsModal
        isOpen={showEventRewards && !user.isLoggedIn}
        onLoginClick={() => setShowEventRewards(false)}
        onContinueBrowsing={() => setShowEventRewards(false)}
      />
    </div>
  );
};
