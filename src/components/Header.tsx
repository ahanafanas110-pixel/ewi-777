import React from 'react';
import { useApp } from '../context/AppContext';
import { ArrowLeft, Mail, Download, Headphones } from 'lucide-react';
import { Ewi777Logo, LanguageFlagBadge } from './BrandLogos';
import { getLanguageBadge, getTranslation } from '../utils/i18n';

interface HeaderProps {
  title?: string;
  showBack?: boolean;
  onBack?: () => void;
  showRightIcons?: boolean;
  onLanguageClick?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  showBack,
  onBack,
  showRightIcons = true,
  onLanguageClick
}) => {
  const {
    language,
    adminSettings,
    setActiveTab,
    goBack,
    setShowInstallModal,
    unreadNotificationsCount,
    setIsNotificationOpen,
    markNotificationsRead
  } = useApp();
  const langBadge = getLanguageBadge(language);

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      goBack('home');
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-[#06050B]/90 backdrop-blur-xl border-b border-white/[0.08] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.8)] px-3.5 py-2 relative flex items-center justify-between min-h-[58px] text-white">
      <div className="relative z-20 flex items-center gap-2">
        {showBack ? (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back"
            className="-ml-1.5 min-w-[40px] min-h-[40px] rounded-xl dw-btn-obsidian flex items-center justify-center text-zinc-200 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
          </button>
        ) : !title ? (
          <button
            type="button"
            onClick={() => {
              setActiveTab('customer-service');
              window.location.hash = '#/customer-service';
            }}
            aria-label="Customer Care"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl dw-btn-obsidian text-zinc-200"
          >
            <Headphones className="w-3.5 h-3.5 text-violet-300" />
            <span className="text-[11px] font-semibold">{getTranslation(language, 'supportCare')}</span>
          </button>
        ) : null}

        {title && (
          <h1 className="text-[16px] font-bold font-display text-white tracking-tight truncate max-w-[190px]">{title}</h1>
        )}
      </div>

      {!title && (
        <div
          onClick={() => {
            setActiveTab('home');
            window.location.hash = '#/';
          }}
          className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center cursor-pointer active:scale-98 transition-transform max-w-[46%]"
        >
          <Ewi777Logo height={38} logoUrl={adminSettings.appLogoUrl} />
        </div>
      )}

      {showRightIcons && (
        <div className="relative z-10 flex items-center gap-1.5">
          {title && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('customer-service');
                window.location.hash = '#/customer-service';
              }}
              aria-label="Customer Care"
              className="w-9 h-9 rounded-xl dw-btn-obsidian text-violet-300 flex items-center justify-center"
            >
              <Headphones className="w-4 h-4" />
            </button>
          )}

          {onLanguageClick && (
            <button
              onClick={onLanguageClick}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl dw-btn-obsidian text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
            >
              <LanguageFlagBadge code={language} size="sm" />
              <span>{langBadge.short}</span>
            </button>
          )}

          <button
            onClick={() => {
              markNotificationsRead();
              setIsNotificationOpen(true);
            }}
            className="relative w-9 h-9 rounded-xl dw-btn-obsidian text-zinc-200 flex items-center justify-center"
            aria-label="Notifications"
          >
            <Mail className="w-4 h-4" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-violet-600 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-[#06050B] tabular-nums">
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setShowInstallModal(true)}
            aria-label="Add to Home Screen or Desktop"
            className="w-9 h-9 rounded-xl dw-btn-obsidian text-violet-300 flex items-center justify-center"
          >
            <Download className="w-4 h-4 stroke-[2]" />
          </button>
        </div>
      )}
    </header>
  );
};
