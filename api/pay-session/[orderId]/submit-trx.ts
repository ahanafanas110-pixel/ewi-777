import type { IncomingMessage, ServerResponse } from 'http';
import {
  getFirestoreDoc,
  patchFirestoreDoc,
  readBodyJson,
  runFirestoreQuery,
  sendJson,
  setCorsHeaders
} from '../../_shared.ts';
import {
  computeDepositBonus,
  extractOrderIdFromUrl,
  findDepositByOrderId,
  findUserByAnyKey,
  PAY_SESSION_TTL_MS,
  sanitizePaySession
} from '../_helpers.ts';

export default async function handler(
  req: IncomingMessage & { method?: string; body?: any; query?: any },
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
    const rawId = extractOrderIdFromUrl(req);
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(rawId)) {
      return sendJson(res, 400, { success: false, message: 'Invalid payment order ID' });
    }
    const body = await readBodyJson(req);
    const cleanTrx = String(body?.trxId || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    if (cleanTrx.length < 6 || cleanTrx.length > 32) {
      return sendJson(res, 400, {
        success: false,
        message: 'Enter a valid Transaction ID (6-32 characters)'
      });
    }

    const found = await findDepositByOrderId(rawId);
    if (!found) {
      return sendJson(res, 404, { success: false, message: 'Payment order not found' });
    }
    const dep: Record<string, any> = { ...found.data };
    const settings = (await getFirestoreDoc('appConfig', 'settings')) || {};

    if (dep.status === 'approved') {
      return sendJson(res, 200, {
        success: true,
        alreadyApproved: true,
        session: sanitizePaySession(dep, settings),
        deposit: dep
      });
    }
    if (dep.status === 'rejected') {
      return sendJson(res, 400, {
        success: false,
        message: 'This payment order was already declined'
      });
    }

    const nowMs = Date.now();
    const expiresAtMs = Number(dep.expiresAtMs || Number(dep.createdAtMs || nowMs) + PAY_SESSION_TTL_MS);
    if (!dep.trxSubmitted && nowMs > expiresAtMs) {
      return sendJson(res, 400, {
        success: false,
        message: 'Payment session expired. Please create a new order.'
      });
    }

    const dupRows = await runFirestoreQuery({
      from: [{ collectionId: 'deposits' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'trxId' },
          op: 'EQUAL',
          value: { stringValue: cleanTrx }
        }
      },
      limit: 5
    });
    const duplicate = dupRows.find(
      (r) =>
        r.id !== found.docId &&
        r.data?.orderId !== dep.orderId &&
        (r.data?.status === 'approved' || r.data?.status === 'processing')
    );
    if (duplicate) {
      return sendJson(res, 409, {
        success: false,
        message: 'This Transaction ID has already been submitted. Please check your TrxID.'
      });
    }

    dep.trxId = cleanTrx;
    dep.trxSubmitted = true;
    dep.submittedAtMs = nowMs;
    dep.status = 'processing';

    let autoCompleted = false;
    if (dep.isDemo) {
      dep.status = 'approved';
      dep.autoCompleted = true;
      autoCompleted = true;
      const targetUser = await findUserByAnyKey(dep.userId, undefined, dep.userPhone);
      if (targetUser) {
        const amt = Number(dep.amount || 0);
        const bonusAmt =
          typeof dep.bonusAmount === 'number' ? dep.bonusAmount : computeDepositBonus(amt);
        const bonusTurn = +(bonusAmt * 10).toFixed(2);
        const totalCredit = +(amt + bonusAmt).toFixed(2);
        const nextUser = {
          ...targetUser.data,
          balance: +(Number(targetUser.data.balance || 0) + totalCredit).toFixed(2),
          exp: Number(targetUser.data.exp || 0) + amt,
          totalDeposited: +(Number(targetUser.data.totalDeposited || 0) + amt).toFixed(2),
          turnoverRequired: +(Number(targetUser.data.turnoverRequired || 0) + amt + bonusTurn).toFixed(2),
          updatedAt: nowMs
        };
        await patchFirestoreDoc('users', targetUser.docId, nextUser).catch(() => false);
      }
    }

    await patchFirestoreDoc('deposits', found.docId, dep).catch(() => false);

    return sendJson(res, 200, {
      success: true,
      autoCompleted,
      session: sanitizePaySession(dep, settings),
      deposit: dep
    });
  } catch (err: any) {
    console.error('[api/pay-session/submit-trx] error:', err?.message || err);
    return sendJson(res, 500, {
      success: false,
      message: 'Unable to submit Transaction ID right now. Please try again.'
    });
  }
}
