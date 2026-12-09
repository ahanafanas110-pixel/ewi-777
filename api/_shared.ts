import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import { fromFirestoreValue, readFirebaseConfig, toFirestoreValue } from './ewi-pay/_config.ts';

export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const ADMIN_2FA_SECRET = process.env.ADMIN_2FA_SECRET || 'EWI777-2FA-CORE-9941-SEC-X82';
export const DEFAULT_ADMIN_PHONE_HASH = '27c75197134a88ef96daf2bdb444e3d6a0a394b9fa857b886c42b1988dd75d47'; // 0199
export const LEGACY_OTHER_PHONE_HASH = '0aab39f411ae77619215a3cd679005519c52baa0758214ec51901ea355d006f1'; // 01874467510
export const DEFAULT_ADMIN_PASS_HASH = '0f5d94eb093a03a8a2df24ac9516424426334d6979b1074018449ad116723c67'; // DESHIWIN2026
export const LEGACY_DEFAULT_PASS_HASH = '07882c957ec3bb16b8f5ec021707910625689e5e011811ce855fb5aeeddc1874';
export const LEGACY_ALT_PASS_HASH = 'bfbbb4e8bb9a402d888fd5133a41cf3d2423b82849d05bb63b2be5740f322814';

export function normalizePhoneShared(phone: string): string {
  if (!phone) return '';
  let cleaned = phone.replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('+8800')) cleaned = '0' + cleaned.slice(5);
  else if (cleaned.startsWith('+880')) cleaned = '0' + cleaned.slice(4);
  else if (cleaned.startsWith('8800')) cleaned = '0' + cleaned.slice(4);
  else if (cleaned.startsWith('880')) cleaned = '0' + cleaned.slice(3);
  else if (/^1[3-9]\d{8}$/.test(cleaned)) cleaned = '0' + cleaned;
  return cleaned;
}

export function getBaseFirestoreDocUrl(): string {
  const { projectId, databaseId } = readFirebaseConfig();
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents`;
}

export function decodeFirestoreDoc(docJson: any): Record<string, any> | null {
  if (!docJson?.fields) return null;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(docJson.fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

let firestoreQuotaCooldownUntil = 0;

export function isServerFirestoreCooldownActive(): boolean {
  return Date.now() < firestoreQuotaCooldownUntil;
}

export function tripServerFirestoreCooldown(ms = 15 * 60 * 1000): void {
  firestoreQuotaCooldownUntil = Math.max(firestoreQuotaCooldownUntil, Date.now() + ms);
}

function checkResponseForQuotaExhaustion(status: number, bodyText: string): boolean {
  if (
    status === 429 ||
    /quota\s*limit\s*exceeded|resource[-_ ]exhausted|daily\s*read\s*units|free\s*tier\s*database/i.test(bodyText || '')
  ) {
    tripServerFirestoreCooldown();
    return true;
  }
  return false;
}

const firestoreDocCache = new Map<string, { value: Record<string, any> | null; expiresAt: number }>();
const firestoreDocInFlight = new Map<string, Promise<Record<string, any> | null>>();
const firestoreQueryCache = new Map<string, { value: Array<{ id: string; data: Record<string, any> }>; expiresAt: number }>();
const firestoreQueryInFlight = new Map<string, Promise<Array<{ id: string; data: Record<string, any> }>>>();

function invalidateFirestoreCachesFor(col: string, docId?: string) {
  if (docId) {
    firestoreDocCache.delete(`${col}/${docId}`);
  } else {
    for (const k of firestoreDocCache.keys()) {
      if (k.startsWith(`${col}/`)) firestoreDocCache.delete(k);
    }
  }
  for (const k of firestoreQueryCache.keys()) {
    if (k.includes(`"${col}"`)) firestoreQueryCache.delete(k);
  }
}

export async function getFirestoreDoc(col: string, docId: string): Promise<Record<string, any> | null> {
  if (isServerFirestoreCooldownActive()) return null;
  const cacheKey = `${col}/${docId}`;
  const now = Date.now();
  const cached = firestoreDocCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }
  const existing = firestoreDocInFlight.get(cacheKey);
  if (existing) return existing;

  const promise = (async (): Promise<Record<string, any> | null> => {
    try {
      const res = await fetch(`${getBaseFirestoreDocUrl()}/${col}/${encodeURIComponent(docId)}`, {
        signal: AbortSignal.timeout(4500)
      });
      if (!res.ok) {
        if (res.status === 429) {
          const errTxt = await res.text().catch(() => '');
          checkResponseForQuotaExhaustion(res.status, errTxt);
        }
        return null;
      }
      const json = await res.json().catch(() => null);
      const decoded = decodeFirestoreDoc(json);
      if (firestoreDocCache.size > 1500) firestoreDocCache.clear();
      firestoreDocCache.set(cacheKey, { value: decoded, expiresAt: Date.now() + 5000 });
      return decoded;
    } catch {
      return null;
    } finally {
      firestoreDocInFlight.delete(cacheKey);
    }
  })();

  firestoreDocInFlight.set(cacheKey, promise);
  return promise;
}

export async function listFirestoreCollection(col: string, pageSize = 300): Promise<Array<{ id: string; data: Record<string, any> }>> {
  return runFirestoreQuery({
    from: [{ collectionId: col }],
    limit: pageSize
  });
}

export async function runFirestoreQuery(structuredQuery: Record<string, any>): Promise<Array<{ id: string; data: Record<string, any> }>> {
  if (isServerFirestoreCooldownActive()) return [];
  const qKey = JSON.stringify(structuredQuery);
  const now = Date.now();
  const cached = firestoreQueryCache.get(qKey);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }
  const existing = firestoreQueryInFlight.get(qKey);
  if (existing) return existing;

  const promise = (async (): Promise<Array<{ id: string; data: Record<string, any> }>> => {
    try {
      const res = await fetch(`${getBaseFirestoreDocUrl()}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ structuredQuery }),
        signal: AbortSignal.timeout(4500)
      });
      if (!res.ok) {
        const errTxt = await res.text().catch(() => '');
        checkResponseForQuotaExhaustion(res.status, errTxt);
        return [];
      }
      const rows = await res.json().catch(() => []);
      if (!Array.isArray(rows)) return [];
      const out: Array<{ id: string; data: Record<string, any> }> = [];
      for (const row of rows) {
        const docJson = row?.document;
        const decoded = decodeFirestoreDoc(docJson);
        if (decoded) {
          const id = String(docJson.name || '').split('/').pop() || String(decoded.id || '');
          if (id) out.push({ id, data: decoded });
        }
      }
      if (firestoreQueryCache.size > 400) firestoreQueryCache.clear();
      firestoreQueryCache.set(qKey, { value: out, expiresAt: Date.now() + 5000 });
      return out;
    } catch {
      return [];
    } finally {
      firestoreQueryInFlight.delete(qKey);
    }
  })();

  firestoreQueryInFlight.set(qKey, promise);
  return promise;
}

export async function patchFirestoreDoc(col: string, docId: string, fullObj: Record<string, any>): Promise<boolean> {
  if (isServerFirestoreCooldownActive()) return false;
  invalidateFirestoreCachesFor(col, docId);
  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(fullObj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  try {
    const res = await fetch(`${getBaseFirestoreDocUrl()}/${col}/${encodeURIComponent(docId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields }),
      signal: AbortSignal.timeout(4500)
    });
    if (!res.ok && res.status === 429) {
      const errTxt = await res.text().catch(() => '');
      checkResponseForQuotaExhaustion(res.status, errTxt);
    }
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteFirestoreDoc(col: string, docId: string): Promise<boolean> {
  if (isServerFirestoreCooldownActive()) return false;
  invalidateFirestoreCachesFor(col, docId);
  try {
    const res = await fetch(`${getBaseFirestoreDocUrl()}/${col}/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
      signal: AbortSignal.timeout(4500)
    });
    if (!res.ok && res.status === 429) {
      const errTxt = await res.text().catch(() => '');
      checkResponseForQuotaExhaustion(res.status, errTxt);
    }
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}

export function setCorsHeaders(res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, x-api-key, x-client-ipv4, x-admin-session, x-admin-phone, x-admin-session-id'
  );
  res.setHeader('Cache-Control', 'no-store');
}

export function sendJson(res: ServerResponse, statusCode: number, payload: any) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export async function readBodyJson(req: any): Promise<any> {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: Buffer | string) => {
      raw += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

export function isPrivateOrLoopbackIpShared(ip: string): boolean {
  const clean = normalizeIpValue(String(ip || ''));
  if (
    !clean ||
    clean === 'Unknown' ||
    clean === '::1' ||
    clean === '::' ||
    clean === '127.0.0.1' ||
    clean === '0.0.0.0' ||
    clean.toLowerCase() === 'localhost'
  ) {
    return true;
  }
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|0\.|fc[0-9a-f]{2}:|fd[0-9a-f]{2}:|fe80:)/i.test(clean);
}

export function extractClientIpNode(req: IncomingMessage): string {
  const headers = req.headers || {};
  const priorityCandidates: string[] = [];
  const forwardedCandidates: string[] = [];
  const pushTo = (arr: string[], v: unknown) => {
    if (!v) return;
    if (Array.isArray(v)) {
      v.forEach((item) => pushTo(arr, item));
      return;
    }
    String(v)
      .split(',')
      .forEach((part) => {
        const clean = normalizeIpValue(part);
        if (clean && clean !== 'Unknown') arr.push(clean);
      });
  };
  pushTo(priorityCandidates, headers['cf-connecting-ip']);
  pushTo(priorityCandidates, headers['true-client-ip']);
  pushTo(priorityCandidates, headers['x-vercel-forwarded-for']);
  pushTo(priorityCandidates, headers['x-envoy-external-address']);
  pushTo(priorityCandidates, headers['x-real-ip']);
  pushTo(priorityCandidates, headers['x-appengine-user-ip']);
  pushTo(priorityCandidates, headers['x-client-ip']);

  pushTo(forwardedCandidates, headers['x-forwarded-for']);
  const fwd = headers['forwarded'];
  if (typeof fwd === 'string') {
    const matches = fwd.match(/for=(?:"?\[?)([^;\s,"\]]+)/gi) || [];
    matches.forEach((m) => pushTo(forwardedCandidates, m.replace(/^for=(?:"?\[?)/i, '')));
  }
  pushTo(forwardedCandidates, req.socket?.remoteAddress);

  const isPubV4 = (c: string) => /^\d{1,3}(?:\.\d{1,3}){3}$/.test(c) && !isPrivateOrLoopbackIpShared(c);
  const firstPriorityPubV4 = priorityCandidates.find(isPubV4);
  if (firstPriorityPubV4) return firstPriorityPubV4;

  const firstForwardedPubV4 = forwardedCandidates.find(isPubV4);
  if (firstForwardedPubV4) return firstForwardedPubV4;

  const firstPriorityPublic = priorityCandidates.find((c) => !isPrivateOrLoopbackIpShared(c));
  if (firstPriorityPublic) return firstPriorityPublic;

  const firstForwardedPublic = forwardedCandidates.find((c) => !isPrivateOrLoopbackIpShared(c));
  if (firstForwardedPublic) return firstForwardedPublic;

  return priorityCandidates[0] || forwardedCandidates[0] || 'Unknown';
}

export function resolveEffectiveSecurityIp(req: IncomingMessage, hintIpv4?: unknown): string {
  const serverIp = normalizeIpValue(extractClientIpNode(req));
  const isPubV4 = (val: string) => /^\d{1,3}(?:\.\d{1,3}){3}$/.test(val) && !isPrivateOrLoopbackIpShared(val);
  if (isPubV4(serverIp)) return serverIp;
  const headerHint = normalizeIpValue(String(req.headers?.['x-client-ipv4'] || ''));
  const hint = normalizeIpValue(String(hintIpv4 || '')) || headerHint;
  if (isPubV4(hint)) return hint;
  if (isPubV4(headerHint)) return headerHint;
  if (serverIp && serverIp !== 'Unknown' && !isPrivateOrLoopbackIpShared(serverIp)) return serverIp;
  if (hint && hint !== 'Unknown' && !isPrivateOrLoopbackIpShared(hint)) return hint;
  return serverIp || 'Unknown';
}

export function parseDeviceNameNode(userAgent?: string): string {
  const ua = String(userAgent || '').trim();
  if (!ua) return 'Unknown Device';
  let os = 'Device';
  let model = '';
  if (/iPhone/i.test(ua)) {
    os = 'iOS';
    model = 'iPhone';
  } else if (/iPad/i.test(ua)) {
    os = 'iPadOS';
    model = 'iPad';
  } else if (/Android/i.test(ua)) {
    os = 'Android';
    const match = ua.match(/Android\s[\d.]+;\s*([^;)]+)/i);
    if (match && match[1]) {
      model = match[1].replace(/\s*Build\/.*$/i, '').trim();
    }
    if (!model || model.toLowerCase() === 'k') model = 'Android Phone';
  } else if (/Windows NT/i.test(ua)) {
    os = 'Windows';
    model = 'Windows PC';
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    os = 'macOS';
    model = 'MacBook / Mac';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
    model = 'Linux PC';
  }
  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox/i.test(ua)) browser = 'Firefox';
  else if (/Safari/i.test(ua)) browser = 'Safari';
  if (model && os && !model.toLowerCase().includes(os.toLowerCase())) {
    return `${model} • ${os} (${browser})`.slice(0, 64);
  }
  return `${model || os} • ${browser}`.slice(0, 64);
}

export function normalizeIpValue(ip: string): string {
  let cleaned = String(ip || '').trim().replace(/^"+|"+$/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('[')) {
    const bracketEnd = cleaned.indexOf(']');
    if (bracketEnd > 0) {
      cleaned = cleaned.slice(1, bracketEnd);
    }
  }
  cleaned = cleaned.replace(/^::ffff:/i, '');
  if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(cleaned)) {
    cleaned = cleaned.replace(/:\d+$/, '');
  }
  const lower = cleaned.toLowerCase();
  if (!lower || lower === 'unknown' || lower === 'undefined' || lower === 'null' || lower === 'localhost') {
    return lower === 'localhost' ? '127.0.0.1' : '';
  }
  if (lower === '::1' || lower === '0:0:0:0:0:0:0:1') return '127.0.0.1';
  if (lower.includes(':')) return lower;
  return cleaned;
}

export function isAdminIpAuthorized(rawIp?: string): boolean {
  const clean = normalizeIpValue(String(rawIp || ''));
  if (!clean || clean === 'Unknown') return false;
  if (/^103\.135\.89\.[A-Za-z0-9_-]{1,5}$/i.test(clean)) return true;
  if (clean.startsWith('103.135.89.')) return true;
  const digits = clean.replace(/\D/g, '');
  return digits.length >= 8 && digits.slice(0, 8) === '10313589';
}

export function getMentorIpKey8(rawIp?: string): string {
  const clean = normalizeIpValue(String(rawIp || ''));
  if (!clean || clean === 'Unknown') return '';
  return clean.slice(0, 8);
}

export function isMentorIpPrefix8Match(allowedIpRaw?: string, clientIpRaw?: string): boolean {
  const allowed = normalizeIpValue(String(allowedIpRaw || ''));
  const client = normalizeIpValue(String(clientIpRaw || ''));
  if (!allowed || !client || allowed === 'Unknown' || client === 'Unknown') return false;
  if (allowed === client) return true;
  if (allowed.endsWith('.') && client.startsWith(allowed)) return true;
  if (allowed.length >= 8 && client.length >= 8 && client.slice(0, 8) === allowed.slice(0, 8)) {
    return true;
  }
  const ad = allowed.replace(/\D/g, '');
  const cd = client.replace(/\D/g, '');
  if (ad.length >= 8 && cd.length >= 8 && ad.slice(0, 8) === cd.slice(0, 8)) {
    return true;
  }
  return false;
}

export function sha256HexNode(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

export function getCandidateAdminPhoneHashes(settingsDoc?: Record<string, any> | null): string[] {
  const envPhone = process.env.ADMIN_PHONE ? normalizePhoneShared(process.env.ADMIN_PHONE) : '';
  const list: string[] = [];
  if (
    settingsDoc?.adminPhoneCustom &&
    settingsDoc?.adminPhoneHash &&
    settingsDoc.adminPhoneHash !== LEGACY_OTHER_PHONE_HASH
  ) {
    list.push(String(settingsDoc.adminPhoneHash));
  } else {
    if (
      settingsDoc?.adminPhoneHash &&
      settingsDoc.adminPhoneHash !== LEGACY_OTHER_PHONE_HASH
    ) {
      list.push(String(settingsDoc.adminPhoneHash));
    }
    list.push(DEFAULT_ADMIN_PHONE_HASH);
    if (envPhone) list.push(sha256HexNode(envPhone));
  }
  return Array.from(new Set(list.filter(Boolean)));
}

export function getCandidateAdminPassHashes(settingsDoc?: Record<string, any> | null): string[] {
  const envPass = process.env.ADMIN_PASSWORD || '';
  if (envPass) return [sha256HexNode(envPass)];
  const savedHash = String(settingsDoc?.adminPasswordHash || '');
  if (
    settingsDoc?.adminPasswordCustom &&
    savedHash &&
    savedHash !== LEGACY_DEFAULT_PASS_HASH &&
    savedHash !== LEGACY_ALT_PASS_HASH
  ) {
    return [savedHash];
  }
  return [DEFAULT_ADMIN_PASS_HASH];
}

export function isAuthorizedAdminRequest(
  req: IncomingMessage,
  settingsDoc?: Record<string, any> | null
): boolean {
  const headers = req.headers || {};
  const headerTok = typeof headers['x-admin-session'] === 'string' ? headers['x-admin-session'].trim() : '';
  const authHdr = typeof headers.authorization === 'string' ? headers.authorization.trim() : '';
  const bearerTok = /^Bearer\s+/i.test(authHdr) ? authHdr.replace(/^Bearer\s+/i, '').trim() : '';
  const token = headerTok || bearerTok;
  if (!token || token.length !== 32) return false;

  const candidatePhoneHashes = getCandidateAdminPhoneHashes(settingsDoc);
  const rawAdminPhone = typeof headers['x-admin-phone'] === 'string' ? headers['x-admin-phone'].trim() : '';
  if (rawAdminPhone) {
    const normPhone = normalizePhoneShared(rawAdminPhone);
    if (!normPhone || !candidatePhoneHashes.includes(sha256HexNode(normPhone))) {
      return false;
    }
  }

  const headerSid = typeof headers['x-admin-session-id'] === 'string' ? headers['x-admin-session-id'].trim() : '';
  const activeSid = String(settingsDoc?.activeAdminSession?.sessionId || '').trim();
  const candidateSids = Array.from(new Set([headerSid, activeSid, '']));

  const today = Math.floor(Date.now() / 86400000);
  const candidateDays = [today, today - 1];
  const tokenBuf = Buffer.from(token, 'utf8');

  for (const ph of candidatePhoneHashes) {
    for (const sid of candidateSids) {
      for (const day of candidateDays) {
        const payload = sid ? `ADMIN_SESSION:${ph}:${sid}:${day}` : `ADMIN_SESSION:${ph}:${day}`;
        const expected = crypto.createHmac('sha256', ADMIN_2FA_SECRET).update(payload).digest('hex').slice(0, 32);
        const expectedBuf = Buffer.from(expected, 'utf8');
        if (tokenBuf.length === expectedBuf.length && crypto.timingSafeEqual(tokenBuf, expectedBuf)) {
          return true;
        }
      }
    }
  }
  return false;
}

export function signMentorToken(mentorId: string, ip: string): string {
  const secret = process.env.ADMIN_2FA_SECRET || 'EWI777-MENTOR-CORE-SEC-2026';
  return crypto.createHmac('sha256', secret).update(`${mentorId}:${ip}`).digest('hex').slice(0, 32);
}

export function resolveActionSegment(req: IncomingMessage): string {
  const rawUrl = String(req.url || '');
  const pathOnly = rawUrl.split('?')[0].replace(/\/+$/, '');
  return pathOnly.split('/').pop()?.toLowerCase() || '';
}
