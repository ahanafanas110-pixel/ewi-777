import type { IncomingMessage, ServerResponse } from 'http';
import {
  getFirestoreDoc,
  isAuthorizedAdminRequest,
  listFirestoreCollection,
  patchFirestoreDoc,
  readBodyJson,
  resolveEffectiveSecurityIp,
  sendJson,
  setCorsHeaders
} from '../_shared.ts';

export default async function handler(req: IncomingMessage & { method?: string; body?: any }, res: ServerResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const settingsDoc = (await getFirestoreDoc('appConfig', 'settings')) || {};
  const ip = resolveEffectiveSecurityIp(req, req.headers?.['x-client-ipv4']);

  if (req.method === 'GET') {
    if (!isAuthorizedAdminRequest(req, settingsDoc)) {
      return sendJson(res, 403, { success: false, message: 'Admin authorization required' });
    }
    const nowMs = Date.now();
    const docs = await listFirestoreCollection('adminAccessLogs', 200).catch(() => []);
    const logs = docs
      .map((d) => ({ ...d.data, id: d.id }))
      .sort((a: any, b: any) => Number(b.enteredAtMs || 0) - Number(a.enteredAtMs || 0));
    return sendJson(res, 200, {
      success: true,
      detectedIp: ip,
      enteredAtMs: nowMs,
      enteredAt: new Date(nowMs).toLocaleString('en-GB'),
      logs
    });
  }

  if (req.method === 'POST') {
    const body = await readBodyJson(req);
    const action = body?.action;
    const isPrivilegedAction = action === 'login_success' || action === 'heartbeat';
    if (isPrivilegedAction && !isAuthorizedAdminRequest(req, settingsDoc)) {
      return sendJson(res, 403, { success: false, message: 'Admin authorization required' });
    }
    const nowMs = Date.now();
    const cleanSession = body?.sessionId
      ? String(body.sessionId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
      : '';
    const validAction =
      action === 'login_step1' || action === 'login_success' || action === 'login_failed'
        ? action
        : 'visit';
    const entryId =
      cleanSession && validAction === 'visit'
        ? `log_${cleanSession}`
        : `log_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
    const entry = {
      id: entryId,
      ...(cleanSession ? { sessionId: cleanSession } : {}),
      ip: resolveEffectiveSecurityIp(req, body?.clientPublicIpv4 || req.headers?.['x-client-ipv4']),
      enteredAt: new Date(nowMs).toLocaleString('en-GB'),
      enteredAtMs: nowMs,
      lastSeenAtMs: nowMs,
      staySeconds: 0,
      action: validAction,
      ...(body?.phoneAttempt ? { phoneAttempt: String(body.phoneAttempt).slice(0, 40) } : {}),
      userAgent: String(req.headers?.['user-agent'] || '').slice(0, 180),
      route: '/admin-ewi777-panel-009'
    };
    await patchFirestoreDoc('adminAccessLogs', entry.id, entry).catch(() => false);
    return sendJson(res, 200, {
      success: true,
      detectedIp: entry.ip,
      entry,
      logs: []
    });
  }

  return sendJson(res, 405, { success: false, message: 'Method not allowed' });
}
