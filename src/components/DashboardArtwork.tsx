import React from 'react';
import catCrash3dImg from '../assets/images/binary_trading_logo_1796890350772.jpg';
import catSlots3dImg from '../assets/images/slots_soft_icon_1796983811222.jpg';
import catWingo3dImg from '../assets/images/gold_trading_logo_1796890351450.jpg';
import heroBgCleanImg from '../assets/images/welcome_hero_studio_1796035978863.jpg';
import wingoSoftImg from '../assets/images/wingo_soft_icon_1796983811612.jpg';
import tileEwiWingoImg from '../assets/images/deshi_wingo_soft_icon_1796983814807.jpg';
import tileEwiK3Img from '../assets/images/deshi_k3_soft_icon_1796983811204.jpg';
import tileEwi5DImg from '../assets/images/deshi_5d_soft_icon_1796983810137.jpg';
import catCasino3dImg from '../assets/images/casino_soft_icon_1796983811493.jpg';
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

const tileWingoImg = wingoSoftImg;
const ludoBoardTileImg = '/assets/aistudio/image_0de7fd21.png';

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
export const TileSlotsImg = catSlots3dImg;
export const TileCasinoImg = catCasino3dImg;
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
    referrerPolicy="no-referrer"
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
    referrerPolicy="no-referrer"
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
    referrerPolicy="no-referrer"
    className={`rounded-2xl object-cover bg-sky-50 shadow-2xs select-none ${className}`}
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
    referrerPolicy="no-referrer"
    className={`rounded-2xl object-cover bg-cyan-50 shadow-2xs select-none ${className}`}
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
    referrerPolicy="no-referrer"
    className={`rounded-2xl object-cover bg-sky-50 shadow-2xs select-none ${className}`}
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
    referrerPolicy="no-referrer"
    className={`rounded-2xl object-cover bg-emerald-50 shadow-2xs select-none ${className}`}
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
    referrerPolicy="no-referrer"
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
    referrerPolicy="no-referrer"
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
    referrerPolicy="no-referrer"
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
    referrerPolicy="no-referrer"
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
    referrerPolicy="no-referrer"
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
    referrerPolicy="no-referrer"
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
    referrerPolicy="no-referrer"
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
  <div
    style={{ width: size, height: size }}
    className={`inline-flex items-center justify-center rounded-2xl overflow-hidden bg-gradient-to-br from-[#F3E8FF] to-[#EDE9FE] border border-white/90 shadow-2xs flex-shrink-0 select-none ${className}`}
  >
    <img
      src={catSlots3dImg}
      alt="Slots"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover block"
      draggable={false}
    />
  </div>
);

export const JackpotWheelPadEmblem: React.FC<IconProps> = ({ className = '', size = 48 }) => (
  <div
    style={{ width: size, height: size }}
    className={`inline-flex items-center justify-center rounded-2xl overflow-hidden bg-gradient-to-br from-[#FFE4EA] to-[#FFF1F2] border border-white/90 shadow-2xs flex-shrink-0 select-none ${className}`}
  >
    <img
      src={catCasino3dImg}
      alt="Casino"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover block"
      draggable={false}
    />
  </div>
);
