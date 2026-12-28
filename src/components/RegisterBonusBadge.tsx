import React from 'react';

interface RegisterBonusBadgeProps {
  amount?: string;
  className?: string;
}

/**
 * Warm amber-orange speech-bubble bonus badge with gold coin icon
 * positioned directly above Registration buttons.
 */
export const RegisterBonusBadge: React.FC<RegisterBonusBadgeProps> = ({
  amount = '+100',
  className = '',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none flex flex-col items-center transition-transform duration-150 ease-out group-hover:-translate-y-0.5 ${className}`}
      style={{
        filter: 'drop-shadow(0 4px 10px rgba(235, 134, 42, 0.36))',
      }}
    >
      <div
        className="inline-flex items-center justify-center gap-1.5 rounded-[9px] px-3.5 py-1 border border-amber-200/35"
        style={{
          background: 'linear-gradient(90deg, #D97B23 0%, #EA9038 52%, #F5A350 100%)',
          boxShadow: 'inset 0 1px 0 rgba(255, 244, 214, 0.38)',
        }}
      >
        <img
          src="/assets/brand/gold-coin-transparent.png"
          alt=""
          draggable={false}
          className="w-[18px] h-[18px] object-contain shrink-0 drop-shadow-[0_1px_2px_rgba(120,53,15,0.45)]"
        />
        <span className="font-display font-black text-[14px] leading-none tracking-tight text-white tabular-nums drop-shadow-[0_1px_1px_rgba(120,53,15,0.35)]">
          {amount}
        </span>
      </div>
      <svg
        width="12"
        height="6"
        viewBox="0 0 12 6"
        fill="none"
        className="-mt-[1px] shrink-0"
      >
        <path d="M0 0L6 6L12 0H0Z" fill="#EA9038" />
      </svg>
    </div>
  );
};
