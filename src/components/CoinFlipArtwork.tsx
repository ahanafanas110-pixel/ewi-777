import React, { useState } from 'react';
import silverRoyalCoinImg from '../assets/images/coin_silver_royal_1796991837745.jpg';

export const COIN_FLIP_GOLD_IMG = '/assets/aistudio/image_117e1039.png';
export const COIN_FLIP_SILVER_IMG = silverRoyalCoinImg;

interface EwiCoinFaceProps {
  side: 'GOLD' | 'SILVER';
  size?: number;
  className?: string;
}

export const EwiCoinFace: React.FC<EwiCoinFaceProps> = ({
  side,
  size = 160,
  className = ''
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const isGold = side === 'GOLD';
  const src = isGold ? COIN_FLIP_GOLD_IMG : COIN_FLIP_SILVER_IMG;

  const rimBg = isGold
    ? 'bg-gradient-to-br from-[#FEF08A] via-[#EAB308] to-[#92400E]'
    : 'bg-gradient-to-br from-[#FFFFFF] via-[#CBD5E1] to-[#475569]';

  const fallbackGrad = isGold
    ? 'bg-gradient-to-br from-[#FDE047] via-[#D97706] to-[#78350F] text-[#FEF9C3]'
    : 'bg-gradient-to-br from-[#F1F5F9] via-[#94A3B8] to-[#334155] text-white';

  const ringPadding = Math.max(2, Math.round(size * 0.035));

  return (
    <div
      style={{ width: size, height: size, padding: ringPadding }}
      className={`relative rounded-full ${rimBg} shadow-[0_6px_18px_rgba(15,23,42,0.28)] flex items-center justify-center select-none flex-shrink-0 ${className}`}
      role="img"
      aria-label={`${isGold ? 'Gold' : 'Silver'} Royal Coin`}
    >
      <div className="relative w-full h-full rounded-full overflow-hidden bg-slate-950 flex items-center justify-center">
        {!imgFailed ? (
          <img
            src={src}
            alt={`${isGold ? 'Gold' : 'Silver'} Royal Coin`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover scale-[1.12] block"
            draggable={false}
          />
        ) : (
          <div className={`w-full h-full flex items-center justify-center font-black ${fallbackGrad}`}>
            <span style={{ fontSize: Math.max(14, Math.round(size * 0.36)) }}>$</span>
          </div>
        )}
        <div
          className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/35"
          aria-hidden="true"
        />
      </div>
    </div>
  );
};

export const EwiCoinBadgePair: React.FC<{ size?: number }> = ({ size = 44 }) => {
  const coinPx = Math.round(size * 0.72);
  return (
    <div
      className="relative flex items-center justify-center flex-shrink-0"
      style={{ width: size, height: size }}
    >
      <div className="absolute right-0 bottom-0.5 drop-shadow">
        <EwiCoinFace side="SILVER" size={coinPx} />
      </div>
      <div className="absolute left-0 top-0.5 drop-shadow-md">
        <EwiCoinFace side="GOLD" size={coinPx} />
      </div>
    </div>
  );
};
