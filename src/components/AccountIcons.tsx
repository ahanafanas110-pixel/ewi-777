import React, { useState, useEffect } from 'react';
import { useApp, getLocalDateStr } from '../context/AppContext';
import {
  X,
  Check,
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Crown,
  Award,
  Coins,
  Trophy,
  Gift,
  FileText,
  ArrowLeftRight,
  Bell,
  Ticket,
  Briefcase,
  BarChart3,
  Headphones,
  ShieldCheck,
  MessageSquare,
  Globe,
  Settings,
  CalendarCheck,
  KeyRound,
  UserPen
} from 'lucide-react';
import luxuryGiftVaultImg from '../assets/images/luxury_gift_vault_1798301819109.jpg';

const SquircleIcon: React.FC<{
  size?: number;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'violet' | 'champagne' | 'emerald' | 'platinum';
}> = ({ size = 44, icon: Icon, tone = 'violet' }) => {
  const toneStyles = {
    violet: 'from-[#231742] to-[#120D22] border-violet-500/35 text-violet-300',
    champagne: 'from-[#2B2316] to-[#14100B] border-[#D8BE8B]/35 text-[#E5C88B]',
    emerald: 'from-[#10261F] to-[#091410] border-emerald-500/30 text-emerald-300',
    platinum: 'from-[#1D1C26] to-[#100F16] border-white/[0.14] text-zinc-200'
  }[tone];

  return (
    <span
      style={{ width: size, height: size }}
      className={`rounded-xl bg-gradient-to-b border shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] flex items-center justify-center flex-shrink-0 ${toneStyles}`}
      aria-hidden="true"
    >
      <Icon className="w-[46%] h-[46%] stroke-[1.9]" />
    </span>
  );
};

const RowGlyph: React.FC<{
  size?: number;
  className?: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}> = ({ size = 20, className = '', icon: Icon }) => (
  <Icon
    className={`stroke-[1.9] ${className}`}
    style={{ width: Math.max(16, Math.round(size * 0.78)), height: Math.max(16, Math.round(size * 0.78)) }}
    aria-hidden="true"
  />
);

export const WalletPastelIcon: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <SquircleIcon size={size} icon={Wallet} tone="violet" />
);

export const DepositPastelIcon: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <SquircleIcon size={size} icon={ArrowDownCircle} tone="emerald" />
);

export const WithdrawPastelIcon: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <SquircleIcon size={size} icon={ArrowUpCircle} tone="platinum" />
);

export const DepositWalletFlatIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 24,
  className = ''
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 44 40"
    className={`flex-shrink-0 ${className}`}
    aria-hidden="true"
  >
    <circle cx="22" cy="14" r="9.5" fill="#FFE072" />
    <rect x="4" y="13" width="36" height="8" rx="3" fill="#EA5A0C" />
    <rect x="4" y="16" width="36" height="20" rx="3.5" fill="#F9A10B" />
    <path d="M4 22.8h9.5V19l6.8 6.8-6.8 6.8v-3.8H4z" fill="#FFDC73" />
    <path d="M31.5 21H40v10h-8.5a5 5 0 0 1 0-10z" fill="#EA5A0C" />
    <circle cx="32" cy="26" r="2" fill="#FFDC73" />
  </svg>
);

export const WithdrawCardFlatIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 24,
  className = ''
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 44 40"
    className={`flex-shrink-0 ${className}`}
    aria-hidden="true"
  >
    <rect x="3" y="12" width="38" height="24" rx="4" fill="#00B84D" />
    <rect x="3" y="17.5" width="38" height="5" fill="#008036" />
    <rect x="6.5" y="26.5" width="9.5" height="2.4" rx="1.2" fill="#5FE38E" />
    <rect x="19" y="26.5" width="4" height="2.4" rx="1.2" fill="#5FE38E" />
    <path d="M26.5 17.5V9.5h-4.5L29.5 2l7.5 7.5h-4.5v8z" fill="#5FE38E" />
  </svg>
);

export const VipPastelIcon: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <SquircleIcon size={size} icon={Crown} tone="champagne" />
);

export const ActivityAwardSquircleIcon: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <SquircleIcon size={size} icon={Award} tone="violet" />
);

export const BettingRebateSquircleIcon: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <SquircleIcon size={size} icon={Coins} tone="champagne" />
);

export const SuperJackpotSquircleIcon: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <SquircleIcon size={size} icon={Trophy} tone="emerald" />
);

export const FirstGiftSquircleIcon: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <SquircleIcon size={size} icon={Gift} tone="platinum" />
);

interface EventRewardsModalProps {
  isOpen: boolean;
  onLoginClick: () => void;
  onContinueBrowsing: () => void;
}

export const EventRewardsModal: React.FC<EventRewardsModalProps> = ({
  isOpen,
  onLoginClick,
  onContinueBrowsing
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-[340px] dw-glass-accent rounded-2xl overflow-hidden text-center">
        <div className="relative h-40 w-full overflow-hidden">
          <img
            src={luxuryGiftVaultImg}
            alt="Event Rewards"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0D0B16] to-transparent" />
        </div>

        <div className="px-6 pb-6 pt-2">
          <h3 className="text-xl font-bold text-white tracking-tight font-display">
            Event Rewards
          </h3>
          <p className="text-[13px] text-zinc-400 leading-relaxed mt-2 mb-5">
            Sign in to unlock exclusive{' '}
            <span className="text-violet-300 font-semibold">event rewards</span> and daily member bonuses.
          </p>

          <button
            type="button"
            onClick={onLoginClick}
            className="w-full py-3 rounded-xl dw-btn-primary text-white font-bold text-sm"
          >
            Sign in to participate
          </button>

          <button
            type="button"
            onClick={onContinueBrowsing}
            className="mt-3.5 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            Continue browsing
          </button>
        </div>
      </div>
    </div>
  );
};

// ===== Account 2x2 Grid & Settings Row Refined Obsidian Icons =====
export const GameHistoryGridIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <SquircleIcon size={size} icon={FileText} tone="violet" />
);

export const TransactionGridIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <SquircleIcon size={size} icon={ArrowLeftRight} tone="platinum" />
);

export const DepositHistoryGridIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <SquircleIcon size={size} icon={ArrowDownCircle} tone="emerald" />
);

export const WithdrawHistoryGridIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <SquircleIcon size={size} icon={ArrowUpCircle} tone="champagne" />
);

export const NotificationRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-violet-300 ${className}`} icon={Bell} />
);

export const VoucherTicketRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-violet-300 ${className}`} icon={Ticket} />
);

export const SalaryRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-[#E5C88B] ${className}`} icon={Briefcase} />
);

export const StatsRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-violet-300 ${className}`} icon={BarChart3} />
);

export const SupportGamepadRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-violet-300 ${className}`} icon={MessageSquare} />
);

export const ShieldCheckRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-emerald-400 ${className}`} icon={ShieldCheck} />
);

export const HeadsetServiceRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-violet-300 ${className}`} icon={Headphones} />
);

export const GiftsRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-violet-300 ${className}`} icon={Gift} />
);

export const LanguageRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-zinc-300 ${className}`} icon={Globe} />
);

export const SettingsGearRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-zinc-300 ${className}`} icon={Settings} />
);

export const CalendarCheckRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-violet-300 ${className}`} icon={CalendarCheck} />
);

export const VipCrownRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-[#E5C88B] ${className}`} icon={Crown} />
);

export const PasswordRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-zinc-300 ${className}`} icon={KeyRound} />
);

export const NicknameRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <RowGlyph size={size} className={`text-zinc-300 ${className}`} icon={UserPen} />
);

export const FIRST_DEPOSIT_TIERS = [
  { deposit: 100, bonus: 18 },
  { deposit: 300, bonus: 48 },
  { deposit: 500, bonus: 88 },
  { deposit: 1000, bonus: 158 },
  { deposit: 3000, bonus: 388 },
  { deposit: 5000, bonus: 588 },
  { deposit: 10000, bonus: 1088 },
  { deposit: 50000, bonus: 4888 }
];

export const ExtraFirstDepositModal: React.FC = () => {
  const {
    user,
    depositRequests,
    firstDepositModalOpen,
    setFirstDepositModalOpen,
    claimExtraFirstDepositBonus,
    setActiveTab,
    showToast
  } = useApp();
  const [noMoreToday, setNoMoreToday] = useState(false);

  useEffect(() => {
    if (firstDepositModalOpen) {
      setNoMoreToday(false);
    }
  }, [firstDepositModalOpen]);

  const totalDep = Number(user.totalDeposited) || 0;
  const userApprovedDeposits = depositRequests
    .filter((d) => d.userId === user.id && d.status === 'approved')
    .sort((a, b) => Number(a.createdAtMs || 0) - Number(b.createdAtMs || 0));
  const effectiveFirstDep =
    typeof user.firstDepositAmount === 'number' && user.firstDepositAmount > 0
      ? user.firstDepositAmount
      : userApprovedDeposits.length > 0
      ? Number(userApprovedDeposits[0].amount || 0)
      : totalDep;

  const hasCompletedAnyDeposit =
    effectiveFirstDep > 0 ||
    depositRequests.some((d) => d.userId === user.id && d.status === 'approved');

  const eligibleTier =
    [...FIRST_DEPOSIT_TIERS].reverse().find((t) => effectiveFirstDep >= t.deposit)?.deposit || 0;

  const claimedMap = user.claimedFirstDepositTiers || {};
  const hasClaimedAnyTier = Object.values(claimedMap).some(Boolean);

  if (!user.isLoggedIn || !firstDepositModalOpen || !hasCompletedAnyDeposit || hasClaimedAnyTier) {
    return null;
  }

  const handleClose = () => {
    if (noMoreToday) {
      localStorage.setItem('ewi777_fd_hide_date', getLocalDateStr());
    }
    setFirstDepositModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-[348px] rounded-2xl overflow-hidden dw-glass-accent flex flex-col max-h-[78vh]">
        <div className="dw-hero-vault px-4 py-4 text-center text-white">
          <h3 className="text-base font-bold tracking-tight font-display">Extra first deposit bonus</h3>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Each account can claim 1 reward tier once
          </p>
        </div>

        <div className="p-3 space-y-2.5 overflow-y-auto flex-1 bg-[#07060C]">
          {FIRST_DEPOSIT_TIERS.map((tier) => {
            const current = Math.min(effectiveFirstDep, tier.deposit);
            const pct = Math.min(100, Math.round((current / tier.deposit) * 100));
            const isClaimed = Boolean(claimedMap[String(tier.deposit)]);
            const canCollect = !hasClaimedAnyTier && !isClaimed && tier.deposit === eligibleTier;
            const isSkippedLowerTier = !canCollect && eligibleTier > 0 && tier.deposit < eligibleTier;

            return (
              <div
                key={tier.deposit}
                className={`rounded-xl p-3 border space-y-2 transition-colors ${
                  canCollect
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : 'bg-[#0F0D18] border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-zinc-200">
                    First deposit{' '}
                    <span className="text-violet-300 tabular-nums">{tier.deposit.toLocaleString()}</span>
                  </span>
                  <span className="text-emerald-400 font-bold tabular-nums">+ ৳{tier.bonus.toFixed(2)}</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-snug">
                  Deposit {tier.deposit.toLocaleString()} for the first time and claim ৳{tier.bonus} bonus
                </p>

                <div className="flex items-center gap-2.5 pt-0.5">
                  <div className="flex-1 h-4 rounded-lg bg-[#161322] border border-white/[0.08] relative overflow-hidden flex items-center justify-center">
                    <div
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-violet-700 to-purple-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                    <span className="relative z-10 text-[10px] font-bold tabular-nums text-white">
                      {Math.floor(current)}/{tier.deposit}
                    </span>
                  </div>

                  {isClaimed ? (
                    <span className="px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[11px] font-bold">
                      Collected
                    </span>
                  ) : hasClaimedAnyTier || isSkippedLowerTier ? (
                    <span className="px-3 py-1 rounded-lg bg-[#161322] text-zinc-500 border border-white/[0.07] text-[11px] font-semibold">
                      Locked
                    </span>
                  ) : canCollect ? (
                    <button
                      type="button"
                      onClick={() => {
                        const res = claimExtraFirstDepositBonus(tier.deposit, tier.bonus);
                        if (!res.success) showToast(res.message);
                      }}
                      className="px-3.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold active:scale-95"
                    >
                      Collect
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setFirstDepositModalOpen(false);
                        setActiveTab('deposit');
                        window.location.hash = '#/deposit';
                      }}
                      className="px-3.5 py-1 rounded-lg border border-violet-500/45 text-violet-300 hover:bg-violet-500/15 text-[11px] font-bold active:scale-95 transition-colors"
                    >
                      Deposit
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-3 bg-[#0C0B14] border-t border-white/[0.08] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setNoMoreToday((v) => !v)}
            className="flex items-center gap-2 text-[11px] font-medium text-zinc-400 select-none"
          >
            <span
              className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                noMoreToday
                  ? 'bg-violet-600 border-violet-500 text-white'
                  : 'border-white/[0.16] bg-[#14121F]'
              }`}
            >
              {noMoreToday && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <span>No reminders today</span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleClose();
              setActiveTab('first-gift');
              window.location.hash = '#/first-gift';
            }}
            className="px-5 py-1.5 rounded-lg dw-btn-primary text-white font-bold text-xs"
          >
            Activity
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={handleClose}
        aria-label="Close first deposit bonus popup"
        className="mt-4 w-9 h-9 rounded-full border border-white/30 text-zinc-200 flex items-center justify-center bg-[#12101D]/90 hover:border-violet-400 active:scale-95 transition-colors"
      >
        <X className="w-4 h-4 stroke-[2.2]" />
      </button>
    </div>
  );
};

/* ---------- Service Center 6-Icon Duotone Set (Crimson-Coral & Soft Rose) ---------- */

export const ServiceSettingsIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M17.2 5.4c.4-1.2 1.4-1.9 2.8-1.9s2.4.7 2.8 1.9l.5 1.8c.8.2 1.6.5 2.3.9l1.6-.9c1.1-.6 2.4-.4 3.3.5l.2.2c.9.9 1.1 2.2.5 3.3l-.9 1.6c.4.7.7 1.5.9 2.3l1.8.5c1.2.4 1.9 1.4 1.9 2.8s-.7 2.4-1.9 2.8l-1.8.5c-.2.8-.5 1.6-.9 2.3l.9 1.6c.6 1.1.4 2.4-.5 3.3l-.2.2c-.9.9-2.2 1.1-3.3.5l-1.6-.9c-.7.4-1.5.7-2.3.9l-.5 1.8c-.4 1.2-1.4 1.9-2.8 1.9s-2.4-.7-2.8-1.9l-.5-1.8c-.8-.2-1.6-.5-2.3-.9l-1.6.9c-1.1.6-2.4.4-3.3-.5l-.2-.2c-.9-.9-1.1-2.2-.5-3.3l.9-1.6c-.4-.7-.7-1.5-.9-2.3l-1.8-.5C5.7 21 5 20 5 18.6s.7-2.4 1.9-2.8l1.8-.5c.2-.8.5-1.6.9-2.3l-.9-1.6c-.6-1.1-.4-2.4.5-3.3l.2-.2c.9-.9 2.2-1.1 3.3-.5l1.6.9c.7-.4 1.5-.7 2.3-.9l.6-1.8Z"
      fill="#FDB8BB"
    />
    <circle cx="20" cy="18.6" r="4.8" fill="#FF5A5F" />
  </svg>
);

export const ServiceFeedbackIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <rect x="8.5" y="7.5" width="23" height="27.5" rx="6" fill="#FDB8BB" />
    <rect x="14" y="4.5" width="12" height="6.2" rx="3.1" fill="#FF5A5F" />
    <rect x="13.5" y="16.5" width="13" height="2.6" rx="1.3" fill="#FF5A5F" />
    <rect x="13.5" y="23.2" width="8.5" height="2.6" rx="1.3" fill="#FF5A5F" />
  </svg>
);

export const ServiceAnnouncementIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M11.5 23h4.2v9.5a2.1 2.1 0 0 1-4.2 0V23Z"
      fill="#FF5A5F"
    />
    <path
      d="M8.5 13.5a2.5 2.5 0 0 1 2.5-2.5h5.5l11.2-3.4a2.2 2.2 0 0 1 2.8 2.1v17.6a2.2 2.2 0 0 1-2.8 2.1L16.5 26H11a2.5 2.5 0 0 1-2.5-2.5v-10Z"
      fill="#FDB8BB"
    />
    <path
      d="M30.5 14.3a4.3 4.3 0 0 1 0 8.4v-8.4Z"
      fill="#FF5A5F"
    />
    <rect x="14.5" y="11" width="2.2" height="15" fill="#FF5A5F" fillOpacity="0.28" />
  </svg>
);

export const ServiceCustomerIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M20 5.5c-8 0-14.5 6.3-14.5 14 0 3.7 1.5 7 3.9 9.5l-2.6 5.2 6.8-1.9c1.9.8 4.1 1.2 6.4 1.2 8 0 14.5-6.3 14.5-14s-6.5-14-14.5-14Z"
      fill="#FF5A5F"
    />
    <path
      d="M20 10.2c-5.4 0-9.6 4.1-9.6 9.3 0 5.1 4.2 9.2 9.6 9.2s9.6-4.1 9.6-9.2c0-2.1-.7-4-2-5.6-.9 1.6-2.4 2.5-3.8 2.5-1.1 0-1.9-.6-2.1-1.6-.2-1 .1-2.4.7-4.4a10.5 10.5 0 0 0-2.4-.2Z"
      fill="#FDB8BB"
    />
    <rect x="16.2" y="18.2" width="2.5" height="5.2" rx="1.25" fill="#FF5A5F" />
    <rect x="21.4" y="18.2" width="2.5" height="5.2" rx="1.25" fill="#FF5A5F" />
  </svg>
);

export const ServiceGuideIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M6.2 10.5c0-1.7 1.4-2.9 3.1-2.6L19.4 10v22.2l-10.3-2.1a3.2 3.2 0 0 1-2.9-3.1V10.5Z"
      fill="#FDB8BB"
    />
    <path
      d="M33.8 10.5c0-1.7-1.4-2.9-3.1-2.6L20.6 10v22.2l10.3-2.1a3.2 3.2 0 0 0 2.9-3.1V10.5Z"
      fill="#FDB8BB"
      fillOpacity="0.88"
    />
    <rect x="19.3" y="10" width="1.4" height="22.2" fill="#FF5A5F" fillOpacity="0.45" />
    <rect x="10.2" y="14.5" width="5.8" height="2.3" rx="1.15" transform="rotate(10 10.2 14.5)" fill="#FF5A5F" />
    <rect x="10.2" y="20" width="4.4" height="2.3" rx="1.15" transform="rotate(10 10.2 20)" fill="#FF5A5F" />
  </svg>
);

export const ServiceAboutIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M20 5.5 7.5 12.6l12.5 7.1 12.5-7.1L20 5.5Z"
      fill="#FF5A5F"
      stroke="#FF5A5F"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path
      d="M7.5 15.6v11.6L18.4 33.4V21.7L7.5 15.6Z"
      fill="#FDB8BB"
      stroke="#FDB8BB"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M32.5 15.6v11.6L21.6 33.4V21.7l10.9-6.1Z"
      fill="#F79FA4"
      stroke="#F79FA4"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

export const ServicePasswordIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M13.5 16.5v-3.2a6.5 6.5 0 0 1 13 0v3.2"
      stroke="#FF5A5F"
      strokeWidth="3.4"
      strokeLinecap="round"
    />
    <rect x="8.5" y="16" width="23" height="17" rx="5.5" fill="#FDB8BB" />
    <circle cx="20" cy="23.2" r="2.7" fill="#FF5A5F" />
    <rect x="18.6" y="24.2" width="2.8" height="4.8" rx="1.4" fill="#FF5A5F" />
  </svg>
);

export const ServiceNicknameIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <circle cx="17.5" cy="13.5" r="5.5" fill="#FDB8BB" />
    <path
      d="M7.5 31c0-5.4 4.5-9.2 10-9.2s10 3.8 10 9.2a2.2 2.2 0 0 1-2.2 2.2H9.7A2.2 2.2 0 0 1 7.5 31Z"
      fill="#FDB8BB"
    />
    <path
      d="M27.8 20.6 32 24.8l-7.2 7.2-4.8.6.6-4.8 7.2-7.2Z"
      fill="#FF5A5F"
      stroke="#FF5A5F"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);

export const ServicePrivacyIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path
      d="M20 5.5 8 10.6v8.8c0 7.7 5.1 13.7 12 16 6.9-2.3 12-8.3 12-16v-8.8L20 5.5Z"
      fill="#FDB8BB"
    />
    <path
      d="M15.2 20.2 18.6 23.6 25.4 16.4"
      stroke="#FF5A5F"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const ServiceOnlineIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <rect x="6.5" y="9" width="27" height="19" rx="6" fill="#FDB8BB" />
    <path d="M12.5 27.2 10 33.4l8-5.4h-5.5Z" fill="#FDB8BB" />
    <circle cx="14.5" cy="18.5" r="2.1" fill="#FF5A5F" />
    <circle cx="20" cy="18.5" r="2.1" fill="#FF5A5F" />
    <circle cx="25.5" cy="18.5" r="2.1" fill="#FF5A5F" />
  </svg>
);


