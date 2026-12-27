import React from 'react';
import { useApp } from '../context/AppContext';
import { LogIn, UserPlus, ShieldCheck } from 'lucide-react';
import { Ewi777Logo, LanguageFlagBadge } from './BrandLogos';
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
    <div className="min-h-screen bg-[#0D0D12] text-zinc-100 flex flex-col justify-between pb-8">
      {/* Top Bar */}
      <header className="px-4 pt-3.5 pb-2 flex items-center justify-between gap-2 bg-[#0D0D12]">
        <div className="w-16" />

        <div className="bg-[#0D0D12] flex items-center justify-center">
          <Ewi777Logo height={48} logoUrl={adminSettings.appLogoUrl} />
        </div>

        <button
          type="button"
          onClick={onOpenLanguage}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0D0D12] border border-white/[0.09] shadow-xs text-xs font-bold text-zinc-300 active:scale-95 transition-transform"
        >
          <LanguageFlagBadge code={language} size="sm" />
          <span>{langBadge.short}</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="px-4 flex-1 flex flex-col items-center justify-center py-2 space-y-4 max-w-md mx-auto w-full bg-[#0D0D12]">
        <div className="w-full max-w-[320px] sm:max-w-[350px] mx-auto bg-[#0D0D12] select-none pointer-events-none flex flex-col items-center">
          <img
            src={heroArtSrc}
            alt="Deshi Win Official"
            referrerPolicy="no-referrer"
            className="w-full max-h-[290px] object-contain block"
          />
          <div className="mx-auto mt-1 h-px w-44 bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />
        </div>

        <div className="text-center space-y-2 px-2">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-violet-500/15 border border-violet-500/28 text-[11px] font-black text-violet-400 uppercase tracking-wider shadow-2xs">
            <ShieldCheck className="w-3.5 h-3.5 text-violet-400" />
            <span>{getTranslation(language, 'welcomePortalTag')}</span>
          </div>
          <h1 className="text-[26px] leading-tight font-black tracking-tight text-zinc-100">
            {getTranslation(language, 'welcomeTitle')}
          </h1>
          <p className="text-xs font-medium text-zinc-400 leading-relaxed max-w-xs mx-auto">
            {getTranslation(language, 'welcomeSubtitle')}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="w-full space-y-3 pt-1">
          <button
            type="button"
            onClick={() => goTab('login', '#/login')}
            className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#14141D] via-[#13131C] to-[#1E1638] text-white font-black text-sm tracking-wide shadow-[0_10px_24px_rgba(28, 36, 62,0.28)] active:scale-98 transition-all flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4 stroke-[2.5]" />
            <span>{getTranslation(language, 'welcomeLoginBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => goTab('register', '#/register')}
            className="w-full py-3.5 rounded-full bg-[#0D0D12] border-2 border-cyan-600 text-violet-400 font-black text-sm tracking-wide shadow-xs hover:bg-violet-500/18 active:scale-98 transition-all flex items-center justify-center gap-2"
          >
            <UserPlus className="w-4 h-4 stroke-[2.5]" />
            <span>{getTranslation(language, 'welcomeRegisterBtn')}</span>
          </button>
        </div>
      </main>
    </div>
  );
};
