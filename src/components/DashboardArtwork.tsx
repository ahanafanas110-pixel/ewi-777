import React from 'react';
import catCrash3dImg from '../assets/images/binary_trading_logo_1796890350772.jpg';
import catSlots3dImg from '../assets/images/game_icon_aviator_3d_1794734299543.jpg';
import catWingo3dImg from '../assets/images/gold_trading_logo_1796890351450.jpg';
import heroBgCleanImg from '../assets/images/welcome_hero_studio_1796035978863.jpg';
import tileEwiWingoImg from '../assets/images/deshi_wingo_logo_1796890351065.jpg';
import tileEwiK3Img from '../assets/images/deshi_k3_logo_1796890351497.jpg';
import tileEwi5DImg from '../assets/images/deshi_5d_logo_1796890349278.jpg';
import minesTileImg from '../assets/images/mines_diamond_icon_1794905505535.jpg';
import coinFlipTileImg from '../assets/images/coin_flip_gold_logo_1794905505806.jpg';
import aviatorPlaneTileImg from '../assets/images/game_icon_aviator_3d_1794734299543.jpg';
import luckyJetTileImg from '../assets/images/lucky_jet_pilot_clean_1795168517207.jpg';
import binaryTradingTileImg from '../assets/images/binary_trading_logo_1796890350772.jpg';
import goldTradingTileImg from '../assets/images/gold_trading_logo_1796890351450.jpg';
import planeCrashLogoImg from '../assets/images/aviator_biplane_sunset_icon_1796900227816.jpg';
import caishenPosterImg from '../assets/images/caishen_fishing_poster_1796207544667.jpg';
import superAcePosterImg from '../assets/images/super_ace_poster_1796207544916.jpg';
import pubg1minPosterImg from '../assets/images/pubg_1min_poster_1796207546171.jpg';
import chickenRoad2PosterImg from '../assets/images/chicken_road_2_poster_1796207546548.jpg';

const tileWingoImg = '/assets/aistudio/image_f79ff9e6.png';
const ludoBoardTileImg = '/assets/aistudio/image_0de7fd21.png';
const catCasino3dImg = ludoBoardTileImg;

export const CatCrash3dImg = catCrash3dImg;
export const CatSlots3dImg = catSlots3dImg;
export const CatWingo3dImg = catWingo3dImg;
export const CatCasino3dImg = catCasino3dImg;
export const HeroBgCleanImg = heroBgCleanImg;
export const TileWingoImg = tileWingoImg;
export const TileLudoImg = ludoBoardTileImg;
export const TileEwiWingoImg = tileEwiWingoImg;
export const TileEwiK3Img = tileEwiK3Img;
export const TileEwi5DImg = tileEwi5DImg;
export const TileBinaryImg = binaryTradingTileImg;
export const TileGoldImg = goldTradingTileImg;
export const TileAviatorImg = aviatorPlaneTileImg;
export const TileMinesImg = minesTileImg;
export const TileCoinFlipImg = coinFlipTileImg;
export const TileLuckyJetImg = luckyJetTileImg;
export const TilePlaneImg = planeCrashLogoImg;
export const TileSuperAceImg = superAcePosterImg;

interface IconProps {
  className?: string;
  size?: number;
}

export const resolveGamePosterImage = (
  id?: string,
  slug?: string,
  customImageUrl?: string
): string => {
  const custom = (customImageUrl || '').trim();
  if (
    custom &&
    !custom.includes('/assets/aistudio/') &&
    !custom.includes('/assets/media/')
  ) {
    return custom;
  }
  const key = `${id || ''} ${slug || ''}`.toLowerCase();
  if (key.includes('caishen')) return caishenPosterImg;
  if (key.includes('super_ace') || key.includes('super-ace')) return superAcePosterImg;
  if (key.includes('pubg')) return pubg1minPosterImg;
  if (key.includes('chicken')) return chickenRoad2PosterImg;
  if (key.includes('ewi_wingo') || key.includes('ewi-wingo')) return tileEwiWingoImg;
  if (key.includes('wingo')) return tileWingoImg;
  if (key.includes('k3')) return tileEwiK3Img;
  if (key.includes('5d')) return tileEwi5DImg;
  if (key.includes('binary')) return binaryTradingTileImg;
  if (key.includes('gold')) return goldTradingTileImg;
  if (key.includes('aviator')) return aviatorPlaneTileImg;
  if (key.includes('plane')) return planeCrashLogoImg;
  if (key.includes('lucky')) return luckyJetTileImg;
  if (key.includes('mines')) return minesTileImg;
  if (key.includes('coin')) return coinFlipTileImg;
  if (key.includes('ludo')) return ludoBoardTileImg;
  if (key.includes('sports') || key.includes('casino')) return ludoBoardTileImg;
  return custom || tileWingoImg;
};

export const GameHeroArtwork: React.FC<{ className?: string }> = ({
  className = 'w-full h-36'
}) => (
  <img
    src={heroBgCleanImg}
    alt="Deshi Win Arcade"
    className={`rounded-2xl object-cover shadow-md select-none ${className}`}
    draggable={false}
  />
);

export const PlaneGameLogo: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={planeCrashLogoImg}
    alt="PLANE"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

export const TileWingoIcon: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={tileWingoImg}
    alt="WinGo"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

export const TileEwiWingoIcon: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={tileEwiWingoImg}
    alt="Deshi WinGo"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

export const TileEwiK3Icon: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={tileEwiK3Img}
    alt="Deshi K3"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

export const TileEwi5DIcon: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={tileEwi5DImg}
    alt="Deshi 5D"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

export const TileBinaryIcon: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={binaryTradingTileImg}
    alt="Binary Trading"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

export const TileGoldIcon: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={goldTradingTileImg}
    alt="Gold Trading"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

export const TileMinesIcon: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={minesTileImg}
    alt="Mines"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

export const TileCoinFlipIcon: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={coinFlipTileImg}
    alt="Coin Flip"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

export const TileAviatorIcon: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={aviatorPlaneTileImg}
    alt="Aviator"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

export const TileLuckyJetIcon: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={luckyJetTileImg}
    alt="Lucky Jet"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

export const TileLudoIcon: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <img
    src={ludoBoardTileImg}
    alt="Deshi Ludo"
    width={size}
    height={size}
    style={{ width: size, height: size }}
    className={`rounded-2xl object-cover shadow-xs select-none ${className}`}
    draggable={false}
  />
);

/* ===== Custom Deshi Win Light-Mode Cyan/Teal Section & Lobby Emblems (Redesigned 5th, 6th, 7th Motifs) ===== */

export const PopularFlameEmblem: React.FC<IconProps> = ({ className = '', size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`select-none ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="dwFlameRing" x1="8" y1="8" x2="40" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0EA5E9" />
        <stop offset="100%" stopColor="#0D9488" />
      </linearGradient>
      <linearGradient id="dwFlameOuter" x1="24" y1="6" x2="24" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#22D3EE" />
        <stop offset="55%" stopColor="#0891B2" />
        <stop offset="100%" stopColor="#0F766E" />
      </linearGradient>
      <linearGradient id="dwFlameCore" x1="24" y1="18" x2="24" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#EA580C" />
      </linearGradient>
    </defs>
    {/* Shield crest ring */}
    <path
      d="M11 22C9.5 29 13.5 37.5 24 42.5C34.5 37.5 38.5 29 37 22C36 16.5 32.5 12 24 10.5C15.5 12 12 16.5 11 22Z"
      fill="#E0F2FE"
      stroke="url(#dwFlameRing)"
      strokeWidth="2.2"
    />
    {/* Outer sculpted cyan flame */}
    <path
      d="M23.5 5.5C23.5 5.5 29.8 11.2 29.8 17.8C29.8 20.1 28.9 21.8 28.9 21.8C28.9 21.8 32.8 18.8 33.4 13.8C36.6 18 37.5 23.2 35.8 28.2C33.8 34.2 29 37.8 24 38.2C18.5 37.8 13.8 33.8 12.6 27.6C11.4 21.5 14.5 15.8 18.4 12.2C18.4 15.5 20.1 17.6 20.1 17.6C20.1 17.6 20.2 10.6 23.5 5.5Z"
      fill="url(#dwFlameOuter)"
    />
    {/* Inner glowing amber-gold flame core */}
    <path
      d="M24 17.5C24 17.5 28.2 21.5 28.2 26.2C28.2 27.5 27.7 28.6 27.7 28.6C27.7 28.6 30.2 26.6 30.2 23.8C31.8 26.5 31.8 30.2 30.2 33C28.8 35.4 26.6 36.8 24 37C21.2 36.8 18.8 35 17.8 32.2C16.8 29.2 17.8 25.4 20.2 23C20.2 25.1 21.3 26.5 21.3 26.5C21.3 26.5 21.6 21.4 24 17.5Z"
      fill="url(#dwFlameCore)"
    />
    <ellipse cx="24" cy="32.5" rx="3.5" ry="3.2" fill="#FFFBEB" />
    {/* Floating ember sparks */}
    <circle cx="33" cy="10" r="1.4" fill="#06B6D4" />
    <circle cx="15" cy="12" r="1.2" fill="#F59E0B" />
  </svg>
);

export const MiniGamesPadEmblem: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 56 56"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`select-none ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="mgFlame" x1="28" y1="4" x2="28" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#22D3EE" />
        <stop offset="55%" stopColor="#0891B2" />
        <stop offset="100%" stopColor="#0F766E" />
      </linearGradient>
      <linearGradient id="mgPad" x1="10" y1="19" x2="46" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0F172A" />
        <stop offset="100%" stopColor="#1E293B" />
      </linearGradient>
    </defs>
    {/* Shield flame backdrop */}
    <path
      d="M28 5C28 5 35 12 35 19.5C35 21.5 34.2 23 34.2 23C34.2 23 39 19 39.8 14C44.5 19.5 46 26.5 44 33.5C41.5 42 35 48.5 28 51C21 48.5 14.5 42 12 33.5C10 26.5 11.5 19.5 16.2 14C17 19 21.8 23 21.8 23C21.8 23 21 21.5 21 19.5C21 12 28 5 28 5Z"
      fill="url(#mgFlame)"
    />
    {/* Glowing lower fire core */}
    <ellipse cx="28" cy="40.5" rx="8.5" ry="6.5" fill="#FBBF24" />
    <ellipse cx="28" cy="41.5" rx="4.5" ry="3.5" fill="#FEF9C3" />
    {/* Sculpted cyan-rimmed controller body */}
    <path
      d="M15.5 21.5C12 21.5 9.2 24.4 8.5 28.4L6.8 37.5C6.2 40.6 8.6 43.2 11.5 42.4C13.8 41.8 15.8 39.4 17.5 36.8H38.5C40.2 39.4 42.2 41.8 44.5 42.4C47.4 43.2 49.8 40.6 49.2 37.5L47.5 28.4C46.8 24.4 44 21.5 40.5 21.5H15.5Z"
      fill="url(#mgPad)"
      stroke="#38BDF8"
      strokeWidth="2"
    />
    {/* D-pad */}
    <path d="M16 26.5H18.5V29H21V31.5H18.5V34H16V31.5H13.5V29H16V26.5Z" fill="#38BDF8" />
    {/* ABXY buttons */}
    <circle cx="38.5" cy="26.8" r="1.7" fill="#22D3EE" />
    <circle cx="42" cy="30.2" r="1.7" fill="#F59E0B" />
    <circle cx="35" cy="30.2" r="1.7" fill="#34D399" />
    <circle cx="38.5" cy="33.5" r="1.7" fill="#FB7185" />
    {/* Twin thumbsticks & center power core */}
    <circle cx="22.5" cy="34.2" r="3" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.5" />
    <circle cx="33.5" cy="34.2" r="3" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.5" />
    <circle cx="28" cy="26.5" r="2.1" fill="#FEF08A" />
  </svg>
);

export const JackpotWheelPadEmblem: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 56 56"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`select-none ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="jwRim" x1="12" y1="8" x2="44" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#06B6D4" />
        <stop offset="100%" stopColor="#0D9488" />
      </linearGradient>
      <linearGradient id="jwPad" x1="10" y1="26" x2="46" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0E7490" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>
    </defs>
    {/* Cyan & gold flame swoosh */}
    <path
      d="M42 12C45.5 15.5 47.5 21 46 27C44.5 22 41.5 19.5 41.5 19.5C41.5 19.5 43.5 15.5 42 12Z"
      fill="#22D3EE"
    />
    {/* Segmented Prize Wheel behind controller */}
    <circle cx="28" cy="22.5" r="15.5" fill="white" stroke="url(#jwRim)" strokeWidth="2.8" />
    <path d="M28 22.5L28 8A14.5 14.5 0 0 1 40.5 15.2Z" fill="#06B6D4" />
    <path d="M28 22.5L40.5 15.2A14.5 14.5 0 0 1 40.5 29.8Z" fill="#FEF08A" />
    <path d="M28 22.5L15.5 15.2A14.5 14.5 0 0 1 28 8Z" fill="#0D9488" />
    <path d="M28 22.5L15.5 29.8A14.5 14.5 0 0 1 15.5 15.2Z" fill="#CCFBF1" />
    <circle cx="28" cy="22.5" r="4.2" fill="#F59E0B" stroke="white" strokeWidth="1.5" />
    {/* Wheel pointer pin */}
    <path d="M28 4C30.2 4 32 5.7 32 7.8C32 9.8 28 13.5 28 13.5C28 13.5 24 9.8 24 7.8C24 5.7 25.8 4 28 4Z" fill="#F59E0B" stroke="white" strokeWidth="1.2" />
    {/* Floating BDT coins */}
    <circle cx="11" cy="14" r="5" fill="#FBBF24" stroke="#F59E0B" strokeWidth="1.4" />
    <text x="11" y="16.2" textAnchor="middle" fill="#78350F" fontSize="6.5" fontWeight="900">৳</text>
    <circle cx="46" cy="30" r="5" fill="#FBBF24" stroke="#F59E0B" strokeWidth="1.4" />
    <text x="46" y="32.2" textAnchor="middle" fill="#78350F" fontSize="6.5" fontWeight="900">৳</text>
    <circle cx="12" cy="43" r="5.5" fill="#FDE047" stroke="#D97706" strokeWidth="1.4" />
    <text x="12" y="45.3" textAnchor="middle" fill="#78350F" fontSize="7" fontWeight="900">৳</text>
    {/* Foreground cyan-trimmed Gamepad */}
    <path
      d="M18 28.5C15 28.5 12.6 31 12 34.4L10.6 42.2C10.1 44.9 12.1 47.1 14.6 46.4C16.6 45.9 18.2 43.8 19.6 41.6H36.4C37.8 43.8 39.4 45.9 41.4 46.4C43.9 47.1 45.9 44.9 45.4 42.2L44 34.4C43.4 31 41 28.5 38 28.5H18Z"
      fill="url(#jwPad)"
      stroke="#22D3EE"
      strokeWidth="1.8"
    />
    <path d="M18.2 32.8H20.2V34.8H22.2V36.8H20.2V38.8H18.2V36.8H16.2V34.8H18.2V32.8Z" fill="#38BDF8" />
    <circle cx="37" cy="33.2" r="1.4" fill="#22D3EE" />
    <circle cx="39.8" cy="35.8" r="1.4" fill="#FBBF24" />
    <circle cx="34.2" cy="35.8" r="1.4" fill="#34D399" />
    <circle cx="37" cy="38.4" r="1.4" fill="#FB7185" />
    <circle cx="23.5" cy="39" r="2.5" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.3" />
    <circle cx="32.5" cy="39" r="2.5" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.3" />
  </svg>
);
