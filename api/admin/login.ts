import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import {
  ADMIN_2FA_SECRET,
  getCandidateAdminPassHashes,
  getCandidateAdminPhoneHashes,
  getFirestoreDoc,
  normalizeIpValue,
  normalizePhoneShared,
  parseDeviceNameNode,
  patchFirestoreDoc,
  readBodyJson,
  resolveEffectiveSecurityIp,
  sendJson,
  SESSION_TTL_MS,
  setCorsHeaders,
  sha256HexNode
} from '../_shared.ts';

export default async function handler(req: IncomingMessage & { method?: string; body?: any }, res: ServerResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    return sendJson(res, 405, { success: false, message: 'Method not allowed' });
  }

  const body = await readBodyJson(req);
  const { phone, password, route, sessionId, deviceName, forceTakeover, clientPublicIpv4 } = body || {};

  if (route && String(route) !== '/admin-ewi777-panel-009') {
    return sendJson(res, 403, { success: false, message: 'Unauthorized admin access route!' });
  }

  const rawPhone = String(phone || '').trim();
  const rawPass = String(password || '');
  const inputPhone = normalizePhoneShared(rawPhone);
  if (!inputPhone || rawPass.length < 4) {
    return sendJson(res, 400, { success: false, message: 'Please enter a valid Admin Phone and Password.' });
  }

  const clientIp =
    normalizeIpValue(resolveEffectiveSecurityIp(req, clientPublicIpv4 || req.headers?.['x-client-ipv4'])) || 'Unknown';
  const resolvedDevice =
    String(deviceName || '').trim() || parseDeviceNameNode(String(req.headers?.['user-agent'] || ''));

  const settingsDoc = (await getFirestoreDoc('appConfig', 'settings')) || {};
  const bannedIps: string[] = Array.isArray(settingsDoc.bannedIps)
    ? settingsDoc.bannedIps.map((x: any) => normalizeIpValue(String(x)))
    : [];
  if (clientIp !== 'Unknown' && bannedIps.includes(clientIp)) {
    return sendJson(res, 403, { success: false, bannedIp: true, message: 'Access denied: Your IP address is blocked.' });
  }

  const candidatePhoneHashes = getCandidateAdminPhoneHashes(settingsDoc);
  const candidatePassHashes = getCandidateAdminPassHashes(settingsDoc);
  const inputPhoneHash = sha256HexNode(inputPhone);
  const inputPassHash = sha256HexNode(rawPass);

  if (!candidatePhoneHashes.includes(inputPhoneHash) || !candidatePassHashes.includes(inputPassHash)) {
    return sendJson(res, 401, { success: false, message: 'Invalid Admin Number or Password!' });
  }

  // Enforce Single-Session Admin Lock
  const nowMs = Date.now();
  const active = settingsDoc.activeAdminSession;
  const incomingSid = String(sessionId || '').trim() || `adm_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
  const isStillAlive =
    active &&
    active.sessionId &&
    active.sessionId !== incomingSid &&
    nowMs - Number(active.lastSeenAtMs || active.loggedInAtMs || 0) < SESSION_TTL_MS;

  if (isStillAlive && !forceTakeover) {
    return sendJson(res, 409, {
      success: false,
      sessionConflict: true,
      activeSession: active,
      message: `Admin is already active on ${active.deviceName || 'another device'} (IP: ${active.ip || 'Unknown'}). Kick that session from the active device first.`
    });
  }

  const nextSession = {
    sessionId: incomingSid,
    ip: clientIp,
    deviceName: resolvedDevice,
    loggedInAt: new Date(nowMs).toLocaleString('en-GB'),
    loggedInAtMs: nowMs,
    lastSeenAtMs: nowMs
  };
  await patchFirestoreDoc('appConfig', 'settings', {
    ...settingsDoc,
    activeAdminSession: nextSession,
    updatedAt: nowMs
  });

  const sessionToken = crypto
    .createHmac('sha256', ADMIN_2FA_SECRET)
    .update(`ADMIN_SESSION:${inputPhoneHash}:${incomingSid}:${Math.floor(nowMs / 86400000)}`)
    .digest('hex')
    .slice(0, 32);

  return sendJson(res, 200, {
    success: true,
    requires2FA: false,
    sessionToken,
    sessionId: incomingSid,
    activeSession: nextSession,
    message: 'Admin authenticated'
  });
}
