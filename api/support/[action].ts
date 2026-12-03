import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI } from '@google/genai';
import {
  getFirestoreDoc,
  isPrivateOrLoopbackIpShared,
  listFirestoreCollection,
  normalizeIpValue,
  normalizePhoneShared,
  patchFirestoreDoc,
  readBodyJson,
  resolveActionSegment,
  sendJson,
  setCorsHeaders
} from '../_shared.ts';

type SupportCat = 'salary' | 'deposit_problem' | 'withdraw_problem' | 'usdt_kyc' | 'account_password' | 'general';

function classifySupportCategory(text: string, channel?: string, explicitCat?: string): SupportCat {
  const valid: SupportCat[] = ['salary', 'deposit_problem', 'withdraw_problem', 'usdt_kyc', 'account_password', 'general'];
  if (explicitCat && valid.includes(explicitCat as SupportCat)) return explicitCat as SupportCat;
  const t = String(text || '').toLowerCase();
  if (/(\bsalary\b|স্যালারি|বেতন|সেলারি|3\s*level|agent\s*salary|team\s*salary|teacher|mentor|consultation)/i.test(t) || channel === 'agent_line') {
    return 'salary';
  }
  if (/(deposit|recharge|bkash|nagad|trx|trxid|ডিপোজিট|রিচার্জ|টাকা\s*আসে\s*নাই|টাকা\s*যোগ)/i.test(t)) {
    return 'deposit_problem';
  }
  if (/(withdraw|withdrawal|payout|cashout|cash\s*out|উইথড্র|উত্তোলন|পেন্ডিং|pending)/i.test(t)) {
    return 'withdraw_problem';
  }
  if (/(usdt|trc20|binance|kyc|wallet\s*bind|e-wallet)/i.test(t)) {
    return 'usdt_kyc';
  }
  if (/(password|pass|login|recover|লগইন|পাসওয়ার্ড|পাসওয়ার্ড)/i.test(t)) {
    return 'account_password';
  }
  return 'general';
}

function getGeminiClientVercel(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  try {
    return new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' }
      }
    });
  } catch {
    return null;
  }
}

async function generateWithTimeout(aiClient: GoogleGenAI, contents: string, systemInstruction: string, timeoutMs = 7500): Promise<string> {
  const res = await Promise.race([
    aiClient.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: { systemInstruction }
    }),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs))
  ]);
  return res && (res as any).text ? String((res as any).text).trim() : '';
}

function isValidPublicIp(raw: unknown): string {
  const clean = normalizeIpValue(String(raw || '').trim());
  if (!clean || clean === 'Unknown' || isPrivateOrLoopbackIpShared(clean)) return '';
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(clean)) return clean;
  if (/^[0-9a-f:]{4,}$/i.test(clean) && clean.includes(':')) return clean;
  return '';
}

function auditSalaryDownline(targetUser: any, allUsersList: any[], allRefsList: any[], allDepsList: any[]) {
  if (!targetUser) {
    return {
      dirty: false,
      reasons: [] as string[],
      l1Depositors: 0,
      l2Depositors: 0,
      l3Depositors: 0,
      totalDepositors: 0,
      l1Deposit: 0,
      l2Deposit: 0,
      l3Deposit: 0,
      totalTeamDeposit: 0,
      l1Has25: false,
      l2Has25: false,
      l3Has25: false,
      allLevels25Ok: false,
      eligible: false
    };
  }
  const normCode = (v?: unknown) => String(v || '').trim().toUpperCase();
  const depByUserKey = new Map<string, number>();
  for (const d of allDepsList) {
    if (d?.status !== 'approved') continue;
    const amt = Number(d?.amount || 0);
    if (amt <= 0) continue;
    if (d?.userId) depByUserKey.set(String(d.userId), (depByUserKey.get(String(d.userId)) || 0) + amt);
    if (d?.userPhone) depByUserKey.set(String(d.userPhone), (depByUserKey.get(String(d.userPhone)) || 0) + amt);
  }
  const getUserDep = (u: any, fallbackRefDep = 0) => {
    const ledger = Math.max(
      depByUserKey.get(String(u?.id || '')) || 0,
      depByUserKey.get(String(u?.uid || '')) || 0,
      depByUserKey.get(String(u?.phone || '')) || 0
    );
    return Math.max(Number(u?.totalDeposited || 0), ledger, Number(fallbackRefDep || 0));
  };

  const ipToUserIds = new Map<string, Set<string>>();
  for (const u of allUsersList) {
    if (!u?.id) continue;
    const ips = [u.registeredIp, u.lastIp, ...(Array.isArray(u.ipHistory) ? u.ipHistory : [])];
    for (const raw of ips) {
      const clean = isValidPublicIp(raw);
      if (!clean) continue;
      const set = ipToUserIds.get(clean) || new Set<string>();
      set.add(String(u.id));
      ipToUserIds.set(clean, set);
    }
  }

  const userByKey = new Map<string, any>();
  for (const u of allUsersList) {
    if (u?.id) userByKey.set(String(u.id).toUpperCase(), u);
    if (u?.uid) userByKey.set(normCode(u.uid), u);
    if (u?.inviteCode) userByKey.set(normCode(u.inviteCode), u);
  }

  const downlineUsers: any[] = [];
  const levelBuckets: Record<1 | 2 | 3, Array<{ user: any; depAmount: number }>> = { 1: [], 2: [], 3: [] };
  const visitedIds = new Set<string>([String(targetUser.id || '')]);
  let frontierCodes = new Set<string>([normCode(targetUser.inviteCode), normCode(targetUser.uid)].filter(Boolean));

  for (const lvl of [1, 2, 3] as const) {
    if (frontierCodes.size === 0) break;
    const nextFrontier = new Set<string>();
    for (const r of allRefsList) {
      if (!frontierCodes.has(normCode(r?.referrerCode))) continue;
      const matched =
        userByKey.get(normCode(r?.uid)) ||
        allUsersList.find((u: any) => u?.phone && r?.phone && u.phone === r.phone);
      if (matched && !visitedIds.has(String(matched.id))) {
        visitedIds.add(String(matched.id));
        downlineUsers.push(matched);
        levelBuckets[lvl].push({ user: matched, depAmount: getUserDep(matched, Number(r?.depositAmount || 0)) });
        if (matched.inviteCode) nextFrontier.add(normCode(matched.inviteCode));
        if (matched.uid) nextFrontier.add(normCode(matched.uid));
      } else if (!matched && r?.uid && !visitedIds.has(normCode(r.uid))) {
        visitedIds.add(normCode(r.uid));
        levelBuckets[lvl].push({ user: r, depAmount: Number(r?.depositAmount || 0) });
      }
    }
    for (const u of allUsersList) {
      if (!u?.id || visitedIds.has(String(u.id))) continue;
      if (frontierCodes.has(normCode(u.referredBy))) {
        visitedIds.add(String(u.id));
        downlineUsers.push(u);
        levelBuckets[lvl].push({ user: u, depAmount: getUserDep(u, 0) });
        if (u.inviteCode) nextFrontier.add(normCode(u.inviteCode));
        if (u.uid) nextFrontier.add(normCode(u.uid));
      }
    }
    frontierCodes = nextFrontier;
  }

  const reasons: string[] = [];
  for (const member of [targetUser, ...downlineUsers]) {
    if (member?.isVpn) reasons.push(`VPN detected on UID ${member.uid || member.id}`);
    const mIps = [member?.registeredIp, member?.lastIp, ...(Array.isArray(member?.ipHistory) ? member.ipHistory : [])];
    for (const raw of mIps) {
      const clean = isValidPublicIp(raw);
      if (!clean) continue;
      const ids = ipToUserIds.get(clean);
      if (ids && ids.size >= 2) reasons.push(`Shared IP ${clean}`);
    }
  }

  const l1Depositors = levelBuckets[1].filter((x) => x.depAmount > 0).length;
  const l2Depositors = levelBuckets[2].filter((x) => x.depAmount > 0).length;
  const l3Depositors = levelBuckets[3].filter((x) => x.depAmount > 0).length;
  const totalDepositors = l1Depositors + l2Depositors + l3Depositors;
  const l1Deposit = +levelBuckets[1].reduce((s, x) => s + x.depAmount, 0).toFixed(2);
  const l2Deposit = +levelBuckets[2].reduce((s, x) => s + x.depAmount, 0).toFixed(2);
  const l3Deposit = +levelBuckets[3].reduce((s, x) => s + x.depAmount, 0).toFixed(2);
  const totalTeamDeposit = +(l1Deposit + l2Deposit + l3Deposit).toFixed(2);
  const min25 = totalTeamDeposit * 0.25;
  const l1Has25 = totalTeamDeposit > 0 && l1Deposit >= min25;
  const l2Has25 = totalTeamDeposit > 0 && l2Deposit >= min25;
  const l3Has25 = totalTeamDeposit > 0 && l3Deposit >= min25;
  const allLevels25Ok = l1Has25 && l2Has25 && l3Has25;
  const dirty = reasons.length > 0;
  const eligible = !dirty && totalDepositors >= 5 && totalTeamDeposit >= 3000 && allLevels25Ok;
  return {
    dirty,
    reasons,
    l1Depositors,
    l2Depositors,
    l3Depositors,
    totalDepositors,
    l1Deposit,
    l2Deposit,
    l3Deposit,
    totalTeamDeposit,
    l1Has25,
    l2Has25,
    l3Has25,
    allLevels25Ok,
    eligible
  };
}

export default async function handler(req: IncomingMessage & { method?: string; body?: any }, res: ServerResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const action = resolveActionSegment(req);

  if (action === 'messages' && req.method === 'GET') {
    let userIdFilter = '';
    try {
      const u = new URL(String((req as any).url || '/'), 'http://localhost');
      userIdFilter = u.searchParams.get('userId') || '';
    } catch {}
    const docs = await listFirestoreCollection('supportMessages', 400).catch(() => []);
    const all = docs
      .map((d) => ({ ...d.data, id: d.id }))
      .filter((m: any) => !userIdFilter || m.userId === userIdFilter)
      .sort((a: any, b: any) => Number(a.timestamp || 0) - Number(b.timestamp || 0))
      .slice(-500);
    return sendJson(res, 200, { success: true, messages: all });
  }

  if (action === 'messages' && req.method === 'POST') {
    const body = await readBodyJson(req);
    const { userId, userUid, userNickname, userPhone, sender, channel, category, text, imageUrl, repliedByRole, repliedByName } = body || {};
    if (!userId || (!String(text || '').trim() && !imageUrl)) {
      return sendJson(res, 400, { success: false, message: 'Message text or image is required' });
    }
    const resolvedChannel: 'support' | 'agent_line' | 'mentor_chat' =
      channel === 'agent_line'
        ? 'agent_line'
        : channel === 'mentor_chat'
        ? 'mentor_chat'
        : 'support';
    const resolvedCategory = classifySupportCategory(String(text || ''), resolvedChannel, category);
    const msg = {
      id: `cs_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: String(userId),
      userUid: String(userUid || ''),
      userNickname: String(userNickname || 'Member'),
      userPhone: String(userPhone || ''),
      sender: sender === 'admin' ? 'admin' : 'user',
      channel: resolvedChannel,
      category: resolvedCategory,
      ...(repliedByRole ? { repliedByRole: repliedByRole === 'mentor' ? 'mentor' : 'admin' } : {}),
      ...(repliedByName ? { repliedByName: String(repliedByName) } : {}),
      text: String(text || '').trim(),
      ...(typeof imageUrl === 'string' && imageUrl.startsWith('data:image/') ? { imageUrl } : {}),
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
      timestamp: Date.now()
    };
    await patchFirestoreDoc('supportMessages', msg.id, msg).catch(() => false);

    if (
      msg.sender === 'admin' &&
      (resolvedCategory === 'deposit_problem' || resolvedCategory === 'withdraw_problem') &&
      msg.text
    ) {
      const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await patchFirestoreDoc('notifications', notifId, {
        id: notifId,
        userId: msg.userId,
        title: resolvedCategory === 'deposit_problem' ? 'Deposit Problem Update' : 'Withdrawal Problem Update',
        message: msg.text.slice(0, 3000),
        reason: 'Live Support Reply',
        type: 'system',
        read: false,
        time: new Date().toLocaleString()
      }).catch(() => false);
    }

    return sendJson(res, 200, { success: true, message: msg });
  }

  if (action === 'auto-reply' && req.method === 'POST') {
    const body = await readBodyJson(req);
    const { userId, userUid, userNickname, userPhone, channel, category, text } = body || {};
    if (!userId || !String(text || '').trim()) {
      return sendJson(res, 400, { success: false, message: 'userId and text are required' });
    }
    const resolvedChannel: 'support' | 'agent_line' | 'mentor_chat' =
      channel === 'agent_line'
        ? 'agent_line'
        : channel === 'mentor_chat'
        ? 'mentor_chat'
        : 'support';
    const resolvedCategory = classifySupportCategory(String(text || ''), resolvedChannel, category);
    const cleanText = String(text || '').trim();
    const normPhone = normalizePhoneShared(String(userPhone || ''));

    const [directUserDoc, userDocs, refDocs, depDocs, wdDocs] = await Promise.all([
      getFirestoreDoc('users', String(userId)).catch(() => null),
      listFirestoreCollection('users', 400).catch(() => []),
      listFirestoreCollection('referrals', 400).catch(() => []),
      listFirestoreCollection('deposits', 300).catch(() => []),
      listFirestoreCollection('withdraws', 200).catch(() => [])
    ]);

    const allUsers: any[] = userDocs.map((d) => ({ ...d.data, id: d.id }));
    const allRefs: any[] = refDocs.map((d) => ({ ...d.data, id: d.id }));
    const allDeps: any[] = depDocs.map((d) => ({ ...d.data, id: d.id }));
    const allWds: any[] = wdDocs.map((d) => ({ ...d.data, id: d.id }));

    const matchedUser: any =
      directUserDoc ||
      allUsers.find(
        (u: any) =>
          u.id === userId ||
          (userUid && u.uid === userUid) ||
          (normPhone && normalizePhoneShared(u.phone || '') === normPhone)
      ) ||
      null;
    const uidLabel = String(userUid || matchedUser?.uid || userId || '');
    const isSalaryIntent =
      resolvedCategory === 'salary' ||
      /(\bhello\s*mam\b|salary|বেতন|স্যালারি|commission|refer|team|level)/i.test(cleanText);

    let replyText = '';
    const aiClient = getGeminiClientVercel();

    if (isSalaryIntent) {
      const audit = auditSalaryDownline(matchedUser, allUsers, allRefs, allDeps);
      if (audit.dirty) {
        replyText =
          'প্রিয়, আমি আপনার এখানে একই আইপি অ্যাড্রেসে একাধিক আইডি পেয়েছি (অথবা আপনার রেফার টিমে VPN ব্যবহার করা হয়েছে), তাই আপনাকে আপনার আজকের স্যালারি দিতে পারতেছি না। আপনি প্লিজ ভালোভাবে রেফার করেন এর পর কালকে আবার স্যালারি নিবেন।';
      } else if (audit.eligible) {
        if (aiClient) {
          try {
            const sysPrompt =
              'You are DESHI WIN Official Support AI. The member passed EVERY salary requirement (clean unique IP, no VPN, 5+ depositing referrals across L1-L3, ৳3,000+ L1-L3 team deposit, and 25%+ in L1/L2/L3). Start your reply EXACTLY with "Dear, processing" or "Dear — আপনার স্যালারি এখন processing এ আছে" and warmly confirm in 2 short polite sentences (Bangla + English) that their daily salary is currently processing and will be credited shortly.';
            const ctx = `UID: ${uidLabel} | Depositors (L1:${audit.l1Depositors}, L2:${audit.l2Depositors}, L3:${audit.l3Depositors}, Total:${audit.totalDepositors}) | Team Deposit L1-L3: ৳${audit.totalTeamDeposit.toFixed(0)} | Message: ${cleanText}`;
            const generated = await generateWithTimeout(aiClient, ctx, sysPrompt, 7500);
            if (generated && /dear/i.test(generated) && /processing/i.test(generated)) {
              replyText = generated.slice(0, 1200);
            }
          } catch {}
        }
        if (!replyText) {
          replyText = `Dear, your daily salary for UID ${uidLabel} is currently processing! Verified ${audit.totalDepositors} depositing members across L1-L3 (Total Team Deposit: ৳${audit.totalTeamDeposit.toFixed(0)}, L1/L2/L3 25%+ rule completed & Clean IP). আপনাকে কিছুক্ষণের মধ্যেই স্যালারি দেওয়া হবে।`;
        }
      } else {
        const missingParts: string[] = [];
        if (audit.totalDepositors < 5) {
          missingParts.push(`ডিপোজিট মেম্বার ${audit.totalDepositors}/5 জন (আরও ${5 - audit.totalDepositors} জন প্রয়োজন)`);
        }
        if (audit.totalTeamDeposit < 3000) {
          missingParts.push(`L1-L3 মোট ডিপোজিট ৳${audit.totalTeamDeposit.toFixed(0)}/৳3,000`);
        }
        if (!audit.allLevels25Ok) {
          const lack = [
            !audit.l1Has25 ? `L1 (৳${audit.l1Deposit.toFixed(0)})` : '',
            !audit.l2Has25 ? `L2 (৳${audit.l2Deposit.toFixed(0)})` : '',
            !audit.l3Has25 ? `L3 (৳${audit.l3Deposit.toFixed(0)})` : ''
          ].filter(Boolean);
          missingParts.push(`প্রতি লেভেলে ২৫%+ ডিপোজিট বাকি: ${lack.join(', ')}`);
        }
        replyText = `Hello dear (UID: ${uidLabel}), আপনার অ্যাকাউন্ট ও IP একদম পরিষ্কার আছে, তবে আজকের Daily Salary পাওয়ার জন্য শর্তগুলো এখনো সম্পূর্ণ হয়নি: ${missingParts.join(' • ')}। শর্ত পূরণ হলেই স্যালারি Processing হয়ে যাবে।`;
      }
    } else {
      const pendingDeposits = allDeps.filter(
        (d: any) => d.userId === userId && (d.status === 'pending' || d.status === 'processing')
      ).length;
      const pendingWithdraws = allWds.filter(
        (w: any) => w.userId === userId && (w.status === 'pending' || w.status === 'processing')
      ).length;
      const remTurnover = matchedUser
        ? Math.max(0, Number(matchedUser.turnoverRequired || 0) - Number(matchedUser.turnoverCompleted || 0))
        : 0;

      if (aiClient) {
        try {
          const sysPrompt =
            resolvedChannel === 'mentor_chat'
              ? 'You are DESHI WIN Official Mentor AI Assistant. Reply concisely in warm, polite Bangla or English matching the user message language (2-4 short sentences max). Help with team guidance, daily salary, gift codes, withdrawals, deposits, and direct Mentor support—let them know a live Mentor can also see this chat and reply directly.'
              : 'You are DESHI WIN Customer Care Assistant. Reply concisely in warm, polite Bangla or English matching the user message language (2-4 short sentences max). Never fabricate financial transactions. State exact live statuses provided below when relevant. Support topics: Deposit Not Received (5-30 min review by Finance Desk with TRX ID), Withdrawal Problem (turnover requirement & 5-15 min queue), USDT/KYC Verification, Password Recovery.';
          const userCtx = `Channel: ${resolvedChannel} | Category: ${resolvedCategory} | User UID: ${uidLabel} | Pending Deposits: ${pendingDeposits} | Pending Withdraws: ${pendingWithdraws} | Remaining Turnover: ৳${remTurnover.toFixed(2)} | Message: ${cleanText}`;
          const generated = await generateWithTimeout(aiClient, userCtx, sysPrompt, 7500);
          if (generated) replyText = generated.slice(0, 1200);
        } catch {}
      }

      if (!replyText) {
        if (resolvedCategory === 'deposit_problem') {
          replyText = `প্রিয় গ্রাহক (UID: ${uidLabel}), আপনার ডিপোজিট অনুরোধটি যাচাই করা হচ্ছে (Pending Deposits: ${pendingDeposits})। অনুগ্রহ করে সঠিক TRX ID এবং অ্যামাউন্ট দিয়ে সাপোর্ট টিকিট সাবমিট করুন—ভেরিফিকেশন সম্পন্ন হলেই ব্যালেন্স যোগ হয়ে যাবে।`;
        } else if (resolvedCategory === 'withdraw_problem') {
          replyText = `প্রিয় গ্রাহক (UID: ${uidLabel}), আপনার বর্তমানে ${pendingWithdraws}টি পেন্ডিং উইথড্র রয়েছে এবং বাকি টার্নওভার ৳${remTurnover.toFixed(0)}। টার্নওভার ০ হলে সাধারণত ৫-১৫ মিনিটের মধ্যে উইথড্র প্রসেস হয়।`;
        } else if (resolvedCategory === 'usdt_kyc') {
          replyText = `প্রিয় গ্রাহক (UID: ${uidLabel}), USDT বা e-Wallet ভেরিফিকেশনের জন্য Customer Service থেকে ADD USDT ADDRESS ফর্মে সঠিক অ্যাড্রেস ও পরিষ্কার ডকুমেন্ট আপলোড করুন। অ্যাডমিন রিভিউ শেষে নোটিফিকেশন পাবেন।`;
        } else if (resolvedCategory === 'account_password') {
          replyText = `প্রিয় গ্রাহক (UID: ${uidLabel}), আপনার পাসওয়ার্ড রিকভারি বা অ্যাকাউন্ট নিরাপত্তার মেসেজ সাপোর্ট টিমে পৌঁছেছে। অনুগ্রহ করে অপেক্ষা করুন, আমাদের টিম দ্রুত সহায়তা করবে।`;
        } else {
          replyText = `Hello dear! আপনার মেসেজটি DESHI WIN সাপোর্ট টিমে পৌঁছেছে (UID: ${uidLabel})। আমাদের প্রতিনিধি দ্রুত আপনার সাথে যোগাযোগ করবেন।`;
        }
      }
    }

    const aiMsg = {
      id: `cs_ai_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: String(userId),
      userUid: String(userUid || ''),
      userNickname: String(userNickname || 'Member'),
      userPhone: String(userPhone || ''),
      sender: 'admin' as const,
      channel: resolvedChannel,
      category: resolvedCategory,
      repliedByRole: resolvedChannel === 'mentor_chat' ? ('mentor' as const) : ('admin' as const),
      repliedByName: resolvedChannel === 'mentor_chat' ? 'Mentor AI Assistant' : 'Deshi Win AI Assistant',
      text: replyText,
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
      timestamp: Date.now()
    };

    await patchFirestoreDoc('supportMessages', aiMsg.id, aiMsg).catch(() => false);
    return sendJson(res, 200, { success: true, reply: aiMsg, category: resolvedCategory });
  }

  return sendJson(res, 404, { success: false, message: 'Unknown support endpoint' });
}
