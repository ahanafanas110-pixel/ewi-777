import type { IncomingMessage, ServerResponse } from 'http';
import { getFirestoreDoc, sendJson, setCorsHeaders } from '../_shared.ts';
import {
  extractOrderIdFromUrl,
  findDepositByOrderId,
  sanitizePaySession
} from './_helpers.ts';

export default async function handler(
  req: IncomingMessage & { method?: string; query?: any },
  res: ServerResponse
) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'GET') {
    return sendJson(res, 405, { success: false, message: 'Method not allowed' });
  }

  try {
    const rawId = extractOrderIdFromUrl(req);
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(rawId)) {
      return sendJson(res, 400, { success: false, message: 'Invalid payment order ID' });
    }
    const found = await findDepositByOrderId(rawId);
    if (!found) {
      return sendJson(res, 404, { success: false, message: 'Payment link not found or expired' });
    }
    const settings = (await getFirestoreDoc('appConfig', 'settings')) || {};
    res.setHeader('Cache-Control', 'no-store');
    return sendJson(res, 200, {
      success: true,
      session: sanitizePaySession(found.data, settings)
    });
  } catch (err: any) {
    console.error('[api/pay-session/:orderId] error:', err?.message || err);
    return sendJson(res, 500, {
      success: false,
      message: 'Unable to load payment session'
    });
  }
}
