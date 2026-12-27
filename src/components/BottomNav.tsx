import React from 'react';
import { useApp } from '../context/AppContext';
import { getTranslation } from '../utils/i18n';
import { Home as HomeIcon, Gift, ArrowLeftRight, Users, User as UserIcon } from 'lucide-react';

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, language } = useApp();

  const handleNav = (tab: string) => {
    setActiveTab(tab);
    window.location.hash = `#/${tab === 'home' ? '' : tab}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems = [
    {
      id: 'home',
      label: getTranslation(language, 'home'),
      icon: HomeIcon,
      isActive: activeTab === 'home'
    },
    {
      id: 'activity',
      label: getTranslation(language, 'activity') || 'Activity',
      icon: Gift,
      isActive: activeTab === 'activity' || activeTab === 'salary'
    },
    {
      id: 'binary',
      label: getTranslation(language, 'trade'),
      icon: ArrowLeftRight,
      isActive: activeTab === 'binary' || activeTab === 'gold-market'
    },
    {
      id: 'promotion',
      label: getTranslation(language, 'promotion'),
      icon: Users,
      isActive: activeTab === 'promotion'
    },
    {
      id: 'account',
      label: getTranslation(language, 'account'),
      icon: UserIcon,
      isActive: activeTab === 'account' || activeTab === 'wallet'
    }
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto z-40 select-none pointer-events-auto">
      <div className="bg-[#07060D]/92 backdrop-blur-2xl border-t border-white/[0.09] shadow-[0_-10px_30px_rgba(0,0,0,0.7)] px-2 pt-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))] grid grid-cols-5 items-center relative">
        <div aria-hidden="true" className="dw-hairline-gradient absolute inset-x-0 top-0 pointer-events-none" />
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className="relative min-h-[50px] flex flex-col items-center justify-center gap-1 px-1 transition-all active:scale-95"
            >
              {item.isActive && (
                <>
                  <span className="absolute -top-1.5 w-8 h-[2px] rounded-full bg-gradient-to-r from-violet-400 via-purple-400 to-violet-400 shadow-[0_0_14px_rgba(167,139,250,0.95)]" />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 w-10 h-6 bg-[radial-gradient(ellipse_at_50%_0%,rgba(139,92,246,0.28),transparent_72%)]"
                  />
                </>
              )}
              <Icon
                className={`w-[19px] h-[19px] transition-colors ${
                  item.isActive
                    ? 'text-violet-300 stroke-[2.2]'
                    : 'text-zinc-500 stroke-[1.7]'
                }`}
              />
              <span
                className={`text-[10px] leading-none whitespace-nowrap tracking-wide ${
                  item.isActive ? 'font-bold text-white' : 'font-medium text-zinc-500'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
