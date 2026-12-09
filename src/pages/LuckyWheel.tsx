import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { apiUrl } from '../utils/phoneAndApi';
import { LuckyWheelState } from '../types';
import { Header } from '../components/Header';
import {
  Share2,
  Copy,
  HelpCircle,
  Clock,
  CheckCircle2,
  Gift,
  Users,
  Wallet,
  X,
  ArrowRight,
  Sparkles,
  TrendingUp
} from 'lucide-react';

interface WheelSliceSpec {
  id: number;
  label: string;
  subLabel?: string;
  kind: 'cash' | 'random_0_20';
  amount: number;
}

const WHEEL_SLICES: WheelSliceSpec[] = [
  { id: 0, label: '৳44', kind: 'cash', amount: 44 },
  { id: 1, label: '৳58', kind: 'cash', amount: 58 },
  { id: 2, label: '৳14', kind: 'cash', amount: 14 },
  { id: 3, label: '৳22', kind: 'cash', amount: 22 },
  { id: 4, label: '৳34', kind: 'cash', amount: 34 },
  { id: 5, label: '৳0-20', subLabel: 'Refer', kind: 'random_0_20', amount: 0 },
  { id: 6, label: '৳8', kind: 'cash', amount: 8 },
  { id: 7, label: '৳12', kind: 'cash', amount: 12 }
];

const LOSS_TIER_LIST = [
  { loss: 650, win: 8 },
  { loss: 1000, win: 12 },
  { loss: 1160, win: 14 },
  { loss: 1830, win: 22 },
  { loss: 2830, win: 34 },
  { loss: 3660, win: 44 },
  { loss: 4830, win: 58 }
];

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

function polarToCartesian(cx: number, cy: number, r: number, angleDegClockwiseFromTop: number) {
  const rad = ((angleDegClockwiseFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function buildWedgePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

export const LuckyWheel: React.FC = () => {
  const {
    user,
    applyServerUserUpdate,
    showToast,
    copyInviteLink,
    getInviteLink,
    goBack,
    setActiveTab
  } = useApp();

  const [wheelState, setWheelState] = useState<LuckyWheelState | null>(() => user.wheelState || null);
  const [loading, setLoading] = useState(!user.wheelState);
  const [spinning, setSpinning] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [winPopup, setWinPopup] = useState<{ amount: number; kind: string } | null>(null);
  const [showCashoutModal, setShowCashoutModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [cashingOut, setCashingOut] = useState(false);
  const spinTimerRef = useRef<number | null>(null);

  const fetchWheelState = useCallback(async () => {
    if (!user.id) return;
    try {
      const qs = `userId=${encodeURIComponent(user.id)}${user.uid ? `&uid=${encodeURIComponent(user.uid)}` : ''}${user.phone ? `&phone=${encodeURIComponent(user.phone)}` : ''}`;
      const res = await fetch(apiUrl(`/api/wheel/state?${qs}`), { cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (data?.success && data.wheelState) {
          setWheelState(data.wheelState);
        }
      }
    } catch {
      // keep existing state on transient offline
    } finally {
      setLoading(false);
    }
  }, [user.id, user.uid, user.phone]);

  useEffect(() => {
    fetchWheelState();
  }, [fetchWheelState]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const currentBalance = Number(wheelState?.wheelBalance || 0);
  const threshold = Number(wheelState?.cashoutThreshold || 1000);
  const minRefs = Number(wheelState?.minDepositingReferrals || 20);
  const validRefs = Number(wheelState?.validDepositingReferrals || 0);
  const availableSpins = Number(wheelState?.availableSpins ?? 1);
  const queuedLossSpins = wheelState?.queuedLossSpins?.length || 0;
  const queuedDepositSpins = Number(wheelState?.queuedDepositSpins || 0);
  const freeSpins = Number(wheelState?.freeSpinsAvailable || 0);
  const totalDownlineLoss = Number(wheelState?.totalDownlineLoss || 0);
  const pendingLossAmount = Number(wheelState?.pendingLossAmount || 0);
  const nextLossTarget = Number(wheelState?.nextLossTierTarget || 1000);
  const nextLossReward = Number(wheelState?.nextLossTierReward || 12);

  const cycleRemainingMs = Math.max(0, Number(wheelState?.cycleEndsAtMs || nowMs + 72 * 3600 * 1000) - nowMs);
  const freeCooldownMs =
    wheelState?.nextFreeSpinAtMs && wheelState.nextFreeSpinAtMs > nowMs
      ? wheelState.nextFreeSpinAtMs - nowMs
      : 0;

  const progressPct = Math.min(100, Math.max(0, (currentBalance / threshold) * 100));
  const amountNeeded = Math.max(0, +(threshold - currentBalance).toFixed(2));
  const refsNeeded = Math.max(0, minRefs - validRefs);
  const canCashOut = currentBalance >= threshold && validRefs >= minRefs;

  const inviteLink = getInviteLink();
  const shareText = encodeURIComponent(
    `Join Deshi Win with invite code ${user.inviteCode} and play WinGo, K3, Slots & Trading! Register here: ${inviteLink}`
  );

  const handleSpin = async () => {
    if (spinning || loading) return;
    if (availableSpins <= 0) {
      setShowShareModal(true);
      showToast('Invite friends who deposit or reach loss tiers to unlock more spins!');
      return;
    }
    setSpinning(true);
    try {
      const res = await fetch(apiUrl('/api/wheel/spin'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          uid: user.uid,
          phone: user.phone
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setSpinning(false);
        showToast(data?.message || 'Unable to spin right now.');
        if (data?.wheelState) setWheelState(data.wheelState);
        return;
      }

      const sliceIdx = Number(data.sliceIndex ?? 5);
      const rewardAmt = Number(data.rewardAmount || 0);
      const spinKind = String(data.spinKind || 'free_spin');
      // Center of slice i is at (i * 45 + 22.5) deg clockwise from top
      const targetAngleMod = (360 - (sliceIdx * 45 + 22.5)) % 360;
      const currentMod = ((wheelRotation % 360) + 360) % 360;
      const deltaMod = (targetAngleMod - currentMod + 360) % 360;
      const nextRotation = wheelRotation + 5 * 360 + deltaMod;
      setWheelRotation(nextRotation);

      spinTimerRef.current = window.setTimeout(() => {
        setSpinning(false);
        if (data.wheelState) {
          setWheelState(data.wheelState);
          applyServerUserUpdate({ wheelState: data.wheelState });
        }
        setWinPopup({ amount: rewardAmt, kind: spinKind });
      }, 4200);
    } catch {
      setSpinning(false);
      showToast('Network issue — please try again.');
    }
  };

  const handleCashOutClick = async () => {
    if (!canCashOut) {
      setShowCashoutModal(true);
      return;
    }
    if (cashingOut) return;
    setCashingOut(true);
    try {
      const res = await fetch(apiUrl('/api/wheel/cashout'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          uid: user.uid,
          phone: user.phone
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.message || 'Cash Out requirements not met yet.');
        if (data?.wheelState) setWheelState(data.wheelState);
        setShowCashoutModal(true);
        return;
      }
      if (data.wheelState) setWheelState(data.wheelState);
      applyServerUserUpdate(
        {
          balance: Number(data.newBalance ?? user.balance + Number(data.cashedOutAmount || 1000)),
          turnoverRequired: Number(data.newTurnoverRequired ?? user.turnoverRequired),
          wheelState: data.wheelState
        },
        data.transaction
      );
      showToast(`৳${Number(data.cashedOutAmount || 1000).toFixed(2)} transferred to your main wallet!`);
    } catch {
      showToast('Network error during cash out.');
    } finally {
      setCashingOut(false);
    }
  };

  const ledOffsets = useMemo(
    () =>
      Array.from({ length: 16 }).map((_, idx) => {
        const angle = idx * (360 / 16);
        return polarToCartesian(160, 160, 148, angle);
      }),
    []
  );

  const records = wheelState?.records || [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-28">
      <Header
        title="Lucky Cash Wheel"
        showBack
        onBack={() => goBack('promotion')}
      />

      <div className="max-w-md mx-auto px-4 pt-3 space-y-4">
        {/* Top Balance & Cash Out Card (Deshi Win Light / Teal-Cyan Brand) */}
        <section className="rounded-3xl bg-gradient-to-br from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white p-4 shadow-md space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-cyan-100">
              <span>My Balance</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-white/95">
                <Clock className="w-3.5 h-3.5 text-cyan-300" />
                {formatCountdown(cycleRemainingMs)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-cyan-200 tabular-nums">
                {validRefs} / {minRefs} Referrals
              </span>
              <button
                type="button"
                onClick={() => setShowRulesModal(true)}
                aria-label="Wheel Rules"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center active:scale-95 transition-all"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-3xl font-black tracking-tight tabular-nums text-white">
                ৳{currentBalance.toFixed(2)}
              </div>
              <p className="text-[11px] text-cyan-100/90 mt-0.5 tabular-nums">
                {canCashOut
                  ? 'Ready to withdraw ৳1,000.00 to wallet!'
                  : amountNeeded > 0
                  ? `৳${amountNeeded.toFixed(2)} more needed to Cash Out`
                  : `${refsNeeded} more depositing referrals needed`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCashOutClick}
              disabled={cashingOut}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-white font-black text-xs tracking-wide shadow-md hover:brightness-105 active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              {cashingOut ? 'Processing...' : 'Cash Out'}
            </button>
          </div>

          {/* Target Progress Bar */}
          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#34D399] via-[#22D3EE] to-[#FBBF24] transition-all duration-500"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10.5px] font-bold text-cyan-100/90 tabular-nums">
              <span>Goal: ৳{threshold.toLocaleString()} + {minRefs} Depositing Friends</span>
              <span>{progressPct.toFixed(1)}%</span>
            </div>
          </div>
        </section>

        {/* Main Interactive 8-Slice Cash Wheel */}
        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 flex flex-col items-center">
          <div className="relative w-[308px] h-[308px] sm:w-[320px] sm:h-[320px] flex items-center justify-center select-none">
            {/* Top Indicator Pointer */}
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-30 drop-shadow-md">
              <svg width="34" height="38" viewBox="0 0 34 38" fill="none">
                <path
                  d="M17 36L4 12C2 8 5 2 11 2H23C29 2 32 8 30 12L17 36Z"
                  fill="#EA580C"
                  stroke="#FFF7ED"
                  strokeWidth="2.5"
                />
                <circle cx="17" cy="11" r="4" fill="#FDE68A" />
              </svg>
            </div>

            {/* Rotating Wheel SVG */}
            <div
              className="w-full h-full will-change-transform"
              style={{
                transform: `rotate(${wheelRotation}deg)`,
                transition: spinning ? 'transform 4.2s cubic-bezier(0.12, 0.88, 0.22, 1)' : 'none'
              }}
            >
              <svg viewBox="0 0 320 320" className="w-full h-full drop-shadow-md">
                <defs>
                  <linearGradient id="wheelRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FBBF24" />
                    <stop offset="50%" stopColor="#D97706" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                  <linearGradient id="wheelInnerCyan" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ECFEFF" />
                    <stop offset="100%" stopColor="#CFFAFE" />
                  </linearGradient>
                  <linearGradient id="wheelInnerCream" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="100%" stopColor="#FEF3C7" />
                  </linearGradient>
                  <linearGradient id="wheelRandomSlice" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#0891B2" />
                    <stop offset="100%" stopColor="#0D9488" />
                  </linearGradient>
                </defs>

                {/* Outer Gold Bezel */}
                <circle cx="160" cy="160" r="156" fill="url(#wheelRimGrad)" stroke="#B45309" strokeWidth="3" />
                <circle cx="160" cy="160" r="140" fill="#FFFFFF" stroke="#92400E" strokeWidth="2.5" />

                {/* 16 Perimeter Bulbs */}
                {ledOffsets.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r="4"
                    fill={idx % 2 === 0 ? '#FEF08A' : '#FFFFFF'}
                    stroke="#B45309"
                    strokeWidth="1"
                  />
                ))}

                {/* 8 Precision Wedges */}
                {WHEEL_SLICES.map((slice, idx) => {
                  const startDeg = idx * 45;
                  const endDeg = startDeg + 45;
                  const midDeg = startDeg + 22.5;
                  const isRandom = slice.kind === 'random_0_20';
                  const fillUrl = isRandom
                    ? 'url(#wheelRandomSlice)'
                    : idx % 2 === 0
                    ? 'url(#wheelInnerCream)'
                    : 'url(#wheelInnerCyan)';

                  return (
                    <g key={slice.id}>
                      <path
                        d={buildWedgePath(160, 160, 137, startDeg, endDeg)}
                        fill={fillUrl}
                        stroke="#E2E8F0"
                        strokeWidth="1.5"
                      />
                      <g transform={`rotate(${midDeg} 160 160)`}>
                        <text
                          x="160"
                          y="56"
                          textAnchor="middle"
                          fontSize={isRandom ? '14' : '16'}
                          fontWeight="900"
                          fill={isRandom ? '#FFFFFF' : '#0F172A'}
                        >
                          {slice.label}
                        </text>
                        {isRandom ? (
                          <g transform="translate(148, 66)">
                            <rect x="0" y="3" width="24" height="15" rx="3" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1.5" />
                            <circle cx="12" cy="10.5" r="3.5" fill="#EA580C" />
                          </g>
                        ) : (
                          <g transform="translate(149, 66)">
                            <circle cx="11" cy="11" r="10" fill="#FBBF24" stroke="#B45309" strokeWidth="1.5" />
                            <text x="11" y="14.5" textAnchor="middle" fontSize="10" fontWeight="900" fill="#78350F">
                              ৳
                            </text>
                          </g>
                        )}
                      </g>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Center Interactive Spin Button */}
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning || loading}
              className="absolute z-20 w-[86px] h-[86px] rounded-full bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#D97706] border-4 border-white shadow-[0_8px_20px_rgba(217,119,6,0.45)] flex flex-col items-center justify-center text-slate-950 active:scale-95 transition-transform disabled:opacity-80"
            >
              <span className="text-lg font-black leading-none tabular-nums">
                {spinning ? '...' : `X${availableSpins}`}
              </span>
              <span className="text-[11px] font-black uppercase tracking-tight mt-0.5 text-amber-950">
                {spinning ? 'Spin' : availableSpins > 0 ? 'Free Spin' : 'Locked'}
              </span>
            </button>
          </div>

          {/* Invite Friends for Rewards CTA */}
          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="w-full min-h-[48px] mt-4 py-3 px-5 rounded-full bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-sm tracking-wide shadow-md hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            <span>Invite Friends for Rewards</span>
          </button>

          {/* Next Free Spin & Active Spin Breakdown */}
          <div className="w-full mt-3 flex items-center justify-between text-xs font-bold text-slate-600 px-1 tabular-nums">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-600" />
              {freeSpins > 0
                ? 'Daily Free Spin ready'
                : freeCooldownMs > 0
                ? `Next Free Spin: ${formatCountdown(freeCooldownMs)}`
                : 'Daily Free Spin available'}
            </span>
            <span className="text-cyan-700">
              {queuedLossSpins > 0
                ? `${queuedLossSpins} Loss Spin${queuedLossSpins > 1 ? 's' : ''} ready`
                : queuedDepositSpins > 0
                ? `${queuedDepositSpins} Deposit Spin${queuedDepositSpins > 1 ? 's' : ''} ready`
                : `${availableSpins} Spin${availableSpins === 1 ? '' : 's'} left`}
            </span>
          </div>
        </section>

        {/* Reward Mechanics Cards (Loss Spin ৳1,000 -> ৳12 + Deposit Spin ৳0-20 + 20-Referral Rule) */}
        <section className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
              <TrendingUp className="w-4 h-4 text-cyan-600" />
              <span>Loss Spin Rewards</span>
            </div>
            <div className="text-lg font-black text-cyan-700 tabular-nums">
              ৳{totalDownlineLoss.toLocaleString()}
            </div>
            <p className="text-[11px] text-slate-500 leading-snug tabular-nums">
              Downline deposit loss · Next ৳{nextLossReward} spin at ৳{pendingLossAmount.toFixed(0)}/{nextLossTarget}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
              <Users className="w-4 h-4 text-emerald-600" />
              <span>20-Refer Cash Out</span>
            </div>
            <div className="text-lg font-black text-emerald-700 tabular-nums">
              {validRefs} / {minRefs}
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Each depositing invite grants ৳0–৳20 spin. Min 20 invites to withdraw.
            </p>
          </div>
        </section>

        {/* Live Records Feed */}
        <section className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900">Records</h2>
            <span className="text-[11px] font-bold text-slate-400">Live wheel activity</span>
          </div>

          {records.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Spin the wheel above to see your reward records here.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {records.slice(0, 15).map((rec) => (
                <div key={rec.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 truncate">
                      {rec.maskPhone}{' '}
                      <span className="font-medium text-slate-500">
                        {rec.kind === 'cashout'
                          ? 'cashed out'
                          : rec.kind === 'loss_spin'
                          ? 'won loss spin'
                          : rec.kind === 'deposit_spin'
                          ? 'won referral spin'
                          : 'spun wheel'}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-400 font-mono tabular-nums mt-0.5">
                      {rec.time}
                    </div>
                  </div>
                  <div
                    className={`font-black text-sm tabular-nums whitespace-nowrap ${
                      rec.kind === 'cashout' ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                  >
                    {rec.kind === 'cashout' ? `৳${Number(rec.amount).toFixed(2)}` : `+৳${Number(rec.amount).toFixed(2)}`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Spin Result Popup */}
      {winPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="w-full max-w-xs bg-white rounded-3xl p-6 text-center shadow-2xl border border-slate-200 space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#FDE047] to-[#EA580C] text-white flex items-center justify-center shadow-md">
              <Sparkles className="w-8 h-8" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-cyan-700">
                {winPopup.kind === 'loss_spin'
                  ? 'Downline Loss Spin Reward'
                  : winPopup.kind === 'deposit_spin'
                  ? 'Referral Deposit Bonus'
                  : 'Daily Spin Bonus'}
              </p>
              <div className="text-3xl font-black text-slate-900 mt-1 tabular-nums">
                +৳{winPopup.amount.toFixed(2)}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Added to your Cash Wheel balance (Total: ৳{currentBalance.toFixed(2)})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWinPopup(null)}
              className="w-full min-h-[44px] py-2.5 rounded-full bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white font-black text-xs shadow-sm active:scale-95 transition-transform"
            >
              Confirm
            </button>
          </div>
        </div>
      )}

      {/* Cash Out Requirements Modal */}
      {showCashoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-amber-600" />
                <span>Cash Out Requirements</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCashoutModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800">1. Reach ৳{threshold.toLocaleString()} Wheel Balance</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    Current: ৳{currentBalance.toFixed(2)} {amountNeeded > 0 ? `(${amountNeeded.toFixed(2)} remaining)` : ''}
                  </div>
                </div>
                <CheckCircle2 className={`w-5 h-5 ${currentBalance >= threshold ? 'text-emerald-600' : 'text-slate-300'}`} />
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800">2. Minimum {minRefs} Depositing Referrals</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    Completed: {validRefs} / {minRefs} valid referrals
                  </div>
                </div>
                <CheckCircle2 className={`w-5 h-5 ${validRefs >= minRefs ? 'text-emerald-600' : 'text-slate-300'}`} />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowCashoutModal(false);
                  setShowShareModal(true);
                }}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-full bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white font-black text-xs flex items-center justify-center gap-1.5"
              >
                <span>Invite Friends</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowCashoutModal(false)}
                className="min-h-[44px] px-4 rounded-full bg-slate-100 text-slate-700 font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share & Invite Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Gift className="w-4 h-4 text-cyan-600" />
                <span>Invite Friends for Rewards</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Every direct friend who deposits unlocks a <strong>৳0–৳20 Deposit Spin</strong>. When downline deposits reach loss tiers (e.g., ৳1,000 loss = <strong>৳12 Win Spin</strong>), extra spins unlock automatically!
            </p>

            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-2">
              <div className="text-[11px] font-bold text-slate-500">Your Referral Link</div>
              <div className="text-xs font-mono text-slate-700 break-all bg-white p-2.5 rounded-xl border border-slate-200">
                {inviteLink}
              </div>
              <button
                type="button"
                onClick={copyInviteLink}
                className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white font-black text-xs flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Invitation Link</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
              <a
                href={`https://api.whatsapp.com/send?text=${shareText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center"
              >
                WhatsApp
              </a>
              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${shareText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-700 flex items-center justify-center"
              >
                Telegram
              </a>
              <button
                type="button"
                onClick={() => {
                  setShowShareModal(false);
                  setActiveTab('promotion');
                  window.location.hash = '#/promotion';
                }}
                className="min-h-[44px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
              >
                Agency
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Wheel Rules Modal */}
      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Cash Wheel Rules</h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
              <p>1. <strong>Referral Deposit Spins (৳0–৳20):</strong> Every valid friend who joins with your invite code and makes an approved deposit grants a ৳0–৳20 bonus spin.</p>
              <p>2. <strong>Proportional Loss Spins (1.2% Scale):</strong> When referred downline members deposit and incur net deposit loss, guaranteed cash spins unlock automatically:</p>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-50 rounded-2xl p-2.5 border border-slate-200 tabular-nums">
                {LOSS_TIER_LIST.map((t) => (
                  <div key={t.loss} className="flex items-center justify-between px-2 py-1 bg-white rounded-lg border border-slate-100">
                    <span className="text-slate-500">৳{t.loss} loss</span>
                    <span className="font-black text-cyan-700">৳{t.win} Win</span>
                  </div>
                ))}
              </div>
              <p>3. <strong>Minimum 20 Referrals for Cash Out:</strong> Once you have at least <strong>20 depositing referrals</strong> and reach <strong>৳1,000.00</strong> wheel balance, click Cash Out to move ৳1,000 directly into your main wallet.</p>
            </div>

            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              className="w-full min-h-[44px] rounded-full bg-slate-900 text-white font-black text-xs"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
