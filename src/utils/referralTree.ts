import { ReferralMember, User } from '../types';

export interface TeamMemberNode {
  id: string;
  uid: string;
  phone: string;
  nickname: string;
  inviteCode: string;
  registrationDate: string;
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

export function buildThreeLevelTeamSummary(
  user: User,
  allUsers: User[],
  referrals: ReferralMember[],
  tzOffsetMinutes = 360
): ThreeLevelTeamSummary {
  const normalize = (v?: string) => String(v || '').trim().toUpperCase();
  const myCodes = new Set([normalize(user.inviteCode), normalize(user.uid)].filter(Boolean));

  const userByCode = new Map<string, User>();
  allUsers.forEach((u) => {
    const c1 = normalize(u.inviteCode);
    const c2 = normalize(u.uid);
    if (c1) userByCode.set(c1, u);
    if (c2) userByCode.set(c2, u);
  });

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
      targetMap.set(key, {
        ...existing,
        inviteCode: existing.inviteCode || node.inviteCode,
        nickname: node.nickname && node.nickname !== 'Member' ? node.nickname : existing.nickname,
        phone: node.phone && node.phone !== 'Member' ? node.phone : existing.phone,
        depositAmount: Math.max(existing.depositAmount, node.depositAmount),
        commission: Math.max(existing.commission, node.commission),
        registrationDate: existing.registrationDate || node.registrationDate,
        viaName: existing.viaName || node.viaName
      });
    }
  };

  // Pass 1: Direct referrals from referrals table with explicit level 1 OR no level (default 1)
  referrals.forEach((r) => {
    const refC = normalize(r.referrerCode);
    const rLevel = Number(r.level || 1);
    if (!refC || !myCodes.has(refC) || rLevel !== 1) return;
    const key = normalize(r.uid || r.phone || r.id);
    if (!key || seen.has(key)) return;
    const matchedUser = userByCode.get(normalize(r.uid));
    upsertIntoMap(l1Map, key, {
      id: r.id,
      uid: r.uid || key,
      phone: r.phone || matchedUser?.phone || 'Member',
      nickname: matchedUser?.nickname || r.nickname || 'Member',
      inviteCode: normalize(matchedUser?.inviteCode || r.uid),
      registrationDate: r.registrationDate || new Date().toISOString().slice(0, 10),
      commission: Number(r.commission || 0),
      depositAmount: Math.max(Number(r.depositAmount) || 0, Number(matchedUser?.totalDeposited) || 0),
      level: 1
    });
  });

  allUsers.forEach((u) => {
    const refBy = normalize(u.referredBy);
    if (!refBy || !myCodes.has(refBy)) return;
    const key = normalize(u.uid || u.phone || u.id);
    if (!key || seen.has(key)) return;
    upsertIntoMap(l1Map, key, {
      id: `u_${u.id}`,
      uid: u.uid || u.id,
      phone: u.phone || u.email || 'Member',
      nickname: u.nickname || 'Member',
      inviteCode: normalize(u.inviteCode || u.uid),
      registrationDate: u.createdAt ? u.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10),
      commission: 0,
      depositAmount: Number(u.totalDeposited || 0),
      level: 1
    });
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
    upsertIntoMap(l2Map, key, {
      id: r.id,
      uid: r.uid || key,
      phone: r.phone || matchedUser?.phone || 'Member',
      nickname: matchedUser?.nickname || r.nickname || 'Member',
      inviteCode: normalize(matchedUser?.inviteCode || r.uid),
      registrationDate: r.registrationDate || new Date().toISOString().slice(0, 10),
      commission: Number(r.commission || 0),
      depositAmount: Math.max(Number(r.depositAmount) || 0, Number(matchedUser?.totalDeposited) || 0),
      level: 2,
      viaName: isChildOfL1 ? l1NameMap.get(refC) : undefined
    });
  });

  allUsers.forEach((u) => {
    const refBy = normalize(u.referredBy);
    if (!refBy || !l1Codes.has(refBy)) return;
    const key = normalize(u.uid || u.phone || u.id);
    if (!key || seen.has(key)) return;
    upsertIntoMap(l2Map, key, {
      id: `u_${u.id}`,
      uid: u.uid || u.id,
      phone: u.phone || u.email || 'Member',
      nickname: u.nickname || 'Member',
      inviteCode: normalize(u.inviteCode || u.uid),
      registrationDate: u.createdAt ? u.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10),
      commission: 0,
      depositAmount: Number(u.totalDeposited || 0),
      level: 2,
      viaName: l1NameMap.get(refBy)
    });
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
    upsertIntoMap(l3Map, key, {
      id: r.id,
      uid: r.uid || key,
      phone: r.phone || matchedUser?.phone || 'Member',
      nickname: matchedUser?.nickname || r.nickname || 'Member',
      inviteCode: normalize(matchedUser?.inviteCode || r.uid),
      registrationDate: r.registrationDate || new Date().toISOString().slice(0, 10),
      commission: Number(r.commission || 0),
      depositAmount: Math.max(Number(r.depositAmount) || 0, Number(matchedUser?.totalDeposited) || 0),
      level: 3,
      viaName: isChildOfL2 ? l2NameMap.get(refC) : undefined
    });
  });

  allUsers.forEach((u) => {
    const refBy = normalize(u.referredBy);
    if (!refBy || !l2Codes.has(refBy)) return;
    const key = normalize(u.uid || u.phone || u.id);
    if (!key || seen.has(key)) return;
    upsertIntoMap(l3Map, key, {
      id: `u_${u.id}`,
      uid: u.uid || u.id,
      phone: u.phone || u.email || 'Member',
      nickname: u.nickname || 'Member',
      inviteCode: normalize(u.inviteCode || u.uid),
      registrationDate: u.createdAt ? u.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10),
      commission: 0,
      depositAmount: Number(u.totalDeposited || 0),
      level: 3,
      viaName: l2NameMap.get(refBy)
    });
  });

  const level1 = Array.from(l1Map.values());
  const level2 = Array.from(l2Map.values());
  const level3 = Array.from(l3Map.values());
  const allLevels = [...level1, ...level2, ...level3];

  // Current week window (Monday 00:00 local to now, or rolling 7 days since start of week)
  const localNow = new Date(Date.now() + tzOffsetMinutes * 60000);
  const dayOfWeek = localNow.getUTCDay(); // 0=Sun..6=Sat
  const daysSinceMonday = (dayOfWeek + 6) % 7;
  const weekStartMs =
    Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate() - daysSinceMonday) -
    tzOffsetMinutes * 60000;

  const thisWeekCount = allLevels.filter((m) => {
    const ms = parseRegDateMs(m.registrationDate);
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
