import React, { useState, useEffect } from 'react';
import { useApp, getLocalDateStr } from '../context/AppContext';
import { X, Check } from 'lucide-react';
import eventRewardsGiftImg from '../assets/images/event_rewards_gift_1794740711784.jpg';

export const WalletPastelIcon: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M11 15C11 11.6863 13.6863 9 17 9H30C32.2091 9 34 10.7909 34 13V17H11V15Z" fill="#FF5A5F" />
    <rect x="7" y="15" width="33" height="24" rx="7" fill="#FFCFD2" />
    <rect x="7" y="15" width="33" height="24" rx="7" fill="url(#walletGrad)" />
    <rect x="14" y="21" width="9" height="3" rx="1.5" fill="#FF5252" />
    <rect x="30" y="23" width="12" height="8" rx="4" fill="#FFA4AA" />
    <circle cx="34.5" cy="27" r="2.2" fill="#FF4D58" />
    <defs>
      <linearGradient id="walletGrad" x1="7" y1="15" x2="40" y2="39" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFD2D6" />
        <stop offset="1" stopColor="#FFB0B8" />
      </linearGradient>
    </defs>
  </svg>
);

export const DepositPastelIcon: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M13 18L24 9L34 15V26H13V18Z" fill="#F97316" />
    <path d="M17 17L28 11L35 16L33 27H17V17Z" fill="#FB923C" />
    <path d="M8 20C8 17.7909 9.79086 16 12 16H17.5C19 19.2 21.3 20.5 24 20.5C26.7 20.5 29 19.2 30.5 16H36C38.2091 16 40 17.7909 40 20V32C40 36.4183 36.4183 40 32 40H16C11.5817 40 8 36.4183 8 32V20Z" fill="url(#depGrad)" />
    <defs>
      <linearGradient id="depGrad" x1="8" y1="16" x2="40" y2="40" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFDDB8" />
        <stop offset="1" stopColor="#FDBA74" />
      </linearGradient>
    </defs>
  </svg>
);

export const WithdrawPastelIcon: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="7" y="11" width="34" height="27" rx="7" fill="url(#wdrGrad)" />
    <path d="M7 18C7 14.134 10.134 11 14 11H34C37.866 11 41 14.134 41 18V20H7V18Z" fill="#3B82F6" />
    <rect x="13" y="29" width="5" height="3" rx="1.5" fill="#60A5FA" />
    <rect x="21" y="29" width="9" height="3" rx="1.5" fill="#60A5FA" />
    <defs>
      <linearGradient id="wdrGrad" x1="7" y1="11" x2="41" y2="38" gradientUnits="userSpaceOnUse">
        <stop stopColor="#DBEAFE" />
        <stop offset="1" stopColor="#BFDBFE" />
      </linearGradient>
    </defs>
  </svg>
);

export const VipPastelIcon: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M17.5 8.5C18.5 7.5 19.9 7 21.3 7H26.7C28.1 7 29.5 7.5 30.5 8.5L39.5 17.5C41.4 19.4 41.9 22.3 40.7 24.7L36.7 32.7C35.8 34.5 34.1 35.8 32.1 36.2L24.8 37.8C24.3 37.9 23.7 37.9 23.2 37.8L15.9 36.2C13.9 35.8 12.2 34.5 11.3 32.7L7.3 24.7C6.1 22.3 6.6 19.4 8.5 17.5L17.5 8.5Z"
      fill="url(#vipGrad)"
    />
    <path
      d="M18.5 15.5L22.2 30H25.8L29.5 15.5H26.2L24 25.5L21.8 15.5H18.5Z"
      fill="#0D9488"
    />
    <defs>
      <linearGradient id="vipGrad" x1="7" y1="7" x2="41" y2="38" gradientUnits="userSpaceOnUse">
        <stop stopColor="#B8EFE2" />
        <stop offset="1" stopColor="#8DE2CF" />
      </linearGradient>
    </defs>
  </svg>
);

export const ActivityAwardSquircleIcon: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="48" height="48" rx="14" fill="url(#actGrad)" />
    <path d="M13 8H21V22L17 19L13 22V8Z" fill="white" fillOpacity="0.45" />
    <path d="M27 8H35V22L31 19L27 22V8Z" fill="white" fillOpacity="0.45" />
    <circle cx="24" cy="28" r="10.5" fill="white" fillOpacity="0.45" />
    <circle cx="24" cy="28" r="7.5" fill="white" />
    <path d="M24 23L25.4 25.9L28.6 26.3L26.3 28.5L26.9 31.7L24 30.2L21.1 31.7L21.7 28.5L19.4 26.3L22.6 25.9L24 23Z" fill="#FF7B54" />
    <defs>
      <linearGradient id="actGrad" x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FF6B5B" />
        <stop offset="1" stopColor="#FFC8A8" />
      </linearGradient>
    </defs>
  </svg>
);

export const BettingRebateSquircleIcon: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="48" height="48" rx="14" fill="url(#rebGrad)" />
    <rect x="11" y="13" width="26" height="22" rx="6" fill="white" fillOpacity="0.35" />
    <ellipse cx="16.5" cy="20.5" rx="4.5" ry="2.2" fill="white" />
    <path d="M12 20.5V28.5C12 29.7 14 30.7 16.5 30.7C19 30.7 21 29.7 21 28.5V20.5" fill="white" />
    <rect x="27" y="20" width="10" height="7" rx="3.5" fill="white" />
    <circle cx="30.5" cy="23.5" r="1.8" fill="#F59E0B" />
    <defs>
      <linearGradient id="rebGrad" x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FF8800" />
        <stop offset="1" stopColor="#FFD13B" />
      </linearGradient>
    </defs>
  </svg>
);

export const SuperJackpotSquircleIcon: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="48" height="48" rx="14" fill="url(#sjGrad)" />
    <path d="M16 14H32V23C32 27.4183 28.4183 31 24 31C19.5817 31 16 27.4183 16 23V14Z" fill="white" fillOpacity="0.72" />
    <path d="M11 16H16V22C13 22 11 20 11 17V16Z" fill="white" fillOpacity="0.55" />
    <path d="M32 16H37V17C37 20 35 22 32 22V16Z" fill="white" fillOpacity="0.55" />
    <rect x="22" y="30" width="4" height="5" fill="white" />
    <rect x="17" y="35" width="14" height="3.5" rx="1.75" fill="white" />
    <defs>
      <linearGradient id="sjGrad" x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
        <stop stopColor="#05C98B" />
        <stop offset="1" stopColor="#B8F7DF" />
      </linearGradient>
    </defs>
  </svg>
);

export const FirstGiftSquircleIcon: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="48" height="48" rx="14" fill="url(#fgGrad)" />
    <rect x="11" y="19" width="26" height="5" rx="1.5" fill="white" fillOpacity="0.88" />
    <rect x="13" y="25" width="22" height="12" rx="2.5" fill="white" fillOpacity="0.75" />
    <rect x="22" y="19" width="4" height="18" fill="#A855F7" fillOpacity="0.45" />
    <path d="M24 19C20 19 16 16.5 17 14C18 11.5 22 14 24 19Z" fill="white" fillOpacity="0.7" />
    <path d="M24 19C28 19 32 16.5 31 14C30 11.5 26 14 24 19Z" fill="white" fillOpacity="0.7" />
    <defs>
      <linearGradient id="fgGrad" x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
        <stop stopColor="#5B21B6" />
        <stop offset="1" stopColor="#C084FC" />
      </linearGradient>
    </defs>
  </svg>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px] animate-fade-in">
      <div className="relative w-full max-w-[340px] bg-gradient-to-b from-[#ECFEFF] via-white to-white rounded-[26px] pt-24 pb-6 px-6 text-center shadow-[0_20px_50px_rgba(8,145,178,0.22)] border border-cyan-200 mt-16">
        {/* Top Overlapping Glossy 3D Gift Box */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-48 h-48 flex items-center justify-center pointer-events-none select-none">
          <img
            src={eventRewardsGiftImg}
            alt="Event Rewards 3D Gift Box"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain drop-shadow-[0_12px_20px_rgba(8,145,178,0.28)]"
            style={{
              WebkitMaskImage: 'radial-gradient(closest-side, black 72%, rgba(0,0,0,0.65) 86%, transparent 99%)',
              maskImage: 'radial-gradient(closest-side, black 72%, rgba(0,0,0,0.65) 86%, transparent 99%)'
            }}
          />
        </div>

        {/* Title with Cyan Accents */}
        <div className="flex items-center justify-center gap-2.5 mb-2.5">
          <svg width="16" height="18" viewBox="0 0 18 20" fill="none" className="flex-shrink-0">
            <ellipse cx="8" cy="6.5" rx="6.5" ry="3.2" transform="rotate(24 8 6.5)" fill="#22D3EE" />
            <ellipse cx="10" cy="14" rx="5.5" ry="2.8" transform="rotate(-12 10 14)" fill="#0891B2" />
          </svg>
          <h3 className="text-[20px] font-black text-slate-900 tracking-tight">Event Rewards</h3>
          <svg width="16" height="18" viewBox="0 0 18 20" fill="none" className="flex-shrink-0 scale-x-[-1]">
            <ellipse cx="8" cy="6.5" rx="6.5" ry="3.2" transform="rotate(24 8 6.5)" fill="#22D3EE" />
            <ellipse cx="10" cy="14" rx="5.5" ry="2.8" transform="rotate(-12 10 14)" fill="#0891B2" />
          </svg>
        </div>

        <p className="text-[13px] text-slate-600 font-bold leading-relaxed mb-6 px-1">
          Log in to participate in the{' '}
          <span className="text-cyan-700 font-extrabold">event rewards</span> and unlock exclusive bonuses
        </p>

        <button
          type="button"
          onClick={onLoginClick}
          className="w-full py-3 rounded-full bg-gradient-to-r from-[#0E7490] via-[#0891B2] to-[#06B6D4] text-white font-black text-[15px] shadow-[0_8px_18px_rgba(8,145,178,0.28)] active:scale-97 transition-all"
        >
          Log in now to participate
        </button>

        <button
          type="button"
          onClick={onContinueBrowsing}
          className="mt-4 text-[13px] font-bold text-slate-500 hover:text-slate-900 transition-colors"
        >
          Don&apos;t log in yet, continue browsing
        </button>
      </div>
    </div>
  );
};

// ===== Account 2x2 Grid & Settings Row Pastel Icons =====
export const GameHistoryGridIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="6" width="26" height="28" rx="6" fill="#4D9EFF" />
    <rect x="9" y="13" width="12" height="2.6" rx="1.3" fill="white" />
    <rect x="9" y="19" width="8" height="2.6" rx="1.3" fill="white" />
    <circle cx="28" cy="28" r="8" fill="#60A5FA" stroke="white" strokeWidth="1.5" />
    <text x="28" y="31.5" textAnchor="middle" fill="white" fontSize="10" fontWeight="900">$</text>
  </svg>
);

export const TransactionGridIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="6" width="26" height="28" rx="6" fill="#2EE59D" />
    <rect x="9" y="13" width="12" height="2.6" rx="1.3" fill="white" />
    <rect x="9" y="19" width="10" height="2.6" rx="1.3" fill="white" />
    <circle cx="28" cy="28" r="8" fill="#10B981" stroke="white" strokeWidth="1.5" />
    <path d="M24.5 26.5H31.5M31.5 26.5L29.2 24.2M31.5 29.8H24.5M24.5 29.8L26.8 32.1" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const DepositHistoryGridIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="5" y="7" width="28" height="26" rx="7" fill="#FCA5A5" />
    <path d="M14 7H22V17L18 14L14 17V7Z" fill="#FB7185" />
    <rect x="11" y="21" width="10" height="2.4" rx="1.2" fill="#EF4444" />
    <rect x="11" y="26" width="14" height="2.4" rx="1.2" fill="#EF4444" />
  </svg>
);

export const WithdrawHistoryGridIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M9 12C9 9.79 10.79 8 13 8H28C30.2 8 32 9.79 32 12V16H9V12Z" fill="#06B6D4" />
    <rect x="6" y="13" width="28" height="20" rx="6" fill="#A5F3FC" />
    <rect x="24" y="20" width="11" height="7" rx="3.5" fill="#0891B2" />
    <circle cx="11" cy="31" r="6" fill="#0891B2" stroke="white" strokeWidth="1.5" />
    <path d="M8.5 31L10.3 32.8L13.5 29.2" stroke="white" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const NotificationRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M8.5 13C7.2 14.8 6.5 16.8 6.5 19" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />
    <path d="M27.5 13C28.8 14.8 29.5 16.8 29.5 19" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />
    <circle cx="18" cy="7" r="2.2" fill="#0891B2" />
    <path d="M18 8.5C13.3 8.5 10.5 11.8 10.5 16.8V21.5L8.2 24.8C7.6 25.6 8.2 26.8 9.2 26.8H26.8C27.8 26.8 28.4 25.6 27.8 24.8L25.5 21.5V16.8C25.5 11.8 22.7 8.5 18 8.5Z" fill="#22D3EE" />
    <path d="M18 8.5C14.8 8.5 12.8 11.4 12.8 16.2V21.5L11 26.8H25L23.2 21.5V16.2C23.2 11.4 21.2 8.5 18 8.5Z" fill="#0891B2" fillOpacity="0.45" />
    <path d="M15 26.8C15.2 28.6 16.5 30 18 30C19.5 30 20.8 28.6 21 26.8H15Z" fill="#0E7490" />
  </svg>
);

export const VoucherTicketRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M10 13V10.5C10 9.1 11.1 8 12.5 8H24.5C25.9 8 27 9.1 27 10.5V13.5" stroke="#0891B2" strokeWidth="2" strokeLinecap="round" />
    <path d="M10 13L7.6 10.8M10 13L12.4 10.8" stroke="#0891B2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M7.5 14C7.5 12.6 8.6 11.5 10 11.5H27C28.4 11.5 29.5 12.6 29.5 14V16.6C28.1 16.9 27 18.1 27 19.6C27 21.1 28.1 22.3 29.5 22.6V25.5C29.5 26.9 28.4 28 27 28H10C8.6 28 7.5 26.9 7.5 25.5V22.6C8.9 22.3 10 21.1 10 19.6C10 18.1 8.9 16.9 7.5 16.6V14Z" fill="#22D3EE" />
    <path d="M21 11.5H27C28.4 11.5 29.5 12.6 29.5 14V16.6C28.1 16.9 27 18.1 27 19.6C27 21.1 28.1 22.3 29.5 22.6V25.5C29.5 26.9 28.4 28 27 28H21V11.5Z" fill="#0891B2" fillOpacity="0.55" />
    <line x1="21" y1="14" x2="21" y2="25.5" stroke="white" strokeWidth="1.6" strokeDasharray="2.5 2.5" strokeLinecap="round" />
  </svg>
);

export const SalaryRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M10 12.5L22.5 7.5C24.2 6.8 26 7.8 26.4 9.5L27 12.5H10Z" fill="#0E7490" />
    <rect x="6.5" y="12" width="22" height="17" rx="4.5" fill="#22D3EE" />
    <rect x="8.5" y="14" width="18" height="13" rx="3" fill="#0891B2" fillOpacity="0.28" />
    <rect x="21" y="17.5" width="9.5" height="6.2" rx="3.1" fill="#0E7490" />
    <circle cx="24" cy="20.6" r="1.5" fill="#A5F3FC" />
  </svg>
);

export const StatsRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M11 10.5C8.5 10.5 6.8 12.4 6.2 15.2L5 21.2C4.6 23.4 6.3 25.1 8.4 24.5C10.1 24 11.4 22.3 12.5 20.5H23.5C24.6 22.3 25.9 24 27.6 24.5C29.7 25.1 31.4 23.4 31 21.2L29.8 15.2C29.2 12.4 27.5 10.5 25 10.5H11Z" fill="#22D3EE" />
    <path d="M10.5 13.5V17.5M8.5 15.5H12.5" stroke="#0E7490" strokeWidth="1.9" strokeLinecap="round" />
    <circle cx="24" cy="14" r="1.2" fill="#0E7490" />
    <circle cx="26.3" cy="16" r="1.2" fill="#0E7490" />
    <circle cx="21.7" cy="16" r="1.2" fill="#0E7490" />
    <circle cx="24" cy="24.5" r="6.5" fill="#0891B2" stroke="white" strokeWidth="1.5" />
    <path d="M24 21.2V24.6L26.2 26" stroke="white" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const SupportGamepadRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M11 10.5C8.5 10.5 6.8 12.4 6.2 15.2L5 21.2C4.6 23.4 6.3 25.1 8.4 24.5C10.1 24 11.4 22.3 12.5 20.5H23.5C24.6 22.3 25.9 24 27.6 24.5C29.7 25.1 31.4 23.4 31 21.2L29.8 15.2C29.2 12.4 27.5 10.5 25 10.5H11Z" fill="#22D3EE" />
    <path d="M10.5 13.5V17.5M8.5 15.5H12.5" stroke="#0E7490" strokeWidth="1.9" strokeLinecap="round" />
    <circle cx="24" cy="14" r="1.2" fill="#0E7490" />
    <circle cx="26.3" cy="16" r="1.2" fill="#0E7490" />
    <circle cx="24" cy="24.5" r="6.5" fill="#0D9488" stroke="white" strokeWidth="1.5" />
    <path d="M20.8 25L23.2 22.8L24.5 24.3L27.2 22.3L24.8 24.9L23.5 23.4L20.8 25Z" fill="white" stroke="white" strokeWidth="0.7" strokeLinejoin="round" />
  </svg>
);

export const ShieldCheckRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M18 5.5L8 9.6V17.2C8 23.8 12.2 29.1 18 31C23.8 29.1 28 23.8 28 17.2V9.6L18 5.5Z" fill="#22D3EE" />
    <path d="M18 8.3L10.8 11.3V17.2C10.8 22.1 13.8 26.2 18 27.8C22.2 26.2 25.2 22.1 25.2 17.2V11.3L18 8.3Z" fill="#0891B2" fillOpacity="0.45" />
    <path d="M13.5 18L16.5 21L22.5 14.5" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const HeadsetServiceRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M8.5 18.5V16.8C8.5 11.4 12.8 7 18 7C23.2 7 27.5 11.4 27.5 16.8V18.5" stroke="#0891B2" strokeWidth="2.5" strokeLinecap="round" />
    <rect x="6.5" y="15.5" width="4" height="7" rx="2" fill="#0E7490" />
    <rect x="25.5" y="15.5" width="4" height="7" rx="2" fill="#0E7490" />
    <circle cx="18" cy="18.2" r="6.8" fill="#22D3EE" />
    <path d="M27.5 21.5C27.5 25.2 24.2 27.5 19.8 27.5" stroke="#0891B2" strokeWidth="2.1" strokeLinecap="round" />
    <rect x="17" y="26" width="4.2" height="2.8" rx="1.4" fill="#0E7490" />
    <path d="M15.8 20C16.6 20.8 18.6 20.8 19.8 19.6" stroke="white" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const GiftsRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M18 11.5C14.8 11.5 12 9.4 13.1 7.2C14.2 5 17.1 7.5 18 11.5Z" fill="#06B6D4" stroke="#0891B2" strokeWidth="1.4" />
    <path d="M18 11.5C21.2 11.5 24 9.4 22.9 7.2C21.8 5 18.9 7.5 18 11.5Z" fill="#06B6D4" stroke="#0891B2" strokeWidth="1.4" />
    <rect x="7" y="11.5" width="22" height="5" rx="1.8" fill="#0891B2" />
    <rect x="8.8" y="16.5" width="18.4" height="12.5" rx="2.5" fill="#22D3EE" />
    <rect x="16" y="11.5" width="4" height="17.5" fill="#0E7490" />
    <rect x="8.8" y="16.5" width="18.4" height="2" fill="#0E7490" fillOpacity="0.25" />
  </svg>
);

export const LanguageRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M7 9.5C7 8.1 8.1 7 9.5 7H17.5L20 24.5H9.5C8.1 24.5 7 23.4 7 22V9.5Z" fill="#22D3EE" />
    <path d="M18 11.5H26.5C27.9 11.5 29 12.6 29 14V26.5C29 27.9 27.9 29 26.5 29H18L16 24.5L18 11.5Z" fill="#0891B2" />
    <path d="M16 24.5L20 24.5L18 29L16 24.5Z" fill="#0E7490" />
    <text x="13" y="19.5" textAnchor="middle" fill="#0F172A" fontSize="10" fontWeight="900">A</text>
    <path d="M20.5 18.5H26M26 18.5L24.2 16.7M26 22.3H20.5M20.5 22.3L22.3 24.1" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const SettingsGearRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path
      d="M15.8 5.5H20.2L20.9 8.4C21.8 8.7 22.6 9.2 23.3 9.8L26.1 8.8L28.3 12.6L26 14.5C26.2 15.4 26.3 16.4 26.3 17.5C26.3 18.6 26.2 19.6 26 20.5L28.3 22.4L26.1 26.2L23.3 25.2C22.6 25.8 21.8 26.3 20.9 26.6L20.2 29.5H15.8L15.1 26.6C14.2 26.3 13.4 25.8 12.7 25.2L9.9 26.2L7.7 22.4L10 20.5C9.8 19.6 9.7 18.6 9.7 17.5C9.7 16.4 9.8 15.4 10 14.5L7.7 12.6L9.9 8.8L12.7 9.8C13.4 9.2 14.2 8.7 15.1 8.4L15.8 5.5Z"
      fill="#22D3EE"
      stroke="#0891B2"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <circle cx="18" cy="17.5" r="5" fill="#0891B2" />
    <circle cx="18" cy="17.5" r="2.7" fill="white" />
  </svg>
);

export const CalendarCheckRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <rect x="6.5" y="9" width="23" height="20.5" rx="4.5" fill="#22D3EE" />
    <path d="M6.5 13.5C6.5 11 8.5 9 11 9H25C27.5 9 29.5 11 29.5 13.5V15.5H6.5V13.5Z" fill="#0891B2" />
    <rect x="11.5" y="6" width="2.8" height="5.5" rx="1.4" fill="#0E7490" />
    <rect x="21.7" y="6" width="2.8" height="5.5" rx="1.4" fill="#0E7490" />
    <path d="M13.5 22L16.5 25L22.5 18.5" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const VipCrownRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M6.5 12L12.5 18.5L18 9L23.5 18.5L29.5 12L27.2 26.5H8.8L6.5 12Z" fill="#22D3EE" stroke="#0891B2" strokeWidth="1.5" strokeLinejoin="round" />
    <rect x="8.5" y="25.5" width="19" height="3.5" rx="1.75" fill="#0891B2" />
    <circle cx="18" cy="19.5" r="2.2" fill="#FBBF24" />
  </svg>
);

export const PasswordRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M12.5 15V11.5C12.5 8.5 15 6 18 6C21 6 23.5 8.5 23.5 11.5V15" stroke="#0891B2" strokeWidth="2.4" strokeLinecap="round" />
    <rect x="7.5" y="14.5" width="21" height="15" rx="4.5" fill="#22D3EE" />
    <circle cx="18" cy="21" r="2.3" fill="#0E7490" />
    <path d="M17.2 22.5H18.8L19.2 25.5H16.8L17.2 22.5Z" fill="#0E7490" />
  </svg>
);

export const NicknameRowIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <rect x="6.5" y="7" width="23" height="22" rx="6" fill="#22D3EE" />
    <circle cx="18" cy="14" r="4.2" fill="#0891B2" />
    <path d="M11 25.5C12.2 21.5 14.8 20 18 20C21.2 20 23.8 21.5 25 25.5" stroke="white" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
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
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-fade-in">
      <div className="w-full max-w-[340px] rounded-3xl overflow-hidden bg-[#F8FAFC] border border-cyan-200 shadow-[0_24px_60px_rgba(8,145,178,0.28)] flex flex-col max-h-[78vh]">
        {/* Light Cyan Header */}
        <div className="bg-gradient-to-r from-[#0E7490] via-[#0891B2] to-[#06B6D4] px-4 py-3.5 text-center text-white">
          <h3 className="text-base font-black tracking-tight">Extra first deposit bonus</h3>
          <p className="text-[11px] text-cyan-50 font-semibold mt-0.5">
            Each account can claim 1 reward tier once
          </p>
        </div>

        {/* Tiers List */}
        <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
          {FIRST_DEPOSIT_TIERS.map((tier) => {
            const current = Math.min(effectiveFirstDep, tier.deposit);
            const pct = Math.min(100, Math.round((current / tier.deposit) * 100));
            const isClaimed = Boolean(claimedMap[String(tier.deposit)]);
            const canCollect = !hasClaimedAnyTier && !isClaimed && tier.deposit === eligibleTier;
            const isSkippedLowerTier = !canCollect && eligibleTier > 0 && tier.deposit < eligibleTier;

            return (
              <div
                key={tier.deposit}
                className={`rounded-2xl p-3 border shadow-2xs space-y-2 transition-all ${
                  canCollect
                    ? 'bg-emerald-50/70 border-emerald-400 ring-1 ring-emerald-300'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="text-slate-800">
                    First deposit{' '}
                    <span className="text-cyan-700">{tier.deposit.toLocaleString()}</span>
                  </span>
                  <span className="text-emerald-600 font-black">+ ৳{tier.bonus.toFixed(2)}</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Deposit {tier.deposit.toLocaleString()} for the first time and claim{' '}
                  ৳{tier.bonus} bonus
                </p>

                <div className="flex items-center gap-2.5 pt-0.5">
                  <div className="flex-1 h-4 rounded-full bg-slate-100 border border-slate-200 relative overflow-hidden flex items-center justify-center">
                    <div
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#0891B2] to-[#06B6D4] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                    <span
                      className={`relative z-10 text-[10px] font-black tabular-nums ${
                        pct > 55 ? 'text-white' : 'text-slate-700'
                      }`}
                    >
                      {Math.floor(current)}/{tier.deposit}
                    </span>
                  </div>

                  {isClaimed ? (
                    <span className="px-3.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-black">
                      Collected
                    </span>
                  ) : hasClaimedAnyTier || isSkippedLowerTier ? (
                    <span className="px-3.5 py-1 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[11px] font-black">
                      Locked
                    </span>
                  ) : canCollect ? (
                    <button
                      type="button"
                      onClick={() => {
                        const res = claimExtraFirstDepositBonus(tier.deposit, tier.bonus);
                        if (!res.success) showToast(res.message);
                      }}
                      className="px-4 py-1 rounded-full bg-gradient-to-r from-[#00B977] to-emerald-500 text-white text-[11px] font-black shadow-xs active:scale-95"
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
                      className="px-4 py-1 rounded-full border border-cyan-600 text-cyan-800 hover:bg-cyan-50 text-[11px] font-extrabold active:scale-95 transition-colors"
                    >
                      Deposit
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Controls */}
        <div className="px-4 py-3 bg-white border-t border-slate-200 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setNoMoreToday((v) => !v)}
            className="flex items-center gap-2 text-[11px] font-bold text-slate-600 select-none"
          >
            <span
              className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                noMoreToday
                  ? 'bg-cyan-600 border-cyan-600 text-white'
                  : 'border-slate-300 bg-white'
              }`}
            >
              {noMoreToday && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <span>No more reminders today</span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleClose();
              setActiveTab('first-gift');
              window.location.hash = '#/first-gift';
            }}
            className="px-6 py-1.5 rounded-full bg-gradient-to-r from-[#0E7490] to-[#06B6D4] text-white font-black text-xs shadow-sm active:scale-95 transition-transform"
          >
            Activity
          </button>
        </div>
      </div>

      {/* Bottom Circular X Close Button */}
      <button
        type="button"
        onClick={handleClose}
        aria-label="Close first deposit bonus popup"
        className="mt-4 w-9 h-9 rounded-full border-2 border-white/85 text-white flex items-center justify-center bg-black/40 hover:bg-black/60 active:scale-95 transition-all shadow-lg"
      >
        <X className="w-4 h-4 stroke-[2.5]" />
      </button>
    </div>
  );
};
