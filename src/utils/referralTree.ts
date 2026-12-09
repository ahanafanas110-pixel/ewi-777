import { DepositRequest, ReferralMember, User } from '../types';

export interface TeamMemberNode {
  id: string;
  uid: string;
  phone: string;
  nickname: string;
  inviteCode: string;
  registrationDate: string;
  registeredAtFull: string;
  firstDepositAmount: number;
  secondDepositAmount: number;
  thirdDepositAmount: number;
  turnoverAmount: number;
  commission: number;
  depositAmount: number;
  level: 1 | 2 | 3;
  viaName?: string;
}

export interface ThreeLevelTeamSummary {
  level1: TeamMemberNode[];
  level2: TeamMemberNode[];
  level3: TeamMemberNode[];
  allLevels: TeamMemberNode[];
  thisWeekCount: number;
  totalCommission: number;
  yesterdayCommission: number;
  directDeposit: number;
  teamDeposit: number;
}

function parseRegDateMs(dateStr?: string): number {
  const s = String(dateStr || '').trim();
  if (!s) return 0;
  const iso = s.includes('T') ? s : s.replace(' ', 'T');
  const parsed = Date.parse(iso);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  const fallback = Date.parse(s.slice(0, 10));
  return Number.isFinite(fallback) ? fallback : 0;
}

export function formatRegDateTimeFull(rawDate?: string, tzOffsetMinutes = 360): string {
  const s = String(rawDate || '').trim();
  if (!s) {
    return new Date(Date.now() + tzOffsetMinutes * 60000).toISOString().replace('T', ' ').slice(0, 19);
  }
  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}$/.test(s)) {
    return s;
  }
  const ms = parseRegDateMs(s);
  if (ms > 0) {
    // If input had only YYYY-MM-DD without time, preserve date cleanly with 00:00:00
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      return `${s} 00:00:00`;
    }
    return new Date(ms + tzOffsetMinutes * 60000).toISOString().replace('T', ' ').slice(0, 19);
  }
  return s.slice(0, 19);
}

export function buildThreeLevelTeamSummary(
  user: User,
  allUsers: User[],
  referrals: ReferralMember[],
  tzOffsetMinutes = 360,
  depositRequests: DepositRequest[] = []
): ThreeLevelTeamSummary {
  const normalize = (v?: string) => String(v || '').trim().toUpperCase();
  const myCodes = new Set([normalize(user.inviteCode), normalize(user.uid)].filter(Boolean));

  const userByCode = new Map<string, User>();
  allUsers.forEach((u) => {
    const c1 = normalize(u.inviteCode);
    const c2 = normalize(u.uid);
    const c3 = normalize(u.id);
    if (c1) userByCode.set(c1, u);
    if (c2) userByCode.set(c2, u);
    if (c3) userByCode.set(c3, u);
  });

  // Pre-index approved deposits chronologically per userId / userPhone so 1st/2nd/3rd deposits resolve in O(1)
  const depositsByUserKey = new Map<string, Array<{ amount: number; ts: number }>>();
  for (const d of depositRequests || []) {
    if (!d || d.status !== 'approved') continue;
    const amt = Number(d.amount || 0);
    if (amt <= 0) continue;
    const ts = Number(d.createdAtMs || Date.parse(String(d.time || '')) || 0);
    const uidKey = normalize(d.userId);
    const phoneKey = String(d.userPhone || '').replace(/\D/g, '').slice(-10);
    if (uidKey) {
      const arr = depositsByUserKey.get(uidKey) || [];
      arr.push({ amount: amt, ts });
      depositsByUserKey.set(uidKey, arr);
    }
    if (phoneKey) {
      const arr = depositsByUserKey.get(`P:${phoneKey}`) || [];
      arr.push({ amount: amt, ts });
      depositsByUserKey.set(`P:${phoneKey}`, arr);
    }
  }
  depositsByUserKey.forEach((arr) => arr.sort((a, b) => a.ts - b.ts));

  const resolveDepositTiers = (
    matchedUser?: User,
    refRec?: ReferralMember
  ): { first: number; second: number; third: number; total: number } => {
    let first = Number(refRec?.firstDepositAmount ?? matchedUser?.firstDepositAmount ?? 0) || 0;
    let second = Number(refRec?.secondDepositAmount ?? 0) || 0;
    let third = Number(refRec?.thirdDepositAmount ?? 0) || 0;
    const total = Math.max(
      Number(refRec?.depositAmount) || 0,
      Number(matchedUser?.totalDeposited) || 0
    );

    const candidateKeys = [
      normalize(matchedUser?.id),
      normalize(matchedUser?.uid),
      normalize(refRec?.uid),
      matchedUser?.phone ? `P:${String(matchedUser.phone).replace(/\D/g, '').slice(-10)}` : '',
      refRec?.phone ? `P:${String(refRec.phone).replace(/\D/g, '').slice(-10)}` : ''
    ].filter(Boolean);

    for (const k of candidateKeys) {
      const list = depositsByUserKey.get(k);
      if (list && list.length > 0) {
        if (list[0]) first = Math.max(first, list[0].amount);
        if (list[1]) second = Math.max(second, list[1].amount);
        if (list[2]) third = Math.max(third, list[2].amount);
        break;
      }
    }

    if (first === 0 && total > 0) {
      first = total;
    }

    return {
      first: +first.toFixed(2),
      second: +second.toFixed(2),
      third: +third.toFixed(2),
      total: +Math.max(total, first).toFixed(2)
    };
  };

  const seen = new Set<string>(myCodes);
  const l1Map = new Map<string, TeamMemberNode>();
  const l2Map = new Map<string, TeamMemberNode>();
  const l3Map = new Map<string, TeamMemberNode>();

  const upsertIntoMap = (
    targetMap: Map<string, TeamMemberNode>,
    key: string,
    node: TeamMemberNode
  ) => {
    const existing = targetMap.get(key);
    if (!existing) {
      targetMap.set(key, node);
    } else {
      const nextRegFull =
        existing.registeredAtFull && !existing.registeredAtFull.endsWith('00:00:00')
          ? existing.registeredAtFull
          : node.registeredAtFull || existing.registeredAtFull;
      targetMap.set(key, {
        ...existing,
        inviteCode: existing.inviteCode || node.inviteCode,
        nickname: node.nickname && node.nickname !== 'Member' ? node.nickname : existing.nickname,
        phone: node.phone && node.phone !== 'Member' ? node.phone : existing.phone,
        depositAmount: Math.max(existing.depositAmount, node.depositAmount),
        firstDepositAmount: Math.max(existing.firstDepositAmount, node.firstDepositAmount),
        secondDepositAmount: Math.max(existing.secondDepositAmount, node.secondDepositAmount),
        thirdDepositAmount: Math.max(existing.thirdDepositAmount, node.thirdDepositAmount),
        turnoverAmount: Math.max(existing.turnoverAmount, node.turnoverAmount),
        commission: Math.max(existing.commission, node.commission),
        registrationDate: existing.registrationDate || node.registrationDate,
        registeredAtFull: nextRegFull,
        viaName: existing.viaName || node.viaName
      });
    }
  };

  const buildFromReferral = (
    r: ReferralMember,
    matchedUser: User | undefined,
    level: 1 | 2 | 3,
    viaName?: string
  ): TeamMemberNode => {
    const regRaw = matchedUser?.createdAt || r.createdAt || r.registrationDate;
    const registeredAtFull = formatRegDateTimeFull(regRaw, tzOffsetMinutes);
    const tiers = resolveDepositTiers(matchedUser, r);
    const turnover = Math.max(
      Number(r.turnoverAmount || 0),
      Number(matchedUser?.turnoverCompleted || 0)
    );
    return {
      id: r.id,
      uid: r.uid || matchedUser?.uid || r.id,
      phone: r.phone || matchedUser?.phone || 'Member',
      nickname: matchedUser?.nickname || r.nickname || 'Member',
      inviteCode: normalize(matchedUser?.inviteCode || r.uid),
      registrationDate: registeredAtFull.slice(0, 10),
      registeredAtFull,
      firstDepositAmount: tiers.first,
      secondDepositAmount: tiers.second,
      thirdDepositAmount: tiers.third,
      turnoverAmount: +turnover.toFixed(2),
      commission: Number(r.commission || 0),
      depositAmount: tiers.total,
      level,
      ...(viaName ? { viaName } : {})
    };
  };

  const buildFromUser = (u: User, level: 1 | 2 | 3, viaName?: string): TeamMemberNode => {
    const registeredAtFull = formatRegDateTimeFull(u.createdAt, tzOffsetMinutes);
    const tiers = resolveDepositTiers(u, undefined);
    return {
      id: `u_${u.id}`,
      uid: u.uid || u.id,
      phone: u.phone || u.email || 'Member',
      nickname: u.nickname || 'Member',
      inviteCode: normalize(u.inviteCode || u.uid),
      registrationDate: registeredAtFull.slice(0, 10),
      registeredAtFull,
      firstDepositAmount: tiers.first,
      secondDepositAmount: tiers.second,
      thirdDepositAmount: tiers.third,
      turnoverAmount: +Math.max(0, Number(u.turnoverCompleted || 0)).toFixed(2),
      commission: 0,
      depositAmount: tiers.total,
      level,
      ...(viaName ? { viaName } : {})
    };
  };

  // Pass 1: Direct referrals from referrals table with explicit level 1 OR no level (default 1)
  referrals.forEach((r) => {
    const refC = normalize(r.referrerCode);
    const rLevel = Number(r.level || 1);
    if (!refC || !myCodes.has(refC) || rLevel !== 1) return;
    const key = normalize(r.uid || r.phone || r.id);
    if (!key || seen.has(key)) return;
    const matchedUser = userByCode.get(normalize(r.uid));
    upsertIntoMap(l1Map, key, buildFromReferral(r, matchedUser, 1));
  });

  allUsers.forEach((u) => {
    const refBy = normalize(u.referredBy);
    if (!refBy || !myCodes.has(refBy)) return;
    const key = normalize(u.uid || u.phone || u.id);
    if (!key || seen.has(key)) return;
    upsertIntoMap(l1Map, key, buildFromUser(u, 1));
  });

  const l1Codes = new Set<string>();
  const l1NameMap = new Map<string, string>();
  l1Map.forEach((n, k) => {
    seen.add(k);
    if (n.uid) seen.add(normalize(n.uid));
    if (n.inviteCode) {
      seen.add(n.inviteCode);
      l1Codes.add(n.inviteCode);
      l1NameMap.set(n.inviteCode, `${n.nickname} (${n.uid})`);
    }
    if (n.uid) {
      l1Codes.add(normalize(n.uid));
      l1NameMap.set(normalize(n.uid), `${n.nickname} (${n.uid})`);
    }
  });

  // Pass 2: Level 2 (either stored directly under myCodes with level=2 OR under l1Codes with level=1)
  referrals.forEach((r) => {
    const refC = normalize(r.referrerCode);
    const rLevel = Number(r.level || 1);
    const isDirectL2 = myCodes.has(refC) && rLevel === 2;
    const isChildOfL1 = l1Codes.has(refC) && rLevel === 1;
    if (!isDirectL2 && !isChildOfL1) return;
    const key = normalize(r.uid || r.phone || r.id);
    if (!key || seen.has(key)) return;
    const matchedUser = userByCode.get(normalize(r.uid));
    upsertIntoMap(
      l2Map,
      key,
      buildFromReferral(r, matchedUser, 2, isChildOfL1 ? l1NameMap.get(refC) : undefined)
    );
  });

  allUsers.forEach((u) => {
    const refBy = normalize(u.referredBy);
    if (!refBy || !l1Codes.has(refBy)) return;
    const key = normalize(u.uid || u.phone || u.id);
    if (!key || seen.has(key)) return;
    upsertIntoMap(l2Map, key, buildFromUser(u, 2, l1NameMap.get(refBy)));
  });

  const l2Codes = new Set<string>();
  const l2NameMap = new Map<string, string>();
  l2Map.forEach((n, k) => {
    seen.add(k);
    if (n.uid) seen.add(normalize(n.uid));
    if (n.inviteCode) {
      seen.add(n.inviteCode);
      l2Codes.add(n.inviteCode);
      l2NameMap.set(n.inviteCode, `${n.nickname} (${n.uid})`);
    }
    if (n.uid) {
      l2Codes.add(normalize(n.uid));
      l2NameMap.set(normalize(n.uid), `${n.nickname} (${n.uid})`);
    }
  });

  // Pass 3: Level 3 (stored under myCodes with level=3 OR under l2Codes with level=1)
  referrals.forEach((r) => {
    const refC = normalize(r.referrerCode);
    const rLevel = Number(r.level || 1);
    const isDirectL3 = myCodes.has(refC) && rLevel === 3;
    const isChildOfL2 = l2Codes.has(refC) && rLevel === 1;
    if (!isDirectL3 && !isChildOfL2) return;
    const key = normalize(r.uid || r.phone || r.id);
    if (!key || seen.has(key)) return;
    const matchedUser = userByCode.get(normalize(r.uid));
    upsertIntoMap(
      l3Map,
      key,
      buildFromReferral(r, matchedUser, 3, isChildOfL2 ? l2NameMap.get(refC) : undefined)
    );
  });

  allUsers.forEach((u) => {
    const refBy = normalize(u.referredBy);
    if (!refBy || !l2Codes.has(refBy)) return;
    const key = normalize(u.uid || u.phone || u.id);
    if (!key || seen.has(key)) return;
    upsertIntoMap(l3Map, key, buildFromUser(u, 3, l2NameMap.get(refBy)));
  });

  const level1 = Array.from(l1Map.values());
  const level2 = Array.from(l2Map.values());
  const level3 = Array.from(l3Map.values());
  const allLevels = [...level1, ...level2, ...level3];

  const localNow = new Date(Date.now() + tzOffsetMinutes * 60000);
  const dayOfWeek = localNow.getUTCDay();
  const daysSinceMonday = (dayOfWeek + 6) % 7;
  const weekStartMs =
    Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate() - daysSinceMonday) -
    tzOffsetMinutes * 60000;

  const thisWeekCount = allLevels.filter((m) => {
    const ms = parseRegDateMs(m.registeredAtFull || m.registrationDate);
    return ms >= weekStartMs;
  }).length;

  const totalCommission = +allLevels.reduce((sum, r) => sum + Number(r.commission || 0), 0).toFixed(2);
  const yesterdayStr = new Date(Date.now() + tzOffsetMinutes * 60000 - 86400000).toISOString().slice(0, 10);
  const yesterdayCommission = +allLevels
    .filter((r) => String(r.registrationDate || '').startsWith(yesterdayStr))
    .reduce((sum, r) => sum + Number(r.commission || 0), 0)
    .toFixed(2);

  const directDeposit = +level1.reduce((sum, m) => sum + m.depositAmount, 0).toFixed(2);
  const teamDeposit = +allLevels.reduce((sum, m) => sum + m.depositAmount, 0).toFixed(2);

  return {
    level1,
    level2,
    level3,
    allLevels,
    thisWeekCount,
    totalCommission,
    yesterdayCommission,
    directDeposit,
    teamDeposit
  };
}
