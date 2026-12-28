import React, { useEffect, useState } from 'react';
import { useApp, PASSWORD_REGEX, PASSWORD_RULE_MSG } from '../context/AppContext';
import {
  ArrowLeft,
  Smartphone,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Check,
  AlertCircle,
  ChevronDown,
  Headphones
} from 'lucide-react';
import { getLanguageBadge, getTranslation } from '../utils/i18n';
import { Ewi777Logo, LanguageFlagBadge } from '../components/BrandLogos';
import { SliderCaptchaModal } from '../components/SliderCaptchaModal';
import {
  apiUrl,
  isValidBdLocalTenDigits,
  normalizeBdDigitsInput
} from '../utils/phoneAndApi';

interface ForgotPasswordProps {
  onOpenLanguage?: () => void;
}

export const ForgotPassword: React.FC<ForgotPasswordProps> = ({ onOpenLanguage }) => {
  const {
    user,
    setActiveTab,
    goBack,
    language,
    showToast,
    adminSettings,
    sendSupportMessage
  } = useApp();
  const langBadge = getLanguageBadge(language);

  const [countryCode, setCountryCode] = useState('+880');
  const [showCountryMenu, setShowCountryMenu] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(true);

  const [captchaOpen, setCaptchaOpen] = useState(false);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [codeIssuedForPhone, setCodeIssuedForPhone] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [resetError, setResetError] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const buildFullPhone = (): string | null => {
    const cleanDigits = phoneNumber.replace(/\D/g, '').replace(/^0+/, '');
    if (countryCode === '+880') {
      if (!isValidBdLocalTenDigits(phoneNumber)) {
        showToast('Please enter a valid mobile number starting with 1');
        return null;
      }
      return `+880${cleanDigits}`;
    }
    if (countryCode === '+92') {
      if (!/^3\d{9}$/.test(cleanDigits)) {
        showToast('Please enter a valid Pakistani mobile number starting with 3 (10 digits)');
        return null;
      }
      return `+92${cleanDigits}`;
    }
    if (cleanDigits.length < 7 || cleanDigits.length > 14) {
      showToast('Please enter a valid mobile number');
      return null;
    }
    return `${countryCode}${cleanDigits}`;
  };

  const handleRequestCodeClick = () => {
    if (isSendingCode || resendCooldown > 0) return;
    setResetError('');
    const fullPhone = buildFullPhone();
    if (!fullPhone) return;
    setCaptchaOpen(true);
  };

  const handleCaptchaVerified = async () => {
    setCaptchaOpen(false);
    const fullPhone = buildFullPhone();
    if (!fullPhone || isSendingCode) return;

    setIsSendingCode(true);
    setResetError('');
    try {
      const res = await fetch(apiUrl('/api/auth/forgot-password/send-code'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: fullPhone })
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!res.ok || !data?.success) {
        const msg = data?.message || 'Unable to generate verification code. Please check your phone number.';
        setResetError(msg);
        showToast(msg);
        return;
      }
      setCodeIssuedForPhone(fullPhone);
      setResendCooldown(Math.max(45, Number(data.cooldownSeconds) || 60));
      showToast(data.message || 'Verification code generated! Contact Support to receive your 6-digit code.');
    } catch {
      const msg = 'Network error while requesting verification code. Please try again.';
      setResetError(msg);
      showToast(msg);
    } finally {
      setIsSendingCode(false);
    }
  };

  const handleContactSupportForCode = () => {
    const cleanDigits = phoneNumber.replace(/\D/g, '').replace(/^0+/, '');
    const label = cleanDigits ? `${countryCode}${cleanDigits}` : 'Not entered yet';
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
    sendSupportMessage({
      userId: chatUserId,
      userUid: user.isLoggedIn && user.uid ? user.uid : chatUserId,
      userNickname: user.isLoggedIn ? user.nickname || user.phone || 'Member' : label,
      userPhone: label,
      sender: 'user',
      channel: 'mentor_chat',
      category: 'account_password',
      text: `Forgot Password Verification Code Request — Account: ${label}. Please share my 6-digit password reset verification code.`
    }).catch(() => {});
    setActiveTab('live-chat', '#/live-chat?channel=mentor');
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isResetting) return;
    setPasswordError('');
    setResetError('');

    const fullPhone = buildFullPhone();
    if (!fullPhone) return;

    if (!PASSWORD_REGEX.test(newPassword)) {
      setPasswordError(PASSWORD_RULE_MSG);
      showToast(PASSWORD_RULE_MSG);
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError('New passwords do not match');
      showToast('New passwords do not match');
      return;
    }
    const cleanCode = verificationCode.replace(/\D/g, '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setResetError('Please enter the 6-digit verification code');
      showToast('Please enter the 6-digit verification code');
      return;
    }
    if (!agreePrivacy) {
      showToast('Please agree to Privacy Agreement');
      return;
    }

    setIsResetting(true);
    try {
      const res = await fetch(apiUrl('/api/auth/forgot-password/reset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: fullPhone,
          newPassword: newPassword.trim(),
          verificationCode: cleanCode
        })
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!res.ok || !data?.success) {
        const msg = data?.message || 'Password reset failed. Please verify your code and try again.';
        setResetError(msg);
        showToast(msg);
        return;
      }

      showToast(data.message || 'Password reset successfully! Please log in.');
      setNewPassword('');
      setConfirmPassword('');
      setVerificationCode('');
      setCodeIssuedForPhone('');
      setActiveTab('login', '#/login');
    } catch {
      const msg = 'Network error while resetting password. Please try again.';
      setResetError(msg);
      showToast(msg);
    } finally {
      setIsResetting(false);
    }
  };

  const showPwLiveError = newPassword.length > 0 && !PASSWORD_REGEX.test(newPassword);
  const showMismatchError = confirmPassword.length > 0 && confirmPassword !== newPassword;

  return (
    <div className="min-h-screen dw-ambient-canvas flex flex-col pb-24 text-zinc-100">
      {/* Luxury Obsidian & Electric Violet Header matching Login */}
      <div className="relative overflow-hidden dw-hero-vault pt-3 pb-10 px-4 rounded-b-[28px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-[320px] h-[200px] rounded-full bg-fuchsia-600/20 blur-[64px]"
        />
        <div className="relative flex items-center justify-between min-h-[60px] mb-5">
          <button
            type="button"
            onClick={() => goBack(user.isLoggedIn ? 'account' : 'login')}
            aria-label="Back"
            className="relative z-20 p-2 -ml-1 min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-white hover:bg-white/[0.12] active:scale-95 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.25]" />
          </button>

          <div className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center pointer-events-none">
            <Ewi777Logo height={48} logoUrl={adminSettings.appLogoUrl} />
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
          <h1 className="text-[26px] font-display font-extrabold tracking-tight text-white leading-tight mb-2">
            {getTranslation(language, 'forgotPasswordTitle')}
          </h1>
          <p className="text-xs text-zinc-400 leading-relaxed font-medium max-w-xs mx-auto">
            {getTranslation(language, 'forgotPasswordSubtitle')}
          </p>
        </div>
      </div>

      {/* Main Obsidian Glass Card */}
      <div className="px-4 -mt-5 relative z-20">
        <div className="dw-glass-accent rounded-[24px] p-5">
          {/* Centered Phone Reset Tab Header */}
          <div className="border-b border-white/[0.08] mb-5 flex justify-center">
            <div className="pb-3 flex items-center gap-2 text-xs font-bold relative text-violet-300">
              <div className="w-6 h-6 rounded-lg bg-violet-500/18 border border-violet-400/30 text-violet-300 flex items-center justify-center">
                <Smartphone className="w-3.5 h-3.5 stroke-[2.25]" />
              </div>
              <span>{getTranslation(language, 'phoneResetTab')}</span>
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-fuchsia-500 to-violet-500 rounded-full shadow-[0_0_10px_rgba(225,29,72,0.6)]" />
            </div>
          </div>

          <form onSubmit={handleResetSubmit} className="space-y-4">
            {/* Phone number */}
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
                    className="w-full h-full min-h-[44px] bg-[#090811] border border-white/[0.1] rounded-xl px-2.5 py-2.5 text-xs font-bold text-zinc-100 flex items-center justify-between gap-1.5 hover:border-violet-400/50 transition-colors focus:outline-none focus:border-violet-400"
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
                          className={`w-full min-h-[40px] px-2.5 py-2 text-xs font-bold flex items-center gap-2 hover:bg-violet-500/20 ${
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
                    if (resetError) setResetError('');
                  }}
                  placeholder={getTranslation(language, 'pleaseEnterPhone')}
                  className="flex-1 min-h-[44px] bg-[#090811] border border-white/[0.1] rounded-xl px-3.5 py-3 text-sm font-mono font-semibold text-white placeholder-zinc-600 focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20 transition-all tabular-nums"
                  required
                />
              </div>
            </div>

            {/* A new password */}
            <div>
              <label className="flex items-center gap-2 text-[11.5px] font-semibold text-zinc-300 mb-2">
                <Lock className="w-3.5 h-3.5 text-violet-400" />
                <span>{getTranslation(language, 'newPasswordLabel')}</span>
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                    if (resetError) setResetError('');
                  }}
                  placeholder={getTranslation(language, 'newPasswordLabel')}
                  className="w-full min-h-[44px] bg-[#090811] border border-white/[0.1] rounded-xl px-3.5 py-3 pr-11 text-sm font-medium text-white placeholder-zinc-600 focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20 transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-1 min-w-[40px] flex items-center justify-center text-zinc-500 hover:text-violet-300 transition-colors"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {(showPwLiveError || passwordError) && (
                <div className="mt-1.5 flex items-start gap-1.5 text-[11px] font-semibold text-rose-400 leading-snug">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  <span>{passwordError || PASSWORD_RULE_MSG}</span>
                </div>
              )}
            </div>

            {/* Confirm new password */}
            <div>
              <label className="flex items-center gap-2 text-[11.5px] font-semibold text-zinc-300 mb-2">
                <Lock className="w-3.5 h-3.5 text-violet-400" />
                <span>{getTranslation(language, 'confirmNewPasswordLabel')}</span>
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (resetError) setResetError('');
                  }}
                  placeholder={getTranslation(language, 'confirmNewPasswordLabel')}
                  className="w-full min-h-[44px] bg-[#090811] border border-white/[0.1] rounded-xl px-3.5 py-3 pr-11 text-sm font-medium text-white placeholder-zinc-600 focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20 transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute inset-y-0 right-1 min-w-[40px] flex items-center justify-center text-zinc-500 hover:text-violet-300 transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {showMismatchError && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Passwords do not match</span>
                </div>
              )}
            </div>

            {/* Verification Code with inline Send button */}
            <div>
              <label className="flex items-center gap-2 text-[11.5px] font-semibold text-zinc-300 mb-2">
                <ShieldCheck className="w-3.5 h-3.5 text-violet-400" />
                <span>{getTranslation(language, 'verificationCodeLabel')}</span>
              </label>
              <div className="flex items-center bg-[#090811] border border-white/[0.1] rounded-xl pl-3.5 pr-1.5 focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-500/20 transition-all">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={verificationCode}
                  onChange={(e) => {
                    setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (resetError) setResetError('');
                  }}
                  placeholder={getTranslation(language, 'enterConfirmationCode')}
                  className="flex-1 min-w-0 min-h-[44px] bg-transparent py-2.5 text-sm font-semibold text-white placeholder-zinc-600 focus:outline-none font-mono tracking-wider tabular-nums"
                  required
                />
                <button
                  type="button"
                  onClick={handleRequestCodeClick}
                  disabled={isSendingCode || resendCooldown > 0}
                  className="min-h-[34px] px-4 rounded-lg dw-btn-primary text-white font-bold text-xs disabled:opacity-60 whitespace-nowrap shrink-0 tabular-nums"
                >
                  {isSendingCode
                    ? '...'
                    : resendCooldown > 0
                      ? `${resendCooldown}s`
                      : getTranslation(language, 'sendCodeBtn')}
                </button>
              </div>

              {codeIssuedForPhone && (
                <div className="mt-2 p-3 rounded-2xl bg-violet-500/12 border border-violet-500/28 text-[11px] text-violet-300 space-y-1.5">
                  <p className="font-semibold leading-relaxed">
                    Verification code requested for <span className="font-mono font-bold text-white">{codeIssuedForPhone}</span>. Contact 24/7 Live Support or Admin to receive your 6-digit code.
                  </p>
                  <button
                    type="button"
                    onClick={handleContactSupportForCode}
                    className="inline-flex items-center gap-1.5 font-bold text-fuchsia-300 hover:underline"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    <span>Open 24/7 Support Chat to Get Code →</span>
                  </button>
                </div>
              )}
            </div>

            {resetError && (
              <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{resetError}</span>
              </div>
            )}

            {/* Privacy Agreement */}
            <div className="pt-1">
              <div className="flex items-start gap-2.5 select-none">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={agreePrivacy}
                  onClick={() => setAgreePrivacy((prev) => !prev)}
                  className="flex items-start gap-2.5 text-left cursor-pointer focus:outline-none"
                >
                  <span
                    className={`w-4 h-4 rounded-md mt-0.5 flex items-center justify-center transition-colors flex-shrink-0 ${
                      agreePrivacy
                        ? 'bg-gradient-to-br from-fuchsia-500 to-violet-600 text-white shadow-[0_0_8px_rgba(239,68,68,0.45)]'
                        : 'border border-white/[0.18] bg-[#090811]'
                    }`}
                  >
                    {agreePrivacy && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span className="text-xs text-zinc-400 leading-tight">
                    {getTranslation(language, 'agreePrivacy')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('privacy-&-risk');
                    window.location.hash = '#/privacy-&-risk';
                  }}
                  className="text-xs text-violet-300 font-semibold hover:text-fuchsia-300 hover:underline leading-tight text-left"
                >
                  {getTranslation(language, 'privacyAgreement')}
                </button>
              </div>
            </div>

            {/* Reset CTA Button */}
            <div className="pt-3 space-y-2.5">
              <button
                type="submit"
                disabled={isResetting}
                className="w-full min-h-[48px] py-3.5 rounded-xl dw-btn-primary text-white font-display font-bold text-[15px] tracking-wide disabled:opacity-60"
              >
                {isResetting ? 'Resetting...' : getTranslation(language, 'resetBtn')}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs font-semibold text-zinc-400">
                <button
                  type="button"
                  onClick={() => setActiveTab('login', '#/login')}
                  className="text-violet-300 hover:text-fuchsia-300 hover:underline py-1"
                >
                  Back to Login
                </button>
                <button
                  type="button"
                  onClick={handleContactSupportForCode}
                  className="text-zinc-400 hover:text-violet-300 hover:underline py-1 flex items-center gap-1"
                >
                  <Headphones className="w-3.5 h-3.5" />
                  <span>24/7 Support</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <SliderCaptchaModal
        isOpen={captchaOpen}
        onSuccess={handleCaptchaVerified}
        onClose={() => setCaptchaOpen(false)}
      />
    </div>
  );
};
