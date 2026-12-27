import {
  getFirestoreDoc,
  normalizePhoneShared,
  runFirestoreQuery
} from '../_shared.ts';

export const DEFAULT_MANUAL_PAY_NUMBER = '01874467510';
export const PAY_SESSION_TTL_MS = 10 * 60 * 1000;

export const SERVER_DEPOSIT_BONUS_MAP: Record<number, number> = {
  100: 2,
  500: 50,
  1000: 100,
  2000: 100,
  5000: 500,
  10000: 1000,
  20000: 1000,
  50000: 5000
};

export function computeDepositBonus(amt: number): number {
  const clean = Math.round(Number(amt) || 0);
  if (clean < 100) return 0;
  if (SERVER_DEPOSIT_BONUS_MAP[clean] !== undefined) return SERVER_DEPOSIT_BONUS_MAP[clean];
  return +(clean * 0.02).toFixed(2);
}

export function resolveManualPayNumber(
  settings: Record<string, any> | null | undefined,
  method: 'Nagad' | 'bKash',
  gatewayId?: string
): string {
  const gateways: any[] = Array.isArray(settings?.paymentGateways) ? settings.paymentGateways : [];
  const targetType = method === 'Nagad' ? 'nagad' : 'bkash';
  const gw =
    (gatewayId ? gateways.find((g: any) => g && g.id === gatewayId) : null) ||
    gateways.find(
      (g: any) => g && g.active && g.type === targetType && String(g.accountNumber || '').trim()
    );
  const gwNum = String(gw?.accountNumber || '').trim();
  if (gwNum) return gwNum;
  const settingNum = String(
    method === 'Nagad' ? settings?.nagadNumber || '' : settings?.bkashNumber || ''
  ).trim();
  return settingNum || DEFAULT_MANUAL_PAY_NUMBER;
}

export function sanitizePaySession(
  dep: Record<string, any>,
  settings?: Record<string, any> | null
) {
  const nowMs = Date.now();
  const createdAtMs = Number(dep.createdAtMs) || nowMs;
  const expiresAtMs = Number(dep.expiresAtMs) || createdAtMs + PAY_SESSION_TTL_MS;
  const method: 'Nagad' | 'bKash' = dep.method === 'bKash' ? 'bKash' : 'Nagad';
  const trxSubmitted = Boolean(
    dep.trxSubmitted || (dep.trxId && dep.trxId !== dep.orderId && dep.status !== 'pending')
  );
  const bonusAmount =
    typeof dep.bonusAmount === 'number'
      ? dep.bonusAmount
      : computeDepositBonus(Number(dep.amount || 0));
  const bonusTurnover =
    typeof dep.bonusTurnover === 'number' ? dep.bonusTurnover : +(bonusAmount * 10).toFixed(2);
  const orderId = String(dep.orderId || dep.id || '');
  return {
    orderId,
    method,
    channel: String(dep.channel || `${method} Send Money`),
    amount: Number(dep.amount || 0),
    bonusAmount,
    bonusTurnover,
    payNumber: String(dep.payNumber || resolveManualPayNumber(settings, method, dep.gatewayId)),
    status: (dep.status || 'pending') as 'pending' | 'processing' | 'approved' | 'rejected',
    trxSubmitted,
    ...(trxSubmitted && dep.trxId ? { trxId: String(dep.trxId) } : {}),
    ...(dep.rejectionReason ? { rejectionReason: String(dep.rejectionReason) } : {}),
    checkoutUrl: `#/pay/${encodeURIComponent(orderId)}`,
    createdAtMs,
    expiresAtMs,
    expired: !trxSubmitted && dep.status === 'pending' && nowMs > expiresAtMs
  };
}

export async function findDepositByOrderId(
  orderId: string
): Promise<{ docId: string; data: Record<string, any> } | null> {
  const direct = await getFirestoreDoc('deposits', orderId);
  if (direct) return { docId: orderId, data: direct };
  const rows = await runFirestoreQuery({
    from: [{ collectionId: 'deposits' }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'orderId' },
        op: 'EQUAL',
        value: { stringValue: orderId }
      }
    },
    limit: 1
  });
  if (rows.length > 0) return { docId: rows[0].id, data: rows[0].data };
  return null;
}

export async function findUserByAnyKey(
  userId?: string,
  uid?: string,
  phone?: string
): Promise<{ docId: string; data: Record<string, any> } | null> {
  const cleanId = String(userId || '').trim();
  if (cleanId && cleanId !== 'guest') {
    const direct = await getFirestoreDoc('users', cleanId);
    if (direct) return { docId: cleanId, data: direct };
  }
  const cleanUid = String(uid || '').trim();
  if (cleanUid) {
    const rows = await runFirestoreQuery({
      from: [{ collectionId: 'users' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'uid' },
          op: 'EQUAL',
          value: { stringValue: cleanUid }
        }
      },
      limit: 1
    });
    if (rows.length > 0) return { docId: rows[0].id, data: rows[0].data };
  }
  const normPhone = normalizePhoneShared(String(phone || ''));
  if (normPhone) {
    const rows = await runFirestoreQuery({
      from: [{ collectionId: 'users' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'phone' },
          op: 'EQUAL',
          value: { stringValue: normPhone }
        }
      },
      limit: 1
    });
    if (rows.length > 0) return { docId: rows[0].id, data: rows[0].data };
  }
  return null;
}

export function extractOrderIdFromUrl(req: { url?: string; query?: any }): string {
  const qId = req.query?.orderId;
  if (typeof qId === 'string' && qId.trim()) return qId.trim();
  if (Array.isArray(qId) && qId[0]) return String(qId[0]).trim();
  const pathOnly = String(req.url || '').split('?')[0].replace(/\/+$/, '');
  const parts = pathOnly.split('/').filter(Boolean);
  const idx = parts.findIndex((p) => p === 'pay-session');
  if (idx >= 0 && parts[idx + 1]) {
    try {
      return decodeURIComponent(parts[idx + 1]).trim();
    } catch {
      return parts[idx + 1].trim();
    }
  }
  return '';
}
