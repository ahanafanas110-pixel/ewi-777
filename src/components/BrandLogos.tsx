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
          <stop offset="0%" stopColor="#262036" />
          <stop offset="50%" stopColor="#12101B" />
          <stop offset="100%" stopColor="#09080E" />
        </linearGradient>

        <radialGradient id="goldSunkenHole" cx="45%" cy="38%" r="58%">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="48%" stopColor="#7F1D1D" />
          <stop offset="100%" stopColor="#1A0B33" />
        </radialGradient>

        <linearGradient id="vaultRimStroke" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E5C88B" />
          <stop offset="50%" stopColor="#F87171" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>

        <filter id="goldPlateShadow" x="-12%" y="-12%" width="124%" height="124%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000000" floodOpacity="0.6" />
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
        stroke="url(#vaultRimStroke)"
        strokeWidth="2.6"
      />

      <rect
        x="13"
        y="13"
        width="74"
        height="74"
        rx="16"
        fill="none"
        stroke="rgba(255, 255, 255, 0.08)"
        strokeWidth="1.2"
      />

      <circle cx="24" cy="24" r="3" fill="#D8BE8B" />
      <circle cx="76" cy="24" r="3" fill="#D8BE8B" />
      <circle cx="24" cy="76" r="3" fill="#D8BE8B" />
      <circle cx="76" cy="76" r="3" fill="#D8BE8B" />

      <circle
        cx="50"
        cy="50"
        r="24"
        fill="url(#goldSunkenHole)"
        stroke="#E5C88B"
        strokeWidth="2.2"
      />
      <circle
        cx="50"
        cy="50"
        r="14"
        fill="none"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <circle cx="50" cy="50" r="6" fill="#0B0914" stroke="#E5C88B" strokeWidth="1.8" />
    </svg>
  );
};

/**
 * Matching Obsidian / Crimson / Champagne-Gold Bonus Vault Plate Logo
 */
export const BonusVaultPlateLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 40,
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
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bonusPlateGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2A1D24" />
          <stop offset="50%" stopColor="#140D11" />
          <stop offset="100%" stopColor="#090608" />
        </linearGradient>

        <linearGradient id="bonusRimStroke" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#E5C88B" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>

        <radialGradient id="bonusCoreGlow" cx="42%" cy="35%" r="62%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="38%" stopColor="#F59E0B" />
          <stop offset="82%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#7C2D12" />
        </radialGradient>

        <linearGradient id="bonusStarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>

        <filter id="bonusPlateShadow" x="-12%" y="-12%" width="124%" height="124%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000000" floodOpacity="0.6" />
        </filter>
      </defs>

      <rect
        x="6"
        y="6"
        width="88"
        height="88"
        rx="22"
        fill="url(#bonusPlateGrad)"
        filter="url(#bonusPlateShadow)"
        stroke="url(#bonusRimStroke)"
        strokeWidth="2.6"
      />

      <rect
        x="13"
        y="13"
        width="74"
        height="74"
        rx="16"
        fill="none"
        stroke="rgba(229, 200, 139, 0.14)"
        strokeWidth="1.2"
      />

      <circle cx="24" cy="24" r="3" fill="#E5C88B" />
      <circle cx="76" cy="24" r="3" fill="#E5C88B" />
      <circle cx="24" cy="76" r="3" fill="#E5C88B" />
      <circle cx="76" cy="76" r="3" fill="#E5C88B" />

      <circle
        cx="50"
        cy="50"
        r="24"
        fill="url(#bonusCoreGlow)"
        stroke="#FDE68A"
        strokeWidth="2"
      />
      <circle
        cx="50"
        cy="50"
        r="18"
        fill="none"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.2"
        strokeDasharray="3.5 3.5"
      />
      {/* Crisp 4-point luxury reward sparkle / coin emblem */}
      <path
        d="M50 34.5L53.8 46.2L65.5 50L53.8 53.8L50 65.5L46.2 53.8L34.5 50L46.2 46.2L50 34.5Z"
        fill="url(#bonusStarGrad)"
        stroke="#92400E"
        strokeWidth="0.9"
        strokeLinejoin="round"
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
        className="w-auto max-w-full object-contain select-none pointer-events-none drop-shadow-[0_2px_8px_rgba(239,68,68,0.28)]"
      />
      <img
        src="/assets/brand/win-word.png"
        alt="WIN"
        style={{ height: wordHeight }}
        className="w-auto max-w-full object-contain select-none pointer-events-none drop-shadow-[0_2px_8px_rgba(239,68,68,0.28)]"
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
      className={`inline-flex items-center justify-center flex-shrink-0 select-none rounded-xl bg-gradient-to-br from-[#0C0C12] to-[#141022] border border-cyan-300 shadow-xs ${className}`}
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
        <line x1="25" y1="4" x2="25" y2="22" stroke="#13131C" strokeWidth="2" strokeLinecap="round" />
        <rect x="22.5" y="7" width="5" height="10" rx="1.5" fill="#2B0F14" />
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
      className={`inline-block flex-shrink-0 select-none drop-shadow-[0_4px_10px_rgba(28, 36, 62,0.28)] ${className}`}
    >
      <defs>
        <linearGradient id="csCyanOuter" x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#991B1B" />
          <stop offset="50%" stopColor="#13131C" />
          <stop offset="100%" stopColor="#14141D" />
        </linearGradient>
        <linearGradient id="csCyanInner" x1="25%" y1="20%" x2="75%" y2="85%">
          <stop offset="0%" stopColor="#B5C0DE" />
          <stop offset="100%" stopColor="#13131C" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="42" stroke="url(#csCyanOuter)" strokeWidth="5" fill="none" />
      <path
        d="M50 18C32.3 18 18 31.7 18 48.7C18 57.6 22 65.6 28.4 71.1L21 81.5L36.5 76.7C40.7 78.4 45.2 79.3 50 79.3C67.7 79.3 82 65.6 82 48.7C82 31.7 67.7 18 50 18Z"
        fill="url(#csCyanOuter)"
      />
      <path d="M44 26C48 16 58 14 63 20C57 21 54 25 54 30Z" fill="#991B1B" />
      <circle cx="50" cy="49" r="21" stroke="rgba(255,255,255,0.65)" strokeWidth="2" fill="url(#csCyanInner)" />
      <rect x="39" y="42" width="6.5" height="13" rx="3.25" fill="#FFFFFF" />
      <rect x="54.5" y="42" width="6.5" height="13" rx="3.25" fill="#FFFFFF" />
      <circle cx="42.2" cy="46" r="1.4" fill="#14141D" />
      <circle cx="57.7" cy="46" r="1.4" fill="#14141D" />
    </svg>
  );
};

/**
 * Pure Transparent 3D Sapphire Crystal Jewel Waterdrop Logo for Binary Market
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
        <linearGradient id={`binDropBody_${uid}`} x1="20%" y1="6%" x2="82%" y2="96%">
          <stop offset="0%" stopColor="#F4F5FA" stopOpacity="0.95" />
          <stop offset="28%" stopColor="#4A5B8D" stopOpacity="0.88" />
          <stop offset="72%" stopColor="#2B3B6B" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#AAB5D4" stopOpacity="0.92" />
        </linearGradient>
        <radialGradient id={`binDropCaustic_${uid}`} cx="50%" cy="76%" r="46%">
          <stop offset="0%" stopColor="#E0F7FF" stopOpacity="0.72" />
          <stop offset="55%" stopColor="#991B1B" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#2C375D" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`binDropRim_${uid}`} x1="15%" y1="5%" x2="85%" y2="95%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#D1D7E9" />
          <stop offset="100%" stopColor="#4A5B8D" />
        </linearGradient>
        <filter id={`binDropGlow_${uid}`} x="-16%" y="-12%" width="132%" height="132%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.4" floodColor="#2C375D" floodOpacity="0.2" />
        </filter>
      </defs>

      <g filter={`url(#binDropGlow_${uid})`}>
        <path
          d="M50 7C50 7 19 42 19 63.5C19 80.7 32.9 93.5 50 93.5C67.1 93.5 81 80.7 81 63.5C81 42 50 7 50 7Z"
          fill={`url(#binDropBody_${uid})`}
          stroke={`url(#binDropRim_${uid})`}
          strokeWidth="2.2"
        />
        {/* Translucent bottom caustic refraction bounce */}
        <path
          d="M50 11.5C50 11.5 23.5 44 23.5 63.2C23.5 78 35.4 89.2 50 89.2C64.6 89.2 76.5 78 76.5 63.2C76.5 44 50 11.5 50 11.5Z"
          fill={`url(#binDropCaustic_${uid})`}
        />
        <path
          d="M31 74C36.2 82.6 43 86.2 50 86.2C57 86.2 63.8 82.6 69 74C63.5 78.6 56.8 80.8 50 80.8C43.2 80.8 36.5 78.6 31 74Z"
          fill="#FFFFFF"
          opacity="0.48"
        />
        {/* Crisp emerald + rose + cyan candlestick bars */}
        <g>
          <line x1="36.5" y1="53" x2="36.5" y2="75" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="33.5" y="58.5" width="6" height="11" rx="1.7" fill="#10B981" stroke="#ECFDF5" strokeWidth="0.9" />
          <line x1="50" y1="44.5" x2="50" y2="73" stroke="#FB7185" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="47" y="50.5" width="6" height="14" rx="1.7" fill="#F43F5E" stroke="#FFF1F2" strokeWidth="0.9" />
          <line x1="63.5" y1="36" x2="63.5" y2="68" stroke="#6EE7B7" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="60.5" y="42" width="6" height="16.5" rx="1.7" fill="#34D399" stroke="#FFFFFF" strokeWidth="0.9" />
        </g>
        {/* Crystal specular gleam */}
        <path
          d="M36.5 39.5C30.8 48.2 28.5 56.5 29.8 64.8C30.2 67.3 33.4 67.5 34 64.8C35 59.8 36.8 51.6 41.5 42.5C42.6 40.3 38.2 37.1 36.5 39.5Z"
          fill="#FFFFFF"
          opacity="0.92"
        />
        <circle cx="44.5" cy="27.5" r="2.7" fill="#FFFFFF" opacity="0.96" />
      </g>
    </svg>
  );
};

/**
 * Pure Transparent 3D 24K Molten Bullion Crystal Waterdrop Logo for Gold Market (XAU/USD)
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
        <linearGradient id={`goldDropBody_${uid}`} x1="20%" y1="6%" x2="84%" y2="96%">
          <stop offset="0%" stopColor="#FFFBEB" stopOpacity="0.96" />
          <stop offset="28%" stopColor="#FDE047" stopOpacity="0.9" />
          <stop offset="72%" stopColor="#F59E0B" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.94" />
        </linearGradient>
        <radialGradient id={`goldDropCaustic_${uid}`} cx="50%" cy="76%" r="46%">
          <stop offset="0%" stopColor="#FFFBEB" stopOpacity="0.78" />
          <stop offset="55%" stopColor="#FACC15" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`goldDropRim_${uid}`} x1="15%" y1="5%" x2="85%" y2="95%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <filter id={`goldDropGlow_${uid}`} x="-16%" y="-12%" width="132%" height="132%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.4" floodColor="#F59E0B" floodOpacity="0.2" />
        </filter>
      </defs>

      <g filter={`url(#goldDropGlow_${uid})`}>
        <path
          d="M50 7C50 7 19 42 19 63.5C19 80.7 32.9 93.5 50 93.5C67.1 93.5 81 80.7 81 63.5C81 42 50 7 50 7Z"
          fill={`url(#goldDropBody_${uid})`}
          stroke={`url(#goldDropRim_${uid})`}
          strokeWidth="2.2"
        />
        {/* Translucent bottom champagne-gold caustic refraction */}
        <path
          d="M50 11.5C50 11.5 23.5 44 23.5 63.2C23.5 78 35.4 89.2 50 89.2C64.6 89.2 76.5 78 76.5 63.2C76.5 44 50 11.5 50 11.5Z"
          fill={`url(#goldDropCaustic_${uid})`}
        />
        <path
          d="M31 74C36.2 82.6 43 86.2 50 86.2C57 86.2 63.8 82.6 69 74C63.5 78.6 56.8 80.8 50 80.8C43.2 80.8 36.5 78.6 31 74Z"
          fill="#FFFFFF"
          opacity="0.52"
        />
        {/* Crisp crystal diamond bullion emblem */}
        <path
          d="M50 39.5L66.5 59.5L50 79.5L33.5 59.5L50 39.5Z"
          fill="#D97706"
          fillOpacity="0.16"
          stroke="#FFFBEB"
          strokeWidth="1.9"
        />
        <text
          x="50"
          y="64.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="16"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
          letterSpacing="0.5"
        >
          Au
        </text>
        {/* Crystal specular liquid gold shine */}
        <path
          d="M36.5 39.5C30.8 48.2 28.5 56.5 29.8 64.8C30.2 67.3 33.4 67.5 34 64.8C35 59.8 36.8 51.6 41.5 42.5C42.6 40.3 38.2 37.1 36.5 39.5Z"
          fill="#FFFFFF"
          opacity="0.94"
        />
        <circle cx="44.5" cy="27.5" r="2.7" fill="#FFFFFF" opacity="0.96" />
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
      className={`inline-flex items-center justify-center flex-shrink-0 select-none rounded-xl bg-gradient-to-br from-[#14141D] via-[#13131C] to-[#2B0F14] border border-violet-500/28 shadow-xs p-0.5 ${className}`}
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



