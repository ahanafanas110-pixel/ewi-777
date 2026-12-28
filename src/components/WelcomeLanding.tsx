import React from 'react';
import { useApp } from '../context/AppContext';
import { LogIn, UserPlus, ShieldCheck } from 'lucide-react';
import { Ewi777Logo, LanguageFlagBadge } from './BrandLogos';
import { RegisterBonusBadge } from './RegisterBonusBadge';
import { SecurityVerifyWidget } from './SecurityVerifyWidget';
import { getLanguageBadge, getTranslation } from '../utils/i18n';

interface WelcomeLandingProps {
  onOpenLanguage: () => void;
}

export const WelcomeLanding: React.FC<WelcomeLandingProps> = ({ onOpenLanguage }) => {
  const { language, setActiveTab, adminSettings } = useApp();
  const langBadge = getLanguageBadge(language);
  const legacyPrefix = `/assets/${['ai', 'studio'].join('')}/`;
  const rawWelcomeUrl = (adminSettings.welcomeImageUrl || '').trim();
  const isLegacyWhiteBg =
    !rawWelcomeUrl ||
    rawWelcomeUrl.includes('image_6ac45c67') ||
    rawWelcomeUrl.includes('image_724c9898');
  const heroArtSrc = isLegacyWhiteBg
    ? '/assets/brand/welcome-hero-transparent.png'
    : rawWelcomeUrl.split(legacyPrefix).join('/assets/media/');

  const goTab = (tab: string, hash: string) => {
    setActiveTab(tab);
    window.location.hash = hash;
  };

  return (
    <div className="min-h-screen dw-ambient-canvas text-zinc-100 flex flex-col justify-between pb-9 relative overflow-hidden">
      {/* Ambient Royal Violet Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[14%] left-1/2 -translate-x-1/2 w-[360px] h-[360px] rounded-full bg-gradient-to-br from-fuchsia-600/20 via-violet-600/18 to-indigo-600/10 blur-[80px]"
      />

      {/* Top Bar */}
      <header className="relative z-10 px-4 pt-4 pb-2 flex items-center justify-between gap-2">
        <div className="w-16" />

        <div className="flex items-center justify-center">
          <Ewi777Logo height={50} logoUrl={adminSettings.appLogoUrl} />
        </div>

        <button
          type="button"
          onClick={onOpenLanguage}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/[0.12] backdrop-blur-md text-xs font-bold text-zinc-200 hover:bg-white/[0.12] active:scale-95 transition-all"
        >
          <LanguageFlagBadge code={language} size="sm" />
          <span>{langBadge.short}</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="relative z-10 px-5 flex-1 flex flex-col items-center justify-center py-2 space-y-5 max-w-md mx-auto w-full">
        <div className="relative w-full max-w-[330px] sm:max-w-[360px] mx-auto select-none pointer-events-none flex flex-col items-center">
          <div
            aria-hidden="true"
            className="absolute inset-x-6 top-8 bottom-4 rounded-full bg-radial from-amber-400/18 via-violet-500/12 to-transparent blur-2xl"
          />
          <img
            src={heroArtSrc}
            alt="Deshi Win Official"
            referrerPolicy="no-referrer"
            className="relative z-10 w-full max-h-[305px] object-contain block drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)]"
          />
          <div className="mx-auto mt-1 h-px w-48 bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" />
        </div>

        <div className="text-center space-y-2.5 px-2">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-violet-500/15 border border-violet-400/35 text-[11px] font-bold text-violet-300 uppercase tracking-wider shadow-[0_0_18px_rgba(239,68,68,0.22)]">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
            <span>{getTranslation(language, 'welcomePortalTag')}</span>
          </div>
          <h1 className="text-[29px] leading-[1.12] font-display font-extrabold tracking-tight text-white">
            {getTranslation(language, 'welcomeTitle')}
          </h1>
          <p className="text-xs font-medium text-zinc-400 leading-relaxed max-w-xs mx-auto">
            {getTranslation(language, 'welcomeSubtitle')}
          </p>
        </div>

        {/* Security Check & Luxury Action Buttons */}
        <div className="w-full space-y-3 pt-1">
          <SecurityVerifyWidget />

          <button
            type="button"
            onClick={() => goTab('login', '#/login')}
            className="w-full py-3.5 rounded-2xl dw-btn-primary text-white font-display font-bold text-[15px] tracking-wide flex items-center justify-center gap-2"
          >
            <LogIn className="w-4.5 h-4.5 stroke-[2.25]" />
            <span>{getTranslation(language, 'welcomeLoginBtn')}</span>
          </button>

          <div className="w-full pt-1.5 group">
            <RegisterBonusBadge className="mb-0.5" />
            <button
              type="button"
              onClick={() => goTab('register', '#/register')}
              className="w-full py-3.5 rounded-2xl dw-btn-obsidian text-zinc-100 font-display font-semibold text-[15px] tracking-wide flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4.5 h-4.5 stroke-[2.25] text-violet-300" />
              <span>{getTranslation(language, 'welcomeRegisterBtn')}</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
