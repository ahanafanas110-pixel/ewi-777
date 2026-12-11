import React from 'react';
import aviatorGameIconImg from '../assets/images/game_icon_aviator_3d_1794734299543.jpg';

/**
 * Crisp Cyan/Slate Safe Plate Logo (keeps PinkSafePlateLogo export name for compatibility)
 */
export const PinkSafePlateLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 28,
  className = ''
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block flex-shrink-0 select-none ${className}`}
    >
      <defs>
        <linearGradient id="goldPlateGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="40%" stopColor="#0891B2" />
          <stop offset="100%" stopColor="#0E7490" />
        </linearGradient>

        <radialGradient id="goldSunkenHole" cx="48%" cy="46%" r="52%">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="55%" stopColor="#0891B2" />
          <stop offset="100%" stopColor="#0F172A" />
        </radialGradient>

        <radialGradient id="goldRivet" cx="40%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#ECFEFF" />
          <stop offset="55%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#0E7490" />
        </radialGradient>

        <filter id="goldPlateShadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" floodColor="#0E7490" floodOpacity="0.3" />
        </filter>
      </defs>

      <rect
        x="6"
        y="6"
        width="88"
        height="88"
        rx="22"
        fill="url(#goldPlateGrad)"
        filter="url(#goldPlateShadow)"
        stroke="#CFFAFE"
        strokeWidth="2.5"
      />

      <rect
        x="10"
        y="10"
        width="80"
        height="80"
        rx="18"
        fill="none"
        stroke="rgba(255, 255, 255, 0.55)"
        strokeWidth="1.2"
      />

      <g>
        <circle cx="25" cy="25" r="5.5" fill="url(#goldRivet)" stroke="rgba(255,255,255,0.75)" strokeWidth="1" />
        <circle cx="75" cy="25" r="5.5" fill="url(#goldRivet)" stroke="rgba(255,255,255,0.75)" strokeWidth="1" />
        <circle cx="25" cy="75" r="5.5" fill="url(#goldRivet)" stroke="rgba(255,255,255,0.75)" strokeWidth="1" />
        <circle cx="75" cy="75" r="5.5" fill="url(#goldRivet)" stroke="rgba(255,255,255,0.75)" strokeWidth="1" />
      </g>

      <circle
        cx="50"
        cy="50"
        r="23"
        fill="url(#goldSunkenHole)"
        stroke="#CFFAFE"
        strokeWidth="2.5"
      />
      <circle
        cx="50"
        cy="50"
        r="18"
        fill="none"
        stroke="#0F172A"
        strokeWidth="2"
        opacity="0.35"
      />
    </svg>
  );
};

/**
 * 3 Glossy Lottery Balls Emblem (Red 9, Violet 0, Green 4)
 */
export const BrandBallsLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 32,
  className = ''
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block flex-shrink-0 select-none ${className}`}
    >
      <defs>
        <radialGradient id="ballRed" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#FFA6A6" />
          <stop offset="25%" stopColor="#FF385C" />
          <stop offset="70%" stopColor="#E6002A" />
          <stop offset="100%" stopColor="#7A0012" />
        </radialGradient>

        <radialGradient id="ballViolet" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#DFC2FF" />
          <stop offset="30%" stopColor="#8A4FFF" />
          <stop offset="75%" stopColor="#5E17EB" />
          <stop offset="100%" stopColor="#2E0880" />
        </radialGradient>

        <radialGradient id="ballGreen" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#C4FFE4" />
          <stop offset="30%" stopColor="#00D287" />
          <stop offset="75%" stopColor="#00A865" />
          <stop offset="100%" stopColor="#005230" />
        </radialGradient>

        <radialGradient id="ballHighlight" cx="30%" cy="25%" r="45%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.85)" />
          <stop offset="50%" stopColor="rgba(255,255,255,0.15)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </radialGradient>

        <filter id="ballDropShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="1" dy="3" stdDeviation="3" floodColor="#000000" floodOpacity="0.3" />
        </filter>
      </defs>

      <g filter="url(#ballDropShadow)">
        <circle cx="34" cy="70" r="19" fill="url(#ballGreen)" />
        <circle cx="34" cy="70" r="19" fill="url(#ballHighlight)" />
        <circle cx="34" cy="70" r="10.5" fill="#FFFFFF" opacity="0.95" />
        <text
          x="34"
          y="74"
          textAnchor="middle"
          fill="#00804C"
          fontSize="12.5"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
        >
          4
        </text>
      </g>

      <g filter="url(#ballDropShadow)">
        <circle cx="72" cy="66" r="21" fill="url(#ballViolet)" />
        <circle cx="72" cy="66" r="21" fill="url(#ballHighlight)" />
        <circle cx="72" cy="66" r="11.5" fill="#FFFFFF" opacity="0.95" />
        <text
          x="72"
          y="71"
          textAnchor="middle"
          fill="#5E17EB"
          fontSize="14"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
        >
          0
        </text>
      </g>

      <g filter="url(#ballDropShadow)">
        <circle cx="62" cy="30" r="24" fill="url(#ballRed)" />
        <circle cx="62" cy="30" r="24" fill="url(#ballHighlight)" />
        <circle cx="62" cy="30" r="13" fill="#FFFFFF" opacity="0.95" />
        <text
          x="62"
          y="35.5"
          textAnchor="middle"
          fill="#E6002A"
          fontSize="16"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
        >
          9
        </text>
      </g>
    </svg>
  );
};

/**
 * Official Deshi Win Royal Crest & Plaque Logo (built directly from user's DESHI + WIN artwork)
 */
export const Ewi777Logo: React.FC<{
  showText?: boolean;
  textColor?: string;
  className?: string;
  ballSize?: number;
  height?: number;
  logoUrl?: string;
}> = ({
  showText = true,
  className = '',
  height = 44,
  logoUrl
}) => {
  const trimmed = logoUrl?.trim() || '';
  const hasCustomOverride =
    Boolean(trimmed) &&
    !trimmed.includes('ewi777-logo-transparent') &&
    !trimmed.includes('hney-win-logo') &&
    !trimmed.includes('deshi-win-logo') &&
    !trimmed.includes('image_86b34144') &&
    !trimmed.toLowerCase().includes('ewi777') &&
    !trimmed.toLowerCase().includes('hney');

  const frameHeight = Math.max(32, Math.round(height));

  if (hasCustomOverride) {
    return (
      <div className={`inline-flex items-center justify-center flex-shrink-0 select-none ${className}`}>
        <img
          src={trimmed}
          alt="Deshi Win"
          style={{ height: frameHeight }}
          referrerPolicy="no-referrer"
          className="w-auto max-w-full object-contain drop-shadow-[0_3px_10px_rgba(217,119,6,0.3)]"
        />
      </div>
    );
  }

  if (!showText) {
    const iconSize = Math.max(32, Math.round(frameHeight));
    return (
      <div
        className={`inline-flex items-center justify-center flex-shrink-0 rounded-xl p-[1.5px] bg-gradient-to-br from-[#FEF08A] via-[#D4AF37] to-[#92400E] shadow-[0_3px_10px_rgba(13,34,52,0.35)] select-none ${className}`}
        style={{ width: iconSize, height: iconSize }}
        role="img"
        aria-label="Deshi Win"
      >
        <img
          src="/deshi-win-logo.png"
          alt="Deshi Win"
          className="w-full h-full rounded-[10px] object-cover"
        />
      </div>
    );
  }

  const wordHeight = Math.max(17, Math.round(frameHeight * 0.45));

  return (
    <div
      className={`inline-flex items-center justify-center gap-1.5 flex-shrink-0 max-w-full select-none ${className}`}
      role="img"
      aria-label="Deshi Win"
    >
      <img
        src="/assets/brand/deshi-word.png"
        alt="DESHI"
        style={{ height: wordHeight }}
        className="w-auto max-w-full object-contain select-none pointer-events-none drop-shadow-[0_1px_2px_rgba(15,23,42,0.14)]"
      />
      <img
        src="/assets/brand/win-word.png"
        alt="WIN"
        style={{ height: wordHeight }}
        className="w-auto max-w-full object-contain select-none pointer-events-none drop-shadow-[0_1px_2px_rgba(15,23,42,0.14)]"
      />
    </div>
  );
};

/**
 * Compact Deshi Win Crest + Plaque for Sub-Headers
 */
export const Ewi777TransparentWordmark: React.FC<{ height?: number; className?: string }> = ({
  height = 28,
  className = ''
}) => {
  const scaled = Math.max(32, Math.round(height * 1.15));
  return <Ewi777Logo height={scaled} className={className} />;
};

/**
 * Pure Transparent-Background 3D Lottery Balls Logo
 */
export const WingoBallsLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 28,
  className = ''
}) => {
  return <BrandBallsLogo size={size} className={className} />;
};

/**
 * Binary Market Crisp Candlestick Icon
 */
export const BinaryMarketLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 28,
  className = ''
}) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center flex-shrink-0 select-none rounded-xl bg-gradient-to-br from-[#ECFEFF] to-[#E0F2FE] border border-cyan-300 shadow-xs ${className}`}
    >
      <svg
        width={Math.round(size * 0.68)}
        height={Math.round(size * 0.68)}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <line x1="7" y1="6" x2="7" y2="25" stroke="#059669" strokeWidth="2" strokeLinecap="round" />
        <rect x="4.5" y="10" width="5" height="10" rx="1.5" fill="#10B981" />
        <line x1="16" y1="9" x2="16" y2="27" stroke="#E11D48" strokeWidth="2" strokeLinecap="round" />
        <rect x="13.5" y="13" width="5" height="9" rx="1.5" fill="#F43F5E" />
        <line x1="25" y1="4" x2="25" y2="22" stroke="#0891B2" strokeWidth="2" strokeLinecap="round" />
        <rect x="22.5" y="7" width="5" height="10" rx="1.5" fill="#06B6D4" />
      </svg>
    </div>
  );
};

/**
 * Crisp Real Aviator Stunt Plane Logo
 */
export const AviatorPlaneLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 32,
  className = ''
}) => {
  return (
    <img
      src={aviatorGameIconImg}
      alt="Aviator"
      style={{ width: size, height: size }}
      referrerPolicy="no-referrer"
      className={`inline-block flex-shrink-0 select-none rounded-xl object-cover shadow-xs ${className}`}
    />
  );
};

/**
 * Mines 777 Game 3D Emblem
 */
export const MinesGameLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 32,
  className = ''
}) => {
  return (
    <img
      src="/assets/aistudio/image_9134a507.png"
      alt="Mines 777"
      style={{ width: size, height: size }}
      referrerPolicy="no-referrer"
      className={`inline-block flex-shrink-0 select-none rounded-xl object-cover shadow-xs ${className}`}
    />
  );
};

/**
 * Cyan/Teal Customer Service Mascot
 */
export const CustomerServiceLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 44,
  className = ''
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block flex-shrink-0 select-none drop-shadow-[0_4px_10px_rgba(8,145,178,0.28)] ${className}`}
    >
      <defs>
        <linearGradient id="csCyanOuter" x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="50%" stopColor="#0891B2" />
          <stop offset="100%" stopColor="#0E7490" />
        </linearGradient>
        <linearGradient id="csCyanInner" x1="25%" y1="20%" x2="75%" y2="85%">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#0891B2" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="42" stroke="url(#csCyanOuter)" strokeWidth="5" fill="none" />
      <path
        d="M50 18C32.3 18 18 31.7 18 48.7C18 57.6 22 65.6 28.4 71.1L21 81.5L36.5 76.7C40.7 78.4 45.2 79.3 50 79.3C67.7 79.3 82 65.6 82 48.7C82 31.7 67.7 18 50 18Z"
        fill="url(#csCyanOuter)"
      />
      <path d="M44 26C48 16 58 14 63 20C57 21 54 25 54 30Z" fill="#22D3EE" />
      <circle cx="50" cy="49" r="21" stroke="rgba(255,255,255,0.65)" strokeWidth="2" fill="url(#csCyanInner)" />
      <rect x="39" y="42" width="6.5" height="13" rx="3.25" fill="#FFFFFF" />
      <rect x="54.5" y="42" width="6.5" height="13" rx="3.25" fill="#FFFFFF" />
      <circle cx="42.2" cy="46" r="1.4" fill="#0E7490" />
      <circle cx="57.7" cy="46" r="1.4" fill="#0E7490" />
    </svg>
  );
};

/**
 * Pure Transparent 3D Sapphire/Cyan Liquid Crystal Waterdrop Logo for Binary Market
 */
export const BinaryWaterdropLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 36,
  className = ''
}) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block flex-shrink-0 select-none bg-transparent ${className}`}
      aria-label="Binary Waterdrop"
    >
      <defs>
        <linearGradient id={`binDropBody_${uid}`} x1="25%" y1="8%" x2="78%" y2="94%">
          <stop offset="0%" stopColor="#E0F7FF" stopOpacity="0.95" />
          <stop offset="36%" stopColor="#67E8F9" stopOpacity="0.88" />
          <stop offset="76%" stopColor="#22D3EE" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#0891B2" stopOpacity="0.92" />
        </linearGradient>
        <radialGradient id={`binDropCore_${uid}`} cx="38%" cy="52%" r="56%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.68" />
          <stop offset="55%" stopColor="#A5F3FC" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`binDropRim_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="50%" stopColor="#ECFEFF" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.55" />
        </linearGradient>
        <filter id={`binDropGlow_${uid}`} x="-20%" y="-15%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#06B6D4" floodOpacity="0.16" />
        </filter>
      </defs>

      <g filter={`url(#binDropGlow_${uid})`}>
        <path
          d="M50 8C50 8 20 42.5 20 63.5C20 80.3 33.4 93 50 93C66.6 93 80 80.3 80 63.5C80 42.5 50 8 50 8Z"
          fill={`url(#binDropBody_${uid})`}
          stroke={`url(#binDropRim_${uid})`}
          strokeWidth="2"
        />
        <path
          d="M50 12C50 12 24 44 24 63C24 77.6 35.6 89 50 89C64.4 89 76 77.6 76 63C76 44 50 12 50 12Z"
          fill={`url(#binDropCore_${uid})`}
        />
        {/* Crisp upward candlestick motif floating cleanly inside droplet */}
        <g opacity="0.92">
          <line x1="38" y1="53" x2="38" y2="75" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <rect x="35.2" y="59" width="5.6" height="10" rx="1.8" fill="#FFFFFF" />
          <line x1="50" y1="45" x2="50" y2="73" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <rect x="47.2" y="51" width="5.6" height="14" rx="1.8" fill="#D1FAE5" />
          <line x1="62" y1="38" x2="62" y2="68" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <rect x="59.2" y="43" width="5.6" height="15" rx="1.8" fill="#FFFFFF" />
        </g>
        {/* Specular liquid glass shine */}
        <path
          d="M36 42C30.5 50.5 28.5 58.5 29.8 66.5C30.3 69.2 33.8 69.5 34.4 66.7C35.3 61.5 36.8 53.5 41.2 44.8C42.4 42.3 37.8 39.4 36 42Z"
          fill="#FFFFFF"
          opacity="0.72"
        />
        <circle cx="43.5" cy="31.5" r="2.8" fill="#FFFFFF" opacity="0.88" />
      </g>
    </svg>
  );
};

/**
 * Pure Transparent 3D Soft Champagne-Gold Crystal Waterdrop Logo for Gold Market (XAU/USD)
 */
export const GoldMarketLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 32,
  className = ''
}) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block flex-shrink-0 select-none bg-transparent ${className}`}
      aria-label="Gold Market Waterdrop"
    >
      <defs>
        <linearGradient id={`goldDropBody_${uid}`} x1="22%" y1="8%" x2="80%" y2="94%">
          <stop offset="0%" stopColor="#FEF9C3" stopOpacity="0.96" />
          <stop offset="34%" stopColor="#FDE047" stopOpacity="0.9" />
          <stop offset="72%" stopColor="#FBBF24" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.94" />
        </linearGradient>
        <radialGradient id={`goldDropCore_${uid}`} cx="40%" cy="52%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.75" />
          <stop offset="55%" stopColor="#FEF08A" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`goldDropRim_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="50%" stopColor="#FEF3C7" stopOpacity="0.68" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.52" />
        </linearGradient>
        <filter id={`goldDropGlow_${uid}`} x="-20%" y="-15%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#F59E0B" floodOpacity="0.18" />
        </filter>
      </defs>

      <g filter={`url(#goldDropGlow_${uid})`}>
        <path
          d="M50 8C50 8 20 42.5 20 63.5C20 80.3 33.4 93 50 93C66.6 93 80 80.3 80 63.5C80 42.5 50 8 50 8Z"
          fill={`url(#goldDropBody_${uid})`}
          stroke={`url(#goldDropRim_${uid})`}
          strokeWidth="2"
        />
        <path
          d="M50 12C50 12 24 44 24 63C24 77.6 35.6 89 50 89C64.4 89 76 77.6 76 63C76 44 50 12 50 12Z"
          fill={`url(#goldDropCore_${uid})`}
        />
        {/* Subtle molten crystal diamond facet + Au emblem */}
        <path
          d="M50 42L63 59L50 76L37 59L50 42Z"
          fill="#FFFBEB"
          fillOpacity="0.32"
          stroke="#FFFFFF"
          strokeOpacity="0.78"
          strokeWidth="1.5"
        />
        <text
          x="50"
          y="63.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="14.5"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
          letterSpacing="0.5"
        >
          Au
        </text>
        {/* Specular liquid glass shine */}
        <path
          d="M36 42C30.5 50.5 28.5 58.5 29.8 66.5C30.3 69.2 33.8 69.5 34.4 66.7C35.3 61.5 36.8 53.5 41.2 44.8C42.4 42.3 37.8 39.4 36 42Z"
          fill="#FFFFFF"
          opacity="0.75"
        />
        <circle cx="43.5" cy="31.5" r="2.8" fill="#FFFFFF" opacity="0.9" />
      </g>
    </svg>
  );
};

/**
 * Cyan-Accented 3D Lottery Ball Emblem for EWI WinGo
 */
export const EwiWingoLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 32,
  className = ''
}) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center flex-shrink-0 select-none rounded-xl bg-gradient-to-br from-[#0E7490] via-[#0891B2] to-[#06B6D4] border border-cyan-200 shadow-xs p-0.5 ${className}`}
    >
      <BrandBallsLogo size={Math.round(size * 0.84)} />
    </div>
  );
};

/**
 * Crisp inline vector flag badge (avoids Chromium Linux missing emoji glyph falling back to "BD")
 */
export const LanguageFlagBadge: React.FC<{
  code: string;
  size?: 'sm' | 'md';
  className?: string;
}> = ({ code, size = 'sm', className = '' }) => {
  const dims = size === 'md' ? 'w-6 h-4 rounded-[3px]' : 'w-4 h-3 rounded-[2px]';
  const normalized = String(code || 'en').toLowerCase();

  if (normalized === 'bn' || normalized === 'bd') {
    return (
      <svg
        viewBox="0 0 24 16"
        className={`${dims} flex-shrink-0 shadow-2xs ring-1 ring-black/10 select-none ${className}`}
        aria-hidden="true"
      >
        <rect width="24" height="16" fill="#006A4E" />
        <circle cx="10.8" cy="8" r="4.4" fill="#F42A41" />
      </svg>
    );
  }

  if (normalized === 'hi' || normalized === 'in') {
    return (
      <svg
        viewBox="0 0 24 16"
        className={`${dims} flex-shrink-0 shadow-2xs ring-1 ring-black/10 select-none ${className}`}
        aria-hidden="true"
      >
        <rect width="24" height="5.33" y="0" fill="#FF9933" />
        <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
        <rect width="24" height="5.33" y="10.67" fill="#138808" />
        <circle cx="12" cy="8" r="1.9" fill="none" stroke="#000080" strokeWidth="0.9" />
      </svg>
    );
  }

  if (normalized === 'ur' || normalized === 'pk') {
    return (
      <svg
        viewBox="0 0 24 16"
        className={`${dims} flex-shrink-0 shadow-2xs ring-1 ring-black/10 select-none ${className}`}
        aria-hidden="true"
      >
        <rect width="24" height="16" fill="#01411C" />
        <rect width="6.2" height="16" fill="#FFFFFF" />
        <circle cx="15" cy="8" r="4" fill="#FFFFFF" />
        <circle cx="16.2" cy="7.3" r="3.3" fill="#01411C" />
        <circle cx="17.2" cy="5.9" r="0.9" fill="#FFFFFF" />
      </svg>
    );
  }

  // Default US flag
  return (
    <svg
      viewBox="0 0 24 16"
      className={`${dims} flex-shrink-0 shadow-2xs ring-1 ring-black/10 select-none ${className}`}
      aria-hidden="true"
    >
      <rect width="24" height="16" fill="#FFFFFF" />
      <rect y="0" width="24" height="2.3" fill="#B22234" />
      <rect y="4.6" width="24" height="2.3" fill="#B22234" />
      <rect y="9.2" width="24" height="2.3" fill="#B22234" />
      <rect y="13.7" width="24" height="2.3" fill="#B22234" />
      <rect width="11" height="9.2" fill="#3C3B6E" />
      <circle cx="3" cy="2.6" r="0.7" fill="#FFFFFF" />
      <circle cx="6" cy="2.6" r="0.7" fill="#FFFFFF" />
      <circle cx="9" cy="2.6" r="0.7" fill="#FFFFFF" />
      <circle cx="4.5" cy="4.8" r="0.7" fill="#FFFFFF" />
      <circle cx="7.5" cy="4.8" r="0.7" fill="#FFFFFF" />
      <circle cx="3" cy="7" r="0.7" fill="#FFFFFF" />
      <circle cx="6" cy="7" r="0.7" fill="#FFFFFF" />
      <circle cx="9" cy="7" r="0.7" fill="#FFFFFF" />
    </svg>
  );
};



