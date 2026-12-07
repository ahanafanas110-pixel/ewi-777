import React, { useMemo, useState } from 'react';
import { Sparkles, X, Gift, CheckCircle2, Clock } from 'lucide-react';
import { useApp, getLocalDateStr } from '../context/AppContext';

interface LuckySpinModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface WheelSegment {
  label: string;
  amount: number;
  weight: number;
  fill: string;
  textColor: string;
}

const SEGMENTS: WheelSegment[] = [
  { label: '৳10', amount: 10, weight: 28, fill: '#0891B2', textColor: '#FFFFFF' },
  { label: '৳25', amount: 25, weight: 18, fill: '#E0F2FE', textColor: '#0C4A6E' },
  { label: '৳5', amount: 5, weight: 30, fill: '#0D9488', textColor: '#FFFFFF' },
  { label: '৳50', amount: 50, weight: 9, fill: '#FEF3C7', textColor: '#92400E' },
  { label: '৳15', amount: 15, weight: 20, fill: '#0E7490', textColor: '#FFFFFF' },
  { label: '৳100', amount: 100, weight: 4, fill: '#DCFCE7', textColor: '#166534' },
  { label: '৳20', amount: 20, weight: 15, fill: '#0284C7', textColor: '#FFFFFF' },
  { label: '৳200', amount: 200, weight: 1, fill: '#FDE68A', textColor: '#78350F' }
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function buildSectorPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export const LuckySpinModal: React.FC<LuckySpinModalProps> = ({ isOpen, onClose }) => {
  const { user, adminSettings, claimDailyLuckySpin, showToast } = useApp();
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [resultInfo, setResultInfo] = useState<{ label: string; amount: number } | null>(null);

  const tzOffset =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;
  const todayKey = getLocalDateStr(new Date(), tzOffset);
  const alreadySpunToday = user.lastLuckySpinDate === todayKey;

  const sliceAngle = 360 / SEGMENTS.length;

  const wheelPaths = useMemo(() => {
    return SEGMENTS.map((seg, i) => {
      const start = i * sliceAngle;
      const end = start + sliceAngle;
      const mid = start + sliceAngle / 2;
      const textPos = polarToCartesian(150, 150, 96, mid);
      return {
        ...seg,
        path: buildSectorPath(150, 150, 138, start, end),
        textPos,
        mid
      };
    });
  }, [sliceAngle]);

  if (!isOpen) return null;

  const pickWeightedIndex = () => {
    const total = SEGMENTS.reduce((sum, s) => sum + s.weight, 0);
    let r = Math.random() * total;
    for (let i = 0; i < SEGMENTS.length; i++) {
      r -= SEGMENTS[i].weight;
      if (r <= 0) return i;
    }
    return 0;
  };

  const handleSpin = () => {
    if (spinning || alreadySpunToday) return;
    if (!user.isLoggedIn) {
      showToast('Please log in first to spin.');
      return;
    }
    const targetIdx = pickWeightedIndex();
    const seg = SEGMENTS[targetIdx];
    // Segment center is at targetIdx * sliceAngle + sliceAngle/2 clockwise from top.
    // Rotating clockwise by (360 - centerAngle) brings it to the top pointer.
    const centerAngle = targetIdx * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.45);
    const targetMod = (360 - centerAngle + jitter + 360) % 360;
    const extraTurns = 360 * 5;
    const nextRotation = rotation - (rotation % 360) + extraTurns + targetMod;

    setSpinning(true);
    setResultInfo(null);
    setRotation(nextRotation);

    window.setTimeout(() => {
      setSpinning(false);
      const res = claimDailyLuckySpin(seg.amount, seg.label);
      if (res.success) {
        setResultInfo({ label: seg.label, amount: seg.amount });
        showToast(res.message);
      } else {
        showToast(res.message);
      }
    }, 3600);
  };

  return (
    <div
      onClick={() => !spinning && onClose()}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white rounded-3xl border border-cyan-200 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/15 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">Daily Lucky Spin</h3>
              <p className="text-[11px] text-cyan-100">1 free spin every day · Up to ৳200</p>
            </div>
          </div>
          <button
            type="button"
            disabled={spinning}
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white disabled:opacity-40"
            aria-label="Close Lucky Spin"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Wheel Stage */}
        <div className="p-5 flex flex-col items-center space-y-4 bg-[#F8FAFC]">
          <div className="relative w-[272px] h-[272px] flex items-center justify-center select-none">
            {/* Top Pointer */}
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20">
              <div className="w-0 h-0 border-l-[11px] border-l-transparent border-r-[11px] border-r-transparent border-t-[20px] border-t-amber-500 drop-shadow-md" />
            </div>

            {/* Outer Rim */}
            <div className="w-full h-full rounded-full p-2 bg-gradient-to-br from-[#0891B2] via-[#06B6D4] to-[#0D9488] shadow-lg">
              <div
                className="w-full h-full rounded-full bg-white overflow-hidden"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: spinning ? 'transform 3.5s cubic-bezier(0.16, 1, 0.3, 1)' : 'none'
                }}
              >
                <svg viewBox="0 0 300 300" className="w-full h-full">
                  {wheelPaths.map((seg, i) => (
                    <g key={i}>
                      <path d={seg.path} fill={seg.fill} stroke="#FFFFFF" strokeWidth="2.5" />
                      <text
                        x={seg.textPos.x}
                        y={seg.textPos.y}
                        fill={seg.textColor}
                        fontSize="16"
                        fontWeight="900"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${seg.mid}, ${seg.textPos.x}, ${seg.textPos.y})`}
                      >
                        {seg.label}
                      </text>
                    </g>
                  ))}
                  <circle cx="150" cy="150" r="24" fill="#FFFFFF" stroke="#0891B2" strokeWidth="4" />
                  <circle cx="150" cy="150" r="10" fill="#0891B2" />
                </svg>
              </div>
            </div>
          </div>

          {resultInfo ? (
            <div className="w-full p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-0.5">
              <div className="text-xs font-black text-emerald-800 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Congratulations! You Won {resultInfo.label}</span>
              </div>
              <div className="text-[11px] font-semibold text-emerald-700">
                Credited directly to your playable balance.
              </div>
            </div>
          ) : alreadySpunToday ? (
            <div className="w-full p-3 rounded-2xl bg-slate-100 border border-slate-200 text-center text-xs font-bold text-slate-600 flex items-center justify-center gap-1.5">
              <Clock className="w-4 h-4 text-cyan-600" />
              <span>Today&apos;s spin claimed — next spin unlocks tomorrow!</span>
            </div>
          ) : (
            <div className="text-xs font-semibold text-slate-500 text-center">
              Tap below to spin and win guaranteed instant cash rewards.
            </div>
          )}

          <button
            type="button"
            disabled={spinning || alreadySpunToday}
            onClick={handleSpin}
            className={`w-full min-h-[46px] py-3 rounded-full font-black text-sm flex items-center justify-center gap-2 transition-all ${
              alreadySpunToday
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : spinning
                ? 'bg-cyan-700 text-white opacity-90 cursor-wait'
                : 'bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white shadow-md hover:brightness-105 active:scale-98'
            }`}
          >
            <Gift className="w-4 h-4" />
            <span>
              {spinning
                ? 'Spinning Wheel...'
                : alreadySpunToday
                ? 'Spun Today ✓'
                : 'Spin Free Now'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
