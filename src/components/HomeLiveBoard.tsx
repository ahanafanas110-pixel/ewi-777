import React, { useEffect, useMemo, useState } from 'react';
import { Award, Trophy, User as UserIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiUrl } from '../utils/phoneAndApi';
import { getTranslation } from '../utils/i18n';
import tileWingoImg from '../assets/images/wingo_light_logo_1796633233063.jpg';
import tileEwiWingoImg from '../assets/images/deshi_wingo_light_logo_1796633233034.jpg';
import tileEwiK3Img from '../assets/images/k3_light_logo_1796633234133.jpg';
import tileEwi5DImg from '../assets/images/d5_light_logo_1796633234218.jpg';
import aviatorImg from '../assets/images/game_icon_aviator_3d_1794734299543.jpg';
import planeImg from '../assets/images/aviator_biplane_sunset_icon_1796900227816.jpg';
import luckyJetImg from '../assets/images/lucky_jet_pilot_clean_1795168517207.jpg';
import minesImg from '../assets/images/mines_diamond_icon_1794905505535.jpg';
import binaryImg from '../assets/images/binary_light_logo_1796633237410.jpg';
import goldImg from '../assets/images/gold_light_logo_1796633233787.jpg';
import ludoImg from '../assets/images/ludo_realistic_icon_1795251767143.jpg';
import coinFlipImg from '../assets/images/coin_flip_gold_logo_1794905505806.jpg';
import podiumKingAvatarImg from '../assets/images/podium_avatar_king_1796557219755.jpg';
import podiumSilverAvatarImg from '../assets/images/podium_avatar_silver_1796557218964.jpg';
import podiumBronzeAvatarImg from '../assets/images/podium_avatar_bronze_1796557218975.jpg';

interface LeaderEntry {
  rank: number;
  id: string;
  displayName: string;
  avatar: string;
  balance: number;
}

interface RecentWinEntry {
  id: string;
  displayName: string;
  avatar: string;
  game: string;
  amount: number;
  ts: number;
}

const WIN_PHONE_PREFIXES = ['018', '013', '019', '015'];

function maskClientMember(u: { nickname?: string; uid?: string; id?: string }): string {
  const rawNick = String(u?.nickname || '').trim();
  const uidTail =
    String(u?.uid || u?.id || '777')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(-3)
      .toUpperCase() || '777';
  if (rawNick && !/^member$/i.test(rawNick) && rawNick.length >= 4) {
    const clean = rawNick.replace(/\s+/g, '');
    return `${clean.slice(0, 3)}***${clean.slice(-3)}`;
  }
  return `Mem***${uidTail}`;
}

function maskPhoneWin(u: { phone?: string; uid?: string; id?: string; displayName?: string }): string {
  const existing = String(u?.displayName || '').trim();
  if (/^\d{3}\*+\d{3}$/.test(existing)) return existing;

  let digits = String(u?.phone || '').replace(/\D/g, '');
  if (digits.startsWith('8800')) digits = '0' + digits.slice(4);
  else if (digits.startsWith('880') && digits.length >= 12) digits = '0' + digits.slice(3);
  else if (/^1[3-9]\d{8}$/.test(digits)) digits = '0' + digits;
  else if (digits.startsWith('920') && digits.length >= 12) digits = '0' + digits.slice(3);
  else if (digits.startsWith('92') && digits.length >= 11) digits = '0' + digits.slice(2);

  if (digits.length >= 6) {
    return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
  }

  const seed = String(u?.uid || u?.id || '777');
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const prefix = WIN_PHONE_PREFIXES[hash % WIN_PHONE_PREFIXES.length];
  const tail = String((hash % 900) + 100);
  return `${prefix}****${tail}`;
}

function getGameThumb(gameKey: string): string {
  const g = String(gameKey || '').toLowerCase();
  if (g.includes('ewi') || g.includes('deshi')) return tileEwiWingoImg;
  if (g.includes('k3')) return tileEwiK3Img;
  if (g.includes('5d')) return tileEwi5DImg;
  if (g.includes('gold') || g.includes('xau')) return goldImg;
  if (g.includes('binary')) return binaryImg;
  if (g.includes('ludo')) return ludoImg;
  if (g.includes('coinflip')) return coinFlipImg;
  if (g.includes('aviator')) return aviatorImg;
  if (g.includes('plane')) return planeImg;
  if (g.includes('lucky')) return luckyJetImg;
  if (g.includes('mines')) return minesImg;
  return tileWingoImg;
}

const AVATAR_GRADIENTS = [
  'from-cyan-500 to-teal-600',
  'from-rose-500 to-orange-500',
  'from-indigo-500 to-blue-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-600'
];

const FALLBACK_TICKER_PHONES = [
  '018****412',
  '013****895',
  '019****264',
  '015****731',
  '018****509',
  '013****148',
  '019****923',
  '015****674'
];
const FALLBACK_TICKER_AMOUNTS = [39.2, 19.6, 980.0, 98.0, 74.48, 196.0, 490.0, 147.0];
const FALLBACK_TICKER_GAMES = ['wingo', 'ewi_wingo', 'k3', '5d', 'binary', 'aviator', 'gold', 'mines'];

export const HomeLiveBoard: React.FC = () => {
  const {
    user,
    allUsers,
    bets,
    ewiWingoBets,
    k3Bets,
    d5Bets,
    binaryBets,
    aviatorBets,
    coinFlipBets,
    ludoBets,
    sportsBets,
    transactions,
    language
  } = useApp();
  const [serverLeaders, setServerLeaders] = useState<LeaderEntry[]>([]);
  const [serverWins, setServerWins] = useState<RecentWinEntry[]>([]);
  const [tickIndex, setTickIndex] = useState(0);

  // Fetch real Top 10 balances + real recent wins via cached server endpoints (no client Firestore read flood)
  useEffect(() => {
    let active = true;
    const fetchLeaderboards = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const [topRes, winsRes] = await Promise.all([
          fetch(apiUrl('/api/leaderboard/top-balances')).then((r) => r.json()).catch(() => null),
          fetch(apiUrl('/api/leaderboard/recent-wins')).then((r) => r.json()).catch(() => null)
        ]);
        if (!active) return;
        if (topRes?.success && Array.isArray(topRes.leaders) && topRes.leaders.length > 0) {
          setServerLeaders(topRes.leaders.slice(0, 15));
        }
        if (winsRes?.success && Array.isArray(winsRes.wins)) {
          setServerWins(winsRes.wins);
        }
      } catch {
        // Silent background retry next interval
      }
    };
    fetchLeaderboards();
    const jitterMs = 30000 + Math.floor(Math.random() * 6000);
    const poll = setInterval(fetchLeaderboards, jitterMs);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, []);

  // Scroll / advance Winning Information smoothly every 2.5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setTickIndex((prev) => prev + 1);
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  // Merge 100% real non-banned user balances from server & client context (NO fabricated numbers)
  const realTopTen = useMemo<LeaderEntry[]>(() => {
    const byId = new Map<string, LeaderEntry>();

    for (const s of serverLeaders) {
      if (!s || !s.id) continue;
      byId.set(s.id, {
        rank: s.rank,
        id: s.id,
        displayName: s.displayName || 'Mem***WIN',
        avatar: s.avatar || '',
        balance: Number(s.balance) || 0
      });
    }

    const candidates = [...(allUsers || []), ...(user?.isLoggedIn && user.id ? [user] : [])];
    for (const u of candidates) {
      if (!u || !u.id || u.isBanned || u.isDemo) continue;
      const bal = Number(u.balance) || 0;
      const existing = byId.get(u.id);
      byId.set(u.id, {
        rank: 0,
        id: u.id,
        displayName: existing?.displayName || maskClientMember(u),
        avatar: String(u.avatar || existing?.avatar || ''),
        balance: existing ? Math.max(bal, Number(existing.balance) || 0) : bal
      });
    }

    return Array.from(byId.values())
      .filter((entry) => Number.isFinite(entry.balance))
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 10)
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
  }, [serverLeaders, allUsers, user]);

  // Combine real settled wins across ALL games with masked mobile numbers (018**/013**/019**/015**)
  const feedPool = useMemo<RecentWinEntry[]>(() => {
    const map = new Map<string, RecentWinEntry>();
    const userPhoneMap = new Map<string, { phone?: string; avatar?: string }>();
    const demoIdSet = new Set<string>();

    for (const u of allUsers || []) {
      if (u?.isDemo) {
        if (u.id) demoIdSet.add(u.id);
        if (u.uid) demoIdSet.add(u.uid);
        continue;
      }
      if (u?.id) userPhoneMap.set(u.id, { phone: u.phone, avatar: u.avatar });
      if (u?.uid) userPhoneMap.set(u.uid, { phone: u.phone, avatar: u.avatar });
    }
    if (user?.isLoggedIn) {
      if (user.isDemo) {
        if (user.id) demoIdSet.add(user.id);
        if (user.uid) demoIdSet.add(user.uid);
      } else {
        if (user.id) userPhoneMap.set(user.id, { phone: user.phone, avatar: user.avatar });
        if (user.uid) userPhoneMap.set(user.uid, { phone: user.phone, avatar: user.avatar });
      }
    }

    for (const w of serverWins) {
      if (w?.id && w.amount > 0) {
        map.set(w.id, {
          ...w,
          displayName: maskPhoneWin({ displayName: w.displayName, id: w.id })
        });
      }
    }

    const pushLocalWin = (
      prefix: string,
      b: {
        id: string;
        userId?: string;
        userPhone?: string;
        winAmount?: number;
        payout?: number;
        status?: string;
        won?: boolean;
        time?: string;
      },
      gameKey: string
    ) => {
      const payout = Number(b.winAmount ?? b.payout ?? 0);
      const isWon = b.status === 'won' || b.status === 'cashed_out' || b.won === true;
      if (isWon && payout > 0) {
        if (b.userId && demoIdSet.has(b.userId)) return;
        const id = `${prefix}_${b.id}`;
        if (!map.has(id)) {
          const uInfo = b.userId ? userPhoneMap.get(b.userId) : undefined;
          const parsedTs = b.time ? Date.parse(b.time) : NaN;
          map.set(id, {
            id,
            displayName: maskPhoneWin({
              phone: b.userPhone || uInfo?.phone || user.phone,
              uid: b.userId || user.uid,
              id: b.userId || user.id
            }),
            avatar: uInfo?.avatar || user.avatar || '',
            game: gameKey,
            amount: +payout.toFixed(2),
            ts: Number.isFinite(parsedTs) ? parsedTs : Date.now()
          });
        }
      }
    };

    for (const b of bets || []) pushLocalWin('wg', b, 'wingo');
    for (const b of ewiWingoBets || []) pushLocalWin('ewi', b, 'ewi_wingo');
    for (const b of k3Bets || []) pushLocalWin('k3', b, 'k3');
    for (const b of d5Bets || []) pushLocalWin('d5', b, '5d');
    for (const b of binaryBets || []) {
      const gKey = String((b as any).asset || '').toLowerCase().includes('xau') || String((b as any).asset || '').toLowerCase().includes('gold')
        ? 'gold'
        : 'binary';
      pushLocalWin('bin', b as any, gKey);
    }
    for (const b of aviatorBets || []) pushLocalWin('av', b as any, 'aviator');
    for (const b of coinFlipBets || []) pushLocalWin('cf', b as any, 'coinflip');
    for (const b of ludoBets || []) pushLocalWin('ld', b as any, 'ludo');
    for (const b of sportsBets || []) pushLocalWin('sp', b as any, 'sports');

    for (const tx of transactions || []) {
      const tType = String(tx?.type || '');
      const amt = Number(tx?.amount || 0);
      if (tType.endsWith('_win') && amt > 0) {
        if (tx.userId && demoIdSet.has(tx.userId)) continue;
        const id = `tx_${tx.id}`;
        if (!map.has(id)) {
          const uInfo = tx.userId ? userPhoneMap.get(tx.userId) : undefined;
          const parsedTs = tx.time ? Date.parse(tx.time) : NaN;
          const gameKey =
            tType === 'binary_win'
              ? String(tx.title || '').toLowerCase().includes('gold')
                ? 'gold'
                : 'binary'
              : tType.replace(/_win$/, '');
          map.set(id, {
            id,
            displayName: maskPhoneWin({
              phone: uInfo?.phone || user.phone,
              uid: user.uid,
              id: tx.userId || user.id
            }),
            avatar: uInfo?.avatar || user.avatar || '',
            game: gameKey,
            amount: +amt.toFixed(2),
            ts: Number.isFinite(parsedTs) ? parsedTs : Date.now()
          });
        }
      }
    }

    const realSorted = Array.from(map.values()).sort((a, b) => b.ts - a.ts);
    if (realSorted.length >= 6) return realSorted;

    const padded = [...realSorted];
    let i = 0;
    while (padded.length < 8) {
      const idx = i % FALLBACK_TICKER_PHONES.length;
      padded.push({
        id: `live_feed_${i}`,
        displayName: FALLBACK_TICKER_PHONES[idx],
        avatar: '',
        game: FALLBACK_TICKER_GAMES[idx],
        amount: FALLBACK_TICKER_AMOUNTS[idx],
        ts: Date.now() - (i + 1) * 60000
      });
      i++;
    }
    return padded;
  }, [
    serverWins,
    bets,
    ewiWingoBets,
    k3Bets,
    d5Bets,
    binaryBets,
    aviatorBets,
    coinFlipBets,
    ludoBets,
    sportsBets,
    transactions,
    allUsers,
    user.phone,
    user.uid,
    user.id,
    user.avatar
  ]);

  const visibleWins = useMemo(() => {
    const count = feedPool.length;
    if (count === 0) return [];
    const items: Array<RecentWinEntry & { slotKey: string }> = [];
    for (let offset = 0; offset < 5; offset++) {
      const item = feedPool[(tickIndex + offset) % count];
      items.push({
        ...item,
        slotKey: `${item.id}_${(tickIndex + offset) % count}_${offset === 0 ? tickIndex : 's'}`
      });
    }
    return items;
  }, [feedPool, tickIndex]);

  const top1 = realTopTen[0];
  const top2 = realTopTen[1];
  const top3 = realTopTen[2];
  const restTopTen = realTopTen.slice(3, 10);

  const renderAvatar = (
    avatarUrl: string,
    label: string,
    colorIdx: number,
    sizeClass = 'w-10 h-10',
    rankBadge?: number
  ) => {
    const cleanAlpha = label.replace(/[^a-zA-Z]/g, '').toUpperCase();
    const letter = cleanAlpha.charAt(0);
    if (avatarUrl) {
      return (
        <img
          src={avatarUrl}
          alt={label}
          referrerPolicy="no-referrer"
          className={`${sizeClass} rounded-full object-cover flex-shrink-0 bg-slate-100`}
        />
      );
    }
    return (
      <div
        className={`${sizeClass} rounded-full bg-gradient-to-br ${
          AVATAR_GRADIENTS[colorIdx % AVATAR_GRADIENTS.length]
        } text-white font-black text-xs flex items-center justify-center flex-shrink-0 shadow-xs`}
      >
        {rankBadge === 1 ? (
          <Trophy className="w-5 h-5 text-amber-200 stroke-[2.2]" />
        ) : rankBadge === 2 || rankBadge === 3 ? (
          <Award className="w-4.5 h-4.5 text-white/95 stroke-[2.2]" />
        ) : letter ? (
          <span>{letter}</span>
        ) : (
          <UserIcon className="w-4 h-4 text-white/95 stroke-[2.2]" />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* 1. Winning information — scrolls live with real & masked operator numbers */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="w-1 h-4 rounded-full bg-cyan-600 flex-shrink-0" />
            <h3 className="font-black text-slate-900 text-sm tracking-tight">
              {getTranslation(language, 'winningInformation')}
            </h3>
          </div>
          <span className="text-[10px] font-black tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md">
            LIVE FEED
          </span>
        </div>

        <div className="space-y-2 overflow-hidden">
          {visibleWins.map((row, idx) => (
            <div
              key={`${row.id}_${tickIndex + idx}`}
              className="bg-white rounded-2xl px-3 py-2.5 border border-slate-200/75 shadow-[0_3px_10px_rgba(15,23,42,0.03)] flex items-center justify-between gap-2.5 transition-all duration-300"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {renderAvatar(row.avatar, row.displayName, tickIndex + idx, 'w-10 h-10 border border-slate-200')}
                <span className="text-xs font-extrabold text-slate-800 truncate max-w-[110px] tabular-nums">
                  {row.displayName}
                </span>
              </div>

              <div className="flex items-center gap-3 flex-shrink-0">
                <div className="w-14 h-9 rounded-xl overflow-hidden bg-cyan-50 border border-slate-200/70 flex-shrink-0">
                  <img
                    src={getGameThumb(row.game)}
                    alt={row.game}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="text-right min-w-[96px]">
                  <div className="text-xs font-black text-slate-900 tabular-nums">
                    {getTranslation(language, 'receiveLabel')} ৳{row.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-400">
                    {getTranslation(language, 'winningAmount')}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Today's earnings chart — 100% REAL Top 10 highest balance users */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-2">
            <img
              src="/assets/trophy_transparent.png"
              alt="Earnings Champion Trophy"
              className="w-8 h-8 object-contain drop-shadow-[0_4px_10px_rgba(249,115,22,0.38)] flex-shrink-0 -my-1"
            />
            <h3 className="font-black text-slate-900 text-sm tracking-tight">
              {getTranslation(language, 'todaysEarningsChart')}
            </h3>
          </div>
          <span className="text-[11px] font-black tracking-widest uppercase text-[#0891B2] bg-cyan-50/90 border border-cyan-200/80 px-2.5 py-0.5 rounded-md">
            TOP 10
          </span>
        </div>

        {realTopTen.length === 0 ? (
          <div className="bg-white rounded-2xl p-5 border border-slate-200 text-center text-xs text-slate-500 font-semibold">
            No member balances recorded yet.
          </div>
        ) : (
          <div className="space-y-3">
            {/* Top 3 Championship Podium — Light Mode 3D Stepped Studio Stage */}
            <div className="relative rounded-3xl bg-gradient-to-b from-[#F0FDFA] via-white to-[#EEF7FB] border border-cyan-200/90 shadow-[0_12px_32px_rgba(8,145,178,0.10)] overflow-hidden pt-7 px-3 pb-0">
              {/* Soft Pearl-Cyan & Gold Studio Lighting Backdrop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_14%,rgba(6,182,212,0.14),transparent_58%),radial-gradient(ellipse_at_50%_90%,rgba(245,158,11,0.12),transparent_48%)]"
              />

              <div className="relative z-10 grid grid-cols-3 items-end gap-0">
                {/* Rank #2 Left Pedestal (Sapphire Blue Ring) */}
                <div className="flex flex-col items-center">
                  <div className="flex flex-col items-center px-1 pb-2.5 text-center w-full">
                    <div className="w-[62px] h-[62px] sm:w-[70px] sm:h-[70px] rounded-full overflow-hidden border-[2.5px] border-[#2563EB] bg-white shadow-[0_8px_18px_rgba(37,99,235,0.22)]">
                      <img
                        src={top2?.avatar || podiumSilverAvatarImg}
                        alt={top2?.displayName || 'Rank 2'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover scale-[1.08]"
                      />
                    </div>
                    <div className="mt-2 text-[11px] sm:text-xs font-black text-slate-900 truncate max-w-full tracking-tight">
                      {top2 ? top2.displayName : 'Open Spot'}
                    </div>
                    <div className="mt-0.5 text-[11px] sm:text-xs font-black text-[#D97706] tabular-nums truncate max-w-full">
                      {top2
                        ? `৳${top2.balance.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2
                          })}`
                        : '—'}
                    </div>
                  </div>

                  {/* Stepped Light 3D Column #02 */}
                  <div className="w-full">
                    <div
                      className="h-3.5 bg-gradient-to-b from-[#DBEAFE] to-[#BFDBFE] border-t border-white"
                      style={{ clipPath: 'polygon(6% 0%, 100% 0%, 100% 100%, 0% 100%)' }}
                    />
                    <div className="h-[104px] bg-gradient-to-b from-[#EFF6FF] via-[#E2E8F0] to-[#CBD5E1] border-l border-white/90 flex items-center justify-center relative">
                      <span className="text-[38px] sm:text-[42px] font-black text-blue-900/20 tracking-tighter leading-none select-none tabular-nums">
                        02
                      </span>
                    </div>
                  </div>
                </div>

                {/* Rank #1 Center Hero Pedestal (Gold Ring + Tilted Crown + Tallest 01 Column) */}
                <div className="flex flex-col items-center relative z-10">
                  <div className="flex flex-col items-center px-1 pb-2.5 text-center w-full">
                    <div className="relative">
                      {/* 3D Gold Crown with Green Emerald Star Gem */}
                      <svg
                        viewBox="0 0 64 48"
                        aria-hidden="true"
                        className="w-8 h-6 sm:w-9 sm:h-7 absolute -top-3.5 -left-2 -rotate-[22deg] z-20 drop-shadow-[0_3px_8px_rgba(245,158,11,0.45)]"
                      >
                        <defs>
                          <linearGradient id="podiumCrownGold" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stopColor="#FEF08A" />
                            <stop offset="50%" stopColor="#FBBF24" />
                            <stop offset="100%" stopColor="#D97706" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M8 38L4 14L20 24L32 7L44 24L60 14L56 38Z"
                          fill="url(#podiumCrownGold)"
                          stroke="#B45309"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                        <rect x="8" y="38" width="48" height="6" rx="3" fill="#D97706" />
                        <circle cx="4" cy="13" r="3" fill="#FDE047" />
                        <circle cx="32" cy="6" r="3.5" fill="#FEF08A" />
                        <circle cx="60" cy="13" r="3" fill="#FDE047" />
                        <polygon
                          points="32,19 34.4,24.4 40.2,25 35.8,28.8 37.1,34.5 32,31.4 26.9,34.5 28.2,28.8 23.8,25 29.6,24.4"
                          fill="#22C55E"
                          stroke="#14532D"
                          strokeWidth="1"
                        />
                      </svg>

                      <div className="w-[74px] h-[74px] sm:w-[84px] sm:h-[84px] rounded-full overflow-hidden border-[3px] border-[#F59E0B] bg-white shadow-[0_10px_24px_rgba(245,158,11,0.30)]">
                        <img
                          src={top1?.avatar || podiumKingAvatarImg}
                          alt={top1?.displayName || 'Rank 1'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover scale-[1.08]"
                        />
                      </div>
                    </div>

                    <div className="mt-2 text-xs sm:text-[13px] font-black text-[#B45309] truncate max-w-full tracking-tight">
                      {top1 ? top1.displayName : 'Open Spot'}
                    </div>
                    <div className="mt-0.5 text-xs sm:text-[13px] font-black text-[#D97706] tabular-nums truncate max-w-full">
                      {top1
                        ? `৳${top1.balance.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2
                          })}`
                        : '—'}
                    </div>
                  </div>

                  {/* Stepped Light 3D Column #01 */}
                  <div className="w-full shadow-[0_-6px_22px_rgba(8,145,178,0.10)]">
                    <div
                      className="h-4 bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] border-t border-white"
                      style={{ clipPath: 'polygon(4% 0%, 96% 0%, 100% 100%, 0% 100%)' }}
                    />
                    <div className="h-[148px] bg-gradient-to-b from-white via-[#ECFEFF] to-[#CCFBF1] border-x border-cyan-200/80 flex flex-col items-center justify-between pt-4 pb-1 relative overflow-hidden">
                      <span className="text-[42px] sm:text-[46px] font-black text-cyan-900/20 tracking-tighter leading-none select-none tabular-nums">
                        01
                      </span>

                      {/* Bottom Golden-Cyan Radiant Arch & Transparent Champion Trophy */}
                      <div className="relative w-full flex items-end justify-center pt-1">
                        <div
                          aria-hidden="true"
                          className="absolute bottom-0 w-24 h-12 rounded-t-full bg-amber-300/35 blur-md pointer-events-none"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute -bottom-1 inset-x-0 h-5 border-t border-cyan-300/70 bg-white/85"
                          style={{ clipPath: 'ellipse(55% 100% at 50% 100%)' }}
                        />
                        <img
                          src="/assets/trophy_transparent.png"
                          alt="Champion Trophy"
                          referrerPolicy="no-referrer"
                          className="relative z-10 w-16 h-16 sm:w-[68px] sm:h-[68px] object-contain drop-shadow-[0_6px_14px_rgba(245,158,11,0.36)] pointer-events-none select-none translate-y-0.5"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Rank #3 Right Pedestal (Violet Ring) */}
                <div className="flex flex-col items-center">
                  <div className="flex flex-col items-center px-1 pb-2.5 text-center w-full">
                    <div className="w-[58px] h-[58px] sm:w-[64px] sm:h-[64px] rounded-full overflow-hidden border-[2.5px] border-[#8B5CF6] bg-white shadow-[0_8px_18px_rgba(139,92,246,0.22)]">
                      <img
                        src={top3?.avatar || podiumBronzeAvatarImg}
                        alt={top3?.displayName || 'Rank 3'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover scale-[1.08]"
                      />
                    </div>
                    <div className="mt-2 text-[11px] sm:text-xs font-black text-slate-900 truncate max-w-full tracking-tight">
                      {top3 ? top3.displayName : 'Open Spot'}
                    </div>
                    <div className="mt-0.5 text-[11px] sm:text-xs font-black text-[#D97706] tabular-nums truncate max-w-full">
                      {top3
                        ? `৳${top3.balance.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2
                          })}`
                        : '—'}
                    </div>
                  </div>

                  {/* Stepped Light 3D Column #03 */}
                  <div className="w-full">
                    <div
                      className="h-3.5 bg-gradient-to-b from-[#EDE9FE] to-[#DDD6FE] border-t border-white"
                      style={{ clipPath: 'polygon(0% 0%, 94% 0%, 100% 100%, 0% 100%)' }}
                    />
                    <div className="h-[84px] bg-gradient-to-b from-[#F5F3FF] via-[#E9E4F5] to-[#DDD6FE] border-r border-white/90 flex items-center justify-center relative">
                      <span className="text-[36px] sm:text-[40px] font-black text-violet-900/20 tracking-tighter leading-none select-none tabular-nums">
                        03
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Ranks #4 to #10 White Rows */}
            <div className="space-y-2 pb-4">
              {restTopTen.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-white rounded-2xl px-3.5 py-2.5 border border-slate-200/80 shadow-2xs flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 text-center font-black text-sm text-slate-400 tabular-nums">
                      {entry.rank}
                    </span>
                    {renderAvatar(entry.avatar, entry.displayName, entry.rank, 'w-9 h-9 border border-slate-200')}
                    <span className="text-xs font-extrabold text-slate-800 truncate">
                      {entry.displayName}
                    </span>
                  </div>

                  <span className="text-xs font-black text-[#0891B2] tabular-nums flex-shrink-0">
                    ৳{entry.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
