import React, { useState, useEffect } from 'react';
import { useApp, PASSWORD_REGEX, PASSWORD_RULE_MSG } from '../context/AppContext';
import { ArrowLeft, Smartphone, Lock, Eye, EyeOff, Gift, Check, AlertCircle, ChevronDown } from 'lucide-react';
import { getLanguageBadge, getTranslation } from '../utils/i18n';
import { Ewi777Logo, LanguageFlagBadge } from '../components/BrandLogos';
import { SliderCaptchaModal } from '../components/SliderCaptchaModal';
import {
  apiUrl,
  isValidBdLocalTenDigits,
  normalizeBdDigitsInput
} from '../utils/phoneAndApi';
import { findUserByInviteCodeInFirebase } from '../lib/firebase';

interface RegisterProps {
  onOpenLanguage?: () => void;
}

export const Register: React.FC<RegisterProps> = ({ onOpenLanguage }) => {
  const { user, allUsers, register, setActiveTab, goBack, language, showToast, invitationParam, adminSettings } = useApp();
  const langBadge = getLanguageBadge(language);
  const registrationDisabled = adminSettings.registrationEnabled === false;
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(true);
  const [countryCode, setCountryCode] = useState('+880');
  const [showCountryMenu, setShowCountryMenu] = useState(false);

  const [passwordError, setPasswordError] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [remoteInviteState, setRemoteInviteState] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [captchaOpen, setCaptchaOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const urlCode =
      invitationParam ||
      sessionStorage.getItem('win777_invite_code') ||
      '';
    if (urlCode) {
      setInviteCode(urlCode);
    }
  }, [invitationParam]);

  useEffect(() => {
    const codeUp = inviteCode.trim().toUpperCase();
    if (!codeUp) {
      setRemoteInviteState('idle');
      return;
    }
    const localHit = allUsers.some(
      (u) =>
        (u.inviteCode && u.inviteCode.trim().toUpperCase() === codeUp) ||
        (u.uid && u.uid.trim().toUpperCase() === codeUp)
    );
    if (localHit) {
      setRemoteInviteState('valid');
      return;
    }

    let cancelled = false;
    setRemoteInviteState('checking');
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(apiUrl(`/api/referrals/validate?code=${encodeURIComponent(codeUp)}`));
        const ct = res.headers.get('content-type') || '';
        const data = res.ok && ct.includes('application/json') ? await res.json().catch(() => null) : null;
        if (!cancelled && data?.valid) {
          setRemoteInviteState('valid');
          return;
        }
      } catch {}
      try {
        const fbMatch = await findUserByInviteCodeInFirebase(codeUp);
        if (!cancelled) {
          setRemoteInviteState(fbMatch ? 'valid' : 'invalid');
        }
      } catch {
        if (!cancelled) setRemoteInviteState('invalid');
      }
    }, 260);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [inviteCode, allUsers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setPasswordError('');
    setInviteError('');

    if (!phoneNumber.trim()) {
      showToast('Please enter your phone number');
      return;
    }
    if (countryCode === '+880' && !isValidBdLocalTenDigits(phoneNumber)) {
      showToast('Please enter a valid mobile number starting with 1');
      return;
    }
    const digitsOnly = phoneNumber.replace(/\D/g, '').replace(/^0+/, '');
    if (countryCode === '+92' && !/^3\d{9}$/.test(digitsOnly)) {
      showToast('Please enter a valid Pakistani mobile number starting with 3 (10 digits)');
      return;
    }
    if (countryCode !== '+880' && countryCode !== '+92' && (digitsOnly.length < 7 || digitsOnly.length > 14)) {
      showToast('Please enter a valid mobile number');
      return;
    }
    if (!PASSWORD_REGEX.test(password)) {
      setPasswordError(PASSWORD_RULE_MSG);
      showToast(PASSWORD_RULE_MSG);
      return;
    }
    if (password !== confirmPassword) {
      showToast('Passwords do not match');
      return;
    }
    if (!agreePrivacy) {
      showToast('Please agree to Privacy Agreement');
      return;
    }

    const codeUp = inviteCode.trim().toUpperCase();
    if (!codeUp) {
      setInviteError('Refer Code is not Valid');
      showToast('Refer Code is not Valid');
      return;
    }
    const localMatch = allUsers.some(
      (u) =>
        (u.inviteCode && u.inviteCode.trim().toUpperCase() === codeUp) ||
        (u.uid && u.uid.trim().toUpperCase() === codeUp)
    );
    if (!localMatch && remoteInviteState !== 'valid') {
      if (remoteInviteState === 'checking') {
        showToast('Checking invite code...');
        return;
      }
      // Last-chance direct lookup before rejecting
      let serverValid = false;
      try {
        const r = await fetch(apiUrl(`/api/referrals/validate?code=${encodeURIComponent(codeUp)}`));
        const d = await r.json().catch(() => null);
        serverValid = Boolean(r.ok && d?.valid);
      } catch {}
      if (!serverValid) {
        const fbMatch = await findUserByInviteCodeInFirebase(codeUp).catch(() => null);
        serverValid = Boolean(fbMatch);
      }
      if (!serverValid) {
        setRemoteInviteState('invalid');
        setInviteError('Refer Code is not Valid');
        showToast('Refer Code is not Valid');
        return;
      }
      setRemoteInviteState('valid');
    }

    setCaptchaOpen(true);
  };

  const handleCaptchaVerified = async () => {
    setCaptchaOpen(false);
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const cleaned = phoneNumber.trim();
      const fullPhone = cleaned.startsWith('+') ? cleaned : `${countryCode}${cleaned.replace(/^0+/, '')}`;
      const res = await register(fullPhone, password, inviteCode.trim());
      if (!res.success) {
        const upper = res.message.toUpperCase();
        if (upper.includes('INVITE CODE') || upper.includes('REFER CODE')) {
          setInviteError('Refer Code is not Valid');
        }
        showToast(res.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const showPwLiveError = password.length > 0 && !PASSWORD_REGEX.test(password);

  return (
    <div className="min-h-screen bg-[#050507] flex flex-col pb-24">
      {/* Matte Black & Royal Purple Header matching Login */}
      <div className="bg-gradient-to-br from-[#08080C] via-[#0F0C18] to-[#1A1130] text-white pt-3 pb-8 px-4 rounded-b-2xl border-b border-violet-500/25 shadow-md">
        <div className="relative flex items-center justify-between min-h-[62px] mb-4">
          <button
            type="button"
            onClick={() => goBack(user.isLoggedIn ? 'home' : 'login')}
            aria-label="Back"
            className="relative z-20 p-2 -ml-1.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          </button>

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
            {getTranslation(language, 'register')}
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed font-normal">
            {getTranslation(language, 'registerSubtitle')}
          </p>
        </div>
      </div>

      {/* Main Card Content */}
      <div className="px-4 -mt-3">
        <div className="bg-[#0D0D12] rounded-2xl p-5 shadow-xs border border-violet-500/20">
          <div className="border-b border-white/[0.06] mb-6 flex justify-center">
            <div className="pb-3 flex flex-col items-center gap-1 text-sm font-bold relative text-violet-400">
              <div className="w-7 h-7 rounded-lg bg-violet-500/12 text-violet-400 flex items-center justify-center">
                <Smartphone className="w-4 h-4 stroke-[2.5]" />
              </div>
              <span>{getTranslation(language, 'registerPhoneTab')}</span>
              <div className="absolute bottom-0 left-2 right-2 h-0.5 bg-violet-500 rounded-full" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Phone Number */}
            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-zinc-300 mb-2">
                <div className="w-5 h-5 rounded bg-violet-500/12 text-violet-400 flex items-center justify-center">
                  <Smartphone className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>{getTranslation(language, 'phoneNumber')}</span>
              </label>
              <div className="flex gap-2">
                <div className="relative min-w-[104px]">
                  <button
                    type="button"
                    onClick={() => setShowCountryMenu((v) => !v)}
                    className="w-full bg-[#111117] border border-white/[0.09] rounded-xl px-2.5 py-2.5 text-xs font-bold text-zinc-100 flex items-center justify-between gap-1.5 focus:outline-none focus:ring-1 focus:ring-violet-500"
                  >
                    <span className="flex items-center gap-1.5">
                      <LanguageFlagBadge code={countryCode === '+880' ? 'bd' : 'pk'} />
                      <span className="font-mono font-black">{countryCode}</span>
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                  </button>
                  {showCountryMenu && (
                    <div className="absolute left-0 top-full mt-1 w-full bg-[#0D0D12] border border-white/[0.09] rounded-xl shadow-lg z-20 overflow-hidden">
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
                          className={`w-full px-2.5 py-2 text-xs font-black flex items-center gap-2 hover:bg-violet-500/18 ${
                            countryCode === opt.code ? 'bg-violet-500/12 text-violet-400' : 'text-zinc-300'
                          }`}
                        >
                          <LanguageFlagBadge code={opt.flag} />
                          <span className="font-mono">{opt.code}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative flex-1">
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
                    className="w-full bg-[#111117] border border-white/[0.09] rounded-xl px-3 py-3 text-xs font-semibold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Set Password */}
            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-zinc-300 mb-2">
                <div className="w-5 h-5 rounded bg-violet-500/12 text-violet-400 flex items-center justify-center">
                  <Lock className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>{getTranslation(language, 'password')}</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder={getTranslation(language, 'password')}
                  className="w-full bg-[#111117] border border-white/[0.09] rounded-xl px-3 py-3 pr-10 text-xs font-semibold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-3 flex items-center text-zinc-400 hover:text-zinc-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {(showPwLiveError || passwordError) && (
                <div className="mt-1.5 flex items-start gap-1.5 text-[11px] font-semibold text-rose-500 leading-snug">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  <span>{passwordError || PASSWORD_RULE_MSG}</span>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-zinc-300 mb-2">
                <div className="w-5 h-5 rounded bg-violet-500/12 text-violet-400 flex items-center justify-center">
                  <Lock className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>{getTranslation(language, 'confirmPassword')}</span>
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={getTranslation(language, 'confirmPassword')}
                  className="w-full bg-[#111117] border border-white/[0.09] rounded-xl px-3 py-3 pr-10 text-xs font-semibold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute inset-y-0 right-3 flex items-center text-zinc-400 hover:text-zinc-200"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Invite code */}
            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-zinc-300 mb-2">
                <div className="w-5 h-5 rounded bg-violet-500/12 text-violet-400 flex items-center justify-center">
                  <Gift className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>{getTranslation(language, 'inviteCode')}</span>
              </label>
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => {
                  setInviteCode(e.target.value);
                  if (inviteError) setInviteError('');
                }}
                placeholder={getTranslation(language, 'pleaseEnterInvite')}
                className={`w-full bg-[#111117] border rounded-xl px-3 py-3 text-xs font-semibold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 ${
                  inviteError ? 'border-rose-400 focus:ring-rose-500' : 'border-white/[0.09] focus:ring-violet-500'
                }`}
              />
              {inviteError && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-black text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{inviteError}</span>
                </div>
              )}
              {inviteCode.trim() && !inviteError && (() => {
                const codeUp = inviteCode.trim().toUpperCase();
                const inviter = allUsers.find(
                  (u) =>
                    (u.inviteCode && u.inviteCode.trim().toUpperCase() === codeUp) ||
                    (u.uid && u.uid.trim().toUpperCase() === codeUp)
                );
                if (inviter || remoteInviteState === 'valid') {
                  return (
                    <div className="mt-1.5 p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-xs text-emerald-400 font-extrabold flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 stroke-[3] flex-shrink-0" />
                      <span>Invite Code Valid</span>
                    </div>
                  );
                }
                if (remoteInviteState === 'checking') {
                  return (
                    <div className="mt-1.5 p-2.5 rounded-xl bg-violet-500/12 border border-violet-500/28 text-xs text-violet-400 font-bold">
                      Checking Invite Code...
                    </div>
                  );
                }
                if (remoteInviteState === 'invalid') {
                  return (
                    <div className="mt-1.5 p-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs text-rose-400 font-extrabold flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>Refer Code is not Valid</span>
                    </div>
                  );
                }
                return null;
              })()}
            </div>

            {/* Privacy Agreement */}
            <div className="pt-2">
              <div className="flex items-start gap-2.5 select-none">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={agreePrivacy}
                  onClick={() => setAgreePrivacy((prev) => !prev)}
                  className="flex items-start gap-2.5 text-left cursor-pointer focus:outline-none"
                >
                  <span
                    className={`w-4 h-4 rounded-full mt-0.5 flex items-center justify-center transition-colors flex-shrink-0 ${
                      agreePrivacy ? 'bg-violet-600 text-white' : 'border border-white/[0.14] bg-[#0B0A12]'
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
                  className="text-xs text-violet-400 font-bold hover:underline leading-tight text-left"
                >
                  {getTranslation(language, 'privacyAgreement')}
                </button>
              </div>
            </div>

            {registrationDisabled && (
              <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-400 text-xs font-bold">
                New user registrations are currently paused by the administrator.
              </div>
            )}

            <div className="pt-4 space-y-3">
              <button
                type="submit"
                disabled={registrationDisabled || isSubmitting}
                className="w-full py-3.5 rounded-xl dw-btn-primary text-white font-semibold text-sm active:scale-[0.98] transition-all tracking-wide disabled:opacity-50"
              >
                {registrationDisabled
                  ? getTranslation(language, 'registrationPaused')
                  : getTranslation(language, 'register')}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('login');
                  window.location.hash = '#/login';
                }}
                className="w-full py-3.5 rounded-xl dw-btn-obsidian font-semibold text-sm active:scale-[0.98] transition-all flex items-center justify-center gap-1"
              >
                <span>{getTranslation(language, 'haveAccount')}</span>
                <span className="font-bold underline">
                  {getTranslation(language, 'haveAccountLogin')}
                </span>
              </button>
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
