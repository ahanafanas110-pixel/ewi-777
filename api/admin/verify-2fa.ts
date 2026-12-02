import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import {
  ADMIN_2FA_SECRET,
  getCandidateAdminPassHashes,
  getCandidateAdminPhoneHashes,
  getFirestoreDoc,
  normalizePhoneShared,
  readBodyJson,
  sendJson,
  setCorsHeaders,
  sha256HexNode
} from '../_shared.ts';

const TWOFA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function computeAdminTotp8(stepOffset = 0): string {
  const step = Math.floor(Date.now() / 30000) + stepOffset;
  const hmac = crypto.createHmac('sha256', ADMIN_2FA_SECRET).update(`EWI777:${step}`).digest();
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += TWOFA_ALPHABET[hmac[i] & 31];
  }
  return code;
}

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
  const { phone, password, code, route } = body || {};

  if (route && String(route) !== '/admin-ewi777-panel-009') {
    return sendJson(res, 403, { success: false, message: 'Unauthorized admin access route!' });
  }

  const rawPhone = String(phone || '').trim();
  const rawPass = String(password || '');
  const settingsDoc = (await getFirestoreDoc('appConfig', 'settings')) || {};
  const candidatePhoneHashes = getCandidateAdminPhoneHashes(settingsDoc);
  const candidatePassHashes = getCandidateAdminPassHashes(settingsDoc);

  const inputPhone = normalizePhoneShared(rawPhone);
  const inputPhoneHash = inputPhone ? sha256HexNode(inputPhone) : '';
  const inputPassHash = rawPass ? sha256HexNode(rawPass) : '';

  if (!inputPhoneHash || !candidatePhoneHashes.includes(inputPhoneHash) || !candidatePassHashes.includes(inputPassHash)) {
    return sendJson(res, 401, { success: false, message: 'Invalid Admin Phone or Password!' });
  }

  const cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleanCode.length !== 8) {
    return sendJson(res, 400, { success: false, message: 'Please enter the exact 8-character security code.' });
  }

  const validCodes = [computeAdminTotp8(0), computeAdminTotp8(-1), computeAdminTotp8(1)];
  if (!validCodes.includes(cleanCode)) {
    return sendJson(res, 401, { success: false, message: 'Invalid or expired 8-character 2FA code!' });
  }

  const sessionToken = crypto
    .createHmac('sha256', ADMIN_2FA_SECRET)
    .update(`ADMIN_SESSION:${inputPhoneHash}:${Math.floor(Date.now() / 86400000)}`)
    .digest('hex')
    .slice(0, 32);

  return sendJson(res, 200, { success: true, message: '2FA verified successfully', sessionToken });
}
