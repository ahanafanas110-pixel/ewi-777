import React from 'react';
import { useApp } from '../context/AppContext';
import { Globe, LogIn, UserPlus, ShieldCheck } from 'lucide-react';
import { Ewi777Logo } from './BrandLogos';
import welcomeHeroStudioImg from '../assets/images/welcome_hero_studio_1796035978863.jpg';
import { getLanguageBadge, getTranslation } from '../utils/i18n';

interface WelcomeLandingProps {
  onOpenLanguage: () => void;
}

export const WelcomeLanding: React.FC<WelcomeLandingProps> = ({ onOpenLanguage }) => {
  const { language, setActiveTab, adminSettings } = useApp();
  const langBadge = getLanguageBadge(language);

  const goTab = (tab: string, hash: string) => {
    setActiveTab(tab);
    window.location.hash = hash;
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col justify-between pb-8">
      {/* Top Bar */}
      <header className="px-4 pt-3.5 pb-2 flex items-center justify-between gap-2 bg-white">
        <div className="w-16" />

        <div className="bg-white flex items-center justify-center">
          <Ewi777Logo height={48} logoUrl={adminSettings.appLogoUrl} />
        </div>

        <button
          type="button"
          onClick={onOpenLanguage}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs text-xs font-bold text-slate-700 active:scale-95 transition-transform"
        >
          <Globe className="w-3.5 h-3.5 text-cyan-700" />
          <span>{langBadge.flag} {langBadge.short}</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="px-4 flex-1 flex flex-col items-center justify-center py-3 space-y-5 max-w-md mx-auto w-full bg-white">
        <div className="relative w-full max-w-[350px] sm:max-w-[390px] mx-auto bg-white select-none pointer-events-none">
          <div className="relative aspect-[4/3] rounded-[36px] bg-gradient-to-b from-white via-[#F8FDFF] to-white overflow-hidden flex items-center justify-center">
            <img
              src={welcomeHeroStudioImg}
              alt="Deshi Win Official"
              className="w-full h-full object-contain mix-blend-multiply scale-105 [mask-image:radial-gradient(ellipse_84%_82%_at_50%_50%,black_58%,transparent_98%)] [-webkit-mask-image:radial-gradient(ellipse_84%_82%_at_50%_50%,black_58%,transparent_98%)] block"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(ellipse_86%_84%_at_50%_50%,transparent_58%,rgba(255,255,255,0.88)_86%,#FFFFFF_100%)]"
            />
          </div>
          <div className="mx-auto mt-1 h-px w-40 bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent" />
        </div>

        <div className="text-center space-y-2 px-2">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-cyan-50/90 border border-cyan-200 text-[11px] font-black text-cyan-800 uppercase tracking-wider shadow-2xs">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-600" />
            <span>{getTranslation(language, 'welcomePortalTag')}</span>
          </div>
          <h1 className="text-[26px] leading-tight font-black tracking-tight text-slate-900">
            {getTranslation(language, 'welcomeTitle')}
          </h1>
          <p className="text-xs font-medium text-slate-600 leading-relaxed max-w-xs mx-auto">
            {getTranslation(language, 'welcomeSubtitle')}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="w-full space-y-3 pt-1">
          <button
            type="button"
            onClick={() => goTab('login', '#/login')}
            className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#0E7490] via-[#0891B2] to-[#06B6D4] text-white font-black text-sm tracking-wide shadow-[0_10px_24px_rgba(8,145,178,0.28)] active:scale-98 transition-all flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4 stroke-[2.5]" />
            <span>{getTranslation(language, 'welcomeLoginBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => goTab('register', '#/register')}
            className="w-full py-3.5 rounded-full bg-white border-2 border-cyan-600 text-cyan-800 font-black text-sm tracking-wide shadow-xs hover:bg-cyan-50 active:scale-98 transition-all flex items-center justify-center gap-2"
          >
            <UserPlus className="w-4 h-4 stroke-[2.5]" />
            <span>{getTranslation(language, 'welcomeRegisterBtn')}</span>
          </button>
        </div>
      </main>

      <footer className="px-4 text-center text-[11px] font-semibold text-slate-400">
        Instant bKash, Nagad &amp; USDT • 100% Light Experience
      </footer>
    </div>
  );
};
