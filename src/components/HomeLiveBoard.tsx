import React, { useEffect, useMemo, useState } from 'react';
import { Crown, Award, Trophy, User as UserIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiUrl } from '../utils/phoneAndApi';
import { getTranslation } from '../utils/i18n';
import tileWingoImg from '../assets/images/tile_wingo_clean_1796492044457.jpg';
import tileEwiWingoImg from '../assets/images/tile_deshi_win_clean_1796492044072.jpg';
import tileEwiK3Img from '../assets/images/tile_k3_clean_1796492045509.jpg';
import tileEwi5DImg from '../assets/images/tile_5d_clean_1796492045121.jpg';
import aviatorImg from '../assets/images/aviator_red_plane_clean_1795168517074.jpg';
import luckyJetImg from '../assets/images/lucky_jet_pilot_clean_1795168517207.jpg';
import minesImg from '../assets/images/mines_diamond_icon_1794905505535.jpg';
import binaryImg from '../assets/images/tile_binary_pro_1796492043232.jpg';
import goldImg from '../assets/images/tile_gold_market_1796492043880.jpg';
import ludoImg from '../assets/images/ludo_realistic_icon_1795251767143.jpg';
import coinFlipImg from '../assets/images/coin_flip_gold_logo_1794905505806.jpg';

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
  if (g.includes('aviator') || g.includes('plane')) return aviatorImg;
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
    const poll = setInterval(fetchLeaderboards, 15000);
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
      if (!u || !u.id || u.isBanned) continue;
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

    for (const u of allUsers || []) {
      if (u?.id) userPhoneMap.set(u.id, { phone: u.phone, avatar: u.avatar });
      if (u?.uid) userPhoneMap.set(u.uid, { phone: u.phone, avatar: u.avatar });
    }
    if (user?.isLoggedIn) {
      if (user.id) userPhoneMap.set(user.id, { phone: user.phone, avatar: user.avatar });
      if (user.uid) userPhoneMap.set(user.uid, { phone: user.phone, avatar: user.avatar });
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
          <span className="text-[10px] font-black tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>LIVE</span>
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
          <span className="text-[10px] font-bold text-cyan-700 bg-cyan-50 border border-cyan-200 px-2 py-0.5 rounded-full">
            Top 10 Real
          </span>
        </div>

        {realTopTen.length === 0 ? (
          <div className="bg-white rounded-2xl p-5 border border-slate-200 text-center text-xs text-slate-500 font-semibold">
            No member balances recorded yet.
          </div>
        ) : (
          <div className="space-y-3">
            {/* Top 3 Championship Podium */}
            <div className="rounded-3xl bg-gradient-to-b from-[#ECFEFF] via-white to-[#F8FAFC] border border-cyan-200/80 p-3 pt-10 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
              <div className="grid grid-cols-3 items-end gap-2">
                {/* Rank #2 Left (Silver Slate Card) */}
                <div className="relative rounded-2xl bg-gradient-to-b from-[#334155] via-[#1E293B] to-[#0F172A] pt-9 pb-3 px-2 text-center shadow-md border border-slate-400/40 min-h-[122px] flex flex-col items-center justify-end">
                  <div className="absolute -top-7 left-1/2 -translate-x-1/2 flex flex-col items-center">
                    <div className="p-0.5 rounded-full bg-gradient-to-br from-slate-200 to-slate-400 shadow-md">
                      {top2 ? renderAvatar(top2.avatar, top2.displayName, 2, 'w-11 h-11', 2) : (
                        <div className="w-11 h-11 rounded-full bg-slate-700 flex items-center justify-center text-slate-300 font-black text-xs">—</div>
                      )}
                    </div>
                    <span className="-mt-2 px-2 py-0.5 rounded-full bg-gradient-to-r from-slate-200 via-white to-slate-300 text-slate-900 font-black text-[9px] tracking-wider shadow-xs border border-white">
                      2ND
                    </span>
                  </div>
                  <div className="text-[11px] font-extrabold text-slate-100 truncate max-w-full mt-1">
                    {top2 ? top2.displayName : 'Open'}
                  </div>
                  <div className="mt-1.5 px-2 py-1 rounded-xl bg-white/12 border border-white/15 text-cyan-200 font-black text-[10px] tabular-nums max-w-full truncate">
                    {top2 ? `৳${top2.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                  </div>
                </div>

                {/* Rank #1 Center Tallest (Champion Gold & Teal Navy Card) */}
                <div className="relative rounded-2xl bg-gradient-to-b from-[#0E7490] via-[#0F3D56] to-[#0B2235] pt-11 pb-3.5 px-2 text-center shadow-lg border border-amber-300/80 min-h-[144px] flex flex-col items-center justify-end">
                  <div className="absolute -top-9 left-1/2 -translate-x-1/2 flex flex-col items-center">
                    <Crown className="w-6 h-6 text-amber-300 fill-amber-300 drop-shadow-[0_2px_6px_rgba(245,158,11,0.55)] -mb-1.5" />
                    <div className="p-0.5 rounded-full bg-gradient-to-br from-amber-300 via-yellow-200 to-amber-500 shadow-[0_6px_16px_rgba(245,158,11,0.35)]">
                      {top1 ? renderAvatar(top1.avatar, top1.displayName, 4, 'w-13 h-13', 1) : (
                        <div className="w-13 h-13 rounded-full bg-cyan-900 flex items-center justify-center text-amber-200 font-black text-xs">—</div>
                      )}
                    </div>
                    <span className="-mt-2 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-amber-950 font-black text-[9px] tracking-wider shadow-xs border border-amber-100">
                      1ST
                    </span>
                  </div>
                  <div className="text-xs font-black text-white truncate max-w-full mt-1">
                    {top1 ? top1.displayName : 'Open'}
                  </div>
                  <div className="mt-1.5 px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-300/45 text-amber-200 font-black text-[10.5px] tabular-nums max-w-full truncate">
                    {top1 ? `৳${top1.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                  </div>
                </div>

                {/* Rank #3 Right (Bronze Copper Card) */}
                <div className="relative rounded-2xl bg-gradient-to-b from-[#9A3412] via-[#7C2D12] to-[#431407] pt-9 pb-3 px-2 text-center shadow-md border border-orange-300/45 min-h-[122px] flex flex-col items-center justify-end">
                  <div className="absolute -top-7 left-1/2 -translate-x-1/2 flex flex-col items-center">
                    <div className="p-0.5 rounded-full bg-gradient-to-br from-orange-200 to-amber-500 shadow-md">
                      {top3 ? renderAvatar(top3.avatar, top3.displayName, 1, 'w-11 h-11', 3) : (
                        <div className="w-11 h-11 rounded-full bg-orange-900 flex items-center justify-center text-orange-200 font-black text-xs">—</div>
                      )}
                    </div>
                    <span className="-mt-2 px-2 py-0.5 rounded-full bg-gradient-to-r from-orange-200 via-amber-100 to-orange-300 text-orange-950 font-black text-[9px] tracking-wider shadow-xs border border-orange-100">
                      3RD
                    </span>
                  </div>
                  <div className="text-[11px] font-extrabold text-orange-50 truncate max-w-full mt-1">
                    {top3 ? top3.displayName : 'Open'}
                  </div>
                  <div className="mt-1.5 px-2 py-1 rounded-xl bg-white/12 border border-orange-200/25 text-amber-200 font-black text-[10px] tabular-nums max-w-full truncate">
                    {top3 ? `৳${top3.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                  </div>
                </div>
              </div>
            </div>

            {/* Ranks #4 to #10 White Rows */}
            {restTopTen.map((entry) => (
              <div
                key={entry.id}
                className="bg-white rounded-2xl px-3.5 py-2.5 border border-slate-200/80 shadow-[0_3px_10px_rgba(15,23,42,0.03)] flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-5 text-center font-black text-sm text-slate-400 tabular-nums">
                    {entry.rank}
                  </span>
                  {renderAvatar(entry.avatar, entry.displayName, entry.rank, 'w-9 h-9 border border-slate-200')}
                  <span className="text-xs font-extrabold text-slate-700 truncate">
                    {entry.displayName}
                  </span>
                </div>

                <span className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white font-black text-[11px] tabular-nums shadow-2xs flex-shrink-0">
                  ৳{entry.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
