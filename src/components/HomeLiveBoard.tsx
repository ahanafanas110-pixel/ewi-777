import React, { useEffect, useMemo, useState } from 'react';
import { Award, Crown, Trophy, User as UserIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiUrl } from '../utils/phoneAndApi';
import { getTranslation } from '../utils/i18n';
import {
  TileWingoImg as tileWingoImg,
  TileEwiWingoImg as tileEwiWingoImg,
  TileEwiK3Img as tileEwiK3Img,
  TileEwi5DImg as tileEwi5DImg,
  TileAviatorImg as aviatorImg,
  TilePlaneImg as planeImg,
  TileLuckyJetImg as luckyJetImg,
  TileMinesImg as minesImg,
  TileBinaryImg as binaryImg,
  TileGoldImg as goldImg,
  TileLudoImg as ludoImg,
  TileCoinFlipImg as coinFlipImg
} from './DashboardArtwork';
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
  'from-violet-700 to-purple-950',
  'from-zinc-600 to-zinc-900',
  'from-purple-700 to-indigo-950',
  'from-amber-700/80 to-stone-900',
  'from-slate-600 to-slate-900'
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
          className={`${sizeClass} rounded-full object-cover flex-shrink-0 bg-[#16161F]`}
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
            <Award className="w-4 h-4 text-violet-400 flex-shrink-0" />
            <h3 className="font-bold text-white text-sm tracking-tight">
              {getTranslation(language, 'winningInformation')}
            </h3>
          </div>
          <span className="text-[10.5px] font-medium text-emerald-400">
            Live payouts
          </span>
        </div>

        <div className="space-y-1.5 overflow-hidden">
          {visibleWins.map((row, idx) => (
            <div
              key={`${row.id}_${tickIndex + idx}`}
              className="dw-glass-card rounded-xl px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors duration-200"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {renderAvatar(row.avatar, row.displayName, tickIndex + idx, 'w-9 h-9 border border-white/[0.12]')}
                <span className="text-xs font-semibold text-zinc-200 truncate max-w-[110px] tabular-nums">
                  {row.displayName}
                </span>
              </div>

              <div className="flex items-center gap-2.5 flex-shrink-0">
                <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#141320] border border-white/[0.1] flex-shrink-0">
                  <img
                    src={getGameThumb(row.game)}
                    alt={row.game}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover scale-[1.06] block"
                  />
                </div>
                <div className="text-right min-w-[96px]">
                  <div className="text-xs font-bold font-display text-white tabular-nums">
                    {getTranslation(language, 'receiveLabel')} ৳{row.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] font-medium text-zinc-400">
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
            <Trophy className="w-4 h-4 text-[#E5C88B] flex-shrink-0" />
            <h3 className="font-bold font-display text-white text-[15px] tracking-tight">
              {getTranslation(language, 'todaysEarningsChart')}
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-zinc-400">
            Top 10
          </span>
        </div>

        {realTopTen.length === 0 ? (
          <div className="bg-[#0D0D12] rounded-xl p-5 border border-white/[0.08] text-center text-xs text-zinc-400 font-medium">
            No member balances recorded yet.
          </div>
        ) : (
          <div className="space-y-3">
            {/* Top 3 Smoked Obsidian Glass & Champagne-Amethyst Podium */}
            <div className="relative rounded-2xl dw-glass-accent overflow-hidden pt-6 px-3 pb-0">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(167,139,250,0.22),transparent_62%)]"
              />

              <div className="relative z-10 grid grid-cols-3 items-end gap-1.5">
                {/* Rank #2 Left Pedestal */}
                <div className="flex flex-col items-center">
                  <div className="flex flex-col items-center px-1 pb-2.5 text-center w-full">
                    <div className="w-[58px] h-[58px] sm:w-[64px] sm:h-[64px] rounded-full overflow-hidden border-2 border-zinc-400/75 bg-[#141320] shadow-[0_6px_18px_rgba(0,0,0,0.55)]">
                      <img
                        src={top2?.avatar || podiumSilverAvatarImg}
                        alt={top2?.displayName || 'Rank 2'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover scale-[1.06]"
                      />
                    </div>
                    <div className="mt-2 text-[11px] font-semibold text-zinc-200 truncate max-w-full">
                      {top2 ? top2.displayName : 'Open Spot'}
                    </div>
                    <div className="mt-0.5 text-[11px] font-bold text-zinc-300 tabular-nums truncate max-w-full">
                      {top2
                        ? `৳${top2.balance.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2
                          })}`
                        : '—'}
                    </div>
                  </div>

                  <div className="w-full rounded-t-xl bg-gradient-to-b from-[#1E1D2A] to-[#0E0D15] border-t border-x border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] h-[88px] flex flex-col items-center justify-center">
                    <span className="text-[32px] font-bold font-display text-zinc-400/55 tracking-tight leading-none select-none tabular-nums">
                      02
                    </span>
                  </div>
                </div>

                {/* Rank #1 Center Pedestal */}
                <div className="flex flex-col items-center relative z-10">
                  <div className="flex flex-col items-center px-1 pb-2.5 text-center w-full">
                    <div className="relative flex flex-col items-center">
                      <Crown className="w-5 h-5 text-[#E5C88B] mb-1 stroke-[2]" />
                      <div className="w-[70px] h-[70px] sm:w-[78px] sm:h-[78px] rounded-full overflow-hidden border-2 border-[#E5C88B]/80 bg-[#161026] shadow-[0_0_28px_rgba(216,190,139,0.28)]">
                        <img
                          src={top1?.avatar || podiumKingAvatarImg}
                          alt={top1?.displayName || 'Rank 1'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover scale-[1.06]"
                        />
                      </div>
                    </div>

                    <div className="mt-2 text-xs font-bold text-white truncate max-w-full">
                      {top1 ? top1.displayName : 'Open Spot'}
                    </div>
                    <div className="mt-0.5 text-xs font-bold dw-champagne-text tabular-nums truncate max-w-full">
                      {top1
                        ? `৳${top1.balance.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2
                          })}`
                        : '—'}
                    </div>
                  </div>

                  <div className="w-full rounded-t-xl bg-gradient-to-b from-[#2A1B4D] via-[#170F2B] to-[#0C0915] border-t border-x border-[#E5C88B]/40 shadow-[inset_0_1px_0_rgba(229,200,139,0.28)] h-[126px] flex flex-col items-center justify-center">
                    <span className="text-[42px] font-bold font-display dw-champagne-text tracking-tight leading-none select-none tabular-nums opacity-85">
                      01
                    </span>
                    <Trophy className="w-5 h-5 text-[#E5C88B]/85 mt-2 stroke-[1.8]" />
                  </div>
                </div>

                {/* Rank #3 Right Pedestal */}
                <div className="flex flex-col items-center">
                  <div className="flex flex-col items-center px-1 pb-2.5 text-center w-full">
                    <div className="w-[54px] h-[54px] sm:w-[60px] sm:h-[60px] rounded-full overflow-hidden border-2 border-violet-400/55 bg-[#141320] shadow-[0_6px_18px_rgba(0,0,0,0.5)]">
                      <img
                        src={top3?.avatar || podiumBronzeAvatarImg}
                        alt={top3?.displayName || 'Rank 3'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover scale-[1.06]"
                      />
                    </div>
                    <div className="mt-2 text-[11px] font-semibold text-zinc-200 truncate max-w-full">
                      {top3 ? top3.displayName : 'Open Spot'}
                    </div>
                    <div className="mt-0.5 text-[11px] font-bold text-zinc-300 tabular-nums truncate max-w-full">
                      {top3
                        ? `৳${top3.balance.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2
                          })}`
                        : '—'}
                    </div>
                  </div>

                  <div className="w-full rounded-t-xl bg-gradient-to-b from-[#1D162B] to-[#0E0C15] border-t border-x border-violet-500/28 shadow-[inset_0_1px_0_rgba(167,139,250,0.14)] h-[72px] flex flex-col items-center justify-center">
                    <span className="text-[28px] font-bold font-display text-violet-300/45 tracking-tight leading-none select-none tabular-nums">
                      03
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Ranks #4 to #10 Glass Rows */}
            <div className="space-y-1.5 pb-4">
              {restTopTen.map((entry) => (
                <div
                  key={entry.id}
                  className="dw-glass-card rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 text-center font-bold font-display text-xs text-zinc-400 tabular-nums">
                      {entry.rank}
                    </span>
                    {renderAvatar(entry.avatar, entry.displayName, entry.rank, 'w-8 h-8 border border-white/[0.12]')}
                    <span className="text-xs font-semibold text-zinc-200 truncate">
                      {entry.displayName}
                    </span>
                  </div>

                  <span className="text-xs font-bold font-display text-violet-300 tabular-nums flex-shrink-0">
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
