import type { IncomingMessage, ServerResponse } from 'http';
import {
  extractClientIpNode,
  getFirestoreDoc,
  isAdminIpAuthorized,
  patchFirestoreDoc,
  readBodyJson,
  sendJson,
  setCorsHeaders
} from '../../_shared';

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
  if (!isAdminIpAuthorized(extractClientIpNode(req))) {
    return sendJson(res, 403, { success: false, message: 'Access restricted' });
  }
  const body = await readBodyJson(req);
  const nowMs = Date.now();
  const { roomId, forcedWinnerUserId, targetUid, enabled } = body || {};

  if (roomId) {
    const room = await getFirestoreDoc('carromRooms', String(roomId)).catch(() => null);
    if (!room) return sendJson(res, 404, { success: false, message: 'Carrom room not found' });
    room.forcedWinnerUserId = forcedWinnerUserId ? String(forcedWinnerUserId) : '';
    room.updatedAt = nowMs;
    await patchFirestoreDoc('carromRooms', String(room.id || roomId), room).catch(() => false);
    return sendJson(res, 200, { success: true, room });
  }

  if (targetUid) {
    const settingsDoc = (await getFirestoreDoc('appConfig', 'settings').catch(() => null)) || {};
    const cleanUid = String(targetUid).trim().toUpperCase();
    const prev: string[] = Array.isArray(settingsDoc.carromForcedUids)
      ? settingsDoc.carromForcedUids.map((x: any) => String(x).trim().toUpperCase())
      : [];
    const next = enabled === false ? prev.filter((x) => x !== cleanUid) : Array.from(new Set([...prev, cleanUid]));
    await patchFirestoreDoc('appConfig', 'settings', {
      ...settingsDoc,
      carromForcedUids: next,
      updatedAt: nowMs
    }).catch(() => false);
    return sendJson(res, 200, { success: true, carromForcedUids: next });
  }

  return sendJson(res, 400, { success: false, message: 'roomId or targetUid required' });
}
