import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Header } from '../components/Header';
import { User as UserIcon, CheckCircle2 } from 'lucide-react';
import { getTranslation } from '../utils/i18n';

export const ChangeNickname: React.FC = () => {
  const { user, updateNickname, setActiveTab, language, showToast } = useApp();
  const [nickname, setNickname] = useState(user.nickname || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nickname.trim();
    if (clean.length < 2 || clean.length > 24) {
      showToast('Nickname must be between 2 and 24 characters');
      return;
    }
    updateNickname(clean);
    setActiveTab('account');
    window.location.hash = '#/account';
  };

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      <Header
        title={getTranslation(language, 'changeNickname')}
        showBack
        onBack={() => {
          setActiveTab('account');
          window.location.hash = '#/account';
        }}
      />

      <div className="p-4 space-y-4">
        <div className="bg-[#0D0D12] rounded-3xl p-5 shadow-xs border border-white/[0.09] space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-white/[0.09]">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/12 border border-violet-500/28 text-violet-400 flex items-center justify-center flex-shrink-0">
              <UserIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs text-zinc-400 font-semibold">Current Nickname</div>
              <div className="text-base font-black text-zinc-100">{user.nickname || 'Member'}</div>
              <div className="text-[11px] text-slate-400">UID: {user.uid || 'N/A'}</div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-zinc-300 block mb-1.5">
                New Nickname
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={24}
                placeholder="Enter display nickname (2-24 chars)"
                className="w-full bg-[#111117] border border-white/[0.09] rounded-2xl px-4 py-3 text-sm font-bold text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] py-3.5 rounded-2xl bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white font-black text-sm shadow-sm active:scale-98 transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Save Nickname</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
