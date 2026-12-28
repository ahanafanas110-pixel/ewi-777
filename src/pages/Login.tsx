import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft, Smartphone, Mail, Lock, Eye, EyeOff, Check, ShieldCheck, Ban, ChevronDown } from 'lucide-react';
import { getLanguageBadge, getTranslation } from '../utils/i18n';
import { Ewi777Logo, LanguageFlagBadge } from '../components/BrandLogos';
import { EventRewardsModal } from '../components/AccountIcons';
import { RegisterBonusBadge } from '../components/RegisterBonusBadge';
import { isValidBdLocalTenDigits, normalizeBdDigitsInput } from '../utils/phoneAndApi';

interface LoginProps {
  onOpenLanguage?: () => void;
}

export const Login: React.FC<LoginProps> = ({ onOpenLanguage }) => {
  const {
    user,
    login,
    setActiveTab,
    goBack,
    language,
    showToast,
    adminSettings,
    banNotice,
    clearBanNotice
  } = useApp();
  const SAVED_LOGIN_KEY = 'deshiwin_saved_login';
  const langBadge = getLanguageBadge(language);
  const [authMode, setAuthMode] = useState<'phone' | 'email'>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberPassword, setRememberPassword] = useState(true);
  const [countryCode, setCountryCode] = useState('+880');
  const [showCountryMenu, setShowCountryMenu] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_LOGIN_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        authMode?: 'phone' | 'email';
        countryCode?: string;
        phoneNumber?: string;
        email?: string;
        password?: string;
        rememberPassword?: boolean;
      };
      if (saved && saved.rememberPassword !== false) {
        if (saved.authMode === 'email' || saved.authMode === 'phone') {
          setAuthMode(saved.authMode);
        }
        if (saved.countryCode === '+880' || saved.countryCode === '+92') {
          setCountryCode(saved.countryCode);
        }
        if (typeof saved.phoneNumber === 'string') setPhoneNumber(saved.phoneNumber);
        if (typeof saved.email === 'string') setEmail(saved.email);
        if (typeof saved.password === 'string') setPassword(saved.password);
        setRememberPassword(true);
      }
    } catch {
      // Ignore malformed stored credentials
    }
  }, []);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showEventRewards, setShowEventRewards] = useState<boolean>(!user.isLoggedIn);
  const [banAlert, setBanAlert] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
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

    setIsSubmitting(true);
    try {
      const res = await login(target, password, rememberPassword);
      if (res.success) {
        try {
          if (rememberPassword) {
            localStorage.setItem(
              SAVED_LOGIN_KEY,
              JSON.stringify({
                authMode,
                countryCode,
                phoneNumber: authMode === 'phone' ? phoneNumber.trim() : '',
                email: authMode === 'email' ? email.trim() : '',
                password,
                rememberPassword: true,
                savedAt: Date.now()
              })
            );
          } else {
            localStorage.removeItem(SAVED_LOGIN_KEY);
          }
        } catch {
          // Storage unavailable
        }
      } else {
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
    }
  };

  const activeBanText = banAlert || banNotice;

  return (
    <div className="min-h-screen dw-ambient-canvas flex flex-col pb-24 text-zinc-100">
      {/* Luxury Obsidian & Electric Violet Header */}
      <div className="relative overflow-hidden dw-hero-vault pt-3 pb-10 px-4 rounded-b-[28px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-[320px] h-[200px] rounded-full bg-fuchsia-600/20 blur-[64px]"
        />
        <div className="relative flex items-center justify-between min-h-[60px] mb-5">
          {user.isLoggedIn ? (
            <button
              type="button"
              onClick={() => goBack('home')}
              aria-label="Back"
              className="relative z-20 p-2 -ml-1 min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-white hover:bg-white/[0.12] active:scale-95 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.25]" />
            </button>
          ) : (
            <div className="relative z-10 w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center shadow-[0_0_16px_rgba(239,68,68,0.3)]">
              <ShieldCheck className="w-4.5 h-4.5 text-violet-300" />
            </div>
          )}

          <div className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center pointer-events-none">
            <Ewi777Logo height={50} logoUrl={adminSettings.appLogoUrl} />
          </div>

          <button
            type="button"
            onClick={onOpenLanguage}
            className="relative z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.07] border border-white/[0.12] backdrop-blur-md text-xs font-bold text-white hover:bg-white/[0.14] active:scale-95 transition-all"
          >
            <LanguageFlagBadge code={language} size="sm" />
            <span>{langBadge.short}</span>
          </button>
        </div>

        <div className="relative z-10 px-1 mt-1 text-center">
          <h2 className="text-[28px] font-display font-extrabold tracking-tight text-white leading-none mb-2">
            {getTranslation(language, 'login')}
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed font-medium max-w-xs mx-auto">
            {getTranslation(language, 'loginSubtitle')} · {getTranslation(language, 'loginSubtitle2')}
          </p>
        </div>
      </div>

      {/* Main Obsidian Glass Card */}
      <div className="px-4 -mt-5 relative z-20 space-y-3.5">
        <div className="dw-glass-accent rounded-[24px] p-5">
          {activeBanText && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-400 space-y-1.5">
              <div className="flex items-start gap-2 text-xs font-bold">
                <Ban className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                <span>{activeBanText}</span>
              </div>
              <p className="text-[11px] font-medium text-rose-300/90 pl-6">
                এই অ্যাকাউন্টটি অ্যাডমিনিস্ট্রেটর দ্বারা ব্যান করা হয়েছে। লগইন করা যাবে না।
              </p>
            </div>
          )}

          {/* Segmented Pill Switcher: Phone Number vs Email */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#07060C] border border-white/[0.08] mb-5 gap-1">
            <button
              type="button"
              onClick={() => setAuthMode('phone')}
              className={`py-2.5 rounded-xl flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                authMode === 'phone'
                  ? 'dw-btn-primary text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 stroke-[2.25]" />
              <span>{getTranslation(language, 'phoneNumber')}</span>
            </button>

            <button
              type="button"
              onClick={() => setAuthMode('email')}
              className={`py-2.5 rounded-xl flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                authMode === 'email'
                  ? 'dw-btn-primary text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Mail className="w-3.5 h-3.5 stroke-[2.25]" />
              <span>{getTranslation(language, 'email')}</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {authMode === 'phone' ? (
              <div>
                <label className="flex items-center gap-2 text-[11.5px] font-semibold text-zinc-300 mb-2">
                  <Smartphone className="w-3.5 h-3.5 text-violet-400" />
                  <span>{getTranslation(language, 'phoneNumber')}</span>
                </label>
                <div className="flex gap-2">
                  <div className="relative min-w-[104px]">
                    <button
                      type="button"
                      onClick={() => setShowCountryMenu((v) => !v)}
                      className="w-full h-full bg-[#090811] border border-white/[0.1] rounded-xl px-2.5 py-3 text-xs font-bold text-zinc-100 flex items-center justify-between gap-1.5 hover:border-violet-400/50 transition-colors focus:outline-none focus:border-violet-400"
                    >
                      <span className="flex items-center gap-1.5">
                        <LanguageFlagBadge code={countryCode === '+880' ? 'bd' : 'pk'} />
                        <span className="font-mono font-bold tabular-nums">{countryCode}</span>
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
                    </button>
                    {showCountryMenu && (
                      <div className="absolute left-0 top-full mt-1.5 w-full bg-[#12101C] border border-violet-500/25 rounded-xl shadow-2xl z-20 overflow-hidden">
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
                            className={`w-full px-2.5 py-2.5 text-xs font-bold flex items-center gap-2 hover:bg-violet-500/20 ${
                              countryCode === opt.code ? 'bg-violet-500/15 text-violet-300' : 'text-zinc-300'
                            }`}
                          >
                            <LanguageFlagBadge code={opt.flag} />
                            <span className="font-mono tabular-nums">{opt.code}</span>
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
                    className="flex-1 bg-[#090811] border border-white/[0.1] rounded-xl px-3.5 py-3 text-sm font-mono font-semibold text-white placeholder-zinc-600 focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20 transition-all tabular-nums"
                    required
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="flex items-center gap-2 text-[11.5px] font-semibold text-zinc-300 mb-2">
                  <Mail className="w-3.5 h-3.5 text-violet-400" />
                  <span>{getTranslation(language, 'email')}</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={getTranslation(language, 'pleaseEnterEmail')}
                  className="w-full bg-[#090811] border border-white/[0.1] rounded-xl px-3.5 py-3 text-sm font-medium text-white placeholder-zinc-600 focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20 transition-all"
                  required
                />
              </div>
            )}

            <div>
              <label className="flex items-center gap-2 text-[11.5px] font-semibold text-zinc-300 mb-2">
                <Lock className="w-3.5 h-3.5 text-violet-400" />
                <span>{getTranslation(language, 'password')}</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={getTranslation(language, 'pleaseEnterPassword')}
                  className="w-full bg-[#090811] border border-white/[0.1] rounded-xl px-3.5 py-3 pr-11 text-sm font-medium text-white placeholder-zinc-600 focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20 transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                  className="absolute inset-y-0 right-3 flex items-center text-zinc-500 hover:text-violet-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-0.5">
              <button
                type="button"
                onClick={() => {
                  const next = !rememberPassword;
                  setRememberPassword(next);
                  if (!next) {
                    try {
                      localStorage.removeItem(SAVED_LOGIN_KEY);
                    } catch {}
                  }
                }}
                className="flex items-center gap-2 cursor-pointer select-none"
              >
                <div
                  className={`w-4 h-4 rounded-md flex items-center justify-center transition-colors ${
                    rememberPassword
                      ? 'bg-gradient-to-br from-fuchsia-500 to-violet-600 text-white shadow-[0_0_8px_rgba(239,68,68,0.45)]'
                      : 'border border-white/[0.18] bg-[#090811]'
                  }`}
                >
                  {rememberPassword && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
                <span className="text-zinc-400 font-medium">
                  {getTranslation(language, 'rememberPassword')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('forgot-password', '#/forgot-password');
                }}
                className="text-violet-300 font-semibold hover:text-fuchsia-300 transition-colors"
              >
                {getTranslation(language, 'forgotPassword')}
              </button>
            </div>

            <div className="pt-3 space-y-2.5">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 rounded-xl dw-btn-primary text-white font-display font-bold text-[15px] tracking-wide disabled:opacity-60"
              >
                {isSubmitting ? getTranslation(language, 'loggingIn') : getTranslation(language, 'login')}
              </button>

              <div className="w-full pt-1.5 group">
                <RegisterBonusBadge className="mb-0.5" />
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('register');
                    window.location.hash = '#/registration';
                  }}
                  className="w-full py-3.5 rounded-xl dw-btn-obsidian text-zinc-100 font-display font-semibold text-sm"
                >
                  {getTranslation(language, 'register')}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <EventRewardsModal
        isOpen={showEventRewards && !user.isLoggedIn}
        onLoginClick={() => setShowEventRewards(false)}
        onContinueBrowsing={() => setShowEventRewards(false)}
      />
    </div>
  );
};
