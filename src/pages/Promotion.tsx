import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { apiUrl } from '../utils/phoneAndApi';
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
  Banknote,
  Gift,
  HelpCircle,
  Check,
  X,
  ArrowRight,
  ArrowLeft,
  ArrowDown
} from 'lucide-react';
import { getTranslation } from '../utils/i18n';

interface ChestMilestone {
  target: number;
  reward: number;
}

const PROMOTION_CHEST_ROWS: Array<{ dir: 'ltr' | 'rtl'; items: ChestMilestone[] }> = [
  {
    dir: 'ltr',
    items: [
      { target: 1, reward: 90 },
      { target: 2, reward: 100 },
      { target: 3, reward: 110 },
      { target: 5, reward: 240 }
    ]
  },
  {
    dir: 'rtl',
    items: [
      { target: 10, reward: 650 },
      { target: 15, reward: 700 },
      { target: 20, reward: 750 },
      { target: 30, reward: 1600 }
    ]
  },
  {
    dir: 'ltr',
    items: [
      { target: 50, reward: 3400 },
      { target: 75, reward: 4500 },
      { target: 100, reward: 4750 },
      { target: 150, reward: 10000 }
    ]
  },
  {
    dir: 'rtl',
    items: [
      { target: 200, reward: 10500 },
      { target: 300, reward: 22000 },
      { target: 500, reward: 46000 },
      { target: 750, reward: 60000 }
    ]
  },
  {
    dir: 'ltr',
    items: [
      { target: 1000, reward: 62500 },
      { target: 1500, reward: 130000 },
      { target: 2000, reward: 135000 },
      { target: 3000, reward: 280000 }
    ]
  },
  {
    dir: 'rtl',
    items: [
      { target: 4000, reward: 290000 },
      { target: 5000, reward: 300000 },
      { target: 6000, reward: 310000 },
      { target: 7500, reward: 480000 }
    ]
  },
  {
    dir: 'ltr',
    items: [{ target: 10000, reward: 825000 }]
  }
];

const TreasureChestSvg: React.FC<{ state: 'locked' | 'ready' | 'claimed' }> = ({ state }) => {
  const isReady = state === 'ready';
  const isClaimed = state === 'claimed';
  const bodyPrimary = isClaimed ? '#94A3B8' : isReady ? '#0891B2' : '#0EA5E9';
  const bodyDark = isClaimed ? '#64748B' : isReady ? '#0E7490' : '#0369A1';
  const trimGold = isClaimed ? '#CBD5E1' : '#F59E0B';
  const trimHighlight = isClaimed ? '#E2E8F0' : '#FDE68A';

  return (
    <svg width="42" height="38" viewBox="0 0 48 44" fill="none" aria-hidden="true">
      {/* Soft glow base */}
      <ellipse
        cx="24"
        cy="39"
        rx="16"
        ry="3.5"
        fill={isReady ? '#06B6D4' : '#94A3B8'}
        fillOpacity={isReady ? '0.28' : '0.18'}
      />
      {/* Chest lid */}
      <path
        d={
          isClaimed || isReady
            ? 'M8 17C8 10.5 13 7 24 7C35 7 40 10.5 40 17H8Z'
            : 'M8 19C8 12.5 13 9 24 9C35 9 40 12.5 40 19H8Z'
        }
        fill={bodyPrimary}
        stroke={bodyDark}
        strokeWidth="1.6"
      />
      {/* Lid metallic straps */}
      <rect x="13" y={isClaimed || isReady ? '8' : '10'} width="4" height="9" rx="1.2" fill={trimGold} />
      <rect x="31" y={isClaimed || isReady ? '8' : '10'} width="4" height="9" rx="1.2" fill={trimGold} />
      {/* Open interior glow for ready chests */}
      {isReady && (
        <rect x="10" y="16" width="28" height="5" rx="1.5" fill="#FEF08A" />
      )}
      {/* Chest lower body */}
      <rect
        x="8"
        y="19"
        width="32"
        height="17"
        rx="3.5"
        fill={bodyDark}
        stroke={bodyDark}
        strokeWidth="1.5"
      />
      {/* Front highlight panel */}
      <rect x="10" y="21" width="28" height="13" rx="2" fill={bodyPrimary} />
      {/* Vertical gold bands */}
      <rect x="13" y="19" width="4" height="17" fill={trimGold} />
      <rect x="31" y="19" width="4" height="17" fill={trimGold} />
      {/* Center clasp */}
      <rect x="20" y="16.5" width="8" height="8" rx="2" fill={trimHighlight} stroke={trimGold} strokeWidth="1.4" />
      <circle cx="24" cy="20.5" r="1.4" fill={bodyDark} />
      {/* Sparkle star when ready */}
      {isReady && (
        <path
          d="M39 5L40.2 8.2L43.5 9.4L40.2 10.6L39 13.8L37.8 10.6L34.5 9.4L37.8 8.2L39 5Z"
          fill="#F59E0B"
        />
      )}
    </svg>
  );
};

export const Promotion: React.FC = () => {
  const {
    user,
    allUsers,
    referrals,
    depositRequests,
    adminSettings,
    language,
    setActiveTab,
    applyServerUserUpdate,
    showToast,
    copyInviteLink,
    copyInviteCode,
    getInviteLink
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<'members' | 'tiers' | 'rules'>('members');
  const [levelFilter, setLevelFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [carouselSlide, setCarouselSlide] = useState<0 | 1>(0);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showChestRules, setShowChestRules] = useState(false);
  const [claimingTarget, setClaimingTarget] = useState<number | null>(null);
  const [serverValidRefs, setServerValidRefs] = useState<number | null>(null);
  const rulesSectionRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const tzOffset =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;

  // Build deduplicated 3-Level tree (Level 1 -> Level 2 -> Level 3) & exact yesterday + overall stats
  const {
    level1,
    level2,
    level3,
    allLevels,
    thisWeekCount,
    totalCommission,
    yesterdayCommission,
    yesterdayStats
  } = useMemo(
    () => buildThreeLevelTeamSummary(user, allUsers, referrals, tzOffset, depositRequests),
    [user, allUsers, referrals, tzOffset, depositRequests]
  );

  const fetchValidReferralTelemetry = useCallback(async () => {
    if (!user.id) return;
    try {
      const qs = `userId=${encodeURIComponent(user.id)}${user.uid ? `&uid=${encodeURIComponent(user.uid)}` : ''}${user.phone ? `&phone=${encodeURIComponent(user.phone)}` : ''}`;
      const res = await fetch(apiUrl(`/api/wheel/state?${qs}`), { cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (data?.success && data.wheelState) {
          setServerValidRefs(Number(data.wheelState.validDepositingReferrals || 0));
        }
      }
    } catch {
      // keep local fallback
    }
  }, [user.id, user.uid, user.phone]);

  useEffect(() => {
    fetchValidReferralTelemetry();
  }, [fetchValidReferralTelemetry]);

  const localValidDepositingRefs = useMemo(
    () => level1.filter((m) => !m.isDemo && Number(m.depositAmount || 0) > 0).length,
    [level1]
  );
  const validDepositingRefs = Math.max(serverValidRefs ?? 0, localValidDepositingRefs);

  const claimedChestTargets = useMemo(
    () => new Set((user.claimedPromotionChests || []).map((n) => Number(n))),
    [user.claimedPromotionChests]
  );

  const filteredMembers = useMemo(() => {
    if (levelFilter === 'all') return allLevels;
    return allLevels.filter((m) => m.level === levelFilter);
  }, [allLevels, levelFilter]);

  const l1Deposit = level1.reduce((sum, m) => sum + m.depositAmount, 0);
  const l2Deposit = level2.reduce((sum, m) => sum + m.depositAmount, 0);
  const l3Deposit = level3.reduce((sum, m) => sum + m.depositAmount, 0);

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

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    if (delta <= -36) setCarouselSlide(1);
    else if (delta >= 36) setCarouselSlide(0);
    touchStartXRef.current = null;
  };

  const handleClaimChest = async (chest: ChestMilestone) => {
    if (claimingTarget !== null) return;
    if (claimedChestTargets.has(chest.target)) {
      showToast(`Chest +${chest.target} already claimed.`);
      return;
    }
    if (validDepositingRefs < chest.target) {
      showToast(
        `Need ${chest.target} valid depositing referrals (${validDepositingRefs}/${chest.target} completed).`
      );
      return;
    }

    setClaimingTarget(chest.target);
    try {
      const res = await fetch(apiUrl('/api/promotion/claim-chest'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          uid: user.uid,
          phone: user.phone,
          targetCount: chest.target,
          userSnapshot: {
            id: user.id,
            uid: user.uid,
            phone: user.phone,
            nickname: user.nickname,
            inviteCode: user.inviteCode,
            referredBy: user.referredBy,
            balance: user.balance,
            totalDeposited: user.totalDeposited
          }
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.message || 'Unable to claim chest reward right now.');
        return;
      }

      applyServerUserUpdate(
        {
          balance: Number(data.newBalance ?? user.balance + chest.reward),
          turnoverRequired: Number(data.newTurnoverRequired ?? user.turnoverRequired),
          claimedPromotionChests: Array.isArray(data.claimedPromotionChests)
            ? data.claimedPromotionChests
            : [...(user.claimedPromotionChests || []), chest.target]
        },
        data.transaction
      );
      showToast(`Claimed ৳${Number(data.reward || chest.reward).toLocaleString()} Invitation Chest reward!`);
    } catch {
      showToast('Network error — please try again.');
    } finally {
      setClaimingTarget(null);
    }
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
          aria-label="Daily invitation records"
          title="Daily invitation records"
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
        <div className="relative z-10 flex flex-col items-center space-y-1.5">
          <div className="text-3xl font-black tracking-tight tabular-nums">
            {yesterdayCommission === 0 ? '0' : `৳${yesterdayCommission.toFixed(2)}`}
          </div>
          <div className="text-xs font-extrabold tracking-wide text-cyan-200 border-b border-cyan-300/30 pb-1">
            Yesterday&apos;s total commission
          </div>
          <p className="text-[11px] font-medium text-cyan-100/90 pt-0.5">
            Upgrade the level to increase commission income
          </p>
        </div>
      </div>

      {/* Overlapping 2-Slide Interactive Carousel + 2 Dots + Primary Lucky Wheel CTA */}
      <div className="px-4 -mt-12 mb-4 space-y-3 relative z-20">
        <div
          className="bg-white rounded-3xl overflow-hidden shadow-sm border border-slate-200 select-none"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="flex transition-transform duration-300 ease-out"
            style={{ transform: `translateX(-${carouselSlide * 100}%)` }}
          >
            {/* Slide 1: Yesterday's Direct & Team Subordinates */}
            <div className="w-full shrink-0">
              <div className="bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white grid grid-cols-2 text-center py-3 text-xs font-extrabold">
                <div className="border-r border-white/20 px-2">Direct subordinates</div>
                <div className="px-2">Team subordinates</div>
              </div>

              <div className="grid grid-cols-2 divide-x divide-slate-100 py-4 text-center tabular-nums">
                {/* Left Column: Direct Subordinates (Yesterday) */}
                <div className="px-2 space-y-3">
                  <div>
                    <div className="text-base font-black text-slate-900">
                      {yesterdayStats.direct.registers}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">Number of register</div>
                  </div>
                  <div>
                    <div className="text-base font-black text-emerald-600">
                      {yesterdayStats.direct.depositCount}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">Deposit number</div>
                  </div>
                  <div>
                    <div className="text-base font-black text-amber-500">
                      {yesterdayStats.direct.depositAmount === 0
                        ? '0'
                        : `৳${yesterdayStats.direct.depositAmount.toLocaleString()}`}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">Deposit amount</div>
                  </div>
                  <div>
                    <div className="text-base font-black text-slate-900">
                      {yesterdayStats.direct.firstDepositCount}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 leading-snug px-1">
                      Number of people making first deposit
                    </div>
                  </div>
                </div>

                {/* Right Column: Team Subordinates (Yesterday) */}
                <div className="px-2 space-y-3">
                  <div>
                    <div className="text-base font-black text-slate-900">
                      {yesterdayStats.team.registers}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">Number of register</div>
                  </div>
                  <div>
                    <div className="text-base font-black text-emerald-600">
                      {yesterdayStats.team.depositCount}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">Deposit number</div>
                  </div>
                  <div>
                    <div className="text-base font-black text-amber-500">
                      {yesterdayStats.team.depositAmount === 0
                        ? '0'
                        : `৳${yesterdayStats.team.depositAmount.toLocaleString()}`}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">Deposit amount</div>
                  </div>
                  <div>
                    <div className="text-base font-black text-slate-900">
                      {yesterdayStats.team.firstDepositCount}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 leading-snug px-1">
                      Number of people making first deposit
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Slide 2: Promotion Overview (This Week / Total Commission / Direct Invites / Team Invites) */}
            <div className="w-full shrink-0">
              <div className="bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white text-center py-3 text-xs font-extrabold tracking-wide">
                Promotion Overview
              </div>

              <div className="grid grid-cols-2 divide-x divide-slate-100 py-6 text-center tabular-nums">
                <div className="px-3 space-y-5">
                  <div>
                    <div className="text-xl font-black text-slate-900">{thisWeekCount}</div>
                    <div className="text-[11px] font-medium text-slate-500 mt-0.5">This Week</div>
                  </div>
                  <div>
                    <div className="text-xl font-black text-cyan-700">{level1.length}</div>
                    <div className="text-[11px] font-medium text-slate-500 mt-0.5">Direct Invites</div>
                  </div>
                </div>

                <div className="px-3 space-y-5">
                  <div>
                    <div className="text-xl font-black text-emerald-600">
                      {totalCommission === 0 ? '0' : `৳${totalCommission.toFixed(2)}`}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 mt-0.5">Total Commission</div>
                  </div>
                  <div>
                    <div className="text-xl font-black text-teal-700">{allLevels.length}</div>
                    <div className="text-[11px] font-medium text-slate-500 mt-0.5">Team Invites</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive 2-Dot Carousel Indicators */}
        <div className="flex items-center justify-center gap-2 py-0.5">
          {[0, 1].map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setCarouselSlide(idx as 0 | 1)}
              aria-label={`Slide ${idx + 1}`}
              className="min-w-[28px] min-h-[28px] flex items-center justify-center"
            >
              <span
                className={`h-2 rounded-full transition-all duration-200 ${
                  carouselSlide === idx ? 'w-6 bg-[#0891B2]' : 'w-2 bg-slate-300'
                }`}
              />
            </button>
          ))}
        </div>

        {/* Full-Width Primary Button Directly Under Dots -> Opens Lucky Cash Wheel */}
        <button
          type="button"
          onClick={() => navigateRoute('lucky-wheel', 'lucky-wheel')}
          className="w-full min-h-[48px] py-3.5 px-4 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-sm tracking-wide shadow-md hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
        >
          <Gift className="w-4 h-4" />
          <span>Invite Friends to Earn Cash</span>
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
        {/* 25-Stage Invitation Rewards Treasure Chests (Deshi Win Light Mode + English) */}
        <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-slate-900">Invitation Rewards</h2>
              <p className="text-[11px] font-medium text-slate-500 mt-0.5 tabular-nums">
                {validDepositingRefs} valid depositing {validDepositingRefs === 1 ? 'referral' : 'referrals'} completed
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowChestRules(true)}
              aria-label="Invitation chest rules"
              className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center active:scale-95 transition-all"
            >
              <HelpCircle className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-3">
            {PROMOTION_CHEST_ROWS.map((row, rowIndex) => {
              const isRtl = row.dir === 'rtl';
              const hasNextRow = rowIndex < PROMOTION_CHEST_ROWS.length - 1;
              return (
                <div key={rowIndex} className="space-y-2">
                  <div
                    className={`grid grid-cols-4 gap-2 ${isRtl ? 'direction-rtl' : ''}`}
                    style={isRtl ? { direction: 'rtl' } : undefined}
                  >
                    {row.items.map((chest, itemIndex) => {
                      const isClaimed = claimedChestTargets.has(chest.target);
                      const isUnlocked = validDepositingRefs >= chest.target;
                      const isReady = isUnlocked && !isClaimed;
                      const isClaiming = claimingTarget === chest.target;
                      const chestState: 'locked' | 'ready' | 'claimed' = isClaimed
                        ? 'claimed'
                        : isReady
                        ? 'ready'
                        : 'locked';

                      const showSideArrow = itemIndex < row.items.length - 1;

                      return (
                        <div
                          key={chest.target}
                          className="relative"
                          style={isRtl ? { direction: 'ltr' } : undefined}
                        >
                          <button
                            type="button"
                            disabled={isClaiming}
                            onClick={() => handleClaimChest(chest)}
                            className={`w-full min-h-[104px] rounded-2xl px-1.5 py-2.5 border flex flex-col items-center justify-between text-center transition-all active:scale-95 ${
                              isReady
                                ? 'bg-gradient-to-b from-cyan-50 to-teal-50 border-cyan-500 shadow-sm ring-1 ring-cyan-300'
                                : isClaimed
                                ? 'bg-slate-100 border-slate-200 opacity-75'
                                : 'bg-slate-50/90 border-slate-200 hover:border-cyan-300'
                            }`}
                          >
                            <span
                              className={`text-[11px] font-black tabular-nums ${
                                isReady
                                  ? 'text-cyan-700'
                                  : isClaimed
                                  ? 'text-slate-500'
                                  : 'text-slate-700'
                              }`}
                            >
                              +{chest.target}
                            </span>

                            <div className="my-0.5 flex items-center justify-center relative">
                              <TreasureChestSvg state={chestState} />
                              {isClaimed && (
                                <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                                </span>
                              )}
                            </div>

                            <span
                              className={`text-[11px] font-black tabular-nums leading-none ${
                                isReady
                                  ? 'text-emerald-700'
                                  : isClaimed
                                  ? 'text-slate-400 line-through'
                                  : 'text-amber-600'
                              }`}
                            >
                              ৳{chest.reward.toLocaleString()}
                            </span>
                          </button>

                          {/* Horizontal connector arrow between chests */}
                          {showSideArrow && (
                            <span
                              aria-hidden="true"
                              className={`hidden sm:flex absolute top-1/2 -translate-y-1/2 z-10 w-4 h-4 rounded-full bg-white border border-slate-200 text-cyan-600 items-center justify-center shadow-2xs pointer-events-none ${
                                isRtl ? '-left-3' : '-right-3'
                              }`}
                            >
                              {isRtl ? (
                                <ArrowLeft className="w-2.5 h-2.5" />
                              ) : (
                                <ArrowRight className="w-2.5 h-2.5" />
                              )}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Serpentine drop connector arrow to next row */}
                  {hasNextRow && (
                    <div
                      className={`flex ${
                        isRtl ? 'justify-start pl-6' : 'justify-end pr-6'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-600 flex items-center justify-center">
                        <ArrowDown className="w-3 h-3" />
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 3-Level Monthly Salary Banner */}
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
              className="min-h-[40px] px-4 py-2 rounded-xl bg-cyan-100 hover:bg-cyan-200 text-cyan-800 font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all"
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
            className="w-full min-h-[46px] py-3.5 rounded-2xl bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-extrabold text-sm shadow-sm active:scale-98 transition-all hover:brightness-105 flex items-center justify-center gap-2"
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
              <span className="text-[11px] font-bold text-slate-600 text-center leading-tight">
                Copy Link
              </span>
            </button>
          </div>
        </div>

        {/* Agency Promotion Menu List */}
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

        {/* Promotion Data 2x2 Summary Card */}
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

      {/* Invitation Chest Rules Modal */}
      {showChestRules && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-5 w-full max-w-sm shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Invitation Rewards Guide</h3>
              <button
                type="button"
                onClick={() => setShowChestRules(false)}
                className="w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center active:scale-95"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
              <p>
                1. Every direct friend who registers through your invite link and completes a verified deposit counts as 1 valid depositing referral.
              </p>
              <p>
                2. Unlock each milestone treasure chest (+1 up to +10,000) and tap it to instantly credit the reward directly to your wallet.
              </p>
              <p>
                3. Depositing referrals also unlock free Cash Wheel spins awarding up to ৳58 per spin — cash out ৳1,000 after 20 valid referrals.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowChestRules(false);
                navigateRoute('lucky-wheel', 'lucky-wheel');
              }}
              className="w-full min-h-[44px] py-2.5 rounded-2xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white font-bold text-xs active:scale-95 transition-all"
            >
              Open Cash Wheel
            </button>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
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
