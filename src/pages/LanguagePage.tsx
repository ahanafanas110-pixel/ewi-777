import React from 'react';
import { useApp } from '../context/AppContext';
import { Header } from '../components/Header';
import { Check, Globe } from 'lucide-react';
import { getTranslation, LANGUAGE_OPTIONS } from '../utils/i18n';
import { LanguageFlagBadge } from '../components/BrandLogos';
import { Language } from '../types';

export const LanguagePage: React.FC = () => {
  const { language, setLanguage, setActiveTab, showToast } = useApp();

  const handleSelect = (lang: Language) => {
    setLanguage(lang);
    const meta = LANGUAGE_OPTIONS.find((o) => o.code === lang);
    showToast(meta?.switchToast || 'Language updated');
  };

  return (
    <div className="min-h-screen dw-ambient-canvas text-zinc-100 pb-24">
      <Header
        title={getTranslation(language, 'language')}
        showBack
        onBack={() => {
          setActiveTab('account');
          window.location.hash = '#/account';
        }}
      />

      <div className="p-4 space-y-4">
        <div className="dw-glass-accent rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-white/[0.08]">
            <div className="w-11 h-11 rounded-2xl bg-violet-500/15 border border-violet-400/30 text-fuchsia-300 flex items-center justify-center">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white font-['Outfit']">
                {getTranslation(language, 'selectDisplayLanguage')}
              </h2>
              <p className="text-[11px] text-zinc-400">
                {getTranslation(language, 'choosePreferredLanguage')}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => handleSelect(opt.code)}
                  className={`w-full min-h-[60px] flex items-center justify-between p-4 rounded-2xl border transition-all ${
                    language === opt.code
                      ? 'border-fuchsia-400/60 bg-violet-500/18 text-white shadow-[0_0_20px_-8px_rgba(225,29,72,0.5)]'
                      : 'border-white/[0.08] bg-[#090811] hover:border-violet-400/35 text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <LanguageFlagBadge code={opt.code} size="md" />
                    <div className="text-left min-w-0">
                      <div className="font-black text-sm truncate">{opt.nativeName}</div>
                      <div className="text-[11px] opacity-75 truncate">{opt.subtitle}</div>
                    </div>
                  </div>
                  {language === opt.code && (
                    <span className="w-6 h-6 rounded-full bg-gradient-to-br from-fuchsia-500 to-indigo-600 text-white flex items-center justify-center flex-shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  )}
                </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
