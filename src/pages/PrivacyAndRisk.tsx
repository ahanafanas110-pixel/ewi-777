import React from 'react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getTranslation } from '../utils/i18n';

export const PrivacyAndRisk: React.FC = () => {
  const { user, language, goBack } = useApp();

  const handleBack = () => {
    goBack(user.isLoggedIn ? 'account' : 'register');
  };

  const isRtl = language === 'ur';

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen dw-ambient-canvas text-zinc-100 flex flex-col pb-8"
    >
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-20 bg-[#0D0D12]/95 backdrop-blur-md border-b border-white/[0.09] px-4 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Back"
          className="p-1.5 -ml-1 rounded-full text-zinc-300 hover:bg-white/[0.09] active:scale-95 transition-transform"
        >
          <ArrowLeft className={`w-5 h-5 stroke-[2.5] ${isRtl ? 'rotate-180' : ''}`} />
        </button>

        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-violet-400" />
          <h1 className="text-base font-display font-black text-zinc-100 tracking-tight">
            {getTranslation(language, 'privacyAndRisk')}
          </h1>
        </div>

        <div className="w-8" />
      </header>

      {/* Main Content: Uploaded Certificate Image Only */}
      <main className="flex-1 px-4 pt-5 flex flex-col items-center justify-start">
        <div className="w-full max-w-lg rounded-2xl overflow-hidden border border-white/[0.14] bg-white shadow-[0_20px_50px_-16px_rgba(0,0,0,0.85)]">
          <img
            src="/assets/aistudio/image_29395142.png"
            alt="Deshi Win Gaming License Certificate"
            className="w-full h-auto block object-contain select-none"
            draggable={false}
          />
        </div>
      </main>
    </div>
  );
};
