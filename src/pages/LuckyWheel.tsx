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
  TrendingUp,
  Volume2,
  VolumeX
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
  { id: 5, label: '৳0–20', subLabel: 'REFER', kind: 'random_0_20', amount: 0 },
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
  const [loading, setLoading] = useState(!user.wheelState && Boolean(user.id));
  const [spinning, setSpinning] = useState(false);
  const [pointerTick, setPointerTick] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [winPopup, setWinPopup] = useState<{ amount: number; kind: string } | null>(null);
  const [showCashoutModal, setShowCashoutModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [cashingOut, setCashingOut] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const spinTimerRef = useRef<number | null>(null);
  const tickTimersRef = useRef<number[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const clearTickTimers = () => {
    tickTimersRef.current.forEach((id) => window.clearTimeout(id));
    tickTimersRef.current = [];
  };

  const playWheelSound = useCallback(
    (kind: 'tick' | 'win') => {
      if (!soundEnabled || typeof window === 'undefined') return;
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;
        if (kind === 'tick') {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(760, now);
          osc.frequency.exponentialRampToValueAtTime(340, now + 0.032);
          gain.gain.setValueAtTime(0.055, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.038);
        } else {
          [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            const t = now + idx * 0.075;
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.08, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.25);
          });
        }
      } catch {
        // Ignore audio errors when blocked
      }
    },
    [soundEnabled]
  );

  const buildUserSnapshotPayload = useCallback(
    () => ({
      id: user.id,
      uid: user.uid,
      phone: user.phone,
      email: user.email,
      nickname: user.nickname,
      inviteCode: user.inviteCode,
      referredBy: user.referredBy,
      balance: user.balance,
      safeBalance: user.safeBalance,
      lockedBalance: user.lockedBalance,
      totalDeposited: user.totalDeposited,
      totalWithdrawn: user.totalWithdrawn,
      role: user.role,
      isDemo: user.isDemo,
      claimedPromotionChests: user.claimedPromotionChests,
      createdAt: user.createdAt
    }),
    [user]
  );

  const syncClientUserToServer = useCallback(async () => {
    if (!user.id) return false;
    try {
      const res = await fetch(apiUrl('/api/users/sync'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: buildUserSnapshotPayload() })
      });
      return res.ok;
    } catch {
      return false;
    }
  }, [user.id, buildUserSnapshotPayload]);

  const fetchWheelState = useCallback(async () => {
    if (!user.id) {
      setLoading(false);
      return;
    }
    try {
      const qs = `userId=${encodeURIComponent(user.id)}${user.uid ? `&uid=${encodeURIComponent(user.uid)}` : ''}${user.phone ? `&phone=${encodeURIComponent(user.phone)}` : ''}`;
      let res = await fetch(apiUrl(`/api/wheel/state?${qs}`), { cache: 'no-store' });
      if (res.status === 404) {
        await syncClientUserToServer();
        res = await fetch(apiUrl(`/api/wheel/state?${qs}`), { cache: 'no-store' });
      }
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
  }, [user.id, user.uid, user.phone, syncClientUserToServer]);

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
      clearTickTimers();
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
  const refsProgressPct = Math.min(100, Math.max(0, (validRefs / minRefs) * 100));
  const amountNeeded = Math.max(0, +(threshold - currentBalance).toFixed(2));
  const refsNeeded = Math.max(0, minRefs - validRefs);
  const canCashOut = currentBalance >= threshold && validRefs >= minRefs;

  const inviteLink = getInviteLink();
  const shareText = encodeURIComponent(
    `Join Deshi Win with invite code ${user.inviteCode} and play WinGo, K3, Slots & Trading! Register here: ${inviteLink}`
  );

  const scheduleWheelTickSequence = () => {
    clearTickTimers();
    const offsets = [
      90, 180, 275, 380, 490, 610, 740, 880, 1030, 1200, 1390, 1600, 1840, 2110, 2410, 2750, 3140, 3580, 3960
    ];
    offsets.forEach((ms) => {
      const id = window.setTimeout(() => {
        setPointerTick(true);
        playWheelSound('tick');
        window.setTimeout(() => setPointerTick(false), 65);
      }, ms);
      tickTimersRef.current.push(id);
    });
  };

  const handleSpin = async () => {
    if (spinning || loading) return;
    if (!user.isLoggedIn || !user.id) {
      showToast('Please sign in first to spin the Lucky Cash Wheel.');
      setActiveTab('login');
      window.location.hash = '#/login';
      return;
    }
    if (availableSpins <= 0) {
      setShowShareModal(true);
      showToast('Invite depositing friends or reach loss milestones to unlock more spins.');
      return;
    }

    setSpinning(true);
    try {
      const payload = {
        userId: user.id,
        uid: user.uid,
        phone: user.phone,
        userSnapshot: buildUserSnapshotPayload()
      };
      let res = await fetch(apiUrl('/api/wheel/spin'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const ctFirst = res.headers.get('content-type') || '';
      if (res.status === 404 || !ctFirst.includes('application/json')) {
        await syncClientUserToServer();
        res = await fetch(apiUrl('/api/wheel/spin'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }

      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!res.ok || !data?.success) {
        setSpinning(false);
        if (data?.wheelState) setWheelState(data.wheelState);
        showToast(data?.message || 'Unable to connect to Spin server. Please try again.');
        return;
      }

      const sliceIdx = Number(data.sliceIndex ?? 5);
      const rewardAmt = Number(data.rewardAmount || 0);
      const spinKind = String(data.spinKind || 'free_spin');
      // Center of slice i is at (i * 45 + 22.5) deg clockwise from top
      const targetAngleMod = (360 - (sliceIdx * 45 + 22.5)) % 360;
      const currentMod = ((wheelRotation % 360) + 360) % 360;
      const deltaMod = (targetAngleMod - currentMod + 360) % 360;
      const nextRotation = wheelRotation + 6 * 360 + deltaMod;
      setWheelRotation(nextRotation);
      scheduleWheelTickSequence();

      spinTimerRef.current = window.setTimeout(() => {
        clearTickTimers();
        setSpinning(false);
        setPointerTick(false);
        playWheelSound('win');
        if (data.wheelState) {
          setWheelState(data.wheelState);
          applyServerUserUpdate({ wheelState: data.wheelState });
        }
        setWinPopup({ amount: rewardAmt, kind: spinKind });
      }, 4250);
    } catch {
      clearTickTimers();
      setSpinning(false);
      showToast('Connection interrupted — please check your network and try again.');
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
          phone: user.phone,
          userSnapshot: buildUserSnapshotPayload()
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

  const degreeTicks = useMemo(
    () =>
      Array.from({ length: 40 }).map((_, idx) => {
        const angle = idx * (360 / 40);
        const outer = polarToCartesian(168, 168, 161, angle);
        const inner = polarToCartesian(168, 168, idx % 5 === 0 ? 151 : 155, angle);
        return { outer, inner, major: idx % 5 === 0 };
      }),
    []
  );

  const rimStuds = useMemo(
    () =>
      Array.from({ length: 16 }).map((_, idx) => {
        const angle = idx * (360 / 16) + 11.25;
        return polarToCartesian(168, 168, 146, angle);
      }),
    []
  );

  const records = wheelState?.records || [];

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-slate-900 pb-28">
      <Header
        title="Lucky Cash Wheel"
        showBack
        onBack={() => goBack('promotion')}
      />

      <div className="max-w-md lg:max-w-5xl mx-auto px-4 pt-4">
        <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] lg:items-start gap-5">
          {/* LEFT COLUMN (Desktop) / PRIMARY FOCAL STAGE (Mobile): Precision Prize Wheel */}
          <section className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
            {/* Clean Stage Top Bar (Zero Pill Clutter) */}
            <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                  Deshi Win Cash Spin
                </div>
                <h2 className="text-base font-black text-slate-900 tracking-tight">
                  Spin &amp; Unlock ৳1,000 Vault
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSoundEnabled((s) => !s)}
                  aria-label={soundEnabled ? 'Mute wheel audio' : 'Enable wheel audio'}
                  className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center active:scale-95 transition-all"
                >
                  {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowRulesModal(true)}
                  aria-label="Wheel Rules"
                  className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center active:scale-95 transition-all"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Sculptural Wheel Arena */}
            <div className="px-4 py-5 bg-gradient-to-b from-[#FAFBFD] to-[#F1F5F9]/70 flex flex-col items-center">
              <div className="relative w-[312px] h-[312px] sm:w-[336px] sm:h-[336px] flex items-center justify-center select-none">
                {/* Ambient Rim Aura */}
                <div
                  aria-hidden="true"
                  className="absolute inset-2 rounded-full bg-gradient-to-tr from-teal-500/10 via-amber-400/10 to-cyan-500/10 blur-xl pointer-events-none"
                />

                {/* Top Machined Pointer Needle with Spin Tick Kick */}
                <div
                  className="absolute -top-3 left-1/2 -translate-x-1/2 z-30 origin-top transition-transform duration-75"
                  style={{
                    transform: `rotate(${pointerTick ? '-9deg' : '0deg'})`
                  }}
                >
                  <svg width="38" height="44" viewBox="0 0 38 44" fill="none" className="drop-shadow-md">
                    <path
                      d="M19 42L5 15C2.5 9.5 6.2 2 12.8 2H25.2C31.8 2 35.5 9.5 33 15L19 42Z"
                      fill="#0F172A"
                      stroke="#F59E0B"
                      strokeWidth="2.4"
                    />
                    <path d="M19 35L11 15H27L19 35Z" fill="#EA580C" />
                    <circle cx="19" cy="11.5" r="4" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.5" />
                  </svg>
                </div>

                {/* Precision Rotating Rotor */}
                <div
                  className="w-full h-full will-change-transform"
                  style={{
                    transform: `rotate(${wheelRotation}deg)`,
                    transition: spinning ? 'transform 4.25s cubic-bezier(0.12, 0.92, 0.18, 1)' : 'none'
                  }}
                >
                  <svg viewBox="0 0 336 336" className="w-full h-full drop-shadow-[0_14px_28px_rgba(15,23,42,0.16)]">
                    <defs>
                      <linearGradient id="obsidianBezel" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#1E293B" />
                        <stop offset="50%" stopColor="#0B1624" />
                        <stop offset="100%" stopColor="#0F172A" />
                      </linearGradient>
                      <linearGradient id="brassRing" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#FDE68A" />
                        <stop offset="50%" stopColor="#D97706" />
                        <stop offset="100%" stopColor="#F59E0B" />
                      </linearGradient>
                      <linearGradient id="jackpotWedgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#0F766E" />
                        <stop offset="100%" stopColor="#0891B2" />
                      </linearGradient>
                      <linearGradient id="seafoamWedge" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#F0FDFA" />
                        <stop offset="100%" stopColor="#CCFBF1" />
                      </linearGradient>
                      <linearGradient id="ivoryWedge" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#FFFFFF" />
                        <stop offset="100%" stopColor="#FFFBEB" />
                      </linearGradient>
                    </defs>

                    {/* Outer Obsidian Collar & Brass Precision Ring */}
                    <circle cx="168" cy="168" r="166" fill="url(#obsidianBezel)" />
                    <circle cx="168" cy="168" r="163" fill="none" stroke="url(#brassRing)" strokeWidth="2.5" />
                    <circle cx="168" cy="168" r="142" fill="#FFFFFF" stroke="#D97706" strokeWidth="2" />

                    {/* 40 Chronometer Rim Ticks */}
                    {degreeTicks.map((t, idx) => (
                      <line
                        key={idx}
                        x1={t.outer.x}
                        y1={t.outer.y}
                        x2={t.inner.x}
                        y2={t.inner.y}
                        stroke={t.major ? '#FBBF24' : '#64748B'}
                        strokeWidth={t.major ? '1.8' : '1'}
                        strokeLinecap="round"
                      />
                    ))}

                    {/* 16 Metallic Studio Rivets */}
                    {rimStuds.map((pt, idx) => (
                      <circle
                        key={idx}
                        cx={pt.x}
                        cy={pt.y}
                        r="3"
                        fill={idx % 2 === 0 ? '#FEF08A' : '#94A3B8'}
                      />
                    ))}

                    {/* 8 Precision Cash Slices */}
                    {WHEEL_SLICES.map((slice, idx) => {
                      const startDeg = idx * 45;
                      const endDeg = startDeg + 45;
                      const midDeg = startDeg + 22.5;
                      const isRandom = slice.kind === 'random_0_20';
                      const fillUrl = isRandom
                        ? 'url(#jackpotWedgeGrad)'
                        : idx % 2 === 0
                        ? 'url(#ivoryWedge)'
                        : 'url(#seafoamWedge)';

                      return (
                        <g key={slice.id}>
                          <path
                            d={buildWedgePath(168, 168, 139, startDeg, endDeg)}
                            fill={fillUrl}
                            stroke="#CBD5E1"
                            strokeWidth="1.2"
                          />
                          <g transform={`rotate(${midDeg} 168 168)`}>
                            <text
                              x="168"
                              y="62"
                              textAnchor="middle"
                              fontSize={isRandom ? '14.5' : '17'}
                              fontWeight="900"
                              letterSpacing="-0.02em"
                              fill={isRandom ? '#FFFFFF' : '#0F172A'}
                            >
                              {slice.label}
                            </text>
                            {isRandom ? (
                              <g transform="translate(154, 72)">
                                <rect
                                  x="0"
                                  y="2"
                                  width="28"
                                  height="16"
                                  rx="4"
                                  fill="#FEF3C7"
                                  stroke="#F59E0B"
                                  strokeWidth="1.4"
                                />
                                <text
                                  x="14"
                                  y="13.2"
                                  textAnchor="middle"
                                  fontSize="7.5"
                                  fontWeight="900"
                                  fill="#92400E"
                                >
                                  REFER
                                </text>
                              </g>
                            ) : (
                              <g transform="translate(157, 73)">
                                <circle cx="11" cy="10" r="9.5" fill="#F59E0B" stroke="#B45309" strokeWidth="1.2" />
                                <circle cx="11" cy="10" r="6.8" fill="#FDE68A" />
                                <text
                                  x="11"
                                  y="13.5"
                                  textAnchor="middle"
                                  fontSize="9.5"
                                  fontWeight="900"
                                  fill="#78350F"
                                >
                                  ৳
                                </text>
                              </g>
                            )}
                          </g>
                        </g>
                      );
                    })}

                    {/* Center Hub Shadow Collar */}
                    <circle cx="168" cy="168" r="47" fill="#0F172A" fillOpacity="0.14" />
                  </svg>
                </div>

                {/* Tactile Center Spin Medallion */}
                <button
                  type="button"
                  onClick={handleSpin}
                  disabled={spinning || loading}
                  className="absolute z-20 w-[88px] h-[88px] rounded-full bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#B45309] p-1 shadow-[0_10px_24px_rgba(180,83,9,0.45)] active:scale-95 transition-transform disabled:opacity-75"
                >
                  <div className="w-full h-full rounded-full bg-gradient-to-b from-[#0F172A] to-[#1E293B] border-2 border-[#FDE68A]/70 flex flex-col items-center justify-center text-white">
                    <span className="text-[11px] font-black uppercase tracking-widest text-amber-300 leading-none">
                      {spinning ? 'WAIT' : availableSpins > 0 ? 'SPIN' : 'INVITE'}
                    </span>
                    <span className="text-lg font-black leading-tight tabular-nums mt-0.5">
                      {loading ? '...' : spinning ? '•••' : `X${availableSpins}`}
                    </span>
                  </div>
                </button>
              </div>

              {/* Clean Live Spin Status Strip (Zero Pill Sandwiches) */}
              <div className="w-full mt-4 pt-3 border-t border-slate-200/80 flex items-center justify-between text-xs font-semibold text-slate-600 tabular-nums px-1">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-teal-700" />
                  {freeSpins > 0
                    ? 'Daily free spin ready'
                    : freeCooldownMs > 0
                    ? `Next free spin · ${formatCountdown(freeCooldownMs)}`
                    : 'Daily free spin available'}
                </span>
                <span className="font-bold text-slate-900">
                  {queuedLossSpins > 0
                    ? `${queuedLossSpins} loss spin${queuedLossSpins > 1 ? 's' : ''} queued`
                    : queuedDepositSpins > 0
                    ? `${queuedDepositSpins} referral spin${queuedDepositSpins > 1 ? 's' : ''} queued`
                    : `${availableSpins} total spin${availableSpins === 1 ? '' : 's'}`}
                </span>
              </div>

              {/* Primary Invite Action */}
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="w-full min-h-[48px] mt-3.5 py-3 px-5 rounded-2xl bg-gradient-to-r from-[#0F766E] via-[#0891B2] to-[#0D9488] text-white font-bold text-sm tracking-tight shadow-sm hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                <span>Invite Friends for Rewards</span>
              </button>
            </div>
          </section>

          {/* RIGHT COLUMN: Cash Vault + Loss Spin Ladder + Live Records */}
          <div className="space-y-4">
            {/* Architectural Cash Vault Card */}
            <section className="rounded-3xl bg-gradient-to-br from-[#091A28] via-[#0E2B40] to-[#11425A] text-white p-5 shadow-md border-t-2 border-amber-400/80 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200/90 tabular-nums">
                    <span>Wheel Cash Balance</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-amber-200">{formatCountdown(cycleRemainingMs)}</span>
                  </div>
                  <div className="text-3xl font-black tracking-tight tabular-nums text-white mt-1">
                    ৳{currentBalance.toFixed(2)}
                  </div>
                  <p className="text-[11px] text-cyan-100/80 mt-0.5 tabular-nums">
                    {canCashOut
                      ? 'Ready to transfer ৳1,000.00 to main wallet'
                      : amountNeeded > 0
                      ? `Need ৳${amountNeeded.toFixed(2)} more to unlock Cash Out`
                      : `${refsNeeded} more depositing referral${refsNeeded === 1 ? '' : 's'} required`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCashOutClick}
                  disabled={cashingOut}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-white font-black text-xs tracking-wide shadow-md hover:brightness-105 active:scale-95 transition-all whitespace-nowrap shrink-0"
                >
                  {cashingOut ? 'Processing...' : 'Cash Out'}
                </button>
              </div>

              {/* Dual Clean Progress Meters */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-cyan-100/90 tabular-nums">
                    <span>Cash Goal</span>
                    <span>{progressPct.toFixed(0)}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#FBBF24] transition-all duration-500"
                      style={{ width: `${Math.max(4, progressPct)}%` }}
                    />
                  </div>
                  <div className="text-[10.5px] text-cyan-200/75 tabular-nums">
                    ৳{currentBalance.toFixed(0)} / ৳{threshold.toLocaleString()}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-cyan-100/90 tabular-nums">
                    <span>Valid Invites</span>
                    <span>
                      {validRefs}/{minRefs}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#22D3EE] to-[#14B8A6] transition-all duration-500"
                      style={{ width: `${Math.max(4, refsProgressPct)}%` }}
                    />
                  </div>
                  <div className="text-[10.5px] text-cyan-200/75 tabular-nums">
                    Min {minRefs} depositing referrals
                  </div>
                </div>
              </div>
            </section>

            {/* Downline Loss Spin Ladder & Referral Spin Rules */}
            <section className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-teal-700" />
                  <h3 className="text-sm font-black text-slate-900">Loss &amp; Referral Spin Tiers</h3>
                </div>
                <span className="text-xs font-bold text-teal-700 tabular-nums">
                  ৳{totalDownlineLoss.toLocaleString()} Downline Loss
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums pb-2 border-b border-slate-100">
                <span>
                  Next tier spin: <strong className="text-slate-900">+৳{nextLossReward}</strong> at ৳{nextLossTarget.toLocaleString()} net loss
                </span>
                <span className="font-mono font-bold text-teal-700">
                  ৳{pendingLossAmount.toFixed(0)}/{nextLossTarget}
                </span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-4 gap-1.5 tabular-nums">
                {LOSS_TIER_LIST.map((tier) => {
                  const activeNext = tier.loss === nextLossTarget;
                  return (
                    <div
                      key={tier.loss}
                      className={`rounded-xl px-2 py-2 text-center border transition-colors ${
                        activeNext
                          ? 'bg-teal-50/90 border-teal-500/60 text-teal-950'
                          : 'bg-slate-50 border-slate-200/80 text-slate-700'
                      }`}
                    >
                      <div className="text-[10px] font-medium text-slate-500">৳{tier.loss}</div>
                      <div className="text-xs font-black text-teal-700 mt-0.5">+৳{tier.win}</div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-start gap-2 text-[11.5px] text-slate-500 leading-snug pt-1">
                <Users className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <p>
                  Every non-demo friend who registers and deposits grants an instant <strong className="text-slate-700">৳0–৳20 referral spin</strong>. Complete 20 depositing referrals to unlock Cash Out.
                </p>
              </div>
            </section>

            {/* Live Records Feed */}
            <section className="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                <h2 className="text-sm font-black text-slate-900">Recent Activity</h2>
                <span className="text-[11px] font-medium text-slate-400">Latest wheel rewards</span>
              </div>

              {records.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  Spin the wheel to start collecting cash toward your ৳1,000 goal.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {records.slice(0, 12).map((rec) => (
                    <div key={rec.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 truncate">
                          {rec.maskPhone}{' '}
                          <span className="font-normal text-slate-500">
                            {rec.kind === 'cashout'
                              ? '· Cashed out'
                              : rec.kind === 'loss_spin'
                              ? '· Loss tier win'
                              : rec.kind === 'deposit_spin'
                              ? '· Referral spin'
                              : '· Daily spin'}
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
        </div>
      </div>

      {/* Spin Result Popup */}
      {winPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs">
          <div className="w-full max-w-xs bg-white rounded-3xl p-6 text-center shadow-2xl border border-slate-200 space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#FDE047] to-[#EA580C] text-white flex items-center justify-center shadow-md">
              <Sparkles className="w-8 h-8" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-teal-700">
                {winPopup.kind === 'loss_spin'
                  ? 'Downline Loss Spin Reward'
                  : winPopup.kind === 'deposit_spin'
                  ? 'Referral Deposit Bonus'
                  : 'Daily Spin Bonus'}
              </p>
              <div className="text-3xl font-black text-slate-900 mt-1 tabular-nums">
                +৳{winPopup.amount.toFixed(2)}
              </div>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Added to your Cash Wheel balance (Total: ৳{currentBalance.toFixed(2)})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWinPopup(null)}
              className="w-full min-h-[44px] py-2.5 rounded-2xl bg-gradient-to-r from-[#0F766E] to-[#0891B2] text-white font-black text-xs shadow-sm active:scale-95 transition-transform"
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
                    Current: ৳{currentBalance.toFixed(2)} {amountNeeded > 0 ? `(৳${amountNeeded.toFixed(2)} remaining)` : ''}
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
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-2xl bg-gradient-to-r from-[#0F766E] to-[#0891B2] text-white font-black text-xs flex items-center justify-center gap-1.5"
              >
                <span>Invite Friends</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowCashoutModal(false)}
                className="min-h-[44px] px-4 rounded-2xl bg-slate-100 text-slate-700 font-bold text-xs"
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
                <Gift className="w-4 h-4 text-teal-700" />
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
              Every direct friend who deposits unlocks a <strong>৳0–৳20 Deposit Spin</strong>. When downline deposits reach loss tiers (e.g., ৳1,000 loss = <strong>৳12 Win Spin</strong>), extra spins unlock automatically.
            </p>

            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-2">
              <div className="text-[11px] font-bold text-slate-500">Your Referral Link</div>
              <div className="text-xs font-mono text-slate-700 break-all bg-white p-2.5 rounded-xl border border-slate-200">
                {inviteLink}
              </div>
              <button
                type="button"
                onClick={copyInviteLink}
                className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#0F766E] to-[#0891B2] text-white font-black text-xs flex items-center justify-center gap-1.5"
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
              <p>
                1. <strong>Referral Deposit Spins (৳0–৳20):</strong> Every valid friend who joins with your invite code and makes an approved deposit grants a ৳0–৳20 bonus spin.
              </p>
              <p>
                2. <strong>Proportional Loss Spins (1.2% Scale):</strong> When referred downline members deposit and incur net deposit loss, guaranteed cash spins unlock automatically:
              </p>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-50 rounded-2xl p-2.5 border border-slate-200 tabular-nums">
                {LOSS_TIER_LIST.map((t) => (
                  <div key={t.loss} className="flex items-center justify-between px-2 py-1 bg-white rounded-lg border border-slate-100">
                    <span className="text-slate-500">৳{t.loss} loss</span>
                    <span className="font-black text-teal-700">৳{t.win} Win</span>
                  </div>
                ))}
              </div>
              <p>
                3. <strong>Minimum 20 Referrals for Cash Out:</strong> Once you have at least <strong>20 depositing referrals</strong> and reach <strong>৳1,000.00</strong> wheel balance, click Cash Out to move ৳1,000 directly into your main wallet.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              className="w-full min-h-[44px] rounded-2xl bg-slate-900 text-white font-black text-xs"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
