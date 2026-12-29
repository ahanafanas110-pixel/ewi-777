import React, { useRef, useState } from 'react';
import { useApp, isAdminPhoneOwner as checkAdminPhoneOwner } from '../context/AppContext';
import {
  Copy,
  LogOut,
  ChevronRight,
  User as UserIcon,
  Camera,
  Eye,
  EyeOff,
  ShieldAlert,
  Mail,
  BadgeCheck,
  Users,
  X,
  RefreshCw
} from 'lucide-react';
import { connectGmailWithPopup } from '../lib/firebase';
import { getLanguageBadge, getTranslation } from '../utils/i18n';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import {
  GameHistoryGridIcon,
  TransactionGridIcon,
  DepositHistoryGridIcon,
  WithdrawHistoryGridIcon,
  NotificationRowIcon,
  VoucherTicketRowIcon,
  SalaryRowIcon,
  StatsRowIcon,
  SupportGamepadRowIcon,
  ShieldCheckRowIcon,
  HeadsetServiceRowIcon,
  GiftsRowIcon,
  LanguageRowIcon,
  SettingsGearRowIcon,
  CalendarCheckRowIcon,
  VipCrownRowIcon,
  PasswordRowIcon,
  NicknameRowIcon,
  DepositWalletFlatIcon,
  WithdrawCardFlatIcon,
  ServiceSettingsIcon,
  ServiceFeedbackIcon,
  ServiceAnnouncementIcon,
  ServiceCustomerIcon,
  ServiceGuideIcon,
  ServiceAboutIcon
} from '../components/AccountIcons';
import { getVipBadgeImage } from '../constants/vipTiers';
import { BeginnerGuideModal } from '../components/GuideAndPolicyModals';
import { PinkSafePlateLogo, BonusVaultPlateLogo, LanguageFlagBadge } from '../components/BrandLogos';

interface AccountProps {
  onOpenLanguage?: () => void;
}

export const Account: React.FC<AccountProps> = () => {
  const {
    user,
    logout,
    updateUserAvatar,
    setActiveTab,
    setHistoryFilterTab,
    unreadNotificationsCount,
    setIsNotificationOpen,
    markNotificationsRead,
    verifyUserGmail,
    language,
    showToast,
    syncServerDataNow
  } = useApp();

  const isAdminPhoneOwner = checkAdminPhoneOwner(user);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [hideBalance, setHideBalance] = useState(false);
  const [isRefreshingBal, setIsRefreshingBal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showGmailVerifyModal, setShowGmailVerifyModal] = useState(false);
  const [gmailInput, setGmailInput] = useState('');
  const [gmailPopupFallback, setGmailPopupFallback] = useState(false);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [gmailError, setGmailError] = useState('');

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState('Suggestion');
  const [feedbackText, setFeedbackText] = useState('');

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = feedbackText.trim();
    if (!msg) {
      showToast('Please write your feedback first');
      return;
    }
    try {
      const key = 'dw_user_feedbacks';
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      const next = [
        { id: Date.now(), category: feedbackCategory, message: msg, user: user.uid || user.phone || 'member' },
        ...(Array.isArray(existing) ? existing : [])
      ].slice(0, 20);
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
    setFeedbackText('');
    setShowFeedbackModal(false);
    showToast('Thank you! Feedback submitted');
  };

  const handleConnectGmailPopup = async () => {
    if (gmailBusy) return;
    setGmailBusy(true);
    setGmailError('');
    try {
      const popupRes = await connectGmailWithPopup();
      if (popupRes?.email) {
        const verifyRes = await verifyUserGmail(popupRes.email);
        if (verifyRes.success) {
          setShowGmailVerifyModal(false);
          setGmailInput('');
          setGmailPopupFallback(false);
        } else {
          setGmailError(verifyRes.message);
        }
      } else {
        setGmailPopupFallback(true);
        setGmailError(popupRes?.message || 'Enter your @gmail.com address below to verify.');
      }
    } catch {
      setGmailPopupFallback(true);
      setGmailError('Enter your @gmail.com address below to verify.');
    } finally {
      setGmailBusy(false);
    }
  };

  const handleManualGmailVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gmailBusy) return;
    setGmailBusy(true);
    setGmailError('');
    try {
      const res = await verifyUserGmail(gmailInput);
      if (res.success) {
        setShowGmailVerifyModal(false);
        setGmailInput('');
        setGmailPopupFallback(false);
      } else {
        setGmailError(res.message);
      }
    } finally {
      setGmailBusy(false);
    }
  };

  const copyUid = () => {
    navigator.clipboard?.writeText(user.uid).catch(() => {});
    showToast('Copy successful');
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast('Image size should be under 10MB');
      return;
    }
    try {
      const compressed = await compressImageFileToDataUrl(file, 320, 0.82);
      updateUserAvatar(compressed);
    } catch {
      showToast('Failed to process image');
    } finally {
      e.target.value = '';
    }
  };

  const go = (tab: string) => {
    setActiveTab(tab);
    window.location.hash = `#/${tab}`;
  };

  const langBadge = getLanguageBadge(language);

  const menuRows = [
    {
      id: 'notification',
      label: getTranslation(language, 'notification'),
      icon: NotificationRowIcon,
      onClick: () => {
        markNotificationsRead();
        setIsNotificationOpen(true);
      },
      rightNode:
        unreadNotificationsCount > 0 ? (
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-[11px] font-black text-emerald-400">
              {unreadNotificationsCount}
            </span>
          </span>
        ) : null
    },
    {
      id: 'gifts',
      label: getTranslation(language, 'gifts'),
      icon: GiftsRowIcon,
      onClick: () => go('gifts')
    },
    {
      id: 'salary',
      label: getTranslation(language, 'agentDailySalaryMenu'),
      icon: SalaryRowIcon,
      onClick: () => go('salary'),
      rightText: 'Up to ৳100,000'
    },
    {
      id: 'attendance',
      label: getTranslation(language, 'dailySignInMenu'),
      icon: CalendarCheckRowIcon,
      onClick: () => go('attendence')
    },
    {
      id: 'game-statistics',
      label: getTranslation(language, 'gameStatistics'),
      icon: StatsRowIcon,
      onClick: () => go('game-statistics')
    },
    {
      id: 'activity',
      label: getTranslation(language, 'myActivity'),
      icon: VoucherTicketRowIcon,
      onClick: () => go('activity')
    },
    {
      id: 'language',
      label: getTranslation(language, 'language'),
      icon: LanguageRowIcon,
      onClick: () => go('language'),
      rightNode: <LanguageFlagBadge code={language} size="sm" />,
      rightText: langBadge.nativeName
    },
    {
      id: 'safe',
      label: getTranslation(language, 'safeVaultMenu'),
      icon: ShieldCheckRowIcon,
      onClick: () => go('safe'),
      rightText: `৳${user.safeBalance.toFixed(2)}`
    },
    {
      id: 'vip',
      label: getTranslation(language, 'vipRewardsMenu'),
      icon: VipCrownRowIcon,
      onClick: () => go('vip'),
      rightNode: (
        <img
          src={user.vipLevel >= 1 ? getVipBadgeImage(user.vipLevel) : '/assets/media/image_b85a3980.png'}
          alt={`VIP${user.vipLevel}`}
          className={
            user.vipLevel >= 1
              ? 'w-5 h-6 object-contain'
              : 'w-5 h-5 object-cover [clip-path:polygon(50%_2%,94%_22%,86%_73%,50%_98%,14%_73%,6%_22%)]'
          }
        />
      ),
      rightText: `VIP${user.vipLevel}`
    },
    {
      id: 'change-nickname',
      label: getTranslation(language, 'changeNickname'),
      icon: NicknameRowIcon,
      onClick: () => go('change-nickname'),
      rightText: user.nickname
    },
    {
      id: 'change-password',
      label: getTranslation(language, 'changePasswordHeader'),
      icon: PasswordRowIcon,
      onClick: () => go('change-login-password')
    },
    {
      id: 'beginner-guide',
      label: getTranslation(language, 'beginnersGuide'),
      icon: SettingsGearRowIcon,
      onClick: () => setShowGuideModal(true)
    },
    {
      id: 'privacy-risk',
      label: getTranslation(language, 'privacyAndRisk'),
      icon: ShieldCheckRowIcon,
      onClick: () => go('privacy-&-risk')
    },
    {
      id: 'online-service',
      label: 'Online service',
      icon: SupportGamepadRowIcon,
      onClick: () => setActiveTab('live-chat', '#/live-chat?view=hub'),
      rightText: '24/7 Live'
    },
    {
      id: 'customer-service',
      label: getTranslation(language, 'customerService'),
      icon: HeadsetServiceRowIcon,
      onClick: () => go('customer-service')
    },
    ...(user.isMentor || isAdminPhoneOwner
      ? [
          {
            id: 'mentor-panel',
            label: 'Mentor Panel',
            icon: Users,
            onClick: () => setActiveTab('mentor', '#/mentor-ewi777-panel'),
            rightText: 'Team Portal'
          }
        ]
      : []),
    ...(isAdminPhoneOwner
      ? [
          {
            id: 'super-admin',
            label: 'Super Controller',
            icon: SettingsGearRowIcon,
            onClick: () => {
              setActiveTab('admin', '#/admin-ewi777-panel-009');
            }
          }
        ]
      : [])
  ];

  return (
    <div className="min-h-screen dw-ambient-canvas text-white pb-28">
      {/* Private Club Obsidian Hero */}
      <div className="dw-hero-vault text-white px-4 pt-5 pb-16 rounded-b-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="relative cursor-pointer select-none flex-shrink-0"
              onClick={() => fileInputRef.current?.click()}
              title="Click to upload profile photo"
            >
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                className="hidden"
                onChange={handleAvatarFile}
              />
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.nickname}
                  className="w-13 h-13 rounded-full object-cover border-2 border-[#EF4444] shadow-md"
                />
              ) : (
                <div className="w-13 h-13 rounded-full bg-white/10 border-2 border-[#EF4444] shadow-md flex items-center justify-center text-[#EF4444] font-black text-lg">
                  {(user.nickname || user.phone || 'M').charAt(0).toUpperCase() || <UserIcon className="w-6 h-6" />}
                </div>
              )}
              <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-gradient-to-br from-[#E11D48] to-[#B91C1C] text-white flex items-center justify-center shadow border border-[#07060C]">
                <Camera className="w-3 h-3" />
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-base font-black text-white tracking-tight truncate">
                {getTranslation(language, 'helloGreeting')} <span className="uppercase">{user.nickname || user.phone || 'MEMBER'}</span>
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap text-[11px]">
                <button
                  type="button"
                  onClick={() => go('vip')}
                  className="px-2 py-0.5 rounded-lg bg-gradient-to-r from-[#EF4444] to-[#B91C1C] text-white font-black flex items-center gap-1 shadow-2xs active:scale-95"
                >
                  <img
                    src={user.vipLevel >= 1 ? getVipBadgeImage(user.vipLevel) : '/assets/media/image_b85a3980.png'}
                    alt={`VIP${user.vipLevel}`}
                    className={
                      user.vipLevel >= 1
                        ? 'w-3.5 h-3.5 object-contain'
                        : 'w-3.5 h-3.5 object-cover [clip-path:polygon(50%_2%,94%_22%,86%_73%,50%_98%,14%_73%,6%_22%)]'
                    }
                  />
                  <span>VIP{user.vipLevel}</span>
                </button>

                <span className="inline-flex items-center gap-1 font-bold text-zinc-300 tabular-nums">
                  <span>UID {user.uid || 'N/A'}</span>
                  {user.uid && (
                    <button
                      type="button"
                      onClick={copyUid}
                      aria-label="Copy UID"
                      className="p-0.5 rounded text-[#EF4444] hover:bg-white/10 active:scale-90"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  )}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    if (!user.gmailVerified) {
                      setGmailError('');
                      setShowGmailVerifyModal(true);
                    }
                  }}
                  className={`inline-flex items-center gap-1 font-black transition-colors ${
                    user.gmailVerified
                      ? 'text-emerald-300'
                      : 'text-[#EF4444] hover:underline active:scale-95'
                  }`}
                >
                  {user.gmailVerified ? (
                    <>
                      <BadgeCheck className="w-3.5 h-3.5" />
                      <span>Verified</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Verify ID</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right Top Circular Action Buttons: Notification & Customer Service */}
          <div className="flex items-center gap-2 flex-shrink-0 pt-0.5">
            <button
              type="button"
              onClick={() => {
                markNotificationsRead();
                setIsNotificationOpen(true);
              }}
              aria-label="Notifications"
              className="relative w-9 h-9 rounded-xl bg-white/10 border border-white/15 shadow-xs flex items-center justify-center active:scale-95 transition-all"
            >
              <NotificationRowIcon size={20} />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#EF4444] ring-2 ring-[#08080C]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => go('customer-service')}
              aria-label="Customer Service"
              className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 shadow-xs flex items-center justify-center active:scale-95 transition-all"
            >
              <HeadsetServiceRowIcon size={20} />
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 -mt-11 space-y-4">
        {/* Compact Balance Strip with Deposit & Withdraw Icons (matching Pic 5 in Crimson/Gold UI) */}
        <div className="dw-glass-accent rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 relative overflow-hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => go('wallet')}
              className="flex items-center gap-1.5 text-left active:scale-98 transition-transform min-w-0"
            >
              <span
                className={`text-[28px] sm:text-[31px] font-extrabold font-display tracking-tight tabular-nums leading-none truncate ${
                  hideBalance ? 'text-white' : 'text-[#F87171]'
                }`}
              >
                {hideBalance ? '••••••' : `৳${user.balance.toFixed(2)}`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsRefreshingBal(true);
                Promise.resolve(syncServerDataNow?.()).finally(() => {
                  window.setTimeout(() => setIsRefreshingBal(false), 600);
                });
              }}
              aria-label="Refresh balance"
              className="p-1.5 rounded-full text-zinc-300 hover:text-white hover:bg-white/[0.08] active:scale-90 transition-all flex-shrink-0"
            >
              <RefreshCw className={`w-4.5 h-4.5 ${isRefreshingBal ? 'animate-spin text-[#E5C88B]' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setHideBalance((prev) => !prev)}
              aria-label="Toggle balance visibility"
              className="p-1 rounded-full text-zinc-500 hover:text-zinc-200 transition-colors flex-shrink-0"
            >
              {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="flex items-center gap-5 flex-shrink-0">
            <button
              type="button"
              onClick={() => go('deposit')}
              className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform group"
            >
              <div className="w-10 h-9 flex items-center justify-center">
                <DepositWalletFlatIcon size={36} />
              </div>
              <span className="text-[11px] font-medium text-[#A1A1AA] group-hover:text-white leading-none whitespace-nowrap">
                {getTranslation(language, 'deposit') || 'Deposit'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => go('withdraw')}
              className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform group"
            >
              <div className="w-10 h-9 flex items-center justify-center">
                <WithdrawCardFlatIcon size={36} />
              </div>
              <span className="text-[11px] font-medium text-[#A1A1AA] group-hover:text-white leading-none whitespace-nowrap">
                {getTranslation(language, 'withdraw') || 'Withdraw'}
              </span>
            </button>
          </div>
        </div>

        {/* Account Verification (Gmail) Card */}
        <div className="dw-glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                user.gmailVerified
                  ? 'bg-emerald-500/12 text-emerald-400 border border-emerald-500/30'
                  : 'bg-[#2B2316] text-[#E5C88B] border border-[#D8BE8B]/30'
              }`}
            >
              {user.gmailVerified ? <BadgeCheck className="w-5 h-5" /> : <Mail className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">ID Verification</span>
                <span
                  className={`text-[10px] font-semibold ${
                    user.gmailVerified ? 'text-emerald-400' : 'text-[#E5C88B]'
                  }`}
                >
                  · {user.gmailVerified ? 'Verified' : 'Unverified'}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                {user.gmailVerified && user.verifiedEmail
                  ? user.verifiedEmail
                  : 'Connect your @gmail.com account to verify your ID'}
              </div>
            </div>
          </div>
          {!user.gmailVerified && (
            <button
              type="button"
              onClick={() => {
                setGmailError('');
                setShowGmailVerifyModal(true);
              }}
              className="px-3.5 py-2 rounded-xl dw-btn-primary text-white text-[11px] font-bold whitespace-nowrap flex-shrink-0"
            >
              Verify
            </button>
          )}
        </div>

        {/* Safe Vault & Lucky Vault Quick Pair */}
        <div className="grid grid-cols-[1fr_auto] gap-2.5 items-stretch">
          <button
            type="button"
            onClick={() => go('safe')}
            className="dw-glass-accent rounded-2xl px-3.5 py-3.5 flex items-center justify-between gap-2.5 text-left classy-card-hover active:scale-[0.99] min-w-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <PinkSafePlateLogo size={40} />
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold font-display text-white leading-tight truncate">
                  {getTranslation(language, 'safeVaultMenu') || 'Safe Vault'}
                </div>
                <div className="text-[10.5px] text-zinc-400 mt-0.5 leading-snug truncate">
                  Daily interest 0.1%
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <span className="text-xs font-bold font-display dw-champagne-text tabular-nums">
                {hideBalance ? '••••' : `৳${(user.safeBalance || 0).toFixed(2)}`}
              </span>
              <ChevronRight className="w-4 h-4 text-violet-300" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => go('super-jackpot')}
            aria-label="Safe Bonus Vault"
            title="Lucky Jackpot"
            className="dw-glass-accent rounded-2xl px-3.5 py-2.5 border border-[#E5C88B]/30 hover:border-[#E5C88B]/65 flex flex-col items-center justify-center gap-1.5 classy-card-hover active:scale-95 transition-all flex-shrink-0 min-w-[78px]"
          >
            <BonusVaultPlateLogo size={40} />
            <span className="text-[10.5px] font-bold text-[#E5C88B] leading-none whitespace-nowrap">
              Bonus
            </span>
          </button>
        </div>

        {/* 2×2 Quick History Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => go('game-history')}
            className="dw-glass-card rounded-2xl p-3 flex items-center gap-2.5 text-left classy-card-hover active:scale-98"
          >
            <GameHistoryGridIcon size={36} />
            <div className="min-w-0">
              <div className="font-bold text-xs text-white truncate">
                {getTranslation(language, 'gameHistory')}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5 truncate">
                {getTranslation(language, 'myGameHistory')}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setHistoryFilterTab('all');
              go('transaction-history');
            }}
            className="dw-glass-card rounded-2xl p-3 flex items-center gap-2.5 text-left classy-card-hover active:scale-98"
          >
            <TransactionGridIcon size={36} />
            <div className="min-w-0">
              <div className="font-bold text-xs text-white truncate">
                {getTranslation(language, 'transactionHistory')}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5 truncate">
                {getTranslation(language, 'myTransactionHistory')}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setHistoryFilterTab('deposit');
              go('transaction-history');
            }}
            className="dw-glass-card rounded-2xl p-3 flex items-center gap-2.5 text-left classy-card-hover active:scale-98"
          >
            <DepositHistoryGridIcon size={36} />
            <div className="min-w-0">
              <div className="font-bold text-xs text-white truncate">
                {getTranslation(language, 'deposit')}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5 truncate">
                {getTranslation(language, 'myDepositHistory')}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setHistoryFilterTab('withdraw');
              go('transaction-history');
            }}
            className="dw-glass-card rounded-2xl p-3 flex items-center gap-2.5 text-left classy-card-hover active:scale-98"
          >
            <WithdrawHistoryGridIcon size={36} />
            <div className="min-w-0">
              <div className="font-bold text-xs text-white truncate">
                {getTranslation(language, 'withdraw')}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5 truncate">
                {getTranslation(language, 'myWithdrawHistory')}
              </div>
            </div>
          </button>
        </div>

        {/* Settings & Menu Card */}
        <div className="dw-glass-card rounded-2xl p-1.5 divide-y divide-white/[0.06]">
          {menuRows.map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.id}
                type="button"
                onClick={row.onClick}
                className="w-full px-3 py-3 flex items-center justify-between text-left hover:bg-white/[0.05] rounded-xl active:scale-99 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#161322] border border-white/[0.08] flex items-center justify-center flex-shrink-0">
                    <Icon size={22} className="w-5 h-5" />
                  </div>
                  <span className="text-[12.5px] font-semibold text-zinc-100 truncate">
                    {row.label}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {row.rightNode}
                  {row.rightText && (
                    <span className="text-xs font-medium text-zinc-400 max-w-[110px] truncate tabular-nums">
                      {row.rightText}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-zinc-600" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Service Center (6-Item 3×2 Grid matching reference) */}
        <section aria-label="Service center" className="dw-glass-card rounded-2xl px-4 py-4 space-y-4">
          <h2 className="text-[15px] font-bold font-display text-white tracking-tight px-0.5">
            Service center
          </h2>
          <div className="grid grid-cols-3 gap-x-2 gap-y-5">
            {[
              {
                id: 'settings',
                label: 'Settings',
                Icon: ServiceSettingsIcon,
                onClick: () => setShowSettingsModal(true)
              },
              {
                id: 'feedback',
                label: 'Feedback',
                Icon: ServiceFeedbackIcon,
                onClick: () => setShowFeedbackModal(true)
              },
              {
                id: 'announcement',
                label: 'Announcement',
                Icon: ServiceAnnouncementIcon,
                onClick: () => {
                  window.dispatchEvent(new CustomEvent('deshi-open-announcement', { detail: { force: true } }));
                }
              },
              {
                id: 'customer-service',
                label: 'Customer Service',
                Icon: ServiceCustomerIcon,
                onClick: () => go('customer-service')
              },
              {
                id: 'beginners-guide',
                label: "Beginner's Guide",
                Icon: ServiceGuideIcon,
                onClick: () => setShowGuideModal(true)
              },
              {
                id: 'about-us',
                label: 'About us',
                Icon: ServiceAboutIcon,
                onClick: () => go('privacy-&-risk')
              }
            ].map((item) => {
              const Icon = item.Icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="group flex flex-col items-center justify-start gap-2 min-h-[68px] px-1 py-1.5 rounded-xl hover:bg-white/[0.04] active:scale-95 transition-all focus:outline-none"
                >
                  <div className="w-10 h-10 flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5">
                    <Icon size={36} />
                  </div>
                  <span className="text-[11.5px] font-medium text-zinc-300 group-hover:text-white text-center leading-tight">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Log Out Button */}
        <button
          type="button"
          onClick={() => setShowLogoutConfirm(true)}
          className="w-full py-3.5 min-h-[46px] rounded-xl border border-rose-500/35 text-rose-300 bg-gradient-to-b from-rose-500/[0.09] to-[#120D10] font-bold text-xs hover:bg-rose-500/15 hover:border-rose-400/50 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
        >
          <LogOut className="w-4 h-4" />
          <span>{getTranslation(language, 'logout') || 'Log out'}</span>
        </button>
      </div>

      {showLogoutConfirm && (
        <div
          onClick={() => setShowLogoutConfirm(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[304px] dw-glass-accent rounded-2xl p-6 text-center space-y-5"
          >
            <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400 flex items-center justify-center mx-auto">
              <LogOut className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold font-display text-white">Do you want to log out?</h3>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  logout();
                }}
                className="w-full py-3 rounded-xl dw-btn-primary text-white font-bold text-sm"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="w-full py-2.5 rounded-xl dw-btn-obsidian text-zinc-200 font-semibold text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <BeginnerGuideModal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
        onOpenRiskDisclosure={() => {
          setShowGuideModal(false);
          go('privacy-&-risk');
        }}
      />

      {showSettingsModal && (
        <div
          onClick={() => setShowSettingsModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm dw-glass-accent border border-[#E5C88B]/30 rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between pb-1">
              <div className="flex items-center gap-2.5">
                <ServiceSettingsIcon size={28} />
                <h3 className="text-sm font-bold font-display text-white">Settings</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                aria-label="Close settings"
                className="p-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-white/[0.07] rounded-xl bg-[#120C0E] border border-white/[0.08]">
              {[
                { label: getTranslation(language, 'changeNickname') || 'Change Nickname', meta: user.nickname || 'Member', tab: 'change-nickname' },
                { label: getTranslation(language, 'changePasswordHeader') || 'Change Login Password', meta: 'Security', tab: 'change-login-password' },
                { label: getTranslation(language, 'language') || 'Language', meta: langBadge.nativeName, tab: 'language' }
              ].map((opt) => (
                <button
                  key={opt.tab}
                  type="button"
                  onClick={() => {
                    setShowSettingsModal(false);
                    go(opt.tab);
                  }}
                  className="w-full px-3.5 py-3.5 flex items-center justify-between text-left hover:bg-white/[0.04] first:rounded-t-xl last:rounded-b-xl transition-colors"
                >
                  <span className="text-xs font-semibold text-zinc-100">{opt.label}</span>
                  <span className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                    <span>{opt.meta}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {showFeedbackModal && (
        <div
          onClick={() => setShowFeedbackModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitFeedback}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm dw-glass-accent border border-[#E5C88B]/30 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ServiceFeedbackIcon size={28} />
                <div>
                  <h3 className="text-sm font-bold font-display text-white">Feedback</h3>
                  <p className="text-[11px] text-zinc-400">Share suggestions to help us improve</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFeedbackModal(false)}
                aria-label="Close feedback"
                className="p-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {['Suggestion', 'Payment', 'Bug'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFeedbackCategory(cat)}
                  className={`py-2 rounded-xl text-[11px] font-bold border transition-colors ${
                    feedbackCategory === cat
                      ? 'bg-[#DC2626]/25 border-[#EF4444]/60 text-white'
                      : 'bg-[#120C0E] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <textarea
              rows={4}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Write your feedback or issue here..."
              className="w-full bg-[#120C0E] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#E5C88B]/60 resize-none"
              required
            />
            <button
              type="submit"
              className="w-full py-3 rounded-xl dw-btn-primary text-white font-bold text-xs"
            >
              Submit Feedback
            </button>
          </form>
        </div>
      )}

      {showGmailVerifyModal && (
        <div
          onClick={() => !gmailBusy && setShowGmailVerifyModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm dw-glass-accent rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-[#E5C88B]/30 text-[#E5C88B] flex items-center justify-center">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold font-display text-white">Gmail ID Verification</h3>
                  <p className="text-[11px] text-zinc-400">Connect @gmail.com to verify your ID</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !gmailBusy && setShowGmailVerifyModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/[0.08] text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleConnectGmailPopup}
              disabled={gmailBusy}
              className="w-full py-3 rounded-xl dw-btn-primary text-white font-bold text-xs disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <Mail className="w-4 h-4" />
              <span>{gmailBusy ? 'Connecting Gmail...' : 'Connect Google (@gmail.com)'}</span>
            </button>

            {gmailError && (
              <div className="p-2.5 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-300 text-[11px] font-medium">
                {gmailError}
              </div>
            )}

            {(gmailPopupFallback || true) && (
              <form onSubmit={handleManualGmailVerify} className="space-y-2.5 pt-2 border-t border-white/[0.08]">
                <label className="block text-[11px] font-medium text-zinc-400">
                  Or enter your @gmail.com address to link:
                </label>
                <input
                  type="email"
                  value={gmailInput}
                  onChange={(e) => setGmailInput(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full bg-[#140F12] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-xs font-medium text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#EF4444]/60"
                  required
                />
                <button
                  type="submit"
                  disabled={gmailBusy}
                  className="w-full py-2.5 rounded-xl dw-btn-obsidian text-[#F6E4BE] font-bold text-xs disabled:opacity-60"
                >
                  {gmailBusy ? 'Verifying...' : 'Confirm & Verify Gmail'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
