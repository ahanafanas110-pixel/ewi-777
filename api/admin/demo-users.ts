import type { IncomingMessage, ServerResponse } from 'http';
import {
  deleteFirestoreDoc,
  getFirestoreDoc,
  isAuthorizedAdminRequest,
  normalizePhoneShared,
  patchFirestoreDoc,
  readBodyJson,
  runFirestoreQuery,
  sendJson,
  setCorsHeaders,
  sha256HexNode
} from '../_shared.ts';

async function listFirestoreDemoUsers(): Promise<any[]> {
  const rows = await runFirestoreQuery({
    from: [{ collectionId: 'users' }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'isDemo' },
        op: 'EQUAL',
        value: { booleanValue: true }
      }
    },
    limit: 200
  });
  return rows.map((r) => {
    const raw: Record<string, any> = { ...(r.data || {}), id: String(r.data?.id || r.id) };
    const { loginPasswordHash: _h, ...safe } = raw;
    return safe;
  });
}

async function generateUniquePhone(): Promise<string> {
  const prefixes = ['017', '018', '019', '016', '015', '013'];
  for (let i = 0; i < 15; i++) {
    const p = prefixes[Math.floor(Math.random() * prefixes.length)];
    const tail = String(Math.floor(10000000 + Math.random() * 89999999));
    const candidate = `${p}${tail}`;
    const existing = await runFirestoreQuery({
      from: [{ collectionId: 'users' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'phone' },
          op: 'EQUAL',
          value: { stringValue: candidate }
        }
      },
      limit: 1
    });
    if (existing.length === 0) return candidate;
  }
  return `019${String(Date.now()).slice(-8)}`;
}

export default async function handler(req: IncomingMessage & { method?: string; body?: any }, res: ServerResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  try {
    const settingsDoc = (await getFirestoreDoc('appConfig', 'settings')) || {};
    if (!isAuthorizedAdminRequest(req, settingsDoc)) {
      return sendJson(res, 403, { success: false, message: 'Admin authorization required' });
    }

    if (req.method === 'GET') {
      const demos = await listFirestoreDemoUsers();
      return sendJson(res, 200, { success: true, users: demos, demoUsers: demos });
    }

    if (req.method !== 'POST') {
      return sendJson(res, 405, { success: false, message: 'Method not allowed' });
    }

    const body = await readBodyJson(req);
    const { action = 'create', phone, password, initialBalance, nickname, userId, balance } = body || {};

    if (action === 'set_balance') {
      const demos = await listFirestoreDemoUsers();
      const target = demos.find((u: any) => u.id === userId || u.uid === userId);
      if (!target) {
        return sendJson(res, 404, { success: false, message: 'Demo user not found' });
      }
      const nextBal = Math.max(0, +(Number(balance ?? initialBalance ?? 0) || 0).toFixed(2));
      const updated = {
        ...target,
        balance: nextBal,
        turnoverRequired: 0,
        updatedAt: Date.now()
      };
      await patchFirestoreDoc('users', String(target.id), updated);
      return sendJson(res, 200, { success: true, user: updated });
    }

    if (action === 'delete') {
      const demos = await listFirestoreDemoUsers();
      const target = demos.find((u: any) => u.id === userId || u.uid === userId);
      if (!target) {
        return sendJson(res, 404, { success: false, message: 'Demo user not found' });
      }
      await deleteFirestoreDoc('users', String(target.id));
      return sendJson(res, 200, { success: true, deletedId: target.id });
    }

    const cleanPhone = normalizePhoneShared(String(phone || '')) || (await generateUniquePhone());
    const dupPhone = await runFirestoreQuery({
      from: [{ collectionId: 'users' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'phone' },
          op: 'EQUAL',
          value: { stringValue: cleanPhone }
        }
      },
      limit: 1
    });
    if (dupPhone.length > 0) {
      return sendJson(res, 409, {
        success: false,
        message: `Phone ${cleanPhone} already exists! Use another number or Random.`
      });
    }

    const cleanPass =
      String(password || '').trim() ||
      `DW${Math.random().toString(36).slice(2, 6).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
    const nowMs = Date.now();
    const demoUid = String(Math.floor(700000 + Math.random() * 299999));
    const initBal = Math.max(0, +(Number(initialBalance || 0) || 0).toFixed(2));
    const demoId = `demo_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;

    const demoUser = {
      id: demoId,
      uid: demoUid,
      phone: cleanPhone,
      email: '',
      verifiedEmail: `demo.${demoUid}@deshiwin.demo`,
      gmailVerified: true,
      gmailVerifiedAt: new Date(nowMs).toISOString(),
      nickname: String(nickname || '').trim() || `Demo_${demoUid.slice(-4)}`,
      avatar: '',
      balance: initBal,
      safeBalance: 0,
      lockedBalance: 0,
      vipLevel: 0,
      exp: 0,
      totalDeposited: 0,
      totalWithdrawn: 0,
      inviteCode: `DM${demoUid}`,
      referredBy: '',
      lastLogin: new Date(nowMs).toLocaleString(),
      isLoggedIn: false,
      loginPassword: cleanPass,
      loginPasswordHash: sha256HexNode(cleanPass),
      turnoverRequired: 0,
      turnoverCompleted: 0,
      isBanned: false,
      role: 'USER',
      isDemo: true,
      isMentor: false,
      createdAt: new Date(nowMs).toISOString(),
      updatedAt: nowMs
    };

    await patchFirestoreDoc('users', demoId, demoUser);
    const { loginPasswordHash: _h, ...safeDemo } = demoUser;
    return sendJson(res, 200, {
      success: true,
      user: safeDemo,
      credentials: { phone: cleanPhone, password: cleanPass, uid: demoUid }
    });
  } catch (err: any) {
    return sendJson(res, 500, {
      success: false,
      message: err?.message || 'Unable to process demo account request'
    });
  }
}
