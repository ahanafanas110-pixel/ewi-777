import React from 'react';
import catCrash3dImg from '../assets/images/binary_light_logo_1796633237410.jpg';
import catSlots3dImg from '../assets/images/aviator_red_plane_clean_1795168517074.jpg';
import catWingo3dImg from '../assets/images/gold_light_logo_1796633233787.jpg';
import catCasino3dImg from '../assets/images/ludo_realistic_icon_1795251767143.jpg';
import heroBgCleanImg from '../assets/images/welcome_hero_studio_1796035978863.jpg';
import tileWingoImg from '../assets/images/wingo_light_logo_1796633233063.jpg';
import tileEwiWingoImg from '../assets/images/deshi_wingo_light_logo_1796633233034.jpg';
import tileEwiK3Img from '../assets/images/k3_light_logo_1796633234133.jpg';
import tileEwi5DImg from '../assets/images/d5_light_logo_1796633234218.jpg';
import minesTileImg from '../assets/images/mines_diamond_icon_1794905505535.jpg';
import coinFlipTileImg from '../assets/images/coin_flip_gold_logo_1794905505806.jpg';
import ludoBoardTileImg from '../assets/images/ludo_realistic_icon_1795251767143.jpg';
import aviatorPlaneTileImg from '../assets/images/aviator_red_plane_clean_1795168517074.jpg';
import luckyJetTileImg from '../assets/images/lucky_jet_pilot_clean_1795168517207.jpg';
import binaryTradingTileImg from '../assets/images/binary_light_logo_1796633237410.jpg';
import goldTradingTileImg from '../assets/images/gold_light_logo_1796633233787.jpg';
import planeCrashLogoImg from '../assets/images/game_icon_aviator_3d_1794734299543.jpg';
import caishenPosterImg from '../assets/images/caishen_fishing_poster_1796207544667.jpg';
import superAcePosterImg from '../assets/images/super_ace_poster_1796207544916.jpg';
import pubg1minPosterImg from '../assets/images/pubg_1min_poster_1796207546171.jpg';
import chickenRoad2PosterImg from '../assets/images/chicken_road_2_poster_1796207546548.jpg';
import casinoRouletteTileImg from '../assets/images/ludo_realistic_icon_1795251767143.jpg';

export const CatCrash3dImg = catCrash3dImg;
export const CatSlots3dImg = catSlots3dImg;
export const CatWingo3dImg = catWingo3dImg;
export const CatCasino3dImg = catCasino3dImg;
export const HeroBgCleanImg = heroBgCleanImg;
export const TileWingoImg = tileWingoImg;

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
  if (key.includes('sports') || key.includes('casino')) return casinoRouletteTileImg;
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
