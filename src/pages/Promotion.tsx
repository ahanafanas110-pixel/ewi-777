import React, { useState, useMemo, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { buildThreeLevelTeamSummary } from '../utils/referralTree';
import {
  Copy,
  Share2,
  QrCode,
  Award,
  ChevronRight,
  GitBranch,
  UserCheck,
  CalendarDays,
  CircleDollarSign,
  BookOpen,
  Headphones,
  Coins,
  Banknote
} from 'lucide-react';
import { getTranslation } from '../utils/i18n';

export const Promotion: React.FC = () => {
  const {
    user,
    allUsers,
    referrals,
    depositRequests,
    adminSettings,
    language,
    setActiveTab,
    copyInviteLink,
    copyInviteCode,
    getInviteLink,
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<'members' | 'tiers' | 'rules'>('members');
  const [levelFilter, setLevelFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [showQrModal, setShowQrModal] = useState(false);
  const rulesSectionRef = useRef<HTMLDivElement | null>(null);

  const tzOffset =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;

  // Build deduplicated 3-Level tree (Level 1 -> Level 2 -> Level 3) & exact live stats
  const {
    level1,
    level2,
    level3,
    allLevels,
    thisWeekCount,
    totalCommission,
    yesterdayCommission
  } = useMemo(
    () => buildThreeLevelTeamSummary(user, allUsers, referrals, tzOffset, depositRequests),
    [user, allUsers, referrals, tzOffset, depositRequests]
  );

  const filteredMembers = useMemo(() => {
    if (levelFilter === 'all') return allLevels;
    return allLevels.filter((m) => m.level === levelFilter);
  }, [allLevels, levelFilter]);

  const l1Deposit = level1.reduce((sum, m) => sum + m.depositAmount, 0);
  const l2Deposit = level2.reduce((sum, m) => sum + m.depositAmount, 0);
  const l3Deposit = level3.reduce((sum, m) => sum + m.depositAmount, 0);
  const teamDeposit = +(l1Deposit + l2Deposit + l3Deposit).toFixed(2);
  const directDepositorsCount = level1.filter((m) => m.depositAmount > 0).length;
  const teamDepositorsCount = allLevels.filter((m) => m.depositAmount > 0).length;

  const inviteLink = getInviteLink();
  const shareText = encodeURIComponent(
    `Join Deshi Win Premium Lottery & Trading! Register with my invite code: ${user.inviteCode} and start playing: ${inviteLink}`
  );
  const whatsappUrl = `https://api.whatsapp.com/send?text=${shareText}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${shareText}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(inviteLink)}`;
  const twitterUrl = `https://twitter.com/intent/tweet?text=${shareText}`;

  const navigateRoute = (tab: string, hashPath: string) => {
    setActiveTab(tab);
    window.location.hash = `#/${hashPath}`;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-28">
      {/* Agency Header Bar */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 flex items-center justify-between">
        <div className="w-11" />
        <h1 className="text-base font-black text-slate-900 tracking-tight">Agency</h1>
        <button
          type="button"
          onClick={() => navigateRoute('invitation-records', 'invitation-records')}
          aria-label={language === 'bn' ? 'আমন্ত্রণের রেকর্ড' : 'Invitation records'}
          title={language === 'bn' ? 'আমন্ত্রণের রেকর্ড' : 'Invitation records'}
          className="min-w-[44px] min-h-[44px] flex items-center justify-end active:scale-95 transition-transform"
        >
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#F0ABFC] via-[#C084FC] to-[#9333EA] text-white shadow-sm flex items-center justify-center">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5" />
              <line x1="8" y1="8" x2="14" y2="8" />
              <line x1="8" y1="12" x2="12" y2="12" />
              <line x1="8" y1="16" x2="10" y2="16" />
              <circle cx="17.5" cy="17.5" r="4" />
              <polyline points="17.5 15.8 17.5 17.6 18.8 18.4" />
            </svg>
          </span>
        </button>
      </header>

      {/* Top Agency Hero */}
      <div className="bg-gradient-to-br from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white px-4 pt-6 pb-20 text-center relative overflow-hidden">
        <div className="relative z-10 flex flex-col items-center space-y-2">
          <div className="text-3xl font-black tracking-tight tabular-nums">
            {yesterdayCommission === 0 ? '0' : `৳${yesterdayCommission.toFixed(2)}`}
          </div>
          <div className="inline-flex items-center px-5 py-1 rounded-full bg-white text-[#0891B2] text-xs font-extrabold shadow-xs">
            {getTranslation(language, 'yesterdayCommission')}
          </div>
          <p className="text-[11px] font-medium text-cyan-100">
            Upgrade the level to increase commission income
          </p>
        </div>
      </div>

      {/* Overlapping Direct / Team Subordinates Card + INVITATION LINK CTA */}
      <div className="px-4 -mt-12 mb-4 space-y-3.5 relative z-20">
        <div className="bg-white rounded-3xl overflow-hidden shadow-sm border border-slate-200">
          <div className="bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white grid grid-cols-2 text-center py-3 text-xs font-extrabold">
            <div className="border-r border-white/20 px-2">Direct subordinates</div>
            <div className="px-2">Team subordinates</div>
          </div>

          <div className="grid grid-cols-2 divide-x divide-slate-100 py-4 text-center tabular-nums">
            {/* Left Column: Direct Subordinates */}
            <div className="px-2 space-y-3">
              <div>
                <div className="text-base font-black text-slate-900">{level1.length}</div>
                <div className="text-[11px] font-medium text-slate-500">Number of register</div>
              </div>
              <div>
                <div className="text-base font-black text-emerald-600">{directDepositorsCount}</div>
                <div className="text-[11px] font-medium text-slate-500">Deposit number</div>
              </div>
              <div>
                <div className="text-base font-black text-amber-500">
                  {l1Deposit === 0 ? '0' : `৳${l1Deposit.toLocaleString()}`}
                </div>
                <div className="text-[11px] font-medium text-slate-500">Deposit amount</div>
              </div>
              <div>
                <div className="text-base font-black text-slate-900">{directDepositorsCount}</div>
                <div className="text-[11px] font-medium text-slate-500 leading-snug px-1">
                  Number of people making first deposit
                </div>
              </div>
            </div>

            {/* Right Column: Team Subordinates */}
            <div className="px-2 space-y-3">
              <div>
                <div className="text-base font-black text-slate-900">{allLevels.length}</div>
                <div className="text-[11px] font-medium text-slate-500">Number of register</div>
              </div>
              <div>
                <div className="text-base font-black text-emerald-600">{teamDepositorsCount}</div>
                <div className="text-[11px] font-medium text-slate-500">Deposit number</div>
              </div>
              <div>
                <div className="text-base font-black text-amber-500">
                  {teamDeposit === 0 ? '0' : `৳${teamDeposit.toLocaleString()}`}
                </div>
                <div className="text-[11px] font-medium text-slate-500">Deposit amount</div>
              </div>
              <div>
                <div className="text-base font-black text-slate-900">{teamDepositorsCount}</div>
                <div className="text-[11px] font-medium text-slate-500 leading-snug px-1">
                  Number of people making first deposit
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width INVITATION LINK Gradient Button */}
        <button
          type="button"
          onClick={copyInviteLink}
          className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-sm tracking-wide shadow-md hover:brightness-105 active:scale-98 transition-all uppercase"
        >
          INVITATION LINK
        </button>

        {/* Dedicated 3-Level Tree Breakdown */}
        <div className="bg-white rounded-3xl p-4 shadow-xs border border-cyan-200/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
              <GitBranch className="w-4 h-4 text-cyan-600" />
              <span>{getTranslation(language, 'threeLevelTracking')}</span>
            </div>
            <span className="text-[10px] font-bold text-cyan-700">L1 → L2 → L3</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
            <button
              type="button"
              onClick={() => {
                setActiveSubTab('members');
                setLevelFilter(levelFilter === 1 ? 'all' : 1);
              }}
              className={`rounded-2xl p-2.5 border transition-all ${
                levelFilter === 1
                  ? 'bg-cyan-50 border-cyan-500 ring-1 ring-cyan-400'
                  : 'bg-slate-50 border-slate-200 hover:border-cyan-300'
              }`}
            >
              <div className="text-[10px] font-black uppercase text-cyan-700">
                {getTranslation(language, 'level1Label')}
              </div>
              <div className="text-lg font-black text-slate-900 leading-tight mt-0.5">
                {level1.length}
              </div>
              <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                ৳{l1Deposit.toLocaleString()}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSubTab('members');
                setLevelFilter(levelFilter === 2 ? 'all' : 2);
              }}
              className={`rounded-2xl p-2.5 border transition-all ${
                levelFilter === 2
                  ? 'bg-teal-50 border-teal-500 ring-1 ring-teal-400'
                  : 'bg-slate-50 border-slate-200 hover:border-teal-300'
              }`}
            >
              <div className="text-[10px] font-black uppercase text-teal-700">
                {getTranslation(language, 'level2Label')}
              </div>
              <div className="text-lg font-black text-slate-900 leading-tight mt-0.5">
                {level2.length}
              </div>
              <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                ৳{l2Deposit.toLocaleString()}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSubTab('members');
                setLevelFilter(levelFilter === 3 ? 'all' : 3);
              }}
              className={`rounded-2xl p-2.5 border transition-all ${
                levelFilter === 3
                  ? 'bg-indigo-50 border-indigo-500 ring-1 ring-indigo-400'
                  : 'bg-slate-50 border-slate-200 hover:border-indigo-300'
              }`}
            >
              <div className="text-[10px] font-black uppercase text-indigo-700">
                {getTranslation(language, 'level3Label')}
              </div>
              <div className="text-lg font-black text-slate-900 leading-tight mt-0.5">
                {level3.length}
              </div>
              <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                ৳{l3Deposit.toLocaleString()}
              </div>
            </button>
          </div>
          <p className="text-[10.5px] text-slate-500 leading-snug">
            {getTranslation(language, 'threeLevelInviteGuide')}
          </p>
        </div>
      </div>

      {/* MAIN BODY */}
      <div className="px-4 space-y-4">
        <button
          onClick={() => {
            setActiveTab('salary');
            window.location.hash = '#/salary';
          }}
          className="w-full bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] rounded-3xl p-4 text-left text-white shadow-sm flex items-center justify-between gap-3 active:scale-98 transition-all"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-cyan-400 text-slate-950 flex items-center justify-center shadow-xs flex-shrink-0">
              <Award className="w-6 h-6 stroke-[2.3]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-sm text-white">
                  {getTranslation(language, 'threeLevelSalary')}
                </span>
              </div>
              <div className="text-[11px] text-cyan-100 truncate mt-0.5">
                {getTranslation(language, 'threeLevelSalaryDesc')}
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-cyan-200 flex-shrink-0" />
        </button>

        {/* INVITATION LINK & CODE SECTION */}
        <div className="bg-white rounded-3xl p-5 shadow-xs border border-slate-200 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
              <Share2 className="w-4 h-4 text-cyan-600" />
              <span>{getTranslation(language, 'inviteFriendsEarn')}</span>
            </h3>
            <span className="text-[10px] font-bold text-cyan-700 whitespace-nowrap">
              {getTranslation(language, 'threeLevelTracking')}
            </span>
          </div>

          <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-slate-500">
                {getTranslation(language, 'inviteCode')}
              </div>
              <div className="text-lg font-black tracking-widest text-cyan-700">
                {user.inviteCode}
              </div>
            </div>
            <button
              onClick={copyInviteCode}
              className="px-4 py-2 rounded-xl bg-cyan-100 hover:bg-cyan-200 text-cyan-800 font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{getTranslation(language, 'copyCode')}</span>
            </button>
          </div>

          <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-semibold text-slate-500">
                {getTranslation(language, 'invitationLink')}
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-700 text-[10px] font-extrabold active:scale-95 transition-all"
              >
                <QrCode className="w-3 h-3" />
                <span>QR Code</span>
              </button>
            </div>
            <div className="text-xs text-slate-700 font-mono break-all bg-white p-2.5 rounded-xl border border-slate-200 select-all">
              {inviteLink}
            </div>
          </div>

          <button
            onClick={copyInviteLink}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-extrabold text-sm shadow-sm active:scale-98 transition-all hover:brightness-105 flex items-center justify-center gap-2"
          >
            <Copy className="w-4 h-4" />
            <span>{getTranslation(language, 'copyInvitationLink')}</span>
          </button>

          <div className="grid grid-cols-5 gap-1.5 pt-2 pb-1">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1.5 group active:scale-95 transition-transform"
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#F472B6] via-[#A855F7] to-[#3B82F6] text-white shadow-[0_6px_16px_rgba(168,85,247,0.28)] flex items-center justify-center group-hover:brightness-105">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  <path d="M9.5 9.2c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .5.4l.7 1.6c.1.2 0 .4-.1.5l-.4.5c-.1.1-.2.3-.1.5.4.8 1.2 1.6 2 2 .2.1.4 0 .5-.1l.5-.4c.2-.1.4-.2.6-.1l1.5.7c.3.1.4.3.4.5v.5c0 .3-.2.6-.5.8-.5.3-1.4.4-2.5-.1-1.4-.6-3.1-2-4-3.7-.5-1-.5-1.9-.2-2.6z" fill="white" stroke="none" />
                </svg>
              </div>
              <span className="text-[11px] font-bold text-slate-600 text-center leading-tight">Whatsapp</span>
            </a>

            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1.5 group active:scale-95 transition-transform"
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#F472B6] via-[#A855F7] to-[#3B82F6] text-white shadow-[0_6px_16px_rgba(168,85,247,0.28)] flex items-center justify-center group-hover:brightness-105">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="white">
                  <path d="M21.42 4.24a1.1 1.1 0 0 0-1.15-.17L2.63 11.12a1 1 0 0 0 .08 1.88l4.52 1.44 1.72 5.41a.9.9 0 0 0 1.54.34l2.49-2.55 4.46 3.29a1.15 1.15 0 0 0 1.8-.68L22.1 5.4a1.1 1.1 0 0 0-.68-1.16ZM9.3 14.37l-.34 3.41-1.1-3.48 9.95-6.25-8.51 6.32Z" />
                </svg>
              </div>
              <span className="text-[11px] font-bold text-slate-600 text-center leading-tight">Telegram</span>
            </a>

            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1.5 group active:scale-95 transition-transform"
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#F472B6] via-[#A855F7] to-[#3B82F6] text-white shadow-[0_6px_16px_rgba(168,85,247,0.28)] flex items-center justify-center group-hover:brightness-105">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
                  <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z" />
                </svg>
              </div>
              <span className="text-[11px] font-bold text-slate-600 text-center leading-tight">Facebook</span>
            </a>

            <a
              href={twitterUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1.5 group active:scale-95 transition-transform"
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#F472B6] via-[#A855F7] to-[#3B82F6] text-white shadow-[0_6px_16px_rgba(168,85,247,0.28)] flex items-center justify-center group-hover:brightness-105">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="white">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </div>
              <span className="text-[11px] font-bold text-slate-600 text-center leading-tight">X</span>
            </a>

            <button
              type="button"
              onClick={copyInviteLink}
              className="flex flex-col items-center gap-1.5 group active:scale-95 transition-transform"
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#F472B6] via-[#A855F7] to-[#3B82F6] text-white shadow-[0_6px_16px_rgba(168,85,247,0.28)] flex items-center justify-center group-hover:brightness-105">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
              </div>
              <span className="text-[10.5px] font-bold text-slate-600 text-center leading-tight">লিংক কপি করুন</span>
            </button>
          </div>
        </div>

        {/* Agency Promotion Menu List (7 Rows, Deshi Win Cyan/Teal Theme) */}
        <div className="space-y-2.5">
          {[
            {
              label: 'Partner rewards',
              icon: <UserCheck className="w-4 h-4 text-white" />,
              onClick: () => navigateRoute('partners-reward', 'partners-reward')
            },
            {
              label: 'Copy invitation code',
              icon: <Copy className="w-4 h-4 text-white" />,
              rightText: user.inviteCode,
              isCopy: true,
              onClick: copyInviteCode
            },
            {
              label: 'Subordinate data',
              icon: <CalendarDays className="w-4 h-4 text-white" />,
              onClick: () => navigateRoute('subordinate-data', 'subordinate-data')
            },
            {
              label: 'Commission detail',
              icon: <CircleDollarSign className="w-4 h-4 text-white" />,
              onClick: () => navigateRoute('commission-detail', 'commission-detail')
            },
            {
              label: 'Invitation rules',
              icon: <BookOpen className="w-4 h-4 text-white" />,
              onClick: () => {
                setActiveSubTab('rules');
                setTimeout(() => {
                  rulesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 50);
              }
            },
            {
              label: 'Agent line customer service',
              icon: <Headphones className="w-4 h-4 text-white" />,
              onClick: () => navigateRoute('agent-line-customer-service', 'agent-line-customer-service')
            },
            {
              label: 'Rebate ratio',
              icon: <Coins className="w-4 h-4 text-white" />,
              onClick: () => navigateRoute('rebate-ratio', 'rebate-ratio')
            }
          ].map((row) => (
            <button
              key={row.label}
              type="button"
              onClick={row.onClick}
              className="w-full min-h-[56px] bg-white rounded-2xl px-4 py-3 border border-slate-200 shadow-2xs flex items-center justify-between gap-3 hover:border-cyan-300 active:scale-[0.99] transition-all text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0891B2] via-[#06B6D4] to-[#0D9488] flex items-center justify-center shadow-2xs flex-shrink-0">
                  {row.icon}
                </div>
                <span className="text-sm font-bold text-slate-900 truncate">{row.label}</span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {row.rightText && (
                  <span className="text-xs font-mono font-bold text-slate-500 tabular-nums">
                    {row.rightText}
                  </span>
                )}
                {row.isCopy ? (
                  <Copy className="w-4 h-4 text-cyan-700" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>
          ))}
        </div>

        {/* Promotion Data 2x2 Summary Card (100% Real Computed Values, 0 Initially) */}
        <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0891B2] to-[#0D9488] text-white flex items-center justify-center shadow-2xs">
              <Banknote className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-black text-slate-900">Promotion data</h3>
          </div>

          <div className="grid grid-cols-2 divide-x divide-slate-100 text-center tabular-nums">
            <div className="px-2 py-2">
              <div className="text-lg font-black text-slate-900">{thisWeekCount}</div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5">This Week</div>
            </div>
            <div className="px-2 py-2">
              <div className="text-lg font-black text-slate-900">{totalCommission.toFixed(2)}</div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5">Total commission</div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-2 grid grid-cols-2 divide-x divide-slate-100 text-center tabular-nums">
            <div className="px-2 py-2">
              <div className="text-lg font-black text-slate-900">{level1.length}</div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5">Direct Subordinate</div>
            </div>
            <div className="px-2 py-2">
              <div className="text-lg font-black text-slate-900">{allLevels.length}</div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5 leading-snug">
                Total number of subordinates in the team
              </div>
            </div>
          </div>
        </div>

        {/* Tabs for Invited Members, Tiers, and Rules */}
        <div
          ref={rulesSectionRef}
          className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200"
        >
          <div className="flex border-b border-slate-200 mb-4">
            <button
              onClick={() => setActiveSubTab('members')}
              className={`flex-1 pb-3 text-xs font-bold text-center border-b-2 transition-all ${
                activeSubTab === 'members'
                  ? 'border-cyan-600 text-cyan-700'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              {getTranslation(language, 'invitedMembers')} ({allLevels.length})
            </button>
            <button
              onClick={() => setActiveSubTab('tiers')}
              className={`flex-1 pb-3 text-xs font-bold text-center border-b-2 transition-all ${
                activeSubTab === 'tiers'
                  ? 'border-cyan-600 text-cyan-700'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              {getTranslation(language, 'rebateTiers')}
            </button>
            <button
              onClick={() => setActiveSubTab('rules')}
              className={`flex-1 pb-3 text-xs font-bold text-center border-b-2 transition-all ${
                activeSubTab === 'rules'
                  ? 'border-cyan-600 text-cyan-700'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              {getTranslation(language, 'promotionRules')}
            </button>
          </div>

          {activeSubTab === 'members' && (
            <div className="space-y-3">
              {/* Level 1, 2, 3 Filter Tabs */}
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { key: 'all' as const, label: `${getTranslation(language, 'allLevels')} (${allLevels.length})` },
                  { key: 1 as const, label: `L1 (${level1.length})` },
                  { key: 2 as const, label: `L2 (${level2.length})` },
                  { key: 3 as const, label: `L3 (${level3.length})` }
                ].map((f) => (
                  <button
                    key={String(f.key)}
                    type="button"
                    onClick={() => setLevelFilter(f.key)}
                    className={`py-1.5 px-2 rounded-xl text-[11px] font-black border transition-all tabular-nums ${
                      levelFilter === f.key
                        ? 'bg-[#0891B2] text-white border-[#0891B2] shadow-2xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredMembers.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  {getTranslation(language, 'noRecordsYet')} ({user.inviteCode})
                </div>
              ) : (
                filteredMembers.map((member) => {
                  return (
                    <div
                      key={`${member.level}_${member.id}`}
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{member.nickname}</span>
                          <span className="text-[10px] font-bold text-cyan-700">
                            · Level {member.level}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          UID: {member.uid} · {member.phone}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {getTranslation(language, 'joined')}: {member.registrationDate} · {getTranslation(language, 'deposited')}: ৳{(member.depositAmount || 0).toFixed(2)}
                        </div>
                        {member.viaName && (
                          <div className="text-[10px] font-bold text-cyan-700 mt-0.5">
                            {getTranslation(language, 'viaLabel')}: {member.viaName}
                          </div>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="text-xs font-black text-emerald-600 font-mono tabular-nums">
                          +৳{Number(member.commission || 0).toFixed(2)}
                        </div>
                        <div className="text-[10px] text-slate-400">{getTranslation(language, 'totalRebate')}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeSubTab === 'tiers' && (
            <div className="space-y-2.5">
              <div className="p-3.5 rounded-2xl bg-cyan-50/70 border border-cyan-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-xs text-slate-900">
                    {getTranslation(language, 'level1Label')} — Direct Referrals
                  </div>
                  <div className="text-[11px] text-slate-500">Friends who register via your invite link</div>
                </div>
                <div className="text-right">
                  <span className="text-base font-extrabold text-cyan-700">0.60%</span>
                  <div className="text-[10px] text-slate-400">{getTranslation(language, 'rebateLabel')}</div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-xs text-slate-900">
                    {getTranslation(language, 'level2Label')} — Sub-Referrals
                  </div>
                  <div className="text-[11px] text-slate-500">Members invited by your Level 1 friends</div>
                </div>
                <div className="text-right">
                  <span className="text-base font-extrabold text-teal-700">0.18%</span>
                  <div className="text-[10px] text-slate-400">{getTranslation(language, 'rebateLabel')}</div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-xs text-slate-900">
                    {getTranslation(language, 'level3Label')} — Extended Team
                  </div>
                  <div className="text-[11px] text-slate-500">Members invited by Level 2 members</div>
                </div>
                <div className="text-right">
                  <span className="text-base font-extrabold text-blue-600">0.05%</span>
                  <div className="text-[10px] text-slate-400">{getTranslation(language, 'rebateLabel')}</div>
                </div>
              </div>
            </div>
          )}

          {activeSubTab === 'rules' && (
            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <div className="flex gap-2">
                <span className="text-cyan-700 font-bold">1.</span>
                <p>{getTranslation(language, 'threeLevelInviteGuide')}</p>
              </div>
              <div className="flex gap-2">
                <span className="text-cyan-700 font-bold">2.</span>
                <p>For every valid user across Level 1, Level 2 &amp; Level 3 who registers and deposits/bets, your team counts &amp; commission update automatically.</p>
              </div>
              <div className="flex gap-2">
                <span className="text-cyan-700 font-bold">3.</span>
                <p>Commission can be directly withdrawn to your mobile wallet or used in games at any time.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 w-full max-w-xs text-center shadow-2xl border border-slate-200 space-y-4">
            <h3 className="font-bold text-base text-slate-900">
              {getTranslation(language, 'scanToRegister')}
            </h3>
            <div className="bg-cyan-50 p-4 rounded-2xl border border-cyan-200 inline-block mx-auto">
              <div className="w-44 h-44 bg-white p-2 rounded-xl border border-slate-300 flex flex-col items-center justify-center relative">
                <div className="grid grid-cols-6 gap-1 w-full h-full p-2">
                  {Array.from({ length: 36 }).map((_, i) => (
                    <div
                      key={i}
                      className={`rounded-xs ${
                        i % 2 === 0 || i % 7 === 0 ? 'bg-[#0891B2]' : 'bg-cyan-100'
                      }`}
                    />
                  ))}
                </div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#0891B2] to-[#06B6D4] text-white flex items-center justify-center font-black text-[10px] border-2 border-white shadow-md">
                    DESHI
                  </div>
                </div>
              </div>
            </div>
            <div className="text-xs font-semibold text-slate-500">
              {getTranslation(language, 'inviteCode')}: <span className="text-cyan-700 font-bold">{user.inviteCode}</span>
            </div>
            <button
              onClick={() => setShowQrModal(false)}
              className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs hover:bg-slate-200 active:scale-95"
            >
              {getTranslation(language, 'close')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

function adminInfoRate(vipLevel: number): string {
  const pct = (0.5 + vipLevel * 0.05).toFixed(2);
  return `${pct}%`;
}
