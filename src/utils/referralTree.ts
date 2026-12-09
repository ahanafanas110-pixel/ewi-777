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
  yesterdayDepositCount: number;
  yesterdayDepositAmount: number;
  firstDepositDate: string;
  yesterdayCommission: number;
  isDemo?: boolean;
  level: 1 | 2 | 3;
  viaName?: string;
}

export interface YesterdaySubordinateCounts {
  registers: number;
  depositCount: number;
  depositAmount: number;
  firstDepositCount: number;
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
  yesterdayDate: string;
  yesterdayStats: {
    direct: YesterdaySubordinateCounts;
    team: YesterdaySubordinateCounts;
  };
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
  const yesterdayStr = new Date(Date.now() + tzOffsetMinutes * 60000 - 86400000).toISOString().slice(0, 10);

  const userByCode = new Map<string, User>();
  allUsers.forEach((u) => {
    const c1 = normalize(u.inviteCode);
    const c2 = normalize(u.uid);
    const c3 = normalize(u.id);
    if (c1) userByCode.set(c1, u);
    if (c2) userByCode.set(c2, u);
    if (c3) userByCode.set(c3, u);
  });

  // Pre-index approved deposits chronologically per userId / userPhone so tiers & yesterday counts resolve in O(1)
  const depositsByUserKey = new Map<string, Array<{ amount: number; ts: number; dateStr: string }>>();
  for (const d of depositRequests || []) {
    if (!d || d.status !== 'approved' || d.isDemo) continue;
    const amt = Number(d.amount || 0);
    if (amt <= 0) continue;
    const ts = Number(d.createdAtMs || Date.parse(String(d.time || '')) || 0);
    const dateStr =
      ts > 0
        ? new Date(ts + tzOffsetMinutes * 60000).toISOString().slice(0, 10)
        : String(d.time || '').slice(0, 10);
    const uidKey = normalize(d.userId);
    const phoneKey = String(d.userPhone || '').replace(/\D/g, '').slice(-10);
    if (uidKey) {
      const arr = depositsByUserKey.get(uidKey) || [];
      arr.push({ amount: amt, ts, dateStr });
      depositsByUserKey.set(uidKey, arr);
    }
    if (phoneKey) {
      const arr = depositsByUserKey.get(`P:${phoneKey}`) || [];
      arr.push({ amount: amt, ts, dateStr });
      depositsByUserKey.set(`P:${phoneKey}`, arr);
    }
  }
  depositsByUserKey.forEach((arr) => arr.sort((a, b) => a.ts - b.ts));

  const resolveDepositTiers = (
    matchedUser?: User,
    refRec?: ReferralMember,
    registeredDateStr?: string
  ): {
    first: number;
    second: number;
    third: number;
    total: number;
    yDepCount: number;
    yDepAmount: number;
    firstDepDate: string;
  } => {
    let first = Number(refRec?.firstDepositAmount ?? matchedUser?.firstDepositAmount ?? 0) || 0;
    let second = Number(refRec?.secondDepositAmount ?? 0) || 0;
    let third = Number(refRec?.thirdDepositAmount ?? 0) || 0;
    const total = Math.max(
      Number(refRec?.depositAmount) || 0,
      Number(matchedUser?.totalDeposited) || 0
    );

    let yDepCount = Number(refRec?.yesterdayDepositCount || 0) || 0;
    let yDepAmount = Number(refRec?.yesterdayDepositAmount || 0) || 0;
    let firstDepDate = String(
      refRec?.firstDepositDate ||
        (matchedUser?.firstDepositAtMs
          ? new Date(Number(matchedUser.firstDepositAtMs) + tzOffsetMinutes * 60000).toISOString().slice(0, 10)
          : '')
    ).trim();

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
        if (list[0]) {
          first = Math.max(first, list[0].amount);
          if (!firstDepDate && list[0].dateStr) firstDepDate = list[0].dateStr;
        }
        if (list[1]) second = Math.max(second, list[1].amount);
        if (list[2]) third = Math.max(third, list[2].amount);

        const yList = list.filter((x) => x.dateStr === yesterdayStr);
        if (yList.length > 0) {
          yDepCount = Math.max(yDepCount, yList.length);
          yDepAmount = Math.max(yDepAmount, yList.reduce((s, x) => s + x.amount, 0));
        }
        break;
      }
    }

    if (first === 0 && total > 0) {
      first = total;
    }
    if (!firstDepDate && first > 0 && registeredDateStr === yesterdayStr) {
      firstDepDate = yesterdayStr;
      if (yDepCount === 0) yDepCount = 1;
      if (yDepAmount === 0) yDepAmount = first;
    }

    return {
      first: +first.toFixed(2),
      second: +second.toFixed(2),
      third: +third.toFixed(2),
      total: +Math.max(total, first).toFixed(2),
      yDepCount,
      yDepAmount: +yDepAmount.toFixed(2),
      firstDepDate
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
        yesterdayDepositCount: Math.max(existing.yesterdayDepositCount, node.yesterdayDepositCount),
        yesterdayDepositAmount: Math.max(existing.yesterdayDepositAmount, node.yesterdayDepositAmount),
        firstDepositDate: existing.firstDepositDate || node.firstDepositDate,
        yesterdayCommission: Math.max(existing.yesterdayCommission, node.yesterdayCommission),
        isDemo: Boolean(existing.isDemo || node.isDemo),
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
    const regDateStr = registeredAtFull.slice(0, 10);
    const tiers = resolveDepositTiers(matchedUser, r, regDateStr);
    const turnover = Math.max(
      Number(r.turnoverAmount || 0),
      Number(matchedUser?.turnoverCompleted || 0)
    );
    const rate = level === 1 ? 0.006 : level === 2 ? 0.0018 : 0.0005;
    const estYesterdayComm =
      r.yesterdayCommission !== undefined
        ? Number(r.yesterdayCommission || 0)
        : tiers.yDepAmount > 0
        ? +(tiers.yDepAmount * rate).toFixed(2)
        : regDateStr === yesterdayStr
        ? Number(r.commission || 0)
        : 0;
    return {
      id: r.id,
      uid: r.uid || matchedUser?.uid || r.id,
      phone: r.phone || matchedUser?.phone || 'Member',
      nickname: matchedUser?.nickname || r.nickname || 'Member',
      inviteCode: normalize(matchedUser?.inviteCode || r.uid),
      registrationDate: regDateStr,
      registeredAtFull,
      firstDepositAmount: tiers.first,
      secondDepositAmount: tiers.second,
      thirdDepositAmount: tiers.third,
      turnoverAmount: +turnover.toFixed(2),
      commission: Number(r.commission || 0),
      depositAmount: tiers.total,
      yesterdayDepositCount: tiers.yDepCount,
      yesterdayDepositAmount: tiers.yDepAmount,
      firstDepositDate: tiers.firstDepDate,
      yesterdayCommission: +estYesterdayComm.toFixed(2),
      isDemo: Boolean(matchedUser?.isDemo || r.isDemo),
      level,
      ...(viaName ? { viaName } : {})
    };
  };

  const buildFromUser = (u: User, level: 1 | 2 | 3, viaName?: string): TeamMemberNode => {
    const registeredAtFull = formatRegDateTimeFull(u.createdAt, tzOffsetMinutes);
    const regDateStr = registeredAtFull.slice(0, 10);
    const tiers = resolveDepositTiers(u, undefined, regDateStr);
    const rate = level === 1 ? 0.006 : level === 2 ? 0.0018 : 0.0005;
    const estYesterdayComm = tiers.yDepAmount > 0 ? +(tiers.yDepAmount * rate).toFixed(2) : 0;
    return {
      id: `u_${u.id}`,
      uid: u.uid || u.id,
      phone: u.phone || u.email || 'Member',
      nickname: u.nickname || 'Member',
      inviteCode: normalize(u.inviteCode || u.uid),
      registrationDate: regDateStr,
      registeredAtFull,
      firstDepositAmount: tiers.first,
      secondDepositAmount: tiers.second,
      thirdDepositAmount: tiers.third,
      turnoverAmount: +Math.max(0, Number(u.turnoverCompleted || 0)).toFixed(2),
      commission: 0,
      depositAmount: tiers.total,
      yesterdayDepositCount: tiers.yDepCount,
      yesterdayDepositAmount: tiers.yDepAmount,
      firstDepositDate: tiers.firstDepDate,
      yesterdayCommission: estYesterdayComm,
      isDemo: Boolean(u.isDemo),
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

  // Pass 2: Level 2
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

  // Pass 3: Level 3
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

  const calcYesterdayCounts = (nodes: TeamMemberNode[]): YesterdaySubordinateCounts => {
    let registers = 0;
    let depositCount = 0;
    let depositAmount = 0;
    let firstDepositCount = 0;
    for (const m of nodes) {
      if (m.isDemo) continue;
      const regDay = String(m.registeredAtFull || m.registrationDate || '').slice(0, 10);
      if (regDay === yesterdayStr) registers++;
      depositCount += Number(m.yesterdayDepositCount || 0);
      depositAmount += Number(m.yesterdayDepositAmount || 0);
      if (m.firstDepositDate === yesterdayStr) firstDepositCount++;
    }
    return {
      registers,
      depositCount,
      depositAmount: +depositAmount.toFixed(2),
      firstDepositCount
    };
  };

  const yesterdayStats = {
    direct: calcYesterdayCounts(level1),
    team: calcYesterdayCounts(allLevels)
  };

  const yesterdayCommission = +allLevels
    .filter((m) => !m.isDemo)
    .reduce((sum, r) => sum + Number(r.yesterdayCommission || 0), 0)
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
    teamDeposit,
    yesterdayDate: yesterdayStr,
    yesterdayStats
  };
}
