import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import {
  getFirestoreDoc,
  patchFirestoreDoc,
  readBodyJson,
  sendJson,
  setCorsHeaders
} from '../_shared.ts';
import {
  computeDepositBonus,
  findUserByAnyKey,
  PAY_SESSION_TTL_MS,
  resolveManualPayNumber,
  sanitizePaySession
} from './_helpers.ts';

export default async function handler(
  req: IncomingMessage & { method?: string; body?: any },
  res: ServerResponse
) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    return sendJson(res, 405, { success: false, message: 'Method not allowed' });
  }

  try {
    const settings = (await getFirestoreDoc('appConfig', 'settings')) || {};
    if (settings.depositEnabled === false) {
      return sendJson(res, 403, {
        success: false,
        message: 'Deposit system is currently paused by Administrator'
      });
    }

    const body = await readBodyJson(req);
    const { amount, method, gatewayId, channel, userId, uid, userPhone } = body || {};
    const numAmt = Number(amount);
    if (!Number.isFinite(numAmt) || numAmt < 100 || numAmt > 100000) {
      return sendJson(res, 400, {
        success: false,
        message: 'Deposit amount must be between ৳100 and ৳100,000'
      });
    }

    const methodClean: 'Nagad' | 'bKash' =
      String(method || '').toLowerCase() === 'bkash' ? 'bKash' : 'Nagad';
    const cleanAmt = +numAmt.toFixed(2);
    const nowMs = Date.now();
    const dateStamp = new Date(nowMs).toISOString().slice(2, 10).replace(/-/g, '');
    const uniqueSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();
    const orderId = `DW${dateStamp}${uniqueSuffix}`;
    const payNumber = resolveManualPayNumber(
      settings,
      methodClean,
      gatewayId ? String(gatewayId) : undefined
    );
    const bonusAmount = computeDepositBonus(cleanAmt);
    const bonusTurnover = +(bonusAmount * 10).toFixed(2);
    const resolvedChannel = String(channel || `${methodClean} Send Money`).trim();
    const targetUser = await findUserByAnyKey(userId, uid, userPhone);
    const isDemoUser = Boolean(targetUser?.data?.isDemo);

    const newDep: Record<string, any> = {
      id: orderId,
      orderId,
      sessionId: orderId,
      ...(gatewayId ? { gatewayId: String(gatewayId) } : {}),
      userId: String(userId || targetUser?.data?.id || 'guest'),
      userPhone: String(userPhone || targetUser?.data?.phone || uid || 'Wallet').trim(),
      method: methodClean,
      channel: resolvedChannel,
      amount: cleanAmt,
      bonusAmount,
      bonusTurnover,
      payNumber,
      senderNumber: String(userPhone || targetUser?.data?.phone || uid || 'Wallet').trim(),
      trxId: '',
      trxSubmitted: false,
      status: 'pending',
      checkoutUrl: `#/pay/${orderId}`,
      expiresAtMs: nowMs + PAY_SESSION_TTL_MS,
      ...(isDemoUser ? { isDemo: true } : {}),
      createdAtMs: nowMs,
      time: new Date(nowMs).toISOString().replace('T', ' ').slice(0, 19)
    };

    await patchFirestoreDoc('deposits', orderId, newDep).catch(() => false);

    return sendJson(res, 200, {
      success: true,
      orderId,
      checkoutUrl: `#/pay/${orderId}`,
      session: sanitizePaySession(newDep, settings),
      deposit: newDep
    });
  } catch (err: any) {
    console.error('[api/pay-session/create] error:', err?.message || err);
    return sendJson(res, 500, {
      success: false,
      message: 'Unable to create payment session. Please try again.'
    });
  }
}
